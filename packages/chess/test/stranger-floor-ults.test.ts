import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, floorUltimates, mulberry32, type Settings } from "@chessroyale/core";
import { MatchRunner, STRANGER, legalMoves, ragePaused, rageOf, type EngineLike } from "../src/index.ts";
import { ultInPlay, ultSetUp, ultsLeft } from "../src/bosses/stranger.ts";
import { KIT_OPENING, fakeEngine, kitSettings } from "./boss-kit-lib.ts";

/**
 * The Stranger's ultimates by Battle Tower floor (Eric, Dec 14: Soul Blade "on floor 20 and 30 versions of him, at most once per game,
 * but comes 2nd to his gravity ult in floor 20, comes first at floor 30, on floor 30 he uses 2 of his 3 ults every game and
 * thereafter"; docs/decisions/2026-12-14-stranger-floor-ults.md): floor 10 his storm alone (up to stormMax); 20 Gravity Well, then Soul
 * Blade; from 30 Soul Blade, then the storm (30, 50, 70, 90) or Gravity Well (40, 60, 80); each once, in order, his meter filling again
 * between them and staying empty and dimmed after the last.
 */

const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;
const ULTS = new Set(["storm", "gravity", "soulblade"]);
const entrants = [{ id: "h0", name: "H", isBot: false }];
const settingsOn = (floor: number, test = ""): Settings => ({ ...kitSettings({ boss: "stranger", test, maxMoves: 60 }, { towerFloor: floor }), bossUnfinished: true });

/** His meter full now (the boss to move, nothing warned or under way): the next crowd turn warns, the usual way. */
function fill(r: MatchRunner): void {
  const boss = r.state.boss!;
  const p = boss.powers!;
  if (p.warnAt !== undefined || p.ultAt !== undefined) return;
  r.state = { ...r.state, boss: { ...boss, powers: { ...p, charge: (p.charge ?? 0) + 10_000 } } };
}

interface Played {
  r: MatchRunner;
  /** Each ultimate and warning that came, in order, with its crowd turn. */
  came: { kind: string; turn: number }[];
}

/**
 * Plays a battle of his on tower floor `floor` (no test switch), his meter filled whenever it's empty and nothing is warned or under way
 * (`fill`), until `stop` or `moves` crowd moves; his steps at the start of his turn (an ultimate, his Cyclone) run before his move.
 */
async function play(r: MatchRunner, engine: EngineLike, moves = 30, stop: (got: Played) => boolean = () => false, filling = true): Promise<Played> {
  const got: Played = { r, came: [] };
  const seen = new Set<string>();
  const note = () => {
    for (const e of r.boss!.powers!.events) {
      const key = `${e.turn}:${e.kind}`;
      if ((ULTS.has(e.kind) || e.kind === "warn") && !seen.has(key)) {
        seen.add(key);
        got.came.push({ kind: e.kind, turn: e.turn });
      }
    }
  };
  for (let i = 0; i < 400 && !r.stageComplete() && r.boss!.crowdMoves < moves && !stop(got); i++) {
    if (r.bossToMove()) {
      if (r.nextStep("hisTurn")) {
        await r.playStep([engine], "hisTurn");
        note();
        continue;
      }
      if (filling) fill(r);
      await r.playBoss();
      note();
      continue;
    }
    r.deal();
    note();
    const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
    await r.score(new Map([["h0", { move: [...allowed].sort()[0]!, thinkMs: 1000 }]]));
    note();
  }
  return got;
}

const battle = (floor: number, seed: number, test = "") => new MatchRunner({ settings: settingsOn(floor, test), rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants, raidSide: "w" });
const kinds = (got: Played) => got.came.map((c) => c.kind);

