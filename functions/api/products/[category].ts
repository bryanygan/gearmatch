/**
 * GET /api/products/:category
 *
 * Paginated product listing by category.
 * Products are served from static JSON via the ASSETS binding.
 */

import { jsonResponse, loadCategoryProducts, parsePositiveInt } from "../_products";

interface Env {
  ASSETS: Fetcher;
}

const VALID_CATEGORIES = ["mice", "keyboards", "audio", "monitors"] as const;
type ValidCategory = (typeof VALID_CATEGORIES)[number];

const CATEGORY_FILE_MAP: Record<ValidCategory, string> = {
  mice: "mice.json",
  keyboards: "keyboards.json",
  audio: "audio.json",
  monitors: "monitors.json",
};

export const onRequestGet: PagesFunction<Env> = async (context) => {
  const category = context.params.category as string;

  // Validate category
  if (!VALID_CATEGORIES.includes(category as ValidCategory)) {
    return jsonResponse(
      {
        error: "Invalid category",
        validCategories: VALID_CATEGORIES,
      },
      { status: 400 }
    );
  }

  // Parse and validate pagination params
  const url = new URL(context.request.url);
  const pageParam = url.searchParams.get("page");
  const limitParam = url.searchParams.get("limit");

  const page = pageParam !== null ? parsePositiveInt(pageParam) : 1;
  const limit = limitParam !== null ? parsePositiveInt(limitParam) : 50;

  if (page === null) {
    return jsonResponse(
      { error: "page must be a positive integer" },
      { status: 400 }
    );
  }

  if (limit === null || limit > 100) {
    return jsonResponse(
      { error: "limit must be between 1 and 100" },
      { status: 400 }
    );
  }

  // Fetch product data from static assets (cached per isolate)
  const file = CATEGORY_FILE_MAP[category as ValidCategory];
  const loaded = await loadCategoryProducts(
    context.env.ASSETS,
    context.request.url,
    file
  );

  if (!loaded.ok) {
    return jsonResponse({ error: loaded.error }, { status: loaded.status });
  }

  const products = loaded.products;
  const totalProducts = products.length;
  const totalPages = Math.ceil(totalProducts / limit);
  const offset = (page - 1) * limit;
  const paginatedProducts = products.slice(offset, offset + limit);

  return jsonResponse({
    data: paginatedProducts,
    pagination: {
      page,
      limit,
      totalProducts,
      totalPages,
      hasNextPage: page < totalPages,
      hasPreviousPage: page > 1,
    },
  });
};
