/**
 * Monitor Scoring Rules
 *
 * Scoring rules for matching monitor products against quiz answers.
 * Each rule evaluates a specific aspect of the match and returns points.
 */

import type { MonitorProduct, MonitorSizeClass, MonitorResolutionClass } from "@/types/monitor";
import type { MonitorQuizAnswers, ScoringRule, RuleResult } from "./types";
import { MONITOR_PRICE_BANDS, scoreBudget } from "./budget";
import { makeQualityRule } from "./quality-rule";

function averageMeasured(...scores: (number | undefined)[]): number | undefined {
  const measured = scores.filter((score): score is number => Number.isFinite(score));
  if (!measured.length) return undefined;
  return measured.reduce((sum, score) => sum + score, 0) / measured.length;
}

// =============================================================================
// Rule 1: Primary Use Fit (max: 25 points)
// =============================================================================

/**
 * Evaluates how well the monitor fits the user's primary use case.
 * Uses RTINGS scores for different use cases.
 */
export const primaryUseFitRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Primary Use Fit",
  weight: 0.18,
  maxPoints: 25,
  evaluate: (answers, product): RuleResult => {
    const uses = answers["primary-use"];
    const attrs = product.core_attributes;
    const ratings = product.rtings_scores;
    const gamingScore = attrs.monitor_pc_gaming_score ?? ratings?.pc_gaming ??
      attrs.monitor_console_gaming_score ?? ratings?.console_gaming;
    const editingScore = attrs.monitor_editing_score ?? ratings?.editing;
    const colorScore = attrs.monitor_color_accuracy_score ?? ratings?.color_accuracy;
    const officeScore = attrs.monitor_office_score ?? ratings?.office;
    const overallScore = attrs.monitor_overall_score ?? ratings?.overall;

    let totalScore = 0;
    let matchCount = 0;
    const reasons: string[] = [];
    const concerns: string[] = [];

    for (const use of uses) {
      let useScore = 0;

      switch (use) {
        case "gaming": {
          if (gamingScore == null) continue;
          if (gamingScore >= 8.5) {
            useScore = 25;
            reasons.push("Excellent gaming performance");
          } else if (gamingScore >= 7.5) {
            useScore = 20;
            reasons.push("Great gaming performance");
          } else if (gamingScore >= 6.5) {
            useScore = 15;
          } else {
            useScore = 8;
            concerns.push("Gaming performance may be limited");
          }
          break;
        }
        case "content-creation": {
          const avgScore = averageMeasured(editingScore, colorScore);
          if (avgScore == null) continue;
          if (avgScore >= 8.5) {
            useScore = 25;
            reasons.push("Excellent for content creation");
          } else if (avgScore >= 7.5) {
            useScore = 20;
            reasons.push("Great for content creation");
          } else if (avgScore >= 6.5) {
            useScore = 15;
          } else {
            useScore = 8;
            concerns.push("May be limited for professional editing");
          }
          break;
        }
        case "office": {
          if (officeScore == null) continue;
          if (officeScore >= 8) {
            useScore = 25;
            reasons.push("Excellent for office work");
          } else if (officeScore >= 7) {
            useScore = 20;
            reasons.push("Great for productivity");
          } else if (officeScore >= 6) {
            useScore = 15;
          } else {
            useScore = 10;
          }
          break;
        }
        case "mixed": {
          const avgScore = averageMeasured(overallScore, gamingScore, officeScore, editingScore);
          if (avgScore == null) continue;

          if (avgScore >= 8) {
            useScore = 25;
            reasons.push("Versatile across use cases");
          } else if (avgScore >= 7) {
            useScore = 20;
            reasons.push("Good all-around performance");
          } else if (avgScore >= 6) {
            useScore = 15;
          } else {
            useScore = 10;
          }
          break;
        }
      }

      totalScore += useScore;
      matchCount++;
    }

    // Unknown uses neither dilute measured uses nor produce warnings.
    if (!matchCount) return { points: 15 };
    const avgScore = Math.round(totalScore / matchCount);
    const finalScore = Math.min(avgScore, 25);

    return {
      points: finalScore,
      reason: reasons[0],
      concern: concerns[0],
    };
  },
};

// =============================================================================
// Rule 2: Size Match (max: 15 points)
// =============================================================================

const isUltrawide = (size: MonitorSizeClass) => size === "ultrawide" || size === "super_ultrawide";

