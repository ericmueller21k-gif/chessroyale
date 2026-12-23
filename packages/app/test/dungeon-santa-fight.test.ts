import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, DUNGEON_TOKENS, SANTA_MATCH, santaMatchSettings } from "@chessroyale/core";
import { loadAllWords } from "../src/i18n/index.ts";
import { exitNote } from "../src/match-exit.ts";
import { NetMatch } from "../src/net.ts";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { bossIn, placeOf } from "../src/dungeon-tokens/rules.ts";
import { bossOf, callOff, endWalk, newRun, settle, startMove, type Run } from "../src/dungeon-tokens/state.ts";
import { SANTA_ARRIVAL, SANTA_ARRIVAL_NOTES } from "../src/dungeon/holiday/santa-lines.ts";
import { SANTA_ASK_KEEP_MS, SANTA_LINE_MAX, SANTA_PRIZE_LINES, SANTA_REFUSED_LINES, askSantaMatch, prizeLineFor, santaJustUnlocked, santaPrizeLine, santaPrizeNow } from "../src/dungeon/holiday/santa-match-net.ts";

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
beforeAll(() => loadAllWords());
afterEach(() => vi.unstubAllGlobals());

/** The maze's run his match is asked for from. */
const RUN = { id: 7, lives: 1 };
describe("asking the server for his match", () => {
  it("posts to his route and answers the seat: the lobby, your pass and your seat", async () => {
    const calls: [string, string | undefined, unknown][] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => (calls.push([path, init?.method, JSON.parse(String(init?.body))]), answer(200, { lobby: "SANTA1", pass: "p-1", seat: 0 })));
    expect(await askSantaMatch(RUN)).toEqual({ lobby: "SANTA1", pass: "p-1", seat: 0 });
    expect(calls).toEqual([["/api/dungeon/santa", "POST", { run: RUN }]]);
  });
  it("answers a loss the device missed as the lives left, only when they're fewer than the run's own", async () => {
    for (const left of [0, -1]) {
      vi.stubGlobal("fetch", async () => answer(200, { left }));
      expect(await askSantaMatch(RUN)).toEqual({ left });
    }
    for (const left of [1, 2, 0.5, "0", null]) {
      vi.stubGlobal("fetch", async () => answer(200, { left }));
      expect(await askSantaMatch(RUN), String(left)).toBeNull();
    }
  });
  it("is null when there's no match to be had: no account, a refusal, Santa resting, an answer that isn't a seat, or no answer", async () => {
    for (const res of [answer(401, { message: "Sign in to face Santa." }), answer(403, { message: "Sign up to play.", signUp: true }), answer(503, { message: "Resting." }), answer(500, {}), answer(200, { lobby: "", pass: "p", seat: 0 }), answer(200, { lobby: "X", seat: 0 }), answer(200, { lobby: "X", pass: "p" })]) {
      vi.stubGlobal("fetch", async () => res);
      expect(await askSantaMatch(RUN)).toBeNull();
    }
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await askSantaMatch(RUN)).toBeNull();
  });
  it("says which of the account's two limits refused it: a match still on, or the day's matches used up", async () => {
    // (Before: any refusal was a fight on the device. The server's two limits came with the review of #1542, S1.)
    vi.stubGlobal("fetch", async () => answer(409, { message: "Your match against Santa is still going.", limit: "on" }));
    expect(await askSantaMatch(RUN)).toEqual({ limit: "on" });
    vi.stubGlobal("fetch", async () => answer(429, { message: "You can face Santa 20 times a day. Come back tomorrow.", limit: "day" }));
    expect(await askSantaMatch(RUN)).toEqual({ limit: "day" });
    // (By the answer's own `limit`, never the status alone: the play rate limit's 429 and any other 409 are no limit of his match, so
    // he's played on the device as for any other refusal. The delta review of #1560, Dec 19: "Come back tomorrow." showed for it.)
    vi.stubGlobal("fetch", async () => answer(429, { message: "Slow down a little." }));
    expect(await askSantaMatch(RUN)).toBeNull();
    vi.stubGlobal("fetch", async () => answer(409, { message: "Something else." }));
    expect(await askSantaMatch(RUN)).toBeNull();
    for (const line of Object.values(SANTA_REFUSED_LINES)) {
      expect(line).toMatch(/^[A-Z].*\.$/);
      expect(line).not.toMatch(/[—–;:!]/);
    }
  });
  it("every line the maze says about his match is short enough for two rows of its line on a phone", () => {
    // (The director's second browser check, Dec 19: the refusal lines, 96 and 97 characters, took three rows at 390 px and under, and
    // the line's box grew from 48 px to 67, over the minimap's corner. Two rows at 320 px is measured in a browser on the PR
    // (e2e/dungeon-santa-arrival.spec.ts); this holds the lengths, with the maze's own two for a fight that had no result.)
    const screen = read("dungeon-tokens/DungeonTokens.tsx");
    expect(screen).toMatch(/`Your match with \$\{name\} \$\{result\.unmet \? "couldn't start" : "had no result"\}\. Nothing was lost\.`/);
    const own = ["couldn't start", "had no result"].map((how) => `Your match with ${SANTA.name} ${how}. Nothing was lost.`);
    for (const line of [...Object.values(SANTA_REFUSED_LINES), ...own, ...Object.values(SANTA_ARRIVAL_NOTES)]) expect(line.length, line).toBeLessThanOrEqual(SANTA_LINE_MAX);
    expect(SANTA_LINE_MAX).toBeLessThanOrEqual(62);
    expect(SANTA_REFUSED_LINES).toEqual({ on: "Your last match with Santa is still closing. Try again soon.", day: "Santa has no more matches today. Come back tomorrow." });
  });
  it("his boss in the maze is the one the server's match is against, at the same strength", () => {
    expect(bossOf(SANTA)).toBe(SANTA_MATCH.boss);
    expect(SANTA.maia).toBe(SANTA_MATCH.maia);
    expect(santaMatchSettings()).toMatchObject({ bossId: SANTA_MATCH.boss, bossAloneMaia: SANTA_MATCH.maia, lobbySize: 1 });
  });
});

