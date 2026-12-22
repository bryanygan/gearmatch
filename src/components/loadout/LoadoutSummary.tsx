import { useState } from "react";
import {
  Mouse,
  Headphones,
  Keyboard,
  Monitor,
  X,
  Trash2,
  Share2,
  ExternalLink,
  ShoppingCart,
  ChevronDown,
  AlertTriangle,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { sanitizeUrl } from "@/utils/sanitize-url";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { LOADOUT_CATEGORIES } from "@/data/loadout-categories";
import type { LoadoutCategory, LoadoutItem } from "@/types/loadout";
import type { Product } from "@/types/products";
import { encodeLoadoutUrl } from "@/utils/loadout-url";

// ─── Icon map ────────────────────────────────────────────────────────────────

const CATEGORY_ICONS: Record<LoadoutCategory, LucideIcon> = {
  mouse: Mouse,
  audio: Headphones,
  keyboard: Keyboard,
  monitor: Monitor,
};

// ─── Retailer display names ──────────────────────────────────────────────────

const RETAILER_NAMES: Record<string, string> = {
  bestbuy: "Best Buy",
  bhphoto: "B&H Photo",
  microcenter: "Micro Center",
  newegg: "Newegg",
  walmart: "Walmart",
  target: "Target",
  linsoul: "Linsoul",
  hifigo: "HiFiGo",
  manufacturer: "Manufacturer",
};

function formatRetailerName(key: string): string {
  return (
    RETAILER_NAMES[key] ??
    key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/^./, (s) => s.toUpperCase())
  );
}

// ─── Props ───────────────────────────────────────────────────────────────────

