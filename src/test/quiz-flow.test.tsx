import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import QuizContainer from "@/components/quiz/QuizContainer";
import { monitorQuestions, mouseQuestions } from "@/lib/quiz/questions";
import type { AnswerMap } from "@/lib/quiz/answers";
import type { QuizMode } from "@/lib/quiz/types";

const product = (id: string, wireless: boolean) => ({
  id,
  recommendation_tags: [],
  core_attributes: { wireless, mouse_handedness: "right" },
});

vi.mock("@/data/products", () => ({
  getMouseProducts: async () => [product("a", true), product("b", true), product("c", false)],
  getAudioProducts: async () => [],
  getKeyboardProducts: async () => [],
  getMonitorProducts: async () => [],
}));

const onComplete = vi.fn();

const renderMouse = (edit?: { answers: AnswerMap; mode: QuizMode }) =>
  render(
    <QuizContainer category="mouse" questions={mouseQuestions} onComplete={onComplete} edit={edit} />,
    { wrapper: MemoryRouter }
  );

const click = (role: string, name: string | RegExp, detail = 0) =>
  fireEvent.click(screen.getByRole(role, { name }), { detail });
const press = (key: string, target: Element = document.activeElement ?? document.body) =>
  fireEvent.keyDown(target, { key });
const heading = () => screen.getByRole("heading", { level: 1 }).textContent;

const startQuick = () => {
  renderMouse();
  click("radio", /Quick Match/);
  click("button", "Start Quiz");
};
/** Answers the four quick questions, ending on the review step */
const finishQuick = () => {
  startQuick();
  press("1");
  press("Enter");
  press("2");
  press("Enter");
  press("3");
  press("Enter");
  press("2");
  press("Enter");
};

const HAND = "What's your hand size?";
const GRIP = "How do you grip your mouse?";
const BUDGET = "What's your budget?";
const REVIEW = "Review your answers";

beforeEach(() => {
  localStorage.clear();
  onComplete.mockClear();
  vi.useFakeTimers();
});
afterEach(() => vi.useRealTimers());

describe("mode selection", () => {
  it("shows the question count per mode", () => {
    renderMouse();
    expect(screen.getByText("4 questions")).toBeInTheDocument();
    expect(screen.getByText("7 questions")).toBeInTheDocument();
    expect(screen.getByText("Up to 10 questions")).toBeInTheDocument();
  });
});

