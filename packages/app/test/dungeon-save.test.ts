import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUNGEON_TOKENS } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { placeOf } from "../src/dungeon-tokens/rules.ts";
import { keepFightResult, keptFightResult } from "../src/dungeon-tokens/kept-result.ts";
import { isWaiting, loadRun, newRun, runFrom, saveRun, wallAs, type Run } from "../src/dungeon-tokens/state.ts";
import { DUNGEON_COLUMNS, DUNGEON_LIMITS, DUNGEON_SCHEMA, dungeonRun, dungeonRunOf, saveDungeonRun } from "../../server/src/dungeon.ts";
import { memoryDb } from "../../server/test/memory-db.ts";
import { Checkpoints, SENT_KEPT, dungeonSave, forServer, readKept, stampDevice, stamped, weigh, yours, type Kept, type Stamped } from "../src/dungeon-tokens/server-save.ts";
import * as thisPage from "../src/dungeon-tokens/server-save.ts";

/** Who's playing, for the sender's own checks (server-save.ts): the account's id (null: none known), and a guest where sign-in is set up. */
const who = vi.hoisted(() => ({ id: "ann" as string | null, limited: false }));
vi.mock("../src/account.ts", () => ({ account: () => ({ profile: who.id === null ? null : { user: { id: who.id } } }), limitedGuest: () => who.limited }));

/**
 * The token maze's server copy (dungeon-tokens/server-save.ts; server dungeon.ts): which copy is taken as you come in, the run as the
 * server keeps it (never with a fight waiting), the checkpoints' sender (nothing before the server answers, then one request at a time,
 * the latest run winning), this device's record of its run (whose it is, its stamp, the copies it grew from), and both review cases of
 * #1522 played on two devices against the server's own check: a run that never saw the account's copy can't replace it (S1), and a run
 * is the account's that played it (S2).
 */
const P = placeOf(HOLIDAY_MAZE);
const at = (run: Run, savedAt: number): Stamped => ({ run, savedAt });
/** Lets the sends and their answers go through. */
const settle = async () => {
  for (let i = 0; i < 20; i++) await new Promise((r) => setTimeout(r, 0));
};
/** A device's storage. */
const device = () => new Map<string, string>();
const on = (store: Map<string, string>) => vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) });
beforeEach(() => {
  who.id = "ann";
  who.limited = false;
  on(device());
});
afterEach(() => vi.unstubAllGlobals());

