import { describe, expect, it } from "vitest";
import { CURATED_LOADOUTS } from "@/data/curated-loadouts";
import audio from "@/data/products/audio.json";
import keyboards from "@/data/products/keyboards.json";
import mice from "@/data/products/mice.json";
import monitors from "@/data/products/monitors.json";
import type { AnyProduct } from "@/types/products";
import faqSource from "../pages/FAQPage.tsx?raw";
import howItWorksSource from "../pages/HowItWorksPage.tsx?raw";

const catalog = { Mice: mice, Audio: audio, Keyboards: keyboards, Monitors: monitors };
const all = Object.values(catalog).flat() as unknown as AnyProduct[];

describe("catalog links and counts", () => {
  it("uses https everywhere and tags every Amazon link", () => {
    for (const p of all) {
      const retailerUrls = p.retailer_urls ? Object.values(p.retailer_urls) : [];
      for (const url of [p.product_url, p.manufacturer_url, p.image_url, p.image_url_fallback, ...retailerUrls]) {
        if (url) expect(url, p.id).toMatch(/^https:\/\//);
      }
      if (p.product_url?.includes("amazon.com")) {
        expect(p.product_url, p.id).toContain("tag=gearmatch-20");
      }
    }
  });

  it("keeps a unique ID and a valid price range for each product", () => {
    expect(new Set(all.map((p) => p.id)).size).toBe(all.length);
    for (const p of all) {
      const [low, high] = p.price_range_usd;
      expect((low === 0 && high === 0) || (low > 0 && high >= low), p.id).toBe(true);
    }
  });

  it("does not use the image bucket that was deleted", () => {
    expect(all.filter((p) => p.image_url?.includes("supabase.co")).map((p) => p.id)).toEqual([]);
  });

  it("shows the real product counts on the FAQ and How It Works pages", () => {
    for (const [label, list] of Object.entries(catalog)) {
      const count = list.length.toLocaleString("en-US");
      expect(faqSource).toContain(`<strong>${label}</strong>: ${count} products`);
      expect(howItWorksSource).toContain(`count: "${count}", label: "${label}"`);
    }
  });

  it("only puts current, priced products in curated loadouts", () => {
    const byId = new Map(all.map((p) => [p.id, p]));
    for (const { productId } of CURATED_LOADOUTS.flatMap((l) => l.items)) {
      const product = byId.get(productId);
      expect(product?.price_range_usd[1], productId).toBeGreaterThan(0);
      expect(product?.recommendation_tags).not.toContain("discontinued");
    }
  });
});
