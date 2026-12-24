import { expect, it, vi } from "vitest";

/** The server lines' words that won't load (server-line.ts): asked for once, then only when the device is back online. */
const load = vi.hoisted(() => vi.fn(() => Promise.reject(new Error("offline"))));
vi.mock("../src/i18n/index.ts", async (real) => ({ ...(await real<object>()), lang: () => "de", wordsHere: () => false, loadWords: load }));

it("a failure isn't asked again by every line, only once back online", async () => {
  const device = new EventTarget();
  vi.stubGlobal("addEventListener", device.addEventListener.bind(device));
  const { fromServer, loadServerWords } = await import("../src/i18n/server-line.ts");
  await loadServerWords();
  for (let i = 0; i < 5; i++) expect(fromServer("No such player.")).toBe("No such player.");
  await loadServerWords();
  expect(load).toHaveBeenCalledTimes(1);
  device.dispatchEvent(new Event("online"));
  await loadServerWords();
  fromServer("No such player.");
  expect(load).toHaveBeenCalledTimes(2);
  vi.unstubAllGlobals();
});
