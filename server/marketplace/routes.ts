import { randomUUID } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import { ObjectId } from "mongodb";
import type { Product } from "../../client/src/lib/demo-marketplace";
import { getMarketplaceIdentity, requireMarketplaceIdentity, requireMarketplaceRole } from "./auth";
import { mongoCollection } from "./mongo";
import { parseUpload, publicUpload } from "./uploads";

const router = Router();

type ProductDocument = Product & {
  _id?: ObjectId;
  sellerEmail?: string | null;
  sellerId?: ObjectId | null;
  status: "active" | "archived";
  createdAt: Date;
  updatedAt: Date;
};
type OrderLine = { itemId: string; status: "Pending Payment" | "Paid" | "Processing" | "Completed" | "Cancelled"; commissionPercent: number; grossNaira: number; commissionNaira: number; sellerNetNaira: number; productId: string; name: string; category: string; quantity: number; unitPrice: number; seller: string; sellerId?: ObjectId | null; sellerEmail?: string | null };
type OrderDocument = {
  _id?: ObjectId;
  reference: string;
  buyerId: ObjectId;
  buyerEmail: string;
  items: OrderLine[];
  totalNaira: number;
  currency: "NGN";
  method: "Pickup" | "Seller delivery";
  status: "Pending Payment" | "Paid" | "Processing" | "Completed" | "Cancelled";
  paymentReference?: string;
  createdAt: Date;
  updatedAt: Date;
};
type ServiceRequestDocument = {
  _id?: ObjectId;
  mechanicId: string;
  mechanicName: string;
  mechanicEmail: string;
  customerId: ObjectId;
  customerEmail: string;
  customerName: string;
  serviceName: string;
  vehicle: string;
  location: string;
  preferredDate: string;
  notes: string;
  status: "New" | "Accepted" | "Scheduled" | "Completed" | "Declined";
  createdAt: Date;
  updatedAt: Date;
};
type PartRequestDocument = {
  referenceImage?: any;
  _id?: ObjectId;
  customerId: ObjectId;
  customerEmail: string;
  name: string;
  description: string;
  make: string;
  model: string;
  year: string;
  partNumber: string;
  condition: string;
  location: string;
  status: string;
  createdAt: Date;
};

const asIdentity = (req: Request) => req.marketplaceIdentity!;
const asyncRoute = (work: (req: Request, res: Response) => Promise<void>) =>
  (req: Request, res: Response, next: NextFunction) => { void work(req, res).catch(next); };
const newId = (prefix: string) => `${prefix}-${randomUUID().replaceAll("-", "").slice(0, 16).toUpperCase()}`;

router.get("/products", asyncRoute(async (_req, res) => {
  const products = await mongoCollection<ProductDocument>("products");
  const rows = await products.find({ status: "active", stock: { $gt: 0 } }).sort({ createdAt: -1 }).toArray();
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({ products: rows.map(({ _id, status: _status, createdAt: _createdAt, updatedAt: _updatedAt, sellerEmail: _sellerEmail, sellerId: _sellerId, ...product }) => product) });
}));

router.get("/products/mine", requireMarketplaceIdentity, requireMarketplaceRole("seller", "admin"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const filter = user.role === "admin" ? {} : { sellerId: user._id };
  const rows = await (await mongoCollection<ProductDocument>("products")).find(filter).sort({ createdAt: -1 }).limit(200).toArray();
  res.json({ products: rows.map(({ _id: _id, sellerEmail: _email, sellerId: _sellerId, status: _status, createdAt: _created, updatedAt: _updated, ...product }) => ({ ...product, status: _status })) });
}));

