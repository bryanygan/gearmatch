import { useEffect, useRef } from "react";

interface QuizKeyboardHandlers {
  /** Number keys: zero-based option index */
  onDigit?: (index: number) => void;
  /** Enter */
  onContinue?: () => void;
  /** Backspace and Left */
  onBack?: () => void;
}

/**
 * Page-wide quiz shortcuts. Keys that the focused element handles itself are
 * left alone, so nothing happens twice: typing in fields, Enter on a button or
 * link, and arrow keys inside a radio group.
 */
export function useQuizKeyboard(handlers: QuizKeyboardHandlers): void {
  const ref = useRef(handlers);
  useEffect(() => {
    ref.current = handlers;
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || e.isComposing) return;
      const target = e.target instanceof Element ? e.target : document.body;
      if (target.closest("input, textarea, select, [contenteditable], [role=dialog]")) return;

      const { onDigit, onContinue, onBack } = ref.current;

      if (e.key === "Enter") {
        // Enter does nothing on a radio or checkbox, so there it continues
        const isOption = target.closest("[role=radio], [role=checkbox]");
        if (!isOption && (e.defaultPrevented || target.closest("button, a, [role=button]"))) return;
        if (!onContinue) return;
        e.preventDefault();
        onContinue();
        return;
      }

      if (e.defaultPrevented) return;

      if (/^[1-9]$/.test(e.key)) {
        if (!onDigit) return;
        e.preventDefault();
        onDigit(Number(e.key) - 1);
      } else if (e.key === "Backspace" || e.key === "ArrowLeft") {
        if (!onBack) return;
        if (e.key === "ArrowLeft" && target.closest("[role=radiogroup]")) return;
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);
}
