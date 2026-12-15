import "dotenv/config";
import express from "express";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { marketplaceAuthRouter } from "../marketplace/auth";
import { marketplacePaymentRouter } from "../marketplace/payments";
import { marketplaceRouter } from "../marketplace/routes";
import { marketplaceCommunityRouter } from "../marketplace/community";
import { marketplaceAdminRouter } from "../marketplace/admin";
import { getMongoDatabase } from "../marketplace/mongo";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { configuredCorsOrigins, isCorsOriginAllowed } from "./corsPolicy";

async function startServer() {
  const app = express();
  const server = createServer(app);
  app.set("trust proxy", 1);
  const allowedOrigins = configuredCorsOrigins(process.env.CORS_ORIGIN);
  app.use((req, res, next) => {
    const origin = req.get("Origin");
    const sameOrigin = `${req.protocol}://${req.get("host")}`;
    const allowed = isCorsOriginAllowed(origin || undefined, allowedOrigins, sameOrigin);
    if (origin && !allowed) { res.status(403).json({ error: "Origin is not allowed" }); return; }
    if (origin && allowed) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Access-Control-Allow-Credentials", "true");
      res.setHeader("Vary", "Origin");
    }
    if (req.method === "OPTIONS") {
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, DELETE, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, X-FixLink-Request");
      res.sendStatus(204);
      return;
    }
    const writes = ["POST", "PUT", "PATCH", "DELETE"].includes(req.method);
    const isPaystackWebhook = req.path === "/api/marketplace/payments/webhook";
    if (writes && !isPaystackWebhook && req.get("X-FixLink-Request") !== "1") {
      res.status(403).json({ error: "Request verification failed" });
      return;
    }
    next();
  });
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({
    limit: "15mb",
    verify: (req, _res, buffer) => {
      (req as typeof req & { rawBody?: Buffer }).rawBody = Buffer.from(buffer);
    },
  }));
  app.use(express.urlencoded({ limit: "15mb", extended: true }));
  app.use("/api/marketplace", (req, res, next) => {
    res.setHeader("Cache-Control", "no-store");
    if (req.method === "GET" && ["/products", "/mechanics", "/recommendations/mechanics", "/recommendations/products"].includes(req.path)) {
      res.setHeader("Cache-Control", "public, max-age=60, stale-while-revalidate=120");
    }
    next();
  });
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/health/ready", async (_req, res) => {
    try {
      await (await getMongoDatabase()).command({ ping: 1 });
      res.json({ status: "ready" });
    } catch {
      res.status(503).json({ status: "not_ready" });
    }
  });
  app.use("/api/marketplace/auth", marketplaceAuthRouter);
  app.use("/api/marketplace/payments", marketplacePaymentRouter);
  app.use("/api/marketplace", marketplaceRouter);
  app.use("/api/marketplace", marketplaceCommunityRouter);
  app.use("/api/marketplace", marketplaceAdminRouter);
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => { console.error("Server failed:", error.message); process.exit(1); });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
}

startServer().catch(error => { console.error(error); process.exit(1); });