describe("the server's word for a run that got to him (server santa-run.ts)", () => {
  it("is every minion on the maze's way to him, by the maze's own ids, in the maze whose runs are saved", () => {
    // (That nothing walks around them is dungeon-tokens.test.ts's.)
    expect([...SANTA_MATCH.way].sort()).toEqual(WHOLE.minions.filter((m) => !m.boss && !m.side).map((m) => m.id).sort());
    expect(SANTA_MATCH.dungeon).toBe(HOLIDAY_MAZE.id);
    expect(DUNGEON_TOKENS.saved).toContain(SANTA_MATCH.dungeon);
  });
});

describe("the end card's line about the Claus Crate", () => {
  const refereed = { refereed: true, had: false };
  it("asks the server where it is, and says nothing when the server can't be asked or answers something else", async () => {
    const calls: [string, string | undefined][] = [];
    vi.stubGlobal("fetch", async (path: string, init?: RequestInit) => (calls.push([path, init?.method]), answer(200, { prize: "held" })));
    expect(await santaPrizeNow()).toBe("held");
    expect(await santaPrizeLine(refereed)).toBe(SANTA_PRIZE_LINES.held);
    expect(calls).toEqual([["/api/dungeon/santa", undefined], ["/api/dungeon/santa", undefined]]);
    vi.stubGlobal("fetch", async () => answer(200, { prize: "soon" }));
    expect(await santaPrizeLine(refereed)).toBeNull();
    vi.stubGlobal("fetch", async () => answer(500, {}));
    expect(await santaPrizeLine(refereed)).toBeNull();
    vi.stubGlobal("fetch", async () => {
      throw new TypeError("offline");
    });
    expect(await santaPrizeLine(refereed)).toBeNull();
  });
  it("says You won only on the run that won it, and that the server couldn't referee only after a fight on the device", () => {
    // (Before: "granted" read "You won the Claus Crate" after every later win, and "open" blamed the server while a refereed win's
    // save was still on its way. The review of #1560, N1.)
    expect(prizeLineFor("granted", { refereed: true, had: false })).toBe(SANTA_PRIZE_LINES.won);
    expect(prizeLineFor("granted", { refereed: true, had: true })).toBe(SANTA_PRIZE_LINES.had);
    expect(prizeLineFor("granted", { refereed: false, had: true })).toBe(SANTA_PRIZE_LINES.had);
    // (Not known whether the account had it, or a device win with the crate given meanwhile: no claim that this run won it.)
    expect(prizeLineFor("granted", { refereed: true, had: null })).toBe(SANTA_PRIZE_LINES.have);
    expect(prizeLineFor("granted", { refereed: false, had: false })).toBe(SANTA_PRIZE_LINES.have);
    expect(prizeLineFor("open", { refereed: true, had: false })).toBe(SANTA_PRIZE_LINES.saving);
    expect(prizeLineFor("open", { refereed: false, had: false })).toBe(SANTA_PRIZE_LINES.device);
    for (const f of [refereed, { refereed: false, had: null }]) expect(prizeLineFor("held", f)).toBe(SANTA_PRIZE_LINES.held);
    // (A win whose run through the maze isn't saved yet: Dec 21, server santa-run.ts.)
    for (const f of [refereed, { refereed: false, had: null }]) expect(prizeLineFor("waiting", f)).toBe(SANTA_PRIZE_LINES.waiting);
  });
  it("his unlock is told once, on the win that gave the crate, never for any other line", () => {
    const f = { refereed: true, had: false };
    for (const line of [null, ...Object.values(SANTA_PRIZE_LINES).filter((l) => l !== SANTA_PRIZE_LINES.won)]) expect(santaJustUnlocked(line, f), `${line}`).toBe(false);
    expect(santaJustUnlocked(SANTA_PRIZE_LINES.won, f)).toBe(true);
    // (The end card opened again, in and out of the maze: said already.)
    expect(santaJustUnlocked(SANTA_PRIZE_LINES.won, f)).toBe(false);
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
    // (A loss, for comparison, spends an extra life.)
    expect(settle(run, WHOLE, false).run.lives).toBe(run.lives - 1);
    // (One the server counted and the device missed: down to its count, and below zero the run starts over with a number of its own.)
    expect(settle({ ...run, lives: 2 }, WHOLE, false, 0)).toMatchObject({ over: false, run: { lives: 0, id: run.id, at: { c: SANTA.c, r: SANTA.r - 4 }, fight: null } });
    expect(settle({ ...run, lives: 2 }, WHOLE, false, 5).run.lives).toBe(1);
    const over = settle({ ...run, lives: 2 }, WHOLE, false, -1);
    expect(over).toMatchObject({ over: true, run: { at: WHOLE.start, beaten: [], fight: null, lives: DUNGEON_TOKENS.lives } });
    expect(over.run.id).not.toBe(run.id);
    // (With no fight waiting it changes nothing.)
    expect(callOff(off)).toBe(off);
  });
});

