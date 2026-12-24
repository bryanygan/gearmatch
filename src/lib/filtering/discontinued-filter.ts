import type { Product } from "@/types/products";
import type { PreFilter } from "./types";

/** Mouse imports have used both top-level and nested flags alongside catalog tags. */
export function isDiscontinued(product: Product): boolean {
  const mouse = product as Product & {
    mouse_discontinued?: boolean;
    core_attributes?: { mouse_discontinued?: boolean };
  };
  return product.recommendation_tags?.includes("discontinued") ||
    mouse.mouse_discontinued === true ||
    mouse.core_attributes?.mouse_discontinued === true;
}

export const discontinuedFilter: PreFilter<unknown, Product> = (
  _answers,
  product
) => !isDiscontinued(product);
