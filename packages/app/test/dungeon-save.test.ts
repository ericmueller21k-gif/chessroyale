import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { placeOf } from "../src/dungeon-tokens/rules.ts";
import { newRun, runFrom, saveRun, type Run } from "../src/dungeon-tokens/state.ts";
import { dungeonRunOf } from "../../server/src/dungeon.ts";
import { Checkpoints, deviceStamp, dungeonSave, forServer, hasDeviceRun, stampDevice, stamped, takeServer, type Stamped } from "../src/dungeon-tokens/server-save.ts";

/** Who's playing, for the sender's own check (server-save.ts `canSync`): an account, and whether it's a guest where sign-in is set up. */
const who = vi.hoisted(() => ({ limited: false }));
vi.mock("../src/account.ts", () => ({ account: () => ({ profile: { user: { id: "u1" } } }), limitedGuest: () => who.limited }));
vi.mock("../src/boss-tokens.ts", () => ({ accountReady: async () => true }));

/**
 * The token maze's server copy (dungeon-tokens/server-save.ts; server dungeon.ts): which copy is taken as you come in, the run as the
 * server keeps it (never with a fight waiting), the checkpoints' sender (one request at a time, the latest run winning), and that nothing
 * sends on a move or from the frame loop.
 */
const P = placeOf(HOLIDAY_MAZE);
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src/dungeon-tokens");
const at = (run: Run, savedAt: number): Stamped => ({ run, savedAt });

describe("which copy is taken as you come in (takeServer)", () => {
  const server = (savedAt: number | null, run: unknown = newRun(P)) => ({ run, savedAt });
  it("the newer wins; a tie keeps this device's", () => {
    expect(takeServer({ has: true, savedAt: 100 }, server(101))).toBe(true);
    expect(takeServer({ has: true, savedAt: 100 }, server(100))).toBe(false);
    expect(takeServer({ has: true, savedAt: 100 }, server(99))).toBe(false);
  });
  it("nothing on the server, or no answer, keeps this device's", () => {
    expect(takeServer({ has: true, savedAt: 100 }, null)).toBe(false);
    expect(takeServer({ has: true, savedAt: 100 }, server(null, null))).toBe(false);
    expect(takeServer({ has: false, savedAt: null }, server(null, null))).toBe(false);
  });
  it("a device with no run takes the server's; so does a run kept before the stamps (none), which is older than any copy the server holds", () => {
    expect(takeServer({ has: false, savedAt: null }, server(5))).toBe(true);
    expect(takeServer({ has: true, savedAt: null }, server(5))).toBe(true);
    expect(takeServer({ has: true, savedAt: null }, server(null, null))).toBe(false);
  });
  it("every maze's id is one the server keeps runs for (core's DUNGEON_TOKENS.saved), or its saves would be refused", () => {
    expect(DUNGEON_TOKENS.saved).toContain(HOLIDAY_MAZE.id);
  });
});

describe("the run as the server keeps it (forServer)", () => {
  it("a run with no fight goes as it is", () => {
    const r = newRun(P);
    expect(forServer(r)).toBe(r);
  });
  it("a fight waiting goes as the run stood before its move: where it started, the token back", () => {
    const r: Run = { ...newRun(P), at: { c: 17, r: 20 }, tokens: { pawn: 2, knight: null, bishop: null, rook: 0, queen: null }, fight: { minion: "jingle", from: { c: 17, r: 20 }, at: { c: 17, r: 18 }, piece: "rook" } };
    expect(forServer(r)).toEqual({ ...r, at: { c: 17, r: 20 }, tokens: { ...r.tokens, rook: 1 }, fight: null });
    // (An unlimited token stays unlimited.)
    expect(forServer({ ...r, fight: { ...r.fight!, piece: "queen" } }).tokens.queen).toBeNull();
  });
});

