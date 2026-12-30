import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADMIN, TRACKERS, TUTORIAL } from "@chessroyale/core";
import type { Profile } from "../src/account.ts";

/** The one switch for an admin's tools (Dec 30; docs/decisions/2026-12-30-admin-sweep.md): src/admin-tools.ts, src/admin-view.ts. */

const SRC = fileURLToPath(new URL("../src/", import.meta.url));

/** Who may read the account's own word on admins: the switch, the account it filters, and the test switches (handed the filtered one). */
const MAY_READ = ["account.ts", "admin-tools.ts", "admin-view.ts", "test-switches.ts"];

/** A profile's `admin` read straight: `profile.admin`, `me?.admin`, `{ admin } = profile`. (An item copy's own `admin` isn't a profile's.) */
const READS = /\b(?:profile|me|p|mine|acct|user|u)\s*[?!]?\s*\.\s*admin\b|\badmin\b[^{}\n]*\}\s*=\s*(?:profile|me|account\(\)|useAccount\(\))/;

describe("one place decides", () => {
  it("no other file reads the profile's `admin`: it asks adminTools()", () => {
    const files = (readdirSync(SRC, { recursive: true }) as string[]).map((f) => f.replaceAll("\\", "/")).filter((f) => /\.tsx?$/.test(f));
    expect(files.length).toBeGreaterThan(300);
    const found = files.filter((f) => !MAY_READ.includes(f)).filter((f) => READS.test(readFileSync(SRC + f, "utf8")));
    expect(found).toEqual([]);
  });
  it("the check sees each way of reading it", () => {
    for (const s of ["!!profile?.admin", "account().profile?.admin", "profile!.admin", "me?.admin && x", "const { admin } = profile"]) expect(READS.test(s), s).toBe(true);
    for (const s of ["adminTools()", "a.admin === b.admin", 'kind === "admin"', "shop.admin?.includes(id)"]) expect(READS.test(s), s).toBe(false);
  });
});

const profile = (admin: boolean) =>
  ({
    user: { id: "u", name: "Pat", icon: "", signedIn: true, email: null, google: false },
    ...(admin ? { admin: true, autochessOpen: true } : {}),
    shop: { coins: 40, owned: ["king-holy", "king-green", "king-red"], equipped: { king: "king-red" }, chat: {}, board: "admin:walnut", champions: [], admin: ["king-red"] },
    locker: {
      items: [{ id: "i1", def: "top-hat" }, { id: "admin:x", def: "crown" }],
      equipped: { head: "admin:x", body: "i1" },
      look: { head: { def: "crown" }, body: { def: "top-hat" } },
      scoresheets: { found: 1 },
      chest: { opened: false },
      tutorialCrates: [],
    },
  }) as unknown as Profile;

/** account.ts loaded fresh, its server answering with this profile. */
async function load(admin: boolean, kept?: string) {
  vi.resetModules();
  const store = new Map<string, string>(kept === undefined ? [] : [["hunchess.adminTools", kept]]);
  const reload = vi.fn();
  vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  vi.stubGlobal("location", { search: "?debug", pathname: "/", href: "http://x/", reload });
  vi.stubGlobal("fetch", async (url: string) => new Response(JSON.stringify(String(url).includes("/api/auth/config") ? { accounts: true, google: false, email: false } : profile(admin)), { headers: { "content-type": "application/json" } }));
  const account = await import("../src/account.ts");
  const tools = await import("../src/admin-tools.ts");
  const view = await import("../src/admin-view.ts");
  const switches = await import("../src/test-switches.ts");
  await account.loadAccount();
  return { account, tools, view, switches, store, reload };
}

