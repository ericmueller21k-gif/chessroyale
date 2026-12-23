import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOSS_BRAIN } from "@chessroyale/core";

const who = { signedIn: true, admin: false, loaded: true };
vi.mock("../src/account.ts", async (orig) => ({ ...(await orig<object>()), account: () => ({ profile: who.loaded ? { admin: who.admin, user: { signedIn: who.signedIn } } : null }) }));
vi.mock("../src/maia.ts", () => ({ startMaia: vi.fn(() => null), prefetchMaia: vi.fn() }));
const { maiaEarly } = await import("../src/boss-brain.ts");
const { prefetchMaia } = await import("../src/maia.ts");

/**
 * Maia's files fetched as Boss Battle, the tower's clerk or the dungeon opens (Dec 23): about 30 MB, so never for a guest, on a
 * data-saver line, or where Maia may not play. docs/decisions/2026-12-23-easy-stand-in.md.
 */
describe("Maia's files, as a screen that leads to a boss battle opens (maiaEarly)", () => {
  const shipped = BOSS_BRAIN.forPlayers;
  const forPlayers = (on: boolean) => ((BOSS_BRAIN as { forPlayers: boolean }).forPlayers = on);
  const line = (connection?: { saveData?: boolean }) => vi.stubGlobal("navigator", { ...(connection ? { connection } : {}) });
  beforeEach(() => {
    Object.assign(who, { signedIn: true, admin: false, loaded: true });
    forPlayers(true);
    line();
    vi.mocked(prefetchMaia).mockClear();
  });
  afterEach(() => {
    forPlayers(shipped);
    vi.unstubAllGlobals();
  });
  const fetched = () => (maiaEarly(), vi.mocked(prefetchMaia).mock.calls.length);

  it("a player with an account: fetched, with or without the browser's word on its line", () => {
    expect(fetched()).toBe(1);
    line({ saveData: false });
    expect(fetched()).toBe(2);
  });
  it("a guest, or nobody known yet: not", () => {
    who.signedIn = false;
    expect(fetched()).toBe(0);
    who.loaded = false;
    expect(fetched()).toBe(0);
  });
  it("a data-saver line: not", () => {
    line({ saveData: true });
    expect(fetched()).toBe(0);
  });
  it("where Maia may not play: not, but an admin's device may", () => {
    forPlayers(false);
    expect(fetched()).toBe(0);
    who.admin = true;
    expect(fetched()).toBe(1);
  });
});
