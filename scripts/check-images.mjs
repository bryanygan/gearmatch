// Checks that every recommended product's picture still loads.
// Usage: npm run check:images, or node scripts/check-images.mjs [--json out.json]
// Exits 1 when any picture is gone (404/410, or not an image). Hosts that
// refuse automated requests or time out are listed as warnings only, because
// the picture may still load for visitors.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const CATEGORIES = ["mice", "audio", "keyboards", "monitors"];
const PER_HOST = 8;
const TIMEOUT_MS = 20_000;
const HEADERS = {
  "user-agent": "Mozilla/5.0 (compatible; catalog-link-check)",
  accept: "image/avif,image/webp,image/*,*/*;q=0.8",
};

/** @returns {"ok" | "broken" | "unsure"} */
export function classify(status, contentType) {
  if (status === 404 || status === 410) return "broken";
  if (status !== 200 || !contentType) return "unsure";
  if (/^(image\/|application\/octet-stream|binary\/octet-stream)/i.test(contentType)) return "ok";
  return "broken";
}

async function check(url) {
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(TIMEOUT_MS) });
      await response.body?.cancel();
      const type = response.headers.get("content-type");
      const result = classify(response.status, type);
      if (result === "ok" || attempt === 1) return { result, detail: `${response.status} ${type ?? ""}`.trim() };
    } catch (error) {
      if (attempt === 1) return { result: "unsure", detail: String(error.cause?.code ?? error.name) };
    }
    await new Promise((resolve) => setTimeout(resolve, 1500));
  }
}

async function main() {
  const root = fileURLToPath(new URL("../src/data/products/", import.meta.url));
  const byUrl = new Map();
  for (const category of CATEGORIES) {
    for (const product of JSON.parse(readFileSync(`${root}${category}.json`, "utf8"))) {
      if (!product.image_url || product.recommendation_tags.includes("discontinued")) continue;
      byUrl.set(product.image_url, [...(byUrl.get(product.image_url) ?? []), product.id]);
    }
  }

  const byHost = Map.groupBy(byUrl.keys(), (url) => new URL(url).host);
  const problems = [];
  await Promise.all(
    [...byHost.values()].flatMap((urls) => {
      const queue = [...urls];
      return Array.from({ length: PER_HOST }, async () => {
        for (let url = queue.shift(); url; url = queue.shift()) {
          const { result, detail } = await check(url);
          if (result !== "ok") problems.push({ result, detail, url, products: byUrl.get(url) });
        }
      });
    }),
  );

  const broken = problems.filter((p) => p.result === "broken");
  const unsure = problems.filter((p) => p.result === "unsure");
  const print = (p) => console.log(`  ${p.products.join(", ")}: ${p.detail}\n    ${p.url}`);
  console.log(`Checked ${byUrl.size} pictures: ${broken.length} broken, ${unsure.length} could not be confirmed.`);
  if (broken.length) console.log("\nBroken:"), broken.forEach(print);
  if (unsure.length) console.log("\nCould not be confirmed:"), unsure.forEach(print);

  const jsonAt = process.argv.indexOf("--json");
  if (jsonAt > 0) writeFileSync(process.argv[jsonAt + 1], JSON.stringify(problems, null, 2));
  if (broken.length) process.exitCode = 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