describe("his ultimates by floor (BATTLE_TOWER.bossFloorUltimates)", () => {
  it("floor 10 the storm alone; 20 Gravity Well then Soul Blade; from 30 Soul Blade then the storm and the well by turns; off his floors none", () => {
    expect(Object.keys(BATTLE_TOWER.bossFloors).map(Number)).toEqual([10, 20, 30, 40, 50, 60, 70, 80, 90]);
    const want: Record<number, string[]> = {
      10: ["storm"],
      20: ["gravity", "soulblade"],
      30: ["soulblade", "storm"],
      40: ["soulblade", "gravity"],
      50: ["soulblade", "storm"],
      60: ["soulblade", "gravity"],
      70: ["soulblade", "storm"],
      80: ["soulblade", "gravity"],
      90: ["soulblade", "storm"],
    };
    for (const [f, list] of Object.entries(want)) expect(floorUltimates(Number(f), "stranger"), `floor ${f}`).toEqual(list);
    for (const f of [0, 5, 21, 99, 100]) expect(floorUltimates(f, "stranger"), `floor ${f}`).toBeNull();
    expect(floorUltimates(20, "gingerbread")).toBeNull();
    expect(floorUltimates(undefined, "stranger")).toBeNull();
    // (Every word one of his three; never more in a list than his rules' cap a battle, ultimateMax, which the screens read.)
    for (const list of BATTLE_TOWER.bossFloorUltimates.stranger!) {
      for (const u of list) expect(["storm", "gravity", "soulblade"]).toContain(u);
      expect(new Set(list).size).toBe(list.length);
      expect(list.length).toBeLessThanOrEqual(STRANGER.ultimateMax!);
    }
    // (The last entry repeats past the end, as bossFloorPowers' does.)
    const more = { ...BATTLE_TOWER, bossFloors: { ...BATTLE_TOWER.bossFloors, 95: "stranger" } };
    expect(floorUltimates(95, "stranger", more)).toEqual(["soulblade", "storm"]);
  });

  it("what a battle starts with: a floor's list with its count as ultMax; one alone at its own cap; a test switch's alone, whatever the floor", () => {
    expect(ultSetUp(10, "")).toEqual({});
    expect(ultSetUp(20, "")).toEqual({ ultOrder: ["gravity", "soulblade"], ultMax: 2 });
    expect(ultSetUp(30, "")).toEqual({ ultOrder: ["soulblade", "storm"], ultMax: 2 });
    expect(ultSetUp(40, "")).toEqual({ ultOrder: ["soulblade", "gravity"], ultMax: 2 });
    expect(ultSetUp(undefined, "")).toEqual({});
    expect(ultSetUp(20, "gravity")).toEqual({ ult: "gravity" });
    expect(ultSetUp(30, "soulblade")).toEqual({ ult: "soulblade" });
    expect(ultSetUp(20, "storm")).toEqual({});
    // (A passive's test switch keeps the floor's ultimates.)
    expect(ultSetUp(30, "cyclone")).toEqual({ ultOrder: ["soulblade", "storm"], ultMax: 2 });
    // (In a battle: his state from the start; solo and the server build it the same way.)
    const r = battle(30, 4);
    expect(r.boss!.powers!.ultMax).toBe(2);
    expect(r.boss!.powers!.stranger?.ultOrder).toEqual(["soulblade", "storm"]);
    expect(r.boss!.powers!.stranger?.ult).toBeUndefined();
    expect(battle(10, 4).boss!.powers!.ultMax).toBeUndefined();
  });

  it("which one is in play: the next at `ults`, the one under way while `ultAt` holds, the last once all have come", () => {
    const stranger = { next: 1, strike: null, ultOrder: ["soulblade", "storm"] as ("soulblade" | "storm")[] };
    expect(ultInPlay({ stranger })).toBe("soulblade");
    expect(ultInPlay({ stranger, ults: 1, ultAt: 6 })).toBe("soulblade");
    expect(ultInPlay({ stranger, ults: 1 })).toBe("storm");
    expect(ultInPlay({ stranger, ults: 2, ultAt: 12 })).toBe("storm");
    expect(ultInPlay({ stranger, ults: 2 })).toBe("storm");
    expect(ultsLeft({ stranger, ults: 1 })).toBe(true);
    expect(ultsLeft({ stranger, ults: 2 })).toBe(false);
    // (Without a list: `ult` alone at its own cap, or the storm at stormMax.)
    expect(ultInPlay({ stranger: { next: 1, strike: null, ult: "gravity" } })).toBe("gravity");
    expect(ultsLeft({ stranger: { next: 1, strike: null, ult: "gravity" }, ults: 1 })).toBe(false);
    expect(ultInPlay(null)).toBe("storm");
    expect(ultsLeft({ ults: Math.round(BOSS_POWERS.stranger.stormMax) - 1 })).toBe(true);
    expect(ultsLeft({ ults: Math.round(BOSS_POWERS.stranger.stormMax) })).toBe(false);
  });
});

