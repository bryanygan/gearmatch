import { act, fireEvent, render, screen, within } from "@testing-library/react";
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

  it("keeps the Amazon label for a product listing", () => {
    renderCard({ scoredProduct: scored({ product_url: DP_URL }) });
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

    fireEvent.click(screen.getAllByRole("button", { name: "Add to comparison" })[0]);
    expect(screen.getAllByRole("button", { name: "Remove from comparison" })).toHaveLength(1);
    fireEvent.click(screen.getAllByRole("button", { name: "I own this product" })[0]);

    expect(screen.queryByRole("heading", { level: 3, name })).toBeNull();
    expect(screen.queryByRole("button", { name: "Remove from comparison" })).toBeNull();
    expect(excluded()).toBeTruthy();
    expect(await screen.findAllByText(/removed from your results/)).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("heading", { level: 3, name })).toBeInTheDocument();
    expect(excluded()).toBeNull();
  });

  it("keeps later exclusions when an earlier one is undone", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS}`);
    await screen.findAllByRole("heading", { level: 3 });
    fireEvent.click(screen.getAllByRole("button", { name: "I own this product" })[0]);
    const first = excluded()!;
    fireEvent.click(screen.getAllByRole("button", { name: "I own this product" })[0]);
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
    fireEvent.click(screen.getAllByRole("button", { name: "I own this product" })[0]);
    expect(excluded()).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 }).length).toBeGreaterThan(0);
  });

  it("announces whether the filtered-out products are shown", async () => {
    renderPage(`/quiz/mouse/results?${ANSWERS.replace("either", "wireless")}`);
    const toggle = await screen.findByRole("button", { name: /outside your filters/ });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
  });
});
