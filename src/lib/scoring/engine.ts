/**
 * Scoring Engine
 *
 * Core engine that scores products against quiz answers and returns
 * ranked recommendations with explanations.
 */

import type { Availability, DataConfidence, Product, MouseProduct, AudioProduct, KeyboardProduct } from "@/types/products";
import type { MonitorProduct } from "@/types/monitor";
import { getMouseProducts, getAudioProducts, getKeyboardProducts, getMonitorProducts } from "@/data/products";
import { mouseRules } from "./mouse-rules";
import { audioRules } from "./audio-rules";
import { keyboardRules } from "./keyboard-rules";
import { monitorRules } from "./monitor-rules";
import { applyPreFilters } from "@/lib/filtering/apply-filters";
import { mousePreFilters } from "@/lib/filtering/mouse-filters";
import { audioPreFilters } from "@/lib/filtering/audio-filters";
import { keyboardPreFilters } from "@/lib/filtering/keyboard-filters";
import { monitorPreFilters } from "@/lib/filtering/monitor-filters";
import { applyThresholdAndSplit } from "./threshold";
import type {
  MouseQuizAnswers,
  AudioQuizAnswers,
  KeyboardQuizAnswers,
  MonitorQuizAnswers,
  ScoringRule,
  ScoredProduct,
  ScoreBreakdown,
  RecommendationResult,
  RecommendationOptions,
} from "./types";

// =============================================================================
// Core Scoring Function
// =============================================================================

const confidenceRank: Record<DataConfidence, number> = { high: 3, medium: 2, low: 1 };
const availabilityRank: Record<Availability, number> = {
  easy: 4, sometimes: 3, hard: 2, limited_release: 1,
};

function availability(product: Product & { core_attributes?: { availability_class: Availability } }) {
  return product.core_attributes ? (availabilityRank[product.core_attributes.availability_class] ?? 0) : 0;
}

/** Highest displayed score for a product with at least one concern. */
const MAX_SCORE_WITH_CONCERNS = 97;

type RankedProduct<T extends Product> = ScoredProduct<T> & { rawScore: number };

/**
 * Score all products against quiz answers using provided rules.
 * Returns scored products sorted by displayed score (highest first).
 *
 * @param answers - Quiz answers to match against
 * @param products - Products to score
 * @param rules - Scoring rules to apply
 * @returns Array of scored products, sorted by score descending
 */
export function scoreProducts<TAnswers, TProduct extends Product>(
  answers: TAnswers,
  products: TProduct[],
  rules: ScoringRule<TAnswers, TProduct>[]
): RankedProduct<TProduct>[] {
  const scoredProducts = products.map((product) =>
    scoreProduct(answers, product, rules)
  );

  // The displayed score decides first, so a list never shows a lower
  // percentage above a higher one.
  return scoredProducts.sort((a, b) =>
    b.score - a.score ||
    b.rawScore - a.rawScore ||
    confidenceRank[b.product.data_quality.data_confidence] - confidenceRank[a.product.data_quality.data_confidence] ||
    availability(b.product) - availability(a.product) ||
    (a.product.id < b.product.id ? -1 : a.product.id > b.product.id ? 1 : 0)
  );
}

/**
 * Score a single product against quiz answers.
 *
 * @param answers - Quiz answers to match against
 * @param product - Product to score
 * @param rules - Scoring rules to apply
 * @returns Scored product with breakdown and explanations
 */
