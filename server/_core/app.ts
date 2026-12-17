import express from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { loadImage } from "../images";
import { createContext } from "./context";

/** All HTTP routes. Shared by the Node server and the Netlify Server entry. */
export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin-allow-popups");
    next();
  });
  // Product photos are resized in the browser, so requests stay small.
  app.use(express.json({ limit: "2mb" }));
  app.use(express.urlencoded({ limit: "100kb", extended: true }));
  app.get("/api/health", (_req, res) => res.json({ status: "ok" }));
  app.get("/robots.txt", (_req, res) => res.type("text/plain").send("User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n"));
  app.get("/sitemap.xml", (req, res) => {
    const origin = `${req.protocol}://${req.get("host")}`;
    const urls = ["/", "/catalog", "/about", "/doctor", "/contact", "/faq", "/track", "/guide", "/privacy", "/terms", "/shipping", "/returns", "/payment"].map(path => `<url><loc>${origin}${path}</loc></url>`).join("");
    res.type("application/xml").send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${urls}</urlset>`);
  });
  app.get("/api/platform/config.js", (_req, res) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  app.get("/api/images/:id", async (req, res) => {
    try {
      const image = await loadImage(req.params.id);
      if (!image) return void res.status(404).end();
      // A photo never changes under the same address, so browsers and the CDN may keep it.
      res.set("Cache-Control", "public, max-age=31536000, immutable");
      res.type(image.mime).send(image.bytes);
    } catch (error) {
      console.error("[Images]", String(error));
      res.status(500).end();
    }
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
  return app;
}
