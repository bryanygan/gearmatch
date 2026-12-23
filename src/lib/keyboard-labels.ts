import type { KeyboardFormFactor } from "@/types/products";
import type { KeyboardQuizAnswers } from "@/lib/scoring/types";

/** Display names for the keyboard layouts stored in the catalog. */
export const KEYBOARD_FORM_FACTOR_LABELS: Record<KeyboardFormFactor, string> = {
  "60_percent": "60%",
  "65_percent": "65%",
  "75_percent": "75%",
  tkl_80_percent: "TKL",
  "96_percent": "96%",
  full_size_100_percent: "Full-Size",
  alice: "Alice",
  ortholinear: "Ortho",
  split: "Split",
};

/** Layouts that match each quiz size answer exactly, and the nearest alternatives. */
export const KEYBOARD_SIZE_FIT: Record<
  KeyboardQuizAnswers["form-factor"][number],
  { exact: KeyboardFormFactor[]; close: KeyboardFormFactor[] }
> = {
  "full-size": { exact: ["full_size_100_percent"], close: ["96_percent"] },
  tkl: { exact: ["tkl_80_percent"], close: ["75_percent", "96_percent"] },
  "75-percent": { exact: ["75_percent"], close: ["tkl_80_percent", "65_percent", "96_percent"] },
  "60-65-percent": { exact: ["60_percent", "65_percent"], close: ["75_percent"] },
};
