import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { CURATED_LOADOUTS } from "@/data/curated-loadouts";
import HeroV2 from "@/components/landing-v2/HeroV2";
import NavbarV2 from "@/components/landing-v2/NavbarV2";
import RouteMeta from "@/components/RouteMeta";
import RadialCenter from "@/components/loadout/RadialCenter";
import ProductSpecBadges from "@/components/loadout/ProductSpecBadges";
import ProductListItem from "@/components/loadout/ProductListItem";
import NotFound from "@/pages/NotFound";
import audio from "@/data/products/audio.json";
import keyboards from "@/data/products/keyboards.json";
import mice from "@/data/products/mice.json";
import monitors from "@/data/products/monitors.json";
import { isDiscontinued } from "@/lib/filtering/discontinued-filter";
import type { AnyProduct, MouseProduct } from "@/types/products";

const allProducts = [...mice, ...audio, ...keyboards, ...monitors] as unknown as AnyProduct[];
const productsById = new Map(allProducts.map((p) => [p.id, p]));

describe("curated loadouts", () => {
  it("matches every curated item ID to an active product and exact display name", () => {
    const items = CURATED_LOADOUTS.flatMap((loadout) => loadout.items);
    expect(items.length).toBeGreaterThanOrEqual(16);

    for (const item of items) {
      const product = productsById.get(item.productId);
      expect(product, `Missing product for ${item.productId}`).toBeDefined();
      expect(product?.category, item.productId).toBe(item.category);
      expect(product && isDiscontinued(product), item.productId).toBe(false);
      expect(item.name, item.productId).toBe(product?.name);
      expect(item.name, item.productId).not.toBe(item.productId);
      expect(item.name, item.productId).not.toMatch(/^[a-z0-9]+(_[a-z0-9]+)+$/);
    }
  });

  it("renders exact product display names on HeroV2 with no raw snake_case IDs", () => {
    render(
      <MemoryRouter>
        <HeroV2 />
      </MemoryRouter>,
    );

    for (const item of CURATED_LOADOUTS.flatMap((loadout) => loadout.items)) {
      expect(screen.getByText(item.name)).toBeInTheDocument();
      expect(screen.queryByText(item.productId)).toBeNull();
    }
  });
});

describe("catalog data fixes", () => {
  it("marks BenQ ZOWIE XL2546K as a TN panel", () => {
    const xl2546k = monitors.find((m) => m.id === "benq_zowie_xl2546k");
    expect(xl2546k?.core_attributes.monitor_panel_type).toBe("TN");
  });

  it("has no active low-confidence mice priced between $1 and $9", () => {
    const suspicious = (mice as unknown as MouseProduct[]).filter(
      (m) =>
        m.price_range_usd[0] > 0 &&
        m.price_range_usd[0] < 10 &&
        m.data_quality?.data_confidence === "low" &&
        !(m.recommendation_tags ?? []).includes("discontinued"),
    );
    expect(suspicious.map((m) => m.id)).toEqual([]);
  });
});

describe("landing, nav, meta and loadout polish", () => {
  it("updates Open Graph and Twitter title/description tags on route change", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/about"]}>
        <RouteMeta />
      </MemoryRouter>,
    );

    expect(document.head.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(
      "About — GearMatch",
    );
    expect(document.head.querySelector('meta[property="og:description"]')?.getAttribute("content")).toBe(
      "What GearMatch is and why it exists.",
    );
    expect(document.head.querySelector('meta[name="twitter:title"]')?.getAttribute("content")).toBe(
      "About — GearMatch",
    );
    expect(document.head.querySelector('meta[name="twitter:description"]')?.getAttribute("content")).toBe(
      "What GearMatch is and why it exists.",
    );
    unmount();
  });

  it("closes the mobile navbar menu on Escape and restores focus to the toggle button", () => {
    render(
      <MemoryRouter>
        <NavbarV2 />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole("button", { name: "Toggle navigation menu" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(toggle);
  });

  it("ignores default-prevented Escape events so dialogs close before the mobile menu", () => {
    render(
      <MemoryRouter>
        <NavbarV2 />
      </MemoryRouter>,
    );

    const toggle = screen.getByRole("button", { name: "Toggle navigation menu" });
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const consumedEscape = new KeyboardEvent("keydown", { key: "Escape", cancelable: true, bubbles: true });
    consumedEscape.preventDefault();
    document.dispatchEvent(consumedEscape);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    fireEvent.keyDown(document, { key: "Escape" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(document.activeElement).toBe(toggle);
  });

  it("uses singular '1 item' and plural '2 items' in RadialCenter", () => {
    const oneItem = {
      mouse: [{ productId: "m1", category: "mouse" as const, addedAt: 1 }],
      audio: [],
      keyboard: [],
      monitor: [],
    };
    const { rerender } = render(
      <svg>
        <RadialCenter
          cx={100}
          cy={100}
          radius={80}
          loadoutName={null}
          isModified={false}
          itemsByCategory={oneItem}
          totalPriceLabel="$50"
          onDeselect={() => {}}
        />
      </svg>,
    );
    expect(screen.getByText("1 item")).toBeInTheDocument();

    rerender(
      <svg>
        <RadialCenter
          cx={100}
          cy={100}
          radius={80}
          loadoutName={null}
          isModified={false}
          itemsByCategory={{
            ...oneItem,
            keyboard: [{ productId: "k1", category: "keyboard" as const, addedAt: 1 }],
          }}
          totalPriceLabel="$150"
          onDeselect={() => {}}
        />
      </svg>,
    );
    expect(screen.getByText("2 items")).toBeInTheDocument();
  });

  it("labels mouse_sensor_class explicitly in ProductSpecBadges", () => {
    const sampleMouse = mice.find((m) => m.core_attributes.mouse_sensor_class === "great") as unknown as MouseProduct;
    render(<ProductSpecBadges product={sampleMouse} accentColor="#00FF9D" />);
    expect(screen.getByText("Sensor: Great")).toBeInTheDocument();
  });

  it("renders retailer link text instead of generic 'Affiliate link' in ProductListItem", () => {
    const amazonMouse = mice.find(
      (m) => m.product_url?.includes("amazon.com/dp/"),
    ) as unknown as MouseProduct;
    render(
      <ProductListItem
        product={amazonMouse}
        isSelected={false}
        accentColor="#00FF9D"
        onToggle={() => {}}
      />,
    );
    expect(screen.getByRole("link", { name: new RegExp(amazonMouse.name) })).toHaveTextContent("Amazon");
    expect(screen.queryByText("Affiliate link")).toBeNull();
    expect(screen.getByText("(affiliate)")).toBeInTheDocument();
  });

  it("renders a styled NotFound page with Home and Browse links", () => {
    render(
      <MemoryRouter initialEntries={["/does-not-exist"]}>
        <NotFound />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("404");
    expect(screen.getByRole("link", { name: /Back to Home/i })).toHaveAttribute("href", "/");
    expect(screen.getByRole("link", { name: /Browse Gear/i })).toHaveAttribute("href", "/browse");
  });
});
