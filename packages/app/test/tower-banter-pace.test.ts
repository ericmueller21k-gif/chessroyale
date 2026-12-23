import { describe, expect, it } from "vitest";
import { TOWER_BANTER_PACE as PACE } from "@chessroyale/core";
import { Banter, banterMs, banterRoom, castOn, memoryFor, pagesOf, pickExchange } from "../src/tower-banter.ts";
import { CHATTER, CRITICAL, Voice } from "../src/speech.tsx";
import type { GameView } from "../src/game.ts";

// The bosses' small talk on a tower floor of several (tower-banter.ts): when it stays quiet, and what it never says twice.

const boss = { id: "clown", board: {}, crowdMoves: 0, side: { bosses: [{ id: "clown" }, { id: "tiger" }], toMove: 0, moved: null }, powers: null };
const view = (phase: object, more: object = {}, b: object = boss) => ({ boss: b, phase, tower: { floor: 2 }, towerParty: null, ...more }) as unknown as GameView;
const T = 1_000_000;
const turn = { kind: "play", startsAt: T, deadline: T + 30_000 };
const LONG = 60_000;

describe("when the bosses may chat (banterRoom, castOn)", () => {
  it("on your own turn on a shared floor, once it has settled: the time left", () => {
    expect(banterRoom(view(turn), T + PACE.settleMs)).toBe(30_000 - PACE.settleMs);
    expect(banterRoom(view(turn), T + PACE.settleMs - 1)).toBeNull();
  });
  it("never off your turn, in a skit, once it's decided, with one boss or off the tower", () => {
    const now = T + 5000;
    for (const kind of ["scoring", "reveal", "boss", "results"]) expect(banterRoom(view({ ...turn, kind }), now), kind).toBeNull();
    expect(banterRoom(view({ ...turn, stall: {} }), now)).toBeNull();
    expect(banterRoom(view(turn, {}, { ...boss, result: { winner: "crowd" } }), now)).toBeNull();
    expect(banterRoom(view(turn, {}, { ...boss, side: undefined }), now)).toBeNull();
    expect(banterRoom(view(turn, { tower: null }), now)).toBeNull();
    expect(banterRoom(view(turn, { scripted: true }), now), "a tutorial's floor").toBeNull();
  });
  it("a cast is on through an ultimate's own screens, the God King's move and a Last Stand; not on your turn or a boss's plain move", () => {
    const his = { kind: "boss", boss, until: T };
    for (const own of ["intro", "lights", "rush", "dodge", "stack", "fall", "timeUp"]) expect(castOn(view({ ...his, [own]: {} })), own).toBe(true);
    expect(castOn(view({ kind: "reveal", mine: { king: {} } }))).toBe(true);
    expect(castOn(view({ kind: "reveal", mine: { lastStand: {} } }))).toBe(true);
    expect(castOn(view({ kind: "reveal", mine: {} }))).toBe(false);
    expect(castOn(view(turn))).toBe(false);
    expect(castOn(view(his))).toBe(false);
  });
});

describe("a floor's banter (Banter)", () => {
  const make = (moves = 0, bosses = ["clown", "tiger"]) => new Banter(bosses, { floor: 2, said: [] }, moves, () => 0.5);

  it("opens the floor with a line, and the other boss answers a beat after it's gone", () => {
    const b = make();
    const first = b.tick(T, LONG, false, 0)!;
    expect(first).not.toBeNull();
    const gone = T + banterMs(first.text);
    expect(b.tick(gone, LONG, false, 0)).toBeNull();
    const answer = b.tick(gone + PACE.beatMs, LONG, false, 0)!;
    expect([first.from, answer.from].sort()).toEqual(["clown", "tiger"]);
  });

  it("says nothing while anyone is talking, off your turn, or with too little of the clock left; it comes once there's room", () => {
    const b = make();
    expect(b.tick(T, LONG, true, 0)).toBeNull();
    expect(b.tick(T, null, false, 0)).toBeNull();
    expect(b.tick(T, PACE.clockLeftMs + 1000, false, 0)).toBeNull();
    expect(b.tick(T, LONG, false, 0)).not.toBeNull();
  });

  it("the answer waits for a quiet moment too, and is dropped when none comes in time or a power took the first line off", () => {
    const late = make();
    const at = T + banterMs(late.tick(T, LONG, false, 0)!.text) + PACE.beatMs;
    expect(late.tick(at, null, false, 0)).toBeNull();
    expect(late.tick(at, PACE.clockLeftMs, false, 0)).toBeNull();
    expect(late.tick(at + PACE.answerWithinMs + 1, LONG, false, 1)).toBeNull();
    const cut = make();
    cut.tick(T, LONG, false, 0);
    cut.drop();
    expect(cut.tick(at, LONG, false, 0)).toBeNull();
  });

  it("stays rare: moves apart, a few a floor; a floor rejoined midway doesn't open again", () => {
    expect(make(12).tick(T, LONG, false, 12)).toBeNull();
    const b = make(0, ["clown", "tiger", "pig"]);
    const openers: number[] = [];
    let now = T;
    let answering = false;
    for (let move = 0; move < 120; move++)
      for (let k = 0; k < 40; k++, now += 1000) {
        if (!b.tick(now, LONG, false, move)) continue;
        if (!answering) openers.push(move);
        answering = !answering;
      }
    expect(openers).toHaveLength(PACE.perFloor);
    expect(openers[0]).toBe(0);
    for (let i = 1; i < openers.length; i++) expect(openers[i]! - openers[i - 1]!).toBeGreaterThanOrEqual(PACE.everyMoves - PACE.jitterMoves);
  });

  it("never the same exchange twice in a climb, lines not yet heard first; quiet once all were heard", () => {
    const said: string[] = [];
    const lines: string[] = [];
    for (let x; (x = pickExchange(["clown", "pig"], said)); lines.push(x.line, x.answer)) said.push(x.id);
    expect(new Set(said).size).toBe(said.length);
    expect(said).toHaveLength(8);
    expect(new Set(lines.slice(0, 4)).size).toBe(4);
  });

  it("the climb's memory lasts from floor to floor and starts over with a new climb", () => {
    const kept = JSON.stringify({ floor: 6, said: ["clown>pig:0/1"] });
    expect(memoryFor(kept, 7).said).toEqual(["clown>pig:0/1"]);
    expect(memoryFor(kept, 2).said).toEqual([]);
    expect(memoryFor("{", 2)).toEqual({ floor: 2, said: [] });
  });
});

it("a phone's boxes for a line hold whole sentences, together while they fit one", () => {
  expect(pagesOf("Boingo, honk less. I'm trying to nap.")).toEqual(["Boingo, honk less. I'm trying to nap."]);
  expect(pagesOf("Boingo, your pogo is loud. My hoops are quieter, clown.")).toEqual(["Boingo, your pogo is loud.", "My hoops are quieter, clown."]);
});

it("a power's line replaces the small talk at once when a power takes it off (Voice.takeOff), and nothing else is taken off", () => {
  const v = new Voice();
  const small = (k: string) => k.includes(":banter:");
  v.say("Boingo, honk less. I'm trying to nap.", "tiger:banter:1", CHATTER, T);
  v.takeOff(small);
  expect(v.line(T + 100)).toBeNull();
  v.say("Pie time!", "clown:3:pie", CRITICAL, T + 100);
  v.takeOff(small);
  expect(v.line(T + 100)?.text).toBe("Pie time!");
});
