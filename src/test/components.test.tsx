import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import type { ComponentProps, ReactElement } from "react";
import { MemoryRouter, useLocation } from "react-router-dom";
import QuizProgress from "@/components/quiz/QuizProgress";
import QuizOptionCard from "@/components/quiz/QuizOptionCard";
import QuizSkipButton from "@/components/quiz/QuizSkipButton";
import { RadioGroup } from "@/components/ui/radio-group";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import AnswerSummary from "@/components/results/AnswerSummary";
import NoResultsMessage from "@/components/results/NoResultsMessage";
import ResultsSkeleton from "@/components/results/ResultsSkeleton";
import { Mouse } from "lucide-react";
import type { MouseQuizAnswers, AudioQuizAnswers, KeyboardQuizAnswers, MonitorQuizAnswers } from "@/lib/scoring/types";

// =============================================================================
// QuizProgress Tests
// =============================================================================

describe("QuizProgress", () => {
  it("renders current step and total", () => {
    render(<QuizProgress currentStep={2} totalSteps={5} />);
    expect(screen.getByText("Question 2 of 5")).toBeDefined();
  });

  it("calculates progress percentage correctly", () => {
    render(<QuizProgress currentStep={3} totalSteps={5} />);
    // Progress should be ((3-1)/5)*100 = 40%
    expect(screen.getByText("40% complete")).toBeDefined();
  });

  it("exposes the progress to assistive technology", () => {
    render(<QuizProgress currentStep={3} totalSteps={5} />);
    const bar = screen.getByRole("progressbar", { name: "Quiz progress" });
    expect(bar).toHaveAttribute("aria-valuenow", "40");
    expect(bar).toHaveAttribute("aria-valuetext", "Question 3 of 5, 40% complete");
  });

  it("agrees with the category badges once the last question is answered", () => {
    const categories = [{ name: "core" as const, label: "Basics", completed: 3, total: 3 }];
    render(<QuizProgress currentStep={3} totalSteps={3} categories={categories} />);
    expect(screen.getByText("Question 3 of 3")).toBeInTheDocument();
    expect(screen.getByText("100% complete")).toBeInTheDocument();
  });

  it("hides categories that have no questions", () => {
    const categories = [
      { name: "core" as const, label: "Basics", completed: 1, total: 3 },
      { name: "advanced" as const, label: "Advanced", completed: 0, total: 0 },
    ];
    render(<QuizProgress currentStep={2} totalSteps={3} categories={categories} />);
    expect(screen.queryByText(/Advanced/)).toBeNull();
  });

  it("renders category pills when categories provided", () => {
    const categories = [
      { name: "core" as const, label: "Basics", completed: 1, total: 3 },
      { name: "standard" as const, label: "Details", completed: 0, total: 2 },
    ];
    render(
      <QuizProgress
        currentStep={2}
        totalSteps={5}
        categories={categories}
        currentCategory="core"
      />
    );
    expect(screen.getByText(/Basics/)).toBeDefined();
    expect(screen.getByText(/Details/)).toBeDefined();
  });

  it("renders with different accent colors", () => {
    const { container: c1 } = render(
      <QuizProgress currentStep={1} totalSteps={3} accentColor="primary" />
    );
    expect(c1.querySelector(".text-primary")).toBeDefined();
  });
});

// =============================================================================
// QuizOptionCard Tests
// =============================================================================

describe("QuizOptionCard", () => {
  const renderCard = (props: Partial<ComponentProps<typeof QuizOptionCard>> = {}) => {
    const card = (
      <QuizOptionCard value="a" title="Option A" selected={false} onSelect={() => {}} {...props} />
    );
    return render(
      props.multiSelect ? card : <RadioGroup value={props.selected ? "a" : ""}>{card}</RadioGroup>
    );
  };

  it("is a radio named by its title and described by its description", () => {
    renderCard({ description: "Test description", icon: Mouse });
    const option = screen.getByRole("radio", { name: "Option A" });
    expect(option).toHaveAccessibleDescription("Test description");
    expect(option).not.toBeChecked();
  });

  it("is a checkbox for multi-select questions", () => {
    renderCard({ multiSelect: true, selected: true });
    expect(screen.getByRole("checkbox", { name: "Option A" })).toBeChecked();
  });

  it("reports whether it was selected by pointer", () => {
    const onSelect = vi.fn();
    renderCard({ onSelect });
    fireEvent.click(screen.getByRole("radio"), { detail: 1 });
    expect(onSelect).toHaveBeenLastCalledWith("a", true);
    fireEvent.click(screen.getByRole("radio"), { detail: 0 });
    expect(onSelect).toHaveBeenLastCalledWith("a", false);
  });

  it("shows the selected state in the accent color", () => {
    renderCard({ selected: true });
    expect(screen.getByRole("radio").className).toContain("border-primary");
  });

  it("does not nest the help button inside the option", () => {
    const onSelect = vi.fn();
    renderCard({ helpText: "Some help text", onSelect });
    const help = screen.getByRole("button", { name: "More about Option A" });
    expect(screen.getByRole("radio")).not.toContainElement(help);
    fireEvent.click(help);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.getByRole("tooltip")).toHaveTextContent("Some help text");
  });
});

