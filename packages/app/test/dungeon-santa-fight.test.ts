import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SANTA_MATCH, santaMatchSettings } from "@chessroyale/core";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { bossIn, placeOf } from "../src/dungeon-tokens/rules.ts";
import { bossOf, callOff, endWalk, newRun, settle, startMove, type Run } from "../src/dungeon-tokens/state.ts";
import { SANTA_PRIZE_LINES, askSantaMatch, santaPrizeLine } from "../src/dungeon/holiday/santa-match-net.ts";

/**
 * Santa's refereed match started from the token maze (Eric, Dec 18: "Claus Crate as the prize, server-refereed match"; step 4 of his
 * arrival; docs/areas/dungeon-tokens.md, "Santa's arrival"; the server's half: docs/areas/santa-match.md). As his fight starts the
 * maze's host asks the server for his match and joins it; with no match to be had, he's fought on the device for no crate. A match
 * the server ends with no result costs nothing in the maze, and the end card says where the Claus Crate is.
 */
const WHOLE = placeOf(HOLIDAY_MAZE);
const SANTA = bossIn(WHOLE)!;
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src");
const read = (f: string) => readFileSync(join(SRC, f), "utf8");
const answer = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
afterEach(() => vi.unstubAllGlobals());

describe("asking the server for his match", () => {
  it("posts to his route and answers the seat: the lobby, your pass and your seat", async () => {
    const calls: [string, string | undefined][] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => (calls.push([path, init?.method]), answer(200, { lobby: "SANTA1", pass: "p-1", seat: 0 })));
    expect(await askSantaMatch()).toEqual({ lobby: "SANTA1", pass: "p-1", seat: 0 });
    expect(calls).toEqual([["/api/dungeon/santa", "POST"]]);
  });
  it("is null when there's no match to be had: no account, a refusal, Santa resting, an answer that isn't a seat, or no answer", async () => {
    for (const res of [answer(401, { message: "Sign in to face Santa." }), answer(403, { message: "Sign up to play.", signUp: true }), answer(503, { message: "Resting." }), answer(500, {}), answer(200, { lobby: "", pass: "p", seat: 0 }), answer(200, { lobby: "X", seat: 0 }), answer(200, { lobby: "X", pass: "p" })]) {
      vi.stubGlobal("fetch", async () => res);
      expect(await askSantaMatch()).toBeNull();
    }
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await askSantaMatch()).toBeNull();
  });
  it("his boss in the maze is the one the server's match is against, at the same strength", () => {
    expect(bossOf(SANTA)).toBe(SANTA_MATCH.boss);
    expect(SANTA.maia).toBe(SANTA_MATCH.maia);
    expect(santaMatchSettings()).toMatchObject({ bossId: SANTA_MATCH.boss, bossAloneMaia: SANTA_MATCH.maia, lobbySize: 1 });
  });
});

describe("the end card's line about the Claus Crate", () => {
  it("says where the server has it: won, held for a look, or not won by this match", async () => {
    for (const prize of ["granted", "held", "open"] as const) {
      const calls: [string, string | undefined][] = [];
      vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => (calls.push([path, init?.method]), answer(200, { prize })));
      expect(await santaPrizeLine()).toBe(SANTA_PRIZE_LINES[prize]);
      expect(calls).toEqual([["/api/dungeon/santa", undefined]]);
    }
  });
  it("says nothing when the server can't be asked or answers something else", async () => {
    vi.stubGlobal("fetch", async () => answer(200, { prize: "soon" }));
    expect(await santaPrizeLine()).toBeNull();
    vi.stubGlobal("fetch", async () => answer(500, {}));
    expect(await santaPrizeLine()).toBeNull();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await santaPrizeLine()).toBeNull();
  });
  it("each line is a whole sentence or two in plain words (docs/rules/writing.md)", () => {
    for (const line of Object.values(SANTA_PRIZE_LINES)) {
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line).toMatch(/Claus Crate/);
      expect(line).not.toMatch(/[—–;:!]|fair play|cheat/i);
      expect(line.length).toBeLessThanOrEqual(110);
    }
  });
});

describe("a match that ends with no result", () => {
  const met = (): Run => {
    const run: Run = { ...newRun(WHOLE, 1), at: { c: SANTA.c, r: SANTA.r - 4 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: 9, knight: 1, bishop: 1, rook: 3, queen: 1 } };
    const m = startMove(run, WHOLE, "rook", { c: SANTA.c, r: SANTA.r - 2 })!;
    return endWalk(m.run, WHOLE, m.walk).run;
  };
  it("is called off: you're back where the move started with its token, no life spent and nobody beaten", () => {
    const run = met();
    expect(run.tokens.rook).toBe(2);
    const off = callOff(run);
    expect(off).toMatchObject({ at: { c: SANTA.c, r: SANTA.r - 4 }, fight: null, lives: run.lives, beaten: run.beaten });
    expect(off.tokens.rook).toBe(3);
    // (A loss, for comparison, spends the extra life.)
    expect(settle(run, WHOLE, false).run.lives).toBe(run.lives - 1);
    // (With no fight waiting it changes nothing.)
    expect(callOff(off)).toBe(off);
  });
});

describe("the wiring", () => {
  const app = read("App.tsx");
  const screen = read("dungeon-tokens/DungeonTokens.tsx");
  it("the host asks the server only for the maze's boss, and falls back to a fight on the device", () => {
    expect(app).toMatch(/const seat = ask\.minion\.boss && ask\.bossId === SANTA_MATCH\.boss \? await askSantaMatch\(\) : null;/);
    expect(app).toMatch(/if \(seat\) await santaFight\(seat\);\n\s+else await startSolo\("raid", \{ dungeon: ask \}\);/);
    expect(app.match(/askSantaMatch\(/g)).toHaveLength(1);
  });
  it("his match is joined as a party battle with the server's own settings, and the wipe waits for the battle", () => {
    expect(app).toMatch(/joinLobby\(seat\.lobby, \{ party: \{ pass: seat\.pass, seat: seat\.seat, boss: SANTA_MATCH\.boss, difficulty: "normal", santa: true \} \}\)/);
    expect(app).toMatch(/: opts\.party\?\.santa\n\s+\? \{ \.\.\.DEFAULT_SETTINGS, \.\.\.santaMatchSettings\(\) \}/);
    expect(app).toMatch(/while \(m\.phase\.kind !== "boss" && m\.phase\.kind !== "results" && Date\.now\(\) - t0 < SANTA_JOIN_WAIT_MS\)/);
  });
  it("a match with no result goes back to the maze as one, never as a loss", () => {
    expect(app).toMatch(/const none = match\?\.phase\.kind === "results" && !!match\.phase\.noResult;/);
    expect(app).toMatch(/setDungeonResult\(\(old\) => \(\{ won: won && !none, n: \(old\?\.n \?\? 0\) \+ 1, \.\.\.\(none \? \{ none: true \} : \{\}\) \}\)\);/);
    expect(screen).toMatch(/if \(result\.none\) \{[^}]*const back = callOff\(runRef\.current\);/);
  });
  it("the end card asks for the crate's line once, when the run ends on his defeat", () => {
    expect(app).toMatch(/prize=\{santaPrizeLine\}/);
    expect(screen).toMatch(/if \(stage !== "done" \|\| !boss \|\| !run\.beaten\.includes\(boss\.id\) \|\| !prize \|\| asked\.current\) return;/);
    expect(screen).toMatch(/\{won && <p data-testid="dt-prize">\{won\}<\/p>\}/);
  });
});
