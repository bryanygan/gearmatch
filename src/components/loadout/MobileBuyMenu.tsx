import { useState, useMemo } from "react";
import {
  Mouse,
  Headphones,
  Keyboard,
  Monitor,
  type LucideIcon,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import ProductListPanel from "./ProductListPanel";
import CuratedLoadoutBrowser from "./CuratedLoadoutBrowser";
import type { LoadoutState } from "@/hooks/useLoadoutState";
import type { LoadoutCategory } from "@/types/loadout";
import { LOADOUT_CATEGORIES } from "@/data/loadout-categories";

// ─── Icon map ────────────────────────────────────────────────────────────────

const ICON_MAP: Record<string, LucideIcon> = {
  Mouse,
  Headphones,
  Keyboard,
  Monitor,
};

// ─── Props ───────────────────────────────────────────────────────────────────

export interface MobileBuyMenuProps {
  state: LoadoutState;
  initialCategory?: LoadoutCategory | null;
}

// ─── Component ───────────────────────────────────────────────────────────────

export default function MobileBuyMenu({ state, initialCategory }: MobileBuyMenuProps) {
  const [activeTab, setActiveTab] = useState<LoadoutCategory>(initialCategory ?? "mouse");
  const selectedProductIds = useMemo(
    () => new Set(state.loadoutItems.keys()),
    [state.loadoutItems],
  );

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Curated loadouts browser */}
      <CuratedLoadoutBrowser
        currentItemCount={state.itemCount}
        onLoadLoadout={state.loadCuratedLoadout}
      />

      {/* Category tabs */}
      <Tabs
        value={activeTab}
        onValueChange={(v) => {
          const cat = v as LoadoutCategory;
          setActiveTab(cat);
          state.selectCategory(cat);
        }}
      >
        <TabsList className="grid h-auto w-full grid-cols-4 gap-1 rounded-xl border border-slate-700/50 bg-slate-900/80 p-1 backdrop-blur-sm">
          {LOADOUT_CATEGORIES.map((cat) => {
            const CatIcon = ICON_MAP[cat.icon] ?? Mouse;
            const count = state.itemsByCategory[cat.id].length;
            const isActive = activeTab === cat.id;

            return (
              <TabsTrigger
                key={cat.id}
                value={cat.id}
                className="relative flex min-h-[56px] flex-col items-center gap-1 rounded-lg border border-transparent py-2.5 text-slate-400 transition-all duration-200 data-[state=active]:bg-slate-800/80 data-[state=active]:text-slate-100 data-[state=active]:shadow-none"
                style={
                  isActive
                    ? {
                        borderColor: `${cat.color}40`,
                        boxShadow: `0 0 16px ${cat.color}20, inset 0 1px 0 ${cat.color}15`,
                      }
                    : undefined
                }
              >
                <CatIcon
                  size={20}
                  style={{ color: isActive ? cat.color : undefined }}
                  className={isActive ? undefined : "text-slate-500"}
                />
                <span className="text-[9px] font-mono font-bold uppercase tracking-wider">
                  {cat.label}
                </span>

                {/* Item count badge */}
                {count > 0 && (
                  <Badge
                    className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full border-0 px-1 py-0 text-[9px] font-bold text-white"
                    style={{ backgroundColor: cat.color }}
                  >
                    {count}
                  </Badge>
                )}
              </TabsTrigger>
            );
          })}
        </TabsList>
      </Tabs>

      <ProductListPanel
        mobile
        category={activeTab}
        selectedProductIds={selectedProductIds}
        onToggleItem={state.toggleItem}
      />
      {state.itemCount > 0 && <div className="h-20" />}
    </div>
  );
}
