import { forwardRef } from "react";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Clock, ListChecks, Target, Wrench, Zap } from "lucide-react";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/utils";
import type { QuizMode, QuizAccentColor } from "@/lib/quiz/types";
import { QUIZ_MODE_CONFIG } from "@/lib/quiz/types";
import { quizAccent } from "./accent";

interface QuizModeSelectorProps {
  selectedMode: QuizMode;
  onSelectMode: (mode: QuizMode) => void;
  /** Number of questions per mode; a maximum when some are conditional */
  questionCounts: Record<QuizMode, { count: number; isMaximum: boolean }>;
  accentColor?: QuizAccentColor;
}

const modeIcons = {
  quick: Zap,
  personalized: Target,
  expert: Wrench,
} as const;

const modes = Object.keys(QUIZ_MODE_CONFIG) as QuizMode[];

/** Quiz length choice. The ref points at the heading, for focus management. */
const QuizModeSelector = forwardRef<HTMLHeadingElement, QuizModeSelectorProps>(
  function QuizModeSelector(
    { selectedMode, onSelectMode, questionCounts, accentColor = "primary" },
    headingRef
  ) {
    const accent = quizAccent[accentColor];

    return (
      <div className="flex flex-col gap-4 md:gap-6">
        <div className="text-center">
          <h1
            ref={headingRef}
            tabIndex={-1}
            id="quiz-mode-heading"
            className="text-xl outline-none md:text-3xl"
          >
            How detailed would you like to go?
          </h1>
          <p className="mt-2 text-sm text-muted-foreground md:text-base">
            More questions = more personalized recommendations
          </p>
        </div>

        <RadioGroup
          value={selectedMode}
          onValueChange={(mode) => onSelectMode(mode as QuizMode)}
          aria-labelledby="quiz-mode-heading"
          className="gap-3 md:grid-cols-3 md:gap-4"
        >
          {modes.map((mode) => {
            const config = QUIZ_MODE_CONFIG[mode];
            const Icon = modeIcons[mode];
            const isSelected = selectedMode === mode;
            const { count, isMaximum } = questionCounts[mode];

            return (
              <RadioGroupPrimitive.Item
                key={mode}
                value={mode}
                className={cn(
                  "relative flex items-center gap-4 rounded-xl border p-4 pr-11 text-left",
                  "md:flex-col md:p-5 md:text-center",
                  "transition-all duration-200 motion-safe:md:hover:scale-[1.02] motion-safe:active:scale-[0.98]",
                  "outline-2 outline-offset-2 focus-visible:outline",
                  accent.outline,
                  isSelected
                    ? accent.selected
                    : "border-[var(--v2-border-bright)] bg-[var(--v2-bg-card)] hover:bg-[var(--v2-bg-card-hover)]"
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "absolute right-3 top-3 flex h-5 w-5 items-center justify-center rounded-full border-2",
                    isSelected ? cn("border-current", accent.text) : "border-muted-foreground/40"
                  )}
                >
                  {isSelected && <span className={cn("h-2.5 w-2.5 rounded-full", accent.fill)} />}
                </span>

                <span
                  className={cn(
                    "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 md:h-14 md:w-14",
                    isSelected ? accent.iconBg : "bg-secondary"
                  )}
                >
                  <Icon
                    className={cn(
                      "h-5 w-5 md:h-7 md:w-7",
                      isSelected ? accent.text : "text-muted-foreground"
                    )}
                  />
                </span>

                <span className="min-w-0 space-y-1.5">
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-1 md:justify-center">
                    <span className="font-display text-base font-semibold text-foreground">
                      {config.label}
                    </span>
                    {mode === "personalized" && (
                      <span className={cn("rounded-full px-2 py-0.5 text-xs font-medium", accent.badge)}>
                        Recommended
                      </span>
                    )}
                  </span>
                  <span className="block text-sm leading-snug text-muted-foreground">
                    {config.description}
                  </span>
                  <span className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground md:justify-center">
                    <span className="inline-flex items-center gap-1">
                      <ListChecks aria-hidden="true" className="h-3.5 w-3.5" />
                      {isMaximum ? "Up to " : ""}
                      {count} questions
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock aria-hidden="true" className="h-3.5 w-3.5" />~{config.estimatedMinutes} min
                    </span>
                  </span>
                </span>
              </RadioGroupPrimitive.Item>
            );
          })}
        </RadioGroup>
      </div>
    );
  }
);

export default QuizModeSelector;
