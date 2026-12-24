import { priceLabel } from "@/lib/price";
/**
 * useLoadoutState — state manager for the radial buy menu.
 *
 * Owns selected-category, per-item selections, curated-loadout tracking,
 * and computed totals like price range and item count.
 *
 * Hydration priority: URL params > localStorage > empty state.
 * Every mutation is persisted to localStorage automatically, except while a
 * linked loadout is previewed over a different saved one: then nothing is
 * written until the user replaces or keeps their own.
 */

import { useState, useCallback, useMemo, useEffect, useRef } from "react";
import type { LoadoutCategory, LoadoutItem } from "@/types/loadout";
import type { Product } from "@/types/products";
import {
  getMouseProducts,
  getAudioProducts,
  getKeyboardProducts,
  getMonitorProducts,
} from "@/data/products";
import { CURATED_LOADOUTS } from "@/data/curated-loadouts";
import { useQuery } from "@tanstack/react-query";
import { encodeLoadoutUrl, loadoutAliases } from "@/utils/loadout-url";
import {
  LOADOUT_CATEGORY_IDS,
  loadSavedLoadout,
  saveLoadout,
  type SavedLoadout,
} from "@/lib/loadout-storage";

// ─── Product loader by category ──────────────────────────────────────────────

const loaders: Record<LoadoutCategory, () => Promise<Product[]>> = {
  mouse: getMouseProducts as () => Promise<Product[]>,
  audio: getAudioProducts as () => Promise<Product[]>,
  keyboard: getKeyboardProducts as () => Promise<Product[]>,
  monitor: getMonitorProducts as () => Promise<Product[]>,
};

