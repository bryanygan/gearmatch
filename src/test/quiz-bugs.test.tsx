import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QuizEngine } from "@/lib/quiz/engine";
import { audioQuestions, monitorQuestions, mouseQuestions } from "@/lib/quiz/questions";
import { makeQualityRule } from "@/lib/scoring/quality-rule";
import KeyboardQuiz from "@/pages/KeyboardQuiz";
import MouseQuiz from "@/pages/MouseQuiz";
import type { Product } from "@/types/products";

vi.mock("@/data/products", () => ({
  getMouseProducts: async () => [],
  getAudioProducts: async () => [],
  getKeyboardProducts: async () => [],
  getMonitorProducts: async () => [],
}));
vi.mock("@/hooks/use-prefetch-products", () => ({ usePrefetchProducts: () => {} }));

const ResultsProbe = () => <output data-testid="results">{useLocation().search}</output>;

const renderQuiz = (url: string) =>
  render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route path="/quiz/mouse" element={<MouseQuiz />} />
        <Route path="/quiz/keyboard" element={<KeyboardQuiz />} />
        <Route path="/quiz/:category/results" element={<ResultsProbe />} />
      </Routes>
    </MemoryRouter>
  );

const resultParams = () => new URLSearchParams(screen.getByTestId("results").textContent ?? "");

beforeEach(() => localStorage.clear());

describe("edit mode", () => {
  const url =
    "/quiz/mouse?edit=1&hand-size=small&grip-style=claw&wireless=wired&budget=any" +
    "&weight-preference=light,medium&primary-use=mixed" +
    "&shape-profile=any&gaming-genre=general&button-needs=standard&exclude=p1&utm_source=x";

  it("keeps a multi-select question that has a single saved answer", () => {
    renderQuiz(url);
    fireEvent.click(screen.getByRole("button", { name: /See My Matches/ }));
    expect(resultParams().get("grip-style")).toBe("claw");
    expect(resultParams().get("hand-size")).toBe("small");
  });

  it("does not make a quick-quiz user walk through every question", () => {
    renderQuiz(url);
    expect(screen.getAllByRole("button", { name: /^Edit answer/ })).toHaveLength(4);
    fireEvent.click(screen.getByRole("button", { name: /See My Matches/ }));
    expect(resultParams().has("handedness")).toBe(false);
  });

  it("asks only for the budget when editing a link from before that question", () => {
    renderQuiz(url.replace("&budget=any", ""));
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("What's your budget?");
    fireEvent.click(screen.getByRole("checkbox", { name: "Under $50" }));
    fireEvent.click(screen.getByRole("button", { name: /Review Answers/ }));
    fireEvent.click(screen.getByRole("button", { name: /See My Matches/ }));
    expect(resultParams().get("budget")).toBe("budget");
    expect(resultParams().get("hand-size")).toBe("small");
  });

  it("preserves an explicit right-handed preference when editing", () => {
    renderQuiz(url + "&handedness=right");
    fireEvent.click(screen.getByRole("button", { name: /See My Matches/ }));
    expect(resultParams().get("handedness")).toBe("right");
  });

  it("does not treat unrelated params as answers", () => {
    renderQuiz(url);
    fireEvent.click(screen.getByRole("button", { name: /See My Matches/ }));
    expect(resultParams().has("utm_source")).toBe(false);
    expect(resultParams().has("edit")).toBe(false);
    // Exclusions belong to the results page, so they survive the round trip.
    expect(resultParams().get("exclude")).toBe("p1");
  });
});

describe("exclusive options", () => {
  it("cannot combine 'no preference' with a specific option", () => {
    renderQuiz("/quiz/keyboard");
    fireEvent.click(screen.getByRole("button", { name: /Start Quiz/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Programming / Typing" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));
    fireEvent.click(screen.getByRole("checkbox", { name: "TKL (80%)" }));
    fireEvent.click(screen.getByRole("button", { name: /Continue/ }));

    const linear = screen.getByRole("checkbox", { name: "Linear" });
    const none = screen.getByRole("checkbox", { name: "No Preference" });
    fireEvent.click(linear);
    fireEvent.click(none);
    expect(linear).not.toBeChecked();
    expect(none).toBeChecked();
    fireEvent.click(linear);
    expect(linear).toBeChecked();
    expect(none).not.toBeChecked();
  });
});

describe("engine: answers that no longer apply", () => {
  it("drops the answer of a question hidden by a later change", () => {
    const engine = new QuizEngine(monitorQuestions, "personalized");
    engine.setAnswer("primary-use", ["gaming"]);
    engine.setAnswer("refresh-rate", "high");
    engine.setAnswer("primary-use", ["office"]);
    expect(engine.getFinalAnswers()).not.toHaveProperty("refresh-rate");
  });

  it("does not invent a default for a question that does not apply", () => {
    const engine = new QuizEngine(audioQuestions, "expert");
    engine.setAnswer("form-factor", ["iem"]);
    expect(engine.getFinalAnswers()).not.toHaveProperty("noise-environment");
  });

  it("ignores answers to questions outside the chosen mode", () => {
    const engine = new QuizEngine(mouseQuestions, "expert");
    engine.setAnswer("button-needs", ["mmo_grid"]);
    engine.setMode("quick");
    expect(engine.getFinalAnswers()["button-needs"]).toEqual(["standard"]);
  });

  it("restores the answer when the question applies again", () => {
    const engine = new QuizEngine(monitorQuestions, "personalized");
    engine.setAnswer("primary-use", ["gaming"]);
    engine.setAnswer("refresh-rate", "high");
    engine.setAnswer("primary-use", ["office"]);
    engine.setAnswer("primary-use", ["gaming"]);
    expect(engine.getFinalAnswers()["refresh-rate"]).toBe("high");
  });
});

describe("engine: other state bugs", () => {
  it("does not count a cleared multi-select as answered", () => {
    const engine = new QuizEngine(mouseQuestions, "quick");
    engine.setAnswer("grip-style", ["claw"]);
    engine.setAnswer("grip-style", []);
    expect(engine.getProgress().categories?.[0].completed).toBe(0);
    engine.setAnswer("weight-preference", []);
    expect(engine.getFinalAnswers()["weight-preference"]).toEqual(["light", "medium"]);
  });

  it("does not mutate the answers it was created with or has exported", () => {
    const initial = { wireless: "wired" as const };
    const engine = new QuizEngine(mouseQuestions, "quick", initial);
    const exported = engine.exportState();
    engine.setAnswer("wireless", "wireless");
    expect(initial.wireless).toBe("wired");
    expect(exported.answers.wireless).toBe("wired");
  });

  it("clamps an imported index that is out of range", () => {
    const engine = new QuizEngine(mouseQuestions, "quick");
    engine.importState({ currentQuestionIndex: 50 });
    expect(engine.getCurrentQuestion()?.id).toBe("budget");
  });
});

describe("quality rule", () => {
  it("rewards monitor value picks like every other category", () => {
    const monitor = (valuePick: boolean) =>
      ({
        category: "monitor",
        recommendation_tags: [],
        data_quality: { data_confidence: "low" },
        core_attributes: { availability_class: "hard", monitor_value_pick: valuePick },
      }) as unknown as Product;
    const rule = makeQualityRule();
    expect(rule.evaluate({}, monitor(true)).points).toBe(2);
    expect(rule.evaluate({}, monitor(false)).points).toBe(0);
  });
});
