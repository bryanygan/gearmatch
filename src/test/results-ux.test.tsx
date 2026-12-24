import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Toaster } from "@/components/ui/sonner";
import ProductListItem from "@/components/loadout/ProductListItem";
import CompareModal from "@/components/results/CompareModal";
import RecommendationCard from "@/components/results/RecommendationCard";
import ScoreBreakdown from "@/components/results/ScoreBreakdown";
import { SCORE_RULE_HELP } from "@/components/results/score-rules";
import { loadSavedLoadout } from "@/lib/loadout-storage";
import mice from "@/data/products/mice.json";
import { audioRules } from "@/lib/scoring/audio-rules";
import { keyboardRules } from "@/lib/scoring/keyboard-rules";
import { monitorRules } from "@/lib/scoring/monitor-rules";
import { mouseRules } from "@/lib/scoring/mouse-rules";
import MouseResults from "@/pages/MouseResults";
import type { MouseProduct } from "@/types/products";

const mouse = mice[0] as unknown as MouseProduct;
const DP_URL = "https://www.amazon.com/dp/B000000000?tag=gearmatch-20";
const SEARCH_URL = "https://www.amazon.com/s?k=some+mouse&tag=gearmatch-20";

const scored = (overrides: Partial<MouseProduct> = {}) => ({
  product: { ...mouse, ...overrides },
  score: 90,
  breakdown: {},
  matchReasons: [],
  concerns: [],
});

beforeEach(() => localStorage.clear());
afterEach(() => act(() => { toast.dismiss(); }));

describe("CompareModal best price", () => {
  const bestPrice = (a: [number, number], b: [number, number]) => {
    const products = [
      { ...mouse, id: "a", price_range_usd: a },
      { ...mouse, id: "b", price_range_usd: b },
    ];
    render(<CompareModal products={products} scores={[90, 80]} open onClose={() => {}} />);
    const cells = [...screen.getByText("Price").parentElement!.children].slice(1);
    return cells.findIndex((cell) => cell.className.includes("text-green-600"));
  };

  it("does not read a range as one large number", () => {
    expect(bestPrice([50, 80], [100, 100])).toBe(0);
  });

  it("uses the high end when the low ends are equal", () => {
    expect(bestPrice([50, 80], [50, 60])).toBe(1);
  });

  it("marks nothing for equal or unknown prices", () => {
    expect(bestPrice([50, 80], [50, 80])).toBe(-1);
  });

  it("marks nothing when one price is unknown", () => {
    expect(bestPrice([0, 0], [50, 80])).toBe(-1);
  });
});

describe("ScoreBreakdown", () => {
  it("explains every scoring rule", () => {
    const names = [...mouseRules, ...audioRules, ...keyboardRules, ...monitorRules].map((r) => r.name);
    expect(names.filter((name) => !SCORE_RULE_HELP[name])).toEqual([]);
  });

  it("offers the explanation next to the rule", () => {
    render(
      <ScoreBreakdown
        accentColor="primary"
        score={80}
        breakdown={{ "Grip Fit": { score: 8, maxScore: 10, weight: 0.2, details: "Fits" } }}
      />
    );
    const toggle = screen.getByRole("button", { name: "Score breakdown" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    fireEvent.click(screen.getByRole("button", { name: "About Grip Fit" }));
    expect(screen.getByRole("tooltip")).toHaveTextContent(SCORE_RULE_HELP["Grip Fit"]);
  });
});

describe("ScoreBreakdown arithmetic", () => {
  const open = (score: number) => {
    render(
      <ScoreBreakdown
        accentColor="primary"
        score={score}
        breakdown={{
          "Grip Fit": { score: 20, maxScore: 20, weight: 0.75, details: "Fits" },
          "Budget Match": { score: 9, maxScore: 10, weight: 0.25, details: "Close" },
        }}
      />
    );
    fireEvent.click(screen.getByRole("button", { name: "Score breakdown" }));
  };

  it("shows each rule's share, and shares that add up to the total", () => {
    open(98);
    expect(screen.getByText("75.0 of 75.0%")).toBeInTheDocument();
    expect(screen.getByText("22.5 of 25.0%")).toBeInTheDocument();
    expect(screen.getByText("97.5%")).toBeInTheDocument();
    expect(screen.queryByText(/highest score/)).toBeNull();
  });

  it("explains a capped score", () => {
    open(97);
    expect(screen.getByText(/Shown as 97%/)).toBeInTheDocument();
  });
});

describe("CompareModal semantics", () => {
  it("is a described table with readable values", () => {
    const unpriced = { ...mouse, id: "b", name: "Other", price_range_usd: [0, 0] as [number, number] };
    unpriced.core_attributes = {
      ...mouse.core_attributes, mouse_grip_fit: ["fingertip", "palm"], mouse_sensor_class: "budget_ok",
    };
    render(<CompareModal products={[mouse, unpriced]} scores={[90, 80]} open onClose={() => {}} />);
    expect(screen.getByRole("dialog")).toHaveAccessibleDescription(/compared with Other/);
    expect(screen.getByRole("columnheader", { name: /Other/ })).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /^Grip/ })).getByText("Fingertip, Palm")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /^Sensor/ })).getByText("Budget")).toBeInTheDocument();
    expect(within(screen.getByRole("row", { name: /^Price/ })).getByText("Price unavailable")).toBeInTheDocument();
  });
});

