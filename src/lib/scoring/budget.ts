/**
 * Budget Scoring
 *
 * Compares a product's listed price with the price bands offered in a quiz.
 * Shared by the mouse, audio and monitor budget rules.
 */

import type { RuleResult } from "./types";

/** Exclusive lower and inclusive upper bound in USD, as offered in the quiz. */
type PriceBand = readonly [number, number];

export const MOUSE_PRICE_BANDS = {
  budget: [0, 50],
  "mid-range": [50, 100],
  premium: [100, 150],
  enthusiast: [150, Infinity],
} as const satisfies Record<string, PriceBand>;

export const AUDIO_PRICE_BANDS = {
  budget: [0, 75],
  "mid-range": [75, 150],
  premium: [150, 300],
  "no-limit": [300, Infinity],
} as const satisfies Record<string, PriceBand>;

export const MONITOR_PRICE_BANDS = {
  budget: [0, 300],
  "mid-range": [300, 600],
  premium: [600, 1000],
  enthusiast: [1000, Infinity],
} as const satisfies Record<string, PriceBand>;

const usd = (amount: number) => `$${amount.toLocaleString("en-US")}`;

/** The catalog stores unknown prices as [0, 0]. */
function isKnownPrice(price: readonly number[] | undefined): price is PriceBand {
  if (!price) return false;
  const [low, high] = price;
  return Number.isFinite(low) && Number.isFinite(high) && low > 0 && high >= low;
}

/** The band holding the middle of a price range, or undefined if the price is unknown. */
export function bandForPrice<K extends string>(
  bands: Record<K, PriceBand>,
  price: readonly number[] | undefined
): K | undefined {
  if (!isKnownPrice(price)) return undefined;
  const middle = (price[0] + price[1]) / 2;
  return (Object.keys(bands) as K[]).find((k) => middle > bands[k][0] && middle <= bands[k][1]);
}

/**
 * Full points when the price range overlaps a selected band. Going over the
 * highest selected band costs more the further over the lowest price is; a
 * price far over budget earns nothing.
 *
 * @param neutral - Points when no budget was given or the price is unknown
 */
export function scoreBudget<K extends string>(
  bands: Record<K, PriceBand>,
  selected: readonly K[] | undefined,
  price: readonly number[] | undefined,
  maxPoints: number,
  neutral: number
): RuleResult {
  if (!selected?.length || !isKnownPrice(price)) return { points: neutral };

  const [low, high] = price;
  const ranges = selected.map((k) => bands[k]);
  if (ranges.some(([min, max]) => high > min && low <= max)) {
    return { points: maxPoints, reason: "Price fits your budget" };
  }

  const limit = Math.max(...ranges.map(([, max]) => max));
  if (low > limit) {
    const over = low / limit;
    if (over <= 1.1) {
      return {
        points: Math.round(maxPoints * 0.5),
        concern: `Starts at ${usd(low)}, slightly over your ${usd(limit)} budget`,
      };
    }
    return {
      points: over <= 1.5 ? Math.round(maxPoints * 0.2) : 0,
      concern: `Starts at ${usd(low)}, which exceeds your ${usd(limit)} budget`,
    };
  }

  if (ranges.every(([min]) => high <= min)) {
    return { points: Math.round(maxPoints * 0.8), reason: "Costs less than your budget range" };
  }
  return {
    points: Math.round(maxPoints * 0.5),
    concern: "Price falls between the budget ranges you picked",
  };
}
