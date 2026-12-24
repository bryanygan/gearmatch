import { isAmazonUrl } from "@/utils/sanitize-url";

const RETAILER_NAMES: Record<string, string> = {
  bestbuy: "Best Buy",
  bhphoto: "B&H Photo",
  hifigo: "HiFiGo",
  headphones: "Headphones.com",
  mechkeys: "MechKeys",
  microcenter: "Micro Center",
  shenzhenAudio: "ShenzhenAudio",
};

/** Turns a `retailer_urls` key into the shop name shown on buttons. */
export function formatRetailerName(key: string): string {
  return (
    RETAILER_NAMES[key] ??
    key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (s) => s.toUpperCase())
  );
}

/** Some Amazon links open a search page because the exact listing is unknown. */
export function isAmazonSearchUrl(url: string | undefined | null): boolean {
  return !!url && isAmazonUrl(url) && url.includes("/s?k=");
}

/** Visible text for a product's main link. */
export function productLinkText(url: string): string {
  if (isAmazonSearchUrl(url)) return "Search Amazon";
  return isAmazonUrl(url) ? "Amazon" : "View product";
}

/** Accessible name for a product's main link. */
export function productLinkName(url: string, productName: string): string {
  if (isAmazonSearchUrl(url)) return `Search Amazon for ${productName}`;
  return isAmazonUrl(url) ? `View ${productName} on Amazon` : `View product page for ${productName}`;
}
