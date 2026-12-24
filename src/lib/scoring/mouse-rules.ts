/**
 * Mouse Scoring Rules
 *
 * Scoring rules for matching mouse products against quiz answers.
 * Each rule evaluates a specific aspect of the match and returns points.
 */

import type { MouseProduct, MouseGripFit, MouseSizeClass } from "@/types/products";
import { supportsWired } from "@/lib/filtering/mouse-filters";
import type { MouseQuizAnswers, ScoringRule, RuleResult } from "./types";
import { MOUSE_PRICE_BANDS, scoreBudget } from "./budget";
import { makeQualityRule } from "./quality-rule";

// =============================================================================
// Rule 1: Grip Fit (max: 25 points)
// =============================================================================

/**
 * Evaluates how well the mouse shape supports the user's grip style.
 */
/**
 * Helper to evaluate a single grip style.
 */
function evaluateSingleGrip(
  userGrip: string,
  supportedGrips: MouseGripFit[],
  isSafeShape: boolean
): { points: number; reason?: string; concern?: string } {
  // Handle relaxed-claw: matches both claw and palm grips
  if (userGrip === "relaxed-claw") {
    const matchesClaw = supportedGrips.includes("claw");
    const matchesPalm = supportedGrips.includes("palm");

    if (matchesClaw && matchesPalm) {
      return {
        points: 25,
        reason: "Excellent for relaxed claw grip with support for both claw and palm positions",
      };
    }
    if (matchesClaw || matchesPalm) {
      return {
        points: 18,
        reason: matchesClaw
          ? "Good claw grip support for your relaxed claw style"
          : "Good palm support for your relaxed claw style",
        concern: matchesClaw
          ? "May lack palm support for full relaxed claw comfort"
          : "May lack claw support for full relaxed claw comfort",
      };
    }
    return {
      points: 5,
      concern: "Shape may not be ideal for relaxed claw grip",
    };
  }

  // Direct grip match
  const gripKey = userGrip as MouseGripFit;
  if (supportedGrips.includes(gripKey)) {
    if (isSafeShape) {
      return {
        points: 25,
        reason: `Great ${userGrip} grip support with a safe, versatile shape`,
      };
    }
    return {
      points: 22,
      reason: `Supports ${userGrip} grip well`,
    };
  }

  // Partial credit for adjacent grips
  const adjacentGrips: Record<MouseGripFit, MouseGripFit[]> = {
    palm: ["claw"],
    claw: ["palm", "fingertip"],
    fingertip: ["claw"],
  };

  const adjacent = adjacentGrips[gripKey] || [];
  const hasAdjacentSupport = adjacent.some((g) => supportedGrips.includes(g));

  if (hasAdjacentSupport) {
    return {
      points: 10,
      concern: `Designed for ${supportedGrips.join("/")} grip, may require adjustment for ${userGrip}`,
    };
  }

  return {
    points: 3,
    concern: `Shape is optimized for ${supportedGrips.join("/")} grip, not ideal for ${userGrip}`,
  };
}

export const gripFitRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Grip Fit",
  weight: 0.16,
  maxPoints: 25,
  evaluate: (answers, product): RuleResult => {
    const userGrips = answers["grip-style"];
    // "Not sure" scores every shape alike
    if (userGrips.includes("any")) return { points: 20 };

    const supportedGrips = product.core_attributes.mouse_grip_fit;
    const isSafeShape = product.core_attributes.mouse_feel_tags.includes("safe_shape");

    // Evaluate each selected grip and take the best score
    const results = userGrips.map((grip) => evaluateSingleGrip(grip, supportedGrips, isSafeShape));
    const bestResult = results.reduce((best, current) =>
      current.points > best.points ? current : best
    );

    // Bonus for products that support multiple selected grips well
    const goodMatches = results.filter((r) => r.points >= 18).length;
    if (goodMatches > 1 && bestResult.points < 25) {
      return {
        points: Math.min(bestResult.points + 3, 25),
        reason: bestResult.reason
          ? `${bestResult.reason} (versatile for multiple grips)`
          : "Versatile for multiple grip styles",
      };
    }

    return bestResult;
  },
};

