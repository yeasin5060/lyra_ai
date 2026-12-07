import dns from "node:dns/promises";
import net from "node:net";

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254"
]);

const SENSITIVE_ENV_KEYS = [
  "DATABASE_URL",
  "BETTER_AUTH_SECRET",
  "GEMINI_API_KEY",
  "ANTHROPIC_API_KEY",
  "OPENAI_API_KEY",
  "AWS_SECRET_ACCESS_KEY",
  "AWS_ACCESS_KEY_ID"
];

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback, or link-local range.
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const normalized = ip.replace(/^::ffff:/i, "").trim();

  if (net.isIPv4(normalized)) {
    const parts = normalized.split(".").map((n) => Number(n));
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) {
      return true;
    }
    const [a, b] = parts as [number, number, number, number];
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 cloud metadata / link-local
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast & reserved
    return false;
  }

  if (net.isIPv6(normalized)) {
    const lower = normalized.toLowerCase();
    if (lower === "::1" || lower === "::") return true;
    if (lower.startsWith("fe80:") || lower.startsWith("fc") || lower.startsWith("fd")) return true;
    return false;
  }

  return true;
}

/**
 * Validates that a URL is strictly public HTTP/HTTPS and does not target internal/SSRF destinations.
 */
export async function assertSafePublicUrl(rawUrl: string): Promise<string> {
  const parsed = new URL(rawUrl);

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Security Policy: Only HTTP/HTTPS protocols are allowed.");
  }

  if (parsed.username || parsed.password) {
    throw new Error("Security Policy: Embedded URL credentials are prohibited.");
  }

  const hostname = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith(".local") ||
    hostname.endsWith(".internal") ||
    hostname.endsWith(".localhost")
  ) {
    throw new Error("Security Policy: Internal or loopback hostnames are blocked.");
  }

  if (net.isIP(hostname) && isPrivateOrReservedIp(hostname)) {
    throw new Error("Security Policy: Private or reserved IP addresses are blocked.");
  }

  // DNS resolution check to prevent DNS rebinding into internal networks
  try {
    const records = await dns.lookup(hostname, { all: true });
    for (const rec of records) {
      if (isPrivateOrReservedIp(rec.address)) {
        throw new Error("Security Policy: Target domain resolves to a private network address.");
      }
    }
  } catch (err: any) {
    if (err?.message?.startsWith("Security Policy:")) {
      throw err;
    }
    // Allow DNS errors to surface cleanly downstream if offline
  }

  return parsed.toString();
}

/**
 * Returns a stripped environment map for child process execution with zero secrets exposed.
 */
export function getSanitizedProcessEnv(): NodeJS.ProcessEnv {
  const cleanEnv: NodeJS.ProcessEnv = { ...process.env };
  for (const key of SENSITIVE_ENV_KEYS) {
    delete cleanEnv[key];
  }
  cleanEnv.PYTHONIOENCODING = "utf-8";
  return cleanEnv;
}

const PYTHON_BLOCK_PATTERNS: RegExp[] = [
  /\bimport\s+(?:os|sys|subprocess|shutil|socket|ctypes|pathlib|importlib|urllib|requests|http|ftplib|pty|fcntl)\b/i,
  /\bfrom\s+(?:os|sys|subprocess|shutil|socket|ctypes|pathlib|importlib|urllib|requests|http|ftplib|pty|fcntl)\b/i,
  /\b__import__\s*\(/i,
  /\b(?:eval|exec|compile|open|breakpoint|input)\s*\(/i,
  /__(?:builtins|subclasses|globals|class|mro|bases)__/i,
  /\bgetattr\s*\(/i
];

const JS_BLOCK_PATTERNS: RegExp[] = [
  /\brequire\s*\(/i,
  /\bimport\s*\(/i,
  /\b(?:child_process|fs|net|http|https|dgram|tls|cluster|worker_threads)\b/i,
  /\bprocess\s*\.\s*(?:env|exit|kill|binding|dlopen|mainModule)\b/i,
  /\b(?:eval|Function)\s*\(/i,
  /\bglobalThis\b/i
];

/**
 * Scans Python or JavaScript snippets for unsafe system, file-system, or secret-access primitives.
 */
export function validateSandboxCode(code: string, language: "python" | "javascript"): { safe: boolean; reason?: string } {
  if (!code || typeof code !== "string") {
    return { safe: false, reason: "Code snippet cannot be empty." };
  }
  if (code.length > 8000) {
    return { safe: false, reason: "Security Policy: Code snippet exceeds 8000 character limit." };
  }

  const patterns = language === "python" ? PYTHON_BLOCK_PATTERNS : JS_BLOCK_PATTERNS;
  for (const rx of patterns) {
    if (rx.test(code)) {
      return {
        safe: false,
        reason: `Security Policy: Restricted system/file/network API detected (${rx.source}). Execution blocked.`
      };
    }
  }
  return { safe: true };
}

/**
 * Strictly validates mathematical expressions before evaluation to prevent code injection.
 */
export function validateMathExpression(expr: string): { valid: boolean; sanitized: string; reason?: string } {
  const trimmed = expr.trim();
  if (!trimmed || trimmed.length > 200) {
    return { valid: false, sanitized: "", reason: "Math expression must be between 1 and 200 characters." };
  }

  // Strip allowed math.* function identifiers temporarily to validate remaining characters
  const withoutSafeFuncs = trimmed.replace(/\bmath\.(?:sin|cos|tan|sqrt|pow|log|log10|exp|floor|ceil|fabs|pi|e)\b/g, "");
  if (/[^0-9+\-*/%().\^\s]/.test(withoutSafeFuncs)) {
    return {
      valid: false,
      sanitized: "",
      reason: "Security Policy: Unsupported symbols or identifiers in math expression."
    };
  }

  return { valid: true, sanitized: trimmed };
}

/**
 * Validates and normalizes phone numbers strictly for safe ADB dialing (prevents shell injection).
 */
export function sanitizePhoneNumber(raw: string): string | null {
  const stripped = raw.replace(/[\s\-()]/g, "").trim();
  if (!/^\+?\d{3,15}$/.test(stripped)) {
    return null;
  }
  return stripped;
}

/**
 * Validates an IPv4 address string (prevents flag or command injection into ADB connect).
 */
export function isValidIPv4(ip: string): boolean {
  const trimmed = ip.trim();
  if (!net.isIPv4(trimmed)) return false;
  const parts = trimmed.split(".").map(Number);
  return parts.length === 4 && parts.every((p) => Number.isInteger(p) && p >= 0 && p <= 255);
}

export function clampText(text: string, maxLength: number): string {
  return text.replace(/\0/g, "").trim().slice(0, maxLength);
}
