import { memo } from "react";
import { SkipForward } from "lucide-react";
import { Button } from "@/components/ui/button";

interface QuizSkipButtonProps {
  onSkip: () => void;
  /** Readable default answer that skipping applies */
  defaultLabel: string;
}

/**
 * Skip button for quiz questions. Its name says which default will be used;
 * on small screens the quiz shows that next to the match count instead.
 */
const QuizSkipButton = memo(function QuizSkipButton({
  onSkip,
  defaultLabel,
}: QuizSkipButtonProps) {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onSkip}
      aria-label={`Skip, use ${defaultLabel}`}
      className="h-12 min-w-0 shrink px-3 text-muted-foreground"
    >
      <SkipForward />
      <span>Skip</span>
      <span className="hidden truncate text-xs font-normal sm:inline">(use {defaultLabel})</span>
    </Button>
  );
});

export default QuizSkipButton;
