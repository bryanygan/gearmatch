import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import LoadoutPageWrapper from "@/components/loadout/LoadoutPageWrapper";
import { CURATED_LOADOUTS } from "@/data/curated-loadouts";
import keyboards from "@/data/products/keyboards.json";
import mice from "@/data/products/mice.json";
import { loadSavedLoadout } from "@/lib/loadout-storage";

vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
vi.stubGlobal("IntersectionObserver", class { observe() {} unobserve() {} disconnect() {} });

// Use the first two visible rows in the default price sort.
const price = (p: typeof mice[number]) => p.price_range_usd[1] ? p.price_range_usd[0] + p.price_range_usd[1] : Infinity;
const [first, second] = [...mice].sort((a, b) => price(a) - price(b));
const mine = first.id;
const shared = keyboards[0].id;
const curated = CURATED_LOADOUTS[0];

const save = (id: string) =>
  localStorage.setItem("gearmatch_loadout", JSON.stringify({
    items: [{ productId: id, category: "mouse", addedAt: 1 }],
  }));
const savedIds = () => [...(loadSavedLoadout()?.items.keys() ?? [])];

const Search = () => <output data-testid="search">{useLocation().search}</output>;
const open = (search: string) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/loadout${search}`]}>
        <LoadoutPageWrapper />
        <Search />
      </MemoryRouter>
    </QueryClientProvider>
  );
const banner = () => screen.queryByRole("region", { name: "Loadout preview" });

describe("opening a linked loadout", () => {
  beforeEach(() => localStorage.clear());

  it("previews shared items without saving them, then keeps the user's own", async () => {
    save(mine);
    open(`?items=${shared}`);
    expect(banner()).toHaveTextContent("1 item");
    // Changes during the preview are not saved either
    fireEvent.click(await screen.findByRole("button", { name: `Add ${second.name} to loadout` }));
    expect(savedIds()).toEqual([mine]);

    fireEvent.click(screen.getByRole("button", { name: "Keep mine" }));
    expect(banner()).toBeNull();
    expect(savedIds()).toEqual([mine]);
    expect(screen.getByRole("button", { name: `Remove ${first.name} from loadout` })).toBeInTheDocument();
    expect(screen.getByTestId("search")).toBeEmptyDOMElement();
  });

  it("saves the shared items once the user replaces theirs", async () => {
    save(mine);
    open(`?items=${shared}`);
    await waitFor(() => expect(screen.getByRole("button", { name: "Replace mine" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Replace mine" }));
    expect(savedIds()).toEqual([shared]);
    expect(screen.getByTestId("search")).toBeEmptyDOMElement();
  });

  it("asks before a curated loadout replaces saved items", async () => {
    save(mine);
    open(`?loadout=${curated.id}`);
    expect(banner()).toBeInTheDocument();
    expect(savedIds()).toEqual([mine]);
    await waitFor(() => expect(screen.getByRole("button", { name: "Replace mine" })).toBeEnabled());
    fireEvent.click(screen.getByRole("button", { name: "Replace mine" }));
    expect(savedIds()).toEqual(curated.items.map((i) => i.productId));
  });

  it.each(["outdated", "x".repeat(129), ""])("protects saved items from an unavailable link (%s)", async (ids) => {
    save(mine);
    open(`?items=${ids}`);
    const replace = screen.getByRole("button", { name: "Replace mine" });
    expect(replace).toBeDisabled();
    await screen.findByText(/The linked items are unavailable/);
    expect(replace).toBeDisabled();
    fireEvent.click(replace);
    expect(savedIds()).toEqual([mine]);
  });

  it("explains partial links and preserves the preview on a failed write", async () => {
    save(mine);
    const link = `?items=outdated,${shared}`;
    open(link);
    await screen.findByText(/Some linked items are unavailable/);
    const replace = screen.getByRole("button", { name: "Replace mine" });
    await waitFor(() => expect(replace).toBeEnabled());
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => {
      throw new Error("quota");
    });
    fireEvent.click(replace);
    write.mockRestore();
    expect(screen.getByText(/Couldn't save your loadout/)).toBeInTheDocument();
    expect(savedIds()).toEqual([mine]);
    expect(screen.getByTestId("search")).toHaveTextContent(link);
    fireEvent.click(replace);
    expect(savedIds()).toEqual([shared]);
    expect(loadSavedLoadout()?.items.get(shared)?.category).toBe("keyboard");
    expect(banner()).toBeNull();
  });

  it("clears stale URL params when loading a curated loadout so later edits persist on refresh", async () => {
    const { unmount } = open("?items=outdated");
    await screen.findByText(/The linked items are unavailable/);
    fireEvent.click(screen.getAllByRole("button", { name: "Load Loadout" })[0]);
    expect(screen.getByTestId("search").textContent).toBe("");
    expect(screen.queryByText(/The linked items are unavailable/)).toBeNull();
    const curatedIds = curated.items.map((item) => item.productId);
    await waitFor(() => expect(savedIds()).toEqual(curatedIds));

    // Adding an item after loading a curated loadout persists without reverting on reload
    fireEvent.click(await screen.findByRole("button", { name: `Add ${second.name} to loadout` }));
    await waitFor(() => expect(savedIds()).toEqual([...curatedIds, second.id]));
    unmount();

    const edited = open("");
    expect(banner()).toBeNull();
    expect(savedIds()).toEqual([...curatedIds, second.id]);

    // Clearing after loading a curated loadout stays empty on reload
    fireEvent.click(screen.getByRole("button", { name: /View Loadout/i }));
    fireEvent.click(await screen.findByRole("button", { name: "Clear" }));
    fireEvent.click(await screen.findByRole("button", { name: "Clear All" }));
    await waitFor(() => expect(savedIds()).toEqual([]));
    edited.unmount();

    open("");
    expect(banner()).toBeNull();
    expect(savedIds()).toEqual([]);
  });

  it("ignores trailing empty segments in ?items= links", async () => {
    open(`?items=${shared},`);
    await waitFor(() => expect(savedIds()).toEqual([shared]));
    expect(screen.queryByText(/Some linked items are unavailable/)).toBeNull();
  });

  it("renders 24 mobile products at a time and resets on category change", async () => {
    open("");
    const more = await screen.findByRole("button", { name: /Show more/ });
    const rows = () => screen.getAllByRole("button", { name: /^Add .* to loadout$/ });
    expect(rows()).toHaveLength(24);
    fireEvent.click(more);
    expect(rows()).toHaveLength(48);
    fireEvent.mouseDown(screen.getAllByRole("tab")[1], { button: 0 });
    expect(screen.getAllByRole("tab")[1]).toHaveAttribute("aria-selected", "true");
    await waitFor(() => expect(rows()).toHaveLength(24));
  });

  it("does not ask when nothing would be lost", async () => {
    open(`?items=${shared}`);
    expect(banner()).toBeNull();
    await waitFor(() => expect(savedIds()).toEqual([shared]));
  });

  it("does not ask when the link matches the saved loadout or is unknown", () => {
    save(mine);
    open(`?items=${mine}`).unmount();
    expect(savedIds()).toEqual([mine]);
    open("?loadout=missing");
    expect(banner()).toBeNull();
    expect(savedIds()).toEqual([mine]);
  });
});
