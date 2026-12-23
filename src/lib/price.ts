/** The catalog uses [0, 0] when a retailer price is unknown. */
export function priceLabel(min: number, max: number): string {
  if (max === 0) return "Price unavailable";
  const low = "$" + min.toLocaleString("en-US");
  return min === max ? low : low + "–$" + max.toLocaleString("en-US");
}
