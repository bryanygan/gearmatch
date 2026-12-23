export function classify(
  status: number,
  contentType: string | null,
): "ok" | "broken" | "unsure";