router.post("/products", requireMarketplaceIdentity, requireMarketplaceRole("seller"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const category = typeof body.category === "string" ? body.category.trim() : "";
  const price = Number(body.price);
  const stock = Number(body.stock);
  if (name.length < 3 || name.length > 160 || !category || !Number.isFinite(price) || price < 1 || price > 100_000_000 || !Number.isInteger(stock) || stock < 0 || stock > 1_000_000) {
    res.status(400).json({ error: "Enter a valid part name, category, price, and stock quantity" });
    return;
  }
  const products = await mongoCollection<ProductDocument>("products");
  const now = new Date();
  const product: ProductDocument = {
    id: newId("FL"),
    name,
    category,
    price,
    condition: body.condition === "Fairly Used" ? "Fairly Used" : "Brand New",
    vehicle: typeof body.vehicle === "string" ? body.vehicle.slice(0, 160) : "Fitment to confirm",
    partNumber: typeof body.partNumber === "string" ? body.partNumber.slice(0, 80) : "Not provided",
    stock,
    seller: user.name,
    sellerEmail: user.email,
    sellerId: user._id,
    location: typeof body.location === "string" ? body.location.slice(0, 160) : "Abuja, Nigeria",
    image: typeof body.image === "string" ? body.image.slice(0, 500) : "/manus-storage/public/async-images/QoWIZ3tLTg1lN4i6Ja1wy6/image-4.webp",
    verified: false,
    delivery: Boolean(body.delivery),
    rating: 0,
    status: "active",
    createdAt: now,
    updatedAt: now,
  };
  await products.insertOne(product);
  const { _id: _id, sellerId: _sellerId, sellerEmail: _sellerEmail, status: _status, createdAt: _createdAt, updatedAt: _updatedAt, ...publicProduct } = product;
  res.status(201).json({ product: publicProduct });
}));

router.patch("/products/:id", requireMarketplaceIdentity, requireMarketplaceRole("seller", "admin"), asyncRoute(async (req, res) => {
  const user = asIdentity(req); const updates: Record<string, unknown> = { updatedAt: new Date() };
  if (req.body?.stock !== undefined) { const stock = Number(req.body.stock); if (!Number.isInteger(stock) || stock < 0 || stock > 1_000_000) { res.status(400).json({ error: "Stock must be a non-negative whole number" }); return; } updates.stock = stock; }
  if (req.body?.status !== undefined) { if (!["active", "archived"].includes(req.body.status)) { res.status(400).json({ error: "Listing status is invalid" }); return; } updates.status = req.body.status; }
  if (req.body?.price !== undefined) { const price = Number(req.body.price); if (!Number.isFinite(price) || price < 1 || price > 100_000_000) { res.status(400).json({ error: "Price is invalid" }); return; } updates.price = price; }
  const result = await (await mongoCollection<ProductDocument>("products")).updateOne({ id: req.params.id, ...(user.role === "admin" ? {} : { sellerId: user._id }) }, { $set: updates });
  if (!result.matchedCount) { res.status(404).json({ error: "Listing not found" }); return; } res.json({ success: true });
}));

router.post("/orders", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];
  if (rawItems.length < 1 || rawItems.length > 30) {
    res.status(400).json({ error: "Add between one and 30 items to your order" });
    return;
  }
  const products = await mongoCollection<ProductDocument>("products");
  const lines: OrderLine[] = [];
  for (const raw of rawItems) {
    const productId = typeof raw?.productId === "string" ? raw.productId : "";
    const quantity = Number(raw?.quantity);
    if (!productId || !Number.isInteger(quantity) || quantity < 1 || quantity > 50) {
      res.status(400).json({ error: "Order item is invalid" });
      return;
    }
    const product = await products.findOne({ id: productId, status: "active" });
    if (!product || product.stock < quantity) {
      res.status(409).json({ error: `The requested quantity is no longer available for ${product?.name ?? "one item"}` });
      return;
    }
    const setting = await (await mongoCollection<any>("settings")).findOne({ key: "commission" }); const commissionPercent = Number(setting?.value ?? 0);
    lines.push({ itemId: randomUUID(), status: "Pending Payment", commissionPercent, grossNaira: product.price * quantity, commissionNaira: Math.round(product.price * quantity * commissionPercent / 100), sellerNetNaira: product.price * quantity - Math.round(product.price * quantity * commissionPercent / 100), productId, name: product.name, category: product.category, quantity, unitPrice: product.price, seller: product.seller, sellerId: product.sellerId ?? null, sellerEmail: product.sellerEmail?.toLowerCase() ?? null });
  }
  const totalNaira = lines.reduce((total, line) => total + line.unitPrice * line.quantity, 0);
  if (!Number.isSafeInteger(totalNaira) || totalNaira < 1) {
    res.status(400).json({ error: "Order total is invalid" });
    return;
  }
  const now = new Date();
  const order: OrderDocument = {
    reference: newId("FLORD"),
    buyerId: user._id,
    buyerEmail: user.email,
    items: lines,
    totalNaira,
    currency: "NGN",
    method: req.body?.method === "Seller delivery" ? "Seller delivery" : "Pickup",
    status: "Pending Payment",
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await mongoCollection<OrderDocument>("orders")).insertOne(order);
  res.status(201).json({ order: { ...order, id: order.reference, _id: result.insertedId } });
}));

