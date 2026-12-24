import { useId, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { KEYBOARD_FORM_FACTOR_LABELS } from "@/lib/keyboard-labels";
import type { MouseProduct, AudioProduct, KeyboardProduct, MonitorProduct } from "@/types/products";
import { formatTag } from "@/lib/format-tag";
import { priceLabel } from "@/lib/price";
import { cn } from "@/lib/utils";

type AnyProduct = MouseProduct | AudioProduct | KeyboardProduct | MonitorProduct;

interface CompareModalProps {
  products: AnyProduct[];
  scores: number[];
  open: boolean;
  onClose: () => void;
}

interface SpecRow {
  label: string;
  values: string[];
  higherIsBetter?: boolean;
  lowerIsBetter?: boolean;
}

const SENSOR_LABELS: Record<MouseProduct["core_attributes"]["mouse_sensor_class"], string> = {
  basic: "Basic",
  budget_ok: "Budget",
  good: "Good",
  great: "Great",
  flagship: "Flagship",
};

function formatMouse(products: MouseProduct[]): SpecRow[] {
  return [
    {
      label: "Weight",
      values: products.map(p => `${p.core_attributes.mouse_weight_g}g`),
      lowerIsBetter: true,
    },
    {
      label: "Connection",
      values: products.map(p => p.core_attributes.wireless ? "Wireless" : "Wired"),
    },
    {
      label: "Grip",
      values: products.map(p => p.core_attributes.mouse_grip_fit.map(formatTag).join(", ")),
    },
    {
      label: "Size",
      values: products.map(p => formatTag(p.core_attributes.mouse_size_class)),
    },
    {
      label: "Polling Rate",
      values: products.map(p => `${p.core_attributes.mouse_polling_rate_max_hz}Hz`),
      higherIsBetter: true,
    },
    {
      label: "Sensor",
      values: products.map(p => SENSOR_LABELS[p.core_attributes.mouse_sensor_class]),
    },
    {
      label: "Price",
      values: products.map(p => priceLabel(...p.price_range_usd)),
      lowerIsBetter: true,
    },
  ];
}

function formatAudio(products: AudioProduct[]): SpecRow[] {
  return [
    {
      label: "Connection",
      values: products.map(p => p.core_attributes.wireless ? "Wireless" : "Wired"),
    },
    {
      label: "Driver Type",
      values: products.map(p => formatTag(p.core_attributes.audio_driver_type)),
    },
    {
      label: "Open/Closed",
      values: products.map(p => p.core_attributes.audio_open_back ? "Open-back" : "Closed-back"),
    },
    {
      label: "Microphone",
      values: products.map(p => p.core_attributes.audio_has_mic ? "Yes" : "No"),
    },
    {
      label: "Comfort",
      values: products.map(p => formatTag(p.core_attributes.audio_comfort)),
    },
    {
      label: "Isolation",
      values: products.map(p => formatTag(p.core_attributes.audio_isolation)),
    },
    {
      label: "Price",
      values: products.map(p => priceLabel(...p.price_range_usd)),
      lowerIsBetter: true,
    },
  ];
}

function formatKeyboard(products: KeyboardProduct[]): SpecRow[] {
  return [
    {
      label: "Form Factor",
      values: products.map(p => KEYBOARD_FORM_FACTOR_LABELS[p.core_attributes.keyboard_form_factor]),
    },
    {
      label: "Switch Type",
      values: products.map(p => formatTag(p.core_attributes.keyboard_switch_feel ?? "unknown")),
    },
    {
      label: "Wireless",
      values: products.map(p => p.core_attributes.wireless ? "Yes" : "No"),
    },
    {
      label: "Rapid Trigger",
      values: products.map(p => p.core_attributes.keyboard_supports_rapid_trigger ? "Yes" : "No"),
    },
    {
      label: "Polling Rate",
      values: products.map(p => `${p.core_attributes.keyboard_polling_rate_max_hz}Hz`),
      higherIsBetter: true,
    },
    {
      label: "Price",
      values: products.map(p => priceLabel(...p.price_range_usd)),
      lowerIsBetter: true,
    },
  ];
}

function formatMonitor(products: MonitorProduct[]): SpecRow[] {
  return [
    {
      label: "Size",
      values: products.map(p => `${p.core_attributes.monitor_size_inches}"`),
    },
    {
      label: "Resolution",
      values: products.map(p => p.core_attributes.monitor_resolution_class.replace(/k$/, "K")),
    },
    {
      label: "Panel Type",
      values: products.map(p => p.core_attributes.monitor_panel_type),
    },
    {
      label: "Refresh Rate",
      values: products.map(p => `${p.core_attributes.monitor_max_refresh_hz}Hz`),
      higherIsBetter: true,
    },
    {
      label: "Response Time",
      values: products.map(p => p.core_attributes.monitor_response_time_ms != null ? `${p.core_attributes.monitor_response_time_ms}ms` : "Not listed"),
      lowerIsBetter: true,
    },
    {
      label: "Input Lag",
      values: products.map(p => p.core_attributes.monitor_input_lag_ms != null ? `${p.core_attributes.monitor_input_lag_ms}ms` : "Not listed"),
      lowerIsBetter: true,
    },
    {
      label: "Price",
      values: products.map(p => priceLabel(...p.price_range_usd)),
      lowerIsBetter: true,
    },
  ];
}

function getSpecRows(products: AnyProduct[]): SpecRow[] {
  if (products.length === 0) return [];
  const cat = products[0].category;
  if (cat === "mouse") return formatMouse(products as MouseProduct[]);
  if (cat === "audio") return formatAudio(products as AudioProduct[]);
  if (cat === "keyboard") return formatKeyboard(products as KeyboardProduct[]);
  return formatMonitor(products as MonitorProduct[]);
}

function getBetterIndex(row: SpecRow): number | null {
  if (row.values.length !== 2) return null;
  if (!row.higherIsBetter && !row.lowerIsBetter) return null;

  // Ranges like "$50-$80" compare by their low end, then by their high end
  const parseRange = (s: string) => {
    const numbers = (s.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((n) => parseFloat(n.replace(/,/g, "")));
    return numbers.length > 0 ? [numbers[0], numbers[numbers.length - 1]] : null;
  };

  const a = parseRange(row.values[0]);
  const b = parseRange(row.values[1]);
  if (!a || !b) return null;
  const difference = a[0] - b[0] || a[1] - b[1];
  if (difference === 0) return null;

  return (difference > 0) === Boolean(row.higherIsBetter) ? 0 : 1;
}

const CompareModal = ({ products, scores, open, onClose }: CompareModalProps) => {
  const rows = getSpecRows(products);
  const descriptionId = useId();
  // The dialog opens on mount, so this is the button that opened it
  const [opener] = useState(() => document.activeElement);

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose(); }}>
      <DialogContent
        className="max-w-2xl"
        aria-describedby={descriptionId}
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (opener instanceof HTMLElement) opener.focus();
        }}
      >
        <DialogHeader>
          <DialogTitle>Side-by-Side Comparison</DialogTitle>
          <DialogDescription id={descriptionId}>
            {products.map((p) => p.name).join(" compared with ")}. The better value in a row is
            highlighted where one can be measured.
          </DialogDescription>
        </DialogHeader>

        <div
          role="region"
          aria-label="Comparison table"
          tabIndex={0}
          className="max-h-[60vh] overflow-y-auto rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <table className="w-full table-fixed border-collapse text-left">
            <thead>
              <tr className="border-b border-border align-top">
                <th scope="col" className="px-2 pb-4 text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Spec
                </th>
                {products.map((p, i) => (
                  <th key={p.id} scope="col" className="space-y-0.5 px-2 pb-4 font-normal">
                    <span className="block text-sm font-semibold leading-tight">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{p.brand}</span>
                    <span className="block text-sm font-bold">{scores[i]}% match</span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => {
                const betterIdx = getBetterIndex(row);
                return (
                  <tr key={row.label} className="transition-colors hover:bg-secondary/50">
                    <th scope="row" className="px-2 py-1.5 text-xs font-normal text-muted-foreground">{row.label}</th>
                    {row.values.map((val, i) => (
                      <td
                        key={i}
                        className={cn(
                          "break-words px-2 py-1.5 text-sm",
                          betterIdx === i && "bg-green-500/10 text-green-600 dark:text-green-400 font-medium"
                        )}
                      >
                        {val}
                        {betterIdx === i && <span className="sr-only"> (better)</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CompareModal;
