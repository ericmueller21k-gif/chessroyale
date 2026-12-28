import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { TOWER_SHOP } from "@chessroyale/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { HUMAN, SoloMatch } from "../src/solo.ts";
import { HELD, MATE_PLY, PAID, SCRIPT, SETTINGS, YOURS, shopStandIn } from "../src/tutorial/tower/facts.ts";
import { steps, type TowerDemo } from "../src/tutorial/tower/steps.ts";
import en from "../src/tutorial/tower/words/en.json" with { type: "json" };

const SRC = new URL("../src/", import.meta.url).pathname;
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : f.endsWith(".tsx") ? [join(dir, f)] : []));
const list = <T,>(v: T | readonly T[] | undefined): T[] => (v === undefined ? [] : ((Array.isArray(v) ? v : [v]) as T[]));

describe("the tower tutorial's steps", () => {
  it("every screen part a step names is marked in the game, and every line is written and used", () => {
    // (A mark made of a boss's id, `floor-boss-${b.id}`, counts for each boss.)
    const marks = files(SRC).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/data-tut=(?:"([^"]+)"|\{`([^`]+)`\}|\{([^}]*)\})/g)].flatMap((m) => (m[3] ? [...m[3].matchAll(/"([^"]+)"/g)].map((x) => x[1]!) : (m[1] ?? m[2]!).split(" "))));
    const marked = (name: string) => marks.some((m) => m === name || (m.includes("${") && name.startsWith(m.split("${")[0]!)));
    const names = steps.flatMap((s) => [...list(s.light), ...list(s.only)]).filter((n) => !n.startsWith("square:"));
    expect(names.length).toBeGreaterThan(10);
    expect([...new Set(names)].filter((n) => !marked(n))).toEqual([]);
    const said = steps.flatMap((s) => list(s.say).map((l) => (typeof l === "string" ? l : l.k)));
    expect([...said, "tutorial.tower.welcome", "tutorial.tower.climb"].sort()).toEqual(Object.keys(en).sort());
  });

  it("every value in a line is given by its step", () => {
    const demo = { floor: { rolled: "Freeze" } } as unknown as TowerDemo;
    for (const s of steps) {
      const given = Object.entries(s.vars?.(demo) ?? {});
      expect(given.filter(([, v]) => v === "" || v === undefined || Number.isNaN(v)), s.id).toEqual([]);
      for (const l of list(s.say)) for (const [, hole] of en[l as keyof typeof en].matchAll(/\{(\w+)\}/g)) expect(given.map(([n]) => n), `${s.id} ${String(l)}`).toContain(hole);
    }
  });
});

describe("the tower tutorial's floor", () => {
  const asked: string[] = [];
  beforeEach(() => {
    asked.length = 0;
    vi.useFakeTimers();
    vi.stubGlobal("location", { search: "" });
    vi.stubGlobal("fetch", (url: unknown) => (asked.push(String(url)), Promise.reject(new Error("offline"))));
    vi.stubGlobal("Worker", class { constructor(url: unknown) { asked.push(String(url)); } });
    vi.stubGlobal("WebSocket", class { constructor(url: unknown) { asked.push(String(url)); } });
    vi.stubGlobal("navigator", { sendBeacon: (url: unknown) => (asked.push(String(url)), true) });
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });
  const until = async (so: () => boolean) => {
    for (let i = 0; i < 400 && !so(); i++) await vi.advanceTimersByTimeAsync(100);
    expect(so()).toBe(true);
  };

  it("the result's tickets are this floor's own, and the seal's purse adds up from them and his gift", async () => {
    expect(PAID).toEqual({ earned: TOWER_SHOP.tickets.base, total: TOWER_SHOP.tickets.base });
    expect((await shopStandIn().visit()).body.tickets).toBe(TOWER_SHOP.tickets.base + TOWER_SHOP.startTickets);
  });

  it("Ginger freezes your queen, the Dice Block freezes theirs, and the script plays on to your checkmate, asking nobody", async () => {
    let skip = false;
    const m: SoloMatch = new SoloMatch([], "Ann", SETTINGS, false, false, { ...SCRIPT, wait: (next) => (skip && next === "yours" ? ((skip = false), m.skipTo(MATE_PLY)) : undefined) });
    const yourTurn = (ply: number) => until(() => m.phase.kind === "play" && m.phase.board.history.length === ply);
    m.start();
    await yourTurn(0);
    expect(m.scriptedMove).toBe(YOURS.pawn.join(""));
    m.submit(m.scriptedMove);
    await yourTurn(2);
    expect(m.boss!.powers!.iced).toEqual([HELD.queen]);
    expect(m.boss!.id).toBe("moo");
    await vi.advanceTimersByTimeAsync(400);
    m.rollDice();
    await until(() => m.phase.kind !== "play");
    await yourTurn(2);
    expect(m.runner.state.towerItems![0]!.roll).toMatchObject({ move: "freeze", done: { squares: [HELD.his] } });
    expect(m.scriptedMove).toBe(YOURS.knight.join(""));
    // (Come back to here: the same battle, the roll landed and your clock the same.)
    const back = new SoloMatch([], "Ann", SETTINGS, false, false, SCRIPT);
    await back.skipTo(2, { still: () => true, roll: 2 });
    const stands = (x: SoloMatch) => ({ fen: x.runner.boardOf(HUMAN)!.fen, items: x.runner.state.towerItems, bank: x.runner.state.players[0]!.bankMs, iced: x.runner.state.boss!.powers!.iced });
    expect(stands(back)).toEqual(stands(m));
    back.dispose();
    skip = true;
    m.submit(m.scriptedMove);
    await yourTurn(MATE_PLY);
    expect(m.runner.boardOf(HUMAN)!.fen).toBe("r1bq1rk1/ppp1nppp/2np4/2b1p1NQ/2B1P3/2N5/PPPP1PPP/R1B1K2R w KQ - 0 7");
    expect(m.scriptedMove).toBe(YOURS.mate.join(""));
    m.submit(m.scriptedMove);
    await until(() => m.phase.kind === "results");
    expect(m.phase).toMatchObject({ bossResult: "crowd" });
    expect(asked).toEqual([]);
    m.dispose();
  });
});