// =============================================================================
// Rule 2: Size/Hand Match (max: 20 points)
// =============================================================================

/**
 * Evaluates how well the mouse size matches the user's hand size.
 */
export const sizeHandMatchRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Size & Hand Match",
  weight: 0.13,
  maxPoints: 20,
  evaluate: (answers, product): RuleResult => {
    const handSize = answers["hand-size"];
    // "Not sure" scores every size alike
    if (handSize === "any") return { points: 16 };

    const mouseSize = product.core_attributes.mouse_size_class;
    const feelTags = product.core_attributes.mouse_feel_tags;

    // Define ideal and acceptable sizes for each hand size
    const sizePreferences: Record<
      string,
      { ideal: MouseSizeClass[]; acceptable: MouseSizeClass[] }
    > = {
      small: {
        ideal: ["small"],
        acceptable: ["medium"],
      },
      medium: {
        ideal: ["medium"],
        acceptable: ["small", "large"],
      },
      large: {
        ideal: ["large"],
        acceptable: ["medium"],
      },
    };

    const prefs = sizePreferences[handSize];
    const isIdeal = prefs.ideal.includes(mouseSize);
    const isAcceptable = prefs.acceptable.includes(mouseSize);

    // Check for hand-size-friendly tags
    const smallFriendly = feelTags.includes("small_hands_friendly");
    const largeFriendly = feelTags.includes("large_hands_friendly");
    const hasMatchingTag =
      (handSize === "small" && smallFriendly) ||
      (handSize === "large" && largeFriendly);

    if (isIdeal) {
      if (hasMatchingTag) {
        return {
          points: 20,
          reason: `Perfect size for ${handSize} hands with confirmed fit`,
        };
      }
      return {
        points: 18,
        reason: `${mouseSize.charAt(0).toUpperCase() + mouseSize.slice(1)} size works great for ${handSize} hands`,
      };
    }

    if (isAcceptable) {
      const runsLarge = mouseSize === "large" || handSize === "small";
      // Bonus if it has the matching hand-friendly tag
      if (hasMatchingTag) {
        return {
          points: 16,
          reason: `${mouseSize.charAt(0).toUpperCase() + mouseSize.slice(1)} mouse that's confirmed ${handSize}-hands friendly`,
        };
      }
      return {
        points: 12,
        reason: `${mouseSize.charAt(0).toUpperCase() + mouseSize.slice(1)} size is workable for ${handSize} hands`,
        concern: `Might feel slightly ${runsLarge ? "large" : "small"} for your hands`,
      };
    }

    // Check if hand-friendly tag saves it
    if (hasMatchingTag) {
      return {
        points: 10,
        reason: `Despite ${mouseSize} size, designed to work with ${handSize} hands`,
        concern: "Size is not typical for your hand size but may still work",
      };
    }

    return {
      points: 4,
      concern: `${mouseSize.charAt(0).toUpperCase() + mouseSize.slice(1)} mouse may be ${
        handSize === "small" ? "too large" : "too small"
      } for ${handSize} hands`,
    };
  },
};

// =============================================================================
// Rule 3: Weight Preference (max: 20 points)
// =============================================================================

/**
 * Evaluates how well the mouse weight matches user preference.
 */