describe("his floors' ultimates in a battle, each warned when his meter fills, in order, once", () => {
  it("floor 20: Gravity Well, then Soul Blade, then no more: his meter stays empty and dimmed, the trigger refuses, the storm never comes", async () => {
    const r = battle(20, 5);
    const got = await play(r, fakeEngine(), 40);
    expect(kinds(got).filter((k) => k !== "warn")).toEqual(["gravity", "soulblade"]);
    // (Each warned first, on its own turn: warn, gravity, warn, soulblade.)
    expect(kinds(got)).toEqual(["warn", "gravity", "warn", "soulblade"]);
    const [w1, g, w2, sb] = got.came;
    expect(g!.turn).toBeGreaterThanOrEqual(w1!.turn);
    expect(w2!.turn).toBeGreaterThan(g!.turn);
    expect(sb!.turn).toBeGreaterThanOrEqual(w2!.turn);
    const p = r.boss!.powers!;
    expect(p.ults).toBe(2);
    expect(p.stranger?.well).toBeTruthy();
    expect(p.stranger?.blade).toBeTruthy();
    expect(p.stranger?.storm ?? null).toBeNull();
    // (Spent: empty and dimmed for the rest of the battle; the admins' trigger refuses.)
    expect(r.boss!.crowdMoves).toBeGreaterThan(sb!.turn);
    expect(rageOf(r.boss)).toBe(0);
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
    expect(r.bossView()!.powers!.stranger?.ult).toBe("soulblade");
  });

  it("floor 30: Soul Blade first, then the storm; floor 40: Soul Blade, then Gravity Well", async () => {
    const thirty = await play(battle(30, 6), fakeEngine(), 40);
    expect(kinds(thirty).filter((k) => k !== "warn")).toEqual(["soulblade", "storm"]);
    expect(kinds(thirty)).toEqual(["warn", "soulblade", "warn", "storm"]);
    expect(thirty.r.boss!.powers!.stranger?.well ?? null).toBeNull();
    const forty = await play(battle(40, 6), fakeEngine(), 40);
    expect(kinds(forty)).toEqual(["warn", "soulblade", "warn", "gravity"]);
    expect(forty.r.boss!.powers!.stranger?.storm ?? null).toBeNull();
    for (const got of [thirty, forty]) {
      expect(got.r.boss!.powers!.ults).toBe(2);
      expect(got.r.triggerUltimate()).toBe(false);
    }
  });

  it("the warning names the one coming next: the first, then once it's over the second (the view's `ult`)", async () => {
    const r = battle(20, 7);
    expect(r.bossView()!.powers!.stranger?.ult).toBe("gravity");
    await play(r, fakeEngine(), 40, (got) => kinds(got).includes("gravity"));
    // (The turn it came: still the well, under way.)
    expect(r.bossView()!.powers!.stranger?.ult).toBe("gravity");
    await play(r, fakeEngine(), r.boss!.crowdMoves + 1, () => false, false);
    expect(r.boss!.powers!.ultAt).toBeUndefined();
    expect(r.bossView()!.powers!.stranger?.ult).toBe("soulblade");
    // (Floor 30's second is the storm: the view leaves `ult` out, and the warning names his storm, its default.)
    const t = battle(30, 7);
    expect(t.bossView()!.powers!.stranger?.ult).toBe("soulblade");
    await play(t, fakeEngine(), 40, (got) => kinds(got).includes("soulblade"));
    await play(t, fakeEngine(), t.boss!.crowdMoves + 1, () => false, false);
    expect(t.bossView()!.powers!.stranger?.ult).toBeUndefined();
    expect(ultInPlay(t.boss!.powers)).toBe("storm");
  });

  it("Soul Blade never takes his turn: he plays his move in the same turn it lands", async () => {
    const r = battle(30, 8);
    await play(r, fakeEngine(), 40, () => r.nextStep("hisTurn")?.kind === "soulblade");
    expect(r.nextStep("hisTurn")?.kind).toBe("soulblade");
    const crowdMoves = r.boss!.crowdMoves;
    const board = () => r.boards.get(r.state.boards[0]!)!;
    await r.playStep([fakeEngine()], "hisTurn");
    expect(r.boss!.powers!.stranger?.blade?.at).toBe(crowdMoves);
    expect(r.bossToMove()).toBe(true);
    const plies = board().history.length;
    await r.playBoss();
    expect(board().history.length).toBe(plies + 1);
    expect(r.bossToMove()).toBe(false);
    expect(r.boss!.crowdMoves).toBe(crowdMoves);
  });

  it("a battle restored mid-way keeps its place: after the first, the second comes next, then none", async () => {
    const r = battle(20, 9);
    await play(r, fakeEngine(), 40, (got) => kinds(got).includes("gravity"));
    const snap = JSON.parse(JSON.stringify(r.snapshot()));
    const back = MatchRunner.restore(snap, { settings: settingsOn(20), rng: mulberry32(99), engines: [fakeEngine()], library: [KIT_OPENING] });
    expect(back.boss!.powers!.ults).toBe(1);
    expect(back.boss!.powers!.ultMax).toBe(2);
    expect(back.boss!.powers!.stranger?.ultOrder).toEqual(["gravity", "soulblade"]);
    const got = await play(back, fakeEngine(), 40);
    expect(kinds(got).filter((k) => k !== "warn" && !(k === "gravity"))).toEqual(["soulblade"]);
    expect(back.boss!.powers!.ults).toBe(2);
    expect(back.triggerUltimate()).toBe(false);
  });

  it("Soul Blade waits while no pair fits, and the next in the list waits for it", async () => {
    const r = battle(30, 10);
    // (His bishops and knights gone from the start, the crowd to move: no pair can ever fit.)
    expect(r.bossToMove()).toBe(false);
    const board = r.boards.get(r.state.boards[0]!)!;
    const bare = board.fen.split(" ");
    bare[0] = bare[0]!.replace(/[bn]/g, "1").split("/").map((row) => row.replace(/\d+/g, (d) => String([...d].reduce((n, x) => n + Number(x), 0)))).join("/");
    const fen = bare.join(" ");
    r.boards.set(board.id, { ...board, fen, bases: [{ ply: board.history.length, fen }] });
    const got = await play(r, fakeEngine(), 12);
    // (He never got one back: no pawn of his promoted to one.)
    expect(/[bn]/.test(fenOf(r).split(" ")[0]!)).toBe(false);
    expect(kinds(got)).toEqual([]);
    expect(r.boss!.powers!.ults ?? 0).toBe(0);
    expect(ultInPlay(r.boss!.powers)).toBe("soulblade");
  });
});
