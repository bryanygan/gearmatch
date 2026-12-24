import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Crosshair, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import FooterV2 from "@/components/landing-v2/FooterV2";
import { usePageTitle } from "@/hooks/usePageTitle";
import { cn } from "@/lib/utils";
import { getMouseProducts, getAudioProducts, getKeyboardProducts, getMonitorProducts } from "@/data/products";
import ProductBrowseCard from "@/components/browse/ProductBrowseCard";
import {
  matchesConnection,
  matchesSearch,
  priceInRange,
  sortProducts,
  type ConnectionFilter,
  type PriceFilter,
  type SortOption,
} from "@/lib/browse";
import type { MouseProduct, AudioProduct, KeyboardProduct, MonitorProduct } from "@/types/products";

type Category = "all" | "mouse" | "audio" | "keyboard" | "monitor";

type AnyProduct = MouseProduct | AudioProduct | KeyboardProduct | MonitorProduct;

const PAGE_SIZE = 24;

const CATEGORY_LABELS: Record<Category, string> = {
  all: "All",
  mouse: "Mice",
  audio: "Audio",
  keyboard: "Keyboards",
  monitor: "Monitors",
};

const CATEGORY_NOUNS: Record<Exclude<Category, "all">, string> = {
  mouse: "mice",
  audio: "audio products",
  keyboard: "keyboards",
  monitor: "monitors",
};

const CONNECTIONS: ConnectionFilter[] = ["all", "wireless", "wired"];

const PRICE_LABELS: Record<PriceFilter, string> = {
  any: "Any",
  budget: "Budget",
  "mid-range": "Mid",
  premium: "Premium",
};

const SORT_LABELS: Record<SortOption, string> = {
  best: "Verified data first",
  "price-asc": "Price: Low to High",
  "price-desc": "Price: High to Low",
  name: "Name A-Z",
};

const MAX_SEARCH_LENGTH = 100;

/** Reads a URL parameter, using the fallback for missing or unknown values. */
function readOption<T extends string>(params: URLSearchParams, key: string, options: readonly T[], fallback: T): T {
  const value = params.get(key);
  return options.find((option) => option === value) ?? fallback;
}

const QUERY_OPTIONS = {
  // Fail visibly when offline instead of pausing, and leave retries to the user
  networkMode: "always",
  retry: 1,
} as const;

