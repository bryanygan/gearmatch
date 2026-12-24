import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { toast } from "sonner";
import LoadoutPageWrapper from "@/components/loadout/LoadoutPageWrapper";
import LoadoutSummary from "@/components/loadout/LoadoutSummary";
import ProductListPanel from "@/components/loadout/ProductListPanel";
import { getMouseProducts } from "@/data/products";
import mice from "@/data/products/mice.json";
import { loadSavedLoadout } from "@/lib/loadout-storage";
import {
  decodeLoadoutUrl, encodeLoadoutUrl, loadoutLink, MAX_LOADOUT_ITEMS, parseLoadoutLink,
} from "@/utils/loadout-url";

vi.mock("@/data/products", { spy: true });
vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn(), warning: vi.fn() } }));
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });

const item = { productId: mice[0].id, category: "mouse" as const, addedAt: 1 };
const items = Array.from({ length: MAX_LOADOUT_ITEMS + 1 }, (_, i) => ({ ...item, productId: "p" + i }));

beforeEach(() => {
  localStorage.clear();
  vi.mocked(getMouseProducts).mockReset();
});
afterEach(() => vi.clearAllMocks());

it("canonicalizes and deduplicates before applying the same limit in both directions", () => {
  const repeated = [items[0], ...items];
  const link = loadoutLink(repeated);
  expect(link.truncated).toBe(true);
  const expected = items.slice(0, MAX_LOADOUT_ITEMS).map((i) => i.productId);
  const encoded = new URL(encodeLoadoutUrl(repeated), "https://gearmatch.app");
  expect(decodeLoadoutUrl(encoded.searchParams)).toEqual(expected);
  const params = new URLSearchParams({ items: repeated.map((i) => i.productId).join(",") });
  expect(parseLoadoutLink(params)).toMatchObject({ ids: expected, truncated: true });
  expect(decodeLoadoutUrl(new URLSearchParams("items=sony_ult_wear,sony_ult_wear_wireless")))
    .toEqual(["sony_ult_wear_wireless"]);
});

it("keeps only documented fields and repairs invalid timestamps", () => {
  const start = Date.now();
  localStorage.setItem("gearmatch_loadout", JSON.stringify({
    items: [{ ...item, addedAt: "never", other: "unexpected" }],
  }));
  const saved = loadSavedLoadout()?.items.get(item.productId);
  expect(saved).toEqual({ ...item, addedAt: expect.any(Number) });
  expect(saved!.addedAt).toBeGreaterThanOrEqual(start);
});

it("keeps unresolved items during a catalog failure and recovers prices on retry", async () => {
  vi.mocked(getMouseProducts).mockRejectedValueOnce(new Error("offline"));
  localStorage.setItem("gearmatch_loadout", JSON.stringify({ items: [item] }));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <LoadoutPageWrapper />
      </MemoryRouter>
    </QueryClientProvider>
  );
  await screen.findByText("Couldn't load products for this category.");
  expect(screen.getByText("Price unavailable")).toBeInTheDocument();
  expect(screen.queryByText("Loading prices…")).toBeNull();
  expect(loadSavedLoadout()?.items.size).toBe(1);
  fireEvent.click(screen.getByRole("button", { name: "Retry" }));
  await screen.findByRole("button", { name: /Show more/ });
  await waitFor(() => expect(screen.queryByText("Price unavailable")).toBeNull());
  expect(loadSavedLoadout()?.items.has(item.productId)).toBe(true);
});

it("can retry a refused automatic save without changing the selection", async () => {
  const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("quota");
  });
  try {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MemoryRouter initialEntries={[`/loadout?items=${item.productId}`]}>
          <LoadoutPageWrapper />
        </MemoryRouter>
      </QueryClientProvider>
    );
    await screen.findByRole("button", { name: "Retry save" });
  } finally {
    write.mockRestore();
  }
  fireEvent.click(screen.getByRole("button", { name: "Retry save" }));
  expect(loadSavedLoadout()?.items.has(item.productId)).toBe(true);
  expect(screen.queryByText(/Couldn't save your loadout/)).toBeNull();
});

it("distinguishes a successfully loaded empty category", async () => {
  vi.mocked(getMouseProducts).mockResolvedValueOnce([]);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ProductListPanel category="mouse" selectedProductIds={new Set()} onToggleItem={vi.fn()} />
    </QueryClientProvider>
  );
  expect(screen.getByText("Loading…")).toBeInTheDocument();
  await screen.findByText("No products available in this category.");
  expect(screen.queryByRole("alert")).toBeNull();
});

function renderSummary(selection: typeof item[]) {
  render(
    <LoadoutSummary
      itemsByCategory={{ mouse: selection, keyboard: [], monitor: [], audio: [] }}
      productMap={new Map()}
      totalPriceLabel="Price unavailable"
      itemCount={selection.length}
      onRemoveItem={vi.fn()}
      onClearAll={vi.fn()}
      loadoutItems={new Map(selection.map((i) => [i.productId, i]))}
    />
  );
  fireEvent.click(screen.getByRole("button", { name: "Share" }));
}

it("never reports success when the fallback copy fails", async () => {
  Object.defineProperty(document, "execCommand", { configurable: true, value: () => false });
  try {
    renderSummary([item]);
    await waitFor(() => expect(toast.error).toHaveBeenCalledOnce());
    expect(toast.success).not.toHaveBeenCalled();
    expect(document.querySelector("textarea")).toBeNull();
  } finally {
    Reflect.deleteProperty(document, "execCommand");
  }
});

it("warns when copying a truncated link", async () => {
  Object.defineProperty(document, "execCommand", { configurable: true, value: () => true });
  try {
    renderSummary(items);
    await waitFor(() => expect(toast.warning).toHaveBeenCalledWith(expect.stringContaining("first 50")));
  } finally {
    Reflect.deleteProperty(document, "execCommand");
  }
});
