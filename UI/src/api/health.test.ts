import { afterEach, expect, it, vi } from "vitest";

import { getLiveness } from "./health";

afterEach(() => {
  vi.unstubAllGlobals();
});

it("accepts a successful liveness response", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null)));

  await expect(getLiveness()).resolves.toBe(true);
});

it("rejects an unsuccessful liveness response", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response(null, { status: 503 })),
  );

  await expect(getLiveness()).rejects.toThrow("Liveness check failed");
});
