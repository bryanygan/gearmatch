import { sizeFilter } from "@/lib/filtering/keyboard-filters";
import { describe, expect, it } from "vitest";
import mice from "@/data/products/mice.json";
import audio from "@/data/products/audio.json";
import keyboards from "@/data/products/keyboards.json";
import monitors from "@/data/products/monitors.json";
import { getSimilarAnswers } from "@/lib/quiz/similar";
import { priceInRange, sortProducts } from "@/lib/browse";
import { KEYBOARD_FORM_FACTOR_LABELS } from "@/lib/keyboard-labels";
import { budgetMatchRule } from "@/lib/scoring/keyboard-rules";
import { getKeyboardRecommendations } from "@/lib/scoring/engine";
import { budgetRule } from "@/lib/scoring/audio-rules";
import {
  searchParamsToObject,
  validateAudioAnswers,
  validateKeyboardAnswers,
  validateMonitorAnswers,
  validateMouseAnswers,
} from "@/lib/validation";
import { CURATED_LOADOUTS } from "@/data/curated-loadouts";
import type { KeyboardQuizAnswers } from "@/lib/scoring/types";
import type { AnyProduct, AudioProduct, KeyboardProduct, MouseProduct } from "@/types/products";

const all = [...mice, ...audio, ...keyboards, ...monitors] as unknown as AnyProduct[];
const validate = {
  mouse: validateMouseAnswers,
  audio: validateAudioAnswers,
  keyboard: validateKeyboardAnswers,
  monitor: validateMonitorAnswers,
};

describe("getSimilarAnswers", () => {
  it("excludes the source product on every results link", () => {
    expect(all.filter((p) => getSimilarAnswers(p).get("exclude") !== p.id)).toEqual([]);
  });

  it("looks for mice and monitors in the price range of the source product", () => {
    const price = (list: unknown[], range: [number, number]) =>
      getSimilarAnswers({ ...(list[0] as AnyProduct), price_range_usd: range }).get("budget");
    expect(price(mice, [160, 180])).toBe("enthusiast");
    expect(price(mice, [30, 45])).toBe("budget");
    expect(price(monitors, [628, 1203])).toBe("premium");
    expect(price(monitors, [250, 300])).toBe("budget");
    // An unknown price must not restrict the search
    expect(price(mice, [0, 0])).toBeNull();
    expect(price(monitors, [0, 0])).toBeNull();
  });

  it("gives a valid results link for every product in the catalog", () => {
    const broken = all
      .filter((p) => !validate[p.category](searchParamsToObject(getSimilarAnswers(p))))
      .map((p) => p.id);
    expect(broken).toEqual([]);
  });
});

describe("browse prices", () => {
  const mouse = (id: string, price: [number, number]) =>
    ({ id, name: id, category: "mouse", price_range_usd: price }) as unknown as MouseProduct;
  const unknown = mouse("unknown", [0, 0]);
  const cheap = mouse("cheap", [20, 30]);
  const dear = mouse("dear", [150, 200]);

  it("does not treat an unknown price as budget", () => {
    expect(priceInRange(unknown, "budget")).toBe(false);
    expect(priceInRange(unknown, "any")).toBe(true);
    expect(priceInRange(cheap, "budget")).toBe(true);
  });

  it("sorts unknown prices last in both directions", () => {
    const ids = (sort: "price-asc" | "price-desc") =>
      sortProducts([unknown, dear, cheap], sort).map((p) => p.id);
    expect(ids("price-asc")).toEqual(["cheap", "dear", "unknown"]);
    expect(ids("price-desc")).toEqual(["dear", "cheap", "unknown"]);
  });
});

describe("audio budget rule", () => {
  it.each([
    [[60, 90], 15],
    [[80, 130], 8],
    [[100, 120], 3],
    [[199, 249], 0],
    [[0, 0], 11],
  ] as const)("scores a price of %j against an under-$75 budget: %i/15", (price, points) => {
    const product = { ...audio[0], price_range_usd: price } as unknown as AudioProduct;
    expect(budgetRule.evaluate({ budget: ["budget"] } as never, product).points).toBe(points);
  });
});

describe("curated loadouts", () => {
  it.each(CURATED_LOADOUTS.map((l) => [l.name, l] as const))(
    "%s uses current products and totals",
    (_, loadout) => {
      const items = loadout.items.map((i) => all.find((p) => p.id === i.productId));
      expect(items.every(Boolean)).toBe(true);
      expect(items.some((p) => p!.recommendation_tags.includes("discontinued"))).toBe(false);
      const sum = (i: 0 | 1) => items.reduce((total, p) => total + p!.price_range_usd[i], 0);
      expect(loadout.totalPriceRange).toEqual([sum(0), sum(1)]);
    }
  );
});

it("has a display name for every keyboard layout in the catalog", () => {
  for (const k of keyboards) {
    expect(KEYBOARD_FORM_FACTOR_LABELS, k.id).toHaveProperty(k.core_attributes.keyboard_form_factor);
  }
});

it("keeps wrong-size keyboards out of the top picks and leads with one near the budget", async () => {
  const { topPicks } = await getKeyboardRecommendations({
    "primary-use": ["competitive-gaming"],
    "form-factor": ["full-size"],
    "switch-type": ["linear"],
    "gaming-features": "essential",
    connectivity: "wireless-essential",
    "priority-feature": ["performance"],
    budget: ["budget"],
  });
  expect(topPicks.length).toBeGreaterThan(0);
  for (const { product } of topPicks) {
    expect(["full_size_100_percent", "96_percent"], product.id).toContain(
      product.core_attributes.keyboard_form_factor,
    );
  }
  expect(topPicks[0].product.price_range_usd[0]).toBeLessThanOrEqual(150);
});

it.each([
  [140, 5],
  [180, 2],
  [500, 0],
])("scores a $%i keyboard %i/10 against an under-$100 budget", (price, points) => {
  const keyboard = {
    ...(keyboards[0] as unknown as KeyboardProduct),
    price_range_usd: [price, price] as [number, number],
  };
  const answers = { budget: ["budget"] } as unknown as KeyboardQuizAnswers;
  expect(budgetMatchRule.evaluate(answers, keyboard).points).toBe(points);
});

it.each([
  ["full_size_100_percent", true],
  ["96_percent", true],
  ["60_percent", false],
  ["split", true],
])("filters a %s keyboard for a full-size answer: kept %s", (layout, kept) => {
  const base = keyboards[0] as unknown as KeyboardProduct;
  const keyboard = {
    ...base,
    core_attributes: { ...base.core_attributes, keyboard_form_factor: layout },
  } as KeyboardProduct;
  const answers = { "form-factor": ["full-size"] } as unknown as KeyboardQuizAnswers;
  expect(sizeFilter(answers, keyboard)).toBe(kept);
  expect(sizeFilter({} as KeyboardQuizAnswers, keyboard)).toBe(true);
});
