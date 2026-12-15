import { Router, type Request, type Response, type NextFunction } from "express";
import { ObjectId } from "mongodb";
import { requireMarketplaceIdentity, requireMarketplaceRole } from "./auth";
import { mongoCollection } from "./mongo";
import { isFulfillmentTransitionAllowed, orderHasSeller, validCommissionPercent } from "./policies";
import { parseUpload, publicUpload } from "./uploads";

const router = Router();
const asyncRoute = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const me = (req: Request) => req.marketplaceIdentity!;
const text = (v: unknown, max: number) => typeof v === "string" ? v.trim().slice(0, max) : "";

// Seller application documents contain only reviewable business metadata and evidence URLs; never credentials.
router.post("/seller-applications", requireMarketplaceIdentity, requireMarketplaceRole("seller"), asyncRoute(async (req, res) => {
  const user = me(req); const businessName = text(req.body?.businessName, 160); const registrationNumber = text(req.body?.registrationNumber, 100);
  let evidence: any[];
  try {
    evidence = Array.isArray(req.body?.evidence) ? req.body.evidence.slice(0, 10).map((item: any) => {
      const label = text(item?.label, 80);
      if (!label) throw new Error("Each evidence item needs a label");
      if (typeof item?.dataUrl === "string") return parseUpload(item.dataUrl, label);
      const url = text(item?.url, 500);
      if (!/^https:\/\//i.test(url)) throw new Error("Provide a valid HTTPS evidence link or PDF/image upload");
      return { label, url };
    }) : [];
  } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Evidence is invalid" }); return; }
  if (!businessName || evidence.some((item: any) => !item)) { res.status(400).json({ error: "Provide a business name and valid evidence" }); return; }
  const collection = await mongoCollection<any>("sellerApplications"); const now = new Date();
  const doc = { sellerId: user._id, email: user.email, businessName, registrationNumber, evidence, status: "pending", submittedAt: now, updatedAt: now };
  await collection.updateOne({ sellerId: user._id }, { $set: doc }, { upsert: true }); res.status(201).json({ application: { ...doc, evidence: evidence.map((item: any) => item.data ? publicUpload(item) : item), id: user._id.toHexString() } });
}));
router.get("/seller-applications/mine", requireMarketplaceIdentity, requireMarketplaceRole("seller", "admin"), asyncRoute(async (req, res) => {
  const user = me(req); const filter = user.role === "admin" ? {} : { sellerId: user._id };
  const rows = await (await mongoCollection<any>("sellerApplications")).find(filter).sort({ submittedAt: -1 }).limit(200).toArray(); res.json({ applications: rows.map(({ _id, ...row }) => ({ ...row, evidence: (row.evidence || []).map((item: any) => item.data ? publicUpload(item) : item), id: row.sellerId?.toHexString?.() })) });
}));
router.get("/admin/seller-applications/:sellerId/evidence/:evidenceId", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (req, res) => {
  if (!ObjectId.isValid(req.params.sellerId)) { res.status(400).json({ error: "Seller ID is invalid" }); return; }
  const application = await (await mongoCollection<any>("sellerApplications")).findOne({ sellerId: new ObjectId(req.params.sellerId) });
  const upload = application?.evidence?.find((item: any) => item.id === req.params.evidenceId && typeof item.data === "string");
  if (!upload) { res.status(404).json({ error: "Evidence file not found" }); return; }
  res.set({ "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff", "Content-Type": upload.mimeType, "Content-Disposition": `inline; filename="${upload.filename}"` });
  res.send(Buffer.from(upload.data, "base64"));
}));
router.patch("/admin/seller-applications/:sellerId", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (req, res) => {
  if (!ObjectId.isValid(req.params.sellerId) || !["approved", "rejected"].includes(req.body?.decision)) { res.status(400).json({ error: "Application decision or seller ID is invalid" }); return; }
  const sellerId = new ObjectId(req.params.sellerId); const decision = req.body.decision; const accounts = await mongoCollection<any>("accounts");
  const account = await accounts.findOne({ _id: sellerId, role: "seller" }); if (!account) { res.status(404).json({ error: "Seller account not found" }); return; }
  await (await mongoCollection<any>("sellerApplications")).updateOne({ sellerId }, { $set: { status: decision, reviewedAt: new Date(), reviewedBy: me(req)._id } });
  await accounts.updateOne({ _id: sellerId }, { $set: { status: decision === "approved" ? "active" : "suspended", updatedAt: new Date() } }); res.json({ success: true });
}));