router.get("/orders", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const orders = await mongoCollection<OrderDocument>("orders");
  const filter = user.role === "admin" ? {} : user.role === "seller" ? { "items.sellerId": user._id } : { buyerId: user._id };
  const rows = await orders.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ orders: rows.map((order) => { const visibleItems = (user.role === "seller" ? order.items.filter((item: any) => item.sellerId?.equals?.(user._id) || item.sellerEmail?.toLowerCase() === user.email.toLowerCase()) : order.items).map((item: any, index: number) => ({ ...item, itemId: item.itemId || `${order.reference}:${index}`, status: item.status || order.status })); return { ...order, items: visibleItems, id: order.reference, transactionId: order.reference, total: order.totalNaira, itemNames: visibleItems.map((item) => `${item.quantity} × ${item.name}`), placedAt: order.createdAt.toISOString() }; }) });
}));

router.post("/bookings", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const body = req.body ?? {};
  const mechanicId = typeof body.mechanicId === "string" ? body.mechanicId : "";
  const mechanic = await (await mongoCollection<any>("mechanics")).findOne({ id: mechanicId, status: "active" });
  if (!mechanic) {
    res.status(404).json({ error: "Mechanic not found" });
    return;
  }
  const serviceName = typeof body.serviceName === "string" ? body.serviceName.trim() : "";
  const service = (mechanic.services as Array<{ name: string }>).find((entry) => entry.name === serviceName);
  if (!service || serviceName.length > 120) {
    res.status(400).json({ error: "Choose a listed service" });
    return;
  }
  const vehicle = typeof body.vehicle === "string" ? body.vehicle.trim() : "";
  const location = typeof body.location === "string" ? body.location.trim() : "";
  const preferredDate = typeof body.preferredDate === "string" ? body.preferredDate.trim() : "";
  if (!vehicle || vehicle.length > 160 || !location || location.length > 160 || !preferredDate || preferredDate.length > 100) {
    res.status(400).json({ error: "Enter your vehicle, location, and preferred date" });
    return;
  }
  const now = new Date();
  const request: ServiceRequestDocument = {
    mechanicId,
    mechanicName: mechanic.name,
    mechanicEmail: mechanic.accountEmail.toLowerCase(),
    customerId: user._id,
    customerEmail: user.email,
    customerName: user.name,
    serviceName,
    vehicle,
    location,
    preferredDate,
    notes: typeof body.notes === "string" ? body.notes.trim().slice(0, 2000) : "",
    status: "New",
    createdAt: now,
    updatedAt: now,
  };
  const result = await (await mongoCollection<ServiceRequestDocument>("serviceRequests")).insertOne(request);
  res.status(201).json({ request: { ...request, id: result.insertedId.toHexString(), createdAt: now.toISOString() } });
}));

router.get("/bookings", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  let filter: Record<string, unknown>;
  if (user.role === "admin") filter = {};
  else if (user.role === "mechanic") filter = { mechanicEmail: user.email };
  else filter = { customerId: user._id };
  const requests = await mongoCollection<ServiceRequestDocument>("serviceRequests");
  const rows = await requests.find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ requests: rows.map((request) => ({ ...request, id: request._id?.toHexString(), createdAt: request.createdAt.toISOString() })) });
}));

