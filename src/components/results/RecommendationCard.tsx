import { memo, useMemo, useState } from "react";
import { Check, AlertTriangle, Trophy, Star, ExternalLink, Building2, ShoppingBag, PackageX, Plus, Scale, Sliders, Mouse, Headphones, Keyboard, Monitor } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { KEYBOARD_FORM_FACTOR_LABELS } from "@/lib/keyboard-labels";
import type { ScoredProduct } from "@/lib/scoring";
import type { MouseProduct, AudioProduct, KeyboardProduct, MonitorProduct } from "@/types/products";
import { getMatchQuality, getTopReasons, getTopConcerns } from "@/lib/scoring";
import { getSimilarAnswers } from "@/lib/quiz/similar";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import ScoreBreakdown from "./ScoreBreakdown";
import { cn } from "@/lib/utils";
import { addToSavedLoadout } from "@/lib/loadout-storage";
import { formatRetailerName, productLinkName, productLinkText } from "@/lib/retailers";
import { isAmazonUrl, sanitizeUrl } from "@/utils/sanitize-url";

interface RecommendationCardProps {
  scoredProduct: ScoredProduct<MouseProduct | AudioProduct | KeyboardProduct | MonitorProduct>;
  rank: number;
  isTopPick: boolean;
  accentColor: "primary" | "accent" | "secondary" | "tertiary";
  onViewDetails?: () => void;
  compact?: boolean;
  onExclude?: () => void;
  onCompareToggle?: () => void;
  isCompareSelected?: boolean;
  compareDisabled?: boolean;
}

// Helper to get display-friendly spec tags for mouse products
function getMouseSpecTags(product: MouseProduct): string[] {
  const tags: string[] = [];
  const attrs = product.core_attributes;

  // Weight
  tags.push(`${attrs.mouse_weight_g}g`);

  // Connection
  if (attrs.wireless) {
    tags.push("Wireless");
  } else {
    tags.push("Wired");
  }

  // Grip styles
  const grips = attrs.mouse_grip_fit.map((g) => {
    if (g === "palm") return "Palm";
    if (g === "claw") return "Claw";
    if (g === "fingertip") return "Fingertip";
    return g;
  });
  if (grips.length > 0) {
    tags.push(grips.join("/"));
  }

  // Size class
  tags.push(
    attrs.mouse_size_class.charAt(0).toUpperCase() +
      attrs.mouse_size_class.slice(1)
  );

  return tags;
}

// Helper to get display-friendly spec tags for audio products
function getAudioSpecTags(product: AudioProduct): string[] {
  const tags: string[] = [];
  const attrs = product.core_attributes;

  // Battery life for wireless
  if (attrs.wireless && attrs.battery_life_hr) {
    tags.push(`${attrs.battery_life_hr}hr Battery`);
  }

  // Connection type
  if (attrs.wireless) {
    tags.push("Wireless");
  } else {
    tags.push("Wired");
  }

  // Open-back vs closed
  if (attrs.audio_open_back) {
    tags.push("Open-back");
  } else if (attrs.audio_type === "headset" || attrs.audio_type === "headphone") {
    tags.push("Closed-back");
  }

  // Mic type
  if (attrs.audio_has_mic) {
    if (attrs.audio_mic_type === "detachable_boom") {
      tags.push("Detachable Mic");
    } else if (attrs.audio_mic_type === "fixed_boom") {
      tags.push("Boom Mic");
    } else if (attrs.audio_mic_type === "inline") {
      tags.push("Inline Mic");
    }
  }

  // Comfort rating
  tags.push(`${attrs.audio_comfort.charAt(0).toUpperCase() + attrs.audio_comfort.slice(1)} Comfort`);

  return tags;
}

// Helper to get display-friendly spec tags for keyboard products
function getKeyboardSpecTags(product: KeyboardProduct): string[] {
  const tags: string[] = [];
  const attrs = product.core_attributes;

  // Form factor
  tags.push(KEYBOARD_FORM_FACTOR_LABELS[attrs.keyboard_form_factor]);

  // Switch type/feel
  const feelLabels: Record<string, string> = {
    linear: "Linear",
    tactile: "Tactile",
    clicky: "Clicky",
  };
  if (attrs.keyboard_switch_feel) {
    tags.push(feelLabels[attrs.keyboard_switch_feel] || attrs.keyboard_switch_feel);
  }

  // Connection
  if (attrs.wireless) {
    tags.push("Wireless");
  } else {
    tags.push("Wired");
  }

  // Special features
  if (attrs.keyboard_supports_rapid_trigger) {
    tags.push("Rapid Trigger");
  }
  if (attrs.keyboard_hot_swappable) {
    tags.push("Hot-Swap");
  }

  return tags;
}