router.get("/profile", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const account = await (await mongoCollection<any>("accounts")).findOne({ _id: user._id }, { projection: { passwordHash: 0 } });
  if (!account) { res.status(404).json({ error: "Profile not found" }); return; } res.json({ profile: account });
}));
router.patch("/profile", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const name = text(req.body?.name, 100); const phone = text(req.body?.phone, 40); const location = text(req.body?.location, 160);
  if (!name || name.length < 2 || (req.body?.phone !== undefined && !/^\+?[0-9 ()-]{7,40}$/.test(phone))) { res.status(400).json({ error: "Profile values are invalid" }); return; }
  const fields: Record<string, unknown> = { name, updatedAt: new Date() }; if (req.body?.phone !== undefined) fields.phone = phone; if (req.body?.location !== undefined) fields.location = location;
  await (await mongoCollection<any>("accounts")).updateOne({ _id: user._id }, { $set: fields }); res.json({ success: true, profile: { name, ...(req.body?.phone !== undefined ? { phone } : {}), ...(req.body?.location !== undefined ? { location } : {}) } });
}));

router.get("/admin/commission", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (_req, res) => {
  const setting = await (await mongoCollection<any>("settings")).findOne({ key: "commission" }); res.json({ commissionPercent: setting?.value ?? 0 });
}));
router.patch("/admin/commission", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (req, res) => {
  const value = Number(req.body?.commissionPercent); if (!validCommissionPercent(value)) { res.status(400).json({ error: "Commission must be between 0 and 100 percent" }); return; }
  await (await mongoCollection<any>("settings")).updateOne({ key: "commission" }, { $set: { value, updatedAt: new Date(), updatedBy: me(req)._id } }, { upsert: true }); res.json({ commissionPercent: value });
}));

router.patch("/orders/:id/items/:itemId/fulfillment", requireMarketplaceIdentity, requireMarketplaceRole("seller", "admin"), asyncRoute(async (req, res) => {
  const user=me(req); if(!ObjectId.isValid(req.params.id)||!req.params.itemId||req.params.itemId.length>100||!["Processing","Completed","Cancelled"].includes(req.body?.status)){res.status(400).json({error:"Order, item, or fulfillment status is invalid"});return;}
  const orders=await mongoCollection<any>("orders");const order=await orders.findOne({_id:new ObjectId(req.params.id)});if(!order){res.status(404).json({error:"Order not found"});return;}
  const line=order.items.find((item:any)=>item.itemId===req.params.itemId);if(!line){res.status(404).json({error:"Order item not found"});return;}
  if(user.role!=="admin"&&!line.sellerId?.equals?.(user._id)&&line.sellerEmail?.toLowerCase()!==user.email.toLowerCase()){res.status(403).json({error:"This order item does not belong to you"});return;}
  if(!isFulfillmentTransitionAllowed(line.status||order.status,req.body.status)){res.status(409).json({error:"Fulfillment status transition is not allowed"});return;}
  await orders.updateOne({_id:order._id,"items.itemId":req.params.itemId},{$set:{"items.$.status":req.body.status,updatedAt:new Date(),fulfillmentUpdatedBy:user._id}});
  const updated=await orders.findOne({_id:order._id});const states=updated.items.map((i:any)=>i.status||updated.status);const aggregate=states.every((v:string)=>v==="Completed")?"Completed":states.every((v:string)=>v==="Cancelled")?"Cancelled":states.some((v:string)=>v==="Processing"||v==="Completed")?"Processing":states.every((v:string)=>v==="Pending Payment")?"Pending Payment":"Paid";
  await orders.updateOne({_id:order._id},{$set:{status:aggregate,updatedAt:new Date()}});res.json({success:true,itemId:req.params.itemId,status:req.body.status,orderStatus:aggregate});
}));
router.patch("/orders/:id/fulfillment", requireMarketplaceIdentity, requireMarketplaceRole("seller","admin"), asyncRoute(async (req,res)=>{
  const user=me(req);const status=req.body?.status;if(!ObjectId.isValid(req.params.id)||!["Processing","Completed","Cancelled"].includes(status)){res.status(400).json({error:"Order ID or fulfillment status is invalid"});return;}
  const orders=await mongoCollection<any>("orders");const order=await orders.findOne({_id:new ObjectId(req.params.id)});if(!order){res.status(404).json({error:"Order not found"});return;}
  const owned=order.items.map((item:any,index:number)=>({item,index})).filter(({item}:any)=>user.role==="admin"||item.sellerId?.equals?.(user._id)||item.sellerEmail?.toLowerCase()===user.email.toLowerCase());if(!owned.length){res.status(403).json({error:"This order has no items belonging to you"});return;}
  if(owned.some(({item}:any)=>!isFulfillmentTransitionAllowed(item.status||order.status,status))){res.status(409).json({error:"Fulfillment status transition is not allowed for one or more items"});return;}
  const set:Record<string,unknown>={updatedAt:new Date(),fulfillmentUpdatedBy:user._id};owned.forEach(({index}:any)=>set[`items.${index}.status`]=status);await orders.updateOne({_id:order._id},{$set:set});
  const updated=await orders.findOne({_id:order._id});const states=updated.items.map((i:any)=>i.status||updated.status);const aggregate=states.every((v:string)=>v==="Completed")?"Completed":states.every((v:string)=>v==="Cancelled")?"Cancelled":states.some((v:string)=>v==="Processing"||v==="Completed")?"Processing":states.every((v:string)=>v==="Pending Payment")?"Pending Payment":"Paid";await orders.updateOne({_id:order._id},{$set:{status:aggregate}});res.json({success:true,status:aggregate});
}));
router.get("/seller-settlements", requireMarketplaceIdentity, requireMarketplaceRole("seller","admin"), asyncRoute(async(req,res)=>{const user=me(req);const filter=user.role==="admin"?{}:{sellerId:user._id};const rows=await(await mongoCollection<any>("sellerSettlements")).find(filter).sort({createdAt:-1}).limit(500).toArray();res.json({settlements:rows.map(({_id,...row})=>row),accountingOnly:true,includesGatewayFees:false,payoutExecuted:false});}));

