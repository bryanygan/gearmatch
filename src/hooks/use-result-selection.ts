import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useSearchParams } from "react-router-dom";
import { toast } from "sonner";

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