export interface LoadoutSummaryProps {
  itemsByCategory: Record<LoadoutCategory, LoadoutItem[]>;
  productMap: Map<string, Product>;
  totalPriceRange: [number, number];
  itemCount: number;
  onRemoveItem: (productId: string) => void;
  onClearAll: () => void;
  loadoutItems: Map<string, LoadoutItem>;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function LoadoutSummary({
  itemsByCategory,
  productMap,
  totalPriceRange,
  itemCount,
  onRemoveItem,
  onClearAll,
  loadoutItems,
}: LoadoutSummaryProps) {
  const categories = LOADOUT_CATEGORIES;

  const handleShare = async () => {
    const items = Array.from(loadoutItems.values());
    if (items.length === 0) return;
    const url = `${window.location.origin}${encodeLoadoutUrl(items)}`;
    try {
      await navigator.clipboard.writeText(url);
      window.history.replaceState(null, "", encodeLoadoutUrl(items));
      toast.success("Loadout link copied to clipboard!");
    } catch {
      // Fallback for non-HTTPS or restricted contexts
      try {
        const textarea = document.createElement("textarea");
        textarea.value = url;
        textarea.style.position = "fixed";
        textarea.style.opacity = "0";
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand("copy");
        document.body.removeChild(textarea);
        window.history.replaceState(null, "", encodeLoadoutUrl(items));
        toast.success("Loadout link copied to clipboard!");
      } catch {
        toast.error("Failed to copy link");
      }
    }
  };

  const hasUnpricedItems = Array.from(loadoutItems.keys()).some(
    (id) => productMap.get(id)?.price_range_usd[1] === 0,
  );

  // Check for discontinued items
  const discontinuedItems = Array.from(loadoutItems.values()).filter((item) => {
    const product = productMap.get(item.productId);
    return product?.recommendation_tags?.includes("discontinued");
  });
  const firstDiscontinuedCategory = discontinuedItems.length > 0
    ? (productMap.get(discontinuedItems[0].productId)?.category ?? "mouse")
    : null;

  return (
    <div className="w-full max-w-2xl rounded-xl border border-slate-700/50 bg-slate-900/80 backdrop-blur-md">
      {/* Discontinued banner */}
      {discontinuedItems.length > 0 && (
        <div className="flex items-start gap-2 rounded-t-xl border-b border-yellow-700/40 bg-yellow-950/40 px-4 py-3">
          <AlertTriangle size={14} className="mt-0.5 shrink-0 text-yellow-500" />
          <p className="text-xs text-yellow-300">
            <span className="font-medium">{discontinuedItems.length} item{discontinuedItems.length !== 1 ? "s" : ""} in your loadout may be discontinued.</span>{" "}
            <a
              href={`/quiz/${firstDiscontinuedCategory}`}
              className="underline hover:text-yellow-100"
            >
              Find replacements &rarr;
            </a>
          </p>
        </div>
      )}

      {/* Category groups */}
      <div className="divide-y divide-slate-700/30">
        {categories.map((meta) => {
          const items = itemsByCategory[meta.id];
          const Icon = CATEGORY_ICONS[meta.id];
          const hasItems = items.length > 0;

          return (
            <div key={meta.id} className="px-4 py-3">
              {/* Category header */}
              <div className="flex items-center gap-2 mb-1.5">
                <div
                  className="h-4 w-1 rounded-full"
                  style={{ backgroundColor: meta.color }}
                />
                <Icon
                  size={14}
                  style={{ color: hasItems ? meta.color : undefined }}
                  className={hasItems ? undefined : "text-slate-600"}
                />
                <span
                  className="font-mono text-xs font-bold uppercase tracking-wider"
                  style={{ color: hasItems ? meta.color : undefined }}
                >
                  {hasItems ? meta.label : (
                    <span className="text-slate-600">{meta.label}</span>
                  )}
                </span>
              </div>

              {/* Items or empty */}
              {hasItems ? (
                <div className="flex flex-col gap-1 pl-5">
                  {items.map((item) => {
                    const product = productMap.get(item.productId);
                    if (!product) return null;
                    const [min, max] = product.price_range_usd;
                    const price =
                      min === 0 && max === 0
                        ? "Price N/A"
                        : min === max
                          ? `$${min}`
                          : `$${min}–$${max}`;
                    return (
                      <div
                        key={item.productId}
                        className="flex items-center gap-2 rounded-md px-2 py-1 hover:bg-slate-800/40"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="text-sm text-slate-200">
                            {product.name}
                          </span>
                          <span className="ml-2 text-xs text-slate-500">
                            {product.brand}
                          </span>
                          <span className="ml-2 text-xs font-mono font-bold text-emerald-400">
                            {price}
                          </span>
                        </div>
                        <RetailerLinks product={product} />
                        <button
                          onClick={() => onRemoveItem(item.productId)}
                          className="shrink-0 rounded p-0.5 text-slate-500 hover:bg-slate-700 hover:text-slate-300 transition-colors"
                          aria-label={`Remove ${product.name}`}
                        >
                          <X size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="pl-5 text-xs text-slate-600">
                  No {meta.id === "audio" ? "audio gear" : meta.id} selected
                </p>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer — totals and actions */}
      <div className="border-t border-slate-700/50 px-4 py-3">
        {/* Totals */}
        <div className="mb-3 flex items-baseline justify-between">
          <span className="text-xs text-slate-400">
            {itemCount} {itemCount === 1 ? "item" : "items"} in loadout
          </span>
          {itemCount > 0 && (
            <span className="text-sm font-mono font-bold text-emerald-400">
              ${totalPriceRange[0].toLocaleString()}–${totalPriceRange[1].toLocaleString()}
            </span>
          )}
        </div>

        {itemCount > 0 && (
          <p className="mb-3 text-[11px] text-slate-400">
            Prices are approximate{hasUnpricedItems && ", and the total leaves out items without a price"}.
          </p>
        )}

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {/* Clear loadout */}
          <ClearLoadoutButton
            disabled={itemCount === 0}
            onConfirm={onClearAll}
          />

          {/* Share */}
          <Button
            variant="outline"
            size="sm"
            disabled={itemCount === 0}
            onClick={handleShare}
            className="gap-1.5 border-slate-600 text-slate-300"
          >
            <Share2 size={14} />
            Share
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Clear loadout with AlertDialog confirmation ─────────────────────────────

function ClearLoadoutButton({
  disabled,
  onConfirm,
}: {
  disabled: boolean;
  onConfirm: () => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          disabled={disabled}
          className="gap-1.5 border-red-900/50 text-red-400 hover:bg-red-950/30 hover:text-red-300"
        >
          <Trash2 size={14} />
          Clear
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Clear Loadout</AlertDialogTitle>
          <AlertDialogDescription>
            This will remove all items from your loadout. Continue?
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction
            onClick={() => {
              onConfirm();
              setOpen(false);
            }}
            className="bg-red-600 text-white hover:bg-red-700"
          >
            Clear All
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

// ─── Retailer links popover ─────────────────────────────────────────────────

function RetailerLinks({ product }: { product: Product }) {
  const retailers = product.retailer_urls;
  const hasRetailers = retailers && Object.keys(retailers).length > 0;
  const safePrimaryUrl = sanitizeUrl(product.product_url);

  // No links at all — render nothing
  if (!safePrimaryUrl && !hasRetailers) return null;

  // Only primary URL, no retailer_urls — single icon link (no popover)
  if (safePrimaryUrl && !hasRetailers) {
    return (
      <a
        href={safePrimaryUrl}
        target="_blank"
        rel="sponsored noopener"
        className="shrink-0 rounded p-1 text-slate-500 hover:bg-slate-700 hover:text-slate-300 transition-colors"
        aria-label={`View ${product.name}`}
      >
        <ExternalLink size={13} />
      </a>
    );
  }

  // Has retailer links — show popover with all options
  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className="shrink-0 inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-slate-500 hover:bg-slate-700 hover:text-slate-300 transition-colors"
          aria-label={`Buy ${product.name} — choose retailer`}
        >
          <ShoppingCart size={13} />
          <ChevronDown size={10} />
        </button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        side="bottom"
        className="w-48 p-1.5 border-slate-700 bg-slate-900"
      >
        <p className="px-2 py-1 text-[10px] font-mono font-bold uppercase tracking-wider text-slate-500">
          Buy from
        </p>
        <p className="px-2 pb-1 text-[11px] text-slate-400">
          affiliate links — same price for you
        </p>
        {safePrimaryUrl && (
          <a
            href={safePrimaryUrl}
            target="_blank"
            rel="sponsored noopener"
            className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
          >
            <ExternalLink size={11} className="shrink-0 text-slate-500" />
            {safePrimaryUrl.includes("amazon.com") ? "Amazon" : "Search"}
          </a>
        )}
        {retailers &&
          Object.entries(retailers).map(([key, url]) => {
            const safeUrl = sanitizeUrl(url);
            if (!safeUrl) return null;
            return (
              <a
                key={key}
                href={safeUrl}
                target="_blank"
                rel="sponsored noopener"
                className="flex items-center gap-2 rounded-md px-2 py-1.5 text-xs text-slate-200 hover:bg-slate-800 transition-colors"
              >
                <ExternalLink size={11} className="shrink-0 text-slate-500" />
                {formatRetailerName(key)}
              </a>
            );
          })}
      </PopoverContent>
    </Popover>
  );
}
