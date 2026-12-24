import "dotenv/config";
import express from "express";
import { createServer, type Server } from "http";
import path from "node:path";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { ensureSeed } from "../seed";
import { storageGetSignedUrl } from "../storage";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";

export type AppOptions = {
  /** Vercel serves the built SPA as static output; only API routes run in this function. */
  serveFrontend?: boolean;
  server?: Server;
};

export async function createApp(options: AppOptions = {}) {
  const app = express();
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));

  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });

  registerOAuthRoutes(app);

  app.get(/^\/api\/piece-image\/(pieces\/[A-Za-z0-9._-]+)$/, async (req, res) => {
    try {
      const key = (req.params as unknown as string[])[0];
      const url = await storageGetSignedUrl(key);
      const upstream = await fetch(url);
      if (!upstream.ok) {
        res.status(upstream.status === 404 ? 404 : 502).end();
        return;
      }
      res.set("Content-Type", upstream.headers.get("content-type") ?? "application/octet-stream");
      res.set("Cache-Control", "public, max-age=86400");
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch (error) {
      console.warn("[piece-image]", error);
      res.status(502).end();
    }
  });

  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    }),
  );

  if (options.serveFrontend !== false) {
    if (process.env.NODE_ENV === "development") {
      if (!options.server) throw new Error("A shared HTTP server is required for Vite HMR");
      await setupVite(app, options.server);
    } else {
      serveStatic(app, path.resolve(process.cwd(), "dist/public"));
    }
  }

  return app;
}

async function startServer() {
  const server = createServer();
  const app = await createApp({ server });
  server.removeAllListeners("request");
  server.on("request", app);
  const port = Number(process.env.PORT || "3000");
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("Invalid PORT");
  server.on("error", error => {
    console.error("Server failed:", error.message);
    process.exit(1);
  });
  server.listen(port, "0.0.0.0", () => console.log(`Server listening on port ${port}`));
  ensureSeed().catch(error => console.error("[Seed] failed:", error));
}

if (process.env.VERCEL !== "1") {
  startServer().catch(error => {
    console.error(error);
    process.exit(1);
  });
}
