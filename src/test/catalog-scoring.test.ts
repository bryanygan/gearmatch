import { describe, expect, it } from "vitest";
import { getAudioProducts, getKeyboardProducts, getMonitorProducts, getMouseProducts } from "@/data/products";
import { applyPreFilters } from "@/lib/filtering/apply-filters";
import { mousePreFilters } from "@/lib/filtering/mouse-filters";
import { QuizEngine } from "@/lib/quiz/engine";
import { mouseQuestions } from "@/lib/quiz/questions";
import { audioRules } from "@/lib/scoring/audio-rules";
import {
  getAudioRecommendations, getKeyboardRecommendations, getMonitorRecommendations,
  getMouseRecommendations, scoreProducts,
} from "@/lib/scoring/engine";
import { keyboardRules } from "@/lib/scoring/keyboard-rules";
import {
  budgetMatchRule, hdrPerformanceRule, monitorRules, primaryUseFitRule, resolutionMatchRule,
} from "@/lib/scoring/monitor-rules";
import { handednessRule, mouseRules, weightPreferenceRule } from "@/lib/scoring/mouse-rules";
import type {
  AudioQuizAnswers, KeyboardQuizAnswers, MonitorQuizAnswers, MouseQuizAnswers,
  RecommendationResult, ScoringRule,
} from "@/lib/scoring/types";
import type { Availability, DataConfidence, MouseProduct, Product } from "@/types/products";

const mouse: MouseQuizAnswers = {
  "hand-size": "medium", "grip-style": ["claw"], "weight-preference": ["heavy"],
  wireless: "wired", "primary-use": ["precision"],
};
const monitor: MonitorQuizAnswers = {
  "primary-use": ["gaming"], "size-preference": "standard", resolution: "4k",
};
const audio: AudioQuizAnswers = {
  "primary-use": ["competitive"], "form-factor": ["over-ear"], "mic-needs": "essential",
  "session-length": ["long"], budget: ["mid-range"],
};
const keyboard: KeyboardQuizAnswers = {
  "primary-use": ["productivity"], "form-factor": ["tkl"], "switch-type": ["linear"],
  "gaming-features": "nice-to-have", connectivity: "wired-preferred",
  "priority-feature": ["typing-feel"], budget: ["mid-range"],
};

