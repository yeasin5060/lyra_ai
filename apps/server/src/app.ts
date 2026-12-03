import express, { type Express } from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";
import rateLimit from "express-rate-limit";
import { toNodeHandler } from "better-auth/node";
import { env } from "./config/env.js";
import { auth } from "./lib/auth.js";
import healthRoutes from "./modules/health/health.routes.js";
import voiceRoutes from "./modules/voice/voice.routes.js";
import mediaRoutes from "./modules/media/media.routes.js";
import worldRoutes from "./modules/world/world.routes.js";
import integrationsRoutes from "./modules/integrations/integrations.routes.js";
import visionRoutes from "./modules/vision/vision.routes.js";
import aiRoutes from "./modules/ai/ai.routes.js";
import deviceRoutes from "./modules/device/device.routes.js";
import browserRoutes from "./modules/browser/browser.routes.js";
import { errorHandler } from "./middleware/error-handler.js";
import { sanitizeInputMiddleware, wafShieldMiddleware } from "./middleware/security-shield.js";

const app: Express = express();

app.set("trust proxy", 1);
app.disable("x-powered-by");

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        baseUri: ["'self'"],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"]
      }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "same-site" },
    hsts: {
      maxAge: 63072000,
      includeSubDomains: true,
      preload: true
    },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" }
  })
);

const allowedOrigins = new Set([
  env.WEB_URL,
  "http://localhost:3000",
  "http://localhost:3001",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:3001"
]);

app.use(
  cors({
    origin: (origin, callback) => {
      if (
        !origin ||
        allowedOrigins.has(origin) ||
        (env.NODE_ENV !== "production" && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin))
      ) {
        callback(null, true);
      } else {
        callback(new Error("CORS Policy: Origin not permitted"));
      }
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"]
  })
);
app.use(compression());
app.use(wafShieldMiddleware);

// Authentication strict brute-force rate limiter
app.use(
  "/api/auth",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    standardHeaders: "draft-8",
    legacyHeaders: false
  })
);

// Better Auth must be before body parsers
app.all("/api/auth/*splat", toNodeHandler(auth));

// Vision snapshots need slightly larger payload than standard JSON APIs
app.use("/api/vision", express.json({ limit: "4mb" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "1mb" }));
app.use(sanitizeInputMiddleware);

app.use(
  "/api",
  rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 120,
    standardHeaders: "draft-8",
    legacyHeaders: false
  })
);

const sensitiveLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 25,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please wait a moment." }
});

app.get("/", (_req, res) => {
  res.json({ success: true, message: "Welcome to LYRA AI API" });
});

app.use("/api/health", healthRoutes);
app.use("/api/voice", voiceRoutes);
app.use("/api/media", mediaRoutes);
app.use("/api/world", worldRoutes);
app.use("/api/integrations", integrationsRoutes);
app.use("/api/vision", visionRoutes);
app.use("/api/ai/execute", sensitiveLimiter);
app.use("/api/ai", aiRoutes);
app.use("/api/device", sensitiveLimiter, deviceRoutes);
app.use("/api/browser", sensitiveLimiter, browserRoutes);
app.use(errorHandler);

export default app;
