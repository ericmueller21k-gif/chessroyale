import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { loadAllWords } from "../src/i18n/index.ts";
import { readFileSync } from "node:fs";
import { DEFAULT_SETTINGS, RAID_SETTINGS, RECLUSE_PHASE2, finishBoss } from "@chessroyale/core";
import { PHASE2_WIN_FEN, applyMove, chess960Fen, fenAtPly, legalMoves, phase2Numbers, slowJudgeMs, type MoveScore } from "@chessroyale/chess";
import { ARC_LIFE, ARC_STRIKES, CHANGE_ART, PHASE_CHANGE, Phase2Game, arcPoints, boardSteps, phase2Follows, phase2Headline, heartDrain, phase2Mates, phaseChangeRun, slashLine, slashLook, smoothPath } from "../src/recluse-phase2.ts";
import { SLASH_CUT_S } from "../src/characters/recluse-sounds.ts";
import { RECLUSE, RECLUSE_BUST, coated } from "../src/characters/recluse.ts";
import { CHANGE_HANDS, RECLUSE_CHANGE, RECLUSE_CHANGE_BOOK } from "../src/characters/recluse-transform.ts";
import { CHATTER, CRITICAL, INTERRUPT, NORMAL, Voice, bossVoice } from "../src/speech.tsx";
import { pacedLine, pacedPage, pacedTyped } from "../src/paced-line.ts";
import { HUMAN, loadOpenings, SoloMatch } from "../src/solo.ts";
import { KING_LINES, kingLine, kingSay, resetKingSpeech } from "../src/godKing.ts";
import { KING_VS_RECLUSE, RECLUSE_LINES } from "../src/characters/recluse-lines.ts";
import { animLength } from "../src/characters/power-art.ts";
import { cueAt } from "../src/characters/sprite.ts";
import { boardEndWords } from "../src/components/Breakdown.tsx";

beforeAll(() => loadAllWords());

// (The opening library is its own chunk, loaded on first use: solo.ts.)
beforeAll(() => loadOpenings());

// The Hidden Boss's phase 2 on this device (recluse-phase2.ts): the phase change's beats, and the four boards driven
// with pretend engines and a pretend clock. Its rules: packages/chess/test/recluse-phase2.test.ts.

describe("when phase 2 follows, and who plays it beside you", () => {
  const won = { bossId: "recluse", result: "crowd" };
  it("after phase 1 won against him: alone (Boss alone) and in a solo Crowd's boss final (Oct 14); never a Solo raid, another boss, or a loss", () => {
    expect(phase2Follows({ ...won, raid: true, raidBots: false, crowdFinal: false })).toBe(true);
    expect(phase2Follows({ ...won, raid: false, raidBots: false, crowdFinal: true })).toBe(true);
    expect(phase2Follows({ ...won, raid: true, raidBots: true, crowdFinal: false })).toBe(false);
    expect(phase2Follows({ ...won, raid: false, raidBots: false, crowdFinal: false })).toBe(false);
    for (const result of ["boss", "draw", null]) expect(phase2Follows({ ...won, result, raid: false, raidBots: false, crowdFinal: true })).toBe(false);
    expect(phase2Follows({ ...won, bossId: "clown", raid: false, raidBots: false, crowdFinal: true })).toBe(false);
  });

  it("the other boards: the finalists who fought beside you, then fresh bots for any left (Boss alone: all fresh), one a board", () => {
    const fresh = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `bot${i}`, name: `Fresh ${i}` }));
    const boards = RECLUSE_PHASE2.boards;
    const finalists = [{ id: "bot7", name: "Ann" }, { id: "bot0", name: "Bo" }, { id: "bot3", name: "Cy" }];
    expect(phase2Mates(finalists, boards, fresh)).toEqual(finalists);
    expect(phase2Mates([], boards, fresh)).toEqual(fresh(boards - 1));
    expect(phase2Mates([...finalists, { id: "bot9", name: "Di" }], boards, fresh)).toEqual(finalists);
    // One short (somebody struck): a fresh bot, under an id of its own.
    const two = phase2Mates(finalists.slice(0, 2), boards, fresh);
    expect(two).toHaveLength(boards - 1);
    expect(new Set(two.map((b) => b.id)).size).toBe(boards - 1);
    expect(two.slice(0, 2)).toEqual(finalists.slice(0, 2));
  });
});

