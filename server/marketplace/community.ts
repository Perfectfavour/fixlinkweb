import { randomUUID } from "node:crypto";
import { Router, type Request, type Response, type NextFunction } from "express";
import { ObjectId } from "mongodb";
import { getMarketplaceIdentity, requireMarketplaceIdentity, requireMarketplaceRole } from "./auth";
import { mongoCollection } from "./mongo";

const router = Router();
type Role = "buyer" | "mechanic" | "seller" | "admin";
type Identity = { _id: ObjectId; name: string; email: string; role: Role };
type Provider = { _id?: ObjectId; id: string; accountId?: ObjectId; accountEmail: string; name: string; business: string; location: string; rating: number; reviewCount: number; yearsExperience: number; categories: string[]; specialties: string[]; services: { name: string; category: string; fromPrice: number; duration: string }[]; availability: string; responseTime: string; status: "active" | "pending" | "archived" };
const asyncRoute = (fn: (req: Request, res: Response) => Promise<void>) => (req: Request, res: Response, next: NextFunction) => { void fn(req, res).catch(next); };
const identity = (req: Request) => req.marketplaceIdentity as Identity;
const id = () => randomUUID().replaceAll("-", "").slice(0, 20).toUpperCase();
const ownEmail = (email: string) => email.toLowerCase();

export async function resolveProductConversationPeer(user: Pick<Identity, "role" | "email">, contextId: string) {
  const product = await (await mongoCollection<any>("products")).findOne({ id: contextId, status: "active" });
  if (!product || user.role === "seller" || product.sellerEmail?.toLowerCase() === user.email.toLowerCase()) return null;
  return (await mongoCollection<any>("accounts")).findOne({ email: product.sellerEmail?.toLowerCase(), status: { $ne: "suspended" } });
}

router.get("/mechanics", asyncRoute(async (_req, res) => {
  const rows = await (await mongoCollection<Provider>("mechanics")).find({ status: "active", availability: { $ne: "Unavailable" } }).sort({ rating: -1, reviewCount: -1 }).limit(200).toArray();
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({ mechanics: rows.map(({ _id, accountId: _accountId, accountEmail: _email, status: _status, ...provider }) => ({ ...provider, id: provider.id || _id?.toHexString() })) });
}));

router.get("/service-listings/mine", requireMarketplaceIdentity, requireMarketplaceRole("mechanic", "admin"), asyncRoute(async (req, res) => {
  const user = identity(req); const profile = await (await mongoCollection<Provider>("mechanics")).findOne(user.role === "admin" ? { id: String(req.query.id || "") } : { accountId: user._id });
  if (!profile) { res.status(404).json({ error: "Service profile not found" }); return; }
  const { _id, accountId: _accountId, accountEmail: _email, ...mechanic } = profile; res.json({ mechanic });
}));

router.post("/service-listings", requireMarketplaceIdentity, requireMarketplaceRole("mechanic"), asyncRoute(async (req, res) => {
  const user = identity(req); const body = req.body ?? {};
  const categories = Array.isArray(body.categories) ? body.categories.filter((v: unknown) => typeof v === "string").map((v: string) => v.trim()).filter(Boolean).slice(0, 20) : [];
  const services = Array.isArray(body.services) ? body.services.slice(0, 30).map((s: any) => ({ name: typeof s?.name === "string" ? s.name.trim().slice(0, 120) : "", category: typeof s?.category === "string" ? s.category.trim().slice(0, 80) : "", fromPrice: Number(s?.fromPrice) || 0, duration: typeof s?.duration === "string" ? s.duration.slice(0, 80) : "To be agreed" })).filter((s: any) => s.name && s.category) : [];
  if (!categories.length || !services.length) { res.status(400).json({ error: "Add at least one specialty and service" }); return; }
  const collection = await mongoCollection<Provider>("mechanics");
  const provider: Provider = { id: `M-${user._id.toHexString()}`, accountId: user._id, accountEmail: ownEmail(user.email), name: user.name, business: String(body.business || user.name).trim().slice(0, 160), location: String(body.location || "Abuja").trim().slice(0, 160), rating: 0, reviewCount: 0, yearsExperience: Math.max(0, Math.min(60, Number(body.yearsExperience) || 0)), categories, specialties: Array.isArray(body.specialties) ? body.specialties.filter((v: unknown) => typeof v === "string").map((v: string) => v.slice(0, 120)).slice(0, 30) : categories, services, availability: String(body.availability || "Taking bookings").slice(0, 80), responseTime: "Usually replies within 1 day", status: "active" };
  await collection.updateOne({ accountEmail: provider.accountEmail }, { $set: { ...provider, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } }, { upsert: true });
  res.status(201).json({ mechanic: provider });
}));

