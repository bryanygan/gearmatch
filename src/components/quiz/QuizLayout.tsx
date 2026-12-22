import { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Link } from "react-router-dom";
import type { QuizAccentColor } from "@/lib/quiz/types";

interface QuizLayoutProps {
  children: ReactNode;
  /** Action bar that stays in view below the scrolling content */
  footer?: ReactNode;
  accentColor?: QuizAccentColor;
}

const QuizLayout = ({ children, footer, accentColor = "primary" }: QuizLayoutProps) => {
  return (
    <div
      className="v2-quiz h-dvh flex flex-col overflow-hidden"
      style={{ background: "var(--v2-bg)", color: "var(--v2-text)" }}
    >
      {/* Header — matches NavbarV2 style */}
      <header
        className="fixed left-0 right-0 top-0 z-50"
        style={{
          background: "rgba(7, 7, 13, 0.92)",
          backdropFilter: "blur(10px)",
          borderBottom: "1px solid rgba(0, 255, 157, 0.12)",
        }}
      >
        <div className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-3 group">
            <img
              src="/gearmatchlogo.svg"
              alt="GearMatch logo"
              className="w-8 h-8 object-contain"
            />
            <span
              style={{
                fontFamily: "var(--v2-font-display)",
                fontSize: "18px",
                letterSpacing: "0.08em",
                color: "var(--v2-text)",
              }}
            >
              GEARMATCH
            </span>
          </Link>

          <Link
            to="/"
            className="flex min-h-11 items-center text-muted-foreground transition-colors duration-200 hover:text-primary"
            style={{
              fontFamily: "var(--v2-font-ui)",
              fontSize: "13px",
              letterSpacing: "0.06em",
              textTransform: "uppercase",
            }}
          >
            Exit Quiz
          </Link>
        </div>
      </header>

      {/* Main content */}
      <main className="relative z-10 min-h-0 w-full flex-1 overflow-y-auto overflow-x-hidden pt-16">
        <div className="mx-auto flex min-h-full max-w-4xl flex-col px-4 py-4 sm:px-6 md:py-8">
          {children}
        </div>
      </main>

      {footer && (
        <footer
          className="relative z-10 shrink-0 border-t border-[var(--v2-border)] bg-[var(--v2-bg-surface)]"
          style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        >
          <div className="mx-auto flex max-w-4xl flex-col gap-2 px-4 py-3 sm:px-6">{footer}</div>
        </footer>
      )}

      {/* Decorative background elements */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div
          className={cn(
            "absolute -right-40 -top-40 h-96 w-96 rounded-full opacity-[0.07] blur-3xl",
            accentColor === "primary" && "bg-primary",
            accentColor === "accent" && "bg-accent",
            accentColor === "secondary" && "bg-muted-foreground",
            accentColor === "tertiary" && "bg-violet-500"
          )}
        />
        <div
          className={cn(
            "absolute -bottom-40 -left-40 h-96 w-96 rounded-full opacity-[0.07] blur-3xl",
            accentColor === "primary" && "bg-primary",
            accentColor === "accent" && "bg-accent",
            accentColor === "secondary" && "bg-muted-foreground",
            accentColor === "tertiary" && "bg-violet-500"
          )}
        />
      </div>
    </div>
  );
};

export default QuizLayout;