describe("the phase change", () => {
  it("times his pickup, his catch and his leap home as they're drawn (CHANGE_ART: numbers, so his drawing stays off the first load)", () => {
    const { pickup, leap2 } = RECLUSE.anims;
    expect(CHANGE_ART).toEqual({ pickup: animLength(pickup!), catch: cueAt(pickup!, "catch"), leap2: animLength(leap2!) });
  });

  it("is about 23 s from his cutscene's end to the end of \"PHASE 2\" (Eric, Nov 14: his transformation by the book's light), its beats in order: the book, the light taking him, the rise, the light growing, the white-out, the reveal, his first line, the leap, the crack, the split, the book back, the leap home", () => {
    const C = PHASE_CHANGE;
    expect(C.fallMs).toBeGreaterThanOrEqual(1500);
    expect(C.fallMs).toBeLessThanOrEqual(2000);
    expect(C.total).toBeGreaterThanOrEqual(20_000);
    expect(C.total).toBeLessThanOrEqual(26_000);
    const order = [0, C.burstAt, C.riseAt, C.riseAt + C.riseMs, C.shootAt, C.radiateAt, C.whiteAt, C.whiteFull, C.downAt, C.revealAt, C.line1At, C.crouchAt, C.upAt, C.crackAt, C.partAt, C.growAt, C.growAt + C.growMs, C.pickupAt, C.catchAt, C.backAt, C.homeAt, C.bannerAt, C.total];
    expect([...order].sort((a, b) => a - b)).toEqual(order);
    // (Every beat a setting.)
    // (Every beat a setting, from the transformation theme's start, `musicAtMs` into the phase change.)
    const S = RECLUSE_PHASE2.change.transform;
    for (const [k, v] of Object.entries(S)) expect((C as unknown as Record<string, number>)[k], k).toBe(["musicAtMs", "introMs", "riseMs", "leapMs", "line2AfterMs"].includes(k) ? v : v + S.musicAtMs);
    // (The pieces fly to their Chess960 squares as the book comes back to him, and land before "PHASE 2".)
    expect(C.shuffleAt).toBeGreaterThanOrEqual(C.pickupAt);
    expect(C.shuffleAt + C.shuffleMs).toBeLessThanOrEqual(C.bannerAt);
    expect([C.partAt - C.crackAt, C.growAt - C.partAt, C.growMs, C.shuffleMs]).toEqual([750, 400, 900, 900]);
    // (Then the countdown on phase 2's boards before the clocks: a setting.)
    expect(C.countdownMs).toBe(RECLUSE_PHASE2.change.countdownSeconds * 1000);
    // (Phase 2's frames, all drawn: his idle, his slam and laugh, the placeholder's glow.)
    for (const a of ["idle2", "slam2", "laugh2", "spellbook2", "spellLoop2", "collapseLoop"]) expect(RECLUSE.anims[a], a).toBeDefined();
  });

  it("the board cracks on the transformation theme's drop (its intro's length, themes.json), the light taking him on its slam and lifting him on its build; he leaps on its breath, a second before", () => {
    const C = PHASE_CHANGE;
    const themes = JSON.parse(readFileSync(new URL("../public/music/themes.json", import.meta.url), "utf8"));
    // (Its intro starts a moment into the phase change, so a device a little late to it still plays the whole intro.)
    expect(C.musicAtMs).toBeGreaterThanOrEqual(200);
    expect(C.crackAt - C.musicAtMs).toBe(Math.round(themes.themes["recluse-phase3"].introSeconds * 1000));
    expect(C.crackAt - C.upAt).toBe(1000);
    // (The music's marks: the slam 2.64 s in, the build 3.04 s, the breath a second before the drop.)
    expect([C.burstAt - C.musicAtMs, C.riseAt - C.musicAtMs]).toEqual([2640, 3040]);
  });

  it("his two lines (Eric, Nov 13 and 14), typed at the cutscene's pace: the first (a little faster) as he stands revealed, readable whole 2.8 s, gone as he leaps; the second after the landing, typed out by \"PHASE 2\" and gone before the clocks", () => {
    const C = PHASE_CHANGE;
    const L = RECLUSE_PHASE2.change.chantLines;
    // (The cutscene mockup's numbers: 45 ms a character, a second between sentences, readable 1.7 s plus 40 ms a character.)
    expect([L.typeMs, L.sentencePauseMs, L.readMs, L.perCharMs]).toEqual([45, 1000, 1700, 40]);
    // (The first line, 30 ms a character: its window is the music's, from the reveal to the leap.)
    expect(L.firstTypeMs).toBe(30);
    expect(RECLUSE_LINES.chantSay).toEqual([
      ["Computation without creativity is nothing.", "Now I have both."],
      ["Prepare yourself.", "This is the ultimate test of your skill."],
    ]);
    expect(C.chantLines.map((l) => l.line.text)).toEqual(["Computation without creativity is nothing. Now I have both.", "Prepare yourself. This is the ultimate test of your skill."]);
    const [a, b] = C.chantLines;
    // The first: once he's revealed, typed at 30 ms a character, typed out well before he crouches, then held (through the crouch)
    // till he leaps: readable whole 2.8 s, not the 1.2 s it had (Nov 14 review, M2), and gone as he leaps.
    expect(a!.at).toBeGreaterThan(C.revealAt);
    expect(a!.line.typeMs).toBe(30);
    expect(a!.at + a!.line.typedMs).toBeLessThan(C.crouchAt);
    expect(a!.at + a!.line.holdMs).toBe(C.upAt);
    const readable = a!.line.holdMs - a!.line.typedMs - L.fadeMs;
    expect(readable).toBeGreaterThanOrEqual(2800);
    // The second: after he lands, typed out by "PHASE 2", gone before the clocks run.
    expect(b!.at).toBeGreaterThan(C.crackAt);
    expect(b!.at + b!.line.typedMs).toBeLessThanOrEqual(C.bannerAt + C.bannerMs);
    expect(b!.at + b!.line.holdMs).toBeLessThanOrEqual(C.total + C.countdownMs);
    // Each sentence typed at 45 ms a character, a second's pause between; each box readable at least 1.7 s once typed.
    const l = pacedLine(["Prepare yourself.", "This is the ultimate test of your skill."], L);
    expect(l.starts).toEqual([0, 17 * 45 + 1000]);
    expect(l.typedMs).toBe(17 * 45 + 1000 + 40 * 45);
    expect(l.holdMs - l.typedMs - L.fadeMs).toBe(1700 + 40 * l.text.length);
    expect(pacedTyped(l, 0)).toBe(1);
    expect(pacedTyped(l, 17 * 45 + 500)).toBe(17);
    expect(l.text.slice(0, pacedTyped(l, l.starts[1]!))).toBe("Prepare yourself. T");
    expect(pacedTyped(l, l.typedMs)).toBe(l.text.length);
    // (A phone's bar, two rows: a sentence at a time, each its own page; the first held through the pause.)
    expect(pacedPage(l, 17 * 45 + 900)).toEqual({ i: 0, text: "Prepare yourself.", at: 0, typed: 17 });
    expect(pacedPage(l, l.starts[1]!)).toEqual({ i: 1, text: "This is the ultimate test of your skill.", at: l.starts[1], typed: 1 });
    expect(pacedPage(l, l.holdMs).typed).toBe(40);
    // In his voice: each line up from its time, typed at its pace, whole until it's gone.
    const v = new Voice();
    v.sayPaced(a!.line, "c1", CRITICAL, a!.at);
    expect(v.line(a!.at)?.text).toBe(a!.line.text);
    expect(v.line(a!.at)?.paced).toBe(a!.line);
    expect(v.line(a!.at + a!.line.holdMs - 1)?.text).toBe(a!.line.text);
    v.sayPaced(b!.line, "c2", CRITICAL, b!.at);
    expect(v.line(b!.at)?.text).toBe(b!.line.text);
    expect(v.line(b!.at + b!.line.holdMs - 1)?.text).toBe(b!.line.text);
  });

  it("where he stands: his place empty while the board draws him, then phase 2's idle once he's home", () => {
    expect(phaseChangeRun(1000)).toEqual({ since: 1000, anims: [], loop: "idle2" });
  });

  it("arcs strike the board from his hands at his sides once he's landed: onto the cracks, smooth, two big ones as it cracks and as it parts", () => {
    const C = PHASE_CHANGE;
    expect(ARC_STRIKES.length).toBeGreaterThanOrEqual(12);
    for (const s of ARC_STRIKES) {
      expect(s.at).toBeGreaterThanOrEqual(C.crackAt);
      expect(s.at + ARC_LIFE).toBeLessThanOrEqual(C.arcEnd + ARC_LIFE);
      // (On a crack: down the middle or across it.)
      expect(s.to[0] === 50 || s.to[1] === 50, JSON.stringify(s)).toBe(true);
      for (const v of s.to) expect(v).toBeGreaterThanOrEqual(0), expect(v).toBeLessThanOrEqual(100);
    }
    expect(ARC_STRIKES.filter((s) => s.big).map((s) => s.at)).toEqual([C.crackAt, C.crackAt, C.partAt, C.partAt]);
    // (Never two seconds of nothing: one strikes at least every quarter second.)
    const at = ARC_STRIKES.map((s) => s.at);
    for (let i = 1; i < at.length; i++) expect(at[i]! - at[i - 1]!).toBeLessThanOrEqual(250);
    // (Their crackle's two snaps fall on the big ones: recluse-sounds.ts, `arc`.)
    expect([C.crackAt - C.arcAt, C.partAt - C.arcAt]).toEqual([200, 950]);
    // (From his hands: below his waist, either side of him, on the board.)
    for (const [x, y] of CHANGE_HANDS) expect(x).toBeGreaterThan(20), expect(x).toBeLessThan(80), expect(y).toBeGreaterThan(40), expect(y).toBeLessThan(70);
    // An arc runs from its hand to its point, the same for the same seed, another for another, and its path has no corners.
    const pts = arcPoints([40, 18], [50, 90], 7);
    expect(pts[0]).toEqual([40, 18]);
    expect(pts.at(-1)).toEqual([50, 90]);
    expect(pts).toHaveLength(17);
    expect(arcPoints([40, 18], [50, 90], 7)).toEqual(pts);
    expect(arcPoints([40, 18], [50, 90], 8)).not.toEqual(pts);
    for (const p of pts) expect(Math.abs(p[0] - (40 + ((p[1] - 18) / 72) * 10))).toBeLessThan(16);
    expect(smoothPath(pts)).toMatch(/^M40 18( Q[\d. -]+){15} L50 90$/);
  });

  it("his figure (Eric, Nov 14): his arms at his sides the whole time; his eyes white as the light takes him; in his final form from the reveal (Nov 15: no helmet, his face showing, his eyes glowing blue, his hair risen); one book on screen", () => {
    const ch = RECLUSE_CHANGE;
    const heads = (a: string) => ch.anims[a]!.frames.map((f) => f.layers.find((l) => l.part.startsWith("head:") || l.part.startsWith("coathead:"))!.part);
    const books = (a: string) => ch.anims[a]!.frames.map((f) => f.layers.filter((l) => l.part.startsWith("book:")).length);
    for (const a of Object.keys(ch.anims)) {
      // (Never a raised hand: no open palm, no fist up.)
      for (const f of ch.anims[a]!.frames) expect(f.layers.some((l) => l.part.endsWith("hand:palm")), a).toBe(false);
    }
    for (const a of ["burst", "rise", "beam"]) for (const h of heads(a)) expect(h, a).toMatch(/^head:possessed\./);
    // (Before the white-out, him as he was; from the reveal, his final form: his risen head, his eyes glowing (or a blink), the coat
    // over his shirt and tie, the aura and the helix. No visor to flip: his face shows the whole time.)
    for (const a of ["together", "open", "glowing", "burst", "rise", "beam"]) for (const f of ch.anims[a]!.frames) expect(f.layers.some((l) => /^(coat|eyeGlow)/.test(l.part)), a).toBe(false);
    for (const a of ["revealed", "crouch", "air", "land", "landed", "pickup", "leap2"]) {
      for (const h of heads(a)) expect(h, a).toMatch(/^coathead:(glow|shut)\./);
      for (const f of ch.anims[a]!.frames) {
        expect(f.layers.some((l) => l.part === "coat:torso"), a).toBe(true);
        expect(f.layers[0]!.part, a).toMatch(/^coatAura:/);
        if (f.layers.some((l) => l.part.startsWith("coathead:glow."))) expect(f.layers.some((l) => l.part === "eyeGlow"), a).toBe(true);
      }
    }
    for (const a of ["flipUp", "faceOpen", "flipDown"]) expect(ch.anims[a], a).toBeUndefined();
    // One book: in his frames as it opens and while he kneels; drawn apart while he rises, hovers and jumps; his again from the pickup.
    for (const a of ["open", "glowing", "burst"]) expect(books(a), a).toEqual(books(a).map(() => 1));
    for (const a of ["rise", "beam", "revealed", "crouch", "air", "land", "landed"]) expect(books(a), a).toEqual(books(a).map(() => 0));
    for (const f of RECLUSE_CHANGE_BOOK.anims.glow!.frames) expect(f.layers.filter((l) => l.part.startsWith("book:"))).toHaveLength(1);
    expect(books("pickup")).toEqual(books("pickup").map(() => 1));
    // (Where he stands in phase 2 too: his final form on his idle, the bust's as well.)
    for (const c of [RECLUSE, RECLUSE_BUST]) expect(coated(c.anims.idle2!.frames[0]!, 0).layers.some((l) => l.part.startsWith("coathead:")), c.id).toBe(true);
  });
});

