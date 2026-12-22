import { memo, useId, type MouseEvent } from "react";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import * as RadioGroupPrimitive from "@radix-ui/react-radio-group";
import { Check, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuizAccentColor } from "@/lib/quiz/types";
import QuizHelpTooltip from "./QuizHelpTooltip";
import { quizAccent } from "./accent";

interface QuizOptionCardProps {
  /** Option id, used as the radio value */
  value: string;
  icon?: LucideIcon;
  title: string;
  description?: string;
  selected: boolean;
  /** `byPointer` is false for keyboard selection, including arrow keys */
  onSelect: (value: string, byPointer: boolean) => void;
  accentColor?: QuizAccentColor;
  multiSelect?: boolean;
  /** Optional help text shown in tooltip */
  helpText?: string;
  /** Number key that selects this option */
  shortcut?: number;
}

/**
 * One answer option: a checkbox for multi-select questions, otherwise a radio,
 * which must be rendered inside a RadioGroup.
 */
const QuizOptionCard = memo(function QuizOptionCard({
  value,
  icon: Icon,
  title,
  description,
  selected,
  onSelect,
  accentColor = "primary",
  multiSelect = false,
  helpText,
  shortcut,
}: QuizOptionCardProps) {
  const id = useId();
  const accent = quizAccent[accentColor];

  const controlProps = {
    "aria-labelledby": `${id}-title`,
    "aria-describedby": description ? `${id}-description` : undefined,
    "aria-keyshortcuts": shortcut ? String(shortcut) : undefined,
    // Browsers report no click count for clicks made with the keyboard. The
    // radio group moves the selection on arrow keys with such a click too.
    onClick: (e: MouseEvent) => onSelect(value, e.detail > 0),
    className: cn(
      "group relative flex h-full min-h-16 w-full items-center gap-3 rounded-xl border p-3 pr-11 text-left",
      "sm:flex-col sm:justify-start sm:p-4 sm:text-center md:gap-3 md:p-5",
      "transition-all duration-200 motion-safe:sm:hover:scale-[1.02] motion-safe:active:scale-[0.98]",
      "outline-2 outline-offset-2 focus-visible:outline",
      accent.outline,
      helpText && "sm:pt-12",
      selected
        ? accent.selected
        : "border-[var(--v2-border-bright)] bg-[var(--v2-bg-card)] hover:bg-[var(--v2-bg-card-hover)]"
    ),
  };

  const content = (
    <>
      {shortcut && (
        <kbd
          aria-hidden="true"
          className="quiz-shortcuts absolute left-3 top-3 h-5 min-w-5 items-center justify-center rounded border border-[var(--v2-border-bright)] px-1 font-sans text-[11px] text-muted-foreground"
        >
          {shortcut}
        </kbd>
      )}

      <span
        aria-hidden="true"
        className={cn(
          "absolute right-3 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center border-2 sm:top-3 sm:translate-y-0",
          multiSelect ? "rounded-[5px]" : "rounded-full",
          selected ? cn("border-current", accent.text) : "border-muted-foreground/40"
        )}
      >
        {selected &&
          (multiSelect ? (
            <Check className="h-3.5 w-3.5" strokeWidth={3} />
          ) : (
            <span className={cn("h-2.5 w-2.5 rounded-full", accent.fill)} />
          ))}
      </span>

      {Icon && (
        <span
          className={cn(
            "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition-colors duration-200 md:h-14 md:w-14",
            selected ? accent.iconBg : "bg-secondary"
          )}
        >
          <Icon
            className={cn(
              "h-5 w-5 transition-colors duration-200 md:h-7 md:w-7",
              selected ? accent.text : "text-muted-foreground"
            )}
          />
        </span>
      )}

      <span className="min-w-0 space-y-0.5 sm:space-y-1">
        <span
          id={`${id}-title`}
          className="block font-display text-base font-semibold leading-tight text-foreground"
        >
          {title}
        </span>
        {description && (
          <span id={`${id}-description`} className="block text-sm leading-snug text-muted-foreground">
            {description}
          </span>
        )}
      </span>
    </>
  );

  return (
    <div className="relative">
      {multiSelect ? (
        <CheckboxPrimitive.Root checked={selected} {...controlProps}>
          {content}
        </CheckboxPrimitive.Root>
      ) : (
        <RadioGroupPrimitive.Item value={value} {...controlProps}>
          {content}
        </RadioGroupPrimitive.Item>
      )}
      {/* Beside the option, not inside it: a button may not contain a button */}
      {helpText && (
        <div className="absolute right-9 top-1/2 -translate-y-1/2 sm:left-8 sm:right-auto sm:top-0 sm:translate-y-0">
          <QuizHelpTooltip content={helpText} label={`More about ${title}`} />
        </div>
      )}
    </div>
  );
});

export default QuizOptionCard;