describe("the wiring", () => {
  const app = read("App.tsx");
  const screen = read("dungeon-tokens/DungeonTokens.tsx");
  const css = read("dungeon-tokens/dungeon-tokens.css");
  it("the host asks the server only for the maze's boss, and falls back to a fight on the device", () => {
    expect(app).toMatch(/const santa = !!ask\.minion\.boss && ask\.bossId === SANTA_MATCH\.boss;/);
    expect(app).toMatch(/const askSanta = \(run: FightAsk\["run"\]\) => Promise\.all\(\[askSantaMatch\(run\), santaPrizeNow\(\)\]\);/);
    expect(app).toMatch(/const \[seat, prize\] = !santa \? \[null, null\] : await \(held && Date\.now\(\) - held\.at < SANTA_ASK_KEEP_MS \? held\.answer : askSanta\(ask\.run\)\);/);
    expect(app).toMatch(/\} else got = await startSolo\("raid", \{ dungeon: ask \}\)/);
    // (Dec 23: a start that didn't get in, whatever failed, is back in the maze with nothing lost.)
    expect(app).toMatch(/if \(got !== "on"\) \{[\s\S]{0,200}return backToDungeon\(\{ won: false, none: true, /);
    expect(app.match(/askSantaMatch\(/g)).toHaveLength(1);
  });
  it("the server is asked as he sees you, at his \"!\", and a refusal calls the meeting off before his lines", () => {
    // (The director's second browser check, Dec 19: asked for as his fight started, a refusal came only after his whole arrival,
    // about 17 s. The host asks at the maze's `onMeet` and keeps the answer for his fight; a line back calls the meeting off.)
    expect(app).toMatch(/onMeet=\{async \(ask\) => \{[\s\S]{0,520}if \(!ask\.minion\.boss \|\| ask\.bossId !== SANTA_MATCH\.boss\) return null;\n\s+const asked = \{ at: Date\.now\(\), answer: askSanta\(ask\.run\) \};\n\s+santaAsked\.current = asked;\n\s+const \[seat\] = await asked\.answer;\n\s+return !seat \? null : "limit" in seat \? SANTA_REFUSED_LINES\[seat\.limit\] : "left" in seat \? \{ left: seat\.left \} : null;/);
    // His fight takes the kept answer once, and only while the server's lobby is still waiting for you.
    expect(app).toMatch(/const held = santaAsked\.current;\n\s+santaAsked\.current = null;/);
    expect(SANTA_ASK_KEEP_MS).toBe((SANTA_MATCH.joinWaitSec - 15) * 1000);
    expect(SANTA_ASK_KEEP_MS).toBeGreaterThan(DUNGEON_TOKENS.arrival.bangMs + DUNGEON_TOKENS.arrival.drawMs + DUNGEON_TOKENS.arrival.holdMs + SANTA_ARRIVAL.length * DUNGEON_TOKENS.arrival.lineMs + 10_000);
    // The maze tells the host once a meeting, as the boss's arrival starts, and drops an answer to a meeting that's over: one that
    // was restarted or left, one whose fight has begun (the host calls that off itself, under the wipe), or another minion's.
    expect(screen).toMatch(/setStage\("spotted"\);\n\s+if \(a\.minion\.boss\) meet\(a\.minion\);/);
    expect(screen).toMatch(/const n = \+\+meeting\.current;\n\s+void told\(askOf\(m\)\)\.then\(/);
    expect(screen).toMatch(/if \(n !== meeting\.current \|\| !on \|\| fighting\.current \|\| runRef\.current\.fight\?\.minion !== m\.id\) return;\n\s+anim\.current = null;\n\s+setSaid\(0\);\n\s+if \(typeof say === "string"\) calledOff\(say\);\n\s+else \{\n\s+const \{ run: next, over \} = settle\(runRef\.current, P, false, say\.left\);/);
    // (Not before his "!" has had its beat: an answer that comes at once waits out the rest of it.)
    expect(screen).toMatch(/const wait = a\?\.kind === "boss" \? a\.t0 \+ DUNGEON_TOKENS\.arrival\.bangMs - performance\.now\(\) : 0;\n\s+if \(wait > 0\) setTimeout\(off, wait\);\n\s+else off\(\);/);
    expect(screen).toMatch(/const restart = \(\) => \{\n\s+meeting\.current\+\+;/);
    expect(screen).toMatch(/useEffect\(\(\) => \(\) => void meeting\.current\+\+, \[\]\);/);
  });
  it("a limit's refusal makes no fight: back in the maze with the reason and nothing lost", () => {
    expect(app).toMatch(/if \(seat && "limit" in seat\) return backToDungeon\(\{ won: false, none: true, say: SANTA_REFUSED_LINES\[seat\.limit\] \}\);/);
    expect(screen).toMatch(/if \(result\.none\) return calledOff\(result\.say \?\? `Your match with /);
  });
  it("his match is joined as a party battle with the server's own settings, and the wipe waits for the battle or the refusal", () => {
    // (The Abominable Snowman's refereed match joins the same way, with his settings: Dec 21.)
    expect(app).toMatch(/joinLobby\(seat\.lobby, \{ party: \{ pass: seat\.pass, seat: seat\.seat, boss: snowman \? SNOWMAN_MATCH\.boss : SANTA_MATCH\.boss, difficulty: "normal", \.\.\.\(snowman \? \{ snowman: true \} : \{ santa: true \}\) \} \}\)/);
    expect(app).toMatch(/: opts\.party\?\.santa\n\s+\? \{ \.\.\.DEFAULT_SETTINGS, \.\.\.santaMatchSettings\(\) \}/);
    // (Before: the wait ran its whole 12 s on a refused join. The review of #1560, N4.)
    expect(app).toMatch(/const off = \(\) => !!m\.error \|\| !!m\.gone;/);
    expect(app).toMatch(/while \(m\.phase\.kind !== "boss" && m\.phase\.kind !== "results" && !off\(\) && Date\.now\(\) - t0 < SANTA_JOIN_WAIT_MS\)/);
    expect(app).toMatch(/if \(!off\(\)\) return true;[\s\S]{0,160}backToDungeon\(\{ won: false, none: true, unmet: true \}\);\n\s+return false;/);
  });
  it("a match with no result goes back to the maze as one, never as a loss", () => {
    expect(app).toMatch(/const none = match\?\.phase\.kind === "results" && !!match\.phase\.noResult;/);
    // (A new number for each, kept for the tab until the maze settles it: #1522's final delta review, nit 1. It names who the fight was
    // against, and settles only that fight: #1599's review, nit 2.)
    expect(app).toMatch(/dungeonReturn\.current = true;\n\s+dungeonFoe\.current = ask\.minion\.id;/);
    expect(screen).toMatch(/if \(!f \|\| !isWaiting\(runRef\.current, whole, result\.minion\)\) return;/);
    expect(app).toMatch(/const next: FightResult = \{ won: r\.won && !r\.none, n: \+\+dungeonN\.current, minion: dungeonFoe\.current, \.\.\.\(r\.none \? \{ none: true \} : \{\}\)[\s\S]{0,160}\n\s+keepFightResult\(\{ result: next, fought: santaFought\.current \}\);\n\s+setDungeonResult\(next\);/);
    expect(screen).toMatch(/const calledOff = \(say: string\) => \{\n\s+const back = callOff\(runRef\.current\);[\s\S]{0,420}setNote\(say\);\n\s+\};/);
  });
  it("a fight that never reached its battle costs nothing: left from its lobby or loading screen, refused, or gone", () => {
    // (Before: all of these went back as a loss and cost a life. The review of #1560, S4. A resign once the battle is up is a loss.)
    expect(app).toMatch(/const unmet = \(m: AnyMatch \| null\): boolean => m instanceof NetMatch && \(m\.phase\.kind === "lobby" \|\| m\.phase\.kind === "loading"\);/);
    expect(app).toMatch(/const never = unmet\(match\);[\s\S]{0,400}backToDungeon\(\{ won, none: none \|\| never, unmet: never \}\);/);
    expect(app).toMatch(/if \(dungeonReturn\.current\) \{\n\s+setCurrentMatch\(null\);\n\s+return backToDungeon\(unmet\(m\) \? \{ won: false, none: true, unmet: true \} : \{ won: false \}\);/);
    expect(screen).toMatch(/result\.unmet \? "couldn't start" : "had no result"/);
  });
  it("the end card asks for the crate's line once, when the run ends on his defeat, and keeps room for it from its first frame", () => {
    expect(app).toMatch(/prize=\{\(\) => santaPrizeLine\(santaFought\.current\)\}\n\s+prizeLines=\{PRIZE_LINES\}/);
    expect(app).toMatch(/const PRIZE_LINES: readonly string\[\] = Object\.values\(SANTA_PRIZE_LINES\);/);
    expect(screen).toMatch(/if \(stage !== "done" \|\| !boss \|\| !run\.beaten\.includes\(boss\.id\) \|\| !prize \|\| asked\.current\) return;/);
    // (Before: the line's paragraph was added when the answer came, and the card grew. The review of #1560, S5. Every line the card
    // can say lies in one grid cell, unseen, under the answer, so the card is as tall before the answer as after.)
    expect(screen).not.toMatch(/\{won && <p/);
    expect(screen).toMatch(/\(prizeLines \?\? \[\]\)\.map\(\(l\) => \(\n\s+<span class="dt-prize-room" aria-hidden="true">/);
    expect(screen).toMatch(/<span data-testid="dt-prize">\{won\}<\/span>/);
    expect(css).toMatch(/\.dt-card \.dt-prize \{\n\s+display: grid;\n\}\n\.dt-prize > \* \{\n\s+grid-area: 1 \/ 1;\n\}\n\.dt-prize-room \{\n\s+visibility: hidden;\n\}/);
  });
});

describe("the words when you leave his match, with nobody else in it (Dec 22)", () => {
  /** The match on his board, its seat held by the maze's pass (null: not the maze's). */
  function fight(name: string, partyPass: string | null) {
    const m = new NetMatch("TEST", "Ann", async () => []);
    const tell = (msg: object) => (m as unknown as { onMessage(x: object): void }).onMessage({ now: Date.now(), ...msg });
    m.partyPass = partyPass;
    tell({ t: "welcome", playerId: "me", token: "t", code: "TEST" });
    m.settings = { ...DEFAULT_SETTINGS, ...santaMatchSettings() };
    const fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    tell({ t: "boss", boss: { id: "santa", name, result: null, lastMove: null, board: { id: 0, fen, lastMove: null, ply: 0 } }, standings: [{ id: "me", name: "Ann", out: false }], until: Date.now() + 1800 });
    return { m, tell };
  }
  it("before your first move: where you go, who wins, and that it's a loss; not from the maze, home", () => {
    expect(exitNote(fight("Santa", "p-1").m, "leave")).toBe("You'll go back to the maze, and Santa wins this fight. It counts as a loss.");
    expect(exitNote(fight("Abominable Snowman", "p-1").m, "leave")).toBe("You'll go back to the maze, and the Abominable Snowman wins this fight. It counts as a loss.");
    expect(exitNote(fight("Santa", null).m, "leave")).toBe("You'll go home. Nothing goes on your record.");
  });
  it("a minion's fight on the device says the same before move 1, and that it's a loss after it", () => {
    const m = { serverPaced: false, fromMaze: true, boss: { name: "Gingerbread Man" }, totalPlayers: 1, standings: () => [{ id: "me", isYou: true, out: false }], settings: DEFAULT_SETTINGS } as unknown as Parameters<typeof exitNote>[0];
    expect(exitNote(m, "leave")).toBe("You'll go back to the maze, and the Gingerbread Man wins this fight. It counts as a loss.");
    expect(exitNote(m, "resign")).toBe("The game ends here and counts as a loss.");
    expect(exitNote({ ...m, fromMaze: false }, "leave")).toBe("You'll go home. Nothing goes on your record.");
  });
  it("resigned: a loss, and nothing goes on without you; the end page is a boss battle lost, with no place", () => {
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {} });
    const { m, tell } = fight("Santa", "p-1");
    expect(exitNote(m, "resign")).toBe("You'll leave this match and it counts as a loss.");
    tell({ t: "resigned", how: "resigned", result: { placement: 1, players: 1, ranked: false } });
    expect(m.phase).toMatchObject({ kind: "results", youWon: false, bossResult: "boss" });
  });
});
