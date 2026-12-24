/**
 * Shared helpers for Cloudflare Pages Functions under /api/products/*.
 * Leading underscore keeps Cloudflare Pages from exposing this as a route.
 */

export interface ProductRecord {
  id: string;
  name?: string;
  brand?: string;
  recommendation_tags?: string[];
  core_attributes?: Record<string, unknown>;
  [key: string]: unknown;
}

const JSON_CONTENT_TYPE = "application/json; charset=utf-8";

/** Returns a JSON Response with an explicit UTF-8 JSON Content-Type. */
export function jsonResponse(body: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", JSON_CONTENT_TYPE);
  return new Response(JSON.stringify(body), { ...init, headers });
}

/**
 * Strictly parses a positive base-10 integer query parameter.
 * Rejects trailing non-digit characters such as "20abc" or negative values.
 */
export function parsePositiveInt(raw: string | null): number | null {
  if (raw === null || !/^\d+$/.test(raw)) return null;
  const value = Number(raw);
  if (!Number.isSafeInteger(value) || value < 1) return null;
  return value;
}

// Per-ASSETS-binding cache inside each worker isolate. Using a WeakMap avoids
// cross-test pollution when unit tests pass distinct mock ASSETS bindings.
const productCache = new WeakMap<Fetcher, Map<string, ProductRecord[]>>();

export type LoadProductsResult =
  | { ok: true; products: ProductRecord[] }
  | { ok: false; status: 404 | 500 | 503; error: string };

/** Loads and caches a static product catalog JSON file for this isolate. */
export async function loadCategoryProducts(
  assets: Fetcher,
  requestUrl: string,
  file: string
): Promise<LoadProductsResult> {
  let byFile = productCache.get(assets);
  const cached = byFile?.get(file);
  if (cached) {
    return { ok: true, products: cached };
  }

  let assetResponse: Response;
  try {
    assetResponse = await assets.fetch(new URL(`/data/products/${file}`, requestUrl));
  } catch {
    return { ok: false, status: 503, error: "Product data unavailable" };
  }

  if (!assetResponse.ok) {
    return { ok: false, status: 404, error: "Product data not found" };
  }

  let parsed: unknown;
  try {
    parsed = await assetResponse.json();
  } catch {
    return { ok: false, status: 500, error: "Failed to parse product data" };
  }

  if (!Array.isArray(parsed)) {
    return { ok: false, status: 500, error: "Product data is not an array" };
  }

  const products = parsed as ProductRecord[];
  if (!byFile) {
    byFile = new Map();
    productCache.set(assets, byFile);
  }
  byFile.set(file, products);

  return { ok: true, products };
}
