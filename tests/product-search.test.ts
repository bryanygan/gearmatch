// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { onRequestGet } from "../functions/api/products/search";

function search(fetch: () => Promise<Response>, category = "") {
  const request = new Request(`https://gearmatch.app/api/products/search?q=viper&limit=1${category}`);
  return onRequestGet({ request, env: { ASSETS: { fetch } } } as unknown as Parameters<typeof onRequestGet>[0]);
}

describe("product search API", () => {
  const product = { id: "viper", rtings_scores: { work: 7 } };

  it("distinguishes a unique hit from another match across categories", async () => {
    const unique = await search(async () => Response.json([product]), "&category=mouse");
    expect(await unique.json()).toMatchObject({ data: [product], returnedResults: 1, hasMore: false });
    const more = await search(async () => Response.json([product]));
    expect(await more.json()).toMatchObject({ data: [product], returnedResults: 1, hasMore: true });
  });

  it("rejects incomplete results when a needed catalog is missing, malformed or offline", async () => {
    for (const fail of [
      async () => new Response(null, { status: 404 }),
      async () => new Response("not JSON"),
      async () => { throw new Error("offline"); },
    ]) {
      const fetch = vi.fn(fail).mockResolvedValueOnce(Response.json([product]));
      expect((await search(fetch)).status).toBe(503);
    }
  });
});