router.patch("/service-listings/:id", requireMarketplaceIdentity, requireMarketplaceRole("mechanic", "admin"), asyncRoute(async (req, res) => {
  const user = identity(req); const collection = await mongoCollection<Provider>("mechanics");
  const query = { id: req.params.id, ...(user.role === "admin" ? {} : { accountId: user._id }) }; const current = await collection.findOne(query);
  if (!current) { res.status(404).json({ error: "Service listing not found" }); return; }
  const body = req.body ?? {}; const patch: Record<string, unknown> = { updatedAt: new Date() };
  if (body.name !== undefined) { if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.length > 120) { res.status(400).json({ error: "Name is invalid" }); return; } patch.name = body.name.trim(); }
  if (body.business !== undefined) { if (typeof body.business !== "string" || !body.business.trim() || body.business.length > 160) { res.status(400).json({ error: "Business is invalid" }); return; } patch.business = body.business.trim(); }
  if (body.location !== undefined) { if (typeof body.location !== "string" || !body.location.trim() || body.location.length > 160) { res.status(400).json({ error: "Location is invalid" }); return; } patch.location = body.location.trim(); }
  if (body.yearsExperience !== undefined) { const v=Number(body.yearsExperience); if (!Number.isInteger(v)||v<0||v>60) { res.status(400).json({error:"yearsExperience must be 0–60"}); return; } patch.yearsExperience=v; }
  for (const key of ["categories", "specialties"] as const) if (body[key] !== undefined) { if (!Array.isArray(body[key]) || body[key].length > 30 || body[key].some((v: unknown) => typeof v !== "string" || !v.trim() || v.length > 120)) { res.status(400).json({error:`${key} is invalid`}); return; } patch[key]=body[key].map((v:string)=>v.trim()); }
  if (body.services !== undefined) { if (!Array.isArray(body.services)||body.services.length<1||body.services.length>30||body.services.some((v:any)=>!v||typeof v.name!=="string"||!v.name.trim()||v.name.length>120||typeof v.category!=="string"||!v.category.trim()||!Number.isFinite(Number(v.fromPrice))||Number(v.fromPrice)<0||typeof v.duration!=="string"||v.duration.length>80)) { res.status(400).json({error:"services are invalid"}); return; } patch.services=body.services.map((v:any)=>({name:v.name.trim(),category:v.category.trim(),fromPrice:Number(v.fromPrice),duration:v.duration})); }
  if (body.availability !== undefined) { if (!["Taking bookings","Available this week","Unavailable"].includes(body.availability)) { res.status(400).json({error:"Availability is invalid"}); return; } patch.availability=body.availability; }
  if (body.status !== undefined) { if (!(user.role === "admin" ? ["active","pending","archived"] : ["active","archived"]).includes(body.status)) { res.status(400).json({error:"Status is invalid"}); return; } patch.status=body.status; }
  if (user.role !== "admin" && (body.name !== undefined || body.location !== undefined)) await (await mongoCollection<any>("accounts")).updateOne({_id:user._id},{$set:{...(body.name !== undefined ? {name:patch.name} : {}),...(body.location !== undefined ? {location:patch.location} : {}),updatedAt:new Date()}});
  await collection.updateOne(query, {$set:patch}); const updated=await collection.findOne(query); if(updated){const {_id,accountId:_a,accountEmail:_e,...mechanic}=updated;res.json({mechanic});} else res.json({success:true});
}));

