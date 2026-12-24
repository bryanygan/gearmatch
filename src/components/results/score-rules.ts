/** Rule names already read well, apart from this one. */
export function getRuleLabel(name: string): string {
  return name === "quality_availability" ? "Quality & Availability" : name;
}

/** Percentage of the total score that each rule decides, keyed by rule name. */
export function getRuleShares(rules: { name: string; weight: number }[]): Record<string, number> {
  const total = rules.reduce((sum, rule) => sum + rule.weight, 0);
  return Object.fromEntries(rules.map((rule) => [rule.name, (rule.weight / total) * 100]));
}

/**
 * Explanations for the scoring rules, keyed by the rule's `name` in
 * src/lib/scoring. Rules with the same name in several categories share a text.
 */
export const SCORE_RULE_HELP: Record<string, string> = {
  // Mouse
  "Grip Fit": "How well the mouse shape supports your grip style",
  "Size & Hand Match": "How well the mouse dimensions match your hand size",
  "Weight Preference": "How well the mouse weight matches your preference",
  "Connection Type": "Whether the mouse matches your wired/wireless preference",
  "Use Case Fit": "How well suited the mouse is for your primary use case",
  Handedness: "Whether the mouse suits the hand you use",
  "Shape Profile": "How well the hump and overall shape match your preference",
  "Gaming Genre": "How well the mouse suits the games you play",
  "Button Needs": "Whether the mouse has the number of buttons you want",
  // Audio
  Microphone: "How well the microphone matches your needs",
  "Comfort & Session": "Predicted comfort for your session length",
  "Sound Signature": "How well the tuning matches the sound you prefer",
  "Wireless Preference": "Whether it matches your wired/wireless preference",
  "Noise Environment": "How well its isolation suits the noise around you",
  // Keyboard
  "Switch Type": "How well the switch type matches your preference",
  "Gaming Features": "How well gaming-specific features match your needs",
  Connectivity: "Whether connectivity options match your preference",
  "Priority Feature": "How well the keyboard's strengths match your priority",
  "Switch Technology": "How well the switch technology matches your preference",
  "Media Controls": "Whether it has the media controls you want",
  "Keycap Material": "Whether the keycaps use the material you prefer",
  // Monitor
  "Primary Use Fit": "How well suited the monitor is for your primary use",
  "Size Match": "Whether the screen size matches your preference",
  "Resolution Match": "Whether the resolution matches your preference",
  "Refresh Rate Match": "Whether the refresh rate meets your needs",
  "Panel Type Match": "How well the panel technology fits your preference",
  "Color Accuracy": "How well the color accuracy fits your needs",
  "HDR Performance": "How well HDR performance matches your requirements",
  "Features Match": "How well extra features (USB-C, ergonomics, etc.) match",
  "Curved Preference": "Whether flat/curved matches your preference",
  // Several categories
  "Primary Use": "How well suited this is for your primary use",
  "Form Factor": "Whether the size and form factor match your preference",
  Budget: "How well the price fits your budget",
  "Budget Match": "How well the price fits your budget",
  "Bonus Points": "Extra points for value picks and standout features",
  quality_availability: "How easy it is to buy, how reliable our data is, RTINGS scores where available, and value picks",
};
