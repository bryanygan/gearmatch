/**
 * Loadout URL encoding / decoding utilities.
 *
 * URL format: /loadout?items=product_id_1,product_id_2,product_id_3
 */

import type { LoadoutItem } from "@/types/loadout";

// Only known renames and merged duplicates. Never substitute a different model.
export const loadoutAliases = new Map([
  ["asus_tuf_gaming_vg259qm", "asus_tuf_vg259qm"],
  ["roccat_pure_sel", "turtle_beach_pure_sel"],
  ["sony_ult_wear", "sony_ult_wear_wireless"],
  ["bose_qc_headphones", "bose_qc_headphones_wireless"],
  ["beats_studio_pro", "beats_studio_pro_wireless"],
  ["sennheiser_hd_620s_wireless", "sennheiser_hd_620s"],
  ["focal_bathys", "focal_bathys_wireless"],
]);

export const MAX_LOADOUT_ITEMS = 50;
const MAX_ID_LENGTH = 128;

function limitIds(rawIds: string[]) {
  const ids = new Set<string>();
  const trimmed = rawIds.map((raw) => raw.trim()).filter(Boolean);
  let invalid = rawIds.length > 0 && trimmed.length === 0;
  for (const id of trimmed) {
    // Catalog IDs are URL-safe ASCII. With 50 IDs of at most 128 characters
    // the encoded query stays below the original 7,500-character budget.
    if (id.length > MAX_ID_LENGTH || !/^[a-z0-9_-]+$/i.test(id)) {
      invalid = true;
      continue;
    }
    ids.add(loadoutAliases.get(id) ?? id);
    if (ids.size > MAX_LOADOUT_ITEMS) break;
  }
  return {
    ids: [...ids].slice(0, MAX_LOADOUT_ITEMS),
    truncated: ids.size > MAX_LOADOUT_ITEMS,
    invalid,
  };
}

export function loadoutLink(items: LoadoutItem[]) {
  const { ids, truncated, invalid } = limitIds(items.map((item) => item.productId));
  const path = ids.length ? `/loadout?items=${ids.map(encodeURIComponent).join(",")}` : "/loadout";
  return { path, truncated, invalid };
}

export function encodeLoadoutUrl(items: LoadoutItem[]): string {
  return loadoutLink(items).path;
}

export function parseLoadoutLink(searchParams: URLSearchParams) {
  // URLSearchParams has already decoded each value.
  const raw = searchParams.get("items");
  return limitIds(raw === null ? [] : raw.split(","));
}

export function decodeLoadoutUrl(searchParams: URLSearchParams): string[] {
  return parseLoadoutLink(searchParams).ids;
}
