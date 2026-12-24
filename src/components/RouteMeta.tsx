import { useEffect } from "react";
import { useLocation } from "react-router-dom";

const SITE_URL = "https://gearmatch.app";

const DEFAULT_TITLE = "GearMatch - Find Your Perfect Peripherals";

const PAGE_TITLES: Record<string, string> = {
  "/": DEFAULT_TITLE,
  "/quiz/mouse": "Mouse Quiz — GearMatch",
  "/quiz/audio": "Audio Quiz — GearMatch",
  "/quiz/keyboard": "Keyboard Quiz — GearMatch",
  "/quiz/monitor": "Monitor Quiz — GearMatch",
  "/browse": "Browse Gear — GearMatch",
  "/loadout": "Loadout Builder — GearMatch",
  "/how-it-works": "How It Works — GearMatch",
  "/about": "About — GearMatch",
  "/faq": "FAQ — GearMatch",
  "/contact": "Contact — GearMatch",
  "/privacy": "Privacy Policy — GearMatch",
  "/terms": "Terms of Service — GearMatch",
  "/affiliate-disclosure": "Affiliate Disclosure — GearMatch",
};

const PAGE_DESCRIPTIONS: Record<string, string> = {
  "/": "Personalized gaming peripheral recommendations. Take a short quiz to find a mouse, headset, keyboard or monitor that fits you.",
  "/quiz/mouse": "Answer a few questions about your hand size, grip and games to find a gaming mouse that fits.",
  "/quiz/audio": "Find a headset, headphones, IEMs or earbuds that match how you listen and play.",
  "/quiz/keyboard": "Find a keyboard by size, switch feel, gaming features and budget.",
  "/quiz/monitor": "Find a monitor by size, resolution, refresh rate, panel type and budget.",
  "/browse": "Browse and filter mice, audio gear, keyboards and monitors by price and connection.",
  "/loadout": "Build a complete gaming setup, see the approximate total price and share it.",
  "/how-it-works": "How GearMatch scores products against your quiz answers.",
  "/about": "What GearMatch is and why it exists.",
  "/faq": "Answers to common questions about GearMatch recommendations, data and prices.",
  "/contact": "Get in touch with GearMatch.",
  "/privacy": "GearMatch privacy policy.",
  "/terms": "GearMatch terms of service.",
  "/affiliate-disclosure": "How GearMatch uses affiliate links.",
};

function headElement(tag: "link" | "meta", attribute: string, value: string): Element {
  const existing = document.head.querySelector(`${tag}[${attribute}="${value}"]`);
  if (existing) return existing;
  const element = document.createElement(tag);
  element.setAttribute(attribute, value);
  document.head.append(element);
  return element;
}

/**
 * Keeps the canonical URL, title, description, social cards and robots tags in step with the route.
 * Quiz results and unknown URLs are not useful in search, so they are noindex.
 */
export default function RouteMeta() {
  const { pathname } = useLocation();

  useEffect(() => {
    const path = pathname.replace(/\/+$/, "") || "/";
    const description = PAGE_DESCRIPTIONS[path];
    const resolvedDescription = description ?? PAGE_DESCRIPTIONS["/"];
    const resolvedTitle = PAGE_TITLES[path] ?? DEFAULT_TITLE;
    const url = `${SITE_URL}${path}`;

    headElement("meta", "name", "robots").setAttribute("content", description ? "index, follow" : "noindex");
    headElement("link", "rel", "canonical").setAttribute("href", url);
    headElement("meta", "property", "og:url").setAttribute("content", url);
    headElement("meta", "property", "og:title").setAttribute("content", resolvedTitle);
    headElement("meta", "property", "og:description").setAttribute("content", resolvedDescription);
    headElement("meta", "name", "twitter:title").setAttribute("content", resolvedTitle);
    headElement("meta", "name", "twitter:description").setAttribute("content", resolvedDescription);
    headElement("meta", "name", "description").setAttribute("content", resolvedDescription);
  }, [pathname]);

  return null;
}