// =============================================================================
// QuizSkipButton Tests
// =============================================================================

describe("QuizSkipButton", () => {
  it("names the default answer it applies", () => {
    render(<QuizSkipButton onSkip={() => {}} defaultLabel="Light, Medium" />);
    expect(screen.getByRole("button", { name: "Skip, use Light, Medium" })).toBeInTheDocument();
  });

  it("calls onSkip when clicked", () => {
    const onSkip = vi.fn();
    render(<QuizSkipButton onSkip={onSkip} defaultLabel="Light" />);
    fireEvent.click(screen.getByText("Skip"));
    expect(onSkip).toHaveBeenCalledOnce();
  });
});

// =============================================================================
// ErrorBoundary Tests
// =============================================================================

describe("ErrorBoundary", () => {
  // Suppress console.error for error boundary tests
  const originalConsoleError = console.error;
  beforeEach(() => {
    console.error = vi.fn();
  });
  afterEach(() => {
    console.error = originalConsoleError;
  });

  it("renders children when no error", () => {
    render(
      <ErrorBoundary>
        <div>Child content</div>
      </ErrorBoundary>
    );
    expect(screen.getByText("Child content")).toBeDefined();
  });

  it("renders fallback when error occurs", () => {
    const ThrowError = () => {
      throw new Error("Test error");
    };
    render(
      <ErrorBoundary fallback={<div>Error fallback</div>}>
        <ThrowError />
      </ErrorBoundary>
    );
    expect(screen.getByText("Error fallback")).toBeDefined();
  });

  it("renders default error UI when no fallback", () => {
    const ThrowError = () => {
      throw new Error("Test error");
    };
    render(
      <ErrorBoundary>
        <ThrowError />
      </ErrorBoundary>
    );
    expect(screen.getByText("Something went wrong")).toBeDefined();
    expect(screen.getByText("Refresh Page")).toBeDefined();
    expect(screen.getByText("Go Home")).toBeDefined();
  });
});

// =============================================================================
// AnswerSummary Tests
// =============================================================================