describe("his phase 2 lines", () => {
  it("has a line for each moment; the God King's only those about his help (none in the phase change or phase 2: he stays greyed in his place)", () => {
    for (const k of ["engine", "phase2", "boardWon", "boardLost", "beaten2", "chantSay"] as const) expect(RECLUSE_LINES[k].length, k).toBeGreaterThan(0);
    for (const p of [1, 2] as const) for (const k of ["early", "middle", "late"] as const) expect(RECLUSE_LINES.talk[p][k].length, `${p} ${k}`).toBeGreaterThan(0);
    expect(Object.keys(KING_VS_RECLUSE).sort()).toEqual(["blocked", "intro"]);
    expect(Object.keys(KING_LINES).filter((c) => c.startsWith("foe")).sort()).toEqual(["foeBlocked", "foeIntro"]);
    for (const line of RECLUSE_LINES.engine) expect(line).not.toMatch(/beautiful mind/i);
    expect(RECLUSE_LINES.engine).toEqual(expect.arrayContaining(["Fun, isn't it?", "Look how much fun we're having.", "Not so nice when the engine's on my side, is it?"]));
  });

  it("names his rivals but never their country or its people (Eric, Oct 14); his own words from the article word for word", () => {
    const all = (o: unknown): string[] => (typeof o === "string" ? [o] : Array.isArray(o) ? o.flatMap(all) : o && typeof o === "object" ? Object.values(o).flatMap(all) : []);
    for (const line of all(RECLUSE_LINES)) expect(line, line).not.toMatch(/soviet|russia/i);
    expect(all(RECLUSE_LINES.talk).some((l) => /Petrosian/.test(l) && /Keres/.test(l) && /Geller/.test(l))).toBe(true);
    // (Verified on the printed pages of his Sports Illustrated article, Aug 20, 1962: never altered.)
    expect(all(RECLUSE_LINES.talk)).toContain("They worked as a team.");
    // (Each in one phase's chatter only, so a fight never says one twice there.)
    const { 1: p1, 2: p2 } = RECLUSE_LINES.talk;
    expect(p1.middle).toEqual(expect.arrayContaining(["They consulted during the games.", "They would openly analyze my game while I was still playing it."]));
    expect(p1.late).toContain("It made me mad that they thought they could get away with it.");
    expect(p2.middle).toContain("They agreed ahead of time to draw the games they played against each other.");
    expect(p2.late).toEqual(expect.arrayContaining(["They worked as a team.", "I will never again play in one of these tournaments."]));
    const one = all(p1);
    for (const line of all(p2)) expect(one, line).not.toContain(line);
    // (Korchnoi only among the names, never with a word about a game he played.)
    for (const line of all(RECLUSE_LINES).filter((l) => /Korchnoi/.test(l))) expect(line.replace(/[.\s]/g, "")).toMatch(/^(Petrosian|Keres|Geller|Tal|Korchnoi)+$/);
  });
});

