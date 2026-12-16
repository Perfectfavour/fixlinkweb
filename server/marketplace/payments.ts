import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import { ObjectId } from "mongodb";
import { getMarketplaceIdentity, requireMarketplaceIdentity, requireMarketplaceRole } from "./auth";
import { mongoCollection } from "./mongo";

const router = Router();
type OrderDocument = {
  _id: ObjectId;
  reference: string;
  buyerId: ObjectId;
  buyerEmail: string;
  totalNaira: number;
  currency: "NGN";
  status: "Pending Payment" | "Paid" | "Processing" | "Completed" | "Cancelled";
  paymentReference?: string;
  createdAt: Date;
  updatedAt: Date;
  paidAt?: Date;
};
type PaystackResponse<T> = { status: boolean; message?: string; data: T };
type InitializeResult = { authorization_url: string; access_code: string; reference: string };
type VerifyResult = { status: string; reference: string; amount: number; currency: string; metadata?: unknown };
type RequestWithRawBody = Request & { rawBody?: Buffer };

export function isVerifiedPaystackPayment(data: VerifyResult, reference: string, totalNaira: number): boolean {
  return data.status === "success"
    && data.reference === reference
    && data.amount === Math.round(totalNaira * 100)
    && data.currency === "NGN";
}

const asyncRoute = (work: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void work(req, res).catch(next); };
const API_URL = "https://api.paystack.co";

function getPaystackSecret(): string | null {
  const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
  return secret && /^(sk_test_|sk_live_)[A-Za-z0-9_-]+$/.test(secret) ? secret : null;
}

