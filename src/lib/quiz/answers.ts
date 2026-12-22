/**
 * Quiz Answer Helpers
 *
 * Pure functions for reading, cleaning and displaying quiz answers.
 */

import type { EnhancedQuizQuestion, QuizCategory, QuizMode, QuizOption } from "./types";
import { QUIZ_MODE_CONFIG } from "./types";

export type AnswerValue = string | string[];
export type AnswerMap = Record<string, AnswerValue>;

/** Option ids that mean "no preference" and contradict any specific choice. */
const EXCLUSIVE_OPTION_IDS = new Set(["any", "no-preference", "either"]);

/**
 * Toggle an option of a multi-select question. A "no preference" option
 * replaces the specific ones, and choosing a specific one removes it.
 */
export function toggleMultiSelect(
  current: AnswerValue | undefined,
  optionId: string
): string[] {
  const selected = Array.isArray(current) ? current : [];
  if (selected.includes(optionId)) {
    return selected.filter((id) => id !== optionId);
  }
  if (EXCLUSIVE_OPTION_IDS.has(optionId)) return [optionId];
  return [...selected.filter((id) => !EXCLUSIVE_OPTION_IDS.has(id)), optionId];
}

/**
 * Keep only known questions with valid option values. Used for answers from
 * outside the quiz (URL, browser storage), which may be stale or edited.
 */
export function sanitizeAnswers<TAnswers extends object>(
  questions: EnhancedQuizQuestion<TAnswers>[],
  raw: Record<string, unknown>
): AnswerMap {
  const answers: AnswerMap = {};
  for (const q of questions) {
    const value = raw[q.id];
    const isOption = (id: unknown): id is string => q.options.some((o) => o.id === id);

    if (!q.multiSelect) {
      if (isOption(value)) answers[q.id] = value;
      continue;
    }
    if (!Array.isArray(value)) continue;
    const selected = [...new Set(value.filter(isOption))];
    // Older links may combine "no preference" with others; scoring reads
    // those as "no preference".
    const exclusive = selected.find((id) => EXCLUSIVE_OPTION_IDS.has(id));
    if (selected.length > 0) answers[q.id] = exclusive ? [exclusive] : selected;
  }
  return answers;
}

function isDefaultAnswer(value: AnswerValue, defaultValue: AnswerValue | undefined): boolean {
  if (Array.isArray(value) && Array.isArray(defaultValue)) {
    return value.length === defaultValue.length && value.every((v) => defaultValue.includes(v));
  }
  return value === defaultValue;
}

/**
 * Shortest quiz mode that still shows every answer differing from its default.
 * Result URLs carry defaults for the questions that were never asked, so the
 * presence of an answer alone does not mean that the user gave it.
 *
 * @param minimum - Mode the quiz was taken in, if known
 */
export function inferQuizMode<TAnswers extends object>(
  questions: EnhancedQuizQuestion<TAnswers>[],
  answers: AnswerMap,
  minimum?: string | null
): QuizMode {
  const modes = Object.keys(QUIZ_MODE_CONFIG) as QuizMode[];
  const start = Math.max(0, modes.indexOf(minimum as QuizMode));
  return (
    modes.slice(start).find((mode) =>
      questions.every(
        (q) =>
          QUIZ_MODE_CONFIG[mode].categories.includes(q.category) ||
          !(q.id in answers) ||
          isDefaultAnswer(answers[q.id], q.defaultValue)
      )
    ) ?? "expert"
  );
}

/**
 * Number of questions in a mode. Conditional questions may not all appear,
 * in which case the count is a maximum.
 */
export function countQuestions<TAnswers extends object>(
  questions: EnhancedQuizQuestion<TAnswers>[],
  mode: QuizMode
): { count: number; isMaximum: boolean } {
  const inMode = questions.filter((q) => QUIZ_MODE_CONFIG[mode].categories.includes(q.category));
  return { count: inMode.length, isMaximum: inMode.some((q) => q.showWhen) };
}

/** Human-readable answer, using the option titles. */
export function formatAnswer(
  question: { options: QuizOption[] },
  value: AnswerValue | undefined
): string {
  const ids = Array.isArray(value) ? value : value ? [value] : [];
  return ids.map((id) => question.options.find((o) => o.id === id)?.title ?? id).join(", ");
}

/** Link from a results page back to the quiz with its answers filled in. */
export function getEditPath(category: QuizCategory, resultParams: URLSearchParams): string {
  const params = new URLSearchParams(resultParams);
  params.set("edit", "1");
  return `/quiz/${category}?${params.toString()}`;
}