/** Pretend engines: his plays the first legal move (sorted), and counts what it's asked; the bots' the same. */
function engines() {
  const asked: { fen: string; elo: number; nodes?: number; moveMs?: number }[] = [];
  const first = (fen: string) => [...legalMoves(fen)].sort()[0]!;
  const boss = {
    playAtElo: (fen: string, elo: number, nodes?: number, moveMs?: number) => {
      asked.push({ fen, elo, nodes, moveMs });
      return Promise.resolve(first(fen));
    },
  };
  const bots = {
    playAtElo: (fen: string) => Promise.resolve(first(fen)),
    topMoves: (fen: string): Promise<MoveScore[]> => Promise.resolve(legalMoves(fen).includes("h5f7") ? [{ move: "h5f7", expected: 1 }] : [{ move: first(fen), expected: 0.5 }]),
  };
  return { boss, bots, asked };
}

describe("phase 2's four boards on this device", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  const make = (over: Partial<ConstructorParameters<typeof Phase2Game>[0]> = {}) => {
    const e = engines();
    const done = vi.fn();
    const results: string[] = [];
    const g = new Phase2Game({
      players: ["you", "b1", "b2", "b3"],
      numbers: phase2Numbers(5),
      human: "you",
      boss: e.boss,
      bots: e.bots,
      rng: () => 0.5,
      onChange: () => undefined,
      onResult: (b) => results.push(`${b.id}:${b.result!.winner}:${b.result!.how}`),
      onDone: done,
      ...over,
    });
    return { g, e, done, results };
  };

  it("the test switch: the bots mate at once, your Qxf7 mates too, and all four won beat him", async () => {
    const { g, done, results } = make({ win: true });
    g.start();
    await vi.advanceTimersByTimeAsync(1000);
    expect(g.outcome).toMatchObject({ won: 3, decided: false });
    g.move(0, "h5f7");
    await vi.advanceTimersByTimeAsync(10);
    expect(g.outcome).toMatchObject({ won: 4, beaten: true, decided: true });
    expect(done).toHaveBeenCalledTimes(1);
    expect(results.sort()).toEqual(["0:crowd:mate", "1:crowd:mate", "2:crowd:mate", "3:crowd:mate"]);
  });

  it("he answers on every board with Stockfish at his strength and budget only; your move is yours alone", async () => {
    const moved: number[] = [];
    const { g, e } = make({ onBossMove: (n) => moved.push(n) });
    g.start();
    // (Your move on a bot's board, or an illegal one, does nothing.)
    g.move(1, legalMoves(g.board(1)!.board.fen)[0]!);
    expect(g.board(1)!.board.history).toHaveLength(0);
    g.move(0, [...legalMoves(g.board(0)!.board.fen)].sort()[0]!);
    await vi.advanceTimersByTimeAsync(3000);
    expect(g.board(0)!.board.history.length).toBe(2);
    for (const b of g.state.boards) expect(b.board.history.length).toBeGreaterThanOrEqual(2);
    expect(e.asked.length).toBeGreaterThanOrEqual(4);
    for (const a of e.asked) expect(a).toMatchObject({ elo: RECLUSE_PHASE2.elo, nodes: RECLUSE_PHASE2.nodes, moveMs: RECLUSE_PHASE2.moveMs });
    // (Each of his moves counted, on all the boards together.)
    const his = g.state.boards.reduce((n, b) => n + Math.floor(b.board.history.length / 2), 0);
    expect(moved).toEqual(Array.from({ length: his }, (_, i) => i + 1));
    expect(g.bossMoves).toBe(his);
    g.stop();
  });

  it("your clock runs out: your board is lost on time; the others played on", async () => {
    const { g, results } = make();
    g.start();
    await vi.advanceTimersByTimeAsync(RECLUSE_PHASE2.bankSeconds * 1000 + 400);
    expect(results).toContain("0:boss:time");
    expect(g.board(0)!.result).toEqual({ winner: "boss", how: "time" });
    // (The bots moved all along, each on its own clock: their boards went on after yours stopped.)
    expect(g.state.boards.slice(1).every((b) => b.board.history.length > 2)).toBe(true);
    g.stop();
  });

  it("your move past 6.5 s (5 s told, the allowance for lag hidden): one of your hearts cut as it turns slow, then as long as you need (nothing played for you); the admins' trigger cuts one now; your 8th loses your board (\"slow\")", async () => {
    const slashes: string[] = [];
    const { g, results } = make({ onSlash: (b) => slashes.push(`${b.id}:${b.hearts}`) });
    g.start();
    await vi.advanceTimersByTimeAsync(slowJudgeMs() - 300);
    expect(g.board(0)!.hearts).toBe(8);
    await vi.advanceTimersByTimeAsync(600);
    expect(g.board(0)).toMatchObject({ hearts: 7, result: null });
    expect(slashes.filter((x) => x.startsWith("0:"))).toEqual(["0:7"]);
    // (A minute more: no move played for you, no second cut on the same move.)
    await vi.advanceTimersByTimeAsync(60_000);
    expect(g.board(0)!.board.history).toHaveLength(0);
    expect(g.board(0)!.hearts).toBe(7);
    // The admins' trigger (testing): a heart of yours cut now, each press; the last loses your board.
    for (let left = 6; left >= 1; left--) {
      g.slash();
      expect(g.board(0)!.hearts).toBe(left);
    }
    expect(results).not.toContain("0:boss:slow");
    g.slash();
    expect(g.board(0)).toMatchObject({ hearts: 0, turnAt: null, result: { winner: "boss", how: "slow" } });
    expect(results).toContain("0:boss:slow");
    expect(slashes.filter((x) => x.startsWith("0:"))).toEqual(["0:7", "0:6", "0:5", "0:4", "0:3", "0:2", "0:1", "0:0"]);
    // (Your move then does nothing.)
    g.move(0, legalMoves(g.board(0)!.board.fen)[0]!);
    expect(g.board(0)!.board.history).toHaveLength(0);
    g.stop();
  });

  /** The bots' engine answering only after `ms` (the engine it shares with him queued behind his searches, a slow phone). */
  const lateBots = (ms: number) => {
    const first = (fen: string) => [...legalMoves(fen)].sort()[0]!;
    return { playAtElo: (fen: string) => new Promise<string>((r) => setTimeout(() => r(first(fen)), ms)), topMoves: () => Promise.resolve([]) };
  };

  it("a bot's move is judged by the think it rolled, never by when its engine answers (the review of #744, M1): an answer at 7 s after a usual think costs no heart", async () => {
    expect(RECLUSE_PHASE2.botMoveMs[1]).toBeLessThan(slowJudgeMs());
    const slashes: string[] = [];
    const { g } = make({ bots: lateBots(7000), onSlash: (b) => slashes.push(`${b.id}:${b.hearts}`) });
    g.start();
    await vi.advanceTimersByTimeAsync(7200);
    for (const id of [1, 2, 3]) {
      expect(g.board(id)).toMatchObject({ hearts: 8, slashAt: null, result: null });
      expect(g.board(id)!.board.history.length).toBeGreaterThanOrEqual(1);
    }
    // (Yours is judged by the clock as ever.)
    expect(g.board(0)!.hearts).toBe(7);
    expect(slashes).toEqual(["0:7"]);
    g.stop();
  });

  it("the bots' slow thinks cost their own hearts as each think ends, the move in or not (botSlowMs past the allowance; rng 0.04: every bot move a slow one), and they play on", async () => {
    expect(RECLUSE_PHASE2.botSlowMs[0]).toBeGreaterThan(slowJudgeMs());
    const slashes: string[] = [];
    // (The think: botSlowMs at rng 0.04. Their engine answers at 9 s, after it.)
    const think = RECLUSE_PHASE2.botSlowMs[0] + 0.04 * (RECLUSE_PHASE2.botSlowMs[1] - RECLUSE_PHASE2.botSlowMs[0]);
    const { g } = make({ bots: lateBots(9000), onSlash: (b) => slashes.push(`${b.id}:${b.hearts}`), rng: () => 0.04 });
    const t0 = Date.now();
    g.start();
    await vi.advanceTimersByTimeAsync(think - 10);
    for (const id of [1, 2, 3]) expect(g.board(id)!.hearts).toBe(8);
    await vi.advanceTimersByTimeAsync(20);
    for (const id of [1, 2, 3]) {
      expect(g.board(id)).toMatchObject({ hearts: 7, slashAt: t0 + think, result: null });
      expect(g.board(id)!.board.history).toHaveLength(0);
      expect(slashes).toContain(`${id}:7`);
    }
    await vi.advanceTimersByTimeAsync(9000 - think + 100);
    for (const id of [1, 2, 3]) {
      expect(g.board(id)!.hearts).toBe(7);
      expect(g.board(id)!.board.history.length).toBeGreaterThanOrEqual(1);
    }
    g.stop();
  });

  it("resigning your board: lost; the battle ends only once every board is decided", async () => {
    const { g, done } = make();
    g.start();
    g.resign(0);
    expect(g.board(0)!.result?.how).toBe("resign");
    expect(done).not.toHaveBeenCalled();
    g.stop();
  });
});