export default function BrowsePage() {
  usePageTitle("Browse Gear");

  // The URL holds the filters, so links, refresh and the back button keep them
  const [searchParams, setSearchParams] = useSearchParams();
  const category = readOption(searchParams, "category", Object.keys(CATEGORY_LABELS) as Category[], "all");
  const connection = category === "monitor" ? "all" : readOption(searchParams, "connection", CONNECTIONS, "all");
  const price = readOption(searchParams, "price", Object.keys(PRICE_LABELS) as PriceFilter[], "any");
  const sort = readOption(searchParams, "sort", Object.keys(SORT_LABELS) as SortOption[], "best");
  const urlSearch = (searchParams.get("q") ?? "").slice(0, MAX_SEARCH_LENGTH);

  const [search, setSearch] = useState(urlSearch);
  const [page, setPage] = useState(1);

  /** Applies filters together with any search text still waiting to be written */
  const updateParams = (changes: Record<string, string | null>, options?: { replace: boolean }) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries({ q: search.trim(), ...changes })) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    writtenSearch.current = next.get("q") ?? "";
    setSearchParams(next, options);
    setPage(1);
  };

  // Typing filters at once and reaches the URL after a pause. The URL only
  // changes the text when something else changed it, such as the back button.
  const writtenSearch = useRef(urlSearch);
  useEffect(() => {
    if (urlSearch === writtenSearch.current) return;
    writtenSearch.current = urlSearch;
    setSearch(urlSearch);
    setPage(1);
  }, [urlSearch]);
  useEffect(() => {
    if (search.trim() === writtenSearch.current) return;
    const timer = setTimeout(() => updateParams({}, { replace: true }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, searchParams]);

  const shows = (cat: Category) => category === "all" || category === cat;
  const mice = useQuery({
    queryKey: ["products", "mouse"],
    queryFn: getMouseProducts,
    enabled: shows("mouse"),
    ...QUERY_OPTIONS,
  });
  const audio = useQuery({
    queryKey: ["products", "audio"],
    queryFn: getAudioProducts,
    enabled: shows("audio"),
    ...QUERY_OPTIONS,
  });
  const keyboards = useQuery({
    queryKey: ["products", "keyboard"],
    queryFn: getKeyboardProducts,
    enabled: shows("keyboard"),
    ...QUERY_OPTIONS,
  });
  const monitors = useQuery({
    queryKey: ["products", "monitor"],
    queryFn: getMonitorProducts,
    enabled: shows("monitor"),
    ...QUERY_OPTIONS,
  });

  const activeQueries = [
    ...(shows("mouse") ? [mice] : []),
    ...(shows("audio") ? [audio] : []),
    ...(shows("keyboard") ? [keyboards] : []),
    ...(shows("monitor") ? [monitors] : []),
  ];
  // Without data, a query is either still fetching (also on retry) or has failed
  const missing = activeQueries.filter((q) => !q.data);
  const isLoading = missing.some((q) => q.isFetching || q.isPending);
  const hasError = !isLoading && missing.length > 0;
  const handleRetry = () => missing.forEach((q) => void q.refetch());

  const allProducts = useMemo((): AnyProduct[] => {
    const pools: Record<Exclude<Category, "all">, AnyProduct[]> = {
      mouse: mice.data ?? [],
      audio: audio.data ?? [],
      keyboard: keyboards.data ?? [],
      monitor: monitors.data ?? [],
    };
    return category === "all" ? Object.values(pools).flat() : pools[category];
  }, [category, mice.data, audio.data, keyboards.data, monitors.data]);

  const trimmedSearch = search.trim();
  const filtered = useMemo(
    () =>
      sortProducts(
        allProducts.filter(
          (p) =>
            matchesConnection(p, connection) && priceInRange(p, price) && matchesSearch(p, trimmedSearch),
        ),
        sort,
      ),
    [allProducts, connection, price, trimmedSearch, sort],
  );

  const visibleProducts = filtered.slice(0, page * PAGE_SIZE);
  const hasMore = page * PAGE_SIZE < filtered.length;

  const filterBtnClass = (active: boolean) =>
    cn(
      "min-h-11 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
      active
        ? "bg-primary/10 text-primary ring-1 ring-primary/30"
        : "bg-secondary text-secondary-foreground hover:bg-secondary/70"
    );

  return (
    <div className="min-h-screen bg-background">
      {/* Minimal header */}
      <header className="sticky top-0 z-50 border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary/20">
              <Crosshair className="h-4 w-4 text-primary" />
            </div>
            <span className="font-display text-base font-bold">GearMatch</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/" className="text-muted-foreground hover:text-foreground transition-colors">Home</Link>
            <Link to="/browse" className="text-foreground font-medium">Browse</Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-6 py-8">
        {/* Page title */}
        <div className="mb-6">
          <h1 className="font-display text-2xl font-bold">Browse Gear</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Explore {allProducts.length > 0 ? allProducts.length.toLocaleString() : ""}{" "}
            {category === "all" ? "products across all categories" : CATEGORY_NOUNS[category]}.{" "}
            <span className="text-muted-foreground/70">Or </span>
            <Link to={`/quiz/${category === "all" ? "mouse" : category}`} className="text-primary hover:underline">
              take the quiz
            </Link>
            {" "}for personalized recommendations.
          </p>
        </div>

        {/* Filters */}
        <div className="mb-6 space-y-3">
          <Input
            type="search"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            maxLength={MAX_SEARCH_LENGTH}
            placeholder="Search by name, brand or feature"
            aria-label="Search products"
            className="h-11 max-w-md"
          />

          {/* Category tabs */}
          <div className="flex flex-wrap gap-2">
            {(Object.keys(CATEGORY_LABELS) as Category[]).map(cat => (
              <button
                key={cat}
                onClick={() => updateParams({
                  category: cat === "all" ? null : cat,
                  ...(cat === "monitor" && { connection: null }),
                })}
                className={filterBtnClass(category === cat)}
                aria-pressed={category === cat}
              >
                {CATEGORY_LABELS[cat]}
              </button>
            ))}
          </div>

          {/* Other filters row */}
          <div className="flex flex-wrap items-center gap-3">
            {/* Monitors have no wired/wireless choice */}
            {category !== "monitor" && (
              <div className="flex items-center gap-1.5">
                <span className="text-xs text-muted-foreground">Connection:</span>
                {CONNECTIONS.map(c => (
                  <button
                    key={c}
                    onClick={() => updateParams({ connection: c === "all" ? null : c })}
                    className={filterBtnClass(connection === c)}
                    aria-pressed={connection === c}
                  >
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </button>
                ))}
              </div>
            )}

            {/* Price */}
            <div className="flex items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Price:</span>
              {(Object.keys(PRICE_LABELS) as PriceFilter[]).map(v => (
                <button
                  key={v}
                  onClick={() => updateParams({ price: v === "any" ? null : v })}
                  className={filterBtnClass(price === v)}
                  aria-pressed={price === v}
                >
                  {PRICE_LABELS[v]}
                </button>
              ))}
            </div>

            {/* Sort */}
            <div className="flex items-center gap-1.5 ml-auto">
              <span className="text-xs text-muted-foreground">Sort:</span>
              <select
                value={sort}
                onChange={e => updateParams({ sort: e.target.value === "best" ? null : e.target.value })}
                className="min-h-11 rounded-md border border-border bg-background px-2 py-1.5 text-sm text-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                aria-label="Sort products"
              >
                {(Object.keys(SORT_LABELS) as SortOption[]).map(v => (
                  <option key={v} value={v}>{SORT_LABELS[v]}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <p className="mb-4 text-xs text-muted-foreground">
          Prices are approximate and can change. Some links are{" "}
          <Link to="/affiliate-disclosure" className="underline hover:text-foreground">
            affiliate links
          </Link>
          , at no extra cost to you.
        </p>

        {/* Results count */}
        <div className="mb-4 flex items-center justify-between">
          <p role="status" className="text-sm text-muted-foreground">
            {isLoading ? "Loading products…" : allProducts.length > 0 && (
              <>
                {filtered.length} product{filtered.length !== 1 ? "s" : ""}
                {filtered.length !== allProducts.length && ` (filtered from ${allProducts.length})`}
              </>
            )}
          </p>
          {category !== "all" && (
            <Link
              to={`/quiz/${category}`}
              className="flex items-center gap-1 text-sm text-primary hover:underline"
            >
              Take {CATEGORY_LABELS[category]} Quiz
              <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>

        {hasError && (
          <div role="alert" className="mb-6 rounded-lg border border-destructive/50 p-6 text-center">
            <p className="text-sm">
              {allProducts.length > 0 ? "Some products couldn't be loaded." : "Products couldn't be loaded."}{" "}
              Check your connection and try again.
            </p>
            <Button variant="outline" onClick={handleRetry} className="mt-3 min-h-11">
              Try again
            </Button>
          </div>
        )}

        {/* Product grid */}
        {isLoading ? (
          <div aria-hidden="true" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-52" />)}
          </div>
        ) : visibleProducts.length > 0 ? (
          <>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visibleProducts.map(product => (
                <ProductBrowseCard key={product.id} product={product} />
              ))}
            </div>

            {/* Load more */}
            {hasMore && (
              <div className="mt-8 flex justify-center">
                <Button
                  variant="outline"
                  onClick={() => setPage(p => p + 1)}
                  className="gap-2"
                >
                  Load more ({filtered.length - visibleProducts.length} remaining)
                </Button>
              </div>
            )}
          </>
        ) : allProducts.length > 0 && (
          <div className="py-16 text-center">
            <p className="text-muted-foreground">No products match your filters.</p>
            <button
              onClick={() => { setSearch(""); updateParams({ q: null, connection: null, price: null }); }}
              className="mt-3 text-sm text-primary hover:underline"
            >
              Clear filters
            </button>
          </div>
        )}
      </main>
      <FooterV2 />
    </div>
  );
}