router.get("/recommendations/mechanics", asyncRoute(async (req, res) => {
  const categories = String(req.query.categories || "").split(",").map((v) => v.trim().toLowerCase()).filter(Boolean).slice(0, 20);
  let matched: Provider[] = [];
  if (categories.length) {
    matched = await (await mongoCollection<Provider>("mechanics")).find({ status: "active", availability: { $ne: "Unavailable" }, categories: { $in: categories.map((v) => new RegExp(`^${v.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}$`, "i")) } }).limit(100).toArray();
  }
  matched.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({ mechanics: matched.map(({ _id, accountId: _accountId, accountEmail: _email, status: _status, ...p }) => ({ ...p, id: p.id || _id?.toHexString(), matchReason: p.categories.filter((c) => categories.includes(c.toLowerCase())) })) });
}));

router.get("/recommendations/products", asyncRoute(async (req, res) => {
  const category = String(req.query.category || "").trim(); const vehicle = String(req.query.vehicle || "").trim();
  const products = await mongoCollection<any>("products");
  const query: Record<string, unknown> = { status: "active", stock: { $gt: 0 } };
  if (category) query.category = { $regex: `^${category.replace(/[.*+?^${}()|[\\]\\]/g, "\\$&")}$`, $options: "i" };
  const rows = await products.find(query).limit(100).toArray();
  const compatible = vehicle ? rows.filter((p) => String(p.vehicle || "").toLowerCase().includes(vehicle.toLowerCase()) || /all vehicles|universal/i.test(p.vehicle || "")) : rows;
  res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
  res.json({ products: compatible.sort((a, b) => (b.rating || 0) - (a.rating || 0)).slice(0, 20).map(({ _id, sellerId: _sellerId, sellerEmail: _sellerEmail, ...p }) => p) });
}));

router.post("/conversations", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = identity(req);
  const contextType = String(req.body?.contextType || "");
  const contextId = String(req.body?.contextId || "").trim();
  if (!contextId || contextId.length > 200) { res.status(400).json({ error: "Choose a marketplace record to start this conversation" }); return; }
  const accounts = await mongoCollection<any>("accounts");
  let peer: any = null;
  let canonicalContextId = contextId;
  if (contextType === "product") {
    peer = await resolveProductConversationPeer(user, contextId);
  } else if (contextType === "mechanic") {
    const mechanic = await (await mongoCollection<Provider>("mechanics")).findOne({ id: contextId, status: "active" });
    if (mechanic && user.role !== "seller" && mechanic.accountEmail.toLowerCase() !== user.email.toLowerCase()) peer = await accounts.findOne({ email: mechanic.accountEmail.toLowerCase(), status: { $ne: "suspended" } });
  } else if (contextType === "serviceRequest" && ObjectId.isValid(contextId)) {
    const booking = await (await mongoCollection<any>("serviceRequests")).findOne({ _id: new ObjectId(contextId) });
    if (booking && (booking.customerEmail.toLowerCase() === user.email.toLowerCase() || booking.mechanicEmail.toLowerCase() === user.email.toLowerCase())) {
      peer = await accounts.findOne({ email: (booking.customerEmail.toLowerCase() === user.email.toLowerCase() ? booking.mechanicEmail : booking.customerEmail).toLowerCase(), status: { $ne: "suspended" } });
    }
  } else if (contextType === "quote") {
    const quote = await (await mongoCollection<any>("quotes")).findOne({ id: contextId, $or: [{ customerEmail: user.email.toLowerCase() }, { sellerEmail: user.email.toLowerCase() }] });
    if (quote) peer = await accounts.findOne({ email: (quote.customerEmail.toLowerCase() === user.email.toLowerCase() ? quote.sellerEmail : quote.customerEmail).toLowerCase(), status: { $ne: "suspended" } });
  } else if (contextType === "order") {
    const order = await (await mongoCollection<any>("orders")).findOne({ reference: contextId, $or: [{ buyerId: user._id }, { "items.sellerId": user._id }] });
    if (order) {
      const peerEmail = order.buyerEmail.toLowerCase() === user.email.toLowerCase() ? order.items.find((x: any) => x.sellerEmail)?.sellerEmail : order.buyerEmail;
      if (peerEmail && peerEmail.toLowerCase() !== user.email.toLowerCase()) peer = await accounts.findOne({ email: peerEmail.toLowerCase(), status: { $ne: "suspended" } });
    }
  } else if (contextType === "partRequest" && ObjectId.isValid(contextId)) {
    const request = await (await mongoCollection<any>("partRequests")).findOne({ _id: new ObjectId(contextId) });
    if (request && user.role === "seller") {
      const priorQuote = await (await mongoCollection<any>("quotes")).findOne({ partRequestId: contextId, sellerEmail: user.email.toLowerCase() });
      if (priorQuote) peer = await accounts.findOne({ email: request.customerEmail.toLowerCase(), status: { $ne: "suspended" } });
    }
  } else { res.status(400).json({ error: "Conversation context is not supported" }); return; }
  if (!peer) { res.status(404).json({ error: "No authorized marketplace participant is available for this record" }); return; }
  const peerEmail = String(peer.email).toLowerCase();
  const participantEmails = [user.email.toLowerCase(), peerEmail].sort();
  const conversations = await mongoCollection<any>("conversations");
  let conversation = await conversations.findOne({ participantEmails, contextType, contextId: canonicalContextId });
  if (!conversation) {
    const now = new Date(); const doc = { id: `C-${id()}`, participantEmails, participants: [{ email: user.email.toLowerCase(), name: user.name }, { email: peerEmail, name: peer.name }], contextType, contextId: canonicalContextId, createdAt: now, updatedAt: now };
    await conversations.insertOne(doc); conversation = doc;
  }
  res.status(201).json({ conversation });
}));
router.get("/conversations", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = identity(req); const conversations = await mongoCollection<any>("conversations");
  const rows = await conversations.find({ participantEmails: user.email.toLowerCase() }).sort({ updatedAt: -1 }).limit(100).toArray(); res.json({ conversations: rows });
}));

