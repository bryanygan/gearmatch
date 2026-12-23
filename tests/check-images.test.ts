import { describe, expect, it } from "vitest";
import { classify } from "../scripts/check-images.mjs";

describe("picture check", () => {
  it("accepts pictures", () => {
    expect(classify(200, "image/webp")).toBe("ok");
    expect(classify(200, "binary/octet-stream")).toBe("ok");
  });

  it("reports pictures that are gone or replaced by a web page", () => {
    expect(classify(404, "image/png")).toBe("broken");
    expect(classify(410, null)).toBe("broken");
    expect(classify(200, "text/html; charset=utf-8")).toBe("broken");
  });

  it("does not call a picture broken when the site only refused to answer", () => {
    expect(classify(403, "text/html")).toBe("unsure");
    expect(classify(429, null)).toBe("unsure");
    expect(classify(503, "text/html")).toBe("unsure");
    expect(classify(200, null)).toBe("unsure");
  });
});
