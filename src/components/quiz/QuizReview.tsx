import { forwardRef } from "react";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatAnswer, type AnswerValue } from "@/lib/quiz/answers";
import type { QuizOption } from "@/lib/quiz/types";

interface QuizReviewProps {
  questions: { id: string; title: string; options: QuizOption[] }[];
  getAnswer: (questionId: string) => AnswerValue | undefined;
  wasSkipped: (questionId: string) => boolean;
  onEdit: (questionId: string) => void;
}

/** Last step: every answer, each with a jump back to its question. */
const QuizReview = forwardRef<HTMLHeadingElement, QuizReviewProps>(function QuizReview(
  { questions, getAnswer, wasSkipped, onEdit },
  headingRef
) {
  return (
    <div className="space-y-4 md:space-y-6">
      <div className="text-center">
        <h1 ref={headingRef} tabIndex={-1} className="text-xl outline-none md:text-3xl">
          Review your answers
        </h1>
        <p className="mt-2 text-sm text-muted-foreground md:text-base">
          Change anything that looks off, then see your matches
        </p>
      </div>

      <ul className="grid gap-2 md:grid-cols-2 md:gap-3">
        {questions.map((q) => (
          <li
            key={q.id}
            className="flex items-center gap-2 rounded-xl border border-[var(--v2-border-bright)] bg-[var(--v2-bg-card)] py-2 pl-4 pr-2"
          >
            <div className="min-w-0 flex-1">
              <p className="text-sm text-muted-foreground">{q.title}</p>
              <p className="font-display font-semibold text-foreground">
                {formatAnswer(q, getAnswer(q.id))}
                {wasSkipped(q.id) && (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">
                    (skipped, default)
                  </span>
                )}
              </p>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-11 w-11 shrink-0"
              aria-label={`Edit answer: ${q.title}`}
              onClick={() => onEdit(q.id)}
            >
              <Pencil />
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
});

export default QuizReview;
