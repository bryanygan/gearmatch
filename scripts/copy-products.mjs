import { copyFileSync, mkdirSync, readdirSync } from "node:fs";

const source = "src/data/products";
const target = "public/data/products";
mkdirSync(target, { recursive: true });
for (const file of readdirSync(source)) {
  if (file.endsWith(".json")) copyFileSync(source + "/" + file, target + "/" + file);
}
