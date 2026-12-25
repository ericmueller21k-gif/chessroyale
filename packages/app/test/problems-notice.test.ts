import { afterEach, expect, it, vi } from "vitest";
import { OPS } from "@chessroyale/core";

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it("the browser's own ResizeObserver notice isn't reported as an error; anything else on the window is", async () => {
  vi.useFakeTimers();
  const heard: Record<string, (e: unknown) => void> = {};
  const sent: string[] = [];
  vi.stubGlobal("addEventListener", (type: string, f: (e: unknown) => void) => void (heard[type] = f));
  vi.stubGlobal("document", { addEventListener: () => undefined, visibilityState: "visible" });
  vi.stubGlobal("location", { origin: "https://x.test", pathname: "/" });
  vi.stubGlobal("navigator", { userAgent: "test" });
  Object.entries({ innerWidth: 390, innerHeight: 664, devicePixelRatio: 3 }).forEach(([k, v]) => vi.stubGlobal(k, v));
  vi.stubGlobal("fetch", (_: string, o: { body: string }) => {
    sent.push(...(JSON.parse(o.body) as { errors: { message: string }[] }).errors.map((e) => e.message));
    return Promise.resolve(new Response());
  });
  vi.resetModules();
  (await import("../src/problems.ts")).watchErrors();
  for (const message of ["ResizeObserver loop completed with undelivered notifications.", "ResizeObserver is not defined"]) heard.error!({ message, error: null });
  vi.advanceTimersByTime(OPS.client.batchMs + 1);
  expect(sent).toEqual(["ResizeObserver is not defined"]);
});
