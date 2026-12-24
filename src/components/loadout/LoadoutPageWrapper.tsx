import { useMemo, useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useLoadoutState } from "@/hooks/useLoadoutState";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { LOADOUT_CATEGORY_IDS } from "@/lib/loadout-storage";
import { MAX_LOADOUT_ITEMS, parseLoadoutLink } from "@/utils/loadout-url";
import type { LoadoutCategory } from "@/types/loadout";
import RadialBuyMenu from "./RadialBuyMenu";
import MobileBuyMenu from "./MobileBuyMenu";
import MobileLoadoutBar from "./MobileLoadoutBar";
import LoadoutPreviewBanner from "./LoadoutPreviewBanner";

// ─── Helpers ──────────────────────────────────────────────────────────────────

function parseCategory(raw: string | null): LoadoutCategory | null {
  if (!raw) return null;
  return LOADOUT_CATEGORY_IDS.includes(raw as LoadoutCategory)
    ? (raw as LoadoutCategory)
    : null;
}

// ─── Component ────────────────────────────────────────────────────────────────

/**
 * Responsive wrapper that renders the desktop radial buy menu or
 * the mobile tab-based layout depending on viewport width.
 *
 * Both layouts share the same `useLoadoutState` instance so selections
 * persist across orientation changes (tablet rotation, etc.).
 *
 * URL param priority: ?items= > ?loadout= > ?category= > localStorage
 * A linked loadout never overwrites a different saved one without asking.
 */
export default function LoadoutPageWrapper() {
  const [searchParams, setSearchParams] = useSearchParams();
  const isDesktop = useMediaQuery("(min-width: 900px)");

  // ── Decode URL params ───────────────────────────────────────────────────
  const { ids: urlProductIds, truncated, invalid } = useMemo(
    () => parseLoadoutLink(searchParams),
    [searchParams],
  );

  const urlLoadout = searchParams.get("loadout");
  const urlCategory = parseCategory(searchParams.get("category"));

  // ── Shared state ────────────────────────────────────────────────────────
  const loadout = useLoadoutState(
    searchParams.has("items") ? urlProductIds : undefined,
    urlLoadout ?? undefined,
  );

  const state = {
    ...loadout,
    loadCuratedLoadout: (id: string) => {
      loadout.loadCuratedLoadout(id);
      const params = new URLSearchParams(searchParams);
      params.delete("items");
      params.delete("loadout");
      setSearchParams(params, { replace: true });
    },
  };

  // ── Apply ?category= on mount (once) ───────────────────────────────────
  const hasHandledParams = useRef(false);
  useEffect(() => {
    if (hasHandledParams.current) return;
    hasHandledParams.current = true;

    // items and loadout already hydrated via useLoadoutState and take priority
    if (urlProductIds.length > 0 || urlLoadout) return;

    if (urlCategory) {
      state.selectCategory(urlCategory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Shared or curated link over a saved loadout ─────────────────────────
  const endPreview = (finish: () => boolean | void) => {
    if (finish() === false) return;
    // Otherwise a refresh would load the link and ask again
    const params = new URLSearchParams(searchParams);
    params.delete("items");
    params.delete("loadout");
    setSearchParams(params, { replace: true });
  };

  const notice = state.linkedItemsUnavailable === "all"
    ? "The linked items are unavailable. This link may be outdated."
    : state.linkedItemsUnavailable === "some" || invalid
    ? "Some linked items are unavailable and were skipped."
    : null;

  return (
    <>
      {state.savedItemCount !== null ? (
        <LoadoutPreviewBanner
          savedItemCount={state.savedItemCount}
          canReplace={state.canReplace}
          notice={notice}
          onReplace={() => endPreview(state.replaceSaved)}
          onKeep={() => endPreview(state.keepSaved)}
        />
      ) : notice && <p role="status" className="mb-4 text-amber-300">{notice}</p>}
      {truncated && (
        <p role="status" className="mb-4 text-amber-300">
          Only the first {MAX_LOADOUT_ITEMS} unique items in this link can be loaded.
        </p>
      )}
      {state.saveFailed && (
        <p role="alert" className="mb-4 text-amber-300">
          Couldn't save your loadout. Allow site storage or free up space and try again.
          {state.savedItemCount === null && (
            <button className="ml-2 min-h-11 underline" onClick={state.retrySave}>Retry save</button>
          )}
        </p>
      )}
      {state.catalogFailed && (
        <div role="alert" className="mb-4 text-amber-300">
          Some products and prices couldn't be loaded. Check your connection.
          {state.savePaused && " Changes won't be saved until products load."}
          <button className="ml-2 min-h-11 underline" onClick={state.retryCatalog}>Retry</button>
        </div>
      )}
      {isDesktop ? <RadialBuyMenu state={state} /> : (
        <>
          <MobileBuyMenu state={state} initialCategory={urlCategory} />
          <MobileLoadoutBar state={state} />
        </>
      )}
    </>
  );
}