router.patch("/bookings/:id/status", requireMarketplaceIdentity, requireMarketplaceRole("mechanic", "admin"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  if (!ObjectId.isValid(req.params.id)) {
    res.status(400).json({ error: "Booking ID is invalid" });
    return;
  }
  const allowed = ["Accepted", "Scheduled", "Completed", "Declined"] as const;
  const status = req.body?.status as typeof allowed[number];
  if (!allowed.includes(status)) {
    res.status(400).json({ error: "Booking status is invalid" });
    return;
  }
  const requests = await mongoCollection<ServiceRequestDocument>("serviceRequests");
  const result = await requests.updateOne(
    { _id: new ObjectId(req.params.id), ...(user.role === "admin" ? {} : { mechanicEmail: user.email }) },
    { $set: { status, updatedAt: new Date() } },
  );
  if (!result.matchedCount) {
    res.status(404).json({ error: "Booking not found" });
    return;
  }
  res.json({ success: true });
}));

router.post("/part-requests", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const body = req.body ?? {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const make = typeof body.make === "string" ? body.make.trim() : "";
  const model = typeof body.model === "string" ? body.model.trim() : "";
  if (name.length < 2 || name.length > 160 || !make || make.length > 80 || !model || model.length > 100) {
    res.status(400).json({ error: "Enter a part name, vehicle make, and model" });
    return;
  }
  let referenceImage: any = undefined;
  try { referenceImage = parseUpload(body.referenceImageDataUrl, "Part reference image"); if (referenceImage && referenceImage.mimeType === "application/pdf") throw new Error("Reference image must be JPEG, PNG, or WebP"); } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Reference image is invalid" }); return; }
  const request: PartRequestDocument = {
    ...(referenceImage ? { referenceImage } : {}),
    customerId: user._id,
    customerEmail: user.email,
    name,
    description: typeof body.description === "string" ? body.description.trim().slice(0, 2000) : "",
    make,
    model,
    year: typeof body.year === "string" ? body.year.trim().slice(0, 8) : "",
    partNumber: typeof body.partNumber === "string" ? body.partNumber.trim().slice(0, 80) : "",
    condition: typeof body.condition === "string" ? body.condition.slice(0, 40) : "Any condition",
    location: typeof body.location === "string" ? body.location.slice(0, 120) : "Abuja",
    status: "Sent to relevant sellers",
    createdAt: new Date(),
  };
  const result = await (await mongoCollection<PartRequestDocument>("partRequests")).insertOne(request);
  const { referenceImage: storedImage, ...safeRequest } = request; res.status(201).json({ request: { ...safeRequest, hasReferenceImage: Boolean(storedImage), ...(storedImage ? { referenceImage: publicUpload(storedImage) } : {}), id: result.insertedId.toHexString() } });
}));

router.get("/part-requests", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = asIdentity(req);
  const filter = user.role === "admin" || user.role === "seller" ? {} : { customerId: user._id };
  const rows = await (await mongoCollection<PartRequestDocument>("partRequests")).find(filter).sort({ createdAt: -1 }).limit(100).toArray();
  res.json({ requests: rows.map((request) => { const { referenceImage, ...safe } = request; return { ...safe, hasReferenceImage: Boolean(referenceImage), ...(referenceImage ? { referenceImage: publicUpload(referenceImage) } : {}), id: request._id?.toHexString(), createdAt: request.createdAt.toISOString() }; }) });
}));

router.get("/part-requests/:id/reference-image", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) { res.status(400).json({ error: "Request ID is invalid" }); return; }
  const user = asIdentity(req); const filter = { _id: new ObjectId(req.params.id), ...(user.role === "admin" || user.role === "seller" ? {} : { customerId: user._id }) };
  const request = await (await mongoCollection<PartRequestDocument>("partRequests")).findOne(filter);
  const image = request?.referenceImage;
  if (!image || typeof image.data !== "string") { res.status(404).json({ error: "Reference image not found" }); return; }
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Type": image.mimeType, "Content-Disposition": `inline; filename="${image.filename}"` });
  res.send(Buffer.from(image.data, "base64"));
}));

router.get("/session", asyncRoute(async (req, res) => {
  const identity = await getMarketplaceIdentity(req);
  res.json({ account: identity });
}));

export const marketplaceRouter = router;
