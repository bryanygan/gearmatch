import { priceLabel } from "@/lib/price";
import { useEffect, useRef, useState, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  CommandDialog,
  CommandInput,
  CommandList,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import { Button } from "@/components/ui/button";
import { Mouse, Headphones, Keyboard, Monitor } from "lucide-react";
import { useProductSearch } from "@/hooks/use-product-search";
import { OPEN_SEARCH_EVENT } from "./open-search";
import { MAX_QUERY_LENGTH, type SearchableProduct } from "@/lib/search";

const CATEGORY_ICONS = {
  mouse: Mouse,
  audio: Headphones,
  keyboard: Keyboard,
  monitor: Monitor,
} as const;

const CATEGORY_LABELS = {
  mouse: "Mice",
  audio: "Audio",
  keyboard: "Keyboards",
  monitor: "Monitors",
} as const;

export function SearchBar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const { results, query, setQuery, status, isDebouncing, retry } = useProductSearch({
    limit: 15,
    enabled: open,
  });

  // The dialog has no trigger of its own, so remember where focus should return
  const returnFocusRef = useRef<Element | null>(null);
  useEffect(() => {
    const rememberFocus = () => {
      returnFocusRef.current = document.activeElement;
    };

    // Cmd+K / Ctrl+K shortcut
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setOpen((prev) => {
          if (!prev) rememberFocus();
          return !prev;
        });
      }
    };
    const handleOpen = () => {
      rememberFocus();
      setOpen(true);
    };
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener(OPEN_SEARCH_EVENT, handleOpen);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener(OPEN_SEARCH_EVENT, handleOpen);
    };
  }, []);

  const handleSelect = useCallback(
    (product: SearchableProduct) => {
      setOpen(false);
      setQuery("");
      const params = new URLSearchParams({ category: product.category, q: product.name });
      navigate(`/browse?${params}`);
    },
    [navigate, setQuery]
  );

  // Group results by category
  const grouped = results.reduce<
    Record<string, typeof results>
  >((acc, r) => {
    const cat = r.product.category;
    (acc[cat] ??= []).push(r);
    return acc;
  }, {});

  const message =
    status === "error"
      ? "Product data couldn't be loaded."
      : query.trim().length < 2
      ? "Type to search across all products"
      : status === "loading"
      ? "Loading product data..."
      : results.length > 0
      ? null
      : isDebouncing
      ? "Searching..."
      : `No products found for “${query}”`;

  return (
    <CommandDialog
      open={open}
      onOpenChange={setOpen}
      title="Search products"
      description="Type a product name, brand or feature. Results are listed by relevance within each category."
      shouldFilter={false}
      onCloseAutoFocus={(e) => {
        e.preventDefault();
        if (returnFocusRef.current instanceof HTMLElement) returnFocusRef.current.focus();
      }}
    >
      <CommandInput
        placeholder="Search products... (e.g. 'Razer Viper', 'wireless mouse')"
        className="min-w-0"
        maxLength={MAX_QUERY_LENGTH}
        value={query}
        onValueChange={setQuery}
      />
      <div role="status">
        {message && <p className="break-words px-4 pt-6 text-center text-sm [overflow-wrap:anywhere]">{message}</p>}
      </div>
      {status === "error" && (
        <Button variant="outline" onClick={retry} className="mx-auto mt-3 min-h-11">
          Try again
        </Button>
      )}
      <CommandList className={message ? "pb-6" : undefined}>
        {Object.entries(grouped).map(([category, items]) => {
          const Icon =
            CATEGORY_ICONS[category as keyof typeof CATEGORY_ICONS];
          return (
            <CommandGroup
              key={category}
              heading={
                CATEGORY_LABELS[
                  category as keyof typeof CATEGORY_LABELS
                ]
              }
            >
              {items.map((item) => (
                <CommandItem
                  key={item.product.id}
                  value={item.product.id}
                  onSelect={() => handleSelect(item.product)}
                >
                  <Icon className="mr-2 h-4 w-4 shrink-0 opacity-70" />
                  <div className="flex flex-col min-w-0 flex-1">
                    <span className="truncate">{item.product.name}</span>
                    <span className="text-xs text-muted-foreground truncate">
                      {item.product.brand} &middot; {priceLabel(item.product.priceLow, item.product.priceHigh)}
                    </span>
                  </div>
                </CommandItem>
              ))}
            </CommandGroup>
          );
        })}
      </CommandList>
    </CommandDialog>
  );
}
