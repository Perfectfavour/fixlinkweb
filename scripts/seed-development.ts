import "dotenv/config";
import { randomBytes, scryptSync } from "node:crypto";
import { MongoClient, ObjectId } from "mongodb";
import { MECHANICS } from "../client/src/lib/mechanics";
import { SEED_PRODUCTS } from "../client/src/lib/demo-marketplace";

if (process.env.NODE_ENV !== "development") throw new Error("Refusing to seed unless NODE_ENV=development");
if (process.env.SEED_FIXLINK_DEVELOPMENT !== "true") throw new Error("Set SEED_FIXLINK_DEVELOPMENT=true to confirm this development-only seed");
const uri = process.env.MONGODB_URI;
if (!uri) throw new Error("Development MongoDB URI is not configured");
const databaseName = process.env.MONGODB_DATABASE?.trim() || "fixlink_development";
if (!databaseName.includes("dev") && !databaseName.includes("development")) throw new Error("Refusing to seed a database whose name does not clearly identify development");
const client = new MongoClient(uri, { appName: "FixLink Development Seeder", serverSelectionTimeoutMS: 8000 });
const now = new Date();
const passwordHash = () => {
  const salt = randomBytes(16);
  const digest = scryptSync(randomBytes(48).toString("base64url"), salt, 64);
  return `scrypt$${salt.toString("base64url")}$${digest.toString("base64url")}`;
};

async function main() {
  await client.connect();
  const db = client.db(databaseName);
  const accounts = db.collection("accounts");
  const mechanics = db.collection("mechanics");
  const products = db.collection("products");
  const sellerId = new ObjectId("65f000000000000000000001");
  const sellerEmail = "seller@fixlink.test";
  const accountsToSeed = [
    ...MECHANICS.map((m, index) => ({ _id: new ObjectId((0x65f000000000000000000002n + BigInt(index)).toString(16).padStart(24, "0")), name: m.name, email: m.accountEmail.toLowerCase(), role: "mechanic", status: "active" })),
    { _id: sellerId, name: "Garki Auto Hub", email: sellerEmail, role: "seller", status: "active" },
  ];
  for (const account of accountsToSeed) {
    await accounts.updateOne({ email: account.email }, { $setOnInsert: { ...account, passwordHash: passwordHash(), createdAt: now, updatedAt: now, seedData: true } }, { upsert: true });
  }
  for (const mechanic of MECHANICS) {
    await mechanics.updateOne({ id: mechanic.id }, { $set: { ...mechanic, accountEmail: mechanic.accountEmail.toLowerCase(), accountId: accountsToSeed.find((a) => a.email === mechanic.accountEmail.toLowerCase())?._id, status: "active", seedData: true, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
  }
  for (const product of SEED_PRODUCTS) {
    await products.updateOne({ id: product.id }, { $set: { ...product, sellerEmail, sellerId, status: "active", seedData: true, updatedAt: now }, $setOnInsert: { createdAt: now } }, { upsert: true });
  }
  console.log(JSON.stringify({ database: databaseName, seededMechanics: MECHANICS.length, seededProducts: SEED_PRODUCTS.length, syntheticAccountCount: accountsToSeed.length, accountEmails: accountsToSeed.map((a) => a.email) }, null, 2));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Development seed failed"); process.exitCode = 1; }).finally(async () => { await client.close(); });
