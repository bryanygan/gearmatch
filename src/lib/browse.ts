import { supportsWired } from "@/lib/filtering/mouse-filters";
import type { AnyProduct } from "@/types/products";

export type PriceFilter = "any" | "budget" | "mid-range" | "premium";
export type SortOption = "best" | "price-asc" | "price-desc" | "name";
export type ConnectionFilter = "all" | "wireless" | "wired";

/** Upper price limits of the "budget" and "mid-range" filters */
const PRICE_LIMITS = {
  mouse: [50, 120],
  audio: [75, 200],
  keyboard: [100, 200],
  monitor: [300, 700],
} as const;

/** Products without a known price are stored as [0, 0] */
const hasPrice = (product: AnyProduct) => product.price_range_usd[1] > 0;

export function priceInRange(product: AnyProduct, priceFilter: PriceFilter): boolean {
  if (priceFilter === "any") return true;
  if (!hasPrice(product)) return false;
  const avg = (product.price_range_usd[0] + product.price_range_usd[1]) / 2;
  const [budgetMax, midMax] = PRICE_LIMITS[product.category];
  if (priceFilter === "budget") return avg <= budgetMax;
  if (priceFilter === "mid-range") return avg > budgetMax && avg <= midMax;
  return avg > midMax;
}

/** Monitors have no wired/wireless choice, so they match neither filter. */
export function matchesConnection(product: AnyProduct, connection: ConnectionFilter): boolean {
  if (connection === "all") return true;
  if (product.category === "monitor") return false;
  if (product.category === "mouse" && connection === "wired") return supportsWired(product);
  return product.core_attributes.wireless === (connection === "wireless");
}

/** True when every word of the search appears in the name, brand or tags. */
export function matchesSearch(product: AnyProduct, search: string): boolean {
  const text = [product.name, product.brand, ...product.recommendation_tags].join(" ").toLowerCase();
  return search.toLowerCase().split(/\s+/).every((word) => text.includes(word));
}

export function sortProducts<T extends AnyProduct>(products: T[], sort: SortOption): T[] {
  const sorted = [...products];
  const unknownLast = (a: T, b: T) => Number(hasPrice(b)) - Number(hasPrice(a));
  if (sort === "price-asc") {
    return sorted.sort((a, b) => unknownLast(a, b) || a.price_range_usd[0] - b.price_range_usd[0]);
  }
  if (sort === "price-desc") {
    return sorted.sort((a, b) => unknownLast(a, b) || b.price_range_usd[1] - a.price_range_usd[1]);
  }
  if (sort === "name") {
    return sorted.sort((a, b) => a.name.localeCompare(b.name));
  }
  // "Verified data first": current products first, then those with the most reliable data
  const confidence = { high: 2, medium: 1, low: 0 };
  const rank = (p: T) =>
    (p.recommendation_tags.includes("discontinued") ? 0 : 3) + confidence[p.data_quality.data_confidence];
  return sorted.sort((a, b) => rank(b) - rank(a));
}
