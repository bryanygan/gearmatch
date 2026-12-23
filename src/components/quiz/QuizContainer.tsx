import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowRight, ChevronLeft, Headphones, Keyboard, Monitor, Mouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { useQuizKeyboard } from "@/hooks/use-quiz-keyboard";
import { useReducedMotion } from "@/hooks/useReducedMotion";
import { countQuestions, formatAnswer, toggleMultiSelect, type AnswerMap } from "@/lib/quiz/answers";
import { QuizEngine } from "@/lib/quiz/engine";
import { clearQuiz, loadQuiz, saveQuiz } from "@/lib/quiz/storage";
import {
  QUIZ_ACCENT_COLORS,
  type EnhancedQuizQuestion,
  type QuizCategory,
  type QuizMode,
} from "@/lib/quiz/types";
import { cn } from "@/lib/utils";
import { quizAccent } from "./accent";
import QuizHelpTooltip from "./QuizHelpTooltip";
import QuizLayout from "./QuizLayout";
import QuizMatchCount from "./QuizMatchCount";
import QuizModeSelector from "./QuizModeSelector";
import QuizOptionCard from "./QuizOptionCard";
import QuizProgress from "./QuizProgress";
import QuizResumeCard from "./QuizResumeCard";
import QuizReview from "./QuizReview";
import QuizSkipButton from "./QuizSkipButton";

interface QuizContainerProps<TAnswers extends object> {
  /** All quiz questions (will be filtered by mode) */
  questions: EnhancedQuizQuestion<TAnswers>[];
  /** Product category, which also sets the accent color */
  category: QuizCategory;
  /** Callback when quiz is complete with final answers */
  onComplete: (answers: TAnswers, mode: QuizMode) => void;
  /**
   * Edit mode: start from these answers on the review step, or on the first
   * unanswered question. Read once; remount to edit other answers.
   */
  edit?: { answers: AnswerMap; mode: QuizMode };
}

type Step = "mode" | "question" | "review";

/** Long enough to see the choice register before the next question slides in */
const AUTO_ADVANCE_MS = 350;

const categoryIcons = {
  mouse: Mouse,
  audio: Headphones,
  keyboard: Keyboard,
  monitor: Monitor,
} as const;

const categoryLabels = {
  mouse: "Mouse Quiz",
  audio: "Audio Quiz",
  keyboard: "Keyboard Quiz",
  monitor: "Monitor Quiz",
} as const;

const KeyHint = ({ keys, label }: { keys: string; label: string }) => (
  <span className="inline-flex items-center gap-1.5">
    <kbd className="rounded border border-[var(--v2-border-bright)] px-1.5 py-0.5 font-sans text-[11px]">
      {keys}
    </kbd>
    {label}
  </span>
);

/**
 * QuizContainer is the main quiz component that handles:
 * - Mode selection (Quick/Personalized/Expert) and resuming
 * - Question rendering with the quiz engine
 * - Navigation (next/back/skip, keyboard, auto-advance)
 * - The final review step
 */