describe("phase 2 without the God King's help (Eric, Nov 14: greyed in his place from the phase change on)", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", () => Promise.reject(new Error("offline")));
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("the boards set, a countdown before the clocks (Eric, Oct 17): nothing runs, nobody can move or resign, then every clock starts", () => {
    const m = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Record<string, (...a: unknown[]) => unknown> & { phase2: unknown; phase: { kind: string; at: number }; exit: unknown; simul: unknown };
    let started = 0;
    let moved = 0;
    m.phase2 = { start: () => started++, stop() {}, move: () => moved++, outcome: { beaten: false, won: 0, of: 4, decided: false }, state: { boards: [] } };
    const t0 = Date.now();
    m.startSimul!();
    expect(m.phase).toEqual({ kind: "simul", at: t0 + PHASE_CHANGE.countdownMs });
    expect(m.exit).toBeNull();
    m.simulMove!(0, "e2e4");
    vi.advanceTimersByTime(PHASE_CHANGE.countdownMs - 1);
    expect([started, moved]).toEqual([0, 0]);
    vi.advanceTimersByTime(1);
    expect(started).toBe(1);
    expect(m.phase).toEqual({ kind: "simul", at: t0 + PHASE_CHANGE.countdownMs });
    m.simulMove!(0, "e2e4");
    expect(moved).toBe(1);
    (m as unknown as { stop(): void }).stop?.();
  });

  it("the scoreboard (Eric's playtest, Nov 14): phase 1's end placed you, but from his fall on you're in, your board's state as it ends; the result, as placed", () => {
    type Solo = { runner: { state: Parameters<typeof finishBoss>[0] }; createRunner(): void; phase2: unknown; phase2Seats: string[]; phase: object; standings(): { out: boolean; board?: string; placement: number | null }[]; stop?(): void };
    const m = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Solo;
    // (Boss alone's runner: you alone. His battle over, phase 1's end places you, as core finishBoss does for everyone still in.)
    m.createRunner();
    m.runner.state = finishBoss(m.runner.state, () => 0.5, "crowd");
    const rows = () => m.standings().map((s) => [s.out, s.board ?? null, s.placement]);
    expect(rows()).toEqual([[true, null, 1]]);
    m.phase = { kind: "boss", boss: {}, until: 0, fall: true, toPhase2: true };
    m.phase2Seats = [HUMAN];
    expect(rows()).toEqual([[false, "playing", 1]]);
    const board = (result: object | null) => ({ boards: [{ id: 0, player: HUMAN, result }] });
    m.phase2 = { stop() {}, state: board(null) };
    m.phase = { kind: "phaseChange", at: 0, splitAt: 0 };
    expect(rows()).toEqual([[false, "playing", 1]]);
    m.phase2 = { stop() {}, state: board({ winner: "boss", how: "time" }) };
    m.phase = { kind: "simul", at: 0 };
    expect(rows()).toEqual([[false, "lost", 1]]);
    m.phase = { kind: "results", placement: 1, winner: "Ann", youWon: false, bossResult: "boss", simul: { won: 0, of: 4 } };
    expect(rows()).toEqual([[true, null, 1]]);
    m.stop?.();
  });

  it("the result (QA #12, Nov 14): where everyone played a board, the boards' verdict is the headline; a Crowd final's is the place; your board kept for the review, the placement as it was", () => {
    // (His room's fight: four players, four boards. A Crowd final: 100, most of whom watched. Boss alone: one.)
    const won = { simul: { won: 4, of: 4 } };
    const lost = { simul: { won: 3, of: 4 } };
    expect([phase2Headline(won, 4), phase2Headline(lost, 4), phase2Headline(won, 1), phase2Headline(lost, 2)]).toEqual(["Victory!", "Defeated", "Victory!", "Defeated"]);
    expect([phase2Headline(won, 100), phase2Headline({ ...won, noResult: "board" }, 4), phase2Headline({}, 4)]).toEqual([null, null, null]);
    // (Solo: the board you played, read as the result comes; your place stays phase 1's end's.)
    type Solo = { runner: { state: Parameters<typeof finishBoss>[0] }; createRunner(): void; phase2: unknown; phase: { kind: string } & Record<string, unknown>; finishPhase2(): void; stop?(): void };
    const m = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Solo;
    m.createRunner();
    m.runner.state = finishBoss(m.runner.state, () => 0.5, "crowd");
    const fen = chess960Fen(100);
    const mv = legalMoves(fen)[0]!;
    const board = (id: number, player: string) => ({ id, player, number: 100, board: { fen: applyMove(fen, mv), lastMove: mv, history: [mv], bases: [{ ply: 0, fen }] }, bankMs: 1000, turnAt: null, result: { winner: "crowd", how: "mate" } });
    m.phase2 = { stop() {}, outcome: { won: 4, of: 4, beaten: true }, state: { boards: [board(0, HUMAN), board(1, "b1"), board(2, "b2"), board(3, "b3")] } };
    m.phase = { kind: "simul", at: 0 };
    m.finishPhase2();
    expect(m.phase).toMatchObject({ kind: "results", placement: 1, bossResult: "crowd", simul: { won: 4, of: 4 }, simulBoard: { id: 0, you: true, history: [mv], bases: [{ ply: 0, fen }], result: { winner: "crowd", how: "mate" } } });
    m.stop?.();
  });

  it("the result's review says how your board ended, as its tag does: a board lost to its hearts is \"too slow\" (the review of #744, m3)", () => {
    expect(boardEndWords({ winner: "boss", how: "slow" })).toBe("Your board is lost: too slow.");
    expect(boardEndWords({ winner: "boss", how: "time" })).toBe("Your board is lost on time.");
    expect(boardEndWords({ winner: "boss", how: "resign" })).toBe("Your board is lost: you resigned.");
    expect(boardEndWords({ winner: "boss", how: "mate" })).toBe("Your board is lost.");
    expect(boardEndWords({ winner: "crowd", how: "mate" })).toBe("Your board is won.");
  });

  it("a phase 2 board, move by move, for the result's review: its Chess960 start, then each move's position and SAN (as fenAtPly), in one pass", () => {
    const start = chess960Fen(100);
    const history: string[] = [];
    let fen = start;
    for (let i = 0; i < 6; i++) {
      const mv = legalMoves(fen)[i % 3]!;
      history.push(mv);
      fen = applyMove(fen, mv);
    }
    const steps = boardSteps({ history, bases: [{ ply: 0, fen: start }] });
    expect(steps.map((s) => s.ply)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(steps.map((s) => s.fen)).toEqual(steps.map((s) => fenAtPly(history, s.ply, [{ ply: 0, fen: start }])));
    expect([steps[0]!.move, steps[0]!.san, steps[6]!.move]).toEqual([null, null, history[5]]);
    expect(steps.slice(1).every((s) => typeof s.san === "string" && s.san.length >= 2)).toBe(true);
    // (The test switch's position, ?win=1: Qxf7 mates. No moves: the start alone. A move that can't be read ends it there.)
    expect(boardSteps({ history: ["h5f7"], bases: [{ ply: 0, fen: PHASE2_WIN_FEN }] }).map((s) => s.san)).toEqual([null, "Qxf7#"]);
    expect(boardSteps({ history: [], bases: [{ ply: 0, fen: start }] })).toEqual([{ ply: 0, fen: start, move: null, san: null }]);
    expect(boardSteps({ history: [history[0]!, "a1a8"], bases: [{ ply: 0, fen: start }] })).toHaveLength(2);
  });

  it("the countdown counts from the boards' first frame on screen, so the 5 is up a whole second however long that frame takes", () => {
    // (Frames by hand: the boards' first draw takes 120 ms, then the next frame. Counted from before it, the 5 was short.)
    const frames: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => frames.push(f));
    type Solo = Record<string, (...a: unknown[]) => unknown> & { phase2: unknown; phase: { kind: string; at: number } };
    const pretend = (count: () => void) => ({ start: count, stop() {}, move() {}, outcome: { beaten: false, won: 0, of: 4, decided: false }, state: { boards: [] } });
    const m = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Solo;
    let started = 0;
    m.phase2 = pretend(() => started++);
    const t0 = Date.now();
    m.startSimul!();
    expect(m.phase).toEqual({ kind: "simul", at: t0 + PHASE_CHANGE.countdownMs });
    vi.advanceTimersByTime(120);
    frames.shift()!(0);
    vi.advanceTimersByTime(16);
    frames.shift()!(0);
    expect(m.phase).toEqual({ kind: "simul", at: t0 + 136 + PHASE_CHANGE.countdownMs });
    vi.advanceTimersByTime(PHASE_CHANGE.countdownMs - 1);
    expect(started).toBe(0);
    vi.advanceTimersByTime(1);
    expect(started).toBe(1);
    // (No frames at all, a hidden tab: it starts a moment later all the same, never waits for the tab.)
    const n = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Solo;
    let nStarted = 0;
    n.phase2 = pretend(() => nStarted++);
    const t1 = Date.now();
    n.startSimul!();
    vi.advanceTimersByTime(250 + PHASE_CHANGE.countdownMs);
    expect(nStarted).toBe(1);
    expect(n.phase).toEqual({ kind: "simul", at: t1 + 250 + PHASE_CHANGE.countdownMs });
    for (const x of [m, n]) (x as unknown as { stop(): void }).stop?.();
  });

  it("says nothing as phase 2 begins, as a board is won or lost, or as all four are won; the boss still has his words", () => {
    // (White-box: the moments of SoloMatch's phase 2 that had the God King speak, driven with a pretend Phase2Game.)
    const m = new SoloMatch([], "Ann", { ...DEFAULT_SETTINGS, ...RAID_SETTINGS }) as unknown as Record<string, (...a: unknown[]) => unknown> & { phase2: unknown };
    const outcome = { beaten: false, won: 0, of: 4, decided: false };
    m.phase2 = { start() {}, stop() {}, outcome, state: { boards: [] } };
    resetKingSpeech();
    bossVoice.reset();
    m.startSimul!();
    // (The countdown first: then the clocks, and his line.)
    vi.advanceTimersByTime(PHASE_CHANGE.countdownMs);
    m.phase2Result!("crowd");
    m.phase2Result!("boss");
    Object.assign(outcome, { beaten: true, won: 4, decided: true });
    m.phase2Done!();
    expect(kingLine()).toBeNull();
    expect(bossVoice.line()).not.toBeNull();
    (m as unknown as { stop(): void }).stop?.();
  });
});

