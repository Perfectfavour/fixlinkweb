import { MongoClient, type Collection, type Db, type Document } from "mongodb";

let client: MongoClient | null = null;
let database: Db | null = null;
let connectFlight: Promise<Db> | null = null;

export async function getMongoDatabase(): Promise<Db> {
  if (database) return database;
  if (connectFlight) return connectFlight;

  connectFlight = (async () => {
    const uri = process.env.MONGODB_URI;
    if (!uri) throw new Error("MongoDB is not configured");
    const nextClient = new MongoClient(uri, {
      appName: "FixLink AutoTech",
      serverSelectionTimeoutMS: 8_000,
      maxPoolSize: 20,
    });
    await nextClient.connect();
    // Never inherit the database path embedded in a shared URI during development.
    // Development data is isolated by database name unless explicitly overridden.
    const configuredDatabase = process.env.MONGODB_DATABASE?.trim();
    const databaseName = configuredDatabase || (process.env.NODE_ENV === "development" ? "fixlink_development" : "");
    const nextDatabase = databaseName ? nextClient.db(databaseName) : nextClient.db();

    await Promise.all([
      nextDatabase.collection("accounts").createIndex({ email: 1 }, { unique: true }),
      nextDatabase.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
      nextDatabase.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      nextDatabase.collection("products").createIndex({ category: 1, status: 1 }),
      nextDatabase.collection("products").createIndex({ sellerId: 1, createdAt: -1 }),
      nextDatabase.collection("products").createIndex({ category: 1, vehicle: 1, stock: 1, status: 1 }),
      nextDatabase.collection("mechanics").createIndex({ categories: 1, location: 1, status: 1 }),
      nextDatabase.collection("serviceListings").createIndex({ mechanicId: 1, category: 1, status: 1 }),
      nextDatabase.collection("orders").createIndex({ buyerId: 1, createdAt: -1 }),
      nextDatabase.collection("orders").createIndex({ reference: 1 }, { unique: true }),
      nextDatabase.collection("sellerSettlements").createIndex({ idempotencyKey: 1 }, { unique: true }),
      nextDatabase.collection("sellerSettlements").createIndex({ sellerId: 1, createdAt: -1 }),
      nextDatabase.collection("serviceRequests").createIndex({ customerId: 1, createdAt: -1 }),
      nextDatabase.collection("serviceRequests").createIndex({ mechanicId: 1, createdAt: -1 }),
      nextDatabase.collection("partRequests").createIndex({ customerId: 1, createdAt: -1 }),
      nextDatabase.collection("partRequests").createIndex({ status: 1, createdAt: -1 }),
      nextDatabase.collection("conversations").createIndex({ participantEmails: 1, updatedAt: -1 }),
      nextDatabase.collection("messages").createIndex({ conversationId: 1, createdAt: 1 }),
      nextDatabase.collection("quotes").createIndex({ partRequestId: 1, sellerId: 1 }),
      nextDatabase.collection("reviews").createIndex({ targetId: 1, createdAt: -1 }),
      nextDatabase.collection("reviews").createIndex({ authorId: 1, eligibilityId: 1 }, { unique: true, sparse: true }),
      nextDatabase.collection("sellerApplications").createIndex({ sellerId: 1 }, { unique: true }),
      nextDatabase.collection("sellerApplications").createIndex({ status: 1, submittedAt: -1 }),
      nextDatabase.collection("savedParts").createIndex({ userId: 1, productId: 1 }, { unique: true }),
      nextDatabase.collection("notifications").createIndex({ recipientId: 1, createdAt: -1 }),
      nextDatabase.collection("reports").createIndex({ status: 1, createdAt: -1 }),
      nextDatabase.collection("settings").createIndex({ key: 1 }, { unique: true }),
    ]);

    client = nextClient;
    database = nextDatabase;
    return nextDatabase;
  })().catch((error: unknown) => {
    connectFlight = null;
    throw error;
  });

  return connectFlight;
}

export async function mongoCollection<T extends Document>(name: string): Promise<Collection<T>> {
  return (await getMongoDatabase()).collection<T>(name);
}

export async function closeMongoConnection(): Promise<void> {
  const activeClient = client;
  client = null;
  database = null;
  connectFlight = null;
  if (activeClient) await activeClient.close();
}
