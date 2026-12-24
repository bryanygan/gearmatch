import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { expect, it } from "vitest";
import CategoryCardsV2 from "@/components/landing-v2/CategoryCardsV2";
import HeroV2 from "@/components/landing-v2/HeroV2";
import { audioRules, getMatchQuality, keyboardRules, monitorRules, mouseRules } from "@/lib/scoring";
import FAQPage from "@/pages/FAQPage";
import HowItWorksPage from "@/pages/HowItWorksPage";
import IndexV2 from "@/pages/IndexV2";
import faqSource from "../pages/FAQPage.tsx?raw";

it("describes the same score tiers as the scoring engine", () => {
  const tiers = [...faqSource.matchAll(/<strong>(\w+ Match) \((\d+)(?:-(\d+))?%\)<\/strong>/g)];
  expect(tiers).toHaveLength(6);
  for (const [, label, low, high] of tiers) {
    expect(getMatchQuality(Number(low)), label).toBe(label);
    expect(getMatchQuality(Number(high ?? low)), label).toBe(label);
  }
});

it("discloses every rule count and the factors that ignore the answers", () => {
  render(<MemoryRouter><FAQPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole("button", { name: "How is the scoring calculated?" }));
  const main = screen.getByRole("main");
  expect(main).toHaveTextContent(`Mice (${mouseRules.length} rules)Grip Fit 16%`);
  expect(main).toHaveTextContent(`Audio (${audioRules.length} rules)`);
  expect(main).toHaveTextContent(`Keyboards (${keyboardRules.length} rules)`);
  expect(main).toHaveTextContent(`Monitors (${monitorRules.length} rules)`);
  for (const factor of ["Availability", "Data confidence", "Value", "RTINGS scores"]) {
    expect(screen.getByText(factor)).toBeInTheDocument();
  }
});

it.each([["FAQ", FAQPage], ["How It Works", HowItWorksPage], ["landing", IndexV2]])(
  "has one main landmark on the %s page", (_, Page) => {
    render(<MemoryRouter><Page /></MemoryRouter>);
    expect(screen.getAllByRole("main")).toHaveLength(1);
  });

it("shows the headline without waiting for an animation", () => {
  render(<MemoryRouter><HeroV2 /></MemoryRouter>);
  expect(screen.getByRole("heading", { level: 1 }).className).not.toContain("opacity-0");
});

it("does not advertise a switches quiz", () => {
  render(<MemoryRouter><CategoryCardsV2 /></MemoryRouter>);
  expect(screen.queryByText("KEYBOARD SWITCHES")).toBeNull();
});