describe("which copy is taken as you come in (weigh)", () => {
  const kept = (over: Partial<Kept> = {}): Kept => ({ user: "ann", t: 100, base: 90, sent: [], ...over });
  const server = (savedAt: number | null, run: unknown = newRun(P)) => ({ run, savedAt });
  it("no answer: nothing goes up this visit; nothing on the server: this device's run is kept", () => {
    expect(weigh(kept(), true, null)).toBe("none");
    expect(weigh(kept(), true, server(null, null))).toBe("keep");
    expect(weigh(null, false, server(null, null))).toBe("keep");
  });
  it("this device's run is kept when the server's copy is one it grew from, or its own; any other is taken, newer or older (S1)", () => {
    // (Its base: it played on from it. Its own stamp: sent as it left. A send of its own that landed with no answer.)
    expect(weigh(kept(), true, server(90))).toBe("keep");
    expect(weigh(kept(), true, server(100))).toBe("keep");
    expect(weigh(kept({ sent: [95] }), true, server(95))).toBe("keep");
    // (Saved meanwhile from another device: this device's run never saw it, whatever the clocks say.)
    expect(weigh(kept(), true, server(99))).toBe("take");
    expect(weigh(kept(), true, server(150))).toBe("take");
    expect(weigh(kept({ base: null }), true, server(50))).toBe("take");
    // (Below the copy agreed on: the server's stamps only rise, so it was read before that one landed (#1599's second review, nit 1).)
    expect(weigh(kept(), true, server(89))).toBe("keep");
  });
  it("no run of yours here (none, another account's, a guest's, or one with no record) takes the server's", () => {
    expect(weigh(null, false, server(5))).toBe("take");
    expect(weigh(kept({ user: "ben" }), false, server(5))).toBe("take");
    expect(weigh(null, true, server(5))).toBe("take");
  });
  it("every maze's id is one the server keeps runs for (core's DUNGEON_TOKENS.saved), or its saves would be refused; a save's base fits the server's cap", () => {
    expect(DUNGEON_TOKENS.saved).toContain(HOLIDAY_MAZE.id);
    expect(1 + SENT_KEPT).toBeLessThanOrEqual(DUNGEON_LIMITS.base);
    // (And the save, with its own four values, fits D1's 100 bound values a statement.)
    expect(4 + DUNGEON_LIMITS.base).toBeLessThanOrEqual(100);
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

describe("a fight's result kept for the tab (kept-result.ts)", () => {
  it("names who the fight was against, and is only for that fight, either of a pair (#1599's review, nit 2)", () => {
    const tab = device();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => tab.get(k) ?? null, setItem: (k: string, v: string) => void tab.set(k, v), removeItem: (k: string) => void tab.delete(k) });
    const fought = { refereed: false, had: null };
    keepFightResult({ result: { won: true, n: 1, minion: "jingle" }, fought });
    const kept = keptFightResult()!;
    expect(kept).toEqual({ result: { won: true, n: 1, minion: "jingle" }, fought });
    const facing = (minion: string): Run => ({ ...newRun(P), fight: { minion, from: { c: 17, r: 20 }, at: { c: 17, r: 18 }, piece: "rook" } });
    expect(isWaiting(facing("jingle"), P, kept.result.minion)).toBe(true);
    expect(isWaiting(facing("tinsel"), P, kept.result.minion)).toBe(false);
    expect(isWaiting(newRun(P), P, kept.result.minion)).toBe(false);
    // (A pair's fight is against the first of them, whichever saw you.)
    expect(["cocoa", "nutmeg", "jingle"].map((id) => isWaiting(facing(id), P, "cocoa"))).toEqual([true, true, false]);
    // (A loss the device missed keeps the lives the server counts left through a reload: Dec 21, Santa's.)
    keepFightResult({ result: { won: false, n: 2, minion: "santa", left: -1 }, fought });
    expect(keptFightResult()!.result).toEqual({ won: false, n: 2, minion: "santa", left: -1 });
    // One that names nobody reads as none.
    tab.forEach((_, k) => tab.set(k, JSON.stringify({ result: { won: true, n: 1 }, fought })));
    expect(keptFightResult()).toBeNull();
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

  /** A sender the server has answered for (opened). */
  const opened = (send: (s: Stamped, leaving: boolean) => Promise<boolean>) => {
    const c = new Checkpoints(send);
    c.open();
    return c;
  };

  it("nothing goes until it's opened: the latest checkpoint waits for it, and leaving before it sends nothing", async () => {
    const s = server();
    const c = new Checkpoints(s.send);
    c.save(at(r, 1));
    c.save(at(r, 2));
    await tick();
    expect(s.sent).toEqual([]);
    c.open();
    await tick();
    expect(s.sent).toEqual([{ savedAt: 2, leaving: false }]);
    const d = new Checkpoints(s.send);
    d.save(at(r, 3));
    d.leave(at(r, 3));
    await tick();
    expect(s.sent).toHaveLength(1);
  });

  it("checkpoints in the same moment go as one, the latest", async () => {
    const s = server();
    const c = opened(s.send);
    c.save(at(r, 1));
    c.save(at(r, 2));
    await tick();
    expect(s.sent).toEqual([{ savedAt: 2, leaving: false }]);
  });

  it("one request at a time: while one is on its way, only the latest of the later runs goes next", async () => {
    const s = server();
    const c = opened(s.send);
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
    const c = opened(s.send);
    c.save(at(r, 5));
    await tick();
    await s.answer();
    c.save(at(r, 5));
    c.save(at(r, 4));
    await tick();
    expect(s.sent.map((x) => x.savedAt)).toEqual([5]);
    const down = server(false);
    const d = opened(down.send);
    d.save(at(r, 1));
    await tick();
    await down.answer();
    d.leave(at(r, 1));
    expect(down.sent).toEqual([
      { savedAt: 1, leaving: false },
      { savedAt: 1, leaving: true },
    ]);
  });

  it("leaving sends at once when nothing is on its way, else right after its answer, never two at once; it drops a run waiting, and once is enough (delta review, nit 1)", async () => {
    const s = server();
    const c = opened(s.send);
    // (Nothing on its way: its request starts before leave returns, as a page closing runs nothing after.)
    c.leave(at(r, 1));
    expect(s.sent).toEqual([{ savedAt: 1, leaving: true }]);
    await s.answer();
    c.save(at(r, 2));
    await tick();
    c.save(at(r, 3));
    c.leave(at(r, 4));
    c.leave(at(r, 4));
    expect(s.sent.map((x) => x.savedAt)).toEqual([1, 2]);
    expect(s.open()).toBe(1);
    await s.answer();
    expect(s.sent).toEqual([
      { savedAt: 1, leaving: true },
      { savedAt: 2, leaving: false },
      { savedAt: 4, leaving: true },
    ]);
    expect(s.open()).toBe(1);
    await s.answer();
    c.leave(at(r, 4));
    await tick();
    expect(s.sent).toHaveLength(3);
  });

  it("a send that throws is quiet", async () => {
    const c = opened(async () => {
      throw new Error("offline");
    });
    c.save(at(r, 1));
    c.leave(at(r, 2));
    await tick();
  });
});

describe("this device's run and its record", () => {
  it("a run is yours when you played it here; another account's, a guest's, or one with no record isn't (S2; delta review, nit 3)", () => {
    expect(yours(P, "ann")).toBe(false);
    saveRun(P, newRun(P));
    expect(yours(P, "ann")).toBe(false);
    stampDevice(P, "ann");
    expect(yours(P, "ann")).toBe(true);
    stampDevice(P, "ben");
    expect([yours(P, "ann"), yours(P, "ben")]).toEqual([false, true]);
    // (Played while no account was known: a guest's, and no account's.)
    stampDevice(P, null);
    expect([yours(P, "ann"), yours(P, null)]).toEqual([false, true]);
  });

  it("a stamp goes up with each write, and across page loads stays above the record's, a copy taken from a clock that runs ahead too (nit 1)", async () => {
    const a = stampDevice(P, "ann");
    const b = stampDevice(P, "ann");
    expect(b).toBeGreaterThan(a);
    const ahead = Date.now() + 3_600_000;
    dungeonSave(P, "ann").took(ahead);
    // (A page loaded again: the module starts over, its own latest stamp forgotten.)
    vi.resetModules();
    const again = await import("../src/dungeon-tokens/server-save.ts");
    // (Above it by a step of up to a second, drawn at random: delta review, nit 2.)
    const t = again.stampDevice(P, "ann");
    expect(t).toBeGreaterThan(ahead);
    expect(t).toBeLessThanOrEqual(ahead + 1000);
    expect(again.readKept(P)).toMatchObject({ user: "ann", t, base: ahead });
    expect(again.stampDevice(P, "ann")).toBeGreaterThan(t);
  });

  it("with no storage, the record is kept for this page, so the run is still sent (nit 7)", async () => {
    // (A page of its own: what it keeps in memory stays with it.)
    vi.resetModules();
    const { stampDevice, stamped } = await import("../src/dungeon-tokens/server-save.ts");
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("no storage");
      },
      setItem: () => {
        throw new Error("no storage");
      },
    });
    const run = newRun(P);
    const t = stampDevice(P, "ann");
    expect(stamped(P, "ann", run)).toEqual({ run, savedAt: t });
  });

  it("only a run you changed here is sent: not one with no record, nor another account's (S2), nor one the server holds as it is (nit 6)", () => {
    const run = newRun(P);
    saveRun(P, run);
    expect(stamped(P, "ann", run)).toBeNull();
    const t = stampDevice(P, "ann");
    expect(stamped(P, "ann", run)).toEqual({ run, savedAt: t });
    expect(stamped(P, "ben", run)).toBeNull();
    // (Taken from the server: it holds it as it is.)
    dungeonSave(P, "ann").took(t + 5);
    expect(stamped(P, "ann", run)).toBeNull();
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

/** The server's database, with the accounts the tests play (a run is saved only for an account that's there). */
async function mazeDb() {
  const { sql } = memoryDb();
  for (const q of [...DUNGEON_SCHEMA, ...DUNGEON_COLUMNS.map((c) => `ALTER TABLE ${c.table} ADD COLUMN ${c.column} ${c.type}`)]) await sql.run(q);
  await sql.run("CREATE TABLE users (id TEXT PRIMARY KEY)");
  await sql.run("INSERT INTO users (id) VALUES ('ann'), ('ben')");
  return sql;
}

describe("two devices against the server's own check (server dungeon.ts)", () => {
  /** One account's server: its row for the Holiday maze, every POST it got, and the network's state. */
  async function cloud() {
    const sql = await mazeDb();
    const posts: { user: string; savedAt: number; base: number[] }[] = [];
    let offline = false;
    /** While on, a save's answer waits (the server has saved it) until `answers` lets it go: answers in any order. */
    let holding = false;
    const answers: (() => void)[] = [];
    /** While on, a save reaches the server but its answer never gets back. */
    let cut = false;
    /** While on, the network is slow: a save waits on its way to the server (`landing`), and what the server read as you come in, on its way back (`asks`). */
    let slow = false;
    const landing: (() => void)[] = [];
    const asks: (() => void)[] = [];
    /** While on, a checkpoint's request never gets through (a half-open connection): it waits until the app gives it up (its signal). "all": leaving's too. */
    let stalled: boolean | "all" = false;
    vi.stubGlobal("fetch", async (_url: string, init?: RequestInit) => {
      if (offline) throw new TypeError("offline");
      const user = who.id!;
      if ((init?.method ?? "GET") === "GET") {
        const read = await dungeonRun(sql, user, HOLIDAY_MAZE.id);
        if (slow) await new Promise<void>((go) => asks.push(go));
        return Response.json(read);
      }
      const gone = init?.signal;
      if (stalled === "all" || (stalled && !init?.keepalive)) return new Promise<Response>((_, fail) => gone?.addEventListener("abort", () => fail(gone.reason)));
      if (slow) await new Promise<void>((go) => landing.push(go));
      const body = JSON.parse(String(init!.body)) as { savedAt: number; base: number[] };
      posts.push({ user, savedAt: body.savedAt, base: body.base });
      const a = await saveDungeonRun(sql, user, body);
      if (cut) throw new TypeError("offline");
      if (holding) await new Promise<void>((go) => answers.push(go));
      return Response.json(a.body, { status: a.status });
    });
    return {
      posts,
      held: () => dungeonRun(sql, who.id!, HOLIDAY_MAZE.id),
      offline: (v: boolean) => void (offline = v),
      hold: (v: boolean) => void (holding = v),
      cut: (v: boolean) => void (cut = v),
      answers,
      slow: (v: boolean) => void (slow = v),
      landing,
      asks,
      stall: (v: boolean | "all") => void (stalled = v),
      /** A copy saved from another device (a run, its stamp, the copies it grew from). */
      put: (run: Run, savedAt: number, base: number[] = []) => saveDungeonRun(sql, who.id!, { dungeon: HOLIDAY_MAZE.id, run: forServer(run), savedAt, base }),
    };
  }
  /**
   * The maze opened on this device, as the screen does it (DungeonTokens.tsx): its run when it's yours, else a new one; the server asked,
   * and its copy taken unless you've played already (`played`: moved before the answer, the wait run out). A move is kept and stamped
   * (`changed`, its answer false when another tab's taken copy stops this one), and `checkpoint` and `leave` send it as the screen's do. `wall`: the account's wall of ice as the host learns it, before the answer:
   * the run follows it as the screen's `follow` does. `page`: the sender's module as a page has it (another device's: its own).
   */
  async function visit(played?: Run, wall?: boolean, page: typeof thisPage = thisPage) {
    const { dungeonSave, yours } = page;
    const me = who.id;
    const mine = yours(P, me);
    const save = dungeonSave(P, me);
    let run = mine ? loadRun(P) : newRun(P);
    const move = (r: Run) => {
      run = r;
      return save.changed(r);
    };
    const follow = (down: boolean) => {
      if (wallAs(run, down) === run) return;
      run = wallAs(run, down);
      save.followed(run);
    };
    if (wall !== undefined) follow(wall);
    if (played) move(played);
    const server = await save.fetch();
    const how = save.arrive(server, mine);
    if (how === "take" && !played) {
      run = runFrom(P, server!.run)!;
      saveRun(P, run);
      save.took(server!.savedAt!);
    } else if (how === "device" && !played) run = save.joined();
    return { how, run: () => run, move, follow, checkpoint: () => save.checkpoint(run), leave: () => save.leave(run), hide: () => save.leave(run, true) };
  }
  const deep = { ...newRun(P), beaten: ["jingle", "tinsel", "sprout", "holly"] };
  /** Each request's time limit (`AbortSignal.timeout`), run out by hand. */
  function limited() {
    const limits: { ms: number; end: () => void }[] = [];
    const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
      const ctl = new AbortController();
      limits.push({ ms, end: () => ctl.abort(new DOMException("The operation timed out.", "TimeoutError")) });
      return ctl.signal;
    });
    return { limits, done: () => spy.mockRestore() };
  }

  it("S1: a new device that moves before the server answers can't replace the account's run; its next visit takes it", async () => {
    const c = await cloud();
    const phone = device();
    const computer = device();
    on(phone);
    const a = await visit();
    a.move(deep);
    a.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(deep.beaten);
    // (The computer, for the first time: the answer came after a move, so its copy wasn't taken. Its new run never saw it.)
    on(computer);
    const b = await visit({ ...newRun(P), at: { c: 10, r: 2 } });
    expect(b.how).toBe("take");
    b.move({ ...b.run(), at: { c: 10, r: 3 } });
    b.checkpoint();
    b.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(deep.beaten);
    // (Its next visit takes it; the phone, back, keeps its own.)
    const b2 = await visit();
    expect([b2.how, b2.run().beaten]).toEqual(["take", deep.beaten]);
    on(phone);
    expect((await visit()).how).toBe("keep");
  });

  it("S1, offline then online: a device that played offline on an older copy takes the newer one saved meanwhile, and never replaces it", async () => {
    const c = await cloud();
    const phone = device();
    const computer = device();
    on(phone);
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.leave();
    await settle();
    on(computer);
    const b = await visit();
    expect(b.how).toBe("take");
    b.move({ ...b.run(), beaten: ["jingle", "tinsel"] });
    b.leave();
    await settle();
    // (The phone offline: nothing asked or sent, and its play is stamped after the computer's save.)
    on(phone);
    c.offline(true);
    const off = await visit();
    expect(off.how).toBe("none");
    off.move({ ...off.run(), at: { c: 10, r: 2 } });
    off.leave();
    await settle();
    c.offline(false);
    const back = await visit();
    expect([back.how, back.run().beaten]).toEqual(["take", ["jingle", "tinsel"]]);
    back.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
  });

  it("one device: a save names the copy it grew from, each leaving sends only what changed, and the next visit keeps the run (nit 6)", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    a.move({ ...a.run(), at: { c: 10, r: 2 } });
    a.leave();
    await settle();
    expect(c.posts.map((p) => p.base.length)).toEqual([0, 1]);
    expect(c.posts[1]!.base).toEqual([c.posts[0]!.savedAt]);
    const again = await visit();
    expect([again.how, again.run().at]).toEqual(["keep", { c: 10, r: 2 }]);
    again.leave();
    await settle();
    expect(c.posts).toHaveLength(2);
  });

  it("S2: a run played on a shared tablet is never shown to the next account or sent into it, and its player finds it again", async () => {
    const c = await cloud();
    who.id = "ben";
    const ben = await visit();
    ben.move({ ...newRun(P), beaten: ["jingle"] });
    ben.leave();
    await settle();
    // (Ben signs out; Cara signs in on the same tablet and opens the maze, then leaves without a move.)
    who.id = "cara";
    const cara = await visit();
    expect([cara.how, cara.run().beaten]).toEqual(["keep", []]);
    cara.leave();
    await settle();
    expect(await c.held()).toEqual({ run: null, savedAt: null });
    expect(c.posts.filter((p) => p.user === "cara")).toEqual([]);
    who.id = "ben";
    const back = await visit();
    expect([back.how, back.run().beaten]).toEqual(["keep", ["jingle"]]);
  });

  it("delta review S1: following the account's wall over another account's run on a shared tablet writes nothing; its player's deep run stays theirs", async () => {
    const c = await cloud();
    who.id = "ben";
    const ben = await visit();
    ben.move(deep);
    ben.leave();
    await settle();
    // (Cara signs in on the tablet; her account has broken the wall of ice. The maze starts her a new run (the tablet's isn't hers), which
    // follows her wall; her ask fails, so nothing of hers is taken or written.)
    who.id = "cara";
    c.offline(true);
    const cara = await visit(undefined, true);
    expect([cara.how, cara.run().beaten, cara.run().wallDown]).toEqual(["none", [], true]);
    cara.leave();
    await settle();
    c.offline(false);
    // Ben comes back: his deep run on the tablet, and still on the server after his next move.
    who.id = "ben";
    const back = await visit();
    expect([back.how, back.run().beaten, !!back.run().wallDown]).toEqual(["keep", deep.beaten, false]);
    back.move({ ...back.run(), at: { c: 10, r: 2 } });
    back.leave();
    await settle();
    expect((await c.held()).run).toMatchObject({ beaten: deep.beaten, at: { c: 10, r: 2 } });
    // (Her own run, once she plays: the wall followed is written with it, and the next follow over it is kept.)
    who.id = "cara";
    const again = await visit(undefined, true);
    again.move({ ...again.run(), at: { c: 10, r: 2 } });
    expect(loadRun(P).wallDown).toBe(true);
  });

  it("delta review nit 1: an answer that comes late never lowers the copy agreed on, so the next save still names the server's", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    // (Leaving for a fight: its answer is slow. Back from it, the next visit's save lands and is answered first.)
    a.move({ ...a.run(), at: { c: 10, r: 2 } });
    c.hold(true);
    a.leave();
    await settle();
    const b = await visit();
    expect(b.how).toBe("keep");
    b.move({ ...b.run(), beaten: ["jingle", "tinsel"] });
    b.checkpoint();
    await settle();
    c.hold(false);
    c.answers[1]!();
    await settle();
    c.answers[0]!();
    await settle();
    b.move({ ...b.run(), beaten: ["jingle", "tinsel", "sprout"] });
    b.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
  });

  it("delta review nit 2: two devices playing on from a copy stamped ahead of their clocks; the one refused for a stamp the server holds from the other takes that copy next", async () => {
    const c = await cloud();
    const phone = device();
    const tablet = device();
    // (Each device's page: its own latest stamp.)
    vi.resetModules();
    const onPhone = await import("../src/dungeon-tokens/server-save.ts");
    vi.resetModules();
    const onTablet = await import("../src/dungeon-tokens/server-save.ts");
    // (A copy saved by a device whose clock runs an hour ahead. Both devices take it; the steps drawn alike, so they stamp alike.)
    const ahead = Date.now() + 3_600_000;
    await c.put({ ...newRun(P), beaten: ["jingle"] }, ahead);
    vi.spyOn(Math, "random").mockReturnValue(0);
    on(phone);
    const a = await visit(undefined, undefined, onPhone);
    on(tablet);
    const b = await visit(undefined, undefined, onTablet);
    expect([a.how, b.how]).toEqual(["take", "take"]);
    on(phone);
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    a.leave();
    await settle();
    on(tablet);
    b.move({ ...b.run(), at: { c: 10, r: 2 } });
    expect(c.posts.map((x) => x.savedAt)).toEqual([ahead + 1]);
    b.checkpoint();
    await settle();
    expect(c.posts.map((x) => x.savedAt)).toEqual([ahead + 1, ahead + 1]);
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
    // (Refused: named again, so its next visit doesn't keep the phone's copy as its own, and its next save can't replace it.)
    expect(onTablet.readKept(P)?.t).not.toBe(ahead + 1);
    const b2 = await visit(undefined, undefined, onTablet);
    expect([b2.how, b2.run().beaten]).toEqual(["take", ["jingle", "tinsel"]]);
    vi.restoreAllMocks();
  });

  it("final delta review nit 2: a checkpoint whose answer never comes is given up after saveSendMs, and leaving goes after it", async () => {
    const c = await cloud();
    // (The time limit each request is given, run out by hand here.)
    const limits: { ms: number; end: () => void }[] = [];
    const spy = vi.spyOn(AbortSignal, "timeout").mockImplementation((ms: number) => {
      const ctl = new AbortController();
      limits.push({ ms, end: () => ctl.abort(new DOMException("The operation timed out.", "TimeoutError")) });
      return ctl.signal;
    });
    try {
      const a = await visit();
      c.stall(true);
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.checkpoint();
      await settle();
      a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
      a.leave();
      await settle();
      // (The checkpoint hangs, and leaving waits behind it: one request at a time.)
      expect(c.posts).toEqual([]);
      expect(limits.map((l) => l.ms)).toEqual([DUNGEON_TOKENS.saveSendMs]);
      limits[0]!.end();
      await settle();
      // (Given up, the queue moves: leaving goes, with no limit of its own, and lands over the copy it grew from.)
      expect(c.posts).toHaveLength(1);
      expect(limits).toHaveLength(1);
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
    } finally {
      spy.mockRestore();
    }
  });

  it("#1599's review, the Should: a leave queued behind a stalled checkpoint never goes over the newer copy the next visit took", async () => {
    const c = await cloud();
    const phone = device();
    const computer = device();
    const { limits, done } = limited();
    try {
      // (The phone's checkpoint stalls. The computer meanwhile saves four beaten. The phone moves once more and leaves: that waits.)
      on(phone);
      const a = await visit();
      c.stall(true);
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.checkpoint();
      await settle();
      c.stall(false);
      on(computer);
      const b = await visit();
      b.move(deep);
      b.leave();
      await settle();
      on(phone);
      a.move({ ...a.run(), at: { c: 10, r: 2 } });
      a.leave();
      await settle();
      expect(c.posts).toHaveLength(1);
      // Back in within the limit: the phone takes the computer's copy. Then the limit runs out, and the old leave is the queue's next.
      const a2 = await visit();
      expect([a2.how, a2.run().beaten]).toEqual(["take", deep.beaten]);
      limits[0]!.end();
      await settle();
      expect(c.posts).toHaveLength(1);
      expect((await c.held()).run?.beaten).toEqual(deep.beaten);
      // The visit that took it plays on and saves over it, and the computer picks that up.
      a2.move({ ...a2.run(), at: { c: 10, r: 3 } });
      a2.leave();
      await settle();
      on(computer);
      const b2 = await visit();
      expect([b2.how, b2.run().beaten, b2.run().at]).toEqual(["take", deep.beaten, { c: 10, r: 3 }]);
    } finally {
      done();
    }
  });

  it("the same with no other device: the old leave lands, and the visit you came back to still saves over it", async () => {
    const c = await cloud();
    const { limits, done } = limited();
    try {
      const a = await visit();
      c.stall(true);
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.checkpoint();
      await settle();
      c.stall(false);
      a.move({ ...a.run(), at: { c: 10, r: 2 } });
      a.leave();
      const b = await visit();
      expect([b.how, b.run().at]).toEqual(["keep", { c: 10, r: 2 }]);
      limits[0]!.end();
      await settle();
      // (This visit's run grew from the one that left, so its landing doesn't stop this visit's saves.)
      expect((await c.held()).run?.at).toEqual({ c: 10, r: 2 });
      b.move({ ...b.run(), beaten: ["jingle", "tinsel"] });
      b.checkpoint();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
      b.move({ ...b.run(), beaten: ["jingle", "tinsel", "sprout"] });
      b.leave();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
    } finally {
      done();
    }
  });

  it("nor once the visit you came back to has a save on its way: the old leave stays, and that save lands", async () => {
    const c = await cloud();
    const { limits, done } = limited();
    try {
      const a = await visit();
      c.stall(true);
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.checkpoint();
      await settle();
      a.move({ ...a.run(), at: { c: 10, r: 2 } });
      a.leave();
      const b = await visit();
      b.move({ ...b.run(), beaten: ["jingle", "tinsel"] });
      b.checkpoint();
      await settle();
      expect(limits).toHaveLength(2);
      // (The old leave landing now would make the server refuse this visit's save, which doesn't name it, and end this visit's saving.)
      limits[0]!.end();
      await settle();
      expect(c.posts).toEqual([]);
      c.stall(false);
      limits[1]!.end();
      await settle();
      b.leave();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
    } finally {
      done();
    }
  });

  it("a refusal that comes once the next visit took the server's copy leaves that visit's record alone", async () => {
    const c = await cloud();
    const phone = device();
    on(phone);
    const a = await visit();
    await c.put(deep, Date.now() + 1000);
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.hold(true);
    a.checkpoint();
    await settle();
    a.leave();
    const b = await visit();
    expect([b.how, b.run().beaten]).toEqual(["take", deep.beaten]);
    const kept = readKept(P);
    c.hold(false);
    c.answers[0]!();
    await settle();
    expect(readKept(P)).toEqual(kept);
    // (Nothing changed here, so leaving sends nothing. Before, the run was named again and went up over the same copy.)
    b.leave();
    await settle();
    expect(c.posts).toHaveLength(1);
  });

  it("#1599's review, nit 1: a leave sent as the page was only hidden has the limit too, so back in the page the rest of the visit is saved; closing has none", async () => {
    const c = await cloud();
    const { limits, done } = limited();
    try {
      const a = await visit();
      c.stall("all");
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.hide();
      await settle();
      expect(limits.map((l) => l.ms)).toEqual([DUNGEON_TOKENS.saveSendMs]);
      // (Back in the page, the hidden leave still hanging: you play to a checkpoint, which waits, and goes once it's given up.)
      a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
      a.checkpoint();
      await settle();
      expect(c.posts).toEqual([]);
      c.stall(false);
      limits[0]!.end();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
      // Hidden again and given up, then left with no move since: the run still goes, with no limit of its own.
      c.stall("all");
      a.move({ ...a.run(), at: { c: 10, r: 2 } });
      a.hide();
      await settle();
      limits.at(-1)!.end();
      await settle();
      c.stall(false);
      const n = limits.length;
      a.leave();
      await settle();
      expect(limits).toHaveLength(n);
      expect((await c.held()).run?.at).toEqual({ c: 10, r: 2 });
    } finally {
      done();
    }
  });

  it("#1599's second review, the Should: the maze open in two tabs, the one you go on in still saves, leaving too", async () => {
    const c = await cloud();
    const a = await visit();
    const b = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    b.move({ ...b.run(), beaten: ["tinsel"] });
    b.checkpoint();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["tinsel"]);
    b.move({ ...b.run(), beaten: ["tinsel", "sprout"] });
    b.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["tinsel", "sprout"]);
    expect(c.posts).toHaveLength(3);
  });

  it("the Should, in one tab: back in once offline, then online, and the first visit's leave lands: the visit you're in still saves", async () => {
    const c = await cloud();
    const { limits, done } = limited();
    try {
      const a = await visit();
      c.stall(true);
      a.move({ ...newRun(P), beaten: ["jingle"] });
      a.checkpoint();
      await settle();
      a.move({ ...a.run(), at: { c: 10, r: 2 } });
      a.leave();
      c.stall(false);
      c.offline(true);
      const off = await visit();
      expect(off.how).toBe("none");
      off.move({ ...off.run(), beaten: ["jingle", "tinsel"] });
      off.leave();
      c.offline(false);
      const b = await visit();
      expect([b.how, b.run().beaten]).toEqual(["keep", ["jingle", "tinsel"]]);
      // (The first visit's leave lands: a stamp this visit's run grew from but never knew.)
      limits[0]!.end();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle"]);
      b.move({ ...b.run(), beaten: ["jingle", "tinsel", "sprout"] });
      b.checkpoint();
      await settle();
      expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
      b.move({ ...b.run(), at: { c: 10, r: 3 } });
      b.leave();
      await settle();
      expect((await c.held()).run?.at).toEqual({ c: 10, r: 3 });
    } finally {
      done();
    }
  });

  it.each([["an older copy", true], ["nothing", false]])("#1599's second review, nit 1: the server read %s for you before your last save landed, and that answer comes after the save's: your run is kept, and saves go on", async (_, before) => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    if (before) a.checkpoint();
    await settle();
    c.slow(true);
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    a.leave();
    const back = visit();
    await settle();
    expect([c.landing.length, c.asks.length]).toEqual([1, 1]);
    c.landing[0]!();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
    c.asks[0]!();
    const b = await back;
    expect([b.how, b.run().beaten]).toEqual(["keep", ["jingle", "tinsel"]]);
    c.slow(false);
    b.move({ ...b.run(), beaten: ["jingle", "tinsel", "sprout"] });
    b.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
  });

  it("one phone, a save landed with its answer lost, then a whole run's checkpoints offline in the same visit: the run is still its own (#1599's third review, the Should)", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.cut(true);
    a.checkpoint();
    await settle();
    c.cut(false);
    c.offline(true);
    for (let r = 2; r < 27; r++) {
      a.move({ ...a.run(), at: { c: 10, r } });
      a.checkpoint();
      await settle();
    }
    a.leave();
    await settle();
    c.offline(false);
    const b = await visit();
    expect([b.how, b.run().at]).toEqual(["keep", { c: 10, r: 26 }]);
    b.leave();
    await settle();
    expect((await c.held()).run?.at).toEqual({ c: 10, r: 26 });
  });

  it("two tabs, one's save slow as the other saves: the leave that waited behind it is skipped, and the tab still saves (the third review, nit 1)", async () => {
    const c = await cloud();
    const a = await visit();
    const b = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.hold(true);
    a.checkpoint();
    await settle();
    // (You switch to the other tab: this one's hidden, and its leave waits.)
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    a.hide();
    c.hold(false);
    b.move({ ...b.run(), beaten: ["sprout"] });
    b.checkpoint();
    await settle();
    c.answers[0]!();
    await settle();
    expect(c.posts).toHaveLength(2);
    a.move({ ...a.run(), beaten: ["jingle", "tinsel", "holly"] });
    a.checkpoint();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "holly"]);
  });

  it.each([["with its answer lost", false], ["and is saved over before the other's refusal comes back", true]])("two tabs, both saves on their way, and the later one lands first %s: the tab refused still saves, over a copy it knows is this device's", async (_, over) => {
    const c = await cloud();
    const a = await visit();
    const b = await visit();
    c.slow(true);
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    b.move({ ...b.run(), beaten: ["tinsel"] });
    b.checkpoint();
    await settle();
    c.slow(false);
    c.cut(!over);
    c.landing[1]!();
    await settle();
    c.cut(false);
    c.hold(over);
    c.landing[0]!();
    await settle();
    c.hold(false);
    expect((await c.held()).run?.beaten).toEqual(["tinsel"]);
    if (over) {
      b.move({ ...b.run(), beaten: ["tinsel", "holly"] });
      b.checkpoint();
      await settle();
      c.answers[0]!();
      await settle();
    } else expect(readKept(P)!.sent).toContain((await c.held()).savedAt);
    a.move({ ...a.run(), beaten: ["jingle", "sprout"] });
    a.checkpoint();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "sprout"]);
  });

  it("two tabs on a device with no run yet: the second picks up the first one's own save, which is no other device's, and the first still saves", async () => {
    const c = await cloud();
    // (The second tab opens before the first one's first move, and its ask is read after that move's save.)
    const b = dungeonSave(P, "ann");
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    const server = await b.fetch();
    expect(b.arrive(server, false)).toBe("device");
    expect(b.joined().beaten).toEqual(["jingle"]);
    expect(a.move({ ...a.run(), beaten: ["jingle", "tinsel"] })).toBe(true);
    a.checkpoint();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
  });

  it("a tab opened before the first one's first move, its answer read after a save of the first one's: it takes the device's newer run, not that older save, and closing either loses nothing (#1602's review, nit 1)", async () => {
    const c = await cloud();
    const b = dungeonSave(P, "ann");
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    const server = await b.fetch();
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    const kept = readKept(P);
    expect(b.arrive(server, false)).toBe("device");
    expect(b.joined().beaten).toEqual(["jingle", "tinsel"]);
    expect([loadRun(P).beaten, readKept(P)]).toEqual([["jingle", "tinsel"], kept]);
    // The first tab is closed with no other move: its play goes up, and the second tab still saves over it.
    a.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel"]);
    expect(b.changed({ ...loadRun(P), beaten: ["jingle", "tinsel", "sprout"] })).toBe(true);
    b.checkpoint(loadRun(P));
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
  });

  it("a fight waiting in the first tab is that tab's: the second one stands where its move started, and the device's run keeps the fight", async () => {
    await cloud();
    const b = dungeonSave(P, "ann");
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    const server = await b.fetch();
    a.move({ ...a.run(), at: { c: 17, r: 7 }, fight: { minion: "tinsel", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "pawn" } });
    expect(b.arrive(server, false)).toBe("device");
    expect(b.joined()).toMatchObject({ at: { c: 17, r: 7 }, fight: null });
    expect(loadRun(P).fight?.minion).toBe("tinsel");
  });

  it("a tab opened before the first one's first move, answered with the save of the move a minion stopped: the first tab's fight still waits on the device, and its result counts (#1614's review, 1)", async () => {
    const c = await cloud();
    const b = dungeonSave(P, "ann");
    const a = await visit();
    a.move({ ...newRun(P), at: { c: 17, r: 9 }, fight: { minion: "tinsel", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "pawn" } });
    a.checkpoint();
    await settle();
    const server = await b.fetch();
    // (The same stamp, and the copy up there stands before the fight.)
    expect([server!.savedAt, (server!.run as Run).fight]).toEqual([readKept(P)!.t, null]);
    expect(b.arrive(server, false)).toBe("device");
    expect(b.joined()).toMatchObject({ at: { c: 17, r: 7 }, fight: null });
    expect(loadRun(P).fight?.minion).toBe("tinsel");
    b.leave(b.joined());
    expect(a.move({ ...loadRun(P), beaten: ["tinsel"], fight: null })).toBe(true);
    a.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["tinsel"]);
  });

  it("the account's word on the wall of ice, followed in a tab that joined the device's run: only the wall changes there, and the other tab's fight still waits (#1614's review, 2)", async () => {
    await cloud();
    const b = dungeonSave(P, "ann");
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    const server = await b.fetch();
    a.move({ ...a.run(), at: { c: 17, r: 9 }, fight: { minion: "tinsel", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "pawn" } });
    expect(b.arrive(server, false)).toBe("device");
    for (const down of [true, false]) {
      b.followed(wallAs(b.joined(), down));
      expect(loadRun(P)).toMatchObject({ wallDown: down, at: { c: 17, r: 9 }, fight: { minion: "tinsel" } });
    }
  });

  it("the wall of ice changing the run between two sends of one stamp, the first one's answer lost: the save is this device's own, and its play is kept (#1602's review, the Should)", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.cut(true);
    a.checkpoint();
    await settle();
    c.cut(false);
    // The account's word reaches the maze: the same run, the same stamp, with the wall down. The phone locks before the next move.
    a.follow(true);
    a.hide();
    await settle();
    expect(c.posts.map((x) => x.savedAt)).toEqual([c.posts[0]!.savedAt, c.posts[0]!.savedAt]);
    // Back in the page, you play on: it still saves, and the next visit has all of it.
    for (const m of ["tinsel", "sprout"]) {
      a.move({ ...a.run(), beaten: [...a.run().beaten, m] });
      a.checkpoint();
      await settle();
    }
    a.leave();
    await settle();
    expect((await c.held()).run?.beaten).toEqual(["jingle", "tinsel", "sprout"]);
    const next = await visit();
    expect([next.how, next.run().beaten]).toEqual(["keep", ["jingle", "tinsel", "sprout"]]);
  });

  it("one stamp sent twice, the wall of ice changing the run between, the second send's answer lost and the first landing after it: the play since is kept", async () => {
    const c = await cloud();
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    c.slow(true);
    a.checkpoint();
    await settle();
    const opening = visit();
    await settle();
    c.asks[0]!();
    const b = await opening;
    b.follow(true);
    b.hide();
    await settle();
    a.move({ ...a.run(), beaten: ["jingle", "tinsel"] });
    c.cut(true);
    c.landing[1]!();
    await settle();
    c.cut(false);
    c.landing[0]!();
    await settle();
    c.slow(false);
    const next = await visit();
    expect([next.how, next.run().beaten]).toEqual(["keep", ["jingle", "tinsel"]]);
  });

  it("two tabs and another device: once one tab has picked up the other device's run, the older tab neither sends its own nor writes it on the device", async () => {
    const c = await cloud();
    const phone = device();
    on(phone);
    const a = await visit();
    a.move({ ...newRun(P), beaten: ["jingle"] });
    a.checkpoint();
    await settle();
    on(device());
    const x = await visit();
    x.move(deep);
    x.leave();
    await settle();
    on(phone);
    const b = await visit();
    expect([b.how, b.run().beaten]).toEqual(["take", deep.beaten]);
    b.move({ ...b.run(), at: { c: 10, r: 2 } });
    // The older tab: hidden, its account's wall followed, played on (the screen says to leave and come back in), then closed.
    a.hide();
    a.follow(true);
    expect(a.move({ ...a.run(), beaten: ["jingle", "tinsel"] })).toBe(false);
    a.checkpoint();
    a.leave();
    await settle();
    expect(c.posts).toHaveLength(2);
    expect(loadRun(P)).toMatchObject({ beaten: deep.beaten, at: { c: 10, r: 2 } });
    // The newer one saves, and so does the older one once it's opened again.
    b.leave();
    await settle();
    expect((await c.held()).run).toMatchObject({ beaten: deep.beaten, at: { c: 10, r: 2 } });
    const again = await visit();
    expect([again.how, again.run().beaten]).toEqual(["keep", deep.beaten]);
    expect(again.move({ ...again.run(), at: { c: 10, r: 3 } })).toBe(true);
    again.leave();
    await settle();
    expect((await c.held()).run?.at).toEqual({ c: 10, r: 3 });
  });

  it("S2: a guest's run where sign-in is set up is never sent, nor carried into the account that signs in", async () => {
    const c = await cloud();
    who.id = "guest";
    who.limited = true;
    const g = await visit();
    expect(g.how).toBe("none");
    g.move({ ...newRun(P), beaten: ["jingle"] });
    g.leave();
    await settle();
    who.id = "ann";
    who.limited = false;
    const ann = await visit();
    expect(ann.run().beaten).toEqual([]);
    ann.leave();
    await settle();
    expect(c.posts).toEqual([]);
  });
});