describe("the checkpoints' sender (Checkpoints)", () => {
  /** A server whose answers wait until `answer()`: what each send carried, and whether it was leaving. */
  function server(ok = true) {
    const sent: { savedAt: number; leaving: boolean }[] = [];
    const waiting: (() => void)[] = [];
    const send = (s: Stamped, leaving: boolean) => {
      sent.push({ savedAt: s.savedAt, leaving });
      return new Promise<boolean>((done) => waiting.push(() => done(ok)));
    };
    const answer = async () => {
      waiting.shift()?.();
      for (let i = 0; i < 5; i++) await Promise.resolve();
    };
    return { sent, send, answer, open: () => waiting.length };
  }
  const tick = async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  const r = newRun(P);

  it("checkpoints in the same moment go as one, the latest", async () => {
    const s = server();
    const c = new Checkpoints(s.send);
    c.save(at(r, 1));
    c.save(at(r, 2));
    await tick();
    expect(s.sent).toEqual([{ savedAt: 2, leaving: false }]);
  });

  it("one request at a time: while one is on its way, only the latest of the later runs goes next", async () => {
    const s = server();
    const c = new Checkpoints(s.send);
    c.save(at(r, 1));
    await tick();
    c.save(at(r, 2));
    c.save(at(r, 3));
    await tick();
    expect(s.open()).toBe(1);
    expect(s.sent.map((x) => x.savedAt)).toEqual([1]);
    await s.answer();
    expect(s.sent.map((x) => x.savedAt)).toEqual([1, 3]);
    await s.answer();
    expect(s.open()).toBe(0);
  });

  it("a run no newer than the last sent isn't sent again; one that failed is sent with the next", async () => {
    const s = server();
    const c = new Checkpoints(s.send);
    c.save(at(r, 5));
    await tick();
    await s.answer();
    c.save(at(r, 5));
    c.save(at(r, 4));
    await tick();
    expect(s.sent.map((x) => x.savedAt)).toEqual([5]);
    const down = server(false);
    const d = new Checkpoints(down.send);
    d.save(at(r, 1));
    await tick();
    await down.answer();
    d.leave(at(r, 1));
    expect(down.sent).toEqual([
      { savedAt: 1, leaving: false },
      { savedAt: 1, leaving: true },
    ]);
  });

  it("leaving sends at once, whatever is on its way, and drops a run waiting; once is enough", async () => {
    const s = server();
    const c = new Checkpoints(s.send);
    c.save(at(r, 1));
    await tick();
    c.save(at(r, 2));
    c.leave(at(r, 3));
    c.leave(at(r, 3));
    expect(s.sent).toEqual([
      { savedAt: 1, leaving: false },
      { savedAt: 3, leaving: true },
    ]);
    await s.answer();
    await s.answer();
    expect(s.sent).toHaveLength(2);
  });

  it("a send that throws is quiet", async () => {
    const c = new Checkpoints(async () => {
      throw new Error("offline");
    });
    c.save(at(r, 1));
    c.leave(at(r, 2));
    await tick();
  });
});