/** Size of each quiz answer, for comparison with a monitor that misses it. */
const preferredInches: Record<string, { size: number; label: string }> = {
  compact: { size: 24, label: '24-25"' },
  standard: { size: 27, label: '27"' },
  large: { size: 32, label: '32"' },
};

/** How a monitor of another size class differs from the size asked for. */
function describeSizeDifference(sizeClass: MonitorSizeClass, inches: number, preference: string): string {
  const preferred = preferredInches[preference];
  if (!preferred) return `${inches}" standard-width screen, not an ultrawide`;
  if (isUltrawide(sizeClass)) return `${inches}" ultrawide, larger than the ${preferred.label} you asked for`;
  return `${inches}" is ${inches < preferred.size ? "smaller" : "larger"} than the ${preferred.label} you asked for`;
}

/**
 * Evaluates how well the monitor size matches the user's preference.
 */
export const sizeMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Size Match",
  weight: 0.13,
  maxPoints: 15,
  evaluate: (answers, product): RuleResult => {
    const preference = answers["size-preference"];
    const monitorSizeClass = product.core_attributes.monitor_size_class;
    const sizeInches = product.core_attributes.monitor_size_inches;

    if (preference === "any") {
      return { points: 12, reason: "Size fits your flexible preference" };
    }

    const sizeMap: Record<string, MonitorSizeClass[]> = {
      compact: ["compact"],
      standard: ["standard"],
      large: ["large"],
      ultrawide: ["ultrawide", "super_ultrawide"],
    };

    const idealSizes = sizeMap[preference] || [];
    const isIdeal = idealSizes.includes(monitorSizeClass);

    // Adjacent size classes
    const adjacentMap: Record<string, MonitorSizeClass[]> = {
      compact: ["standard"],
      standard: ["compact", "large"],
      large: ["standard", "ultrawide"],
      ultrawide: ["large", "super_ultrawide"],
    };

    const adjacentSizes = adjacentMap[preference] || [];
    const isAdjacent = adjacentSizes.includes(monitorSizeClass);

    if (isIdeal) {
      return { points: 15, reason: `${sizeInches}"${isUltrawide(monitorSizeClass) ? " ultrawide" : ""} is the size you asked for` };
    }

    const difference = describeSizeDifference(monitorSizeClass, sizeInches, preference);

    if (isAdjacent) {
      return { points: 10, concern: difference };
    }

    return { points: 5, concern: difference };
  },
};

// =============================================================================
// Rule 3: Resolution Match (max: 15 points)
// =============================================================================

/** "4k" reads as "4K", while "1440p" stays as it is. */
const formatResolution = (resolution: string) => resolution.replace(/k$/, "K");

/**
 * Evaluates how well the resolution matches the user's preference.
 * Also considers size/resolution pairing (e.g., 4K on 32"+).
 */
export const resolutionMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Resolution Match",
  weight: 0.13,
  maxPoints: 15,
  evaluate: (answers, product): RuleResult => {
    const preference = answers.resolution;
    const resClass = product.core_attributes.monitor_resolution_class;
    const sizeInches = product.core_attributes.monitor_size_inches;

    if (preference === "any") {
      return { points: 12, reason: "Resolution meets your flexible preference" };
    }

    const resolutionMatch = preference === resClass;

    // Check if size/resolution pairing is ideal
    const idealPairings: Record<MonitorResolutionClass, number[]> = {
      "1080p": [24, 25, 27],
      "1440p": [27, 28, 32],
      "4k": [27, 28, 32, 34, 38, 42, 48],
      "5k": [27, 32],
      "8k": [32, 65],
    };

    const isIdealPairing = idealPairings[resClass]?.some(
      (size) => Math.abs(sizeInches - size) <= 2
    );

    if (resolutionMatch) {
      if (isIdealPairing) {
        return {
          points: 15,
          reason: `${formatResolution(resClass)} resolution at ${sizeInches}" is an excellent combination`,
        };
      }
      return {
        points: 13,
        reason: `${formatResolution(resClass)} resolution as requested`,
      };
    }

    // Adjacent resolutions
    const order: MonitorResolutionClass[] = ["1080p", "1440p", "4k", "5k", "8k"];
    const difference = order.indexOf(resClass) - order.indexOf(preference);
    if (Math.abs(difference) === 1) {
      const isHigher = difference > 0;
      return {
        points: 9,
        reason: isHigher ? `Higher ${formatResolution(resClass)} resolution available` : undefined,
        concern: !isHigher ? `Lower ${formatResolution(resClass)} resolution than preferred` : undefined,
      };
    }

    return {
      points: 5,
      concern: `${formatResolution(resClass)} resolution instead of the ${formatResolution(preference)} you asked for`,
    };
  },
};

