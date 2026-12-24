import { beforeAll, describe, expect, it } from "vitest";
import { Chess } from "chess.js";
import { mulberry32 } from "@chessroyale/core";
import { DICE_STEP, ITEM_BEATS, ITEM_STEP, MatchRunner, pieceAt, placedSquare } from "@chessroyale/chess";
import { KIT_OPENING, fakeEngine, kitSettings } from "../../chess/test/boss-kit-lib.ts";
import { momentsOf } from "../src/components/BossPowers.tsx";
import { itemShownBoard } from "../src/components/TowerItem.tsx";
import { itemRows, landsAt } from "../src/components/TowerItemChip.tsx";
import type { BossView, GameView } from "../src/game.ts";
import { loadWords } from "../src/i18n/index.ts";

beforeAll(() => loadWords(["tower"]));

/**
 * A party's two items landing at one turn's start (Ann's Extra Pawn, then Bo's Comeback Knight; the delta review of #1283, findings 1 and
 * 2): the board draws each piece only once its own moment has dropped it, and Ann's chip stays lit while Bo's is weighed. The Pawn lands
 * through the runner (?item=1's start); the Knight's landing is added to the view by hand, since no position from that start lets both land
 * (a ninth pawn, or a third knight beside 8 pawns, is refused).
 */
const fenOf = (r: MatchRunner) => r.boards.get(r.state.boards[0]!)!.fen;

function partyFloor() {
  const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, {
    towerFloor: 3,
    towerItemTest: true,
    towerItems: [
      { item: "extra-pawn", holder: "uid-a" },
      { item: "comeback-knight", holder: "uid-b" },
    ],
  });
  return new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
}

/** The room's views: before anything lands, Ann's Pawn landed (the Knight's step then weighed), and both landed (the Knight's show). */
function views() {
  const r = partyFloor();
  expect(r.nextStep()?.kind).toBe(ITEM_STEP);
  const before = r.bossView()!;
  const fen0 = fenOf(r);
  r.applyStep(null, ITEM_STEP);
  const pawn = r.bossView()!;
  const fen1 = fenOf(r);
  const pawnSq = placedSquare(fen0, fen1)!;
  const landed = pawn.towerItems![0]!.landed!;
  expect(landed.square).toBe(pawnSq);
  // (Bo's Knight on g1, empty in ?item=1's start, landed at the same turn's start: its own event after Ann's.)
  const knightSq = "g1";
  expect(pieceAt(fen1, knightSq)).toBeNull();
  const board = new Chess(fen1);
  board.put({ type: "n", color: "w" }, knightSq);
  const powers = pawn.powers!;
  const both: BossView = {
    ...pawn,
    towerItems: [pawn.towerItems![0]!, { ...pawn.towerItems![1]!, landed: { square: knightSq, piece: "n", at: pawn.crowdMoves } }],
    powers: { ...powers, events: [...powers.events, { kind: "item", turn: powers.turn, square: knightSq, shape: "n", item: "comeback-knight" }] },
  };
  return { before, pawn, both, pawnSq, knightSq, landed, fen2: board.fen() };
}

describe("a party's two items at one turn's start (the delta review of #1283)", () => {
  it("the board: each piece is off until its own moment drops it; the first's moment over, the second's banner never shows its piece early", () => {
    const { both, pawnSq, knightSq, fen2 } = views();
    // (The Knight's step's show: its own moment's time from now; the Pawn's moment, listed too, was over as it began.)
    const until = 1_000_000;
    const moments = momentsOf(both, until);
    const [mp, mk] = [moments.find((m) => m.square === pawnSq)!, moments.find((m) => m.square === knightSq)!];
    expect(moments.map((m) => m.kind)).toEqual(["item", "item"]);
    expect(mp.at + mp.ms).toBeLessThanOrEqual(mk.at);
    const shown = (now: number) => itemShownBoard(moments, now, fen2, "white");
    const at = (now: number, sq: string) => {
      const s = shown(now);
      return s ? pieceAt(s.fen, sq)?.type ?? null : "board";
    };
    // (During the Knight's banner, before its drop: the Pawn on the board, the Knight not yet; the board held.)
    for (const now of [mk.at - (mk.lead ?? 0) + 1, mk.at + 10, mk.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs - 1]) {
      expect(shown(now)?.still, `${now - mk.at} ms into the Knight's moment`).toBe(true);
      expect(at(now, pawnSq)).toBe("p");
      expect(at(now, knightSq)).toBeNull();
    }
    // (Down: both on the board while its moment holds; then nothing of the items' own.)
    expect([at(mk.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs, pawnSq), at(mk.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs, knightSq)]).toEqual(["p", "n"]);
    expect(shown(mk.at + mk.ms)).toBeNull();
    // (Both still to come (a show listing both ahead): during the Pawn's banner, neither is on the board.)
    expect([at(mp.at + 10, pawnSq), at(mp.at + 10, knightSq)]).toEqual([null, null]);
    expect([at(mp.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs, pawnSq), at(mp.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs, knightSq)]).toEqual(["p", null]);
  });

  it("Ann's chip: lit while Bo's Knight is weighed (the room's view has her Pawn landed); still to come while solo's screen shows its snapshot from before", () => {
    const { before, pawn, landed } = views();
    const thinking = (boss: BossView): GameView["phase"] => ({ kind: "boss", boss, until: 0, thinking: true });
    // (The room: the Knight's step weighed, the broadcast's view has Ann's Pawn landed, its moment over: lit.)
    expect(landsAt(pawn, thinking(pawn), landed)).toBeNull();
    // (Solo: the screen's snapshot from before the landing while the match reads the runner: its moment is still to come.)
    expect(landsAt(pawn, thinking(before), landed)).toBe(Infinity);
    // (Its own moment playing: lit as its piece comes down.)
    const until = 1_000_000;
    const m = momentsOf(pawn, until).find((x) => x.square === landed.square)!;
    expect(landsAt(pawn, { kind: "boss", boss: pawn, until }, landed)).toBe(m.at + ITEM_BEATS.dropAt + ITEM_BEATS.fallMs);
  });
});

