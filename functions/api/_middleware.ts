/**
 * API Middleware
 *
 * Handles CORS, rate limiting, and security headers for all /api/* routes.
 * Runs on Cloudflare Pages Functions via the middleware convention.
 */

interface Env {
  ASSETS: Fetcher;
  ALLOWED_ORIGIN?: string;
}

// In-memory rate limit tracking (per isolate, resets on cold start).
// NOTE: Cloudflare may run multiple isolates concurrently, so a determined
// client can bypass these limits across isolates. For strict enforcement at
// scale, configure a Cloudflare WAF Rate Limiting rule or Durable Objects.
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();

const SWEEP_THRESHOLD = 1_000;
const MAX_RATE_LIMIT_ENTRIES = 5_000;

const RATE_LIMITS: Record<string, { max: number; windowMs: number }> = {
  search: { max: 30, windowMs: 60_000 },
  filter: { max: 10, windowMs: 60_000 },
  category: { max: 60, windowMs: 60_000 },
};

function pruneRateLimitMap(now: number): void {
  if (rateLimitMap.size < SWEEP_THRESHOLD) return;

  for (const [key, entry] of rateLimitMap) {
    if (now > entry.resetAt) {
      rateLimitMap.delete(key);
    }
  }

  // Hard cap: evict oldest inserted keys if active traffic exceeds limit
  while (rateLimitMap.size >= MAX_RATE_LIMIT_ENTRIES) {
    const oldestKey = rateLimitMap.keys().next().value;
    if (oldestKey === undefined) break;
    rateLimitMap.delete(oldestKey);
  }
}

function getRateLimitKey(ip: string, endpoint: string): string {
  return `${ip}:${endpoint}`;
}

function checkRateLimit(ip: string, endpoint: string): { allowed: boolean; remaining: number } {
  const config = RATE_LIMITS[endpoint];
  if (!config) return { allowed: true, remaining: -1 };

  const now = Date.now();
  pruneRateLimitMap(now);

  const key = getRateLimitKey(ip, endpoint);
  const entry = rateLimitMap.get(key);

  if (!entry || now > entry.resetAt) {
    rateLimitMap.set(key, { count: 1, resetAt: now + config.windowMs });
    return { allowed: true, remaining: config.max - 1 };
  }

  entry.count++;
  const remaining = Math.max(0, config.max - entry.count);
  return { allowed: entry.count <= config.max, remaining };
}

const VALID_CATEGORY_SLUGS = new Set(["mice", "keyboards", "audio", "monitors"]);

function getRateLimitEndpoint(pathname: string): string | null {
  const segments = pathname.split("/").filter(Boolean);
  const last = segments[segments.length - 1];
  if (last === "search") return "search";
  if (last === "filter") return "filter";
  if (VALID_CATEGORY_SLUGS.has(last)) return "category";
  return null;
}

export const onRequest: PagesFunction<Env> = async (context) => {
  const { request } = context;
  const origin = context.env.ALLOWED_ORIGIN || "*";

  // Handle CORS preflight
  if (request.method === "OPTIONS") {
    const res = new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "86400",
      },
    });
    addSecurityHeaders(res, origin, { ensureJsonContentType: false });
    return res;
  }

  // Rate limiting
  const url = new URL(request.url);
  const endpoint = getRateLimitEndpoint(url.pathname);
  if (endpoint) {
    const ip = request.headers.get("CF-Connecting-IP") || "unknown";
    const { allowed, remaining } = checkRateLimit(ip, endpoint);

    if (!allowed) {
      const res = new Response(
        JSON.stringify({ error: "Too many requests", retryAfterSeconds: 60 }),
        {
          status: 429,
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Retry-After": "60",
          },
        }
      );
      addSecurityHeaders(res, origin);
      return res;
    }

    const response = await context.next();
    const newResponse = new Response(response.body, response);
    newResponse.headers.set("X-RateLimit-Remaining", String(remaining));
    addSecurityHeaders(newResponse, origin);
    return newResponse;
  }

  // Non-rate-limited endpoints
  const response = await context.next();
  const newResponse = new Response(response.body, response);
  addSecurityHeaders(newResponse, origin);
  return newResponse;
};

function addSecurityHeaders(
  response: Response,
  origin: string,
  { ensureJsonContentType = true } = {}
): void {
  response.headers.set("Access-Control-Allow-Origin", origin);
  if (origin !== "*") {
    response.headers.append("Vary", "Origin");
  }
  response.headers.set("X-Content-Type-Options", "nosniff");
  response.headers.set("X-Frame-Options", "DENY");
  response.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  response.headers.set("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
  response.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains; preload");
  response.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");

  if (ensureJsonContentType) {
    const ct = response.headers.get("Content-Type");
    if (!ct || ct.toLowerCase().startsWith("text/plain")) {
      response.headers.set("Content-Type", "application/json; charset=utf-8");
    }
  }
}
