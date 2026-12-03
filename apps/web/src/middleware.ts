import { NextRequest, NextResponse } from "next/server";

const PROBE_PATTERNS: RegExp[] = [
  /(?:\.\.[/\\]){2,}/i,
  /<script\b[^>]*>/i,
  /\$\{jndi:/i,
  /\bunion\s+all\s+select\b/i,
  /\/(?:\.env|\.git|wp-admin|wp-login\.php|phpmyadmin|etc\/passwd)\b/i
];

// Lightweight per-IP rate limiter for API routes (120 req/min)
const rateBucket = new Map<string, { count: number; resetAt: number }>();

function checkApiRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    if (rateBucket.size > 1000) {
      rateBucket.clear();
    }
    rateBucket.set(ip, { count: 1, resetAt: now + 60_000 });
    return true;
  }
  entry.count += 1;
  return entry.count <= 120;
}

export function middleware(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  const fullPath = `${pathname}${search}`;

  // 1. Block exploit/scanner probes & path traversal
  for (const rx of PROBE_PATTERNS) {
    if (rx.test(fullPath)) {
      return NextResponse.json(
        { success: false, message: "Forbidden: Security Shield blocked this request." },
        { status: 403 }
      );
    }
  }

  // 2. API protection: Rate limiting & Cross-Site Request Forgery (Origin/Host match)
  if (pathname.startsWith("/api/")) {
    const clientIp = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
    if (!checkApiRateLimit(clientIp)) {
      return NextResponse.json(
        { success: false, message: "Rate limit exceeded. Please wait a minute." },
        { status: 429 }
      );
    }

    if (["POST", "PUT", "PATCH", "DELETE"].includes(req.method)) {
      const origin = req.headers.get("origin");
      const host = req.headers.get("host");
      if (origin && host) {
        try {
          const originHost = new URL(origin).host;
          const isSameLocalHost =
            (originHost.startsWith("localhost:") || originHost.startsWith("127.0.0.1:")) &&
            (host.startsWith("localhost:") || host.startsWith("127.0.0.1:"));
          if (originHost !== host && !isSameLocalHost) {
            return NextResponse.json(
              { success: false, message: "Forbidden: Cross-origin mutation rejected." },
              { status: 403 }
            );
          }
        } catch {
          return NextResponse.json(
            { success: false, message: "Forbidden: Invalid Origin header." },
            { status: 403 }
          );
        }
      }
    }
  }

  const res = NextResponse.next();
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"]
};
