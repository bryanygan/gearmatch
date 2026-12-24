// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { onRequestPost } from "../functions/api/products/filter";

const payload = JSON.stringify({
  category: "monitor",
  answers: { "primary-use": ["office"], resolution: "any", "size-preference": "any" },
});

async function post(body: string | ReadableStream<Uint8Array>, headers = {}, products: unknown[] = []) {
  const init = { method: "POST", body, headers, duplex: "half" };
  const request = new Request("https://gearmatch.app/api/products/filter", init);
  const env = { ASSETS: { fetch: async () => Response.json(products) } };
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

it("matches the app's wired and discontinued checks before capping candidates", async () => {
  // Load the app helpers through Vitest, which resolves the app's @/ aliases.
  const { supportsWired } = await vi.importActual<{ supportsWired: (p: unknown) => boolean }>(
    "../src/lib/filtering/mouse-filters"
  );
  const { isDiscontinued } = await vi.importActual<{ isDiscontinued: (p: unknown) => boolean }>(
    "../src/lib/filtering/discontinued-filter"
  );
  const dual = { wireless: true, connection_type: ["wired_usb"] };
  const products = [
    { id: "tag", core_attributes: dual, recommendation_tags: ["discontinued"] },
    { id: "nested", core_attributes: { ...dual, mouse_discontinued: true } },
    { id: "top", core_attributes: dual, mouse_discontinued: true },
    { id: "usb", core_attributes: dual },
    { id: "usb-c", core_attributes: { wireless: true, connection_type: ["wired_usb_c"] } },
    { id: "wired", core_attributes: { wireless: false } },
    { id: "wireless", core_attributes: { wireless: true } },
  ];
  const answers = {
    "hand-size": "medium", "grip-style": ["claw"], "weight-preference": ["light"],
    wireless: "wired", "primary-use": ["precision"],
  };
  const res = await post(JSON.stringify({ category: "mouse", answers }), {}, products);
  const expected = products.filter((p) => !isDiscontinued(p) && supportsWired(p)).map((p) => p.id);
  expect(expected).toEqual(["usb", "usb-c", "wired"]);
  expect(await res.json()).toMatchObject({ candidateIds: expected, totalProducts: products.length });
});
