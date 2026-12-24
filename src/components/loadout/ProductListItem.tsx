import { priceLabel } from "@/lib/price";
import React, { useRef, useEffect, useState } from "react";
import {
  Check,
  Plus,
  ExternalLink,
  Mouse,
  Headphones,
  Keyboard,
  Monitor,
  type LucideIcon,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { Product } from "@/types/products";
import type { LoadoutCategory } from "@/types/loadout";
import { sanitizeUrl } from "@/utils/sanitize-url";
import { productLinkName, productLinkText } from "@/lib/retailers";
import ProductSpecBadges from "./ProductSpecBadges";
import { formatTag } from "@/lib/format-tag";

// ─── Icon map for placeholders ───────────────────────────────────────────────

const CATEGORY_ICON: Record<LoadoutCategory, LucideIcon> = {
  mouse: Mouse,
  audio: Headphones,
  keyboard: Keyboard,
  monitor: Monitor,
};

// ─── Props ───────────────────────────────────────────────────────────────────

export interface ProductListItemProps {
  product: Product;
  isSelected: boolean;
  accentColor: string;
  onToggle: (productId: string) => void;
}

// ─── Component ───────────────────────────────────────────────────────────────

const ProductListItem = React.memo(function ProductListItem({
  product,
  isSelected,
  accentColor,
  onToggle,
}: ProductListItemProps) {
  const [min, max] = product.price_range_usd;
  const category = product.category as LoadoutCategory;
  const PlaceholderIcon = CATEGORY_ICON[category] ?? Mouse;

  const linkUrl = sanitizeUrl(product.product_url);

  // Track selection transitions for flash animation
  const [justAdded, setJustAdded] = useState(false);
  const prevSelectedRef = useRef(isSelected);

  useEffect(() => {
    if (isSelected && !prevSelectedRef.current) {
      setJustAdded(true);
      const id = setTimeout(() => setJustAdded(false), 300);
      return () => clearTimeout(id);
    }
    prevSelectedRef.current = isSelected;
  }, [isSelected]);

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onToggle(product.id)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(product.id);
        }
      }}
      className={cn(
        "group flex cursor-pointer items-start gap-2.5 rounded-lg border px-2.5 py-2 transition-all duration-150",
        isSelected
          ? "border-l-2 bg-slate-800/60"
          : "border-transparent bg-slate-900/40 hover:bg-slate-800/40",
        justAdded && "loadout-item-flash",
      )}
      style={isSelected ? { borderLeftColor: accentColor } : undefined}
      aria-label={
        isSelected
          ? `Remove ${product.name} from loadout`
          : `Add ${product.name} to loadout`
      }
    >
      {/* Selection indicator */}
      <div
        className={cn(
          "mt-1 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border transition-all duration-150",
          isSelected
            ? "border-transparent text-white"
            : "border-slate-600 text-slate-500",
        )}
        style={isSelected ? { backgroundColor: accentColor } : undefined}
      >
        {isSelected ? (
          <Check size={12} className="loadout-check-in" />
        ) : (
          <Plus size={12} />
        )}
      </div>

      {/* Thumbnail / placeholder */}
      <ProductThumbnail
        key={product.id}
        product={product}
        accentColor={accentColor}
        PlaceholderIcon={PlaceholderIcon}
      />

      {/* Product info */}
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-slate-100">
          {product.name}
        </p>

        <p className="text-xs text-slate-400">{product.brand}</p>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2">
          <span className="text-xs font-mono font-bold text-emerald-400">
            {priceLabel(min, max)}
          </span>
          {linkUrl && (
            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-slate-400">
              <a
                href={linkUrl}
                target="_blank"
                rel="sponsored noopener"
                className="inline-flex items-center gap-1 hover:text-slate-200 transition-colors"
                onClick={(e) => e.stopPropagation()}
                onKeyDown={(e) => e.stopPropagation()}
                aria-label={`${productLinkName(linkUrl, product.name)} (affiliate link)`}
              >
                {productLinkText(linkUrl)}
                <ExternalLink size={12} />
              </a>
              <span aria-hidden="true" className="text-[10px] text-slate-400">
                (affiliate)
              </span>
            </span>
          )}
        </div>

        {/* Spec badges */}
        <div className="mt-1">
          <ProductSpecBadges product={product} accentColor={accentColor} />
        </div>

        {/* Recommendation tags */}
        {product.recommendation_tags && product.recommendation_tags.length > 0 && (
          <div className="mt-1 flex flex-wrap gap-1 overflow-hidden">
            {product.recommendation_tags.slice(0, 3).map((tag) => (
              <Badge
                key={tag}
                variant="outline"
                className="border-transparent px-1.5 py-0 text-[9px] font-medium"
                style={{
                  color: accentColor,
                  backgroundColor: `${accentColor}15`,
                }}
              >
                {formatTag(tag)}
              </Badge>
            ))}
          </div>
        )}
      </div>
    </div>
  );
});

ProductListItem.displayName = "ProductListItem";
export default ProductListItem;

// ─── Thumbnail sub-component ─────────────────────────────────────────────────

function ProductThumbnail({
  product,
  accentColor,
  PlaceholderIcon,
}: {
  product: Product;
  accentColor: string;
  PlaceholderIcon: LucideIcon;
}) {
  // Images live on other sites, so any of them can disappear: try each link,
  // then fall back to the category icon.
  const sources = [product.image_url, product.image_url_fallback].filter(Boolean);
  const [failed, setFailed] = useState(0);
  const source = sources[failed];

  if (source) {
    return (
      <img
        src={source}
        alt={product.name}
        width={48}
        height={48}
        loading="lazy"
        referrerPolicy="no-referrer"
        className="h-12 w-12 rounded-md object-cover"
        onError={() => setFailed((n) => n + 1)}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label="Product photo unavailable"
      className="flex h-12 w-12 items-center justify-center rounded-md"
      style={{ backgroundColor: `${accentColor}18` }}
    >
      <PlaceholderIcon size={22} style={{ color: accentColor, opacity: 0.6 }} />
    </div>
  );
}