export function useProductsByLoadoutCategory(category: LoadoutCategory | null) {
  return useQuery<Product[]>({
    queryKey: ["loadout-products", category],
    queryFn: () => (category ? loaders[category]() : Promise.resolve([])),
    enabled: category !== null,
    networkMode: "always",
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
}

// ─── All products (for price lookups) ────────────────────────────────────────

function useAllProducts() {
  const mice = useProductsByLoadoutCategory("mouse");
  const audio = useProductsByLoadoutCategory("audio");
  const keyboards = useProductsByLoadoutCategory("keyboard");
  const monitors = useProductsByLoadoutCategory("monitor");

  const productMap = useMemo(() => {
    const map = new Map<string, Product>();
    for (const list of [mice.data, audio.data, keyboards.data, monitors.data]) {
      if (list) for (const p of list) map.set(p.id, p);
    }
    return map;
  }, [mice.data, audio.data, keyboards.data, monitors.data]);

  const allLoaded = Boolean(mice.data && audio.data && keyboards.data && monitors.data);

  const failures = [mice, audio, keyboards, monitors].filter((q) => !q.data && q.isError);
  return {
    productMap,
    allLoaded,
    catalogFailed: failures.length > 0,
    retryCatalog: () => failures.forEach((query) => void query.refetch()),
  };
}

// ─── Initialiser (runs once) ─────────────────────────────────────────────────

const EMPTY_LOADOUT: SavedLoadout = { items: new Map(), activeCuratedLoadout: null };

function curatedLoadout(loadoutId: string): SavedLoadout | null {
  const loadout = CURATED_LOADOUTS.find((l) => l.id === loadoutId);
  if (!loadout) return null;
  return {
    items: new Map(loadout.items.map((item) => [item.productId, item])),
    activeCuratedLoadout: loadoutId,
  };
}

/** The loadout named by the URL: shared product IDs first, then a curated one. */
function linkedLoadout(urlProductIds?: string[], urlLoadoutId?: string): SavedLoadout | null {
  if (urlProductIds) {
    const items = new Map<string, LoadoutItem>();
    for (const rawId of urlProductIds) {
      const id = loadoutAliases.get(rawId) ?? rawId;
      // Category will be resolved once products load — use a placeholder
      items.set(id, { productId: id, category: "mouse", addedAt: Date.now() });
    }
    return { items, activeCuratedLoadout: null };
  }
  return urlLoadoutId ? curatedLoadout(urlLoadoutId) : null;
}

function buildInitialState(
  urlProductIds?: string[],
  urlLoadoutId?: string,
): SavedLoadout & { savedItemCount: number | null } {
  const saved = loadSavedLoadout();
  const linked = linkedLoadout(urlProductIds, urlLoadoutId);
  if (!linked || !saved) {
    return { ...(linked ?? saved ?? EMPTY_LOADOUT), savedItemCount: null };
  }
  const sameItems =
    saved.items.size === linked.items.size &&
    [...linked.items.keys()].every((id) => saved.items.has(id));
  return sameItems
    ? {
        items: saved.items,
        activeCuratedLoadout: linked.activeCuratedLoadout ?? saved.activeCuratedLoadout,
        savedItemCount: null,
      }
    : { ...linked, savedItemCount: saved.items.size };
}

// ─── Main hook ───────────────────────────────────────────────────────────────

export interface LoadoutState {
  /* state */
  selectedCategory: LoadoutCategory | null;
  loadoutItems: Map<string, LoadoutItem>;
  activeCuratedLoadout: string | null;
  isModified: boolean;
  /**
   * Number of saved items while a linked loadout is previewed over them,
   * otherwise null. Nothing is saved during a preview.
   */
  savedItemCount: number | null;
  canReplace: boolean;
  linkedItemsUnavailable: "all" | "some" | null;
  saveFailed: boolean;
  savePaused: boolean;
  retrySave: () => void;
  catalogFailed: boolean;
  retryCatalog: () => void;

  /* actions */
  selectCategory: (category: LoadoutCategory) => void;
  deselectCategory: () => void;
  toggleItem: (productId: string, category: LoadoutCategory) => void;
  addItem: (productId: string, category: LoadoutCategory) => void;
  removeItem: (productId: string) => void;
  loadCuratedLoadout: (loadoutId: string) => void;
  clearAll: () => void;
  /** Ends a preview by saving the previewed loadout over the saved one */
  replaceSaved: () => boolean;
  /** Ends a preview by going back to the saved loadout */
  keepSaved: () => void;
  getShareUrl: () => string;

  /* computed */
  totalPriceLabel: string;
  itemCount: number;
  itemsByCategory: Record<LoadoutCategory, LoadoutItem[]>;
  productMap: Map<string, Product>;
}

export function useLoadoutState(
  urlProductIds?: string[],
  urlLoadoutId?: string,
): LoadoutState {
  const [selectedCategory, setSelectedCategory] =
    useState<LoadoutCategory | null>(null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const initialState = useMemo(() => buildInitialState(urlProductIds, urlLoadoutId), []);
  const [loadoutItems, setLoadoutItems] = useState<Map<string, LoadoutItem>>(
    () => initialState.items,
  );
  const [activeCuratedLoadout, setActiveCuratedLoadout] = useState<
    string | null
  >(() => initialState.activeCuratedLoadout);
  const [isModified, setIsModified] = useState(false);
  const [savedItemCount, setSavedItemCount] = useState(initialState.savedItemCount);
  const isPreviewing = savedItemCount !== null;

  const { productMap, allLoaded, catalogFailed, retryCatalog } = useAllProducts();
  const [saveFailed, setSaveFailed] = useState(false);
  const persisted = useRef<Map<string, LoadoutItem> | null>(null);

  // Compare with the original link so user edits never count as missing products.
  let linkedItemsUnavailable: LoadoutState["linkedItemsUnavailable"] = null;
  if (allLoaded && urlProductIds) {
    const available = urlProductIds.filter((id) => productMap.has(loadoutAliases.get(id) ?? id));
    if (available.length === 0) linkedItemsUnavailable = "all";
    else if (available.length < urlProductIds.length) linkedItemsUnavailable = "some";
  }
  const resolved = [...loadoutItems].every(([id, item]) => productMap.get(id)?.category === item.category);
  const canReplace = allLoaded && resolved && loadoutItems.size > 0;
  const savePaused = !isPreviewing && Boolean(urlProductIds) && !resolved && catalogFailed;

  // ── Fix up categories for URL-hydrated items as products load ─────────
  // Runs on every productMap change so items from late-loading categories
  // still get corrected. Items are kept until all categories have loaded.
  // Runs again after a preview, which may bring back unchecked saved items.
  useEffect(() => {
    if (!allLoaded && productMap.size === 0) return;
    setLoadoutItems((prev) => {
      let changed = false;
      const next = new Map(prev);
      for (const [id, item] of next) {
        const product = productMap.get(id);
        if (!product) {
          // Saved or shared items can outlive their product. Only drop them once
          // every category has loaded; until then the data may just be pending.
          if (allLoaded) {
            next.delete(id);
            changed = true;
          }
          continue;
        }
        if (
          LOADOUT_CATEGORY_IDS.includes(product.category as LoadoutCategory) &&
          product.category !== item.category
        ) {
          next.set(id, {
            ...item,
            category: product.category as LoadoutCategory,
          });
          changed = true;
        }
      }
      if (!changed) return prev;
      return next;
    });
  }, [productMap, allLoaded, isPreviewing, activeCuratedLoadout]);

  // ── Persist to localStorage on every change ────────────────────────────
  const persist = useCallback(() => {
    const saved = saveLoadout({ items: loadoutItems, activeCuratedLoadout });
    if (saved) persisted.current = loadoutItems;
    setSaveFailed(!saved);
    return saved;
  }, [loadoutItems, activeCuratedLoadout]);

  useEffect(() => {
    if (isPreviewing || persisted.current === loadoutItems) return;
    // Don't persist URL placeholders or overwrite storage with an expired link.
    if (urlProductIds && !resolved) return;
    if (urlProductIds && !persisted.current && !loadoutItems.size) return;
    persist();
  }, [loadoutItems, isPreviewing, urlProductIds, resolved, persist]);

  // ── Actions ──────────────────────────────────────────────────────────────

  const selectCategory = useCallback(
    (category: LoadoutCategory) => setSelectedCategory(category),
    [],
  );
  const deselectCategory = useCallback(() => setSelectedCategory(null), []);

  const activeCuratedRef = useRef(activeCuratedLoadout);
  useEffect(() => {
    activeCuratedRef.current = activeCuratedLoadout;
  }, [activeCuratedLoadout]);

  const addItem = useCallback(
    (productId: string, category: LoadoutCategory) => {
      setLoadoutItems((prev) => {
        const next = new Map(prev);
        next.set(productId, { productId, category, addedAt: Date.now() });
        return next;
      });
      if (activeCuratedRef.current) setIsModified(true);
    },
    [],
  );

  const removeItem = useCallback(
    (productId: string) => {
      setLoadoutItems((prev) => {
        const next = new Map(prev);
        next.delete(productId);
        return next;
      });
      if (activeCuratedRef.current) setIsModified(true);
    },
    [],
  );

  const toggleItem = useCallback(
    (productId: string, category: LoadoutCategory) => {
      setLoadoutItems((prev) => {
        const next = new Map(prev);
        if (next.has(productId)) {
          next.delete(productId);
        } else {
          next.set(productId, { productId, category, addedAt: Date.now() });
        }
        return next;
      });
      if (activeCuratedRef.current) setIsModified(true);
    },
    [],
  );

  const loadCuratedLoadout = useCallback((loadoutId: string) => {
    const loadout = curatedLoadout(loadoutId);
    if (!loadout) return;
    setLoadoutItems(loadout.items);
    setActiveCuratedLoadout(loadoutId);
    setIsModified(false);
  }, []);

  const clearAll = useCallback(() => {
    setLoadoutItems(new Map());
    setActiveCuratedLoadout(null);
    setIsModified(false);
  }, []);

  const replaceSaved = useCallback(() => {
    if (!isPreviewing || !canReplace || !persist()) return false;
    setSavedItemCount(null);
    return true;
  }, [isPreviewing, canReplace, persist]);

  const keepSaved = useCallback(() => {
    // Read it again: another tab may have changed it during the preview
    const saved = loadSavedLoadout() ?? EMPTY_LOADOUT;
    persisted.current = saved.items;
    setSaveFailed(false);
    setLoadoutItems(saved.items);
    setActiveCuratedLoadout(saved.activeCuratedLoadout);
    setIsModified(false);
    setSavedItemCount(null);
  }, []);

  const getShareUrl = useCallback(() => {
    const items = Array.from(loadoutItems.values());
    return `${window.location.origin}${encodeLoadoutUrl(items)}`;
  }, [loadoutItems]);

  // ── Computed ─────────────────────────────────────────────────────────────

  const totalPriceLabel = useMemo(() => {
    let min = 0;
    let max = 0;
    let partial = false;
    for (const id of loadoutItems.keys()) {
      const product = productMap.get(id);
      if (!product) return catalogFailed ? "Price unavailable" : "Loading prices…";
      const [low, high] = product.price_range_usd;
      if (!high) partial = true;
      min += low;
      max += high;
    }
    const price = priceLabel(min, max);
    return partial && max > 0 ? "Subtotal " + price : price;
  }, [loadoutItems, productMap, catalogFailed]);

  const itemCount = loadoutItems.size;

  const itemsByCategory = useMemo(() => {
    const grouped: Record<LoadoutCategory, LoadoutItem[]> = {
      mouse: [],
      audio: [],
      keyboard: [],
      monitor: [],
    };
    for (const item of loadoutItems.values()) {
      if (grouped[item.category]) {
        grouped[item.category].push(item);
      }
    }
    return grouped;
  }, [loadoutItems]);

  return {
    selectedCategory,
    loadoutItems,
    activeCuratedLoadout,
    isModified,
    savedItemCount,
    canReplace,
    linkedItemsUnavailable,
    saveFailed,
    savePaused,
    retrySave: () => { if (!isPreviewing) persist(); },
    catalogFailed,
    retryCatalog,
    selectCategory,
    deselectCategory,
    toggleItem,
    addItem,
    removeItem,
    loadCuratedLoadout,
    clearAll,
    replaceSaved,
    keepSaved,
    getShareUrl,
    totalPriceLabel,
    itemCount,
    itemsByCategory,
    productMap,
  };
}