// Helper to get display-friendly spec tags for monitor products
function getMonitorSpecTags(product: MonitorProduct): string[] {
  const tags: string[] = [];
  const attrs = product.core_attributes;

  // Size
  tags.push(`${attrs.monitor_size_inches}"`);

  // Resolution
  const resLabels: Record<string, string> = {
    "1080p": "1080p",
    "1440p": "1440p",
    "4k": "4K",
    "5k": "5K",
  };
  tags.push(resLabels[attrs.monitor_resolution_class] || attrs.monitor_resolution_class);

  // Refresh rate
  tags.push(`${attrs.monitor_max_refresh_hz}Hz`);

  // Panel type
  const panelLabels: Record<string, string> = {
    IPS: "IPS",
    VA: "VA",
    TN: "TN",
    OLED: "OLED",
    "Mini-LED": "Mini-LED",
    "QD-OLED": "QD-OLED",
  };
  tags.push(panelLabels[attrs.monitor_panel_type] || attrs.monitor_panel_type);

  // Curved
  if (attrs.monitor_curved) {
    tags.push("Curved");
  }

  return tags;
}

function getSpecTags(
  product: MouseProduct | AudioProduct | KeyboardProduct | MonitorProduct
): string[] {
  if (product.category === "mouse") {
    return getMouseSpecTags(product as MouseProduct);
  }
  if (product.category === "audio") {
    return getAudioSpecTags(product as AudioProduct);
  }
  if (product.category === "keyboard") {
    return getKeyboardSpecTags(product as KeyboardProduct);
  }
  return getMonitorSpecTags(product as MonitorProduct);
}

function getScoreColorClass(score: number, accentColor: "primary" | "accent" | "secondary" | "tertiary"): string {
  if (score === 100) return "text-green-400";
  if (score >= 90) return "text-green-400";
  if (score >= 80) {
    if (accentColor === "primary") return "text-primary";
    if (accentColor === "accent") return "text-accent";
    if (accentColor === "tertiary") return "text-violet-500";
    return "text-foreground";
  }
  if (score >= 70) return "text-yellow-400";
  if (score >= 60) return "text-muted-foreground";
  return "text-orange-400";
}

function formatPriceRange(range: [number, number]): string {
  if (range[0] === 0 && range[1] === 0) {
    return "For price, check retailer/resale market";
  }
  if (range[0] === range[1]) {
    return `$${range[0]}`;
  }
  return `$${range[0]} - $${range[1]}`;
}

const categoryIcons = {
  mouse: Mouse,
  audio: Headphones,
  keyboard: Keyboard,
  monitor: Monitor,
} as const;

/**
 * Photos live on other sites, so any of them can disappear: try each link,
 * then show the category icon. The product name is always next to it, which
 * makes the picture decorative.
 */
function ProductThumbnail({
  product,
  className,
}: {
  product: RecommendationCardProps["scoredProduct"]["product"];
  className: string;
}) {
  const [failed, setFailed] = useState(0);
  const source = [product.image_url, product.image_url_fallback]
    .map(sanitizeUrl)
    .filter(Boolean)[failed];
  const Icon = categoryIcons[product.category];

  return (
    <div
      className={cn(
        "flex shrink-0 items-center justify-center overflow-hidden rounded-lg",
        source ? "bg-white" : "bg-secondary",
        className
      )}
    >
      {source ? (
        <img
          key={source}
          src={source}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className="h-full w-full object-contain p-1"
          onError={() => setFailed((n) => n + 1)}
        />
      ) : (
        <Icon aria-hidden="true" className="h-1/2 w-1/2 text-muted-foreground" />
      )}
    </div>
  );
}

