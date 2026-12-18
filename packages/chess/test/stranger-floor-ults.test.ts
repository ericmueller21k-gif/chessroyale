import { describe, expect, it } from "vitest";
import { BATTLE_TOWER, BOSS_POWERS, floorUltimates, mulberry32, ultimatesWon, type Settings } from "@chessroyale/core";
import { MatchRunner, STRANGER, STRANGER_FX, legalMoves, ragePaused, rageOf, type EngineLike } from "../src/index.ts";
import { bladeFits, ultInPlay, ultSetUp, ultsLeft } from "../src/bosses/stranger.ts";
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
  /** Every event of his, in order, with its crowd turn (his Cyclone, his finisher...). */
  all: { kind: string; turn: number }[];
}

/**
 * Plays a battle of his on tower floor `floor` (no test switch), his meter filled whenever it's empty and nothing is warned or under way
 * (`fill`), until `stop` or `moves` crowd moves; his steps at the start of his turn (an ultimate, his Cyclone) run before his move.
 */
async function play(r: MatchRunner, engine: EngineLike, moves = 30, stop: (got: Played) => boolean = () => false, filling = true): Promise<Played> {
  const got: Played = { r, came: [], all: [] };
  const seen = new Set<string>();
  const note = () => {
    for (const e of r.boss!.powers!.events) {
      const key = `${e.turn}:${e.kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      got.all.push({ kind: e.kind, turn: e.turn });
      if (ULTS.has(e.kind) || e.kind === "warn") got.came.push({ kind: e.kind, turn: e.turn });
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
    // (One alone carries its own cap as ultMax (Dec 17): his rules' cap a battle is a list's longest, three.)
    const storms = Math.round(BOSS_POWERS.stranger.stormMax);
    expect(ultSetUp(10, "")).toEqual({ ultMax: storms });
    expect(ultSetUp(20, "")).toEqual({ ultOrder: ["gravity", "soulblade"], ultMax: 2 });
    expect(ultSetUp(30, "")).toEqual({ ultOrder: ["soulblade", "storm"], ultMax: 2 });
    expect(ultSetUp(40, "")).toEqual({ ultOrder: ["soulblade", "gravity"], ultMax: 2 });
    expect(ultSetUp(undefined, "")).toEqual({ ultMax: storms });
    expect(ultSetUp(20, "gravity")).toEqual({ ult: "gravity", ultMax: Math.round(BOSS_POWERS.stranger.wellMax) });
    expect(ultSetUp(30, "soulblade")).toEqual({ ult: "soulblade", ultMax: Math.round(BOSS_POWERS.stranger.bladeMax) });
    expect(ultSetUp(20, "storm")).toEqual({ ultMax: storms });
    // (A passive's test switch keeps the floor's ultimates.)
    expect(ultSetUp(30, "cyclone")).toEqual({ ultOrder: ["soulblade", "storm"], ultMax: 2 });
    // (In a battle: his state from the start; solo and the server build it the same way.)
    const r = battle(30, 4);
    expect(r.boss!.powers!.ultMax).toBe(2);
    expect(r.boss!.powers!.stranger?.ultOrder).toEqual(["soulblade", "storm"]);
    expect(r.boss!.powers!.stranger?.ult).toBeUndefined();
    expect(battle(10, 4).boss!.powers!.ultMax).toBe(storms);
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
});

/** His bishops and knights taken off the board (as a battle starts, the crowd to move): no Soul Blade pair can ever fit. */
function noMinors(r: MatchRunner): void {
  expect(r.bossToMove()).toBe(false);
  const board = r.boards.get(r.state.boards[0]!)!;
  const parts = board.fen.split(" ");
  parts[0] = parts[0]!.replace(/[bn]/g, "1").replace(/\d+/g, (d) => String([...d].reduce((n, x) => n + Number(x), 0)));
  const fen = parts.join(" ");
  const ply = board.history.length;
  r.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen }] });
}

/** His turn now, nothing of his due before his move: the quiet around an ultimate doesn't hold (his Cyclone, his finisher may come). */
async function toHisTurn(r: MatchRunner): Promise<void> {
  for (let i = 0; i < 6 && !r.bossToMove(); i++) {
    r.deal();
    const allowed = r.crowdAllowed() ?? legalMoves(fenOf(r));
    await r.score(new Map([["h0", { move: [...allowed].sort()[0]!, thinkMs: 1000 }]]));
  }
  expect(r.bossToMove()).toBe(true);
}

/** His finisher plays on his capture of your knight (his pawn on c5 takes it on d4): the quiet around an ultimate doesn't hold it. */
function finisherPlays(r: MatchRunner): void {
  const fen = "3r2k1/8/8/2p5/3N4/8/7P/3QK3 b - - 0 1";
  const board = r.boards.get(r.state.boards[0]!)!;
  const ply = board.history.length;
  r.boards.set(board.id, { ...board, fen, bases: [...(board.bases ?? []).filter((x) => x.ply !== ply), { ply, fen }] });
  expect(r.calm(true)).toBe(false);
  expect(r.bossMoveMoment("c5d4")).toBe(STRANGER_FX.finisher);
}

describe("Soul Blade skipped when no pair can ever fit (the review of #1411, M1): it never holds his meter and his other powers for good", () => {
  it("whether a pair can fit with the material: a minor of his and a rook of yours, and taking them leaves more than a dead draw", () => {
    const start = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    expect(bladeFits(start, "w")).toBe(true);
    expect(bladeFits(start, "b")).toBe(true);
    // (No bishop or knight of his; no rook of yours.)
    expect(bladeFits("r2qk2r/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", "w")).toBe(false);
    expect(bladeFits("rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/1NBQKBN1 w kq - 0 1", "w")).toBe(false);
    // (A knight alone of his kinds still fits; Black the crowd: his are the white pieces.)
    expect(bladeFits("r2qk2r/pppppppp/8/8/8/8/PPPPPPPP/1N1QK3 b kq - 0 1", "b")).toBe(true);
    expect(bladeFits("r2qk2r/pppppppp/8/8/8/8/PPPPPPPP/3QK3 b kq - 0 1", "b")).toBe(false);
    // (His bishop against your rook, nothing else: taking both leaves bare kings, a dead draw; so does his bishop and knight. A pawn left
    // on the board: it fits.)
    expect(bladeFits("6k1/5b2/8/8/8/8/8/R5K1 w - - 0 1", "w")).toBe(false);
    expect(bladeFits("6k1/5bn1/8/8/8/8/8/R5K1 w - - 0 1", "w")).toBe(false);
    expect(bladeFits("6k1/5b1p/8/8/8/8/8/R5K1 w - - 0 1", "w")).toBe(true);
    expect(bladeFits("6k1/5b2/8/8/8/8/7P/R5K1 w - - 0 1", "w")).toBe(true);
  });

  it("floor 30, his bishops and knights gone: Soul Blade skipped as his meter fills, the storm warned at once and comes; then his Cyclone and finisher play", async () => {
    const r = battle(30, 10);
    noMinors(r);
    const got = await play(r, fakeEngine(), 40);
    // (No Soul Blade and no warning of it: the storm's warning came on the turn his meter was full for Soul Blade, the storm after it.)
    expect(kinds(got)).toEqual(["warn", "storm"]);
    const p = r.boss!.powers!;
    expect(p.stranger?.blade ?? null).toBeNull();
    expect(p.stranger?.ultOrder).toEqual(["storm"]);
    expect(p.ultMax).toBe(1);
    expect(p.ults).toBe(1);
    // (Skipped means used: after the storm his meter is spent, empty and dimmed; the trigger refuses.)
    expect(rageOf(r.boss)).toBe(0);
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
    expect(r.bossView()!.powers!.stranger?.ult).toBeUndefined();
    // (His Cyclone came after the storm's quiet.)
    const storm = got.came.find((c) => c.kind === "storm")!.turn;
    expect(got.all.some((e) => e.kind === "cyclone" && e.turn > storm)).toBe(true);
    await toHisTurn(r);
    finisherPlays(r);
  });

  it("floor 20, his bishops and knights gone: Gravity Well, then Soul Blade skipped, his meter empty and dimmed; his Cyclone and finisher play", async () => {
    const r = battle(20, 11);
    noMinors(r);
    const got = await play(r, fakeEngine(), 40);
    expect(kinds(got)).toEqual(["warn", "gravity"]);
    const p = r.boss!.powers!;
    expect(p.ults).toBe(1);
    expect(p.ultMax).toBe(1);
    expect(p.stranger?.ultOrder).toEqual(["gravity"]);
    expect(p.warnAt).toBeUndefined();
    expect(rageOf(r.boss)).toBe(0);
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
    // (The view names his last, Gravity Well, on the spent meter; never Soul Blade, which never came.)
    expect(r.bossView()!.powers!.stranger?.ult).toBe("gravity");
    const well = got.came.find((c) => c.kind === "gravity")!.turn;
    expect(got.all.some((e) => e.kind === "cyclone" && e.turn > well)).toBe(true);
    // (A battle restored after the skip keeps it: still spent, Soul Blade never comes.)
    const snap = JSON.parse(JSON.stringify(r.snapshot()));
    const back = MatchRunner.restore(snap, { settings: settingsOn(20), rng: mulberry32(98), engines: [fakeEngine()], library: [KIT_OPENING] });
    expect(back.boss!.powers!.stranger?.ultOrder).toEqual(["gravity"]);
    expect(back.boss!.powers!.ultMax).toBe(1);
    const more = await play(back, fakeEngine(), back.boss!.crowdMoves + 6);
    expect(kinds(more)).toEqual([]);
    await toHisTurn(back);
    finisherPlays(back);
  });

  it("warned, then his last bishop or knight gone before it could come: the warning called off and the next in the list warned at once", async () => {
    const r = battle(30, 12);
    await play(r, fakeEngine(), 40, (got) => kinds(got).includes("warn") && !r.bossToMove());
    const warned = r.boss!.powers!.warnAt!;
    expect(warned).toBeDefined();
    expect(ultInPlay(r.boss!.powers)).toBe("soulblade");
    noMinors(r);
    const got = await play(r, fakeEngine(), 40);
    // (Soul Blade's warning is still in this turn's events: what came after it.)
    const after = got.came.filter((c) => c.turn > warned);
    expect(after.map((c) => c.kind)).toEqual(["warn", "storm"]);
    expect(after[0]!.turn).toBe(warned + 1);
    expect(kinds(got)).not.toContain("soulblade");
    expect(r.boss!.powers!.stranger?.blade ?? null).toBeNull();
    expect(r.boss!.powers!.stranger?.ultOrder).toEqual(["storm"]);
  });

  it("Soul Blade alone (the test switch) and no pair can fit: skipped, his meter spent from then on", async () => {
    const r = battle(30, 13, "soulblade");
    noMinors(r);
    const got = await play(r, fakeEngine(), 8);
    expect(kinds(got)).toEqual([]);
    const p = r.boss!.powers!;
    expect(p.ultMax).toBe(0);
    expect(p.stranger?.ultOrder).toBeUndefined();
    expect(p.stranger?.ult).toBe("soulblade");
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
  });
});

/**
 * Boss Battle off the tower (Eric, Dec 17: "When you play the Stranger in solo mode, he should have whatever you've unlocked ... as far as
 * you've gotten is how many ults he has ... he just randomly picks those every time ... maybe he just does 1 each per game";
 * docs/decisions/2026-12-17-stranger-solo-ults.md): one ultimate for each floor of his at or under your best floor won, each once a
 * battle, in an order drawn from the battle's seed; none won, none.
 */
const soloOn = (won: number | undefined, test = ""): Settings => ({ ...kitSettings({ boss: "stranger", test, maxMoves: 90 }), bossUnfinished: true, ...(won !== undefined ? { strangerUlts: won } : {}) });
const solo = (won: number | undefined, seed: number, test = "") => new MatchRunner({ settings: soloOn(won, test), rng: mulberry32(seed), engines: [fakeEngine()], library: [KIT_OPENING], entrants, raidSide: "w" });

describe("Boss Battle off the tower: the ultimates your climbs have won, each once, in a random order (Eric, Dec 17)", () => {
  it("how many: one for each floor of his won, 10, 20 and 30, in the order the tower brings them; never a boss without a list", () => {
    expect(BATTLE_TOWER.soloUltimates.stranger).toEqual(["storm", "gravity", "soulblade"]);
    const want: [number, string[]][] = [
      [0, []],
      [9, []],
      [10, ["storm"]],
      [19, ["storm"]],
      [20, ["storm", "gravity"]],
      [29, ["storm", "gravity"]],
      [30, ["storm", "gravity", "soulblade"]],
      [99, ["storm", "gravity", "soulblade"]],
    ];
    for (const [best, list] of want) expect(ultimatesWon("stranger", best), `best ${best}`).toEqual(list);
    expect(ultimatesWon("gingerbread", 99)).toEqual([]);
    // (His rules' cap a battle holds the three: the screens and the quiet around an ultimate read it.)
    expect(STRANGER.ultimateMax).toBe(3);
  });

  it("what a battle starts with: none won, no ultimate; one, his storm once; two or three, each once in an order from the seed", () => {
    expect(ultSetUp(undefined, "", 0, 1)).toEqual({ noUlt: true });
    expect(ultSetUp(undefined, "", 1, 1)).toEqual({ ultMax: 1 });
    const orders = (won: number) => new Set(Array.from({ length: 200 }, (_, seed) => ultSetUp(undefined, "", won, seed)).map((u) => (expect(u.ultMax).toBe(won), u.ultOrder!.join(" "))));
    expect([...orders(2)].sort()).toEqual(["gravity storm", "storm gravity"]);
    // (All six orders of the three come up, each a full set.)
    expect(orders(3).size).toBe(6);
    for (const o of orders(3)) expect(o.split(" ").sort()).toEqual(["gravity", "soulblade", "storm"]);
    // (The same seed, the same order: solo and a restored battle agree.)
    expect(ultSetUp(undefined, "", 3, 42)).toEqual(ultSetUp(undefined, "", 3, 42));
    // (A test switch, then a tower floor, come first; unset: his storm, as online.)
    expect(ultSetUp(undefined, "gravity", 3, 1)).toEqual({ ult: "gravity", ultMax: Math.round(BOSS_POWERS.stranger.wellMax) });
    expect(ultSetUp(20, "", 3, 1)).toEqual({ ultOrder: ["gravity", "soulblade"], ultMax: 2 });
    expect(ultSetUp(undefined, "", undefined, 1)).toEqual({ ultMax: Math.round(BOSS_POWERS.stranger.stormMax) });
  });

  it("none won: no warning all battle, his meter empty and dimmed, the trigger refuses", async () => {
    const r = solo(0, 3);
    expect(r.boss!.powers!.noUlt).toBe(true);
    const got = await play(r, fakeEngine(), 30);
    expect(got.came).toEqual([]);
    expect(rageOf(r.boss)).toBe(0);
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
  });

  it("one won: his storm once, then his meter spent for the rest of the battle (never the second storm a raid allows)", async () => {
    const r = solo(1, 4);
    const got = await play(r, fakeEngine(), 40);
    expect(kinds(got)).toEqual(["warn", "storm"]);
    expect(r.boss!.powers!.ults).toBe(1);
    expect(r.boss!.crowdMoves).toBeGreaterThan(got.came[1]!.turn + Math.round(BOSS_POWERS.stranger.stormTurns));
    expect(rageOf(r.boss)).toBe(0);
    expect(ragePaused(r.boss)).toBe(true);
    expect(r.triggerUltimate()).toBe(false);
  });

  it("three won: each of the three once, in the battle's order, then no more", async () => {
    const seen = new Set<string>();
    for (const seed of [5, 6, 7]) {
      const r = solo(3, seed);
      const order = r.boss!.powers!.stranger!.ultOrder!;
      expect([...order].sort()).toEqual(["gravity", "soulblade", "storm"]);
      const got = await play(r, fakeEngine(), 90);
      expect(kinds(got).filter((k) => k !== "warn"), `seed ${seed}`).toEqual(order);
      expect(r.boss!.powers!.ults).toBe(3);
      expect(rageOf(r.boss)).toBe(0);
      expect(r.triggerUltimate()).toBe(false);
      seen.add(order.join(" "));
    }
    expect(seen.size).toBeGreaterThan(1);
  });
});
