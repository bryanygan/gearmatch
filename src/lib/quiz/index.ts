/**
 * Quiz Library
 *
 * Exports for the enhanced quiz system.
 */

// Types
export type {
  QuestionCategory,
  QuizMode,
  QuizModeConfig,
  QuizOption,
  EnhancedQuizQuestion,
  QuizState,
  QuizProgress,
  CategoryProgress,
  QuizCategory,
  QuizAccentColor,
} from "./types";

// Constants
export { QUIZ_MODE_CONFIG, QUIZ_ACCENT_COLORS } from "./types";

// Engine
export { QuizEngine } from "./engine";

// Answers
export {
  countQuestions,
  formatAnswer,
  getEditPath,
  inferQuizMode,
  sanitizeAnswers,
  toggleMultiSelect,
} from "./answers";
export type { AnswerMap, AnswerValue } from "./answers";
