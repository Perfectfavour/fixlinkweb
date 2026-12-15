import "dotenv/config";
import { closeMongoConnection, mongoCollection } from "../server/marketplace/mongo";
import { authInternals } from "../server/marketplace/auth";

type AdminAccount = {
  name: string;
  email: string;
  passwordHash: string;
  role: "admin";
  status: "active";
  createdAt: Date;
  updatedAt: Date;
};

async function main() {
  if (process.env.FIXLINK_ALLOW_ADMIN_BOOTSTRAP !== "true") {
    throw new Error("Set FIXLINK_ALLOW_ADMIN_BOOTSTRAP=true to explicitly allow this one-time operation");
  }
  const name = process.env.ADMIN_NAME?.trim() || "FixLink Administrator";
  const email = authInternals.normalizeEmail(process.env.ADMIN_EMAIL);
  const password = process.env.ADMIN_PASSWORD;
  if (!email || !authInternals.validPassword(password)) {
    throw new Error("Provide a valid ADMIN_EMAIL and an ADMIN_PASSWORD of at least 10 characters");
  }
  const accounts = await mongoCollection<AdminAccount>("accounts");
  if (await accounts.findOne({ email }, { projection: { _id: 1 } })) {
    throw new Error("That administrator email already exists; no account was changed");
  }
  const now = new Date();
  await accounts.insertOne({
    name,
    email,
    passwordHash: await authInternals.hashPassword(password),
    role: "admin",
    status: "active",
    createdAt: now,
    updatedAt: now,
  });
  console.log("Administrator account created.");
}

main()
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : "Administrator bootstrap failed");
    process.exitCode = 1;
  })
  .finally(() => closeMongoConnection().catch(() => undefined));
