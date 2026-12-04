import { beforeEach, describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { GOD_KING_WARN, KING_SPEECH, SPEECH } from "@chessroyale/core";
import { holdMs, typeMs } from "../src/speech.tsx";
import { GOD_KING_SOUNDS, godKingSound } from "../src/characters/god-king-sounds.ts";
import { MADE_SOUNDS } from "../src/characters/god-king-made.ts";
import { makeBossSound } from "../src/characters/boss-sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import { KING_LINES, blunderLabel, blunderWords, bossMoveCues, capitalised, chancesWords, crowdMoveCues, kingLine, kingSay, kingTurn, lastStandLine, mateThreatened, replyWords, resetKingSpeech, setKingFallen, turnCues } from "../src/godKing.ts";

describe("the God King's lines", () => {
  beforeEach(() => resetKingSpeech());

  it("has dozens of lines across every moment", () => {
    const all = Object.values(KING_LINES).flat();
    expect(all.length).toBeGreaterThanOrEqual(40);
    expect(new Set(all).size).toBe(all.length);
    for (const lines of Object.values(KING_LINES)) expect(lines.length).toBeGreaterThan(0);
  });

  it("speaks once per moment, shows the line for its time, and a second critical line waits for the first", () => {
    const always = () => 0;
    const t = 1_000_000;
    const intro = kingSay("intro", "intro", t, always)!;
    expect(KING_LINES.intro).toContain(intro);
    expect(kingLine(t + 100)).toMatchObject({ text: intro, at: t, until: t + holdMs(intro) });
    // The same moment again (a screen drawn twice): silent.
    expect(kingSay("intro", "intro", t + 10, always)).toBeNull();
    // Small talk waits a while after the last line…
    expect(kingSay("idle", "idle-1", t + 1000, always)).toBeNull();
    // …but danger doesn't: it's said, and (both critical) it waits until his opening line has had its time (said within
    // SPEECH.waitMs of the opening line's end, so it hasn't lapsed by then).
    const danger = kingSay("queenDanger", "q-1", t + Math.max(1500, holdMs(intro) - SPEECH.waitMs + 500), always)!;
    expect(KING_LINES.queenDanger).toContain(danger);
    expect(kingLine(t + holdMs(intro) - 1)?.text).toBe(intro);
    expect(kingLine(t + holdMs(intro))).toMatchObject({ text: danger, at: t + holdMs(intro) });
    expect(kingLine(t + holdMs(intro) + holdMs(danger))).toBeNull();
    // Later, small talk is fine (when the dice allow).
    expect(kingSay("idle", "idle-2", t + 20_000, () => 0.9)).toBeNull();
    for (let m = 1; m <= KING_SPEECH.restMoves + 10; m++) kingTurn(`quiet-${m}`);
    expect(KING_LINES.idle).toContain(kingSay("idle", "idle-3", t + 30_000, always));
  });

  it("paces small talk by moves: he rests for several moves after any line, then each quiet move makes him likelier", () => {
    const roll = () => 0.45;
    let t = 1_000_000;
    const rest = KING_SPEECH.restMoves;
    // A 0.45 roll beats idle's chance until it has grown past it: restMoves, then a few more quiet moves.
    const speaksAt = rest + Math.ceil(0.45 / KING_SPEECH.perQuietMove);
    for (let m = 1; m < speaksAt; m++) {
      kingTurn(`m${m}`);
      kingTurn(`m${m}`); // the same move drawn twice counts once
      expect(kingSay("idle", `i${m}`, (t += 60_000), roll), `move ${m}`).toBeNull();
    }
    kingTurn(`m${speaksAt}`);
    expect(kingSay("idle", `i${speaksAt}`, (t += 60_000), roll)).not.toBeNull();
    // Speaking resets the count.
    kingTurn("again");
    expect(kingSay("idle", "i-again", (t += 60_000), roll)).toBeNull();
  });

  it("remarks on a move only now and then: a low chance, and none for several moves after the last", () => {
    let t = 1_000_000;
    const always = () => 0;
    kingTurn("r0");
    expect(kingSay("greatMove", "g0", t, always)).not.toBeNull();
    // Even with the dice on his side, no remark until remarkGapMoves have passed.
    for (let m = 1; m < KING_SPEECH.remarkGapMoves; m++) {
      kingTurn(`r${m}`);
      expect(kingSay("greatMove", `g${m}`, (t += 60_000), always), `move ${m}`).toBeNull();
      expect(kingSay("badMove", `b${m}`, t, always)).toBeNull();
    }
    kingTurn("r-last");
    const remark = kingSay("goodMove", "g-last", (t += 60_000), always)!;
    expect(remark).not.toBeNull();
    // A critical moment speaks whatever was just said: it cuts in on the remark, once the remark has typed out and been
    // readable for SPEECH.minReadMs (Oct 24).
    const lost = kingSay("queenLost", "ql", t + 100, () => 0.99);
    expect(lost).not.toBeNull();
    expect(kingLine(t + 200)?.text).toBe(remark);
    expect(kingLine(t + typeMs(remark) + SPEECH.minReadMs)?.text).toBe(lost);
    // And the dice: a brilliant move is remarked on about a third of the time.
    expect(KING_SPEECH.chance.greatMove).toBeLessThanOrEqual(0.35);
  });

  it("speaks 2 to 5 times in a 35-move boss battle of small talk alone (Eric, Oct 9: less)", () => {
    let rng = 7;
    const random = () => ((rng = (rng * 16807) % 2147483647) / 2147483647);
    const counts = [];
    for (let game = 0; game < 50; game++) {
      resetKingSpeech();
      let n = 0;
      for (let move = 0; move < 35; move++) {
        kingTurn(`g${game}-m${move}`);
        if (kingSay("idle", `g${game}-i${move}`, 1_000_000 + move * 40_000, random)) n++;
      }
      counts.push(n);
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    expect(avg).toBeGreaterThanOrEqual(2);
    expect(avg).toBeLessThanOrEqual(5);
  });

  it("opens with one line from a big pool, once a battle", () => {
    expect(KING_LINES.intro.length).toBeGreaterThanOrEqual(20);
    const fen = "rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1";
    const cues = turnCues({ fen, side: "b", charges: 3, ply: 1 });
    expect(cues.map((c) => c.cue)).toContain("intro");
    expect(kingSay("intro", "intro", 1_000_000, () => 0.99)).not.toBeNull();
    expect(kingSay("intro", "intro", 1_100_000, () => 0)).toBeNull();
  });

  it("critical moments: a new danger speaks, the same danger on the next move doesn't; a queen taken either way", () => {
    // White's queen on d4 attacked by the c5 pawn: a new danger.
    const before = "rnbqkbnr/pp1ppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR w KQkq - 0 2";
    const now = "rnbqkbnr/pp1ppppp/8/2p5/3Q4/8/PPP1PPPP/RNB1KBNR w KQkq - 0 3";
    const cues = (fen: string, prevFen?: string) => turnCues({ fen, side: "w", charges: 3, ply: 4, prevFen }).map((c) => c.cue);
    expect(cues(now, before)).toContain("queenDanger");
    // Still attacked a move later: no repeat.
    expect(cues(now, now)).not.toContain("queenDanger");
    // Check, then check again on the next move: said once.
    const check = "rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3";
    expect(cues(check, "rnbqkbnr/pppp1ppp/8/4p3/5P2/8/PPPPP1PP/RNBQKBNR w KQkq - 0 2")).toContain("inCheck");
    expect(cues(check, check)).not.toContain("inCheck");
    // A queen taken: by the boss (with its banner), or by the crowd.
    expect(bossMoveCues("x", { captured: "q" })[0]!.cue).toBe("queenLost");
    expect(bossMoveCues("x", { captured: "n" }).map((c) => c.cue)).toEqual(["bossCapture"]);
    expect(crowdMoveCues(now, "d4c5", 0)[0]!.cue).toBe("crowdCapture");
    const takeQueen = "rnb1kbnr/pppp1ppp/8/4p3/7q/5N2/PPPPPPPP/RNBQKB1R w KQkq - 2 3";
    expect(crowdMoveCues(takeQueen, "f3h4", 0)[0]!.cue).toBe("queenWon");
  });

  it("never praises a move in the game's first 10 moves (Eric, Nov 2: \"A masterful play\" on his first move): from move 11, as before", () => {
    expect(KING_SPEECH.praiseFromMove).toBe(11);
    const praise = (fen: string, loss: number) => crowdMoveCues(fen, "g1f3", loss).map((c) => c.cue).filter((c) => c === "greatMove" || c === "goodMove");
    const at = (n: number, side: "w" | "b" = "w") => `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR ${side} KQkq - 0 ${n}`;
    // The first move of the game, and the tenth: a perfect move, a good one: no praise.
    for (const n of [1, 5, 10]) {
      expect(praise(at(n), 0), `move ${n}`).toEqual([]);
      expect(praise(at(n), 3), `move ${n}`).toEqual([]);
    }
    // (Black's tenth too: the move's number in the game counts both sides alike.)
    expect(crowdMoveCues("rnbqkbnr/pppppppp/8/8/8/5N2/PPPPPPPP/RNBQKB1R b KQkq - 1 10", "g8f6", 0).map((c) => c.cue)).not.toContain("greatMove");
    // From the eleventh: as before.
    expect(praise(at(11), 0)).toEqual(["greatMove"]);
    expect(praise(at(11), 3)).toEqual(["goodMove"]);
    // His other words on a move aren't held back: a capture on move 2 is still said.
    expect(crowdMoveCues("rnbqkbnr/ppp1pppp/8/3p4/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", "e4d5", 0).map((c) => c.cue)).toEqual(["crowdCapture"]);
  });

  it("warns of a mate threat: the boss would mate at once if the crowd passed", () => {
    // Scholar's mate set up: Black's queen and bishop aim at f7 (White to move... here Black to move, threatened).
    expect(mateThreatened("r1bqkbnr/pppp1ppp/2n5/4p2Q/2B1P3/8/PPPP1PPP/RNB1K1NR b KQkq - 3 3")).toBe(true);
    expect(mateThreatened("rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1")).toBe(false);
    // In check already: that's the check's cue, not this.
    expect(mateThreatened("rnb1kbnr/pppp1ppp/8/4p3/5PPq/8/PPPPP2P/RNBQKBNR w KQkq - 1 3")).toBe(false);
  });

  it("never says the same line twice running for a cue", () => {
    let last: string | null = null;
    for (let i = 0; i < 20; i++) {
      const line = kingSay("queenDanger", `q-${i}`, 1_000_000 + i * 10_000, () => 0.01);
      expect(line).not.toBe(last);
      last = line;
    }
  });

  it("his Last Stand: the same banner line on every screen for a move; fallen, he says nothing but his last words and his return", () => {
    const line = lastStandLine("fen-e2e4");
    expect(KING_LINES.lastStand).toContain(line);
    expect(lastStandLine("fen-e2e4")).toBe(line);
    expect(new Set(["a", "b", "c", "d", "e", "f", "g", "h"].map((x) => lastStandLine(x))).size).toBeGreaterThan(1);
    const t = 1_000_000;
    setKingFallen(true);
    expect(kingSay("queenDanger", "q", t, () => 0)).toBeNull();
    expect(kingSay("idle", "i", t + 20_000, () => 0)).toBeNull();
    // Not even after a blizzard, nor on a burning tile (Eric, Oct 9).
    expect(kingSay("blizzard", "b", t + 21_000, () => 0)).toBeNull();
    expect(kingSay("blizzardKing", "bk", t + 22_000, () => 0)).toBeNull();
    expect(kingSay("fireTile", "f", t + 23_000, () => 0)).toBeNull();
    expect(kingSay("lastWords", "last", t + 30_000, () => 0)).toBe("Finish… it… for me.");
    expect(kingSay("rise", "rise", t + 31_000, () => 0)).toBe("A god does not stay down.");
    // A new battle: he's back.
    resetKingSpeech();
    expect(kingSay("intro", "intro", t + 60_000, () => 0)).not.toBeNull();
  });
});

describe("his Last Stand in plain words (the warning and the results card)", () => {
  // QGD Exchange, White to move (move 6): Ne4?? hangs the knight to dxe4.
  const qgd = "rnbqkb1r/pp3ppp/2p2n2/3p2B1/3P4/2N5/PP2PPPP/R2QKBNR w KQkq - 0 6";
  it("names the piece the boss's reply wins, a mate it allows, or else the chances", () => {
    expect(blunderWords(qgd, { move: "c3e4", reply: "d5e4", before: 0.52, after: 0.09 })).toBe("loses your knight");
    expect(blunderWords(qgd, { move: "c3e4", reply: "d5e4", mateIn: 2, before: 0.52, after: 0 })).toBe("allows mate");
    expect(blunderWords(qgd, { move: "a2a3", reply: "h7h6", before: 0.52, after: 0.09 })).toBe("your chances 52% → 9%");
    expect(chancesWords({ move: "a2a3", before: 0.524, after: 0.086 })).toBe("52% → 9%");
    expect(capitalised("loses your knight")).toBe("Loses your knight");
  });

  it("the results card: the move as 'Move 6: Ne4??', and the boss's reply with what it won", () => {
    expect(blunderLabel(qgd, "c3e4")).toBe("Move 6: Ne4??");
    expect(blunderLabel("rnbqkbnr/pppp1ppp/8/4p3/4P3/5N2/PPPP1PPP/RNBQKB1R b KQkq - 1 2", "d8h4")).toBe("Move 2: …Qh4??");
    expect(replyWords(qgd, { move: "c3e4", reply: "d5e4" })).toEqual({ san: "dxe4", note: "wins your knight" });
    expect(replyWords("rnbqkbnr/pppp1ppp/8/4p3/8/5P2/PPPPP1PP/RNBQKBNR w KQkq - 0 2", { move: "g2g4", reply: "d8h4", mateIn: 1 })).toEqual({ san: "Qh4#", note: "checkmate" });
    expect(replyWords(qgd, { move: "a2a3", reply: "h7h6", mateIn: 5 })).toEqual({ san: "h6", note: "mate in 5" });
    expect(replyWords(qgd, { move: "a2a3", reply: "h7h6" })).toEqual({ san: "h6", note: "" });
    expect(replyWords(qgd, { move: "a2a3" })).toBeNull();
  });
});

describe("his sounds (synthesized: god-king-sounds.ts)", () => {
  it("his \"can't\" (tapped with no charges left): short, soft, no louder than a piece's move, the same every time, made in the sound worker's table", () => {
    for (const name of GOD_KING_SOUNDS.filter((n) => n === "cant")) {
      const s = godKingSound(name, 44100);
      let peak = 0;
      let sum = 0;
      for (const v of s) {
        expect(Number.isFinite(v)).toBe(true);
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
      }
      expect(s.length / 44100, name).toBeLessThan(0.35);
      expect(peak, name).toBeLessThan(MOVE_PEAK / 2);
      expect(10 * Math.log10(sum / s.length), name).toBeLessThan(MOVE_MEAN_DB - 2);
      expect(s, `${name} is the same every time`).toEqual(godKingSound(name, 44100));
      expect(makeBossSound(["godKing", name], 44100)).toBe(godKingSound(name, 44100));
    }
  });
});

/**
 * His Last Stand warning is ours too (Eric, Dec 2: "turn it to about half of the volume it is now ... a little obnoxiously loud"; "They
 * should just be trying to match what we already have"; "W4 is good"): made in code (god-king-sounds.ts), copying the CC0 alarm it
 * replaced (four warbling beeps over an impact) without its harsh top, and under a move's knock.
 */
describe("his Last Stand warning is made in code", () => {
  const RATE = 44100;
  const src = readFileSync(new URL("../src/sound.ts", import.meta.url), "utf8");
  /** The level (dB) of one frequency in a stretch of samples (a Goertzel filter, Hann-windowed). */
  function level(s: Float32Array, hz: number, from = 0, to = s.length) {
    const w = (2 * Math.PI * hz) / RATE;
    let [re, im] = [0, 0];
    for (let i = from; i < to; i++) {
      const v = s[i]! * (0.5 - 0.5 * Math.cos((2 * Math.PI * (i - from)) / (to - from)));
      re += v * Math.cos(w * i);
      im -= v * Math.sin(w * i);
    }
    return 20 * Math.log10(Math.hypot(re, im) + 1e-12);
  }

  it("plays no file: it is made by god-king-sounds.ts, through the same table as the bosses' sounds, and warn.mp3 and its credit are gone", () => {
    expect(src).toMatch(/\n  gkWarn,\n/);
    expect(src).toMatch(/\n  gkWarn: \[\["godKing", "warn"\]\],\n/);
    expect(src).not.toContain("god-king/warn.mp3");
    expect(existsSync(new URL("../public/sounds/god-king/warn.mp3", import.meta.url))).toBe(false);
    expect(readFileSync(new URL("../public/sounds/god-king/CREDITS.md", import.meta.url), "utf8")).not.toContain("warn.mp3");
    expect(GOD_KING_WARN.sound).toBe("W4");
    const s = godKingSound("warn", RATE);
    expect(makeBossSound(["godKing", "warn"], RATE)).toBe(s);
    expect(s, "the same every time").toEqual(godKingSound("warn", RATE));
    for (const rate of [24000, 48000]) for (const v of godKingSound("warn", rate)) expect(Number.isFinite(v)).toBe(true);
  });

  it("the old alarm's shape: four 60 ms beeps 117 to 120 ms apart, each warbling 1,000 Hz then 880 then 1,000, about 0.43 s in all", () => {
    const s = godKingSound("warn", RATE);
    expect(s.length / RATE).toBeCloseTo(0.43, 2);
    // Each beep: 1,000 Hz in its first 20 ms and its last, 880 in its middle (each over the other by 10 dB).
    for (const at of [0, 0.117, 0.236, 0.354]) {
      const part = (a: number, b: number) => [Math.round((at + a) * RATE), Math.round((at + b) * RATE)] as const;
      for (const [a, b] of [part(0.002, 0.017), part(0.042, 0.058)]) expect(level(s, 1000, a, b) - level(s, 880, a, b), `${at} high`).toBeGreaterThan(10);
      const [a, b] = part(0.022, 0.037);
      expect(level(s, 880, a, b) - level(s, 1000, a, b), `${at} low`).toBeGreaterThan(10);
    }
    // Quiet between beeps (30 dB under a beep, by the level of 1,000 Hz).
    for (const gap of [0.2, 0.32]) {
      const [a, b] = [Math.round(gap * RATE), Math.round((gap + 0.015) * RATE)];
      expect(level(s, 1000, a, b), `${gap}`).toBeLessThan(level(s, 1000, Math.round(0.122 * RATE), Math.round(0.137 * RATE)) - 30);
    }
  });

  it("its top is soft: nothing above 6 kHz (each of the old alarm's harmonics there sat 12 to 24 dB under its 1,000 Hz; these 50 dB or more)", () => {
    const s = godKingSound("warn", RATE);
    const [a, b] = [Math.round(0.117 * RATE), Math.round(0.137 * RATE)];
    const tone = level(s, 1000, a, b);
    for (const hz of [7000, 8000, 9000, 11000, 13000]) expect(level(s, hz, a, b), `${hz} Hz`).toBeLessThan(tone - 50);
  });

  it("under a move's knock: its peak under half a move's, its loudest 30 ms and its mean level under a move's (half the old alarm's loudness)", () => {
    const s = godKingSound("warn", RATE);
    const win = Math.round(RATE * 0.03);
    let [peak, sum, run, loudest] = [0, 0, 0, 0];
    s.forEach((v, i) => {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      run += v * v - (i >= win ? s[i - win]! ** 2 : 0);
      loudest = Math.max(loudest, run / win);
    });
    expect(peak).toBeGreaterThan(0.05 * GOD_KING_WARN.level);
    expect(peak).toBeLessThan(MOVE_PEAK / 2);
    // (A move's mean level is its loudest 30 ms, near enough: its knock is 22 ms long. The old alarm's loudest 30 ms was -17.3 dB.)
    expect(10 * Math.log10(loudest)).toBeLessThan(MOVE_MEAN_DB);
    expect(10 * Math.log10(sum / s.length)).toBeLessThan(MOVE_MEAN_DB - 3);
  });
});

/**
 * His moments and the boss battle's START! are ours (Eric, Dec 3: "be honest and say that there are no AI sounds or music"; of the
 * code versions: "You nailed it"): made in code (god-king-made.ts), each copying the CC0 cut it replaced. The cuts, their credits and
 * the script that made them are gone. docs/decisions/2026-12-03-own-god-king-sounds.md.
 */
describe("his moments and START! are made in code", () => {
  const RATE = 44100;
  const src = readFileSync(new URL("../src/sound.ts", import.meta.url), "utf8");
  const PLAYED = { gkSummon: "summon", gkAppear: "appear", gkBolt: "bolt", gkHit: "hit", gkCutIn: "cutIn", gkLastLeap: "lastLeap", gkLastCrash: "lastCrash",
    gkLastSlashes: "lastSlashes", gkLastGrunt1: "lastGrunt1", gkLastGrunt2: "lastGrunt2", gkLastGroan: "lastGroan", bannerStart: "start" } as const;
  const FILES = ["god-king/summon", "god-king/appear", "god-king/bolt", "god-king/hit", "god-king/cutin", "god-king/last-leap", "god-king/last-crash",
    "god-king/last-slashes", "god-king/last-grunt1", "god-king/last-grunt2", "god-king/last-groan", "banner/start"];

  it("plays no file: each is played from god-king-made.ts and made ahead in the sound worker where it can play; the files and their credits are gone", () => {
    expect(Object.values(PLAYED).sort()).toEqual([...MADE_SOUNDS].sort());
    for (const [sound, made] of Object.entries(PLAYED)) {
      expect(src, sound).toContain(`  ${sound}: madeKing("${made}"),`);
      expect(src, sound).toContain(`  ${sound}: [["godKing", "${made}"]],`);
    }
    // Made ahead in the sound worker where they can play: every boss battle (the dock), and START!'s other places.
    const read = (p: string) => readFileSync(new URL(p, import.meta.url), "utf8");
    expect(read("../src/components/BossDock.tsx")).toContain('warmSounds(["kingCant", "bannerStart", ...GOD_KING_MADE])');
    for (const p of ["../src/search.ts", "../src/town/Town.tsx", "../src/components/Recluse.tsx"]) expect(read(p), p).toMatch(/warmSounds\(\[[^\]]*"bannerStart"/);
    expect(src).toMatch(/warmCrateSounds[\s\S]{0,200}\["godKing", "start"\]/);
    for (const f of FILES) {
      expect(src, f).not.toContain(`/sounds/${f}.mp3`);
      expect(existsSync(new URL(`../public/sounds/${f}.mp3`, import.meta.url)), f).toBe(false);
    }
    expect(existsSync(new URL("../public/sounds/banner", import.meta.url))).toBe(false);
    expect(existsSync(new URL("../../../scripts/god-king-last-stand-sounds.py", import.meta.url))).toBe(false);
    expect(readFileSync(new URL("../public/sounds/god-king/CREDITS.md", import.meta.url), "utf8")).not.toMatch(/Junkala|HaelDB|CC0 \(public domain\) packs, trimmed/);
  });

  it("each is the same every time, finite at every rate, its old file's length, and never near clipping", () => {
    const LENGTH: Record<string, number> = { summon: 1.668, appear: 0.516, bolt: 0.325, hit: 0.114, cutIn: 0.47, lastLeap: 0.75, lastCrash: 0.565, lastSlashes: 2.079,
      lastGrunt1: 0.241, lastGrunt2: 0.538, lastGroan: 1.766, start: 1.009 };
    for (const name of MADE_SOUNDS) {
      const s = godKingSound(name, RATE);
      expect(GOD_KING_SOUNDS).toContain(name);
      expect(s.length / RATE, name).toBeCloseTo(LENGTH[name]!, 2);
      expect(s, `${name} is the same every time`).toEqual(godKingSound(name, RATE));
      expect(makeBossSound(["godKing", name], RATE)).toBe(s);
      let peak = 0;
      for (const v of s) peak = Math.max(peak, Math.abs(v));
      expect(peak, name).toBeGreaterThan(0.05);
      expect(peak, name).toBeLessThan(0.9);
      for (const rate of [24000, 48000]) for (const v of godKingSound(name, rate)) expect(Number.isFinite(v), `${name} at ${rate}`).toBe(true);
    }
  });
});
