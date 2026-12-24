import { describe, expect, it } from "vitest";
import { cleanResultParams } from "@/lib/quiz/results";
import {
  getAudioRecommendations, getMonitorRecommendations, getMouseRecommendations,
  getTopReasons, monitorRules, mouseRules, audioRules, keyboardRules,
} from "@/lib/scoring";
import type {
  AudioQuizAnswers, MonitorQuizAnswers, MouseQuizAnswers, RecommendationResult,
} from "@/lib/scoring";
import { scoreBudget, MONITOR_PRICE_BANDS } from "@/lib/scoring/budget";
import { sizeMatchRule } from "@/lib/scoring/monitor-rules";
import { gripFitRule, sizeHandMatchRule, budgetMatchRule, useCaseFitRule } from "@/lib/scoring/mouse-rules";
import { searchParamsToObject, validateMouseAnswers } from "@/lib/validation";
import { getAudioProducts, getKeyboardProducts, getMonitorProducts, getMouseProducts } from "@/data/products";
import type { Product } from "@/types/products";

const mouse: MouseQuizAnswers = {
  "hand-size": "large", "grip-style": ["palm"], "weight-preference": ["heavy"],
  wireless: "either", "primary-use": ["mixed"],
};
const expert: MouseQuizAnswers = {
  "hand-size": "medium", "grip-style": ["claw"], "weight-preference": ["ultralight"],
  wireless: "wireless", "primary-use": ["gaming"], handedness: "right",
  "shape-profile": ["low_hump"], "gaming-genre": ["fps"], "button-needs": ["standard"],
};
const monitor: MonitorQuizAnswers = {
  "primary-use": ["gaming"], "size-preference": "standard", resolution: "1440p",
  "refresh-rate": "standard", "panel-type": ["any"], budget: ["budget"], curved: "either",
};
const headset: AudioQuizAnswers = {
  "primary-use": ["mixed"], "form-factor": ["over-ear"], "mic-needs": "essential",
  "session-length": ["medium"], budget: ["budget"],
};
const mmo: MouseQuizAnswers = {
  ...mouse, "weight-preference": ["medium", "heavy"], "gaming-genre": ["mmo"], "button-needs": ["mmo_grid"],
};

const ranked = <P extends Product>({ topPicks, alternates }: RecommendationResult<P>) => [...topPicks, ...alternates];

describe("ranking follows the displayed score", () => {
  it.each([
    ["monitor under $300", () => getMonitorRecommendations(monitor)],
    ["mouse over 100g", () => getMouseRecommendations(mouse)],
    ["audio under $75", () => getAudioRecommendations(headset)],
    ["mouse with an MMO grid", () => getMouseRecommendations(mmo)],
    ["expert mouse", () => getMouseRecommendations(expert)],
  ])("%s", async (_, recommend) => {
    const scores = ranked<Product>(await recommend() as RecommendationResult).map(({ score }) => score);
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
  });

  it("shows the weighted sum of the breakdown, capped only for concerns", async () => {
    for (const { score, breakdown, concerns } of ranked(await getMouseRecommendations(expert))) {
      const rules = Object.values(breakdown);
      const weight = rules.reduce((sum, r) => sum + r.weight, 0);
      const sum = rules.reduce((s, r) => s + (r.score / r.maxScore) * (r.weight / weight) * 100, 0);
      expect(Math.abs(score - (concerns.length ? Math.min(sum, 97) : sum))).toBeLessThanOrEqual(0.51);
    }
  });

  it("separates strong matches instead of showing them all as perfect", async () => {
    const scores = ranked(await getMouseRecommendations(expert)).map(({ score }) => score);
    expect(scores.filter((score) => score >= 98).length).toBeLessThanOrEqual(3);
    expect(new Set(scores.slice(0, 25)).size).toBeGreaterThanOrEqual(4);
  });
});

describe("explicit preferences lead the ranking", () => {
  it("puts monitors within the budget first and none over it at 90 or above", async () => {
    const all = ranked(await getMonitorRecommendations(monitor));
    expect(all.slice(0, 10).every(({ product }) => product.price_range_usd[0] <= 300)).toBe(true);
    const over = all.filter(({ product }) => product.price_range_usd[0] > 330);
    expect(over.length).toBeGreaterThan(0);
    expect(over.every(({ score }) => score < 85)).toBe(true);
  });

  it("puts headsets under $75 in the top picks", async () => {
    const { topPicks } = await getAudioRecommendations(headset);
    expect(topPicks.every(({ product }) => product.price_range_usd[0] <= 75)).toBe(true);
  });

  it("puts mice with a thumb grid in the top picks", async () => {
    const { topPicks } = await getMouseRecommendations(mmo);
    expect(topPicks.map(({ product }) => product.core_attributes.mouse_button_count_class))
      .toEqual(["mmo_grid", "mmo_grid", "mmo_grid"]);
  });

  it("leads with a curved VA monitor when asked for one", async () => {
    const { topPicks } = await getMonitorRecommendations({
      ...monitor, "size-preference": "large", "panel-type": ["va"], budget: ["mid-range"], curved: "curved",
    });
    expect(topPicks[0].product.core_attributes).toMatchObject({ monitor_panel_type: "VA", monitor_curved: true });
  });
});

