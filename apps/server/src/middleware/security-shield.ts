import type { NextFunction, Request, Response } from "express";

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const ATTACK_PATTERNS: RegExp[] = [
  /(?:\.\.[/\\]){2,}/i,
  /<script\b[^>]*>/i,
  /\$\{jndi:/i,
  /\bunion\s+all\s+select\b/i,
  /\/(?:\.env|\.git|wp-admin|wp-login\.php|phpmyadmin)\b/i
];

/**
 * Deeply strips NoSQL injection operators ($...) and prototype pollution keys in-place.
 */
function sanitizeObjectInPlace(target: unknown, depth = 0): void {
  if (!target || typeof target !== "object" || depth > 8) return;

  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i++) {
      const val = target[i];
      if (typeof val === "string") {
        target[i] = val.replace(/\0/g, "");
      } else {
        sanitizeObjectInPlace(val, depth + 1);
      }
    }
    return;
  }

  const record = target as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    if (DANGEROUS_KEYS.has(key) || key.startsWith("$") || key.includes(".")) {
      delete record[key];
      continue;
    }

    const val = record[key];
    if (typeof val === "string") {
      record[key] = val.replace(/\0/g, "");
    } else if (val && typeof val === "object") {
      sanitizeObjectInPlace(val, depth + 1);
    }
  }
}

/**
 * Middleware: Sanitizes request body, query, and params against NoSQL injection & prototype pollution.
 */
export function sanitizeInputMiddleware(req: Request, _res: Response, next: NextFunction): void {
  if (req.body && typeof req.body === "object") {
    sanitizeObjectInPlace(req.body);
  }
  if (req.query && typeof req.query === "object") {
    sanitizeObjectInPlace(req.query);
  }
  if (req.params && typeof req.params === "object") {
    sanitizeObjectInPlace(req.params);
  }
  next();
}

/**
 * Middleware: Blocks overt path traversal, XSS script tags, Log4Shell, and scanner probes.
 */
export function wafShieldMiddleware(req: Request, res: Response, next: NextFunction): void {
  const fullTarget = decodeSafeUri(req.originalUrl || req.url || "");
  for (const rx of ATTACK_PATTERNS) {
    if (rx.test(fullTarget)) {
      console.warn(`[SECURITY SHIELD] Blocked suspicious request from ${req.ip}: ${req.method} ${req.path}`);
      res.status(403).json({
        success: false,
        message: "Forbidden: Request blocked by LYRA Security Shield."
      });
      return;
    }
  }
  next();
}

function decodeSafeUri(uri: string): string {
  try {
    return decodeURIComponent(uri);
  } catch {
    return uri;
  }
}
