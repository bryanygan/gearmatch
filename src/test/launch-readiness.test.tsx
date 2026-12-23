import { cleanResultParams } from "@/lib/quiz/results";
import { diagnosticEvent } from "@/instrument";
import { loadoutAliases } from "@/utils/loadout-url";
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

  it("restores renamed products once even if both IDs were shared", async () => {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const ids = [...loadoutAliases.keys(), ...loadoutAliases.values()];
    const { result } = renderHook(() => useLoadoutState(ids), { wrapper });
    await waitFor(() => expect(result.current.productMap.size).toBeGreaterThan(2300));
    expect([...result.current.loadoutItems.keys()]).toEqual([...loadoutAliases.values()]);
    expect(result.current.getShareUrl()).toContain("asus_tuf_vg259qm");
  });

  it("migrates saved IDs and labels missing and partial prices", async () => {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const unknown = keyboards.find((k) => !k.price_range_usd[1])!;
    localStorage.setItem("gearmatch_loadout", JSON.stringify({
      items: [{ productId: "sony_ult_wear", category: "audio" }],
    }));
    const { result } = renderHook(() => useLoadoutState(), { wrapper });
    await waitFor(() => expect(result.current.productMap.size).toBeGreaterThan(2300));
    expect(result.current.loadoutItems.get("sony_ult_wear_wireless")?.productId).toBe("sony_ult_wear_wireless");
    act(() => {
      result.current.clearAll();
      result.current.addItem(unknown.id, "keyboard");
    });
    expect(result.current.totalPriceLabel).toBe("Price unavailable");
    act(() => result.current.addItem(keyboard.id, "keyboard"));
    expect(result.current.totalPriceLabel).toMatch(/^Subtotal \$/);
  });

  it("drops unknown IDs from a shared link and keeps the real ones", async () => {
    const client = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => useLoadoutState(["removed_product", keyboard.id]), { wrapper });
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

  it("recognizes gaps between selected price bands in either order", () => {
    for (const budget of [["premium", "budget"], ["budget", "premium"]]) {
      const result = budgetMatchRule.evaluate({ budget } as KeyboardQuizAnswers, {
        ...keyboard, price_range_usd: [114, 114],
      });
      expect(result.concern).toContain("between");
    }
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

describe("results link cleanup", () => {
  it("drops gaming preferences for office use without losing sharing options", () => {
    const params = new URLSearchParams("primary-use=office&hdr-needs=important&refresh-rate=high&mode=expert&exclude=abc");
    expect(cleanResultParams("monitor", params).toString()).toBe("primary-use=office&mode=expert&exclude=abc");
    params.set("primary-use", "office,gaming");
    expect(cleanResultParams("monitor", params).toString()).toBe(params.toString());
  });

  it("also respects conditional questions in other categories", () => {
    expect(cleanResultParams("audio", new URLSearchParams("form-factor=iem&noise-environment=noisy")).has("noise-environment")).toBe(false);
    expect(cleanResultParams("mouse", new URLSearchParams("primary-use=creative&gaming-genre=fps")).has("gaming-genre")).toBe(false);
    expect(cleanResultParams("keyboard", new URLSearchParams("form-factor=60-65-percent&media-controls=essential")).has("media-controls")).toBe(false);
  });
});

it("keeps URL parameters and free-form messages out of Sentry reports", () => {
  const url = "https://gearmatch.app/loadout?items=private#private";
  const event = diagnosticEvent({
    type: undefined,
    request: { url, headers: { Referer: url } },
    breadcrumbs: [{ message: url }],
    exception: { values: [{ type: "TypeError", value: url, stacktrace: { frames: [{ filename: url, lineno: 42 }] } }] },
  });
  expect(JSON.stringify(event)).not.toContain("private");
  expect(event.exception?.values?.[0].stacktrace?.frames?.[0].lineno).toBe(42);
});