/**
 * Any order of play over a bad network (#1599's reviews): the real sender on every tab of every device, against the server's own check.
 * Each order is drawn from its seed. A tab moves, reaches checkpoints, is hidden, left, opened again or reloaded, and the other tab is
 * gone to; a device loses its signal for a while and gets it back; each request may land late, lose its answer, never land, or be given
 * up and land after. Each move adds its own name to `beaten`, so a run says whose play it holds. A minion stops one move in three: its
 * fight waits in the run until that tab's next move, its result.
 * (More orders, by hand: `DUNGEON_ORDERS=<first seed>:<how many>`.)
 */
describe("any order of play over a bad network", () => {
  type Tab = { page: typeof thisPage; on: Device; v: ReturnType<typeof visitOf> | null };
  type Device = { n: number; store: Map<string, string>; down: boolean; tabs: Tab[]; at: number; last: string[]; fight: boolean };
  type Ask = { by: Tab; body: Record<string, unknown> | null; answer?: unknown; gone: boolean; ok: (a: Response) => void; fail: (e: Error) => void };
  const visitOf = (save: ReturnType<typeof dungeonSave>, run: Run) => ({ save, run, asking: true, played: false, up: true, sends: false });
  const fresh = newRun(P, 6);
  /** A fight waiting, its move started where the run stands. */
  const fightOf = (r: Run): Run["fight"] => ({ minion: "tinsel", from: { ...r.at }, at: { c: 17, r: 9 }, piece: "pawn" });
  const [first, many] = (process.env.DUNGEON_ORDERS ?? "5200:680").split(":").map(Number) as [number, number];
  let clock = 2_000_000_000_000;
  let random: () => number;
  /** The clock of the device in use: even on the first device, odd on the second. */
  let now: () => number;

  /** One order on `tabs.length` devices, each with that many tabs: what it did wrong (nothing: right). */
  async function order(sql: ReturnType<typeof memoryDb>["sql"], pages: (typeof thisPage)[][], seed: number, tabs: number[]): Promise<string[]> {
    const wrong = new Set<string>();
    let x = seed;
    random = () => {
      x = (x + 0x6d2b79f5) | 0;
      let t = Math.imul(x ^ (x >>> 15), x | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
    };
    const me = (who.id = `player-${seed}-${tabs.join("-")}`);
    await sql.run("INSERT INTO users (id) VALUES (?)", me);
    const devices = tabs.map((n, i) => {
      const d: Device = { n: i, store: device(), down: false, tabs: [], at: 0, last: [], fight: false };
      d.tabs = Array.from({ length: n }, (_, k) => ({ page: pages[i]![k]!, on: d, v: null }));
      return d;
    });
    const alone = devices.length === 1;
    /** The second device's clock: with the first one's, a minute ahead of it, or a minute behind. */
    const skew = [0, 60_000, -60_000][seed % 3]!;
    clock += 10_000_000;
    let tab = devices[0]!.tabs[0]!;
    const use = (t: Tab) => {
      tab = t;
      on(t.on.store);
      return t;
    };
    now = () => clock + (tab.on.n ? 1 + skew : 0);
    let asks: Ask[] = [];
    /**
     * Whose each stamp is, and whether two devices ever drew the same one above a copy from a clock that runs ahead (about 1 draw in 1,000:
     * too rare to need a device id, docs/decisions/2026-12-21-dungeon-save-review-fixes-2.md). Nothing is asked of an order with such a tie.
     */
    const names = new Map<unknown, number>();
    let tie = false;
    const named = (stamp: unknown) => {
      tie ||= (names.get(stamp) ?? tab.on.n) !== tab.on.n;
      names.set(stamp, tab.on.n);
    };
    vi.stubGlobal("fetch", (_url: string, init?: RequestInit) => {
      const body = init?.body ? (JSON.parse(String(init.body)) as Record<string, unknown>) : null;
      if (body) named(body.savedAt);
      return new Promise((ok, fail) => (tab.on.down ? fail(new TypeError("offline")) : void asks.push({ by: tab, body, gone: false, ok, fail })));
    });
    const flush = async () => {
      for (let i = 0; i < 30; i++) await null;
    };
    const held = () => dungeonRun(sql, me, HOLIDAY_MAZE.id);
    const save = async (by: Device, body: Record<string, unknown>) => {
      const was = (await held()).run;
      const a = await saveDungeonRun(sql, me, body);
      expect(a.status).toBe(200);
      const is = (await held()).run!;
      // (Two tabs of one device may replace each other's play: the tab played last wins.)
      if (was?.beaten.some((m) => !is.beaten.includes(m) && (tabs[by.n] === 1 || !m.startsWith(`d${by.n}`)))) wrong.add("a save replaced a copy whose play it doesn't hold");
      return a.body;
    };
    /** A request's next step: it reaches the server, then its answer gets back. (One given up, or a closed page's, only lands.) */
    const step = async (q: Ask) => {
      clock += 4;
      if (q.answer === undefined) q.answer = q.body ? await save(q.by.on, q.body) : await held();
      else {
        use(q.by);
        q.ok({ ok: true, json: async () => q.answer } as Response);
        q.gone = true;
      }
      if (q.gone) asks = asks.filter((a) => a !== q);
      await flush();
    };
    const any = () => asks[Math.floor(random() * asks.length)]!;
    const calm = async () => {
      await flush();
      while (asks.length) await step(any());
    };
    /** The maze opened, played and left, as `visit` does it above, the server's answer coming when it comes. */
    const come = (t: Tab) => {
      const { page } = use(t);
      const mine = page.yours(P, me);
      const v = (t.v = visitOf(page.dungeonSave(P, me), mine ? loadRun(P) : fresh));
      void v.save.fetch().then((server) => {
        if (!v.up) return;
        v.asking = false;
        const how = v.save.arrive(server, mine);
        v.sends = how === "keep" || (how === "take" && !v.played);
        if (how === "device" && !v.played) {
          v.run = v.save.joined();
          v.sends = true;
        }
        if (how !== "take" || v.played) return waits(t);
        v.run = runFrom(P, server!.run)!;
        saveRun(P, v.run);
        v.save.took(server!.savedAt!);
        // (With no other device, the copy is one of this device's own, so the play on the device must all be in it.)
        if (alone && t.on.last.some((m) => !v.run.beaten.includes(m))) wrong.add("an older copy written over the device's newer play");
        if (!alone) {
          t.on.last = v.run.beaten;
          t.on.fight = false;
        }
        waits(t);
      });
    };
    /** A fight waiting on the device still does, unless a tab played since or another device's copy was taken: its result needs it. */
    const waits = (t: Tab) => {
      if (t.on.fight && !loadRun(P).fight) wrong.add("a waiting fight dropped by a tab that hadn't played");
    };
    const play = (t: Tab, name: string, stopped = false) => {
      const v = use(t).v!;
      v.run = { ...v.run, beaten: [...v.run.beaten, name], fight: stopped && !v.run.fight ? fightOf(v.run) : null };
      v.played = true;
      if (v.save.changed(v.run)) {
        t.on.last = v.run.beaten;
        t.on.fight = !!v.run.fight;
        named(t.page.readKept(P)!.t);
      } else if (alone) wrong.add("a tab stopped with no other device about");
    };
    const out = (t: Tab) => {
      if (!t.v) return;
      use(t).v!.save.leave(t.v.run);
      t.v.up = false;
      t.v = null;
    };
    const moves: string[] = [];
    // (Every other order, both tabs are open before the first move.)
    for (const d of devices) for (const e of seed % 4 < 2 ? d.tabs : d.tabs.slice(0, 1)) come(e);
    for (let i = 0; i < 60; i++) {
      await flush();
      clock += 4;
      const d = devices[Math.floor(random() * devices.length)]!;
      const t = use(d.tabs[d.at]!);
      const v = t.v!;
      const what = random();
      if (what < 0.25) {
        // (Before the answer, only once the wait has run out.)
        if (v.asking && random() < 0.8) continue;
        // (A fight takes a while.)
        if (v.run.fight && random() < 0.8) continue;
        moves.push(`d${d.n}-${i}`);
        play(t, `d${d.n}-${i}`, i % 3 === 0);
        if (random() < 0.6) v.save.checkpoint(v.run);
      } else if (what < 0.29) v.save.leave(v.run, true);
      else if (what < 0.31) {
        // (The account's wall of ice, followed: the run changes under the stamp it has. Real play hears of it about once a run; here it
        // comes and goes, so it often falls between two sends. Every open tab hears of it.)
        for (const e of d.tabs) {
          if (!e.v) continue;
          e.v.run = wallAs(e.v.run, !e.v.run.wallDown);
          e.v.save.followed(e.v.run);
          waits(e);
        }
      } else if (what < 0.4) {
        out(t);
        // (A reload: the page's requests may still land, but nothing of it hears their answers.)
        if (what < 0.34) for (const q of asks) q.gone ||= q.by === t;
        come(t);
      } else if (what < 0.48 && d.tabs.length > 1) {
        // (The other tab: this one's hidden, or closed.)
        if (random() < 0.7) v.save.leave(v.run, true);
        else out(t);
        d.at = 1 - d.at;
        if (!d.tabs[d.at]!.v) come(d.tabs[d.at]!);
      } else if (what < 0.52) d.down = seed % 2 === 1 && !d.down;
      else if (asks.length) {
        const q = any();
        const luck = random();
        if (luck < 0.8) await step(q);
        else {
          // Given up, or its answer lost: it may land later, or never.
          use(q.by);
          q.fail(new Error("offline"));
          q.gone = true;
          if (luck < 0.9) asks = asks.filter((a) => a !== q);
        }
      }
    }
    // The signal is good again. With no other device, the tab you're in still saves (unless it opened offline, so sends nothing).
    for (const d of devices) d.down = false;
    await calm();
    const [d] = devices as [Device];
    const here = d.tabs[d.at]!;
    if (alone && here.v!.sends) {
      play(here, "here");
      here.v!.save.checkpoint(here.v!.run);
      await calm();
      if (!(await held()).run?.beaten.includes("here")) wrong.add("the tab you're in went silent");
    }
    for (const t of devices.flatMap((e) => e.tabs)) out(t);
    await calm();
    // Every device back in: it saves, and with no other device, all that was played last here is kept.
    const kept = alone ? (tabs[0] === 1 ? moves : [...d.last]) : [];
    for (const e of devices) {
      const t = e.tabs[e.at]!;
      come(t);
      await calm();
      clock += 4;
      play(t, `back-${e.n}`);
      kept.push(`back-${e.n}`);
      out(t);
      await calm();
    }
    const end = (await held()).run?.beaten ?? [];
    if (kept.some((m) => !end.includes(m))) wrong.add("this device's own play lost");
    return tie ? [] : [...wrong];
  }

  it.each([
    ["one phone", [1]],
    ["one phone, two tabs", [2]],
    ["two devices", [1, 1]],
    ["two tabs on one device, and another device", [2, 1]],
  ])("%s: no other device's play is replaced, your own is kept, and the tab you're in never goes silent", { timeout: 600_000 }, async (_, tabs) => {
    const pages: (typeof thisPage)[][] = [[], []];
    for (const d of pages)
      for (let k = 0; k < 2; k++) {
        vi.resetModules();
        d.push(await import("../src/dungeon-tokens/server-save.ts"));
      }
    vi.spyOn(AbortSignal, "timeout").mockImplementation(() => new AbortController().signal);
    vi.spyOn(Math, "random").mockImplementation(() => random());
    vi.spyOn(Date, "now").mockImplementation(() => now());
    const sql = await mazeDb();
    const bad: string[] = [];
    try {
      for (let seed = first; seed < first + many; seed++) for (const w of await order(sql, pages, seed, tabs)) bad.push(`${seed}: ${w}`);
    } finally {
      vi.restoreAllMocks();
    }
    expect(bad).toEqual([]);
  });
});
