import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  countQuestions,
  formatAnswer,
  inferQuizMode,
  sanitizeAnswers,
  toggleMultiSelect,
} from "@/lib/quiz/answers";
import { keyboardQuestions, mouseQuestions } from "@/lib/quiz/questions";
import { clearQuiz, loadQuiz, saveQuiz, type SavedQuiz } from "@/lib/quiz/storage";

describe("toggleMultiSelect", () => {
  it("adds and removes specific options", () => {
    expect(toggleMultiSelect(undefined, "a")).toEqual(["a"]);
    expect(toggleMultiSelect(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleMultiSelect(["a", "b"], "a")).toEqual(["b"]);
  });

  it.each(["any", "no-preference", "either"])("makes %s exclusive", (none) => {
    expect(toggleMultiSelect(["a", "b"], none)).toEqual([none]);
    expect(toggleMultiSelect([none], "a")).toEqual(["a"]);
    expect(toggleMultiSelect([none], none)).toEqual([]);
  });
});

describe("sanitizeAnswers", () => {
  it("drops unknown questions, invalid options and wrong shapes", () => {
    expect(
      sanitizeAnswers(mouseQuestions, {
        "hand-size": "huge",
        "grip-style": ["claw", "nope", "claw", 3],
        wireless: ["wired"],
        "weight-preference": "light",
        handedness: "left",
        exclude: "p1",
      })
    ).toEqual({ "grip-style": ["claw"], handedness: "left" });
  });

  it("reads a contradictory older answer as no preference", () => {
    expect(
      sanitizeAnswers(keyboardQuestions, { "switch-type": ["linear", "no-preference"] })
    ).toEqual({ "switch-type": ["no-preference"] });
  });
});

describe("inferQuizMode", () => {
  const defaults = { "hand-size": "small", "weight-preference": ["medium", "light"] };

  it("picks the shortest mode that shows every non-default answer", () => {
    expect(inferQuizMode(mouseQuestions, defaults)).toBe("quick");
    expect(inferQuizMode(mouseQuestions, { ...defaults, handedness: "left" })).toBe("personalized");
    expect(inferQuizMode(mouseQuestions, { ...defaults, "button-needs": ["many"] })).toBe("expert");
  });

  it("never goes below the mode that was taken, and ignores an invalid one", () => {
    expect(inferQuizMode(mouseQuestions, defaults, "expert")).toBe("expert");
    expect(inferQuizMode(mouseQuestions, { "button-needs": ["many"] }, "quick")).toBe("expert");
    expect(inferQuizMode(mouseQuestions, defaults, "bogus")).toBe("quick");
  });
});

describe("countQuestions and formatAnswer", () => {
  it("marks counts with conditional questions as a maximum", () => {
    expect(countQuestions(mouseQuestions, "quick")).toEqual({ count: 4, isMaximum: false });
    expect(countQuestions(mouseQuestions, "personalized")).toEqual({ count: 7, isMaximum: false });
    expect(countQuestions(mouseQuestions, "expert")).toEqual({ count: 10, isMaximum: true });
  });

  it("uses option titles", () => {
    const weight = mouseQuestions.find((q) => q.id === "weight-preference")!;
    expect(formatAnswer(weight, ["light", "heavy"])).toBe("Light, Heavy");
    expect(formatAnswer(weight, undefined)).toBe("");
  });
});

describe("unfinished quiz storage", () => {
  const quiz: SavedQuiz = {
    mode: "quick",
    questionId: "grip-style",
    answers: { "hand-size": "small" },
    skippedQuestions: [],
  };
  const KEY = "gearmatch:quiz:mouse";
  const patch = (change: object) =>
    localStorage.setItem(KEY, JSON.stringify({ ...JSON.parse(localStorage.getItem(KEY)!), ...change }));

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it("round-trips per category", () => {
    saveQuiz("mouse", quiz);
    expect(loadQuiz("mouse", mouseQuestions)).toEqual(quiz);
    expect(loadQuiz("keyboard", keyboardQuestions)).toBeNull();
    clearQuiz("mouse");
    expect(loadQuiz("mouse", mouseQuestions)).toBeNull();
  });

  it.each([
    ["another version", { version: 99 }],
    ["an unknown mode", { mode: "turbo" }],
    ["an expired save", { savedAt: 0 }],
    ["no valid answers", { answers: { "hand-size": "huge" } }],
  ])("ignores %s", (_name, change) => {
    saveQuiz("mouse", quiz);
    patch(change);
    expect(loadQuiz("mouse", mouseQuestions)).toBeNull();
  });

  it("ignores broken JSON", () => {
    localStorage.setItem(KEY, "{oops");
    expect(loadQuiz("mouse", mouseQuestions)).toBeNull();
  });

  it("survives unavailable storage", () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("denied");
      });
    }
    expect(() => saveQuiz("mouse", quiz)).not.toThrow();
    expect(loadQuiz("mouse", mouseQuestions)).toBeNull();
    expect(() => clearQuiz("mouse")).not.toThrow();
  });
});
