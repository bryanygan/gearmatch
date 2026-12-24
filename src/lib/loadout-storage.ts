/**
 * The loadout saved in this browser. Everything read back is validated, because
 * localStorage can hold data from an older version or from outside the app.
 */

import type { LoadoutCategory, LoadoutItem } from "@/types/loadout";
import { loadoutAliases } from "@/utils/loadout-url";

const STORAGE_KEY = "gearmatch_loadout";

export const LOADOUT_CATEGORY_IDS: readonly LoadoutCategory[] = [
  "mouse", "audio", "keyboard", "monitor",
];

export interface SavedLoadout {
  items: Map<string, LoadoutItem>;
  activeCuratedLoadout: string | null;
}

// Product IDs in the data files follow the pattern "brand_model" and are
// well under 100 characters.  Reject anything suspiciously long to prevent
// a crafted localStorage payload from bloating state/memory.
const MAX_PRODUCT_ID_LENGTH = 128;

function isValidItem(item: unknown): item is LoadoutItem {
  if (!item || typeof item !== "object") return false;
  const obj = item as Record<string, unknown>;
  return (
    typeof obj.productId === "string" &&
    obj.productId.length > 0 &&
    obj.productId.length <= MAX_PRODUCT_ID_LENGTH &&
    typeof obj.category === "string" &&
    (LOADOUT_CATEGORY_IDS as readonly string[]).includes(obj.category)
  );
}

/** Returns false when the browser refuses to store it (full or unavailable). */
export function saveLoadout({ items, activeCuratedLoadout }: SavedLoadout): boolean {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ items: [...items.values()], activeCuratedLoadout, updatedAt: Date.now() }),
    );
    return true;
  } catch {
    return false;
  }
}

/** The saved loadout, or null when there is none or it has no usable items. */
export function loadSavedLoadout(): SavedLoadout | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || !Array.isArray(parsed.items)) return null;
    const items = new Map<string, LoadoutItem>();
    for (const item of parsed.items.filter(isValidItem)) {
      const productId = loadoutAliases.get(item.productId) ?? item.productId;
      const addedAt = Number.isSafeInteger(item.addedAt) && item.addedAt >= 0 && item.addedAt <= Date.now()
        ? item.addedAt
        : Date.now();
      items.set(productId, { productId, category: item.category, addedAt });
    }
    if (items.size === 0) return null;
    return {
      items,
      activeCuratedLoadout:
        typeof parsed.activeCuratedLoadout === "string" ? parsed.activeCuratedLoadout : null,
    };
  } catch {
    return null;
  }
}

/** Adds one product to the saved loadout without touching the other items. */
export function addToSavedLoadout(
  productId: string,
  category: LoadoutCategory,
): "added" | "exists" | "failed" {
  const items = new Map(loadSavedLoadout()?.items);
  if (items.has(productId)) return "exists";
  items.set(productId, { productId, category, addedAt: Date.now() });
  // With an extra item it is no longer the curated loadout it started from
  return saveLoadout({ items, activeCuratedLoadout: null }) ? "added" : "failed";
}
