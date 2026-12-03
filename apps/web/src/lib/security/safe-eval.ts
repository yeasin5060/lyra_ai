/**
 * Zero-eval recursive-descent mathematical expression evaluator.
 * Eliminates `eval()` and `new Function()` completely.
 */
export function safeEvaluateMath(rawExpr: string): number | null {
  const clean = rawExpr.replace(/\s+/g, "");
  if (!clean || clean.length > 200 || /[^0-9+\-*/%^().]/.test(clean)) {
    return null;
  }

  let pos = 0;

  const peek = (): string => clean[pos] || "";
  const consume = (): string => clean[pos++] || "";

  const parseExpression = (): number => {
    let val = parseTerm();
    while (peek() === "+" || peek() === "-") {
      const op = consume();
      const right = parseTerm();
      val = op === "+" ? val + right : val - right;
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (peek() === "*" || peek() === "/" || peek() === "%") {
      const op = consume();
      const right = parsePower();
      if (op === "*") val *= right;
      else if (op === "/") {
        if (right === 0) throw new Error("Division by zero");
        val /= right;
      } else {
        if (right === 0) throw new Error("Modulo by zero");
        val %= right;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === "^") {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === "+") {
      consume();
      return parseUnary();
    }
    if (peek() === "-") {
      consume();
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    if (peek() === "(") {
      consume();
      const inner = parseExpression();
      if (consume() !== ")") {
        throw new Error("Mismatched parentheses");
      }
      return inner;
    }

    const start = pos;
    let hasDot = false;
    while ((peek() >= "0" && peek() <= "9") || (peek() === "." && !hasDot)) {
      if (peek() === ".") hasDot = true;
      consume();
    }
    if (start === pos) {
      throw new Error("Unexpected token");
    }
    const num = Number(clean.slice(start, pos));
    if (!Number.isFinite(num)) {
      throw new Error("Non-finite result");
    }
    return num;
  };

  try {
    const result = parseExpression();
    if (pos !== clean.length || !Number.isFinite(result)) {
      return null;
    }
    return Number(result.toFixed(8));
  } catch {
    return null;
  }
}

const BLOCKED_HOSTS = new Set([
  "localhost",
  "localhost.localdomain",
  "ip6-localhost",
  "ip6-loopback",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
  "0.0.0.0",
  "::1"
]);

/**
 * Validates that a web URL is public HTTP/HTTPS and not an internal/SSRF target.
 */
export function assertSafeWebUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("Only HTTP/HTTPS URLs are permitted.");
  }
  if (parsed.username || parsed.password) {
    throw new Error("Embedded URL credentials are not permitted.");
  }

  const host = parsed.hostname.toLowerCase().replace(/\.$/, "");
  if (
    !host ||
    BLOCKED_HOSTS.has(host) ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    host.endsWith(".localhost")
  ) {
    throw new Error("Internal or loopback targets are blocked.");
  }

  // Block private IPv4 ranges directly
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
    const [a, b] = host.split(".").map(Number) as [number, number];
    if (
      a === 0 ||
      a === 10 ||
      a === 127 ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 100 && b >= 64 && b <= 127) ||
      a >= 224
    ) {
      throw new Error("Private/reserved IPv4 addresses are blocked.");
    }
  }

  // Block private IPv6 brackets
  if (host.startsWith("[") || host.includes(":")) {
    const cleanV6 = host.replace(/^\[|\]$/g, "").toLowerCase();
    if (cleanV6 === "::1" || cleanV6 === "::" || cleanV6.startsWith("fe80:") || cleanV6.startsWith("fc") || cleanV6.startsWith("fd")) {
      throw new Error("Private/loopback IPv6 addresses are blocked.");
    }
  }

  return parsed.toString();
}