function scoreProduct<TAnswers, TProduct extends Product>(
  answers: TAnswers,
  product: TProduct,
  rules: ScoringRule<TAnswers, TProduct>[]
): RankedProduct<TProduct> {
  const breakdown: ScoreBreakdown = {};
  const matchReasons: string[] = [];
  const concerns: string[] = [];

  // Calculate total possible weighted points for normalization
  const totalWeight = rules.reduce((sum, rule) => sum + rule.weight, 0);

  // Evaluate each rule
  let weightedSum = 0;

  for (const rule of rules) {
    const result = rule.evaluate(answers, product);

    // Calculate weighted contribution
    const normalizedWeight = rule.weight / totalWeight;
    const percentageScore = (result.points / rule.maxPoints) * 100;
    const weightedContribution = percentageScore * normalizedWeight;

    weightedSum += weightedContribution;

    // Record breakdown
    breakdown[rule.name] = {
      score: result.points,
      maxScore: rule.maxPoints,
      weight: rule.weight,
      details: result.reason || result.concern || "Evaluated",
    };

    // Collect reasons and concerns
    if (result.reason) {
      matchReasons.push(result.reason);
    }
    if (result.concern) {
      concerns.push(result.concern);
    }
  }

  // The displayed score is the weighted sum itself, so the breakdown on the
  // results page adds up to it. Products with concerns stop at 97: only a
  // product without tradeoffs may read as a (near) perfect match.
  const rounded = Math.round(weightedSum);
  const score = concerns.length > 0 ? Math.min(rounded, MAX_SCORE_WITH_CONCERNS) : rounded;

  return {
    product,
    rawScore: weightedSum,
    score,
    breakdown,
    matchReasons,
    concerns,
  };
}

// =============================================================================
// Mouse Recommendations
// =============================================================================

/**
 * Get mouse recommendations based on quiz answers.
 *
 * @param answers - Mouse quiz answers
 * @param options - Optional configuration
 * @returns Recommendation result with top picks and alternates
 */
export async function getMouseRecommendations(
  answers: MouseQuizAnswers,
  options: RecommendationOptions = {}
): Promise<RecommendationResult<MouseProduct>> {
  const {
    minScore = 50,
    topPickCount = 3,
  } = options;

  // Get all mouse products
  const allProducts = await getMouseProducts();

  // Pre-filter: eliminate obvious mismatches
  const { filtered: products, eliminatedProducts, total: totalEvaluated } = applyPreFilters(answers, allProducts, mousePreFilters);

  // Score remaining products
  const scoredProducts = scoreProducts(answers, products, mouseRules);
  const { topPicks, alternates } = applyThresholdAndSplit(scoredProducts, minScore, topPickCount);

  // Score eliminated products so they can be shown in "outside your filters" section
  const filteredOut = scoreProducts(answers, eliminatedProducts, mouseRules);

  return {
    topPicks,
    alternates,
    filteredOut,
    filters: {
      category: "mouse",
      wireless: answers.wireless === "wireless" ? true : undefined,
    },
    totalEvaluated,
  };
}

// =============================================================================
// Audio Recommendations
// =============================================================================

/**
 * Get audio recommendations based on quiz answers.
 *
 * @param answers - Audio quiz answers
 * @param options - Optional configuration
 * @returns Recommendation result with top picks and alternates
 */
export async function getAudioRecommendations(
  answers: AudioQuizAnswers,
  options: RecommendationOptions = {}
): Promise<RecommendationResult<AudioProduct>> {
  const {
    minScore = 50,
    topPickCount = 3,
  } = options;

  // Get all audio products
  const allProducts = await getAudioProducts();

  // Pre-filter: eliminate obvious mismatches
  const { filtered: products, eliminatedProducts, total: totalEvaluated } = applyPreFilters(answers, allProducts, audioPreFilters);

  // Score remaining products
  const scoredProducts = scoreProducts(answers, products, audioRules);
  const { topPicks, alternates } = applyThresholdAndSplit(scoredProducts, minScore, topPickCount);

  const filteredOut = scoreProducts(answers, eliminatedProducts, audioRules);

  return {
    topPicks,
    alternates,
    filteredOut,
    filters: {
      category: "audio",
    },
    totalEvaluated,
  };
}

// =============================================================================
// Keyboard Recommendations
// =============================================================================

/**
 * Get keyboard recommendations based on quiz answers.
 *
 * @param answers - Keyboard quiz answers
 * @param options - Optional configuration
 * @returns Recommendation result with top picks and alternates
 */