// =============================================================================
// Rule 4: Refresh Rate Match (max: 12 points)
// =============================================================================

/**
 * Evaluates refresh rate for gaming use cases.
 */
export const refreshRateMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Refresh Rate Match",
  weight: 0.1,
  maxPoints: 12,
  evaluate: (answers, product): RuleResult => {
    const preference = answers["refresh-rate"];
    const uses = answers["primary-use"];
    const maxHz = product.core_attributes.monitor_max_refresh_hz;

    // Skip if not gaming and no preference
    const isGaming = uses.includes("gaming") || uses.includes("mixed");
    if (!isGaming && (!preference || preference === "any")) {
      return { points: 10, reason: "Refresh rate adequate for your use case" };
    }

    if (preference === "any" || !preference) {
      // For gamers with no preference, reward higher refresh
      if (maxHz >= 144) {
        return { points: 12, reason: `Smooth ${maxHz}Hz for responsive gaming` };
      }
      return { points: 8 };
    }

    const refreshMap: Record<string, { min: number; ideal: number; label: string }> = {
      basic: { min: 60, ideal: 75, label: "60-75Hz" },
      standard: { min: 120, ideal: 165, label: "120-165Hz" },
      high: { min: 240, ideal: 360, label: "240Hz+" },
    };

    const target = refreshMap[preference];
    if (!target) {
      return { points: 10 };
    }

    if (maxHz >= target.ideal) {
      return {
        points: 12,
        reason: `${maxHz}Hz covers the ${target.label} you asked for`,
      };
    }

    if (maxHz >= target.min) {
      return {
        points: 10,
        reason: `${maxHz}Hz meets the ${target.label} you asked for`,
      };
    }

    return {
      points: 5,
      concern: `${maxHz}Hz is below the ${target.label} you asked for`,
    };
  },
};

// =============================================================================
// Rule 5: Panel Type Match (max: 8 points)
// =============================================================================

/**
 * Evaluates panel type preference.
 */
export const panelTypeMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Panel Type Match",
  weight: 0.1,
  maxPoints: 8,
  evaluate: (answers, product): RuleResult => {
    const preferences = answers["panel-type"];
    const panelType = product.core_attributes.monitor_panel_type;

    if (!preferences || preferences.includes("any")) {
      return { points: 6, reason: "Panel type fits your needs" };
    }

    const panelLower = panelType.toLowerCase();

    for (const pref of preferences) {
      switch (pref) {
        case "ips":
          if (panelLower === "ips") {
            return { points: 8, reason: "IPS panel with great colors and viewing angles" };
          }
          break;
        case "va":
          if (panelLower === "va") {
            return { points: 8, reason: "VA panel with deep blacks and high contrast" };
          }
          break;
        case "oled":
          if (panelLower === "oled" || panelLower === "qd-oled") {
            return { points: 8, reason: "OLED panel with perfect blacks and instant response" };
          }
          break;
      }
    }

    // Partial match for similar technologies
    if (preferences.includes("oled") && (panelLower === "mini-led")) {
      return {
        points: 5,
        reason: "Mini-LED offers HDR quality approaching OLED",
        concern: "Not a true OLED panel",
      };
    }

    const wanted = preferences.map((pref) => pref.toUpperCase()).join(" or ");
    return {
      points: 1,
      concern: `${panelType} panel instead of the ${wanted} you asked for`,
    };
  },
};

// =============================================================================
// Rule 6: Budget Match (max: 8 points)
// =============================================================================

export const budgetMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Budget Match",
  weight: 0.15, // Clearly over budget should cost a whole score tier
  maxPoints: 8,
  evaluate: (answers, product): RuleResult =>
    scoreBudget(MONITOR_PRICE_BANDS, answers.budget, product.price_range_usd, 8, 6),
};

// =============================================================================
// Rule 7: Color Accuracy (max: 6 points)
// =============================================================================

/**
 * Evaluates color accuracy for content creation use cases.
 */