export const weightPreferenceRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Weight Preference",
  weight: 0.13,
  maxPoints: 20,
  evaluate: (answers, product): RuleResult => {
    const selected = answers["weight-preference"];
    const weightClass = product.core_attributes.mouse_weight_class;
    const actualWeight = product.core_attributes.mouse_weight_g;

    if (!selected.length) {
      return { points: 10 };
    }
    const wantsHeavy = selected.includes("heavy");
    // The catalog's heavy class starts at 90g, but the quiz promises over 100g.
    if (wantsHeavy && actualWeight > 100) {
      return { points: 20, reason: `Heavy weight (${actualWeight}g) matches your preference` };
    }
    const preferences = selected.filter((preference) => preference !== "heavy");
    if (!preferences.length) {
      return {
        points: actualWeight >= 80 ? 12 : 4,
        concern: `At ${actualWeight}g, this mouse falls short of your over-100g preference`,
      };
    }

    // Map user preferences to acceptable weight classes
    const weightMap: Record<string, { ideal: string[]; acceptable: string[] }> = {
      ultralight: {
        ideal: ["ultralight"],
        acceptable: ["light"],
      },
      light: {
        ideal: ["ultralight", "light"],
        acceptable: ["mid"],
      },
      medium: {
        ideal: ["light", "mid"],
        acceptable: ["ultralight", "heavy"],
      },
    };

    // Format weight for display
    const weightDisplay = actualWeight ? `${actualWeight}g` : weightClass;

    // Check if product matches any selected preference ideally
    for (const preference of preferences) {
      const prefs = weightMap[preference];
      if (prefs.ideal.includes(weightClass)) {
        if (preference === "ultralight" && actualWeight && actualWeight < 55) {
          return {
            points: 20,
            reason: `Ultra-lightweight at ${weightDisplay} for maximum speed and control`,
          };
        }
        return {
          points: 18,
          reason: `${weightClass.charAt(0).toUpperCase() + weightClass.slice(1)} weight (${weightDisplay}) matches your preference`,
        };
      }
    }

    // Check if product is acceptable for any selected preference
    for (const preference of preferences) {
      const prefs = weightMap[preference];
      if (prefs.acceptable.includes(weightClass)) {
        return {
          points: 12,
          reason: `${weightClass.charAt(0).toUpperCase() + weightClass.slice(1)} weight (${weightDisplay}) is close to your preferences`,
        };
      }
    }

    if (wantsHeavy && actualWeight >= 80) {
      return {
        points: 12,
        concern: `At ${actualWeight}g, this mouse falls short of your over-100g preference`,
      };
    }

    return {
      points: 4,
      concern: `${weightClass.charAt(0).toUpperCase() + weightClass.slice(1)} weight (${weightDisplay}) differs from your preferences`,
    };
  },
};

// =============================================================================
// Rule 4: Connection Type (max: 15 points)
// =============================================================================

/**
 * Evaluates if the mouse meets connection type requirements.
 */
export const connectionTypeRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Connection Type",
  weight: 0.11,
  maxPoints: 15,
  evaluate: (answers, product): RuleResult => {
    const preference = answers.wireless;
    const isWireless = product.core_attributes.wireless;
    const hasWired = supportsWired(product);
    const batteryLife = product.core_attributes.battery_life_hr;

    if (preference === "either") {
      // Full points for anything, slight preference for versatile options
      if (isWireless && hasWired) {
        return {
          points: 15,
          reason: "Flexible with both wireless and wired connectivity",
        };
      }
      return {
        points: 13,
        reason: isWireless ? "Wireless connectivity" : "Wired connectivity",
      };
    }

    if (preference === "wireless") {
      if (isWireless) {
        const batteryNote =
          batteryLife && batteryLife > 70
            ? ` with excellent ${batteryLife}hr battery life`
            : batteryLife
              ? ` with ${batteryLife}hr battery life`
              : "";
        return {
          points: 15,
          reason: `Wireless connectivity${batteryNote}`,
        };
      }
      return {
        points: 0,
        concern: "Wired only - does not meet your wireless preference",
      };
    }

    // preference === "wired"
    if (hasWired) {
      if (!isWireless) {
        return {
          points: 15,
          reason: "Dedicated wired mouse for consistent, low-latency performance",
        };
      }
      return {
        points: 13,
        reason: "Supports wired connection for low-latency performance",
      };
    }

    return {
      points: 5,
      concern: "Wireless-only - no dedicated wired mode",
    };
  },
};

// =============================================================================
// Rule 5: Use Case Fit (max: 15 points)
// =============================================================================