describe("semantics and focus", () => {
  it("labels the options with the question and focuses its heading", () => {
    startQuick();
    expect(screen.getByRole("radiogroup", { name: HAND })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
    press("1");
    press("Enter");
    const group = screen.getByRole("group", { name: GRIP });
    expect(within(group).getAllByRole("checkbox")).toHaveLength(5);
    expect(screen.getByRole("heading", { level: 1 })).toHaveFocus();
  });
});

describe("keyboard", () => {
  it("answers the whole quiz with number keys and Enter", () => {
    finishQuick();
    expect(heading()).toBe(REVIEW);
    press("Enter");
    expect(onComplete).toHaveBeenCalledWith(
      expect.objectContaining({ "hand-size": "small", "grip-style": ["claw"], wireless: "either", budget: ["mid-range"] }),
      "quick"
    );
  });

  it("does not continue without an answer, or to an option that does not exist", () => {
    startQuick();
    press("Enter");
    press("9");
    press("Enter");
    expect(heading()).toBe(HAND);
  });

  it("does not advance by itself after a number key", () => {
    startQuick();
    press("1");
    act(() => vi.advanceTimersByTime(2000));
    expect(heading()).toBe(HAND);
  });

  it.each(["Backspace", "ArrowLeft"])("goes back with %s", (key) => {
    startQuick();
    press("1");
    press("Enter");
    press(key);
    expect(heading()).toBe(HAND);
    expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
  });

  it("leaves keys to the element that has focus", () => {
    startQuick();
    press("1");
    // The browser turns Enter on a button into a click of its own
    press("Enter", screen.getByRole("button", { name: "Why we ask this" }));
    press("Enter", screen.getByRole("button", { name: "Continue" }));
    // Arrow keys move the selection inside a radio group
    press("ArrowLeft", screen.getByRole("radio", { name: "Small" }));
    expect(heading()).toBe(HAND);
    // Enter does nothing on a radio, so it continues
    press("Enter", screen.getByRole("radio", { name: "Small" }));
    expect(heading()).toBe(GRIP);
  });

  it("ignores typing in fields, held keys and browser shortcuts", () => {
    startQuick();
    press("1");
    const input = document.body.appendChild(document.createElement("input"));
    press("2", input);
    press("Enter", input);
    input.remove();
    fireEvent.keyDown(document.body, { key: "Enter", repeat: true });
    fireEvent.keyDown(document.body, { key: "ArrowLeft", altKey: true });
    expect(heading()).toBe(HAND);
    expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
  });
});

describe("auto-advance", () => {
  it("advances shortly after a pointer choice", () => {
    startQuick();
    click("radio", "Small", 1);
    expect(heading()).toBe(HAND);
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(GRIP);
  });

  it("does not advance for keyboard clicks, multi-select or the last question", () => {
    startQuick();
    click("radio", "Small", 0);
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(HAND);
    click("button", "Continue");
    click("checkbox", "Palm Grip", 1);
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(GRIP);
    click("button", "Continue");
    click("radio", "Wired", 1);
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(BUDGET);
    click("checkbox", "Under $50", 1);
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(BUDGET);
  });

  it("advances once when the user continues before the delay ends", () => {
    startQuick();
    click("radio", "Small", 1);
    click("button", "Continue");
    act(() => vi.advanceTimersByTime(500));
    expect(heading()).toBe(GRIP);
  });
});

describe("back and skip", () => {
  it("returns from the first question to the mode choice and keeps the answers", () => {
    startQuick();
    press("1");
    click("button", "Back to quiz length");
    click("radio", /Personalized/);
    click("button", "Start Quiz");
    expect(screen.getByText("Question 1 of 7")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
  });

  it("applies the default, named by its titles, when skipping", () => {
    renderMouse({
      mode: "personalized",
      answers: { "hand-size": "small", "grip-style": ["claw"], wireless: "wired", budget: ["any"] },
    });
    expect(heading()).toBe("What weight do you prefer?");
    click("button", "Skip, use Light, Medium");
    expect(heading()).toBe("What's your primary use?");
  });
});

describe("review", () => {
  it("jumps to a question and straight back", () => {
    finishQuick();
    expect(screen.getByText("Claw Grip")).toBeInTheDocument();
    click("button", `Edit answer: ${GRIP}`);
    expect(heading()).toBe(GRIP);
    click("checkbox", "Palm Grip");
    click("button", "Save & Review");
    expect(heading()).toBe(REVIEW);
    expect(screen.getByText("Claw Grip, Palm Grip")).toBeInTheDocument();
  });

  it("asks a question that an edit brings up before returning", () => {
    render(
      <QuizContainer
        category="monitor"
        questions={monitorQuestions}
        onComplete={onComplete}
        edit={{
          mode: "personalized",
          answers: {
            "primary-use": ["office"],
            "size-preference": "any",
            resolution: "any",
            "panel-type": ["any"],
            budget: ["mid-range"],
            curved: "either",
          },
        }}
      />,
      { wrapper: MemoryRouter }
    );
    expect(heading()).toBe(REVIEW);
    click("button", /Edit answer: What will you primarily use/);
    click("checkbox", "Gaming");
    click("button", "Save & Review");
    expect(heading()).toBe("How important is refresh rate?");
    click("radio", "240Hz+");
    click("button", "Save & Review");
    expect(heading()).toBe(REVIEW);
  });

  it("does not trap the user on a question they cleared", () => {
    finishQuick();
    click("button", `Edit answer: ${GRIP}`);
    click("checkbox", "Claw Grip");
    press("Backspace");
    expect(heading()).toBe(HAND);
  });

  it("goes back to the last question", () => {
    finishQuick();
    press("Backspace");
    expect(heading()).toBe(BUDGET);
  });
});

describe("resume", () => {
  const leaveAtGrip = () => {
    startQuick();
    press("1");
    press("Enter");
    cleanup();
    renderMouse();
  };

  it("resumes mode, answers and position", () => {
    leaveAtGrip();
    expect(screen.getByText(/Quick Match, 1 question answered/)).toBeInTheDocument();
    click("button", "Resume");
    expect(heading()).toBe(GRIP);
    expect(screen.getByText("Question 2 of 4")).toBeInTheDocument();
    press("Backspace");
    expect(screen.getByRole("radio", { name: "Small" })).toBeChecked();
  });

  it("resumes at the review step", () => {
    finishQuick();
    cleanup();
    renderMouse();
    click("button", "Resume");
    expect(heading()).toBe(REVIEW);
  });

  it("does not start a new quiz on Enter while a saved one is offered", () => {
    leaveAtGrip();
    press("Enter");
    expect(screen.getByRole("button", { name: "Resume" })).toBeInTheDocument();
  });

  it("forgets the saved quiz on Start over", () => {
    leaveAtGrip();
    click("button", "Start over");
    expect(screen.queryByRole("button", { name: "Resume" })).toBeNull();
    cleanup();
    renderMouse();
    expect(screen.queryByRole("button", { name: "Resume" })).toBeNull();
  });

  it("forgets the saved quiz once it is finished", () => {
    finishQuick();
    click("button", "See My Matches");
    cleanup();
    renderMouse();
    expect(screen.queryByRole("button", { name: "Resume" })).toBeNull();
  });

  it("leaves a saved quiz alone while editing results", () => {
    leaveAtGrip();
    cleanup();
    const before = localStorage.getItem("gearmatch:quiz:mouse");
    renderMouse({
      mode: "quick",
      answers: { "hand-size": "large", "grip-style": ["palm"], wireless: "wired", budget: ["any"] },
    });
    click("button", "See My Matches");
    expect(localStorage.getItem("gearmatch:quiz:mouse")).toBe(before);
  });
});

describe("match count", () => {
  it("follows the answers", async () => {
    vi.useRealTimers();
    startQuick();
    const text = (content: string) =>
      screen.findByText((_t, el) => el?.tagName === "SPAN" && el.textContent === content);
    await text("3 mice match so far");
    press("1");
    press("Enter");
    press("1");
    press("Enter");
    press("2");
    await text("1 mouse matches so far");
  });
});
