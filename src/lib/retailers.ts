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
