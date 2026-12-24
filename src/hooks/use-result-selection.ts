import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { QuizCategory } from "@/lib/quiz/types";

// Limit individual ID length and total count to prevent oversized URL payloads
const MAX_ID_LEN = 128;
const MAX_EXCLUDE = 100;

function parseExcluded(params: URLSearchParams): string[] {
  return (params.get("exclude") ?? "")
    .split(",")
    .filter((id) => id.length > 0 && id.length <= MAX_ID_LEN)
    .slice(0, MAX_EXCLUDE);
}

/**
 * Picks and alternates without the excluded products. The next best matches
 * move up, so owning a top pick never empties the top picks.
 */
export function promotePicks<T extends { product: { id: string } }>(
  topPicks: T[],
  alternates: T[],
  excludeIds: string[]
): { topPicks: T[]; alternates: T[] } {
  const excluded = new Set(excludeIds);
  const remaining = [...topPicks, ...alternates].filter((sp) => !excluded.has(sp.product.id));
  return {
    topPicks: remaining.slice(0, topPicks.length),
    alternates: remaining.slice(topPicks.length),
  };
}

/** Explains why a results link without usable answers opened the quiz instead. */
export function notifyIncompleteResults(category: QuizCategory) {
  toast.info("That results link is missing some answers", {
    // One notice, even when effects run twice
    id: `incomplete-results-${category}`,
    description: "Take the quiz to see your matches.",
  });
}

/**
 * Owned ("excluded") and compared products on a results page.
 *
 * The `exclude` URL parameter is the only record of excluded products, so the
 * page, the shared link and the back button always agree.
 */
export function useResultSelection() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { state } = useLocation();
  const [compareList, setCompareList] = useState<string[]>([]);
  const excludeIds = useMemo(() => parseExcluded(searchParams), [searchParams]);

  // Other answers bring other products, which may not include the compared ones
  const answersKey = useMemo(() => {
    const params = new URLSearchParams(searchParams);
    params.delete("exclude");
    return params.toString();
  }, [searchParams]);
  useEffect(() => setCompareList([]), [answersKey]);

  // Undo runs from a toast long after the render that created it
  const latest = useRef({ searchParams, setSearchParams, state });
  latest.current = { searchParams, setSearchParams, state };

  // Undo edits this page's URL, so it must not outlive the page
  const toastIds = useRef(new Set<string>());
  useEffect(() => {
    const ids = toastIds.current;
    return () => ids.forEach((id) => toast.dismiss(id));
  }, []);

  const setExcluded = (productId: string, excluded: boolean) => {
    const { searchParams, setSearchParams, state } = latest.current;
    const next = parseExcluded(searchParams).filter((id) => id !== productId);
    if (excluded) next.push(productId);
    const params = new URLSearchParams(searchParams);
    if (next.length > 0) params.set("exclude", next.slice(-MAX_EXCLUDE).join(","));
    else params.delete("exclude");
    latest.current.searchParams = params;
    // The answers may be in the navigation state rather than the URL
    setSearchParams(params, { replace: true, state });
  };

  const handleExclude = (product: { id: string; name: string }) => {
    setExcluded(product.id, true);
    setCompareList((prev) => prev.filter((id) => id !== product.id));
    const toastId = `exclude-${product.id}`;
    toastIds.current.add(toastId);
    toast.info(`${product.name} removed from your results`, {
      id: toastId,
      action: { label: "Undo", onClick: () => setExcluded(product.id, false) },
    });
  };

  const handleCompareToggle = (productId: string) => {
    setCompareList((prev) =>
      prev.includes(productId)
        ? prev.filter((id) => id !== productId)
        : prev.length < 2 ? [...prev, productId] : prev
    );
  };

  const clearCompare = () => setCompareList([]);

  return { excludeIds, compareList, handleExclude, handleCompareToggle, clearCompare };
}