export const colorAccuracyRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Color Accuracy",
  weight: 0.04,
  maxPoints: 6,
  evaluate: (answers, product): RuleResult => {
    const colorPref = answers["color-accuracy"];
    const uses = answers["primary-use"];
    const attrs = product.core_attributes;

    // Only relevant for content creation
    const needsColor = uses.includes("content-creation") || uses.includes("mixed");
    if (!needsColor && (!colorPref || colorPref === "basic")) {
      return { points: 5 };
    }

    const srgbCoverage = attrs.monitor_srgb_coverage;
    const adobeRgb = attrs.monitor_adobe_rgb_coverage;
    const colorScore = attrs.monitor_color_accuracy_score ?? product.rtings_scores?.color_accuracy;
    const accuracy = attrs.monitor_color_accuracy;

    if (colorPref === "professional") {
      if (accuracy === "professional" ||
          (adobeRgb != null && adobeRgb >= 90 && colorScore != null && colorScore >= 8.5)) {
        return { points: 6, reason: "Professional-grade color accuracy" };
      }
      if (accuracy === "great" ||
          (srgbCoverage != null && srgbCoverage >= 100 && colorScore != null && colorScore >= 8)) {
        return { points: 4, reason: "Great color accuracy", concern: "May not meet professional standards" };
      }
      if (!accuracy && colorScore == null) return { points: 4 };
      return { points: 2, concern: "Color accuracy may be insufficient for professional work" };
    }

    if (colorPref === "standard") {
      if ((srgbCoverage != null && srgbCoverage >= 99) || (colorScore != null && colorScore >= 8)) {
        return { points: 6, reason: "Accurate sRGB colors" };
      }
      if (srgbCoverage == null || srgbCoverage <= 0 || srgbCoverage >= 95) {
        return { points: 4 };
      }
      return { points: 3, concern: "Color accuracy is limited" };
    }

    // Default scoring for content creation without preference
    if (needsColor && colorScore != null) {
      if (colorScore >= 8) return { points: 6, reason: "Excellent color accuracy" };
      if (colorScore >= 7) return { points: 4 };
    }

    return { points: 4 };
  },
};

// =============================================================================
// Rule 8: HDR Performance (max: 4 points)
// =============================================================================

/**
 * Evaluates HDR capability for users who want HDR.
 */
export const hdrPerformanceRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "HDR Performance",
  weight: 0.03,
  maxPoints: 4,
  evaluate: (answers, product): RuleResult => {
    const hdrPref = answers["hdr-needs"];
    const attrs = product.core_attributes;

    if (hdrPref === "not-needed" || !hdrPref) {
      return { points: 3 };
    }

    const hdrLevel = attrs.monitor_hdr_level;
    const hdrScore = attrs.monitor_hdr_picture_score ?? product.rtings_scores?.hdr_picture ??
      product.rtings_scores?.hdr;
    if (hdrScore == null && !hdrLevel && attrs.monitor_hdr10 !== false) return { points: 3 };
    const excellent = hdrLevel === "excellent" || (hdrScore != null && hdrScore >= 8.5);
    const good = excellent || hdrLevel === "great" || (hdrScore != null && hdrScore >= 7);

    if (hdrPref === "important") {
      if (excellent) {
        return { points: 4, reason: "Excellent HDR with true high brightness" };
      }
      if (good) {
        return { points: 3, reason: "Good HDR performance" };
      }
      return { points: 1, concern: "HDR performance may be underwhelming" };
    }

    // nice-to-have
    if (good) {
      return { points: 4, reason: "HDR support adds to the experience" };
    }
    if (attrs.monitor_hdr10) {
      return { points: 3, reason: "Basic HDR support available" };
    }

    return { points: 2, concern: "No HDR support" };
  },
};

// =============================================================================
// Rule 9: Features Match (max: 4 points)
// =============================================================================

/**
 * Evaluates connectivity and feature preferences.
 */