async function paystackRequest<T>(path: string, init: RequestInit): Promise<T> {
  const secret = getPaystackSecret();
  if (!secret) throw Object.assign(new Error("Payment provider is not configured"), { statusCode: 503 });
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secret}`, "Content-Type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(12_000),
  });
  const body = await response.json().catch(() => null) as PaystackResponse<T> | null;
  if (!response.ok || !body?.status || !body.data) {
    throw Object.assign(new Error("Payment provider request failed"), { statusCode: 502 });
  }
  return body.data;
}

function getHeader(req: Request, name: string): string | undefined {
  const value = req.headers[name.toLowerCase()];
  return Array.isArray(value) ? value[0] : value;
}

export function verifyPaystackWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | undefined,
  webhookSecret: string | undefined,
  legacySecret: string | undefined,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!rawBody || !Buffer.isBuffer(rawBody) || !signatureHeader) return false;
  if (webhookSecret && signatureHeader.includes("t=") && signatureHeader.includes("v1=")) {
    let timestamp: number | null = null;
    const signatures: string[] = [];
    for (const item of signatureHeader.split(",")) {
      const equals = item.indexOf("=");
      if (equals < 0) continue;
      const key = item.slice(0, equals).trim();
      const value = item.slice(equals + 1).trim();
      if (key === "t") {
        if (timestamp !== null || !/^\d+$/.test(value)) return false;
        timestamp = Number(value);
      } else if (key === "v1") {
        const colon = value.indexOf(":");
        if (colon > 0) signatures.push(value.slice(colon + 1));
      }
    }
    if (timestamp === null || Math.abs(nowSeconds - timestamp) > 300) return false;
    const expected = createHmac("sha512", webhookSecret).update(`${timestamp}.`).update(rawBody).digest();
    return signatures.some((signature) => {
      if (!/^[0-9a-f]{128}$/.test(signature)) return false;
      return timingSafeEqual(expected, Buffer.from(signature, "hex"));
    });
  }
  if (!legacySecret || !/^[0-9a-f]{128}$/i.test(signatureHeader)) return false;
  const expected = createHmac("sha512", legacySecret).update(rawBody).digest();
  return timingSafeEqual(expected, Buffer.from(signatureHeader, "hex"));
}

async function createSellerSettlements(order: any): Promise<void> {
  const ledger=await mongoCollection<any>("sellerSettlements");
  for(const item of order.items||[]){const gross=Number.isSafeInteger(item.grossNaira)?item.grossNaira:item.unitPrice*item.quantity;const percent=Number.isFinite(item.commissionPercent)?item.commissionPercent:0;const commission=Number.isSafeInteger(item.commissionNaira)?item.commissionNaira:Math.round(gross*percent/100);const itemId=item.itemId||`${order.reference}:${item.productId}`;
    try{await ledger.updateOne({idempotencyKey:`${order._id.toHexString()}:${itemId}`},{$setOnInsert:{id:`SET-${randomUUID()}`,idempotencyKey:`${order._id.toHexString()}:${itemId}`,orderId:order._id,orderReference:order.reference,itemId,productId:item.productId,sellerId:item.sellerId??null,sellerEmail:item.sellerEmail??null,sellerName:item.seller,currency:order.currency||"NGN",grossNaira:gross,commissionPercent:percent,commissionNaira:commission,sellerNetNaira:gross-commission,status:"payout_due_accounting_only",createdAt:new Date()}},{upsert:true});}catch(error){if((error as any)?.code!==11000)throw error;}
  }
}

router.post("/initialize", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const account = req.marketplaceIdentity!;
  const orderId = typeof req.body?.orderId === "string" ? req.body.orderId : "";
  if (!ObjectId.isValid(orderId)) {
    res.status(400).json({ error: "Order ID is invalid" });
    return;
  }
  const orders = await mongoCollection<OrderDocument>("orders");
  const order = await orders.findOne({ _id: new ObjectId(orderId), buyerId: account._id });
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }
  if (order.status !== "Pending Payment") {
    res.status(409).json({ error: "This order is not awaiting payment" });
    return;
  }
  const paymentReference = `FLPAY-${randomUUID()}`;
  const callbackUrl = process.env.PAYSTACK_CALLBACK_URL?.trim();
  if (!callbackUrl || !/^https:\/\//i.test(callbackUrl)) {
    res.status(503).json({ error: "Payment callback URL is not configured" });
    return;
  }
  const data = await paystackRequest<InitializeResult>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: order.buyerEmail,
      amount: String(Math.round(order.totalNaira * 100)),
      currency: "NGN",
      reference: paymentReference,
      callback_url: callbackUrl,
      metadata: { orderId: order._id.toHexString(), orderReference: order.reference },
    }),
  });
  if (data.reference !== paymentReference || !/^https:\/\/checkout\.paystack\.com\//.test(data.authorization_url)) {
    res.status(502).json({ error: "Payment provider returned an invalid checkout session" });
    return;
  }
  await orders.updateOne(
    { _id: order._id, status: "Pending Payment" },
    { $set: { paymentReference, updatedAt: new Date() } },
  );
  res.json({ authorizationUrl: data.authorization_url, reference: data.reference, accessCode: data.access_code });
}));

router.get("/verify/:reference", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic", "admin"), asyncRoute(async (req, res) => {
  const account = req.marketplaceIdentity!;
  const reference = req.params.reference;
  if (!/^[A-Za-z0-9.-]{8,100}$/.test(reference)) {
    res.status(400).json({ error: "Payment reference is invalid" });
    return;
  }
  const orders = await mongoCollection<OrderDocument>("orders");
  const order = await orders.findOne({ paymentReference: reference, ...(account.role === "admin" ? {} : { buyerId: account._id }) });
  if (!order) {
    res.status(404).json({ error: "Payment reference not found" });
    return;
  }
  const data = await paystackRequest<VerifyResult>(`/transaction/verify/${encodeURIComponent(reference)}`, { method: "GET" });
  const valid = isVerifiedPaystackPayment(data, reference, order.totalNaira);
  if (!valid) {
    res.status(409).json({ paid: false, status: data.status });
    return;
  }
  await orders.updateOne({ _id: order._id, paymentReference: reference, status: "Pending Payment" }, { $set: { status: "Paid", paidAt: new Date(), updatedAt: new Date(), "items.$[].status": "Paid" } });
  const paidOrder=await orders.findOne({_id:order._id}); if(paidOrder) await createSellerSettlements(paidOrder);
  res.json({ paid: true, reference, orderId: order._id.toHexString() });
}));

router.post("/webhook", asyncRoute(async (req, res) => {
  const rawBody = (req as RequestWithRawBody).rawBody;
  const valid = [getHeader(req, "paystack-signature"), getHeader(req, "x-paystack-signature")]
    .some((signature) => verifyPaystackWebhookSignature(
      rawBody,
      signature,
      process.env.PAYSTACK_WEBHOOK_SECRET,
      getPaystackSecret() ?? undefined,
    ));
  if (!valid) {
    res.sendStatus(401);
    return;
  }
  const event = req.body as { event?: unknown; data?: { status?: unknown; reference?: unknown; amount?: unknown; currency?: unknown } };
  if (event?.event === "charge.success" && event.data) {
    const reference = typeof event.data.reference === "string" ? event.data.reference : "";
    const amount = Number(event.data.amount);
    const currency = event.data.currency;
    if (reference && Number.isSafeInteger(amount) && currency === "NGN") {
      const orders = await mongoCollection<OrderDocument>("orders");
      const order = await orders.findOne({ paymentReference: reference, status: "Pending Payment" });
      if (order && amount === Math.round(order.totalNaira * 100)) {
        await orders.updateOne({ _id: order._id, paymentReference: reference, status: "Pending Payment" }, { $set: { status: "Paid", paidAt: new Date(), updatedAt: new Date(), "items.$[].status": "Paid" } });
        const paidOrder=await orders.findOne({_id:order._id});if(paidOrder)await createSellerSettlements(paidOrder);
      }
    }
  }
  res.sendStatus(200);
}));

router.get("/health", async (req, res) => {
  const identity = await getMarketplaceIdentity(req).catch(() => null);
  res.json({ status: "ok", authenticated: Boolean(identity) });
});

export const marketplacePaymentRouter = router;
