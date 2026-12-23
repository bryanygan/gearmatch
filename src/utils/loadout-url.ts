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

/**
 * Encode a list of loadout items into a URL path + query string.
 * Returns "/loadout" if the loadout has no items.
 */
export function encodeLoadoutUrl(items: LoadoutItem[]): string {
  if (items.length === 0) return "/loadout";
  const uniqueIds = [...new Set(items.map((i) => encodeURIComponent(i.productId)))];
  const encoded = uniqueIds.join(",");
  // Prevent URL from exceeding browser limits (~8KB)
  if (encoded.length > 7500) {
    const truncated = uniqueIds.slice(0, 50).join(",");
    return `/loadout?items=${truncated}`;
  }
  return `/loadout?items=${encoded}`;
}

/**
 * Decode the `items` search param into an array of product IDs.
 * Filters out empty strings and duplicates.
 */
export function decodeLoadoutUrl(searchParams: URLSearchParams): string[] {
  const raw = searchParams.get("items");
  if (!raw) return [];
  const MAX_ITEMS = 50;
  // Reject individual IDs that are suspiciously long (real product IDs
  // are always well under 128 characters).
  const MAX_ID_LENGTH = 128;
  const ids = raw
    .split(",")
    .slice(0, MAX_ITEMS)
    .map((id) => {
      try { return decodeURIComponent(id.trim()); }
      catch { return id.trim(); }
    })
    .filter((id) => id.length > 0 && id.length <= MAX_ID_LENGTH);
  return [...new Set(ids)];
}
