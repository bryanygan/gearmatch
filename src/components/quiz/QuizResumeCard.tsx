import { RotateCcw } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { QUIZ_MODE_CONFIG, type QuizMode } from "@/lib/quiz/types";

interface QuizResumeCardProps {
  mode: QuizMode;
  answeredCount: number;
  onResume: () => void;
  onStartOver: () => void;
  buttonVariant: ButtonProps["variant"];
}

/** Offer to continue the unfinished quiz found in browser storage. */
const QuizResumeCard = ({
  mode,
  answeredCount,
  onResume,
  onStartOver,
  buttonVariant,
}: QuizResumeCardProps) => (
  <section
    aria-label="Unfinished quiz"
    className="flex flex-col gap-3 rounded-xl border border-[var(--v2-border-bright)] bg-[var(--v2-bg-surface)] p-4 sm:flex-row sm:items-center sm:justify-between"
  >
    <div>
      <p className="font-display font-semibold">Pick up where you left off?</p>
      <p className="text-sm text-muted-foreground">
        {QUIZ_MODE_CONFIG[mode].label}, {answeredCount}{" "}
        {answeredCount === 1 ? "question" : "questions"} answered
      </p>
    </div>
    <div className="flex gap-2">
      <Button variant={buttonVariant} className="h-11 flex-1 sm:flex-none" onClick={onResume}>
        Resume
      </Button>
      <Button variant="outline" className="h-11 flex-1 sm:flex-none" onClick={onStartOver}>
        <RotateCcw />
        Start over
      </Button>
    </div>
  </section>
);

export default QuizResumeCard;