const USE_LABELS: Record<string, string> = {
  gaming: "gaming",
  precision: "precision work",
  productivity: "productivity",
  creative: "creative work",
  mixed: "mixed use",
};

const FIT_LABELS: Record<string, string> = {
  fps: "FPS",
  moba: "MOBA",
  mmo: "MMO",
  general: "general use",
  productivity: "productivity",
};

/** ["fps", "moba"] reads as "FPS and MOBA". */
function formatFits(fits: readonly string[]): string {
  const labels = fits.map((fit) => FIT_LABELS[fit] ?? fit);
  if (labels.length < 2) return labels.join("");
  return `${labels.slice(0, -1).join(", ")} and ${labels.at(-1)}`;
}

/**
 * Evaluates how well the mouse fits the user's primary use case.
 */
/**
 * Helper to evaluate a single primary use case.
 */
function evaluateSingleUseCaseFit(
  primaryUse: string,
  product: MouseProduct
): { points: number; reason?: string; concern?: string } {
  const gameFit = product.core_attributes.mouse_game_fit;
  const buttonCount = product.core_attributes.mouse_button_count_class;

  // Map primary use to relevant game_fit values. "precision" used to be the
  // gaming answer as well, and older links still carry it.
  const useCaseMap: Record<string, { primary: string[]; secondary: string[] }> = {
    gaming: {
      primary: ["fps", "moba", "mmo"],
      secondary: ["general"],
    },
    precision: {
      primary: ["fps"],
      secondary: ["general"],
    },
    productivity: {
      primary: ["productivity"],
      secondary: ["general"],
    },
    creative: {
      primary: ["productivity"],
      secondary: ["general"],
    },
    mixed: {
      primary: ["general"],
      secondary: ["fps", "productivity", "moba", "mmo"],
    },
  };

  const mapping = useCaseMap[primaryUse];
  if (!mapping) return { points: 5 };

  const hasPrimaryFit = mapping.primary.some((fit) => gameFit.includes(fit as typeof gameFit[number]));
  const hasSecondaryFit = mapping.secondary.some((fit) => gameFit.includes(fit as typeof gameFit[number]));

  // Bonus considerations
  const hasScrollFeatures = product.core_attributes.mouse_scroll_features.length > 0;
  const hasHighButtonCount = buttonCount === "high" || buttonCount === "mmo_grid";

  if (hasPrimaryFit) {
    let points = 15;
    let reason = "";

    switch (primaryUse) {
      case "gaming": {
        const genres = gameFit.filter((fit) => mapping.primary.includes(fit));
        reason = `Built for ${formatFits(genres)} gaming`;
        break;
      }
      case "precision":
        reason = "Optimized for precision work with excellent sensor and control";
        break;
      case "productivity":
        reason = hasScrollFeatures
          ? "Great for productivity with enhanced scroll features"
          : "Designed for productivity workflows";
        if (hasHighButtonCount) {
          reason += " and extra programmable buttons";
        }
        break;
      case "creative":
        reason = "Suitable for creative work with precise control";
        if (hasScrollFeatures) {
          reason += " and useful scroll features";
        }
        break;
      case "mixed":
        points = 13;
        reason = "Versatile all-rounder for mixed use";
        if (gameFit.length >= 3) {
          points = 15;
          reason = "Highly versatile across multiple use cases";
        }
        break;
    }

    return { points, reason };
  }

  if (hasSecondaryFit) {
    return {
      points: 10,
      reason: `Works for ${USE_LABELS[primaryUse]}, though not specifically optimized for it`,
    };
  }

  if ((primaryUse === "productivity" || primaryUse === "creative") && hasHighButtonCount) {
    return {
      points: 8,
      reason: "Extra buttons useful for productivity shortcuts",
      concern: "Not specifically designed for productivity workflows",
    };
  }

  return {
    points: 5,
    concern: `Primarily designed for ${formatFits(gameFit)} rather than ${USE_LABELS[primaryUse]}`,
  };
}

