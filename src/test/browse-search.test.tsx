import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation, useNavigate } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import NavbarV2 from "@/components/landing-v2/NavbarV2";
import { SearchBar } from "@/components/search/SearchBar";
import * as products from "@/data/products";
import audio from "@/data/products/audio.json";
import keyboards from "@/data/products/keyboards.json";
import mice from "@/data/products/mice.json";
import monitors from "@/data/products/monitors.json";
import { matchesConnection, matchesSearch } from "@/lib/browse";
import { supportsWired } from "@/lib/filtering/mouse-filters";
import ProductBrowseCard from "@/components/browse/ProductBrowseCard";
import BrowsePage from "@/pages/BrowsePage";
import type { AnyProduct } from "@/types/products";

vi.mock("@/data/products", { spy: true });

// jsdom lacks these; cmdk needs them
vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
Element.prototype.scrollIntoView = () => {};

const mouse = mice[0] as unknown as AnyProduct;
const monitor = monitors[0] as unknown as AnyProduct;

const Location = () => {
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <output data-testid="url">{pathname + search}</output>
      <button onClick={() => navigate(-1)}>history back</button>
    </>
  );
};
const url = () => screen.getByTestId("url").textContent;

const renderAt = (path: string, ui: React.ReactNode) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[path]}>
        {ui}
        <Location />
      </MemoryRouter>
    </QueryClientProvider>
  );

/** Holds back the mice until the returned functions are called. */
const pendingMice = () => {
  let resolve!: () => void;
  let reject!: () => void;
  vi.mocked(products.getMouseProducts).mockImplementationOnce(
    () => new Promise((res, rej) => {
      resolve = () => res(mice as never);
      reject = () => rej(new Error("offline"));
    })
  );
  return { resolve: () => act(async () => resolve()), reject: () => act(async () => reject()) };
};

// Braces matter: Vitest would call a returned mock as a cleanup function
beforeEach(() => { vi.mocked(products.getMouseProducts).mockReset(); });

// Runs first: the search index is kept for the rest of the module's lifetime
describe("SearchBar", () => {
  const openSearch = () => {
    renderAt("/", <><NavbarV2 /><SearchBar /></>);
    fireEvent.click(screen.getByRole("button", { name: "Search products" }));
    return screen.getByRole("dialog", { name: "Search products" });
  };

  it("reports a loading failure and recovers on retry", async () => {
    vi.mocked(products.getMouseProducts).mockRejectedValue(new Error("offline"));
    openSearch();
    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 4000 });
    expect(screen.getByText("Product data couldn't be loaded.")).toBeInTheDocument();

    const load = pendingMice();
    fireEvent.click(retry);
    await waitFor(() => expect(screen.queryByRole("button", { name: "Try again" })).toBeNull());

    // Typed before the index is ready, so it must run by itself afterwards
    fireEvent.change(screen.getByRole("combobox"), { target: { value: mouse.name } });
    expect(screen.getByText("Loading product data...")).toBeInTheDocument();
    await act(() => new Promise((r) => setTimeout(r, 200)));
    expect(screen.queryByRole("option")).toBeNull();
    await load.resolve();
    expect((await screen.findAllByRole("option"))[0]).toHaveTextContent(mouse.name);
  }, 10_000);

  it("hides stale results, limits pasted input and sends the selected product to Browse", async () => {
    openSearch();
    const input = screen.getByRole("combobox");
    expect(input).toHaveAttribute("maxlength", "100");
    fireEvent.change(input, { target: { value: "Superlight" } });
    await screen.findAllByRole("option");
    fireEvent.change(input, { target: { value: "x".repeat(120) } });
    expect(input).toHaveValue("x".repeat(100));
    expect(screen.queryByRole("option")).toBeNull();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(url()).toBe("/");
    fireEvent.change(input, { target: { value: "Superlight 2" } });
    const [selected] = await screen.findAllByRole("option");
    expect(selected).toHaveTextContent("Logitech G Pro X Superlight 2");
    fireEvent.click(selected);
    expect(url()).toBe("/browse?category=mouse&q=Logitech+G+Pro+X+Superlight+2");
  });

  it("finds products by tag and shows no unexplained percentage", async () => {
    const dialog = openSearch();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "wireless" } });
    await screen.findAllByRole("option");
    expect(dialog).not.toHaveTextContent("%");
  });
});