describe("See the game as a player", () => {
  beforeEach(() => void vi.stubEnv("DEV", false));
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("an admin's tools show as the setting says until they choose: on today", async () => {
    expect(ADMIN.toolsShown).toBe(true);
    const { account, tools, switches } = await load(true);
    expect(tools.adminTools()).toBe(true);
    expect(tools.seeingAsPlayer()).toBe(false);
    expect(account.account().profile?.admin).toBe(true);
    expect(switches.testParams().has("debug")).toBe(true);
  });

  it("on: the account reads as a player's, the test switches are off, and it's kept on the device", async () => {
    const { account, tools, switches, store, reload } = await load(true);
    tools.showAdminTools(false);
    expect(reload).toHaveBeenCalledOnce();
    expect(store.get("hunchess.adminTools")).toBe("0");
    expect([tools.adminTools(), tools.seeingAsPlayer(), tools.adminAccount()]).toEqual([false, true, true]);
    expect(switches.testSwitchesAllowed()).toBe(false);
    const p = account.account().profile!;
    expect("admin" in p || "autochessOpen" in p || "admin" in p.shop!).toBe(false);
    expect(account.account().profile).toBe(p);
    tools.showAdminTools(true);
    expect(tools.adminTools()).toBe(true);
  });

  it("kept from before: hidden from the first answer, and shown again by choice", async () => {
    expect((await load(true, "0")).tools.adminTools()).toBe(false);
    expect((await load(true, "1")).tools.adminTools()).toBe(true);
  });

  it("a player is one whatever the device keeps", async () => {
    for (const kept of [undefined, "0", "1"]) {
      const { tools, switches } = await load(false, kept);
      expect([tools.adminTools(), tools.seeingAsPlayer(), tools.adminAccount(), switches.testSwitchesAllowed()], String(kept)).toEqual([false, false, false, false]);
    }
  });

  it("the boards for White and Black (Dec 30): an admin's own copy is gone from either place and from Random's boards, the one the account owns stays", async () => {
    const mine = ["board-walnut", "xmas-1"];
    const theirs = ["admin:christmas-board", "board-snow"];
    const base = profile(true);
    const { account, tools } = await load(true);
    for (const [w, b] of [...theirs.flatMap((t) => mine.flatMap((m) => [[t, m], [m, t]])), theirs, ["random", theirs[0]]] as [string, string][]) {
      const shop = { ...base.shop!, owned: ["king-holy", "board-walnut", "board-snow"], admin: ["board-snow"], board: w === "random" ? null : w, boards: { w, b } };
      const items = [{ id: "xmas-1", def: "christmas-board" }, { id: "admin:christmas-board", def: "christmas-board" }];
      vi.stubGlobal("fetch", async (url: string) => Response.json(String(url).includes("/api/auth/config") ? { accounts: true, google: false, email: false } : { ...base, shop, locker: { ...base.locker!, items } }));
      await account.loadAccount();
      tools.showAdminTools(true);
      expect(account.boardsOn()).toEqual({ w, b });
      expect(account.accountBoards().owned).toEqual(["walnut", "snow", "christmas"]);
      tools.showAdminTools(false);
      const kept = (id: string) => (theirs.includes(id) ? null : id);
      expect(account.boardsOn(), `${w}, ${b}`).toEqual({ w: kept(w), b: kept(b) });
      expect(account.accountBoards().owned).toEqual(["walnut", "christmas"]);
      expect(Object.values(account.account().profile!.shop!.boards!).filter((id) => id?.startsWith("admin:"))).toEqual([]);
    }
  });

  it("the admin's copies, and what isn't open to players yet, are gone; what the account owns stays", async () => {
    const { view } = await load(true);
    const p = view.playerView(profile(true));
    expect(p.shop!.owned).toEqual(["king-holy", "king-green"]);
    expect(p.shop!.equipped).toEqual({ king: "king-holy" });
    expect(p.shop!.board).toBeNull();
    expect(p.shop!.coins).toBe(40);
    expect(p.locker!.items.map((i) => i.id)).toEqual(["i1"]);
    expect(p.locker!.equipped).toEqual({ body: "i1" });
    expect(Object.keys(p.locker!.look)).toEqual(["body"]);
    expect("scoresheets" in p.locker!).toBe(TRACKERS.enabled);
    expect("chest" in p.locker!).toBe(TUTORIAL.live);
    expect("tutorialCrates" in p.locker!).toBe(TUTORIAL.live);
  });
});