export const useCaseFitRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Use Case Fit",
  weight: 0.07,
  maxPoints: 15,
  evaluate: (answers, product): RuleResult => {
    const primaryUses = answers["primary-use"];

    // Evaluate each selected use case and take the best score
    const results = primaryUses.map((use) => evaluateSingleUseCaseFit(use, product));
    const bestResult = results.reduce((best, current) =>
      current.points > best.points ? current : best
    );

    // Bonus for products that fit multiple selected use cases well
    const goodMatches = results.filter((r) => r.points >= 13).length;
    if (goodMatches > 1 && bestResult.points < 15) {
      return {
        points: Math.min(bestResult.points + 2, 15),
        reason: bestResult.reason
          ? `${bestResult.reason} (versatile for multiple uses)`
          : "Versatile for multiple use cases",
      };
    }

    return bestResult;
  },
};

// =============================================================================
// Rule 6: Bonus Points (max: 5 points)
// =============================================================================

/**
 * Awards bonus points for extra quality indicators.
 */
export const bonusPointsRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Bonus Points",
  weight: 0.03,
  maxPoints: 5,
  evaluate: (_answers, product): RuleResult => {
    let points = 0;
    const reasons: string[] = [];

    // +2 for value pick
    if (product.core_attributes.mouse_value_pick) {
      points += 2;
      reasons.push("excellent value");
    }

    // +2 for flagship/great sensor
    const sensorClass = product.core_attributes.mouse_sensor_class;
    if (sensorClass === "flagship" || sensorClass === "great") {
      points += 2;
      reasons.push(sensorClass === "flagship" ? "flagship sensor" : "great sensor");
    }

    // +1 for great build quality
    if (product.core_attributes.mouse_build_quality === "great") {
      points += 1;
      reasons.push("premium build quality");
    }

    // Cap at max points
    points = Math.min(points, 5);

    if (points > 0) {
      return {
        points,
        reason: `Bonus: ${reasons.join(", ")}`,
      };
    }

    return { points: 0 };
  },
};

// =============================================================================
// Rule 7: Handedness (max: 10 points)
// =============================================================================

/**
 * Evaluates if the mouse shape matches the user's dominant hand.
 * Only applies when user has specified handedness preference.
 */
export const handednessRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Handedness",
  weight: 0.06,
  maxPoints: 10,
  evaluate: (answers, product): RuleResult => {
    const userHand = answers.handedness;
    if (!userHand) {
      return { points: 8 };
    }

    const mouseHand = product.core_attributes.mouse_handedness;

    // Perfect matches
    if (userHand === "right") {
      if (mouseHand === "right" || mouseHand === "ergo_right" || mouseHand === "ambi") {
        return { points: 10, reason: "Suitable for right-handed use" };
      }
      return {
        points: 2,
        concern: "Left-handed ergonomic design - not suitable for right hand",
      };
    }

    if (userHand === "left") {
      if (mouseHand === "left" || mouseHand === "ergo_left" || mouseHand === "ambi") {
        return { points: 10, reason: "Suitable for left-handed use" };
      }
      return {
        points: 2,
        concern: "Right-handed design - not suitable for left hand",
      };
    }

    // Ambidextrous user
    if (userHand === "ambidextrous") {
      if (mouseHand === "ambi") {
        return { points: 10, reason: "Symmetrical ambidextrous design" };
      }
      // Ergonomic still works, just not symmetric
      return {
        points: 7,
        reason: `${mouseHand.includes("left") ? "Left" : "Right"}-handed design works but is not symmetric`,
      };
    }

    return { points: 5 };
  },
};

// =============================================================================
// Rule 8: Shape Profile (max: 5 points)
// =============================================================================

/**
 * Evaluates if the mouse shape profile matches user preference.
 * Only applies when user has specified shape preference in expert mode.
 */
