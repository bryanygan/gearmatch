/**
 * Curated Loadouts
 *
 * Pre-built loadouts using real product IDs from the product database.
 * Each loadout can contain multiple items per category.
 */

import type { Loadout, LoadoutItem } from "@/types/loadout";

export interface CuratedLoadoutItem extends LoadoutItem {
  /** Verified display name matching `product.name` in src/data/products/*.json */
  name: string;
}

export interface CuratedLoadout extends Loadout {
  items: CuratedLoadoutItem[];
}

export const CURATED_LOADOUTS: readonly CuratedLoadout[] = [
  {
    id: "budget-fps-setup",
    name: "Budget FPS Setup",
    description:
      "A punchy starter kit for competitive FPS gaming. Magnetic hall-effect keyboard with rapid trigger, a wireless ultralight mouse, neutral budget IEM, and a 310Hz monitor.",
    items: [
      {
        productId: "kysona_mercury_pro",
        name: "Kysona Mercury Pro",
        category: "mouse",
        addedAt: 1700000000000,
      },
      {
        productId: "truthear_gate",
        name: "TRUTHEAR GATe",
        category: "audio",
        addedAt: 1700000000000,
      },
      {
        productId: "mchose_ace_60_pro",
        name: "MCHOSE Ace 60 Pro",
        category: "keyboard",
        addedAt: 1700000000000,
      },
      {
        productId: "asus_tuf_gaming_vg259qmr5a",
        name: "ASUS TUF Gaming VG259QMR5A",
        category: "monitor",
        addedAt: 1700000000000,
      },
    ],
    totalPriceRange: [251,276],
    createdAt: 1700000000000,
    updatedAt: 1797984000000,
    tags: ["budget", "fps", "hall-effect", "rapid-trigger"],
    curatedBy: "gearmatch",
  },
  {
    id: "premium-productivity-pack",
    name: "Premium Productivity Pack",
    description:
      "High-end peripherals for professionals who want comfort, quality, and multi-device support. Great for long work sessions and content creation.",
    items: [
      {
        productId: "logitech_mx_master_4",
        name: "Logitech MX Master 4",
        category: "mouse",
        addedAt: 1700000000000,
      },
      {
        productId: "audeze_maxwell_2",
        name: "Audeze Maxwell 2",
        category: "audio",
        addedAt: 1700000000000,
      },
      {
        productId: "keychron_q5_max",
        name: "Keychron Q5 Max",
        category: "keyboard",
        addedAt: 1700000000000,
      },
      {
        productId: "dell_u2725qe",
        name: "Dell U2725QE",
        category: "monitor",
        addedAt: 1700000000000,
      },
    ],
    totalPriceRange: [1495,1531],
    createdAt: 1700000000000,
    updatedAt: 1797897600000,
    tags: ["premium", "productivity", "ergonomic", "multi-device"],
    curatedBy: "gearmatch",
  },
  {
    id: "competitive-esports-kit",
    name: "Competitive Esports Kit",
    description:
      "Low-latency, high-performance gear built for ranked play. Every component is chosen for speed — 8K Hz polling, rapid trigger keyboard, and a QD-OLED monitor with sub-1ms response.",
    items: [
      {
        productId: "logitech_g_pro_x_superlight_2_dex",
        name: "Logitech G PRO X SUPERLIGHT 2 DEX",
        category: "mouse",
        addedAt: 1700000000000,
      },
      {
        productId: "hyperx_cloud_alpha_2_wireless",
        name: "HyperX Cloud Alpha 2 Wireless",
        category: "audio",
        addedAt: 1700000000000,
      },
      {
        productId: "wooting_80he",
        name: "Wooting 80HE",
        category: "keyboard",
        addedAt: 1700000000000,
      },
      {
        productId: "asus_rog_strix_oled_xg27acdng",
        name: "ASUS ROG Strix OLED XG27ACDNG",
        category: "monitor",
        addedAt: 1700000000000,
      },
    ],
    totalPriceRange: [1308,1469],
    createdAt: 1700000000000,
    updatedAt: 1797984000000,
    tags: ["esports", "competitive", "low-latency", "performance"],
    curatedBy: "gearmatch",
  },
  {
    id: "streaming-pro-loadout",
    name: "Streaming Pro Loadout",
    description:
      "Optimised for streamers who need excellent mic quality, comfortable typing for chat, and a vibrant OLED display. The latest Logitech G Pro X2 SUPERSTRIKE keeps latency pro-grade.",
    items: [
      {
        productId: "logitech_g_pro_x2_superstrike",
        name: "Logitech G PRO X2 SUPERSTRIKE Wireless",
        category: "mouse",
        addedAt: 1700000000000,
      },
      {
        productId: "razer_blackshark_v3_pro",
        name: "Razer BlackShark V3 Pro",
        category: "audio",
        addedAt: 1700000000000,
      },
      {
        productId: "wooting_60he_v2",
        name: "Wooting 60HE v2",
        category: "keyboard",
        addedAt: 1700000000000,
      },
      {
        productId: "dell_alienware_aw2726dm",
        name: "Dell Alienware AW2726DM",
        category: "monitor",
        addedAt: 1700000000000,
      },
    ],
    totalPriceRange: [879,1020],
    createdAt: 1700000000000,
    updatedAt: 1797984000000,
    tags: ["streaming", "content-creation", "oled", "mic-quality"],
    curatedBy: "gearmatch",
  },
] as const;
