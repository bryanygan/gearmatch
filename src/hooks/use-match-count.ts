import { useDeferredValue, useEffect, useMemo, useState } from "react";
import {
  getAudioProducts,
  getKeyboardProducts,
  getMonitorProducts,
  getMouseProducts,
} from "@/data/products";
import {
  applyPreFilters,
  audioPreFilters,
  keyboardPreFilters,
  monitorPreFilters,
  mousePreFilters,
  type PreFilter,
} from "@/lib/filtering";
import type { QuizCategory } from "@/lib/quiz/types";
import type { Product } from "@/types/products";

const sources: Record<QuizCategory, { load: () => Promise<unknown>; filters: unknown }> = {
  mouse: { load: getMouseProducts, filters: mousePreFilters },
  audio: { load: getAudioProducts, filters: audioPreFilters },
  keyboard: { load: getKeyboardProducts, filters: keyboardPreFilters },
  monitor: { load: getMonitorProducts, filters: monitorPreFilters },
};

/**
 * Number of products that pass the hard filters for the answers so far, or
 * null until the product data has loaded. The count is computed in a deferred
 * render, so choosing an option never waits for it.
 *
 * @param answers - Must keep its identity while the answers are unchanged
 */
export function useMatchCount(category: QuizCategory, answers: object): number | null {
  const [products, setProducts] = useState<Product[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    setProducts(null);
    sources[category].load().then(
      (loaded) => {
        if (!cancelled) setProducts(loaded as Product[]);
      },
      () => {
        // The count is a bonus; the results page reports loading problems
      }
    );
    return () => {
      cancelled = true;
    };
  }, [category]);

  const deferredAnswers = useDeferredValue(answers);
  return useMemo(
    () =>
      products &&
      applyPreFilters(
        deferredAnswers,
        products,
        sources[category].filters as PreFilter<object, Product>[]
      ).filtered.length,
    [category, deferredAnswers, products]
  );
}