export const shapeProfileRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Shape Profile",
  weight: 0.04,
  maxPoints: 5,
  evaluate: (answers, product): RuleResult => {
    const prefs = answers["shape-profile"];

    // If not specified or "any" selected, give base points
    if (!prefs || prefs.length === 0 || prefs.includes("any")) {
      return { points: 4, reason: "Shape profile not specified" };
    }

    const mouseProfile = product.core_attributes.mouse_shape_profile;

    const words = mouseProfile.replace("ergo_", "ergonomic ").replace(/_/g, " ");
    const profileName = words.charAt(0).toUpperCase() + words.slice(1);

    // Check for direct match
    if (prefs.includes(mouseProfile as typeof prefs[number])) {
      return {
        points: 5,
        reason: `${profileName} profile matches your preference`,
      };
    }

    // Partial credit for similar profiles
    const similarProfiles: Record<string, string[]> = {
      low_hump: ["mid_hump"],
      mid_hump: ["low_hump", "center_hump"],
      high_hump: ["rear_hump"],
      rear_hump: ["high_hump", "ergo_hump"],
      center_hump: ["mid_hump"],
      ergo_hump: ["rear_hump"],
    };

    const similarToPrefs = prefs.some((pref) =>
      similarProfiles[pref]?.includes(mouseProfile)
    );

    if (similarToPrefs) {
      return {
        points: 3,
        reason: `${profileName} profile is similar to your preference`,
      };
    }

    return {
      points: 1,
      concern: `${profileName} profile differs from your preferred shapes`,
    };
  },
};

// =============================================================================
// Rule 9: Gaming Genre (max: 5 points)
// =============================================================================

const GENRE_LABELS: Record<string, string> = {
  fps: "FPS",
  moba: "MOBA",
  mmo: "MMO",
  general: "a mix of games",
};

/**
 * Evaluates how well the mouse fits specific gaming genres.
 * Only applies when user has specified gaming genres in expert mode.
 */
export const gamingGenreRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Gaming Genre",
  weight: 0.05,
  maxPoints: 5,
  evaluate: (answers, product): RuleResult => {
    const genres = answers["gaming-genre"];

    // If not specified, give base points
    if (!genres || genres.length === 0) {
      return { points: 3, reason: "Gaming genre not specified" };
    }

    const gameFit = product.core_attributes.mouse_game_fit;
    const buttonClass = product.core_attributes.mouse_button_count_class;

    // Check for direct matches
    const genreMatches = genres.filter((genre) => {
      if (genre === "general") return gameFit.includes("general");
      return gameFit.includes(genre as typeof gameFit[number]);
    });

    if (genreMatches.length > 0) {
      // Special handling for MMO
      if (genres.includes("mmo")) {
        if (buttonClass === "mmo_grid") {
          return {
            points: 5,
            reason: "MMO grid with 12+ buttons perfect for MMO gaming",
          };
        }
        if (buttonClass === "high") {
          return {
            points: 4,
            reason: "Good button count for MMO abilities",
          };
        }
        if (gameFit.includes("mmo")) {
          return { points: 4, reason: "Designed for MMO gaming" };
        }
      }

      // FPS gets bonus for lightweight and precision
      if (genres.includes("fps") && gameFit.includes("fps")) {
        return { points: 5, reason: "Optimized for FPS precision aiming" };
      }

      return {
        points: 4,
        reason: genreMatches.every((genre) => genre === "general")
          ? "Well-suited for a mix of games"
          : `Well-suited for ${formatFits(genreMatches.filter((genre) => genre !== "general"))} gaming`,
      };
    }

    // General fallback
    if (gameFit.includes("general")) {
      return {
        points: 3,
        reason: "Versatile mouse suitable for various games",
      };
    }

    return {
      points: 2,
      concern: `Optimized for ${formatFits(gameFit)} rather than ${genres.map((g) => GENRE_LABELS[g]).join(" or ")}`,
    };
  },
};

// =============================================================================
// Rule 10: Button Needs (max: 5 points)
// =============================================================================

const BUTTON_CLASS_LABELS: Record<string, string> = {
  low: "Minimal button layout",
  medium: "Standard button layout",
  high: "7+ button layout",
  mmo_grid: "12+ button thumb grid",
};

