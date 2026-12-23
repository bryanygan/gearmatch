/**
 * Unfinished Quiz Storage
 *
 * Keeps one unfinished quiz per category in localStorage. Everything read back
 * is validated, and any failure simply means there is nothing to resume.
 */

import { z } from "zod";
import { sanitizeAnswers, type AnswerMap } from "./answers";
import type { EnhancedQuizQuestion, QuizCategory, QuizMode } from "./types";

const VERSION = 1;
const MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

const savedQuizSchema = z.object({
  version: z.literal(VERSION),
  savedAt: z.number(),
  mode: z.enum(["quick", "personalized", "expert"]),
  /** Question the user was on, or null for the review step */
  questionId: z.string().nullable(),
  answers: z.record(z.string(), z.unknown()),
  skippedQuestions: z.array(z.string()),
});

export interface SavedQuiz {
  mode: QuizMode;
  questionId: string | null;
  answers: AnswerMap;
  skippedQuestions: string[];
}

const storageKey = (category: QuizCategory) => `gearmatch:quiz:${category}`;

export function saveQuiz(category: QuizCategory, quiz: SavedQuiz): void {
  try {
    localStorage.setItem(
      storageKey(category),
      JSON.stringify({ version: VERSION, savedAt: Date.now(), ...quiz })
    );
  } catch {
    // Storage may be full or unavailable; the quiz works without it
  }
}

export function loadQuiz<TAnswers extends object>(
  category: QuizCategory,
  questions: EnhancedQuizQuestion<TAnswers>[]
): SavedQuiz | null {
  try {
    const raw = localStorage.getItem(storageKey(category));
    if (!raw) return null;
    const parsed = savedQuizSchema.safeParse(JSON.parse(raw));
    if (!parsed.success || Date.now() - parsed.data.savedAt > MAX_AGE_MS) return null;

    const { mode, questionId, skippedQuestions } = parsed.data;
    const answers = sanitizeAnswers(questions, parsed.data.answers);
    if (Object.keys(answers).length === 0) return null;
    return {
      mode,
      questionId,
      answers,
      skippedQuestions: skippedQuestions.filter((id) => id in answers),
    };
  } catch {
    return null;
  }
}

export function clearQuiz(category: QuizCategory): void {
  try {
    localStorage.removeItem(storageKey(category));
  } catch {
    // Nothing to clear when storage is unavailable
  }
}
