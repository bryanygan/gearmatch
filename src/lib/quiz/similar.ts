import type {
  AnyProduct,
  AudioCoreAttributes,
  AudioProduct,
  KeyboardProduct,
  MouseProduct,
  PriceTier,
} from "@/types/products";
import type { MonitorProduct } from "@/types/monitor";
import { bandForPrice, MONITOR_PRICE_BANDS, MOUSE_PRICE_BANDS } from "@/lib/scoring/budget";

function audioFormFactor(a: AudioCoreAttributes): string {
  if (a.audio_type === "iem" || a.audio_type === "earbud") return "iem";
  if (a.audio_type === "headset") return "over-ear";
  return a.audio_open_back ? "open-back" : "over-ear-headphone";
}

/** Quiz answers, as results page parameters, that describe the given product. */
export function getSimilarAnswers(product: AnyProduct): URLSearchParams {
  const params = new URLSearchParams();
  params.set("exclude", product.id);
  // Other products join `exclude` later, so the source is named separately
  params.set("similar", product.id);
  const priceBudgetMap: Record<PriceTier, string> = {
    budget: "budget",
    lower_midrange: "mid-range",
    midrange: "mid-range",
    upper_midrange: "premium",
    premium: "premium",
    flagship: product.category === "keyboard" ? "enthusiast" : "no-limit",
  };
  if (product.category === "mouse") {
    const m = (product as MouseProduct).core_attributes;
    params.set("hand-size", m.mouse_size_class);
    if (m.mouse_grip_fit.length > 0) params.set("grip-style", m.mouse_grip_fit[0]);
    const wc = m.mouse_weight_class === "ultralight" ? "ultralight"
      : m.mouse_weight_class === "light" ? "light"
      : (m.mouse_weight_class === "mid" || m.mouse_weight_class === "medium") ? "medium"
      : "heavy";
    params.set("weight-preference", wc);
    params.set("wireless", m.wireless ? "wireless" : "wired");
    const plays = m.mouse_game_fit.some((fit) => fit === "fps" || fit === "moba" || fit === "mmo");
    params.set("primary-use", plays ? "gaming" : "mixed");
    const band = bandForPrice(MOUSE_PRICE_BANDS, product.price_range_usd);
    if (band) params.set("budget", band);
  } else if (product.category === "audio") {
    const a = (product as AudioProduct).core_attributes;
    params.set("form-factor", audioFormFactor(a));
    params.set("mic-needs", a.audio_has_mic ? "nice-to-have" : "not-needed");
    const comfort = a.audio_comfort === "great" ? "all-day" : a.audio_comfort === "good" ? "long" : "medium";
    params.set("session-length", comfort);
    params.set("budget", priceBudgetMap[a.price_tier]);
    params.set("primary-use", product.recommendation_tags.includes("competitive") ? "competitive" : "mixed");
  } else if (product.category === "keyboard") {
    const k = (product as KeyboardProduct).core_attributes;
    params.set("primary-use", product.recommendation_tags.includes("competitive") ? "competitive-gaming" : "productivity");
    // Map form factor
    const ffMap: Record<string, string> = {
      "60_percent": "60-65-percent",
      "65_percent": "60-65-percent",
      "75_percent": "75-percent",
      "tkl_80_percent": "tkl",
      "full_size_100_percent": "full-size",
      "96_percent": "full-size",
      "alice": "full-size",
      "ortholinear": "full-size",
      "split": "full-size",
    };
    params.set("form-factor", ffMap[k.keyboard_form_factor] ?? "full-size");
    params.set("switch-type", k.keyboard_switch_feel ?? "no-preference");
    params.set("gaming-features", k.keyboard_supports_rapid_trigger ? "essential" : "nice-to-have");
    params.set("connectivity", k.wireless ? "wireless-preferred" : "wired-preferred");
    params.set("priority-feature", "performance");
    params.set("budget", priceBudgetMap[k.price_tier]);
  } else if (product.category === "monitor") {
    const mn = (product as MonitorProduct).core_attributes;
    params.set("primary-use", product.recommendation_tags.includes("gaming") ? "gaming" : "mixed");
    params.set("size-preference", mn.monitor_size_class === "super_ultrawide" ? "ultrawide" : mn.monitor_size_class);
    // The quiz has nothing above 4K
    params.set("resolution", ["5k", "8k"].includes(mn.monitor_resolution_class) ? "4k" : mn.monitor_resolution_class);
    const rr = mn.monitor_max_refresh_hz < 100 ? "basic" : mn.monitor_max_refresh_hz < 200 ? "standard" : "high";
    params.set("refresh-rate", rr);
    const ptMap: Record<string, string> = { IPS: "ips", VA: "va", OLED: "oled", "QD-OLED": "oled", TN: "ips", "Mini-LED": "ips" };
    params.set("panel-type", ptMap[mn.monitor_panel_type] ?? "ips");
    const band = bandForPrice(MONITOR_PRICE_BANDS, product.price_range_usd);
    if (band) params.set("budget", band);
  }
  return params;
}