router.get("/conversations/:id/messages", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = identity(req); const conversations = await mongoCollection<any>("conversations"); const conversation = await conversations.findOne({ id: req.params.id, participantEmails: user.email.toLowerCase() });
  if (!conversation) { res.status(404).json({ error: "Conversation not found" }); return; }
  const messages = await (await mongoCollection<any>("messages")).find({ conversationId: req.params.id }).sort({ createdAt: 1 }).limit(500).toArray(); res.json({ messages });
}));

router.post("/conversations/:id/messages", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = identity(req); const body = String(req.body?.body || "").trim(); if (!body || body.length > 4000) { res.status(400).json({ error: "Message must be 1–4000 characters" }); return; }
  const conversations = await mongoCollection<any>("conversations"); const conversation = await conversations.findOne({ id: req.params.id, participantEmails: user.email.toLowerCase() }); if (!conversation) { res.status(404).json({ error: "Conversation not found" }); return; }
  const message = { id: `MSG-${id()}`, conversationId: req.params.id, senderEmail: user.email.toLowerCase(), senderName: user.name, body, createdAt: new Date() }; await (await mongoCollection<any>("messages")).insertOne(message); await conversations.updateOne({ id: req.params.id }, { $set: { updatedAt: message.createdAt, lastMessage: body } }); res.status(201).json({ message });
}));

router.get("/quotes", requireMarketplaceIdentity, asyncRoute(async (req, res) => {
  const user = identity(req); const filter = user.role === "admin" ? {} : user.role === "seller" ? { sellerEmail: user.email.toLowerCase() } : { customerEmail: user.email.toLowerCase() };
  const rows = await (await mongoCollection<any>("quotes")).find(filter).sort({ createdAt: -1 }).limit(200).toArray(); res.json({ quotes: rows });
}));

