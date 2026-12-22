import { act, render, renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import headers from "../../public/_headers?raw";
import sitemap from "../../public/sitemap.xml?raw";
import RouteMeta from "@/components/RouteMeta";
import keyboards from "@/data/products/keyboards.json";
import { useLoadoutState } from "@/hooks/useLoadoutState";
import { budgetMatchRule, formFactorRule } from "@/lib/scoring/keyboard-rules";
import type { KeyboardQuizAnswers } from "@/lib/scoring/types";
import type { KeyboardProduct } from "@/types/products";

const keyboard = keyboards[0] as unknown as KeyboardProduct;

describe("loadouts with removed products", () => {
  beforeEach(() => localStorage.clear());

  it("drops unknown IDs from a shared link and keeps the real ones", async () => {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLoadoutState(["bose_qc_headphones", keyboard.id]), { wrapper });
    expect(result.current.itemCount).toBe(2);
    await waitFor(() => expect(result.current.itemCount).toBe(1));
    expect(result.current.loadoutItems.get(keyboard.id)?.category).toBe("keyboard");
    act(() => result.current.clearAll());
  });
});

describe("keyboard scoring", () => {
  it("does not treat an unknown price as within budget", () => {
    const answers = { budget: ["budget"] } as unknown as KeyboardQuizAnswers;
    const result = budgetMatchRule.evaluate(answers, { ...keyboard, price_range_usd: [0, 0] });
    expect(result.points).toBe(5);
    expect(result.concern).toContain("Price not available");
  });

  it("treats 96% as close to 75%, not a perfect match", () => {
    const answers = { "form-factor": ["75-percent"] } as unknown as KeyboardQuizAnswers;
    const product = {
      ...keyboard,
      core_attributes: { ...keyboard.core_attributes, keyboard_form_factor: "96_percent" as const },
    };
    expect(formFactorRule.evaluate(answers, product).points).toBe(14);
  });
});

describe("page metadata", () => {
  const robots = () => document.head.querySelector('meta[name="robots"]')?.getAttribute("content");
  const canonical = () => document.head.querySelector('link[rel="canonical"]')?.getAttribute("href");
  const visit = (path: string) =>
    render(<MemoryRouter initialEntries={[path]}><RouteMeta /></MemoryRouter>).unmount();

  it("indexes every sitemap page under its own canonical URL", () => {
    const urls = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map((m) => m[1]);
    expect(urls.length).toBeGreaterThan(10);
    for (const url of urls) {
      visit(new URL(url).pathname);
      expect(robots(), url).toBe("index, follow");
      expect(canonical()).toBe(url);
    }
  });

  it("keeps results and unknown pages out of search", () => {
    visit("/quiz/mouse/results?wireless=wireless");
    expect(robots()).toBe("noindex");
    visit("/nope");
    expect(robots()).toBe("noindex");
  });
});

it("sends the content security policy with every page", () => {
  const [path, ...rules] = headers.trim().split(/\r?\n/);
  expect(path).toBe("/*");
  expect(rules.filter((r) => r.trim().startsWith("Content-Security-Policy:"))).toHaveLength(1);
});
