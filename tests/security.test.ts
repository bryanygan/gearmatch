// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { onRequest } from "../functions/api/_middleware";
import { loadCategoryProducts, parsePositiveInt } from "../functions/api/_products";
import { onRequestGet as searchGet } from "../functions/api/products/search";
import { onRequestGet as categoryGet } from "../functions/api/products/[category]";
import { isAmazonUrl } from "../src/utils/sanitize-url";

describe("API security helpers", () => {
  it("strictly parses positive integer query params", () => {
    expect(parsePositiveInt("1")).toBe(1);
    expect(parsePositiveInt("50")).toBe(50);
    expect(parsePositiveInt("0")).toBeNull();
    expect(parsePositiveInt("-5")).toBeNull();
    expect(parsePositiveInt("20abc")).toBeNull();
    expect(parsePositiveInt("1.5")).toBeNull();
    expect(parsePositiveInt("")).toBeNull();
    expect(parsePositiveInt(null)).toBeNull();
  });

  it("caches parsed products per ASSETS binding", async () => {
    const fetchMock = vi.fn(async () => Response.json([{ id: "m1" }]));
    const assets = { fetch: fetchMock } as unknown as Fetcher;

    const first = await loadCategoryProducts(assets, "https://gearmatch.app/api/products/mice", "mice.json");
    const second = await loadCategoryProducts(assets, "https://gearmatch.app/api/products/mice", "mice.json");

    expect(first).toEqual({ ok: true, products: [{ id: "m1" }] });
    expect(second).toEqual({ ok: true, products: [{ id: "m1" }] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});

describe("API middleware headers and content types", () => {
  it("adds unified security headers and Vary: Origin on OPTIONS preflight", async () => {
    const ctx = {
      request: new Request("https://gearmatch.app/api/products/filter", { method: "OPTIONS" }),
      env: { ALLOWED_ORIGIN: "https://gearmatch.app", ASSETS: { fetch: vi.fn() } },
      next: vi.fn(),
    } as unknown as Parameters<typeof onRequest>[0];

    const res = await onRequest(ctx);
    expect(res.status).toBe(204);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("https://gearmatch.app");
    expect(res.headers.get("Vary")).toBe("Origin");
    expect(res.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(res.headers.get("X-Frame-Options")).toBe("DENY");
    expect(res.headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("Permissions-Policy")).toBe("geolocation=(), microphone=(), camera=()");
    expect(res.headers.get("Strict-Transport-Security")).toBe("max-age=31536000; includeSubDomains; preload");
    expect(res.headers.get("Content-Security-Policy")).toBe("default-src 'none'; frame-ancestors 'none'");
  });

  it("rewrites text/plain API responses to application/json", async () => {
    const ctx = {
      request: new Request("https://gearmatch.app/api/health"),
      env: { ALLOWED_ORIGIN: "https://gearmatch.app", ASSETS: { fetch: vi.fn() } },
      next: async () => new Response('{"ok":true}'),
    } as unknown as Parameters<typeof onRequest>[0];

    const res = await onRequest(ctx);
    expect(res.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  });
});

describe("API endpoints return JSON and reject malformed params", () => {
  it("search returns JSON content-type and rejects trailing chars in limit", async () => {
    const assets = { fetch: async () => Response.json([{ id: "viper", name: "Viper", brand: "Razer" }]) } as unknown as Fetcher;

    const missing = await searchGet({
      request: new Request("https://gearmatch.app/api/products/search"),
      env: { ASSETS: assets },
    } as unknown as Parameters<typeof searchGet>[0]);
    expect(missing.status).toBe(400);
    expect(missing.headers.get("Content-Type")).toBe("application/json; charset=utf-8");

    const badLimit = await searchGet({
      request: new Request("https://gearmatch.app/api/products/search?q=viper&limit=10abc"),
      env: { ASSETS: assets },
    } as unknown as Parameters<typeof searchGet>[0]);
    expect(badLimit.status).toBe(400);
    expect(badLimit.headers.get("Content-Type")).toBe("application/json; charset=utf-8");

    const ok = await searchGet({
      request: new Request("https://gearmatch.app/api/products/search?q=viper&limit=5"),
      env: { ASSETS: assets },
    } as unknown as Parameters<typeof searchGet>[0]);
    expect(ok.status).toBe(200);
    expect(ok.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  });

  it("category rejects invalid category and malformed pagination with JSON content-type", async () => {
    const assets = { fetch: async () => Response.json([]) } as unknown as Fetcher;

    const badCat = await categoryGet({
      request: new Request("https://gearmatch.app/api/products/invalid"),
      params: { category: "invalid" },
      env: { ASSETS: assets },
    } as unknown as Parameters<typeof categoryGet>[0]);
    expect(badCat.status).toBe(400);
    expect(badCat.headers.get("Content-Type")).toBe("application/json; charset=utf-8");

    const badPage = await categoryGet({
      request: new Request("https://gearmatch.app/api/products/mice?page=1xyz"),
      params: { category: "mice" },
      env: { ASSETS: assets },
    } as unknown as Parameters<typeof categoryGet>[0]);
    expect(badPage.status).toBe(400);
    expect(badPage.headers.get("Content-Type")).toBe("application/json; charset=utf-8");
  });
});

describe("isAmazonUrl", () => {
  it("accepts official Amazon domains and rejects lookalikes", () => {
    expect(isAmazonUrl("https://www.amazon.com/dp/B08QVM2JMQ?tag=gearmatch-20")).toBe(true);
    expect(isAmazonUrl("https://amazon.co.uk/dp/B08QVM2JMQ")).toBe(true);
    expect(isAmazonUrl("https://notamazon.com/dp/123")).toBe(false);
    expect(isAmazonUrl("https://amazon.com.evil.example/dp/123")).toBe(false);
    expect(isAmazonUrl("https://example.com/?next=https://www.amazon.com")).toBe(false);
    expect(isAmazonUrl("javascript://amazon.com/%0aalert(1)")).toBe(false);
    expect(isAmazonUrl(null)).toBe(false);
  });
});