describe("his slash as he cuts a heart, and his line (Eric, Nov 16)", () => {
  const S = RECLUSE_PHASE2.slash;
  it("a slow wind-up (his blade's glint drawn back, slowly at first), then a fast stroke across the heart; the halves slide apart along the cut and fade; nothing flashes", () => {
    const drawn = (t: number) => {
      const g = slashLook(t).glint!;
      return Math.hypot(g.x - 0.7, g.y + 0.15);
    };
    const early = slashLook(S.windMs * 0.25);
    expect(early.glint).not.toBeNull();
    expect(early.blade).toBeNull();
    expect(early.a).toEqual({ x: -0, y: -0, r: -0, o: 1 });
    expect(drawn(S.windMs * 0.25)).toBeLessThan(drawn(S.windMs * 0.75) / 10);
    // (The stroke: most of the way across within 30 ms of the cut, all of it in 90; the glint gone.)
    expect(slashLook(S.windMs).glint).toBeNull();
    expect(slashLook(S.windMs + 30).blade!.len).toBeGreaterThan(0.6);
    expect(slashLook(S.windMs + 90).blade!.len).toBe(1);
    expect(slashLook(S.windMs + 400).blade).toBeNull();
    // (The halves: the upper left's up and left, the lower right's down and right, gone by the end.)
    const end = slashLook(S.ms - 1);
    expect(end.a.x).toBeLessThan(-0.25);
    expect(end.a.y).toBeLessThan(-0.2);
    expect(end.b.x).toBeGreaterThan(0.25);
    expect(end.b.y).toBeGreaterThan(0.25);
    expect(Math.max(end.a.o, end.b.o)).toBeLessThan(0.02);
    expect(slashLook(S.ms - 1).done).toBe(false);
    expect(slashLook(S.ms).done).toBe(true);
    // (Never brighter than the heart itself: every opacity within 0 to 1, no flash layer at all.)
    for (let t = 0; t <= S.ms; t += 10) {
      const l = slashLook(t);
      for (const o of [l.a.o, l.b.o, l.glint?.o ?? 0, l.blade?.o ?? 0]) expect(o >= 0 && o <= 1).toBe(true);
    }
  });

  it("a board lost to its last heart greys out slowly by CSS the compositor runs (never a filter set from script each frame), once the cut is over, its word coming in as it does", () => {
    const css = readFileSync(new URL("../src/styles.css", import.meta.url), "utf8");
    expect(css).toMatch(/\.rc-wasted > \.board-wrap > \.board \{\s*will-change: filter;\s*animation: rc-grey var\(--rc-grey-ms, 2600ms\) ease-in-out var\(--rc-grey-d, 0ms\) both;\s*\}/);
    expect(css).toMatch(/@keyframes rc-grey \{\s*from \{\s*filter: grayscale\(0\) brightness\(1\);\s*\}\s*to \{\s*filter: grayscale\(1\) brightness\(0\.7\);/);
    expect(css).toMatch(/\.rc-wasted \.rc-wasted-word \{\s*animation: rc-wasted-word 600ms ease-out calc\(var\(--rc-grey-d, 0ms\) \+ 0\.35 \* var\(--rc-grey-ms, 2600ms\)\) both;/);
    expect(S.greyMs).toBeGreaterThanOrEqual(2000);
  });

  it("your heart at stake drains live over the whole judged time (Eric, Dec 13): full as the board becomes yours, empty the moment the rules cut it; frozen at a pause; none after this move's cut, on his move, on a bot's board or with no clock", () => {
    const J = slowJudgeMs();
    const b = { you: true, result: null, toMove: "crowd" as const, turnAt: 10_000, hearts: 8, slashAt: null as number | null };
    expect(heartDrain(b, 10_000)).toBe(0);
    expect(heartDrain(b, 10_000 + J / 2)).toBeCloseTo(0.5, 6);
    expect(heartDrain(b, 10_000 + J - 1)).toBeLessThan(1);
    expect(heartDrain(b, 10_000 + J)).toBe(1);
    expect(heartDrain(b, 10_000 + J + 5000)).toBe(1);
    // (The told 5 s is part way: the allowance stays unsaid, and the empty heart is the cut.)
    expect(heartDrain(b, 10_000 + RECLUSE_PHASE2.slowMoveSeconds * 1000)).toBeLessThan(1);
    // This move's heart cut: the rest of the move is free, nothing drains. A cut on an earlier move doesn't stop this one's.
    expect(heartDrain({ ...b, hearts: 7, slashAt: 10_000 + J }, 10_000 + J + 100)).toBeNull();
    expect(heartDrain({ ...b, hearts: 7, slashAt: 9_000 }, 10_000 + J / 2)).toBeCloseTo(0.5, 6);
    // His move, a bot's board, no clock (the countdown), a board decided, no hearts left: none.
    expect(heartDrain({ ...b, toMove: "boss" }, 12_000)).toBeNull();
    expect(heartDrain({ ...b, you: false }, 12_000)).toBeNull();
    expect(heartDrain({ ...b, turnAt: null }, 12_000)).toBeNull();
    expect(heartDrain({ ...b, result: { winner: "boss", how: "time" } }, 12_000)).toBeNull();
    expect(heartDrain({ ...b, hearts: 0 }, 12_000)).toBeNull();
  });

  it("the sound's swish lands on the cut (recluse-sounds.ts SLASH_CUT_S)", () => {
    expect(SLASH_CUT_S * 1000).toBe(S.windMs);
  });

  it("his line on each cut, harder as your hearts run out: taunts while 3 or more are left, harder at 2 and 1, the hardest as the last goes; every one different", () => {
    const L = RECLUSE_LINES.slash;
    expect(slashLine(7)).toBe(L.taunt[0]);
    expect(slashLine(3)).toBe(L.taunt[4]);
    expect(slashLine(2)).toBe(L.hard[0]);
    expect(slashLine(1)).toBe(L.hard[1]);
    expect(L.last).toContain(slashLine(0, 0));
    expect(slashLine(0, 1)).not.toBe(slashLine(0, 0));
    const eight = Array.from({ length: RECLUSE_PHASE2.hearts }, (_, i) => slashLine(RECLUSE_PHASE2.hearts - 1 - i));
    expect(new Set(eight).size).toBe(eight.length);
    // (About 10 lines, short, and none says the allowance or any number.)
    const all = [...L.taunt, ...L.hard, ...L.last];
    expect(all.length).toBeGreaterThanOrEqual(9);
    for (const l of all) {
      expect(l.length).toBeLessThanOrEqual(48);
      expect(l).not.toMatch(/\d/);
    }
  });

  it("cuts in on whatever he's saying at once (INTERRUPT), even a critical line still typing or his chatter", () => {
    const v = new Voice();
    v.say(RECLUSE_LINES.boardWon[0], "won", CRITICAL, 1000);
    v.say(slashLine(7), "cut", INTERRUPT, 1050);
    expect(v.line(1050)?.text).toBe(slashLine(7));
    const w = new Voice();
    w.say(RECLUSE_LINES.engine[0], "talk", CHATTER, 1000);
    w.say(slashLine(2), "cut2", INTERRUPT, 1010);
    expect(w.line(1010)?.text).toBe(slashLine(2));
    // (A critical line said over it waits its turn, as over any critical one.)
    w.say(RECLUSE_LINES.boardWon[0], "won2", CRITICAL, 1020);
    expect(w.line(1020)?.text).toBe(slashLine(2));
  });
});
