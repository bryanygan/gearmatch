/**
 * GET /api/products/search
 *
 * Full-text search across products.
 * Searches name, brand, id, and recommendation_tags fields.
 */

import {
  jsonResponse,
  loadCategoryProducts,
  parsePositiveInt,
  type ProductRecord,
} from "../_products";

interface Env {
  ASSETS: Fetcher;
}

const VALID_CATEGORIES = ["mouse", "keyboard", "audio", "monitor"] as const;
type ValidCategory = (typeof VALID_CATEGORIES)[number];

const CATEGORY_FILE_MAP: Record<ValidCategory, string> = {
  mouse: "mice.json",
  keyboard: "keyboards.json",
  audio: "audio.json",
  monitor: "monitors.json",
};

function matchesSearch(product: ProductRecord, terms: string[]): boolean {
  const searchable = [
    product.name ?? "",
    product.brand ?? "",
    product.id,
    ...(product.recommendation_tags || []),
  ]
    .join(" ")
    .toLowerCase();

  return terms.every((term) => searchable.includes(term));
}

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const url = new URL(context.request.url);
  const rawQuery = url.searchParams.get("q");
  const categoryParam = url.searchParams.get("category");
  const limitParam = url.searchParams.get("limit");

  // Validate query
  if (!rawQuery || rawQuery.trim().length === 0) {
    return jsonResponse({ error: "q parameter is required" }, { status: 400 });
  }

  const query = rawQuery.trim().slice(0, 100).toLowerCase();
  const terms = query.split(/\s+/).filter(Boolean);

  if (terms.length === 0) {
    return jsonResponse(
      { error: "q parameter must contain searchable terms" },
      { status: 400 }
    );
  }

  // Validate optional category
  if (categoryParam && !VALID_CATEGORIES.includes(categoryParam as ValidCategory)) {
    return jsonResponse(
      {
        error: "Invalid category",
        validCategories: VALID_CATEGORIES,
      },
      { status: 400 }
    );
  }

  // Validate limit
  const limit = limitParam !== null ? parsePositiveInt(limitParam) : 20;
  if (limit === null || limit > 50) {
    return jsonResponse(
      { error: "limit must be between 1 and 50" },
      { status: 400 }
    );
  }

  // Determine which categories to search
  const categoriesToSearch: ValidCategory[] = categoryParam
    ? [categoryParam as ValidCategory]
    : [...VALID_CATEGORIES];

  // Fetch (cached per isolate) and search products
  const allResults: ProductRecord[] = [];

  for (const cat of categoriesToSearch) {
    const loaded = await loadCategoryProducts(
      context.env.ASSETS,
      context.request.url,
      CATEGORY_FILE_MAP[cat]
    );
    if (!loaded.ok) {
      return jsonResponse({ error: "Product catalog unavailable" }, { status: 503 });
    }
    for (const product of loaded.products) {
      if (matchesSearch(product, terms)) {
        allResults.push(product);
        if (allResults.length > limit) break;
      }
    }
    if (allResults.length > limit) break;
  }

  return jsonResponse({
    data: allResults.slice(0, limit),
    query,
    returnedResults: Math.min(allResults.length, limit),
    hasMore: allResults.length > limit,
    category: categoryParam || null,
  });
};
