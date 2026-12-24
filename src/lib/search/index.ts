/**
 * Client-Side Search
 *
 * Fuse.js fuzzy search over product names, brands, and tags.
 * Index is built lazily when search is first opened.
 */

import Fuse, { type IFuseOptions } from "fuse.js";
import type { Product } from "@/types/products";

export interface SearchableProduct {
  id: string;
  name: string;
  brand: string;
  category: Product["category"];
  tags: string;
  priceLow: number;
  priceHigh: number;
}

export interface SearchResult {
  product: SearchableProduct;
  /** 0 = perfect match, 1 = worst match */
  score: number;
}

export function toSearchable(product: Product): SearchableProduct {
  return {
    id: product.id,
    name: product.name,
    brand: product.brand,
    category: product.category,
    tags: product.recommendation_tags.join(" ").replaceAll("_", " "),
    priceLow: product.price_range_usd[0],
    priceHigh: product.price_range_usd[1],
  };
}

const FUSE_OPTIONS: IFuseOptions<SearchableProduct> = {
  keys: [
    { name: "name", weight: 0.6 },
    { name: "brand", weight: 0.2 },
    { name: "category", weight: 0.1 },
    { name: "tags", weight: 0.1 },
  ],
  threshold: 0.25,
  ignoreLocation: true,
  includeScore: true,
  minMatchCharLength: 2,
};

let fuseInstance: Fuse<SearchableProduct> | null = null;
let allSearchableProducts: SearchableProduct[] = [];

export function initSearchIndex(products: Product[]): void {
  allSearchableProducts = products.map(toSearchable);
  fuseInstance = new Fuse(allSearchableProducts, FUSE_OPTIONS);
}

export function isSearchIndexReady(): boolean {
  return fuseInstance !== null;
}

export const MAX_QUERY_LENGTH = 100;

export function searchProducts(
  query: string,
  options?: { category?: Product["category"]; limit?: number }
): SearchResult[] {
  const term = query.slice(0, MAX_QUERY_LENGTH).toLowerCase().replaceAll("_", " ").trim();
  if (!fuseInstance || term.length < 2) return [];

  // A phrase can span fields ("wireless mouse"), which Fuse searches separately.
  // Reserve the best scores for literal matches, then fill in with fuzzy hits.
  const words = term.split(/\s+/);
  const scores = new Map<SearchableProduct, number>();
  for (const product of allSearchableProducts) {
    if (options?.category && product.category !== options.category) continue;
    const name = product.name.toLowerCase();
    if (name === term) scores.set(product, 0);
    else if (name.includes(term)) scores.set(product, 0.05);
    else {
      const text = [name, product.brand, product.category, product.tags].join(" ").toLowerCase();
      if (words.every((word) => text.includes(word))) scores.set(product, 0.1);
    }
  }

  const limit = options?.limit ?? 20;
  if (scores.size < limit) {
    for (const { item, score } of fuseInstance.search(term)) {
      if (options?.category && item.category !== options.category) continue;
      if (!scores.has(item)) scores.set(item, 0.2 + 0.8 * (score ?? 1));
      if (scores.size >= limit) break;
    }
  }
  return Array.from(scores, ([product, score]) => ({ product, score }))
    .sort((a, b) => a.score - b.score || a.product.name.length - b.product.name.length)
    .slice(0, limit);
}