const BUTTON_NEED_LABELS: Record<string, string> = {
  minimal: "minimal layout",
  standard: "standard 4-6 buttons",
  many: "7+ buttons",
  mmo_grid: "12+ button MMO grid",
};

/**
 * Evaluates if the mouse button count matches user preference.
 * Only applies when user has specified button needs in expert mode.
 */
export const buttonNeedsRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Button Needs",
  weight: 0.08,
  maxPoints: 5,
  evaluate: (answers, product): RuleResult => {
    const needs = answers["button-needs"];

    // If not specified, give base points
    if (!needs || needs.length === 0) {
      return { points: 3, reason: "Button preference not specified" };
    }

    const buttonClass = product.core_attributes.mouse_button_count_class;

    // Map user preferences to product button classes
    const buttonClassMap: Record<string, string[]> = {
      minimal: ["low"],
      standard: ["medium"],
      many: ["high"],
      mmo_grid: ["mmo_grid"],
    };

    // Check for direct matches
    for (const need of needs) {
      const acceptableClasses = buttonClassMap[need];
      if (acceptableClasses && acceptableClasses.includes(buttonClass)) {
        switch (need) {
          case "minimal":
            return {
              points: 5,
              reason: "Minimal button layout for a clean, distraction-free experience",
            };
          case "standard":
            return {
              points: 5,
              reason: "Standard button count with convenient side buttons",
            };
          case "many":
            return {
              points: 5,
              reason: "High button count for macros and shortcuts",
            };
          case "mmo_grid":
            return {
              points: 5,
              reason: "MMO grid with 12+ thumb buttons for ability hotkeys",
            };
        }
      }
    }

    // A layout one step away gets partial credit. A thumb grid has no close
    // substitute, so the most that a high button count can do is help a little.
    const adjacentMatches: Record<string, Record<string, number>> = {
      minimal: { medium: 3 },
      standard: { low: 4, high: 4 },
      many: { medium: 2, mmo_grid: 4 },
      mmo_grid: { high: 2 },
    };

    const layout = BUTTON_CLASS_LABELS[buttonClass];
    const wanted = needs.map((need) => BUTTON_NEED_LABELS[need]).join(" or ");
    const points = Math.max(...needs.map((need) => adjacentMatches[need]?.[buttonClass] ?? 0));
    if (points >= 3) {
      return { points, reason: `${layout} is close to the ${wanted} you asked for` };
    }
    return { points, concern: `${layout} instead of the ${wanted} you asked for` };
  },
};

// =============================================================================
// Rule 11: Budget (max: 10 points)
// =============================================================================

/**
 * Evaluates the listed price against the price ranges the user would consider.
 * Links from before the quiz asked for a budget have none and score neutrally.
 */
export const budgetMatchRule: ScoringRule<MouseQuizAnswers, MouseProduct> = {
  name: "Budget Match",
  weight: 0.1,
  maxPoints: 10,
  evaluate: (answers, product): RuleResult => {
    const anyPrice = !answers.budget || answers.budget.includes("any");
    const selected = anyPrice ? undefined : answers.budget?.filter((band) => band !== "any");
    return scoreBudget(MOUSE_PRICE_BANDS, selected, product.price_range_usd, 10, 8);
  },
};

// =============================================================================
// Export All Mouse Rules
// =============================================================================

/**
 * Complete set of mouse scoring rules in evaluation order.
 * Weights sum to 1.
 */
export const mouseRules: ScoringRule<MouseQuizAnswers, MouseProduct>[] = [
  gripFitRule,
  sizeHandMatchRule,
  weightPreferenceRule,
  connectionTypeRule,
  useCaseFitRule,
  bonusPointsRule,
  handednessRule,
  shapeProfileRule,
  gamingGenreRule,
  buttonNeedsRule,
  budgetMatchRule,
  makeQualityRule<MouseQuizAnswers, MouseProduct>(0.04),
];