function QuizContainer<TAnswers extends object>({
  questions,
  category,
  onComplete,
  edit,
}: QuizContainerProps<TAnswers>) {
  const accentColor = QUIZ_ACCENT_COLORS[category];
  const accent = quizAccent[accentColor];
  const reducedMotion = useReducedMotion();

  const [engine] = useState(
    () => new QuizEngine<TAnswers>(questions, edit?.mode, edit?.answers as Partial<TAnswers>)
  );
  const [selectedMode, setSelectedMode] = useState<QuizMode>(engine.getMode());
  const [saved, setSaved] = useState(() => (edit ? null : loadQuiz(category, questions)));

  // Opens the first unanswered question, or the review when there is none
  const goToFirstGap = useCallback((): Step => {
    const gap = engine.getFirstUnansweredQuestion();
    if (!gap) return "review";
    engine.goToQuestion(gap.id);
    return "question";
  }, [engine]);

  const [step, setStep] = useState<Step>(() => (edit ? goToFirstGap() : "mode"));
  // Set after an edit jump from the review step, which the user then returns to
  const [returnToReview, setReturnToReview] = useState(false);
  const [direction, setDirection] = useState<"forward" | "back">("forward");

  // The engine is mutable; this makes React follow its changes
  const [version, setVersion] = useState(0);
  const triggerUpdate = useCallback(() => setVersion((v) => v + 1), []);

  const activeAnswers = useMemo(
    () => engine.getActiveAnswers(),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- version tracks the engine
    [engine, version]
  );

  const currentQuestion = step === "question" ? engine.getCurrentQuestion() : null;
  const currentAnswer = currentQuestion ? engine.getAnswer(currentQuestion.id) : undefined;
  const hasAnswer = currentQuestion ? engine.hasAnswer(currentQuestion.id) : false;
  const canSkip =
    currentQuestion !== null &&
    currentQuestion.category !== "core" &&
    currentQuestion.defaultValue !== undefined;

  // ── Auto-advance ─────────────────────────────────────────────────────────
  const advanceTimer = useRef<number>();
  const cancelAdvance = () => window.clearTimeout(advanceTimer.current);
  useEffect(() => () => window.clearTimeout(advanceTimer.current), []);

  // ── Persistence ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (edit || step === "mode") return;
    const { mode, answers, skippedQuestions } = engine.exportState();
    if (Object.keys(answers).length === 0) return;
    saveQuiz(category, {
      mode,
      questionId: step === "question" ? (engine.getCurrentQuestion()?.id ?? null) : null,
      answers: answers as AnswerMap,
      skippedQuestions,
    });
  }, [category, edit, engine, step, version]);

  // ── Focus and scroll follow the step ─────────────────────────────────────
  const headingRef = useRef<HTMLHeadingElement>(null);
  const stepKey = currentQuestion?.id ?? step;
  const previousStepKey = useRef(stepKey);
  useEffect(() => {
    if (previousStepKey.current === stepKey) return;
    previousStepKey.current = stepKey;
    const heading = headingRef.current;
    heading?.focus({ preventScroll: true });
    const main = heading?.closest("main");
    if (main) main.scrollTop = 0;
  }, [stepKey]);

  // ── Handlers ─────────────────────────────────────────────────────────────
  const goTo = (nextStep: Step, nextDirection: "forward" | "back") => {
    cancelAdvance();
    setDirection(nextDirection);
    setStep(nextStep);
    if (nextStep !== "question") setReturnToReview(false);
    triggerUpdate();
  };

  const handleStart = () => {
    if (saved) clearQuiz(category);
    engine.setMode(selectedMode);
    setSaved(null);
    goTo("question", "forward");
  };

  const handleResume = () => {
    if (!saved) return;
    engine.importState({
      mode: saved.mode,
      answers: saved.answers as Partial<TAnswers>,
      skippedQuestions: saved.skippedQuestions,
    });
    setSelectedMode(saved.mode);
    setSaved(null);
    // Never resume past a question that still needs an answer
    const visible = engine.getVisibleQuestions();
    const gap = engine.getFirstUnansweredQuestion();
    const savedIndex = visible.findIndex((q) => q.id === saved.questionId);
    if (savedIndex >= 0 && (!gap || savedIndex <= visible.indexOf(gap))) {
      engine.goToQuestion(visible[savedIndex].id);
      goTo("question", "forward");
    } else {
      goTo(goToFirstGap(), "forward");
    }
  };

  const handleStartOver = () => {
    clearQuiz(category);
    setSaved(null);
  };

  const advance = () => {
    if (returnToReview || engine.isComplete()) {
      goTo(goToFirstGap(), "forward");
    } else {
      engine.next();
      goTo("question", "forward");
    }
  };

  const handleContinue = () => {
    if (hasAnswer) advance();
  };

  const handleSelect = (optionId: string, byPointer: boolean) => {
    if (!currentQuestion) return;
    cancelAdvance();
    const { id, multiSelect } = currentQuestion;
    engine.setAnswer(id, multiSelect ? toggleMultiSelect(engine.getAnswer(id), optionId) : optionId);
    triggerUpdate();
    if (byPointer && !multiSelect && !engine.isComplete()) {
      advanceTimer.current = window.setTimeout(advance, AUTO_ADVANCE_MS);
    }
  };

  const handleSkip = () => {
    if (!currentQuestion) return;
    engine.skipQuestion(currentQuestion.id);
    advance();
  };

  const handleBack = () => {
    if (step === "review") {
      const last = engine.getVisibleQuestions().at(-1);
      if (last) engine.goToQuestion(last.id);
      goTo("question", "back");
    } else if (returnToReview && !engine.getFirstUnansweredQuestion()) {
      goTo("review", "back");
    } else {
      setReturnToReview(false);
      goTo(engine.back() ? "question" : "mode", "back");
    }
  };

  const handleEditAnswer = (questionId: string) => {
    engine.goToQuestion(questionId);
    setReturnToReview(true);
    goTo("question", "back");
  };

  const handleSubmit = () => {
    if (!edit) clearQuiz(category);
    onComplete(engine.getFinalAnswers(), engine.getMode());
  };

  useQuizKeyboard({
    onDigit: (index) => {
      const option = currentQuestion?.options[index];
      if (option) handleSelect(option.id, false);
    },
    // With an unfinished quiz on offer, Enter alone must not start a new one
    onContinue: { mode: saved ? undefined : handleStart, question: handleContinue, review: handleSubmit }[step],
    onBack: step === "mode" ? undefined : handleBack,
  });

  // ── Shared pieces ────────────────────────────────────────────────────────
  const CategoryIcon = categoryIcons[category];
  const categoryBadge = (className?: string) => (
    <div className={cn("text-center", className)}>
      <div className={cn("inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm", accent.badge)}>
        <CategoryIcon aria-hidden="true" className="h-4 w-4" />
        <span>{categoryLabels[category]}</span>
      </div>
    </div>
  );

  const transition = reducedMotion
    ? undefined
    : cn(
        "animate-in fade-in duration-300",
        direction === "forward" ? "slide-in-from-right-4" : "slide-in-from-left-4"
      );

  const defaultLabel = currentQuestion
    ? formatAnswer(currentQuestion, currentQuestion.defaultValue)
    : "";

  const backLabel =
    returnToReview && step === "question"
      ? "Back to review"
      : step === "question" && !engine.canGoBack()
        ? "Back to quiz length"
        : "Back to previous question";

  const continueLabel =
    step === "review"
      ? "See My Matches"
      : returnToReview
        ? "Save & Review"
        : engine.isComplete()
          ? "Review Answers"
          : "Continue";

  // ── Mode selection ───────────────────────────────────────────────────────
  if (step === "mode") {
    return (
      <QuizLayout
        accentColor={accentColor}
        footer={
          <Button
            variant={saved ? "outline" : accent.button}
            onClick={handleStart}
            className="h-12 w-full rounded-xl text-base sm:mx-auto sm:w-64"
          >
            {saved ? "Start New Quiz" : "Start Quiz"}
            <ArrowRight />
          </Button>
        }
      >
        <div key="mode" className={cn("my-auto flex flex-col gap-4 md:gap-6", version > 0 && transition)}>
          {categoryBadge()}
          {saved && (
            <QuizResumeCard
              mode={saved.mode}
              answeredCount={Object.keys(saved.answers).length}
              onResume={handleResume}
              onStartOver={handleStartOver}
              buttonVariant={accent.button}
            />
          )}
          <QuizModeSelector
            ref={headingRef}
            selectedMode={selectedMode}
            onSelectMode={setSelectedMode}
            questionCounts={{
              quick: countQuestions(questions, "quick"),
              personalized: countQuestions(questions, "personalized"),
              expert: countQuestions(questions, "expert"),
            }}
            accentColor={accentColor}
          />
        </div>
      </QuizLayout>
    );
  }

  // ── Questions and review ─────────────────────────────────────────────────
  const progress = engine.getProgress();

  const renderOptions = (question: EnhancedQuizQuestion<TAnswers>) =>
    question.options.map((option, index) => (
      <QuizOptionCard
        key={option.id}
        value={option.id}
        icon={option.icon}
        title={option.title}
        description={option.description}
        helpText={option.helpText}
        selected={
          Array.isArray(currentAnswer)
            ? currentAnswer.includes(option.id)
            : currentAnswer === option.id
        }
        onSelect={handleSelect}
        accentColor={accentColor}
        multiSelect={question.multiSelect}
        shortcut={index < 9 ? index + 1 : undefined}
      />
    ));

  const optionCount = currentQuestion?.options.length ?? 0;
  const gridClass = cn(
    "grid gap-2 sm:grid-cols-2 sm:gap-3 md:gap-4",
    (optionCount === 3 || optionCount >= 5) && "sm:grid-cols-3"
  );

  return (
    <QuizLayout
      accentColor={accentColor}
      footer={
        <>
          <div className="flex min-h-5 items-center justify-between gap-4 text-xs text-muted-foreground">
            <QuizMatchCount category={category} answers={activeAnswers} />
            {canSkip && <span className="truncate sm:hidden">Skip uses {defaultLabel}</span>}
            <span className="quiz-shortcuts ml-auto gap-4" aria-hidden="true">
              {currentQuestion && <KeyHint keys={`1-${optionCount}`} label="Select" />}
              <KeyHint keys="Enter" label={step === "review" ? "See matches" : "Continue"} />
              <KeyHint keys="Backspace" label="Back" />
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={handleBack}
              aria-label={backLabel}
              className="h-12 shrink-0 px-3 text-muted-foreground"
            >
              <ChevronLeft className="!size-5" />
              <span className="hidden sm:inline">Back</span>
            </Button>
            <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
              {canSkip && <QuizSkipButton onSkip={handleSkip} defaultLabel={defaultLabel} />}
              <Button
                variant={accent.button}
                onClick={step === "review" ? handleSubmit : handleContinue}
                disabled={step === "question" && !hasAnswer}
                className="h-12 flex-1 rounded-xl text-base sm:max-w-64"
              >
                {continueLabel}
                <ArrowRight />
              </Button>
            </div>
          </div>
        </>
      }
    >
      {currentQuestion ? (
        <div className="flex flex-col gap-4 md:gap-6">
          <QuizProgress
            currentStep={progress.current}
            totalSteps={progress.total}
            accentColor={accentColor}
            categories={progress.categories}
            currentCategory={currentQuestion.category}
          />

          <div key={currentQuestion.id} className={cn("flex flex-col gap-4 md:gap-6", transition)}>
            <div className="space-y-1 text-center">
              {categoryBadge("mb-2 hidden sm:block")}
              <div className="flex items-center justify-center gap-1">
                <h1
                  ref={headingRef}
                  tabIndex={-1}
                  id="quiz-question"
                  className="text-xl outline-none md:text-3xl"
                >
                  {currentQuestion.title}
                </h1>
                {currentQuestion.helpText && (
                  <QuizHelpTooltip content={currentQuestion.helpText} label="Why we ask this" />
                )}
              </div>
              <p id="quiz-question-hint" className="text-sm text-muted-foreground md:text-base">
                {currentQuestion.subtitle}
              </p>
            </div>

            {currentQuestion.multiSelect ? (
              <div
                role="group"
                aria-labelledby="quiz-question"
                aria-describedby="quiz-question-hint"
                className={gridClass}
              >
                {renderOptions(currentQuestion)}
              </div>
            ) : (
              <RadioGroup
                value={typeof currentAnswer === "string" ? currentAnswer : ""}
                aria-labelledby="quiz-question"
                aria-describedby="quiz-question-hint"
                className={gridClass}
              >
                {renderOptions(currentQuestion)}
              </RadioGroup>
            )}
          </div>
        </div>
      ) : (
        <div key="review" className={cn("my-auto flex flex-col gap-4", transition)}>
          {categoryBadge()}
          <QuizReview
            ref={headingRef}
            questions={engine.getVisibleQuestions()}
            getAnswer={(id) => engine.getAnswer(id)}
            wasSkipped={(id) => engine.wasSkipped(id)}
            onEdit={handleEditAnswer}
          />
        </div>
      )}
    </QuizLayout>
  );
}

export default QuizContainer;