export async function getKeyboardRecommendations(
  answers: KeyboardQuizAnswers,
  options: RecommendationOptions = {}
): Promise<RecommendationResult<KeyboardProduct>> {
  const {
    minScore = 50,
    topPickCount = 3,
  } = options;

  // Get all keyboard products
  const allProducts = await getKeyboardProducts();

  // Pre-filter: eliminate obvious mismatches
  const { filtered: products, eliminatedProducts, total: totalEvaluated } = applyPreFilters(answers, allProducts, keyboardPreFilters);

  // Score remaining products
  const scoredProducts = scoreProducts(answers, products, keyboardRules);
  const { topPicks, alternates } = applyThresholdAndSplit(scoredProducts, minScore, topPickCount);

  const filteredOut = scoreProducts(answers, eliminatedProducts, keyboardRules);

  return {
    topPicks,
    alternates,
    filteredOut,
    filters: {
      category: "keyboard",
      wireless: answers.connectivity === "wireless-essential" ? true : undefined,
    },
    totalEvaluated,
  };
}

// =============================================================================
// Monitor Recommendations
// =============================================================================

/**
 * Get monitor recommendations based on quiz answers.
 *
 * @param answers - Monitor quiz answers
 * @param options - Optional configuration
 * @returns Recommendation result with top picks and alternates
 */
export async function getMonitorRecommendations(
  answers: MonitorQuizAnswers,
  options: RecommendationOptions = {}
): Promise<RecommendationResult<MonitorProduct>> {
  const {
    minScore = 50,
    topPickCount = 3,
  } = options;

  // Get all monitor products
  const allProducts = await getMonitorProducts();

  // Pre-filter: eliminate obvious mismatches
  const { filtered: products, eliminatedProducts, total: totalEvaluated } = applyPreFilters(answers, allProducts, monitorPreFilters);

  // Score remaining products
  const scoredProducts = scoreProducts(answers, products, monitorRules);
  const { topPicks, alternates } = applyThresholdAndSplit(scoredProducts, minScore, topPickCount);

  const filteredOut = scoreProducts(answers, eliminatedProducts, monitorRules);

  return {
    topPicks,
    alternates,
    filteredOut,
    filters: {
      category: "monitor",
    },
    totalEvaluated,
  };
}

// =============================================================================
// Utility Functions
// =============================================================================

/**
 * Format a score as a percentage string.
 *
 * @param score - Score value (0-100)
 * @returns Formatted percentage string
 */
export function formatScore(score: number): string {
  return `${Math.round(score)}%`;
}

/**
 * Get a match quality label based on score.
 *
 * @param score - Score value (0-100)
 * @returns Human-readable match quality label
 */
export function getMatchQuality(score: number): string {
  if (score === 100) return "Perfect Match";
  if (score >= 95) return "Excellent Match";
  if (score >= 85) return "Great Match";
  if (score >= 75) return "Good Match";
  if (score >= 65) return "Decent Match";
  if (score >= 50) return "Fair Match";
  return "Partial Match";
}

/**
 * Get top N match reasons from a scored product.
 *
 * @param scoredProduct - Scored product to get reasons from
 * @param count - Number of reasons to return (default: 3)
 * @returns Array of top match reasons
 */
export function getTopReasons(
  scoredProduct: ScoredProduct,
  count: number = 3
): string[] {
  // An unanswered question explains a neutral score, not why a product matched
  const reasons = scoredProduct.matchReasons.filter((reason) => !reason.endsWith("not specified"));

  // Filter out bonus reasons for primary display
  const primaryReasons = reasons.filter((reason) => !reason.startsWith("Bonus:"));

  // If we have enough primary reasons, use those
  if (primaryReasons.length >= count) {
    return primaryReasons.slice(0, count);
  }

  // Include bonus reasons if needed
  return reasons.slice(0, count);
}

/**
 * Get top N concerns from a scored product.
 *
 * @param scoredProduct - Scored product to get concerns from
 * @param count - Number of concerns to return (default: 2)
 * @returns Array of top concerns
 */
export function getTopConcerns(
  scoredProduct: ScoredProduct,
  count: number = 2
): string[] {
  return scoredProduct.concerns.slice(0, count);
}