describe("RecommendationCard", () => {
  const renderCard = (props: Partial<React.ComponentProps<typeof RecommendationCard>> = {}) =>
    render(
      <MemoryRouter>
        <RecommendationCard scoredProduct={scored()} rank={1} isTopPick={false} accentColor="primary" {...props} />
      </MemoryRouter>
    );

  it("can be compared in list view and discloses the affiliate link", () => {
    const onCompareToggle = vi.fn();
    renderCard({ compact: true, onCompareToggle, scoredProduct: scored({ product_url: DP_URL }) });
    const compare = screen.getByRole("button", { name: `Compare ${mouse.name}` });
    expect(compare).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(compare);
    expect(onCompareToggle).toHaveBeenCalledOnce();
    expect(screen.getByText("Affiliate link")).toBeInTheDocument();
  });

  it.each([true, false])("says when a link only searches Amazon (compact: %s)", (compact) => {
    renderCard({ compact, scoredProduct: scored({ product_url: SEARCH_URL }) });
    expect(screen.getByRole("link", { name: `Search Amazon for ${mouse.name}` })).toHaveTextContent("Search Amazon");
  });

  it("tries the fallback photo, then shows an icon", () => {
    const { container } = renderCard({
      scoredProduct: scored({ image_url: "https://a.test/1.jpg", image_url_fallback: "https://a.test/2.jpg" }),
    });
    const photo = () => container.querySelector("img");
    expect(photo()).toHaveAttribute("loading", "lazy");
    fireEvent.error(photo()!);
    expect(photo()).toHaveAttribute("src", "https://a.test/2.jpg");
    fireEvent.error(photo()!);
    expect(photo()).toBeNull();
  });

  it.each([true, false])("offers every action by product name (compact: %s)", (compact) => {
    renderCard({ compact, isTopPick: true, onExclude: vi.fn(), onCompareToggle: vi.fn(), compareDisabled: true });
    for (const name of [
      `I own ${mouse.name}`, `Find similar products to ${mouse.name}`,
      `Add to loadout: ${mouse.name}`, `Compare ${mouse.name} (max 2)`,
    ]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /^Compare/ })).toBeDisabled();
    expect(screen.getByRole("heading", { level: 3, name: mouse.name })).toBeInTheDocument();
  });

  it.each([true, false])("keeps the Amazon label for a product listing (compact: %s)", (compact) => {
    renderCard({ compact, scoredProduct: scored({ product_url: DP_URL }) });
    expect(screen.getByRole("link", { name: `View ${mouse.name} on Amazon` })).toHaveTextContent(/^Amazon$/);
  });

  it("adds to the saved loadout without dropping other items", () => {
    localStorage.setItem("gearmatch_loadout", JSON.stringify({
      items: [{ productId: "other", category: "audio", addedAt: 1 }],
    }));
    renderCard();
    fireEvent.click(screen.getByRole("button", { name: /Add to loadout/ }));
    fireEvent.click(screen.getByRole("button", { name: /Add to loadout/ }));
    expect([...loadSavedLoadout()!.items.keys()]).toEqual(["other", mouse.id]);
  });
});

it("discloses affiliate links on loadout rows", () => {
  render(
    <ProductListItem
      product={{ ...mouse, product_url: SEARCH_URL }}
      isSelected={false}
      accentColor="#fff"
      onToggle={() => {}}
    />
  );
  expect(screen.getByRole("link", { name: `Search Amazon for ${mouse.name} (affiliate link)` })).toHaveTextContent("Search Amazon");
  expect(screen.getByText("(affiliate)")).toBeInTheDocument();
});