describe("a party's two Dice Blocks rolled on one turn (Dec 10)", () => {
  it("each landing's moment has a key of its own, so each one's sounds and line play", () => {
    const settings = kitSettings({ boss: "gingerbread", test: "", maxMoves: 40 }, {
      towerFloor: 4,
      towerDiceTest: "freeze",
      towerItems: [
        { item: "dice-block", holder: "uid-a", seed: 5 },
        { item: "dice-block", holder: "uid-b", seed: 6 },
      ],
    });
    const r = new MatchRunner({ settings, rng: mulberry32(4), engines: [fakeEngine()], library: [KIT_OPENING], entrants: [{ id: "h0", name: "H", isBot: false }], raidSide: "w" });
    for (const holder of ["uid-a", "uid-b"]) {
      expect(r.rollDice(holder)?.move).toBe("freeze");
      r.applyStep(null, DICE_STEP);
    }
    const moments = momentsOf(r.bossView()!, 1_000_000);
    expect(moments.map((m) => m.kind)).toEqual(["diceCast", "diceCast"]);
    expect(new Set(moments.map((m) => m.key)).size).toBe(2);
  });
});

describe("the God King's menu: Freeze and Roadblock with nothing of theirs to hold; Queen's Return off this climb (the review of #1318)", () => {
  it("greyed with why while the view says `nothing` (or `off`), live otherwise", () => {
    const boss = {
      crowdMoves: 4,
      powers: null,
      side: undefined,
      towerItems: [{ item: "freeze", holder: "you", nothing: true as const }, { item: "roadblock", holder: "you", nothing: true as const }, { item: "queens-return", holder: "you", off: "climb" as const }, { item: "freeze", holder: "bo" }],
    } as unknown as BossView;
    const now = { play: true, struck: false, picked: false };
    expect(itemRows(boss, "you", null, now).map((r) => [r.note, r.off])).toEqual([
      ["No piece of theirs to freeze now.", true],
      ["No square to block now.", true],
      ["One a climb.", true],
    ]);
    expect(itemRows(boss, "bo", null, now).map((r) => r.off)).toEqual([false]);
  });
});

describe("the Crystal Ball's row and the result's best-move line (v2, Dec 7, phase C)", () => {
  it("live on your turn with what it does, greyed once used, on their turn or once your pick is in", () => {
    const boss = (used?: { at: number; by: string }) => ({ crowdMoves: 9, powers: null, side: undefined, towerItems: [{ item: "crystal-ball", holder: "you", ...(used ? { used } : {}) }] }) as unknown as BossView;
    expect(itemRows(boss(), "you", null, { play: true, struck: false, picked: false }).map((r) => [r.label, r.note, r.off, r.use])).toEqual([["Crystal Ball", "Shows the 3 best moves.", false, true]]);
    expect(itemRows(boss(), "you", null, { play: false, struck: false, picked: false }).map((r) => [r.note, r.off])).toEqual([["Wait for your turn.", true]]);
    expect(itemRows(boss({ at: 9, by: "you" }), "you", null, { play: true, struck: false, picked: false }).map((r) => [r.note, r.off])).toEqual([["Used on this floor.", true]]);
    // (A party: your pick is in, so the room refuses it (the review of #1319, m3).)
    expect(itemRows(boss(), "you", null, { play: true, struck: false, picked: true }).map((r) => [r.note, r.off])).toEqual([["Your move is in.", true]]);
  });
});

describe("the God King's crowns online", () => {
  it("drop as he strikes, not a turn later (Dec 24); a call short of enough, a free strike and an older server's message leave them", async () => {
    const { NetMatch } = await import("../src/net.ts");
    const m = new NetMatch("TEST", "Ann", async () => [], true);
    const inner = m as unknown as { key: string; phase: unknown; boss: { kingCharges: number }; onMessage(msg: unknown): void };
    const strike = (more: object) => {
      inner.key = "k";
      inner.phase = { kind: "play" };
      inner.boss = { kingCharges: 3 };
      inner.onMessage({ t: "strike", key: "k", calls: 1, needed: 2, now: Date.now(), ...more });
      return inner.boss.kingCharges;
    };
    const on = { at: Date.now(), until: Date.now() + 5000, deadline: Date.now() + 60_000 };
    expect(strike({ ...on, charges: 2 })).toBe(2);
    expect([strike({}), strike({ ...on, charges: 3 }), strike(on)]).toEqual([3, 3, 3]);
  });
});

describe("a party floor's Crystal Ball refused by the room", () => {
  it("`used: false` (e.g. after a reconnect in the same turn, the pick already in): the God King says it can't be used now, nothing shown", async () => {
    const { NetMatch } = await import("../src/net.ts");
    const { kingLine, resetKingSpeech } = await import("../src/godKing.ts");
    resetKingSpeech();
    const m = new NetMatch("TEST", "Ann", async () => [], true);
    const inner = m as unknown as { key: string; phase: unknown; onMessage(msg: unknown): void };
    inner.key = "k";
    inner.phase = { kind: "play" };
    inner.onMessage({ t: "crystal", key: "k", used: false });
    expect(kingLine()?.text).toMatch(/Crystal Ball|No ball today/);
    expect(m.hint).toBeFalsy();
  });
});