describe("this device's copy and its stamp", () => {
  let store: Map<string, string>;
  beforeEach(() => {
    store = new Map();
    vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("a stamp goes up with each write, even in the same millisecond; a copy taken from the server keeps the server's", () => {
    expect(hasDeviceRun(P)).toBe(false);
    expect(deviceStamp(P)).toBeNull();
    saveRun(P, newRun(P));
    expect(hasDeviceRun(P)).toBe(true);
    const a = stampDevice(P);
    const b = stampDevice(P);
    expect(b).toBeGreaterThan(a);
    expect(deviceStamp(P)).toBe(b);
    stampDevice(P, 1234);
    expect(deviceStamp(P)).toBe(1234);
  });

  it("a guest where sign-in is set up asks nothing and sends nothing, whatever it plays; a signed-in player's checkpoint goes", async () => {
    const calls: string[] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      return new Response(JSON.stringify({ run: null, savedAt: null }));
    });
    const settle = async () => {
      for (let i = 0; i < 10; i++) await Promise.resolve();
    };
    saveRun(P, newRun(P));
    stampDevice(P);
    who.limited = true;
    const guest = dungeonSave(P);
    expect(await guest.fetch()).toBeNull();
    guest.checkpoint(newRun(P));
    guest.leave(newRun(P));
    await settle();
    expect(calls).toEqual([]);
    who.limited = false;
    const player = dungeonSave(P);
    player.checkpoint(newRun(P));
    await settle();
    expect(calls).toEqual(["POST /api/dungeon/run"]);
  });

  it("a run that never changed on this device has no stamp and is never sent, by a checkpoint or by leaving: a new device's untouched run can't replace the account's real one", () => {
    // (The maze opened on a new device and closed before the server answered: no move, so no stamp. The browser check's own start is
    // this case: e2e/dungeon-tokens.spec.ts reloads an untouched maze and expects the maze's first line, with no run picked up.)
    const run = newRun(P);
    expect(deviceStamp(P)).toBeNull();
    expect(stamped(P, run)).toBeNull();
    expect(deviceStamp(P)).toBeNull();
    // (A move stamps it, DungeonTokens.tsx setRun: from then on it goes with that stamp, the same one each time.)
    const t = stampDevice(P);
    expect(stamped(P, run)).toEqual({ run, savedAt: t });
    expect(stamped(P, run)).toEqual({ run, savedAt: t });
    // (A copy taken from the server carries the server's stamp: sent back, it's a tie and the server keeps its own.)
    stampDevice(P, 1234);
    expect(stamped(P, run)).toEqual({ run, savedAt: 1234 });
    const src = readFileSync(join(SRC, "server-save.ts"), "utf8");
    expect(src).toMatch(/checkpoint: \(run: Run\) => \{\s+const s = stamped\(p, run\);\s+if \(s\) points\.save\(s\);/);
    expect(src).toMatch(/leave: \(run: Run\) => \{\s+const s = stamped\(p, run\);\s+if \(s\) points\.leave\(s\);/);
  });

  it("the server's run is taken only when it's a run of this maze (state.ts runFrom)", () => {
    const run = { ...newRun(P), beaten: ["jingle"] };
    expect(runFrom(P, JSON.parse(JSON.stringify(run)))).toEqual(run);
    expect(runFrom(P, { ...run, seen: "1" })).toBeNull();
    expect(runFrom(P, null)).toBeNull();
    expect(runFrom(P, "run")).toBeNull();
  });

  it("every field of a run comes back from the server's check as it was sent, the maze's newer ones too (server dungeon.ts)", () => {
    // (A run a few moves in, as the maze after its second playtest keeps it: a trail, a last way, a lit piece, a pickup (Dec 19); and the
    // Abominable Snowman's wall of ice down (Dec 21).)
    const start = newRun(P, 6);
    const pick = P.pickups[0]!;
    const run: Run = { ...start, beaten: ["jingle"], opened: [`${P.presents[0]!.c},${P.presents[0]!.r}`], last: "N", next: "queen", grabbed: [`${pick.c},${pick.r}`], trail: start.trail.replace("0", "1"), wallDown: true };
    for (const k of ["trail", "last", "roll", "seed", "next", "grabbed", "wallDown"] as const) expect(run, k).toHaveProperty(k);
    const sent = JSON.parse(JSON.stringify(forServer(run)));
    // (A field the server's check doesn't know would be dropped here: add it there when the run gains one.)
    expect(dungeonRunOf(sent)).toEqual(sent);
    expect(Object.keys(dungeonRunOf(sent)!).sort()).toEqual(Object.keys(run).sort());
    expect(runFrom(P, dungeonRunOf(sent))).toEqual(run);
    // A run with a fight waiting goes whole too, its fight left out.
    const waiting: Run = { ...run, fight: { minion: "tinsel", from: { ...run.at }, at: { ...run.at }, piece: "pawn", dir: "E" } };
    expect(dungeonRunOf(JSON.parse(JSON.stringify(forServer(waiting))))).toEqual(sent);
  });

  it("a copy the server kept before the maze's newer fields still loads: no trail but where you stand, no last way, a piece lit", () => {
    const { trail: _t, last: _l, roll: _r, seed: _s, next: _n, grabbed: _g, ...old } = { ...newRun(P), beaten: ["jingle"] };
    const r = runFrom(P, JSON.parse(JSON.stringify(old)))!;
    expect(r.beaten).toEqual(["jingle"]);
    expect(r.trail).toHaveLength(P.w * P.full);
    expect(r.trail[r.at.r * P.w + r.at.c]).toBe("1");
    expect(r.last).toBeNull();
    expect(r.grabbed).toEqual([]);
    expect(["knight", "bishop", "rook", "queen", "king"]).toContain(r.roll);
    // (Nor did it know the wall of ice: it stands until the account's word says otherwise, state.ts `wallAs`.)
    expect(r.wallDown).toBeUndefined();
  });

  it("a copy the server kept before the maze's last stretch (Dec 19) still loads, the stretch's rows unseen", () => {
    const rows = HOLIDAY_MAZE.last!.rows;
    const run = { ...newRun(P), beaten: ["jingle"] };
    const before = P.w * (P.full - rows);
    const old = { ...run, seen: run.seen.slice(0, before), trail: run.trail.slice(0, before) };
    const r = runFrom(P, dungeonRunOf(JSON.parse(JSON.stringify(old))))!;
    expect(r.seen).toBe(run.seen);
    expect(r.trail).toBe(run.trail);
    expect(r.seen.slice(before)).toBe("0".repeat(P.w * rows));
  });
});

describe("nothing sends on a move or from the frame loop", () => {
  const screen = readFileSync(join(SRC, "DungeonTokens.tsx"), "utf8");
  /** A function's text in the screen, from its `const name =` to the next `const` at the same depth. */
  const body = (name: string) => {
    const start = screen.indexOf(`  const ${name} = `);
    expect(start, name).toBeGreaterThan(0);
    const end = screen.indexOf("\n  const ", start + 10);
    return screen.slice(start, end);
  };
  it("a move, its walk, a token's pick, a tap and the frame's scene never save to the server", () => {
    for (const f of ["moveTo", "arrive", "pick", "onTap", "sceneAt"]) expect(body(f), f).not.toMatch(/checkpoint\(|\.leave\(|fetch\(/);
  });
  it("the drawing and the minimap never touch the server copy", () => {
    for (const f of ["world.ts", "minimap.ts", "rules.ts", "state.ts"]) expect(readFileSync(join(SRC, f), "utf8"), f).not.toMatch(/from "\.\/server-save|\/api\/dungeon/);
  });
  it("the checkpoints: a fight's result, a present opened, a piece picked up or the end, a new run, and leaving", () => {
    expect(body("landed")).toMatch(/if \(prize \|\| done \|\| got\.length \|\| broke\) checkpoint\(\);/);
    expect(body("restart")).toMatch(/checkpoint\(\);/);
    expect(screen.match(/checkpoint\(\);/g)).toHaveLength(4);
    expect(screen).toMatch(/addEventListener\("pagehide", leave\)/);
  });
  it("the wall of ice following the account's word isn't play: never stamped, so it never goes up as a newer copy or stops the server's being taken", () => {
    expect(body("follow")).not.toMatch(/stampDevice|played/);
    expect(body("setRun")).toMatch(/stampDevice\(P\);\s+played\.current = true;/);
    expect(screen).toMatch(/const r = wallAs\(runRef\.current, wall\.broken\);\s+if \(r !== runRef\.current\) follow\(r\);/);
  });
});