export const featuresMatchRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Features Match",
  weight: 0.03,
  maxPoints: 4,
  evaluate: (answers, product): RuleResult => {
    const features = answers.features;
    const attrs = product.core_attributes;

    if (!features || features.includes("any")) {
      return { points: 3 };
    }

    let matchedFeatures = 0;
    const reasons: string[] = [];

    for (const feature of features) {
      switch (feature) {
        case "usb-c":
          if (attrs.monitor_usb_c_dp) {
            matchedFeatures++;
            if (attrs.monitor_usb_c_pd_watts && attrs.monitor_usb_c_pd_watts >= 60) {
              reasons.push(`USB-C with ${attrs.monitor_usb_c_pd_watts}W power delivery`);
            } else {
              reasons.push("USB-C connectivity");
            }
          }
          break;
        case "ergonomics": {
          const ergoFeatures = attrs.monitor_ergonomic_features.length;
          if (ergoFeatures >= 4) {
            matchedFeatures++;
            reasons.push("Full ergonomic adjustability");
          } else if (ergoFeatures >= 2) {
            matchedFeatures += 0.5;
          }
          break;
        }
        case "speakers":
          if (attrs.monitor_speakers) {
            matchedFeatures++;
            reasons.push("Built-in speakers");
          }
          break;
      }
    }

    const totalRequested = features.filter((f) => f !== "any").length;
    const matchRatio = totalRequested > 0 ? matchedFeatures / totalRequested : 1;

    if (matchRatio >= 1) {
      return { points: 4, reason: reasons.join(", ") };
    }
    if (matchRatio >= 0.5) {
      return { points: 3, reason: reasons[0] };
    }
    return { points: 2, concern: "Missing some requested features" };
  },
};

// =============================================================================
// Rule 10: Bonus Points (max: 3 points)
// =============================================================================

/**
 * Awards bonus points for value picks, VRR for gamers, etc.
 */
export const bonusPointsRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Bonus Points",
  weight: 0.02,
  maxPoints: 3,
  evaluate: (answers, product): RuleResult => {
    const uses = answers["primary-use"];
    const attrs = product.core_attributes;

    let bonusPoints = 0;
    const reasons: string[] = [];

    // Value pick bonus
    if (attrs.monitor_value_pick) {
      bonusPoints += 1;
      reasons.push("Excellent value");
    }

    // VRR bonus for gamers
    const isGaming = uses.includes("gaming") || uses.includes("mixed");
    if (isGaming && attrs.monitor_vrr) {
      if (attrs.monitor_gsync === "certified") {
        bonusPoints += 1;
        reasons.push("G-SYNC certified");
      } else if (attrs.monitor_freesync && attrs.monitor_gsync === "compatible") {
        bonusPoints += 0.5;
        reasons.push("VRR support");
      }
    }

    // High overall score bonus
    const overallScore = attrs.monitor_overall_score ?? product.rtings_scores?.overall;
    if (overallScore != null && overallScore >= 8) {
      bonusPoints += 0.5;
    }

    // Low input lag bonus for gaming
    if (isGaming && attrs.monitor_input_lag_ms && attrs.monitor_input_lag_ms <= 5) {
      bonusPoints += 0.5;
      reasons.push("Very low input lag");
    }

    return {
      points: Math.min(Math.round(bonusPoints), 3),
      reason: reasons.length > 0 ? reasons.join(", ") : undefined,
    };
  },
};

// =============================================================================
// Curved Preference Rule (max: 3 points)
// =============================================================================

/**
 * Evaluates curved vs flat preference.
 */
export const curvedPreferenceRule: ScoringRule<MonitorQuizAnswers, MonitorProduct> = {
  name: "Curved Preference",
  weight: 0.05,
  maxPoints: 3,
  evaluate: (answers, product): RuleResult => {
    const preference = answers.curved;
    const isCurved = product.core_attributes.monitor_curved;

    if (!preference || preference === "either") {
      return { points: 2 };
    }

    if (preference === "curved" && isCurved) {
      return { points: 3, reason: "Curved screen for immersive experience" };
    }

    if (preference === "flat" && !isCurved) {
      return { points: 3, reason: "Flat screen as preferred" };
    }

    return {
      points: 0,
      concern: preference === "curved"
        ? "Flat screen, but you asked for curved"
        : "Curved screen, but you asked for flat",
    };
  },
};

// =============================================================================
// Export All Rules
// =============================================================================

/** Weights sum to 1. */
export const monitorRules: ScoringRule<MonitorQuizAnswers, MonitorProduct>[] = [
  primaryUseFitRule,
  sizeMatchRule,
  resolutionMatchRule,
  refreshRateMatchRule,
  panelTypeMatchRule,
  budgetMatchRule,
  colorAccuracyRule,
  hdrPerformanceRule,
  featuresMatchRule,
  bonusPointsRule,
  curvedPreferenceRule,
  makeQualityRule<MonitorQuizAnswers, MonitorProduct>(0.04),
];