describe("scoreBudget", () => {
  const points = (selected: (keyof typeof MONITOR_PRICE_BANDS)[] | undefined, price: [number, number]) =>
    scoreBudget(MONITOR_PRICE_BANDS, selected, price, 10, 7).points;

  it("costs more the further a price is over the budget", () => {
    expect([[300, 900], [330, 330], [450, 450], [628, 1203]].map((p) => points(["budget"], p as [number, number])))
      .toEqual([10, 5, 2, 0]);
  });

  it("handles cheaper, in-between, unknown and unasked prices", () => {
    expect(points(["premium"], [200, 200])).toBe(8);
    expect(points(["budget", "premium"], [400, 500])).toBe(5);
    expect(points(["budget"], [0, 0])).toBe(7);
    expect(points(undefined, [900, 900])).toBe(7);
  });
});

describe("mouse quiz answers", () => {
  it("scores 'Not Sure' alike for every mouse", async () => {
    const mice = await getMouseProducts();
    const answers: MouseQuizAnswers = { ...mouse, "hand-size": "any", "grip-style": ["any"], budget: ["any"] };
    for (const rule of [gripFitRule, sizeHandMatchRule, budgetMatchRule]) {
      const results = mice.map((product) => rule.evaluate(answers, product));
      expect(new Set(results.map(({ points }) => points)).size, rule.name).toBe(1);
      expect(results.some(({ concern }) => concern), rule.name).toBe(false);
    }
  });

  it("keeps links from before the budget and gaming answers working", () => {
    const old = new URLSearchParams(
      "hand-size=medium&grip-style=claw&wireless=either&weight-preference=light&primary-use=precision&gaming-genre=fps&mode=expert"
    );
    const answers = validateMouseAnswers(searchParamsToObject(cleanResultParams("mouse", old)));
    expect(answers).toMatchObject({ "primary-use": ["precision"], "gaming-genre": ["fps"] });
    expect(answers).not.toHaveProperty("budget");
  });

  it("accepts the new answers from a link", () => {
    const params = new URLSearchParams(
      "hand-size=any&grip-style=any&wireless=either&weight-preference=light&primary-use=gaming&budget=budget,mid-range"
    );
    expect(validateMouseAnswers(searchParamsToObject(params))).toMatchObject({
      "hand-size": "any", "grip-style": ["any"], "primary-use": ["gaming"], budget: ["budget", "mid-range"],
    });
  });

  it("recognizes every kind of gaming mouse", async () => {
    const [base] = await getMouseProducts();
    const fit = (fits: typeof base.core_attributes.mouse_game_fit) => useCaseFitRule.evaluate(
      { ...mouse, "primary-use": ["gaming"] },
      { ...base, core_attributes: { ...base.core_attributes, mouse_game_fit: fits } },
    );
    expect(fit(["mmo", "general"])).toEqual({ points: 15, reason: "Built for MMO gaming" });
    expect(fit(["general"]).points).toBe(10);
  });
});

describe("copy", () => {
  it("compares a missed monitor size with the size asked for", async () => {
    const [base] = await getMonitorProducts();
    const concern = (inches: number, sizeClass: string, preference: MonitorQuizAnswers["size-preference"]) =>
      sizeMatchRule.evaluate({ ...monitor, "size-preference": preference }, {
        ...base,
        core_attributes: { ...base.core_attributes, monitor_size_inches: inches, monitor_size_class: sizeClass as "large" },
      }).concern;
    expect(concern(27, "standard", "large")).toBe('27" is smaller than the 32" you asked for');
    expect(concern(32, "large", "standard")).toBe('32" is larger than the 27" you asked for');
    expect(concern(32, "large", "ultrawide")).toMatch(/not an ultrawide/);
  });

  it("does not list an unanswered question as a reason to buy", () => {
    const scored = { matchReasons: ["Gaming genre not specified", "Fits"], concerns: [] };
    expect(getTopReasons(scored as never)).toEqual(["Fits"]);
  });

  it("never leaks catalog slugs, and starts every sentence with a capital", async () => {
    const mouseAnswers: MouseQuizAnswers[] = [mmo, expert, { ...expert, "primary-use": ["creative"], "gaming-genre": ["moba", "general"], handedness: "ambidextrous", "shape-profile": ["ergo_hump"] }];
    const results: [string, { reason?: string; concern?: string }][] = [];
    for (const product of await getMouseProducts())
      for (const a of mouseAnswers) for (const r of mouseRules) results.push([r.name, r.evaluate(a, product)]);
    for (const product of await getMonitorProducts())
      for (const r of monitorRules) results.push([r.name, r.evaluate({ ...monitor, "size-preference": "ultrawide", "panel-type": ["oled", "va"], curved: "flat" }, product)]);
    for (const product of await getAudioProducts())
      for (const r of audioRules) results.push([r.name, r.evaluate({ ...headset, "form-factor": ["open-back", "iem"], "primary-use": ["immersive"], "sound-signature": ["bright"] }, product)]);
    for (const product of await getKeyboardProducts())
      for (const r of keyboardRules) results.push([r.name, r.evaluate({
        "primary-use": ["productivity"], "form-factor": ["tkl"], "switch-type": ["clicky"], "gaming-features": "essential",
        connectivity: "wireless-essential", "priority-feature": ["quiet"], budget: ["budget"],
        "switch-technology": ["mechanical"], "keycap-material": "pbt",
      }, product)]);
    const bad = new Set(results.flatMap(([name, { reason, concern }]) =>
      [reason, concern].filter((text) => text && (/_|^[a-z]/.test(text) || /standard preference/.test(text))).map((text) => `${name}: ${text}`)));
    expect([...bad]).toEqual([]);
  });
});
