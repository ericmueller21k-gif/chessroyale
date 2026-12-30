import { afterEach, expect, it, vi } from "vitest";

/**
 * What a game added to your worn etchings (the end page's line, scoresheets/EndScoresheets.tsx): against the counts from before the game,
 * however often the profile was read again since. A 1 v 1 reads it as its outcome comes, a raid once more for its boss token (Dec 30).
 */
const etch = (id: string, slot: number, count: number) => ({ id, etching: "taken", tier: "silver", slot, count, moves: 0, checks: 0, madeAt: 0 });

async function open(count = 41) {
  let etchings = { crown: [etch("e1", 0, count)] };
  vi.stubGlobal("localStorage", { getItem: () => null, setItem: () => undefined, removeItem: () => undefined });
  vi.stubGlobal("location", { search: "", pathname: "/", href: "https://test.local/", origin: "https://test.local" });
  const locker = () => ({ items: [{ id: "crown", def: "crown" }], equipped: { head: "crown" }, scoresheets: { etchings, forges: [], blocks: {} } });
  vi.stubGlobal("fetch", async (path: string) => {
    if (path.startsWith("/api/auth/config")) return Response.json({ accounts: true, google: false, email: false });
    if (path.startsWith("/api/scoresheets")) return Response.json({ etchings });
    if (path.startsWith("/api/me")) return Response.json({ user: { id: "u", name: "P", icon: "", signedIn: true, email: null, google: false }, stats: {}, rating: null, recent: [], locker: locker() });
    return Response.json({});
  });
  vi.resetModules();
  const account = await import("../src/account.ts");
  const { scoresheetsMovedBy } = await import("../src/scoresheets/EndScoresheets.tsx");
  await account.loadAccount();
  return {
    refresh: account.refreshProfile,
    /** The server's counts now: the crown's, and a second etching's once it's made. */
    server: (first: number, second?: number) => void (etchings = { crown: [etch("e1", 0, first), ...(second === undefined ? [] : [etch("e2", 1, second)])] }),
    added: async () => Object.fromEntries((await scoresheetsMovedBy({})).flatMap((m) => Object.entries(m.plus).map(([id, c]) => [id, c.count]))),
  };
}
afterEach(() => vi.unstubAllGlobals());

it("a game's end that read the profile again first, once or twice, still says what the game added", async () => {
  const me = await open();
  me.server(43);
  await me.refresh();
  await me.refresh();
  expect(await me.added()).toEqual({ e1: 2 });
});

it("the next game says only its own, with the profile read again or not", async () => {
  const me = await open();
  me.server(43);
  await me.refresh();
  await me.added();
  me.server(46);
  expect(await me.added()).toEqual({ e1: 3 });
  await me.refresh();
  me.server(47);
  await me.refresh();
  expect(await me.added()).toEqual({ e1: 1 });
  await me.refresh();
  expect(await me.added()).toEqual({});
});

it("an etching made since the last end page has its first game's line too", async () => {
  const me = await open();
  me.server(43);
  await me.added();
  me.server(43, 0);
  await me.refresh();
  me.server(44, 1);
  await me.refresh();
  expect(await me.added()).toEqual({ e1: 1, e2: 1 });
});