/** Main shop link; dark ink on Amazon orange, as white there is unreadable. */
function ProductLink({ url, productName }: { url: string; productName: string }) {
  const isAmazon = isAmazonUrl(url);
  const Icon = isAmazon ? ShoppingBag : ExternalLink;
  return (
    <a
      href={url}
      target="_blank"
      rel="sponsored noopener"
      aria-label={productLinkName(url, productName)}
      className={cn(
        "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors",
        isAmazon
          ? "bg-[#FF9900] text-[#111111] hover:bg-[#E68A00]"
          : "bg-secondary text-secondary-foreground hover:bg-secondary/80"
      )}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" />
      {productLinkText(url)}
    </a>
  );
}

const RecommendationCard = memo(function RecommendationCard({
  scoredProduct,
  rank,
  isTopPick,
  accentColor,
  onViewDetails,
  compact = false,
  onExclude,
  onCompareToggle,
  isCompareSelected = false,
  compareDisabled = false,
}: RecommendationCardProps) {
  const { product, score, breakdown } = scoredProduct;
  const navigate = useNavigate();

  // Memoize expensive calculations
  const matchQuality = useMemo(() => getMatchQuality(score), [score]);
  const topReasons = useMemo(
    () => getTopReasons(scoredProduct, 3),
    [scoredProduct]
  );
  const topConcerns = useMemo(
    () => getTopConcerns(scoredProduct, 2),
    [scoredProduct]
  );
  const specTags = useMemo(() => getSpecTags(product), [product]);

  // Determine if this is the #1 pick
  const isFirstPick = rank === 1 && isTopPick;

  // Find similar handler
  const handleFindSimilar = () => {
    const params = getSimilarAnswers(product);
    toast.success(`Finding products similar to ${product.name}...`, { duration: 2000 });
    // Scroll to top before navigating so the user sees the new results
    window.scrollTo({ top: 0, behavior: "smooth" });
    // Small delay so the toast is visible before navigation
    setTimeout(() => {
      navigate(`/quiz/${product.category}/results?${params.toString()}`);
    }, 300);
  };

  const handleAddToLoadout = () => {
    const outcome = addToSavedLoadout(product.id, product.category);
    if (outcome === "failed") {
      toast.error("Your browser couldn't save the loadout");
      return;
    }
    toast.success(
      outcome === "added"
        ? `${product.name} added to your loadout`
        : `${product.name} is already in your loadout`,
      { action: { label: "View loadout", onClick: () => navigate("/loadout") } }
    );
  };

  const productUrl = sanitizeUrl(product.product_url);
  const actionClass =
    "inline-flex min-h-11 items-center gap-1.5 rounded-md px-3 py-1 text-xs text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground";

  // Same actions in both views
  const actions = (
    <>
      <button
        type="button"
        onClick={handleAddToLoadout}
        aria-label={`Add to loadout: ${product.name}`}
        className={actionClass}
      >
        <Plus aria-hidden="true" className="h-3.5 w-3.5" />
        Add to loadout
      </button>
      {onExclude && (
        <button
          type="button"
          onClick={onExclude}
          aria-label={`I own ${product.name}`}
          title="Own it: hide from these results"
          className={actionClass}
        >
          <PackageX aria-hidden="true" className="h-3.5 w-3.5" />
          Own it
        </button>
      )}
      {isTopPick && (
        <button
          type="button"
          onClick={handleFindSimilar}
          aria-label={`Find similar products to ${product.name}`}
          className={actionClass}
        >
          <Sliders aria-hidden="true" className="h-3.5 w-3.5" />
          Find Similar
        </button>
      )}
      {onCompareToggle && (
        <button
          type="button"
          onClick={onCompareToggle}
          disabled={compareDisabled}
          aria-pressed={isCompareSelected}
          aria-label={`Compare ${product.name}${compareDisabled ? " (max 2)" : ""}`}
          title={compareDisabled ? "Max 2 products: remove one first" : undefined}
          className={cn(
            actionClass,
            isCompareSelected && "bg-primary/10 text-primary hover:bg-primary/20 hover:text-primary",
            compareDisabled && "cursor-not-allowed opacity-50 hover:bg-transparent hover:text-muted-foreground"
          )}
        >
          <Scale aria-hidden="true" className="h-3.5 w-3.5" />
          {isCompareSelected ? "Selected" : compareDisabled ? "Compare (max 2)" : "Compare"}
        </button>
      )}
    </>
  );

  // Compact (list) view
  if (compact) {
    return (
      <Card className="border border-border/50 hover:border-border transition-all">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
          <span className={cn(
            "shrink-0 font-display font-bold text-lg",
            getScoreColorClass(score, accentColor)
          )}>
            {score}%
          </span>
          <div className="min-w-[8rem] flex-1">
            <h3 className="font-medium truncate">{product.name}</h3>
            <p className="text-xs text-muted-foreground">{product.brand}</p>
          </div>
          <span className="shrink-0 text-sm text-muted-foreground">
            {formatPriceRange(product.price_range_usd)}
          </span>
          {productUrl && (
            <div className="flex flex-wrap items-center justify-end gap-x-2">
              <span className="text-[11px] text-muted-foreground">Affiliate link</span>
              <ProductLink url={productUrl} productName={product.name} />
            </div>
          )}
          <div className="flex w-full flex-wrap items-center gap-1 sm:justify-end">{actions}</div>
        </div>
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        "relative overflow-hidden transition-all duration-300",
        isTopPick
          ? "border-2 hover:shadow-lg"
          : "border hover:shadow-md",
        isTopPick && accentColor === "primary" && "border-primary/30 hover:border-primary/50",
        isTopPick && accentColor === "accent" && "border-accent/30 hover:border-accent/50",
        isTopPick && accentColor === "secondary" && "border-border hover:border-foreground/30",
        isTopPick && accentColor === "tertiary" && "border-violet-500/30 hover:border-violet-500/50",
        !isTopPick && "border-border/50 hover:border-border",
        isFirstPick && accentColor === "primary" && "shadow-primary/10 shadow-lg",
        isFirstPick && accentColor === "accent" && "shadow-accent/10 shadow-lg",
        isFirstPick && accentColor === "secondary" && "shadow-foreground/5 shadow-lg",
        isFirstPick && accentColor === "tertiary" && "shadow-violet-500/10 shadow-lg"
      )}
    >
      {/* Glow effect for top pick */}
      {isFirstPick && (
        <div
          className={cn(
            "pointer-events-none absolute inset-0 opacity-5",
            accentColor === "primary" && "bg-primary",
            accentColor === "accent" && "bg-accent",
            accentColor === "secondary" && "bg-foreground",
            accentColor === "tertiary" && "bg-violet-500"
          )}
        />
      )}

      <div className={cn("p-6", isTopPick ? "space-y-4" : "space-y-3")}>
        {/* Header row */}
        <div className="flex items-start justify-between gap-4">
          <ProductThumbnail
            key={product.id}
            product={product}
            className={isTopPick ? "h-20 w-20 sm:h-24 sm:w-24" : "h-16 w-16"}
          />
          <div className="min-w-0 flex-1 space-y-1">
            {/* Rank badge */}
            <div className="mb-2 flex items-center gap-2">
              {isTopPick ? (
                <Badge
                  className={cn(
                    "gap-1",
                    accentColor === "primary" && "bg-primary/20 text-primary hover:bg-primary/20",
                    accentColor === "accent" && "bg-accent/20 text-accent hover:bg-accent/20",
                    accentColor === "secondary" && "bg-secondary text-foreground hover:bg-secondary",
                    accentColor === "tertiary" && "bg-violet-500/20 text-violet-600 dark:text-violet-400 hover:bg-violet-500/20"
                  )}
                >
                  {isFirstPick ? (
                    <>
                      <Trophy className="h-3 w-3" />
                      Best Match
                    </>
                  ) : (
                    <>
                      <Star className="h-3 w-3" />
                      #{rank} Pick
                    </>
                  )}
                </Badge>
              ) : (
                <Badge variant="outline" className="text-muted-foreground">
                  Also Consider
                </Badge>
              )}
            </div>

            {/* Product name and brand */}
            <h3
              className={cn(
                "font-display font-bold",
                isTopPick ? "text-xl" : "text-lg"
              )}
            >
              {product.name}
            </h3>
            <p className="text-sm text-muted-foreground">{product.brand}</p>
            {/* Data source badge */}
            {product.data_quality.data_confidence === "high" && product.data_quality.source_name === "RTINGS" && (
              <span className="inline-block rounded bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-600">
                Verified RTINGS
              </span>
            )}
            {product.data_quality.data_confidence === "high" && product.data_quality.source_name !== "RTINGS" && (
              <span className="inline-block rounded bg-green-500/10 px-1.5 py-0.5 text-[10px] font-medium text-green-600">
                Verified
              </span>
            )}
            {product.data_quality.data_confidence === "low" && (
              <span className="inline-block rounded bg-yellow-500/10 px-1.5 py-0.5 text-[10px] font-medium text-yellow-600">
                Limited data
              </span>
            )}
            {/* Released year badge */}
            {product.data_quality.released_year !== undefined && product.data_quality.released_year >= 2025 && (
              <span className="inline-block rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-medium text-emerald-600">
                New in {product.data_quality.released_year}
              </span>
            )}
          </div>

          {/* Score */}
          <div className="text-right">
            <div
              className={cn(
                "font-display font-bold",
                isTopPick ? "text-3xl" : "text-2xl",
                getScoreColorClass(score, accentColor)
              )}
            >
              {score}%
            </div>
            <p className="text-xs text-muted-foreground">{matchQuality}</p>
          </div>
        </div>

        {/* Spec tags */}
        <div className="flex flex-wrap gap-2">
          {specTags.slice(0, 4).map((tag, index) => (
            <span
              key={index}
              className="rounded-md bg-secondary px-2 py-1 text-xs text-secondary-foreground"
            >
              {tag}
            </span>
          ))}
        </div>

        {/* Match reasons */}
        {topReasons.length > 0 && (
          <div className="space-y-1.5">
            {topReasons.map((reason, index) => (
              <div
                key={index}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-green-500" />
                <span>{reason}</span>
              </div>
            ))}
          </div>
        )}

        {/* Concerns */}
        {topConcerns.length > 0 && (
          <div className="space-y-1.5">
            {topConcerns.map((concern, index) => (
              <div
                key={index}
                className="flex items-start gap-2 text-sm text-muted-foreground"
              >
                <AlertTriangle className="mt-0.5 h-4 w-4 flex-shrink-0 text-yellow-500" />
                <span>{concern}</span>
              </div>
            ))}
          </div>
        )}

        {/* Price range and action buttons */}
        <div className="flex items-center justify-between pt-2">
          <span className="text-sm text-muted-foreground">
            {formatPriceRange(product.price_range_usd)}
          </span>
          {onViewDetails && (
            <button
              onClick={onViewDetails}
              className={cn(
                "text-sm transition-colors",
                accentColor === "primary" && "text-primary hover:text-primary/80",
                accentColor === "accent" && "text-accent hover:text-accent/80",
                accentColor === "secondary" && "text-foreground hover:text-foreground/80",
                accentColor === "tertiary" && "text-violet-600 dark:text-violet-400 hover:text-violet-500"
              )}
            >
              View details
            </button>
          )}
        </div>

        {/* Retailer buttons */}
        {(productUrl || sanitizeUrl(product.manufacturer_url) || (product.retailer_urls && Object.keys(product.retailer_urls).length > 0)) && (
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="w-full text-xs text-muted-foreground">Affiliate links — same price for you. Prices are approximate.</span>
            {/* Product URL button - Amazon-branded if amazon domain, neutral otherwise */}
            {productUrl && <ProductLink url={productUrl} productName={product.name} />}

            {/* Manufacturer/Brand button */}
            {sanitizeUrl(product.manufacturer_url) && (
              <a
                href={sanitizeUrl(product.manufacturer_url)!}
                target="_blank"
                rel="sponsored noopener"
                className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors"
              >
                <Building2 className="w-3.5 h-3.5" />
                {product.brand}
              </a>
            )}

            {/* Additional retailer buttons (up to 2) */}
            {product.retailer_urls && Object.entries(product.retailer_urls).slice(0, 2).map(([retailer, url]) => {
              const safeRetailerUrl = sanitizeUrl(url);
              if (!safeRetailerUrl) return null;
              const retailerName = formatRetailerName(retailer);
              return (
                <a
                  key={retailer}
                  href={safeRetailerUrl}
                  target="_blank"
                  rel="sponsored noopener"
                  className="inline-flex min-h-11 items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium bg-muted text-muted-foreground hover:bg-muted/80 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  {retailerName}
                </a>
              );
            })}
          </div>
        )}

        {/* Action buttons row */}
        <div className="flex flex-wrap items-center gap-2 pt-1">{actions}</div>

        {/* Score breakdown (collapsible) */}
        {isTopPick && (
          <ScoreBreakdown breakdown={breakdown} score={score} accentColor={accentColor} />
        )}
      </div>
    </Card>
  );
});

export default RecommendationCard;
