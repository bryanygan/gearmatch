// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { onRequestPost } from "../functions/api/products/filter";

const payload = JSON.stringify({
  category: "monitor",
  answers: { "primary-use": ["office"], resolution: "any", "size-preference": "any" },
});

async function post(body: string | ReadableStream<Uint8Array>, headers = {}) {
  const init = { method: "POST", body, headers, duplex: "half" };
  const request = new Request("https://gearmatch.app/api/products/filter", init);
  const env = { ASSETS: { fetch: async () => Response.json([]) } };
  return onRequestPost({ request, env } as unknown as Parameters<typeof onRequestPost>[0]);
}

describe("filter body limits", () => {
  it("accepts a valid request at the limit and rejects malformed JSON", async () => {
    expect((await post(payload.padEnd(10_000))).status).toBe(200);
    expect((await post("{")).status).toBe(400);
  });

  it("rejects an oversized declared length or multi-byte body", async () => {
    expect((await post(payload, { "Content-Length": "10001" })).status).toBe(413);
    expect((await post("€".repeat(3400))).status).toBe(413);
  });

  it("stops reading when an unbounded stream crosses the limit", async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      pull(controller) { controller.enqueue(new Uint8Array(6000)); },
      cancel,
    });
    expect((await post(stream)).status).toBe(413);
    expect(cancel).toHaveBeenCalledOnce();
  });
});
