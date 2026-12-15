import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { Router, type Request, type Response } from "express";
import { ObjectId } from "mongodb";
import { parse as parseCookieHeader } from "cookie";
import { mongoCollection } from "./mongo";
import { parseUpload, publicUpload } from "./uploads";

const scrypt = promisify(scryptCallback);
const SESSION_COOKIE = "fixlink_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const HASH_BYTES = 64;
const COOKIE_OPTIONS = { httpOnly: true, secure: true, sameSite: "none" as const, path: "/" };

export type MarketplaceRole = "buyer" | "mechanic" | "seller" | "admin";
type AccountStatus = "active" | "pending" | "suspended";
type AccountDocument = {
  _id: ObjectId;
  name: string;
  email: string;
  passwordHash: string;
  role: MarketplaceRole;
  status: AccountStatus;
  createdAt: Date;
  updatedAt: Date;
};
type SessionDocument = {
  _id?: ObjectId;
  tokenHash: string;
  accountId: ObjectId;
  createdAt: Date;
  expiresAt: Date;
};

export type MarketplaceIdentity = Pick<AccountDocument, "_id" | "name" | "email" | "role" | "status">;

declare global {
  namespace Express {
    interface Request {
      marketplaceIdentity?: MarketplaceIdentity;
    }
  }
}

function normalizeEmail(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

function validPassword(value: unknown): value is string {
  return typeof value === "string" && value.length >= 10 && value.length <= 128;
}

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const derived = (await scrypt(password, salt, HASH_BYTES)) as Buffer;
  return `scrypt$${salt.toString("base64url")}$${derived.toString("base64url")}`;
}

async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  const [algorithm, saltText, hashText] = encoded.split("$");
  if (algorithm !== "scrypt" || !saltText || !hashText) return false;
  try {
    const salt = Buffer.from(saltText, "base64url");
    const expected = Buffer.from(hashText, "base64url");
    if (!salt.length || expected.length !== HASH_BYTES) return false;
    const actual = (await scrypt(password, salt, HASH_BYTES)) as Buffer;
    return timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function safeIdentity(account: AccountDocument): MarketplaceIdentity {
  return { _id: account._id, name: account.name, email: account.email, role: account.role, status: account.status };
}

function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_TTL_MS });
}

function getTokenHash(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function readSessionToken(req: Request): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  return parseCookieHeader(header)[SESSION_COOKIE];
}

async function createSession(accountId: ObjectId, res: Response): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await (await mongoCollection<SessionDocument>("sessions")).insertOne({
    tokenHash: getTokenHash(token),
    accountId,
    createdAt: now,
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
  });
  setSessionCookie(res, token);
}

export async function getMarketplaceIdentity(req: Request): Promise<MarketplaceIdentity | null> {
  const token = readSessionToken(req);
  if (typeof token !== "string" || token.length < 32 || token.length > 256) return null;
  const sessions = await mongoCollection<SessionDocument>("sessions");
  const session = await sessions.findOne({ tokenHash: getTokenHash(token), expiresAt: { $gt: new Date() } });
  if (!session) return null;
  const account = await (await mongoCollection<AccountDocument>("accounts")).findOne({ _id: session.accountId });
  if (!account || account.status !== "active") return null;
  return safeIdentity(account);
}

