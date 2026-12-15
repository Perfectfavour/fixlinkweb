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
    const configuredDatabase = process.env.MONGODB_DATABASE?.trim();
    const nextDatabase = configuredDatabase
      ? nextClient.db(configuredDatabase)
      : nextClient.db();

    await Promise.all([
      nextDatabase.collection("accounts").createIndex({ email: 1 }, { unique: true }),
      nextDatabase.collection("sessions").createIndex({ tokenHash: 1 }, { unique: true }),
      nextDatabase.collection("sessions").createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 }),
      nextDatabase.collection("products").createIndex({ category: 1, status: 1 }),
      nextDatabase.collection("products").createIndex({ sellerId: 1, createdAt: -1 }),
      nextDatabase.collection("orders").createIndex({ buyerId: 1, createdAt: -1 }),
      nextDatabase.collection("serviceRequests").createIndex({ customerId: 1, createdAt: -1 }),
      nextDatabase.collection("serviceRequests").createIndex({ mechanicId: 1, createdAt: -1 }),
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