describe("connection filter", () => {
  it("never matches monitors", () => {
    expect(matchesConnection(monitor, "wired")).toBe(false);
    expect(matchesConnection(monitor, "wireless")).toBe(false);
    expect(matchesConnection(monitor, "all")).toBe(true);
  });

  it("includes dual-mode mice in both filters", () => {
    for (const p of mice as unknown as AnyProduct[]) {
      if (p.category !== "mouse") throw new Error("Unexpected category");
      expect(matchesConnection(p, "wired")).toBe(supportsWired(p));
      expect(matchesConnection(p, "wireless")).toBe(p.core_attributes.wireless);
    }
    for (const p of [...audio, ...keyboards] as unknown as AnyProduct[]) {
      expect(matchesConnection(p, "wired")).toBe(!matchesConnection(p, "wireless"));
    }
  });
});

it("matches search words in any order across name, brand and tags", () => {
  const product = { ...mouse, name: "Viper V3 Pro", brand: "Razer", recommendation_tags: ["competitive"] };
  expect(matchesSearch(product, "pro razer  COMPETITIVE")).toBe(true);
  expect(matchesSearch(product, "razer deathadder")).toBe(false);
});

it("reserves a thumbnail, tries the alternate photo and falls back to an icon", () => {
  render(<ProductBrowseCard product={{ ...mouse, image_url: "/a.jpg", image_url_fallback: "/b.jpg" }} />);
  const image = screen.getByRole("img", { name: mouse.name });
  expect(image).toHaveAttribute("loading", "lazy");
  fireEvent.error(image);
  expect(image).toHaveAttribute("src", "/b.jpg");
  fireEvent.error(image);
  expect(screen.getByRole("img", { name: "Product photo unavailable" })).toBeInTheDocument();
});

describe("BrowsePage", () => {
  const wiredCount = [...audio, ...keyboards].filter((p) => !p.core_attributes.wireless).length +
    (mice as unknown as Parameters<typeof supportsWired>[0][]).filter(supportsWired).length;
  const total = mice.length + audio.length + keyboards.length + monitors.length;

  it("shows an exact search selection first even when a variant is verified", async () => {
    const exact = { ...mouse, name: "Example Mouse", data_quality: { data_confidence: "low" } };
    const variant = { ...mouse, id: "variant", name: "Example Mouse Pro" };
    vi.mocked(products.getMouseProducts).mockResolvedValueOnce([variant, exact] as never);
    renderAt("/browse?category=mouse&q=Example+Mouse", <BrowsePage />);
    expect((await screen.findAllByRole("heading", { level: 3, name: /Example Mouse/ }))[0])
      .toHaveTextContent(/^Example Mouse$/);
  });

  it("restores filters from the URL and leaves monitors out of Wired", async () => {
    renderAt("/browse?connection=wired", <BrowsePage />);
    expect(await screen.findByText(`${wiredCount} products (filtered from ${total})`)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Wired" })).toHaveAttribute("aria-pressed", "true");
  });

  it("hides and ignores the connection filter for monitors", async () => {
    renderAt("/browse?category=monitor&connection=wired", <BrowsePage />);
    expect(await screen.findByText(`${monitors.length} products`)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Wired" })).toBeNull();
  });

  it("writes filters, sort and search to the URL, and goes back", async () => {
    renderAt("/browse", <BrowsePage />);
    fireEvent.click(screen.getByRole("button", { name: "Mice" }));
    expect(url()).toBe("/browse?category=mouse");
    fireEvent.change(screen.getByRole("combobox", { name: "Sort products" }), { target: { value: "name" } });
    expect(url()).toBe("/browse?category=mouse&sort=name");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "razer" } });
    await waitFor(() => expect(url()).toBe("/browse?category=mouse&sort=name&q=razer"));
    fireEvent.click(screen.getByText("history back"));
    expect(url()).toBe("/browse?category=mouse");
    expect(screen.getByRole("searchbox")).toHaveValue("");
    // The restored text must not be written over the page we went back to
    await act(() => new Promise((r) => setTimeout(r, 350)));
    expect(url()).toBe("/browse?category=mouse");
  });

  it("tells loading, failure and no matches apart", async () => {
    vi.mocked(products.getMouseProducts).mockRejectedValue(new Error("offline"));
    renderAt("/browse?category=mouse&q=zzzz", <BrowsePage />);
    expect(screen.getByText("Loading products…")).toBeInTheDocument();
    expect(screen.queryByText("No products match your filters.")).toBeNull();

    const retry = await screen.findByRole("button", { name: "Try again" }, { timeout: 4000 });
    expect(screen.queryByText("No products match your filters.")).toBeNull();

    vi.mocked(products.getMouseProducts).mockReset();
    fireEvent.click(retry);
    expect(await screen.findByText("No products match your filters.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByText(`${mice.length} products`)).toBeInTheDocument();
    expect(url()).toBe("/browse?category=mouse");
  }, 10_000);
});
