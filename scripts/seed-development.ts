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

const reviewText = "Development seed fixture for testing review and rating displays. This is not customer feedback.";
const reviewFixtures: Array<{ targetType: "product" | "mechanic"; targetId: string; ratings: number[] }> = [
  { targetType: "product", targetId: "FL-1048", ratings: [5, 5, 5, 5, 5, 5, 5, 5, 4] },
  { targetType: "product", targetId: "FL-1051", ratings: [5, 5, 5, 4] },
  { targetType: "product", targetId: "FL-1064", ratings: [5, 5, 5, 5] },
  { targetType: "product", targetId: "FL-1070", ratings: [5, 5, 5, 4, 4, 5] },
  { targetType: "product", targetId: "FL-1083", ratings: [5, 5, 5, 4] },
  { targetType: "product", targetId: "FL-1092", ratings: [5, 5, 5, 5, 5, 5, 5, 5, 4] },
  { targetType: "mechanic", targetId: "musa-bello", ratings: [5, 5, 5, 5, 5, 5, 5, 5, 4] },
  { targetType: "mechanic", targetId: "aisha-sule", ratings: [5, 5, 5, 4] },
  { targetType: "mechanic", targetId: "ibrahim-yakubu", ratings: [5, 5, 4] },
  { targetType: "mechanic", targetId: "chioma-okafor", ratings: [5, 5, 5, 5, 5, 5, 5, 5, 4] },
];

async function main() {
  await client.connect();
  const db = client.db(databaseName);
  const accounts = db.collection("accounts");
  const mechanics = db.collection("mechanics");
  const products = db.collection("products");
  const reviews = db.collection("reviews");
  const sellerId = new ObjectId("65f000000000000000000001");
  const buyerId = new ObjectId("65f000000000000000000006");
  const sellerEmail = "seller@fixlink.test";
  const accountsToSeed = [
    ...MECHANICS.map((m, index) => ({ _id: new ObjectId((0x65f000000000000000000002n + BigInt(index)).toString(16).padStart(24, "0")), name: m.name, email: m.accountEmail.toLowerCase(), role: "mechanic", status: "active" })),
    { _id: sellerId, name: "Garki Auto Hub", email: sellerEmail, role: "seller", status: "active" },
    { _id: buyerId, name: "FixLink Test Owner", email: "owner@fixlink.test", role: "buyer", status: "active" },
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

  let seededReviews = 0;
  for (const fixture of reviewFixtures) {
    for (const [index, rating] of fixture.ratings.entries()) {
      const reviewId = `R-SEED-${fixture.targetType.toUpperCase()}-${fixture.targetId}-${index + 1}`;
      const review = {
        id: reviewId,
        targetType: fixture.targetType,
        targetId: fixture.targetId,
        eligibilityId: `SEED-${fixture.targetType}-${fixture.targetId}-${index + 1}`,
        authorId: buyerId,
        authorName: "FixLink Test Owner",
        rating,
        text: reviewText,
        status: "published",
        seedData: true,
        createdAt: new Date(now.getTime() - index * 86_400_000),
      };
      await reviews.updateOne({ id: reviewId }, { $set: review }, { upsert: true });
      seededReviews += 1;
    }
    const collection = fixture.targetType === "product" ? products : mechanics;
    const averageRating = fixture.ratings.reduce((sum, rating) => sum + rating, 0) / fixture.ratings.length;
    await collection.updateOne({ id: fixture.targetId }, { $set: { rating: Number(averageRating.toFixed(1)), reviewCount: fixture.ratings.length, seedData: true, updatedAt: now } });
  }

  console.log(JSON.stringify({ database: databaseName, seededMechanics: MECHANICS.length, seededProducts: SEED_PRODUCTS.length, seededReviews, syntheticAccountCount: accountsToSeed.length, accountEmails: accountsToSeed.map((a) => a.email) }, null, 2));
}
main().catch((error) => { console.error(error instanceof Error ? error.message : "Development seed failed"); process.exitCode = 1; }).finally(async () => { await client.close(); });