function checkCatalog<A, P extends Product>(
  name: string, load: () => Promise<P[]>, answers: A, rules: ScoringRule<A, P>[],
  recommend: (answers: A, options: { minScore: number }) => Promise<RecommendationResult<P>>,
) {
  describe(name, () => {
    it("keeps the full ranking when the catalog is shuffled", async () => {
      const products = await load();
      const rank = (items: P[]) => scoreProducts(answers, items, rules).map(({ product }) => product.id);
      const original = rank(products);
      const shuffled = [...products];
      // Seeded Fisher-Yates for reproducible failures.
      let seed = 42;
      for (let i = shuffled.length - 1; i > 0; i--) {
        seed = (seed * 16807) % 2147483647;
        const j = seed % (i + 1);
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      expect(rank(shuffled)).toEqual(original);
      expect(rank([...products].reverse())).toEqual(original);
    });

    it("partitions only active products across picks, alternates and outside filters", async () => {
      const active = (await load()).filter((p) =>
        !p.recommendation_tags.includes("discontinued") &&
        !("mouse_discontinued" in p && p.mouse_discontinued === true)
      );
      const { topPicks, alternates, filteredOut = [], totalEvaluated } = await recommend(answers, { minScore: 0 });
      expect(totalEvaluated).toBe(active.length);
      expect(filteredOut.length).toBeGreaterThan(0);
      const returned = [...topPicks, ...alternates, ...filteredOut];
      expect(returned.map(({ product }) => product.id).sort()).toEqual(active.map((p) => p.id).sort());
    });
  });
}

checkCatalog("mice", getMouseProducts, mouse, mouseRules, getMouseRecommendations);
checkCatalog("monitors", getMonitorProducts, monitor, monitorRules, getMonitorRecommendations);
checkCatalog("audio", getAudioProducts, audio, audioRules, getAudioRecommendations);
checkCatalog("keyboards", getKeyboardProducts, keyboard, keyboardRules, getKeyboardRecommendations);

describe("monitor measurements and pricing", () => {
  it("uses available RTINGS measurements without averaging in missing scores", async () => {
    const lg = (await getMonitorProducts()).find((p) => p.id === "lg_27gp950_b")!;
    expect(lg.core_attributes.monitor_pc_gaming_score).toBeUndefined();
    expect(primaryUseFitRule.evaluate(monitor, lg).points).toBe(25);
    expect(primaryUseFitRule.evaluate({ ...monitor, "primary-use": ["content-creation"] }, lg).points).toBe(20);
    expect(primaryUseFitRule.evaluate({ ...monitor, "primary-use": ["mixed"] }, lg).points).toBe(25);
    const measuredZero = { ...lg, core_attributes: { ...lg.core_attributes, monitor_pc_gaming_score: 0 } };
    expect(primaryUseFitRule.evaluate(monitor, measuredZero).points).toBe(8);
  });

  it("stays neutral when unmeasured and honors an HDR picture score when supplied", async () => {
    const lg = (await getMonitorProducts()).find((p) => p.id === "lg_25g590b_b")!;
    for (const use of ["gaming", "office", "mixed", "content-creation"] as const) {
      expect(primaryUseFitRule.evaluate({ ...monitor, "primary-use": [use] }, lg)).toEqual({ points: 15 });
    }
    const withHdr = { ...lg, rtings_scores: { hdr_picture: 9 } };
    expect(hdrPerformanceRule.evaluate({ ...monitor, "hdr-needs": "important" }, withHdr).points).toBe(4);
    const onlyOffice = { ...lg, rtings_scores: { office: 8.1 } };
    expect(primaryUseFitRule.evaluate({ ...monitor, "primary-use": ["office", "gaming"] }, onlyOffice).points).toBe(25);
    expect(primaryUseFitRule.evaluate({ ...monitor, "primary-use": ["mixed"] }, onlyOffice).points).toBe(25);
  });

  it("describes 5K as higher than 4K and checks the listed price despite a budget tier", async () => {
    const lg = (await getMonitorProducts()).find((p) => p.id === "lg_34wk95u_w")!;
    expect(resolutionMatchRule.evaluate(monitor, lg).reason).toMatch(/higher 5k/i);
    expect(budgetMatchRule.evaluate({ ...monitor, budget: ["budget"] }, lg).concern).toBeDefined();
    expect(budgetMatchRule.evaluate({ ...monitor, budget: ["mid-range", "premium"] }, lg).points).toBe(8);
    expect(budgetMatchRule.evaluate({ ...monitor, budget: ["enthusiast"] }, lg).points).toBe(8);
  });

  it("recognizes a sub-$300 premium-tier monitor and treats unknown prices neutrally", async () => {
    const sony = (await getMonitorProducts()).find((p) => p.id === "sony_inzone_m9")!;
    const budget: MonitorQuizAnswers = { ...monitor, budget: ["budget"] };
    expect(budgetMatchRule.evaluate(budget, sony)).toEqual({ points: 8, reason: "Price fits your budget" });
    expect(budgetMatchRule.evaluate(budget, { ...sony, price_range_usd: [0, 0] })).toEqual({ points: 6 });
  });

  it.each([
    [300, "budget"], [301, "mid-range"], [600, "mid-range"],
    [601, "premium"], [1000, "premium"], [1001, "enthusiast"],
  ] as const)("places $%i in the %s band", async (price, expected) => {
    const [base] = await getMonitorProducts();
    const bands = ["budget", "mid-range", "premium", "enthusiast"] as const;
    const matches = bands.filter((band) => budgetMatchRule.evaluate(
      { ...monitor, budget: [band] }, { ...base, price_range_usd: [price, price] },
    ).points === 8);
    expect(matches).toEqual([expected]);
  });
});

it("orders perfect display scores by unrounded points, confidence, availability and ID", async () => {
  const [base] = await getMouseProducts();
  const item = (id: string, confidence: DataConfidence, availability: Availability): MouseProduct => ({
    ...base, id,
    data_quality: { ...base.data_quality, data_confidence: confidence },
    core_attributes: { ...base.core_attributes, availability_class: availability },
  });
  const ranked = scoreProducts(mouse, [
    item("a", "low", "easy"), item("b", "medium", "easy"), item("c", "high", "limited_release"),
    item("d", "high", "hard"), item("e", "high", "sometimes"), item("g", "high", "easy"),
    item("f", "high", "easy"), item("h", "low", "limited_release"),
  ], [{
    name: "test", weight: 1, maxPoints: 100,
    evaluate: (_, product) => ({ points: product.id === "h" ? 90.02 : 90.01 }),
  }]);
  expect(ranked.every(({ score }) => score === 100)).toBe(true);
  expect(ranked.map(({ product }) => product.id)).toEqual(["h", "f", "g", "e", "d", "c", "b", "a"]);
});

describe("mouse preferences", () => {
  it("removes nested discontinued flags before invoking any preference filter", async () => {
    const [base] = await getMouseProducts();
    const retired = { ...base, recommendation_tags: [], core_attributes: {
      ...base.core_attributes, mouse_discontinued: true,
    } };
    const result = applyPreFilters(mouse, [retired], [() => { throw new Error("Unexpected preference check"); }]);
    expect(result.total).toBe(0);
    expect(result.eliminatedProducts).toEqual([]);
  });

  it("leaves Quick Match handedness unset and keeps left-handed mice eligible", async () => {
    const answers = new QuizEngine(mouseQuestions, "quick", { ...mouse, wireless: "either" }).getFinalAnswers();
    expect(answers).not.toHaveProperty("handedness");
    const { filtered } = applyPreFilters(answers, await getMouseProducts(), mousePreFilters);
    const left = filtered.find((p) => p.core_attributes.mouse_handedness.includes("left"))!;
    expect(handednessRule.evaluate(answers, left)).toEqual({ points: 8 });
  });

  it("keeps dual-mode USB mice in wired results", async () => {
    const { filtered } = applyPreFilters(mouse, await getMouseProducts(), mousePreFilters);
    expect(filtered.some(({ core_attributes: a }) => a.wireless && a.connection_type.includes("wired_usb"))).toBe(true);
    expect(filtered.every(({ core_attributes: a }) => !a.wireless || a.connection_type.includes("wired_usb") ||
      a.connection_type.includes("wired_usb_c"))).toBe(true);
  });

  it("requires over 100g for a perfect Heavy match, even for catalog heavyweights", async () => {
    const mice = await getMouseProducts();
    const lighter = mice.filter((p) => p.core_attributes.mouse_weight_g <= 100);
    expect(lighter.some((p) => p.core_attributes.mouse_weight_class === "heavy")).toBe(true);
    expect(scoreProducts(mouse, lighter, mouseRules).every((p) => p.score < 100)).toBe(true);
    const heavy = mice.find((p) => p.core_attributes.mouse_weight_g > 100)!;
    expect(weightPreferenceRule.evaluate(mouse, heavy).points).toBe(20);
  });
});
