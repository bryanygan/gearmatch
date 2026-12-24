import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import CategoryCardsV2 from "@/components/landing-v2/CategoryCardsV2";
import HeroV2 from "@/components/landing-v2/HeroV2";
import { getMatchQuality } from "@/lib/scoring";
import faqSource from "../pages/FAQPage.tsx?raw";

it("describes the same score tiers as the scoring engine", () => {
  const tiers = [...faqSource.matchAll(/<strong>(\w+ Match) \((\d+)(?:-(\d+))?%\)<\/strong>/g)];
  expect(tiers).toHaveLength(6);
  for (const [, label, low, high] of tiers) {
    expect(getMatchQuality(Number(low)), label).toBe(label);
    expect(getMatchQuality(Number(high ?? low)), label).toBe(label);
  }
});

it("shows the headline without waiting for an animation", () => {
  render(<MemoryRouter><HeroV2 /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1 }).className).not.toContain("opacity-0");
});

it("does not advertise a switches quiz", () => {
  render(<MemoryRouter><CategoryCardsV2 /></MemoryRouter>);
  expect(screen.queryByText("KEYBOARD SWITCHES")).toBeNull();
});
