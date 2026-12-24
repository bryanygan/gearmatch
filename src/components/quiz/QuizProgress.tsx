import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import type { CategoryProgress, QuizAccentColor } from "@/lib/quiz/types";
import { quizAccent } from "./accent";

interface QuizProgressProps {
  currentStep: number;
  totalSteps: number;
  accentColor?: QuizAccentColor;
  /** Category progress for enhanced display */
  categories?: CategoryProgress[];
  /** Current category being answered */
  currentCategory?: string;
}

const QuizProgress = ({
  currentStep,
  totalSteps,
  accentColor = "primary",
  categories,
  currentCategory,
}: QuizProgressProps) => {
  // Counts answered questions, like the category badges above the bar, so both
  // always agree. Without categories, the earlier questions count as answered.
  const completed = categories?.reduce((sum, cat) => sum + cat.completed, 0) ?? currentStep - 1;
  const progress = totalSteps > 0 ? Math.round((completed / totalSteps) * 100) : 0;
  const stepLabel = `Question ${currentStep} of ${totalSteps}`;
  const accent = quizAccent[accentColor];
  // Conditions may leave a category without questions
  const shownCategories = categories?.filter((cat) => cat.total > 0) ?? [];

  return (
    <div className="space-y-2">
      {shownCategories.length > 0 && (
        <div className="flex items-center justify-center gap-1.5 text-xs">
          {shownCategories.map((cat, index) => {
            const isComplete = cat.completed === cat.total;
            const isCurrent = cat.name === currentCategory;

            return (
              <div key={cat.name} className="flex items-center gap-1.5">
                {index > 0 && (
                  <ChevronRight aria-hidden="true" className="h-3 w-3 text-muted-foreground/50" />
                )}
                <span
                  className={cn(
                    "inline-flex items-center gap-1 rounded-full px-2.5 py-1 transition-colors",
                    isCurrent ? accent.badge : "text-muted-foreground"
                  )}
                >
                  {isComplete && <Check aria-hidden="true" className="h-3 w-3" />}
                  {cat.label}
                  <span className="opacity-70">
                    ({cat.completed}/{cat.total})
                  </span>
                </span>
              </div>
            );
          })}
        </div>
      )}

      <div
        className="flex items-center justify-between text-sm"
        style={{ fontFamily: "var(--v2-font-ui)" }}
      >
        <span className="text-muted-foreground">{stepLabel}</span>
        <span className={cn("font-medium", accent.text)}>{progress}% complete</span>
      </div>

      <div
        role="progressbar"
        aria-label="Quiz progress"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={progress}
        aria-valuetext={`${stepLabel}, ${progress}% complete`}
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--v2-border)]"
      >
        <div
          className={cn(
            "h-full rounded-full transition-all duration-500 ease-out motion-reduce:transition-none",
            accent.fill
          )}
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
};

export default QuizProgress;
