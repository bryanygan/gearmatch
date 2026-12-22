import type { QuizAccentColor } from "@/lib/quiz/types";
import type { ButtonProps } from "@/components/ui/button";

interface AccentClasses {
  /** Selected card: border, tint and glow */
  selected: string;
  iconBg: string;
  text: string;
  fill: string;
  badge: string;
  outline: string;
  button: ButtonProps["variant"];
}

/** Shared accent styles, so every quiz component themes a category the same way. */
export const quizAccent: Record<QuizAccentColor, AccentClasses> = {
  primary: {
    selected: "border-primary ring-1 ring-primary bg-primary/10 shadow-lg shadow-primary/20",
    iconBg: "bg-primary/20",
    text: "text-primary",
    fill: "bg-primary",
    badge: "bg-primary/10 text-primary",
    outline: "outline-primary",
    button: "hero",
  },
  accent: {
    selected: "border-accent ring-1 ring-accent bg-accent/10 shadow-lg shadow-accent/20",
    iconBg: "bg-accent/20",
    text: "text-accent",
    fill: "bg-accent",
    badge: "bg-accent/10 text-accent",
    outline: "outline-accent",
    button: "accent",
  },
  secondary: {
    selected: "border-foreground ring-1 ring-foreground bg-secondary shadow-lg shadow-foreground/10",
    iconBg: "bg-foreground/10",
    text: "text-foreground",
    fill: "bg-foreground",
    badge: "bg-secondary/50 text-foreground",
    outline: "outline-foreground",
    button: "keyboard",
  },
  tertiary: {
    selected: "border-violet-500 ring-1 ring-violet-500 bg-violet-500/10 shadow-lg shadow-violet-500/20",
    iconBg: "bg-violet-500/20",
    text: "text-violet-400",
    fill: "bg-violet-500",
    badge: "bg-violet-500/10 text-violet-400",
    outline: "outline-violet-400",
    button: "monitor",
  },
};