export async function requireMarketplaceIdentity(req: Request, res: Response, next: (error?: unknown) => void): Promise<void> {
  try {
    const identity = await getMarketplaceIdentity(req);
    if (!identity) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    req.marketplaceIdentity = identity;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireMarketplaceRole(...roles: MarketplaceRole[]) {
  return (req: Request, res: Response, next: (error?: unknown) => void): void => {
    const identity = req.marketplaceIdentity;
    if (!identity) {
      res.status(401).json({ error: "Authentication required" });
      return;
    }
    if (!roles.includes(identity.role)) {
      res.status(403).json({ error: "You do not have access to this action" });
      return;
    }
    next();
  };
}

export const marketplaceAuthRouter = Router();

marketplaceAuthRouter.post("/register", async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    const requestedRole = req.body?.role;
    if (name.length < 2 || name.length > 100 || !email || !validPassword(password)) {
      res.status(400).json({ error: "Enter a valid name and email, and a password of at least 10 characters" });
      return;
    }
    if (!(["buyer", "mechanic", "seller"] as unknown[]).includes(requestedRole)) {
      res.status(400).json({ error: "Choose a supported account type" });
      return;
    }
    const role = requestedRole as Exclude<MarketplaceRole, "admin">;
    const accounts = await mongoCollection<AccountDocument>("accounts");
    if (await accounts.findOne({ email }, { projection: { _id: 1 } })) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    const now = new Date();
    const status: AccountStatus = role === "seller" ? "pending" : "active";
    let sellerApplication: { businessName: string; registrationNumber: string; evidence: any[] } | null = null;
    if (role === "seller") {
      const businessName = typeof req.body?.businessName === "string" ? req.body.businessName.trim().slice(0, 160) : name;
      const evidenceInput = Array.isArray(req.body?.evidence) ? req.body.evidence.slice(0, 10) : [];
      try {
        const evidence = evidenceInput.map((item: any) => {
          if (typeof item?.dataUrl === "string") return parseUpload(item.dataUrl, item.label);
          const url = typeof item?.url === "string" ? item.url.trim().slice(0, 500) : "";
          return item?.label && /^https:\/\//i.test(url) ? { label: String(item.label).trim().slice(0,80), url } : null;
        }).filter(Boolean);
        sellerApplication = { businessName: businessName || name, registrationNumber: typeof req.body?.registrationNumber === "string" ? req.body.registrationNumber.trim().slice(0, 100) : "", evidence };
      } catch (error) { res.status(400).json({ error: error instanceof Error ? error.message : "Evidence upload is invalid" }); return; }
    }
    const account: Omit<AccountDocument, "_id"> = {
      name,
      email,
      passwordHash: await hashPassword(password),
      role,
      status,
      createdAt: now,
      updatedAt: now,
    };
    const result = await accounts.insertOne(account as AccountDocument);
    const created = { ...account, _id: result.insertedId } as AccountDocument;
    if (sellerApplication) await (await mongoCollection<any>("sellerApplications")).insertOne({ sellerId: result.insertedId, email, ...sellerApplication, status: "pending", submittedAt: now, updatedAt: now });
    if (status === "active") await createSession(result.insertedId, res);
    res.status(201).json({ account: safeIdentity(created), requiresReview: status === "pending" });
  } catch (error) {
    if ((error as { code?: number })?.code === 11000) {
      res.status(409).json({ error: "An account with this email already exists" });
      return;
    }
    next(error);
  }
});

marketplaceAuthRouter.post("/login", async (req, res, next) => {
  try {
    const email = normalizeEmail(req.body?.email);
    const password = req.body?.password;
    if (!email || typeof password !== "string" || password.length > 128) {
      res.status(400).json({ error: "Enter your email and password" });
      return;
    }
    const account = await (await mongoCollection<AccountDocument>("accounts")).findOne({ email });
    const valid = account ? await verifyPassword(password, account.passwordHash) : false;
    if (!account || !valid) {
      res.status(401).json({ error: "Email or password is incorrect" });
      return;
    }
    if (account.status !== "active") {
      res.status(403).json({ error: account.status === "pending" ? "Your seller account is awaiting review" : "This account is unavailable" });
      return;
    }
    await createSession(account._id, res);
    res.json({ account: safeIdentity(account) });
  } catch (error) {
    next(error);
  }
});

marketplaceAuthRouter.get("/me", async (req, res, next) => {
  try {
    const account = await getMarketplaceIdentity(req);
    if (!account) {
      res.status(401).json({ account: null });
      return;
    }
    res.json({ account });
  } catch (error) {
    next(error);
  }
});

marketplaceAuthRouter.post("/logout", async (req, res, next) => {
  try {
    const token = readSessionToken(req);
    if (typeof token === "string" && token.length >= 32 && token.length <= 256) {
      await (await mongoCollection<SessionDocument>("sessions")).deleteOne({ tokenHash: getTokenHash(token) });
    }
    res.clearCookie(SESSION_COOKIE, { ...COOKIE_OPTIONS, maxAge: 0 });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export const authInternals = { normalizeEmail, validPassword, hashPassword, verifyPassword, SESSION_COOKIE };
