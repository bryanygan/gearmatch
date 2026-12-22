import { memo } from "react";
import { useMatchCount } from "@/hooks/use-match-count";
import type { QuizCategory } from "@/lib/quiz/types";

const nouns: Record<QuizCategory, [one: string, many: string]> = {
  mouse: ["mouse matches", "mice match"],
  audio: ["audio product matches", "audio products match"],
  keyboard: ["keyboard matches", "keyboards match"],
  monitor: ["monitor matches", "monitors match"],
};

interface QuizMatchCountProps {
  category: QuizCategory;
  answers: object;
}

/** Live count of the products still in the running. */
const QuizMatchCount = memo(function QuizMatchCount({ category, answers }: QuizMatchCountProps) {
  const count = useMatchCount(category, answers);
  if (count === null) return null;
  const [one, many] = nouns[category];
  return (
    <span className="whitespace-nowrap">
      <strong className="font-semibold tabular-nums text-foreground">
        {count.toLocaleString("en-US")}
      </strong>{" "}
      {count === 1 ? one : many} so far
    </span>
  );
});

export default QuizMatchCount;