describe("results page", () => {
  const ANSWERS = "hand-size=medium&grip-style=claw&weight-preference=light&wireless=either&primary-use=precision";
  const Search = () => <output data-testid="search">{useLocation().search}</output>;
  const excluded = () => new URLSearchParams(screen.getByTestId("search").textContent!).get("exclude");
  const renderPage = (entry: string | { pathname: string; state: unknown }) =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <Toaster />
        <MemoryRouter initialEntries={[entry]}>
          <MouseResults />
          <Search />
        </MemoryRouter>
      </QueryClientProvider>
    );

  it("removes an owned product from the page, URL and comparison, and can undo it", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    const name = (await screen.findAllByRole("heading", { level: 3 }))[0].textContent!;
    expect(screen.getByRole("main")).toHaveTextContent("As an Amazon Associate");

    fireEvent.click(screen.getAllByRole("button", { name: /^Compare / })[0]);
    expect(screen.getAllByRole("button", { pressed: true, name: /^Compare / })).toHaveLength(1);
    expect(screen.getByText(/1 of 2/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /^I own / })[0]);

    expect(screen.queryByRole("heading", { level: 3, name })).toBeNull();
    expect(screen.queryByRole("button", { pressed: true, name: /^Compare / })).toBeNull();
    expect(screen.queryByText(/1 of 2/)).toBeNull();
    expect(excluded()).toBeTruthy();
    expect(await screen.findAllByText(/removed from your results/)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
    expect(excluded()).toBeNull();
  });

  it("keeps later exclusions when an earlier one is undone", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    await screen.findAllByRole("heading", { level: 3 });
    fireEvent.click(screen.getAllByRole("button", { name: /^I own / })[0]);
    const first = excluded()!;
    fireEvent.click(screen.getAllByRole("button", { name: /^I own / })[0]);
    const second = excluded()!.split(",")[1];
    const firstName = mice.find((m) => m.id === first)!.name;
    const firstToast = (await screen.findByText(`${firstName} removed from your results`)).closest("li")!;
    fireEvent.click(within(firstToast).getByText("Undo"));
    expect(excluded()).toBe(second);
  });

  it("still finds answers kept in navigation state after an exclusion", async () => {
    const answers = {
      "hand-size": "medium", "grip-style": ["claw"], "weight-preference": ["light"],
      wireless: "either", "primary-use": ["precision"],
    };
    renderPage({ pathname: "/quiz/mouse/results", state: { answers } });
    await screen.findAllByRole("heading", { level: 3 });
    fireEvent.click(screen.getAllByRole("button", { name: /^I own / })[0]);
    expect(excluded()).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 }).length).toBeGreaterThan(0);
  });

  it("fills the top picks again when all of them are owned", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    const picks = () => screen.getAllByText(/^(Best Match|#\d Pick)$/);
    await screen.findByText("Best Match");
    const before = screen.getAllByRole("heading", { level: 3 }).slice(0, 3).map((h) => h.textContent);
    for (let i = 0; i < 3; i++) fireEvent.click(screen.getAllByRole("button", { name: /^I own / })[0]);
    expect(picks()).toHaveLength(3);
    for (const name of before) expect(screen.queryByRole("heading", { level: 3, name: name! })).toBeNull();
  });

  it("orders headings without skipping a level", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    await screen.findByText("Best Match");
    const levels = screen.getAllByRole("heading").map((h) => Number(h.tagName[1]));
    expect(levels[0]).toBe(1);
    levels.slice(1).forEach((level, i) => expect(level - levels[i]).toBeLessThanOrEqual(1));
  });

  it("returns focus to the button that completed a comparison", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    await screen.findByText("Best Match");
    fireEvent.click(screen.getAllByRole("button", { name: /^Compare / })[0]);
    const second = screen.getAllByRole("button", { name: /^Compare / })[1];
    second.focus();
    fireEvent.click(second);
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(second).toHaveFocus());
  });

  it("shows budget, handedness and the source of a similar search", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}&budget=mid-range&handedness=right&similar=${mouse.id}`);
    await screen.findByText("Best Match");
    expect(screen.getByRole("button", { name: "$50-100" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Right-handed" })).toBeInTheDocument();
    expect(screen.getByText(/^Similar to/)).toHaveTextContent(`Similar to ${mouse.name}`);
  });

  it("explains why an incomplete link opens the quiz", async () => {
    renderPage("/quiz/mouse/results?hand-size=medium");
    expect(await screen.findByText(/missing some answers/)).toBeInTheDocument();
  });

  it("announces whether the filtered-out products are shown", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS.replace("either", "wireless")}`);
    const toggle = await screen.findByRole("button", { name: /outside your filters/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
