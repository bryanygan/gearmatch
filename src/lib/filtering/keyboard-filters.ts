import type { KeyboardProduct } from "@/types/products";
import type { KeyboardQuizAnswers } from "@/lib/scoring/types";
import type { PreFilter } from "./types";
import { KEYBOARD_SIZE_FIT } from "@/lib/keyboard-labels";
import { discontinuedFilter } from "./discontinued-filter";

/**
 * Eliminate wired-only keyboards when user requires wireless.
 */
export const connectivityFilter: PreFilter<
  KeyboardQuizAnswers,
  KeyboardProduct
> = (answers, product) => {
  if (answers.connectivity === "wireless-essential") {
    return product.core_attributes.wireless === true;
  }
  return true;
};

type KeyboardSize = keyof typeof KEYBOARD_SIZE_FIT;

/**
 * Eliminate keyboards that are neither the requested size nor close to it.
 * Layouts with no quiz answer (split, Alice, ortholinear) are left to scoring.
 */
export const sizeFilter: PreFilter<KeyboardQuizAnswers, KeyboardProduct> = (
  answers,
  product
) => {
  const wanted = answers["form-factor"];
  if (!wanted?.length) return true;
  const layout = product.core_attributes.keyboard_form_factor;
  const fits = (sizes: KeyboardSize[]) =>
    sizes.some((size) => {
      const fit = KEYBOARD_SIZE_FIT[size];
      return fit?.exact.includes(layout) || fit?.close.includes(layout);
    });
  return fits(wanted) || !fits(Object.keys(KEYBOARD_SIZE_FIT) as KeyboardSize[]);
};

// Note: Server-side filterKeyboard also applies budget/price_tier filtering.
// Client pre-filters intentionally omit budget — it's a soft preference
// handled by the scoring engine's weighted rules, not a hard constraint.
export const keyboardPreFilters: PreFilter<
  KeyboardQuizAnswers,
  KeyboardProduct
>[] = [
  discontinuedFilter as PreFilter<KeyboardQuizAnswers, KeyboardProduct>,
  connectivityFilter,
  sizeFilter,
];
