import { isDiscontinued } from "./discontinued-filter";
import type { Product } from "@/types/products";
import type { PreFilter, PreFilterResult } from "./types";

/**
 * Apply an array of pre-filters to products.
 * All filters must pass for a product to be kept.
 */
export function applyPreFilters<TAnswers, TProduct extends Product>(
  answers: TAnswers,
  products: TProduct[],
  filters: PreFilter<TAnswers, TProduct>[]
): PreFilterResult<TProduct> {
  const filtered: TProduct[] = [];
  const eliminatedProducts: TProduct[] = [];
  for (const product of products) {
    // Only preference mismatches belong in "outside your filters".
    if (isDiscontinued(product)) continue;
    if (filters.every((filter) => filter(answers, product))) {
      filtered.push(product);
    } else {
      eliminatedProducts.push(product);
    }
  }
  return {
    filtered,
    eliminated: eliminatedProducts.length,
    total: filtered.length + eliminatedProducts.length,
    eliminatedProducts,
  };
}