router.get("/saved-parts", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const rows = await (await mongoCollection<any>("savedParts")).find({ userId: user._id }).sort({ createdAt: -1 }).limit(300).toArray(); res.json({ savedParts: rows.map(({ _id, ...r }) => r) });
}));
router.post("/saved-parts", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const productId = text(req.body?.productId, 100); if (!productId) { res.status(400).json({ error: "productId is required" }); return; }
  const product = await (await mongoCollection<any>("products")).findOne({ id: productId, status: "active" }); if (!product) { res.status(404).json({ error: "Product not found" }); return; }
  const col = await mongoCollection<any>("savedParts"); await col.updateOne({ userId: user._id, productId }, { $setOnInsert: { userId: user._id, productId, createdAt: new Date() } }, { upsert: true }); res.status(201).json({ saved: true, productId });
}));
router.delete("/saved-parts/:productId", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const result = await (await mongoCollection<any>("savedParts")).deleteOne({ userId: me(req)._id, productId: text(req.params.productId, 100) }); res.json({ removed: result.deletedCount > 0 });
}));

router.get("/notifications", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const filter = user.role === "admin" ? {} : { recipientId: user._id }; const rows = await (await mongoCollection<any>("notifications")).find(filter).sort({ createdAt: -1 }).limit(100).toArray(); res.json({ notifications: rows.map(({ _id, ...r }) => ({ ...r, id: _id.toHexString() })) });
}));
router.post("/notifications", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (req, res) => {
  const recipientId = typeof req.body?.recipientId === "string" && ObjectId.isValid(req.body.recipientId) ? new ObjectId(req.body.recipientId) : null; const message = text(req.body?.message, 500); const title = text(req.body?.title, 120);
  if (!recipientId || !title || !message) { res.status(400).json({ error: "Valid recipient, title, and message are required" }); return; }
  if (!await (await mongoCollection<any>("accounts")).findOne({ _id: recipientId }, { projection: { _id: 1 } })) { res.status(404).json({ error: "Recipient not found" }); return; }
  const notification = { recipientId, title, message, read: false, createdAt: new Date() }; await (await mongoCollection<any>("notifications")).insertOne(notification); res.status(201).json({ notification });
}));
router.patch("/notifications/:id/read", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  if (!ObjectId.isValid(req.params.id)) { res.status(400).json({ error: "Notification ID is invalid" }); return; } const user = me(req);
  const result = await (await mongoCollection<any>("notifications")).updateOne({ _id: new ObjectId(req.params.id), ...(user.role === "admin" ? {} : { recipientId: user._id }) }, { $set: { read: true, readAt: new Date() } });
  if (!result.matchedCount) { res.status(404).json({ error: "Notification not found" }); return; } res.json({ success: true });
}));
router.post("/reports", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = me(req); const category = text(req.body?.category, 60); const description = text(req.body?.description, 2000); const targetId = text(req.body?.targetId, 120);
  if (!category || !description) { res.status(400).json({ error: "Report category and description are required" }); return; }
  const report = { reporterId: user._id, reporterRole: user.role, category, description, targetId, status: "open", createdAt: new Date() }; await (await mongoCollection<any>("reports")).insertOne(report); res.status(201).json({ success: true });
}));
router.get("/reports", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (_req, res) => {
  const rows = await (await mongoCollection<any>("reports")).find({}).sort({ createdAt: -1 }).limit(200).toArray(); res.json({ reports: rows.map(({ _id, ...r }) => r) });
}));

router.get("/admin/metrics", requireMarketplaceIdentity, requireMarketplaceRole("admin"), asyncRoute(async (_req, res) => {
  const accounts = await mongoCollection<any>("accounts"); const applications = await mongoCollection<any>("sellerApplications"); const products = await mongoCollection<any>("products"); const orders = await mongoCollection<any>("orders");
  const [registeredUsers, pendingSellerApplications, activeListings, openOrders] = await Promise.all([
    accounts.countDocuments({ role: { $ne: "admin" } }),
    applications.countDocuments({ status: "pending" }),
    products.countDocuments({ status: "active" }),
    orders.countDocuments({ status: { $nin: ["Completed", "Cancelled"] } }),
  ]);
  res.json({ registeredUsers, pendingSellerApplications, activeListings, openOrders });
}));

export const marketplaceAdminRouter = router;
