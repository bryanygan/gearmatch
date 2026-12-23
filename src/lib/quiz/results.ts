import { QuizEngine } from "./engine";
import { audioQuestions, keyboardQuestions, monitorQuestions, mouseQuestions } from "./questions";
import type { EnhancedQuizQuestion, QuizCategory } from "./types";
import { searchParamsToObject } from "../validation/quiz-schemas";

const questions = {
  mouse: mouseQuestions,
  audio: audioQuestions,
  keyboard: keyboardQuestions,
  monitor: monitorQuestions,
};

// Result links already include defaults. Evaluate every conditional question
// without applying new defaults or removing answers from shorter quiz modes.
export function cleanResultParams(category: QuizCategory, params: URLSearchParams) {
  const definitions = questions[category] as EnhancedQuizQuestion<object>[];
  const engine = new QuizEngine(definitions, "expert", searchParamsToObject(params));
  const visible = new Set(engine.getVisibleQuestions().map((q) => q.id));
  const next = new URLSearchParams(params);
  for (const q of definitions) {
    if (!visible.has(q.id)) next.delete(q.id);
  }
  return next;
}