describe("AnswerSummary", () => {
  const Search = () => <output data-testid="search">{useLocation().search}</output>;
  const renderWithRouter = (ui: ReactElement, url = "/") =>
    render(
      <MemoryRouter initialEntries={[url]}>
        {ui}
        <Search />
      </MemoryRouter>
    );

  it("renders mouse answer labels", () => {
    const answers: MouseQuizAnswers = {
      "hand-size": "medium",
      "grip-style": ["claw"],
      "weight-preference": ["ultralight"],
      wireless: "either",
      "primary-use": ["precision"],
    };
    renderWithRouter(<AnswerSummary answers={answers} category="mouse" />);
    expect(screen.getByText("Claw grip")).toBeDefined();
    expect(screen.getByText("Medium hands")).toBeDefined();
    expect(screen.getByText("Ultralight (<60g)")).toBeDefined();
  });

  it("renders audio answer labels", () => {
    const answers: AudioQuizAnswers = {
      "primary-use": ["competitive"],
      "form-factor": ["over-ear"],
      "mic-needs": "essential",
      "session-length": ["long"],
      budget: ["mid-range"],
    };
    renderWithRouter(<AnswerSummary answers={answers} category="audio" />);
    expect(screen.getByText("Precision audio")).toBeDefined();
    expect(screen.getByText("Mic essential")).toBeDefined();
  });

  it("renders keyboard answer labels", () => {
    const answers: KeyboardQuizAnswers = {
      "primary-use": ["competitive-gaming"],
      "form-factor": ["tkl"],
      "switch-type": ["linear"],
      "gaming-features": "essential",
      connectivity: "wired-preferred",
      "priority-feature": ["performance"],
      budget: ["mid-range"],
    };
    renderWithRouter(<AnswerSummary answers={answers} category="keyboard" />);
    expect(screen.getByText("Competitive Gaming")).toBeDefined();
    expect(screen.getByText("Linear")).toBeDefined();
  });

  it("renders monitor answer labels", () => {
    const answers: MonitorQuizAnswers = {
      "primary-use": ["gaming"],
      "size-preference": "standard",
      resolution: "1440p",
    };
    renderWithRouter(<AnswerSummary answers={answers} category="monitor" />);
    expect(screen.getByText("Gaming")).toBeDefined();
    expect(screen.getByText("1440p")).toBeDefined();
  });

  it("handles multi-select answers with commas", () => {
    const answers: MouseQuizAnswers = {
      "hand-size": "medium",
      "grip-style": ["palm", "claw"],
      "weight-preference": ["ultralight"],
      wireless: "either",
      "primary-use": ["precision"],
    };
    renderWithRouter(<AnswerSummary answers={answers} category="mouse" />);
    expect(screen.getByText("Palm grip, Claw grip")).toBeDefined();
  });

  it("adds to a multi-select answer instead of replacing it", () => {
    const answers: MouseQuizAnswers = {
      "hand-size": "medium",
      "grip-style": ["palm", "claw"],
      "weight-preference": ["ultralight"],
      wireless: "either",
      "primary-use": ["precision"],
    };
    renderWithRouter(<AnswerSummary answers={answers} category="mouse" />, "/?grip-style=palm,claw");
    fireEvent.click(screen.getByText("Palm grip, Claw grip"));
    fireEvent.click(screen.getByRole("button", { name: "Fingertip grip" }));
    const params = new URLSearchParams(screen.getByTestId("search").textContent ?? "");
    expect(params.get("grip-style")).toBe("palm,claw,fingertip");
  });

  it("clears gaming-only settings when changing monitor use to office", () => {
    const answers: MonitorQuizAnswers = {
      "primary-use": ["gaming", "office"],
      "size-preference": "standard",
      resolution: "1440p",
      "refresh-rate": "high",
      "hdr-needs": "important",
    };
    renderWithRouter(
      <AnswerSummary answers={answers} category="monitor" />,
      "/?primary-use=gaming,office&size-preference=standard&resolution=1440p&refresh-rate=high&hdr-needs=important",
    );
    fireEvent.click(screen.getByText("Gaming, Office/Productivity"));
    fireEvent.click(screen.getByRole("button", { name: "Gaming" }));
    const params = new URLSearchParams(screen.getByTestId("search").textContent ?? "");
    expect(params.get("primary-use")).toBe("office");
    expect(params.has("refresh-rate")).toBe(false);
    expect(params.has("hdr-needs")).toBe(false);
  });

  it("links to the quiz with the current answers", () => {
    const answers: MonitorQuizAnswers = {
      "primary-use": ["gaming"],
      "size-preference": "standard",
      resolution: "1440p",
    };
    renderWithRouter(<AnswerSummary answers={answers} category="monitor" />, "/?resolution=1440p&mode=quick");
    expect(screen.getByRole("link", { name: "Edit all answers" })).toHaveAttribute(
      "href",
      "/quiz/monitor?resolution=1440p&mode=quick&edit=1"
    );
  });
});

// =============================================================================
// NoResultsMessage Tests
// =============================================================================

describe("NoResultsMessage", () => {
  it("renders no results message", () => {
    render(
      <MemoryRouter>
        <NoResultsMessage category="mouse" onRetakeQuiz={() => {}} />
      </MemoryRouter>
    );
    expect(screen.getByText("No Perfect Matches Found")).toBeDefined();
  });

  it("calls onRetakeQuiz when button clicked", () => {
    const onRetakeQuiz = vi.fn();
    render(
      <MemoryRouter>
        <NoResultsMessage category="mouse" onRetakeQuiz={onRetakeQuiz} />
      </MemoryRouter>
    );
    fireEvent.click(screen.getByText("Retake Quiz"));
    expect(onRetakeQuiz).toHaveBeenCalledOnce();
  });
});

// =============================================================================
// ResultsSkeleton Tests
// =============================================================================

describe("ResultsSkeleton", () => {
  it("renders loading skeleton with cards", () => {
    const { container } = render(<ResultsSkeleton />);
    // Should render multiple skeleton Card elements
    expect(container.querySelectorAll('[class*="border"]').length).toBeGreaterThan(0);
  });

  it("renders with different accent colors", () => {
    const { container } = render(<ResultsSkeleton accentColor="accent" />);
    expect(container.querySelector('[class*="accent"]')).toBeDefined();
  });
});