router.post("/part-requests/:id/quotes", requireMarketplaceIdentity, requireMarketplaceRole("seller"), asyncRoute(async (req, res) => {
  const user = identity(req); if (!ObjectId.isValid(req.params.id)) { res.status(400).json({ error: "Part request ID is invalid" }); return; }
  const request = await (await mongoCollection<any>("partRequests")).findOne({ _id: new ObjectId(req.params.id) }); if (!request) { res.status(404).json({ error: "Part request not found" }); return; }
  const price = Number(req.body?.price); const validity = String(req.body?.validUntil || "").slice(0, 60); const availability = String(req.body?.availability || "").slice(0, 120);
  if (!Number.isSafeInteger(price) || price < 1 || price > 100_000_000 || !availability || !validity) { res.status(400).json({ error: "Enter a valid price, availability, and validity" }); return; }
  const quote = { id: `Q-${id()}`, partRequestId: req.params.id, customerId: request.customerId, customerEmail: request.customerEmail, sellerId: user._id, sellerEmail: user.email.toLowerCase(), sellerName: user.name, requestName: request.name, price, availability, validUntil: validity, status: "Awaiting response", createdAt: new Date(), updatedAt: new Date() };
  await (await mongoCollection<any>("quotes")).insertOne(quote); res.status(201).json({ quote });
}));

router.patch("/quotes/:id/status", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const user = identity(req); const status = req.body?.status; if (!["Accepted", "Declined"].includes(status)) { res.status(400).json({ error: "Quote status is invalid" }); return; }
  const result = await (await mongoCollection<any>("quotes")).updateOne({ id: req.params.id, customerEmail: user.email.toLowerCase(), status: "Awaiting response" }, { $set: { status, updatedAt: new Date() } });
  if (!result.matchedCount) { res.status(404).json({ error: "Quote not found or already answered" }); return; } res.json({ success: true });
}));

router.get("/reviews", asyncRoute(async (req, res) => {
  const targetId = String(req.query.targetId || ""); if (!targetId) { res.status(400).json({ error: "targetId is required" }); return; }
  const rows = await (await mongoCollection<any>("reviews")).find({ targetId, status: "published" }).sort({ createdAt: -1 }).limit(100).toArray(); res.json({ reviews: rows.map(({ _id, ...r }) => r) });
}));

router.post("/reviews", requireMarketplaceIdentity, requireMarketplaceRole("buyer", "mechanic"), asyncRoute(async (req, res) => {
  const user = identity(req); const { targetType, targetId, eligibilityId } = req.body ?? {}; const rating = Number(req.body?.rating); const text = String(req.body?.text || "").trim();
  if (!["product", "mechanic"].includes(targetType) || typeof targetId !== "string" || !targetId || !Number.isInteger(rating) || rating < 1 || rating > 5 || text.length > 2000) { res.status(400).json({ error: "Review details are invalid" }); return; }
  let eligible = false; let verifiedEligibilityId = String(eligibilityId || targetId);
  if (targetType === "product") {
    const order = await (await mongoCollection<any>("orders")).findOne({ buyerId: user._id, status: "Completed", "items.productId": targetId, ...(typeof eligibilityId === "string" && eligibilityId !== targetId ? { reference: eligibilityId } : {}) });
    eligible = Boolean(order); if (order) verifiedEligibilityId = order.reference;
  } else eligible = Boolean(await (await mongoCollection<any>("serviceRequests")).findOne({ _id: ObjectId.isValid(String(eligibilityId)) ? new ObjectId(String(eligibilityId)) : null, customerId: user._id, mechanicId: targetId, status: "Completed" }));
  if (!eligible) { res.status(403).json({ error: "A completed purchase or service is required to review" }); return; }
  const review = { id: `R-${id()}`, targetType, targetId, eligibilityId: verifiedEligibilityId, authorId: user._id, authorName: user.name, rating, text, status: "published", createdAt: new Date() };
  try { await (await mongoCollection<any>("reviews")).insertOne(review); } catch { res.status(409).json({ error: "A review was already submitted for this transaction" }); return; }
  const collection = targetType === "product" ? "products" : "mechanics"; await (await mongoCollection<any>(collection)).updateOne({ id: targetId }, [{ $set: { reviewCount: { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] }, rating: { $divide: [{ $add: [{ $multiply: [{ $ifNull: ["$rating", 0] }, { $ifNull: ["$reviewCount", 0] }] }, rating] }, { $add: [{ $ifNull: ["$reviewCount", 0] }, 1] }] } } }]);
  res.status(201).json({ review });
}));

router.get("/session", asyncRoute(async (req, res) => { const account = await getMarketplaceIdentity(req); res.json({ account }); }));
export const marketplaceCommunityRouter = router;
