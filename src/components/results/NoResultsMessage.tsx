import { AlertCircle, RotateCcw, Home, Pencil } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Button, type ButtonProps } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { getEditPath } from "@/lib/quiz/answers";
import { cn } from "@/lib/utils";

interface NoResultsMessageProps {
  category: "mouse" | "audio" | "keyboard" | "monitor";
  onRetakeQuiz: () => void;
}

const tips = {
  mouse: ['Choose "No Preference" for wireless or wired', "Allow more weights or grip styles"],
  audio: ["Choose a less strict wireless or microphone answer", "Allow more form factors", "Expand your budget range"],
  keyboard: ['Choose "No Preference" for wireless or wired', "Allow more sizes or switch types", "Expand your budget range"],
  monitor: ["Allow any screen size or resolution", "Allow more panel types", "Expand your budget range"],
};

const NoResultsMessage = ({
  category,
  onRetakeQuiz,
}: NoResultsMessageProps) => {
  const accentColor = category === "mouse" ? "primary" : category === "audio" ? "accent" : category === "monitor" ? "tertiary" : "secondary";
  const [searchParams] = useSearchParams();

  return (
    <Card className="mx-auto max-w-md border-2 border-dashed p-8 text-center">
      <div className="space-y-4">
        <div
          className={cn(
            "mx-auto flex h-16 w-16 items-center justify-center rounded-full",
            accentColor === "primary" && "bg-primary/10",
            accentColor === "accent" && "bg-accent/10",
            accentColor === "secondary" && "bg-secondary",
            accentColor === "tertiary" && "bg-violet-500/10"
          )}
        >
          <AlertCircle
            className={cn(
              "h-8 w-8",
              accentColor === "primary" && "text-primary",
              accentColor === "accent" && "text-accent",
              accentColor === "secondary" && "text-foreground",
              accentColor === "tertiary" && "text-violet-400"
            )}
          />
        </div>

        <div className="space-y-2">
          <h3 className="font-display text-xl font-bold">
            No Perfect Matches Found
          </h3>
          <p className="text-sm text-muted-foreground">
            We couldn't find products that match your exact preferences. This
            might happen if you have very specific requirements or we need to
            add more products to our database.
          </p>
        </div>

        <div className="space-y-3 pt-4">
          <p className="text-sm text-muted-foreground">
            Try adjusting your preferences:
          </p>
          <ul className="space-y-1 text-left text-sm text-muted-foreground">
            {tips[category].map((tip) => (
              <li key={tip}>• {tip}</li>
            ))}
          </ul>
        </div>

        <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:flex-wrap sm:justify-center">
          <Button
            asChild
            variant={{ primary: "hero", accent: "accent", secondary: "keyboard", tertiary: "monitor" }[accentColor] as ButtonProps["variant"]}
          >
            <Link to={getEditPath(category, searchParams)}>
              <Pencil className="h-4 w-4" />
              Edit Answers
            </Link>
          </Button>
          <Button onClick={onRetakeQuiz} variant="outline" className="gap-2">
            <RotateCcw className="h-4 w-4" />
            Retake Quiz
          </Button>
          <Button variant="outline" asChild>
            <Link to="/" className="gap-2">
              <Home className="h-4 w-4" />
              Back to Home
            </Link>
          </Button>
        </div>
      </div>
    </Card>
  );
};

export default NoResultsMessage;
