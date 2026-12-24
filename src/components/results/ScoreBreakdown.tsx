import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";
import type { ScoreBreakdown as ScoreBreakdownType } from "@/lib/scoring";
import { cn } from "@/lib/utils";
import QuizHelpTooltip from "@/components/quiz/QuizHelpTooltip";
import { getRuleLabel, getRuleShares, SCORE_RULE_HELP } from "./score-rules";

interface ScoreBreakdownProps {
  breakdown: ScoreBreakdownType;
  /** Displayed match score, which the contributions add up to */
  score: number;
  accentColor: "primary" | "accent" | "secondary" | "tertiary";
}

function getScoreColor(score: number, maxScore: number, key?: string): string {
  if (key === "Bonus Points") return "bg-green-500";
  const percentage = (score / maxScore) * 100;
  if (percentage >= 80) return "bg-green-500";
  if (percentage >= 60) return "bg-primary";
  if (percentage >= 40) return "bg-yellow-500";
  return "bg-red-500";
}

const ScoreBreakdown = ({ breakdown, score, accentColor: _accentColor }: ScoreBreakdownProps) => {
  const [isOpen, setIsOpen] = useState(false);

  const shares = getRuleShares(
    Object.entries(breakdown).map(([name, { weight }]) => ({ name, weight }))
  );
  const categories = Object.entries(breakdown).map(([key, data]) => ({
    key,
    data,
    share: shares[key],
    contribution: (data.score / data.maxScore) * shares[key],
  }));
  const total = categories.reduce((sum, { contribution }) => sum + contribution, 0);
  const isCapped = score === 97 && Math.round(total) > score;

  return (
    <div className="mt-4 border-t border-border/50 pt-4">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className={cn(
          "flex w-full items-center justify-between text-sm transition-colors",
          "text-muted-foreground hover:text-foreground"
        )}
      >
        <span>Score breakdown</span>
        {isOpen ? (
          <ChevronUp className="h-4 w-4" />
        ) : (
          <ChevronDown className="h-4 w-4" />
        )}
      </button>

      {isOpen && (
        <div className="mt-4 space-y-3">
          <p className="text-xs text-muted-foreground">
            Each rule adds its share of the total, scaled by the points earned.
          </p>
          {categories.map(({ key, data, share, contribution }) => (
            <div key={key} className="space-y-1">
              <div className="flex items-center justify-between text-sm">
                <span className="flex items-center gap-1 text-muted-foreground">
                  {getRuleLabel(key)}
                  {SCORE_RULE_HELP[key] && (
                    <QuizHelpTooltip
                      content={SCORE_RULE_HELP[key]}
                      label={`About ${getRuleLabel(key)}`}
                      side="right"
                    />
                  )}
                </span>
                <span className="shrink-0 text-right">
                  <span className="font-medium">
                    {data.score}/{data.maxScore}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground">
                    {contribution.toFixed(1)} of {share.toFixed(1)}%
                  </span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-secondary">
                <div
                  className={cn(
                    "h-full transition-all duration-300",
                    getScoreColor(data.score, data.maxScore, key)
                  )}
                  style={{
                    width: `${(data.score / data.maxScore) * 100}%`,
                  }}
                />
              </div>
              <p className="text-xs text-muted-foreground">{data.details}</p>
            </div>
          ))}
          <div className="flex items-center justify-between border-t border-border/50 pt-3 text-sm font-medium">
            <span>Total</span>
            <span>{total.toFixed(1)}%</span>
          </div>
          {isCapped && (
            <p className="text-xs text-muted-foreground">
              Shown as {score}%, the highest score for a product with a concern.
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export default ScoreBreakdown;
