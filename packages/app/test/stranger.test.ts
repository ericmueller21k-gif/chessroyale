// The Stranger's art (Nov 27; docs/decisions/2026-11-27-stranger-art.md), drawn ahead of his rules: his figure (and its locked look), his
// kit (in BOSS_KITS with his rules since Nov 27, the roster's `stranger`), his square's fire and ice, and his sounds. The same checks characters.test.ts and
// boss-character.test.ts make of every boss, plus his own: swords on his back at rest, drawn before every move, the tips meeting.
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ART_KITS, BOSS_KITS, STRANGER_FLOURISH_EVERY, STRANGER_SLASHES, strangerAnim } from "../src/characters/kits.ts";
import { CYCLONE_SCENE, FINISHERS, FINISHER_BLOCK_MS, STORM_SCENE, WELL_SCENE } from "@chessroyale/chess";
import { WELL_ART, WELL_PULL, wellAnim, wellBoard, wellFrame, wellGlow, wellNow, wellPullAt, wellRipplesAt } from "../src/components/Stranger.tsx";
import { CYCLONE_ART, POOF_PEAK, cycloneBoard, cyclonePlace, spinTurns, strangerTurnMoments, twisterFrame } from "../src/components/Stranger.tsx";
import { animLength, cueAt } from "../src/characters/power-art.ts";
import { FINISHER_MARGIN_MS, RING_BUILD, STORM_ART, STRANGER_UI, THROW, UP, arc, buildStep, cornerOf, finishTimeline, finisherStand, fly, frostfireBurnt, hopHeight, nudged, ringArrivals, sceneOf, stormLevel, thrownAt } from "../src/components/Stranger.tsx";
import { fireBurnItems } from "../src/components/Grex.tsx";
import { EFFECTS } from "../src/characters/power-art.ts";
import { POSES, STRANGER, STRANGER_FOOT, STRANGER_HOP, STRANGER_PORTRAIT, STRANGER_SOUNDS, TIPS_AT } from "../src/characters/stranger.ts";
import { STRANGER_SQUARE } from "../src/characters/effects/stranger.ts";
import { STRANGER_CYCLONE_LINES, STRANGER_LINES, STRANGER_POOF_LINES, STRANGER_WELL_LINES } from "../src/characters/stranger-lines.ts";
import { lineSounds } from "../src/speech.tsx";
import { STRANGER_SOUND_NAMES, strangerSound } from "../src/characters/stranger-sounds.ts";
import { frameKeys, renderFrame, type Character } from "../src/characters/sprite.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import type { Beat } from "../src/characters/boss-beats.ts";

const whole = (ch: Character, edges = true) => {
  for (const [name, anim] of Object.entries(ch.anims))
    anim.frames.forEach((f, i) => {
      for (const look of [undefined, ...Object.keys(ch.looks ?? {})]) expect(renderFrame(ch, f, { look }).data.length).toBe(ch.w * ch.h * 4);
      if (!edges) return;
      const keys = frameKeys(ch, f);
      const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
      expect(edge.filter(Boolean), `${ch.id} ${name} frame ${i + 1}`).toEqual([]);
    });
  // (After the frames: his parts are painted the first time a frame shows them.)
  expect(Object.keys(ch.parts).length).toBeGreaterThan(0);
  for (const [name, part] of Object.entries(ch.parts)) for (const row of part.grid) for (const k of row) if (k !== ".") expect(ch.palette, `${name}: "${k}"`).toHaveProperty(k);
};

describe("the Stranger's art", () => {
  it("draws only with his palette, every frame whole in its frame, in every look (his square's art may fill its square)", () => {
    whole(STRANGER);
    whole(STRANGER_SQUARE, false);
  });

  it("loops his rests, cues his one-shots, and stands his boots on the ground point", () => {
    for (const name of ["idle", "think", "smug", "ready", "rattled", "defeatLoop", "victory"]) expect(STRANGER.anims[name]!.loop, name).toBe(true);
    for (const [name, a] of Object.entries(STRANGER.anims)) if (!a.loop) expect(a.frames.some((f) => f.cue), name).toBe(true);
    const keys = frameKeys(STRANGER, STRANGER.anims.idle!.frames[0]!);
    expect(keys[STRANGER_FOOT[1] - 1]!.slice(STRANGER_FOOT[0] - 8, STRANGER_FOOT[0] + 8).some(Boolean)).toBe(true);
  });

  it("keeps his swords on his back at rest and draws them for every move (Eric: 'keeps them put away most of the time')", () => {
    for (const p of [POSES.rest, POSES.flinch, POSES.rattled]) expect([p.swordF, p.swordI]).toEqual(["back", "back"]);
    for (const name of ["strike", "castFull"]) {
      const a = STRANGER.anims[name]!;
      // (Drawn at the start, home again at the end.)
      expect(a.frames.findIndex((f) => f.cue === "draw"), name).toBeLessThan(a.frames.findIndex((f) => f.cue === "slash" || f.cue === "tips"));
      expect(a.frames.at(-2)!.cue ?? a.frames.at(-1)!.cue, name).toBe("sheathe");
    }
    // The twin-tip cast: both blades' tips meet in front of his middle.
    expect(Math.abs(TIPS_AT[0] - STRANGER_FOOT[0])).toBeLessThanOrEqual(1);
    const ice = POSES.aimTips.swordI as { at: readonly [number, number]; deg: number };
    const r = (ice.deg * Math.PI) / 180;
    expect(Math.abs(ice.at[0] + Math.sin(r) * 41 - TIPS_AT[0])).toBeLessThanOrEqual(2);
  });

  it("his locked look is all shadow but his eyes, the crown's jewel and the aura", () => {
    const locked = STRANGER.looks!.locked!;
    for (const k of ["c", "d", "J", "W", "3", "o", "q", "v"]) expect(locked[k], k).toBe("#0b0912");
    for (const k of ["r", "i", "X", "K", "6", "9"]) expect(locked[k], k).toBeUndefined();
  });

  it("is the roster's kit (moved from ART_KITS with his rules): every moment animated, a sound for every cue, its portrait inside the frame", () => {
    const kit = BOSS_KITS.Stranger!;
    expect(ART_KITS.Stranger).toBeUndefined();
    expect(kit.ch).toBe(STRANGER);
    const beats: Beat[] = ["entrance", "idle", "thinking", "move", "capture", "hurt", "check", "smug", "rattled", "defeat", "victory", "strike", "power", "powerHit", "ultimateWarn", "ultimate", "ultimateHit"];
    for (const b of beats) expect(kit.ch.anims[kit.anims[b] ?? b], b).toBeTruthy();
    for (const l of Object.values(kit.loops ?? {})) expect(kit.ch.anims[l!]?.loop, l).toBe(true);
    for (const a of Object.values(STRANGER.anims)) for (const f of a.frames) if (f.cue) expect(kit.sounds[f.cue], f.cue).toBeTruthy();
    for (const a of Object.values(STRANGER_SQUARE.anims)) for (const f of a.frames) if (f.cue) expect(EFFECTS.strangerSquare.sounds[f.cue], f.cue).toBeTruthy();
    const P = STRANGER_PORTRAIT;
    expect(P.x >= 0 && P.y >= 0 && P.x + P.w <= STRANGER.w && P.y + P.h <= STRANGER.h).toBe(true);
    for (const lines of Object.values(STRANGER_LINES)) for (const line of lines ?? []) expect(line.length, line).toBeLessThan(48);
  });

  it("none of his lines is another speaker's (his voice's sound is keyed by a line's words: a shared line changed theirs)", () => {
    const mine = Object.values(STRANGER_LINES).flatMap((l) => [...(l ?? [])]);
    const src = join(import.meta.dirname, "../src");
    const files = (readdirSync(src, { recursive: true }) as string[]).filter((f) => /\.tsx?$/.test(f) && !f.endsWith("stranger-lines.ts"));
    expect(files.length).toBeGreaterThan(100);
    for (const f of files) {
      const text = readFileSync(join(src, f), "utf8");
      for (const line of mine) for (const q of ['"', "'", "`"]) expect(text.includes(q + line + q), `"${line}" in ${f}`).toBe(false);
    }
  });

  it("his ready blades stay clear of the ground (the ground's cut is for his planted swords only)", () => {
    for (const name of ["draw", "slash", "cast", "ready"])
      for (const f of STRANGER.anims[name]!.frames) {
        const keys = frameKeys(STRANGER, f);
        // (A blade reaching the ground's row would be cut there: none in the row above it.)
        expect(keys.slice(STRANGER_FOOT[1] - 1).flat().filter((k) => k && "pPqQysSvVW".includes(k)), name).toEqual([]);
      }
  });

  it("his sounds are his own, every one used, quieter than a piece's move, and the same every time", () => {
    const own = (n: string) => `stranger${n[0]!.toUpperCase()}${n.slice(1)}`;
    const used = new Set([...Object.values(STRANGER_SOUNDS), "strangerVoice"]);
    for (const n of STRANGER_SOUND_NAMES) expect(used.has(own(n) as never), n).toBe(true);
    // (His own, but his shout: the God King's recorded four, one at random, given to him too by Eric, Nov 27.)
    for (const s of used) expect(s.startsWith("stranger") || s === "gkHyuah", s).toBe(true);
    for (const name of STRANGER_SOUND_NAMES)
      for (const rate of [44100, 48000]) {
        const s = strangerSound(name, rate);
        let peak = 0;
        let sum = 0;
        for (const v of s) {
          expect(Number.isFinite(v)).toBe(true);
          peak = Math.max(peak, Math.abs(v));
          sum += v * v;
        }
        expect(peak, name).toBeLessThan(MOVE_PEAK / 2);
        const db = 10 * Math.log10(sum / s.length);
        expect(db, name).toBeLessThan(MOVE_MEAN_DB - 2);
        expect(db, name).toBeGreaterThan(MOVE_MEAN_DB - 9);
        expect(s.length / rate, name).toBeLessThan(1.3);
      }
    expect(strangerSound("slash", 44100)).toEqual(strangerSound("slash", 44100));
  });
});

describe("his swords (Eric, Nov 27: his slashes, his block, his flourish, his finisher)", () => {
  const W = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
  const state = (o: Partial<Parameters<typeof strangerAnim>[1]>) => ({ fen: W, history: [] as string[], crowdSide: "w" as const, lastMove: null, ...o });

  it("which capture plays which: your pawn one of three slashes (by the move, the same everywhere); any other piece he rests (his finisher played it)", () => {
    const slashes = new Set<string>();
    for (let ply = 1; ply < 60; ply += 2) {
      const a = strangerAnim({ anim: "capture", key: `capture:${ply}` }, state({ lastMove: { captured: "p" } }))!;
      expect(STRANGER_SLASHES).toContain(a);
      expect(strangerAnim({ anim: "capture", key: `capture:${ply}` }, state({ lastMove: { captured: "p" } }))).toBe(a);
      slashes.add(a);
    }
    expect([...slashes].sort()).toEqual([...STRANGER_SLASHES].sort());
    for (const k of ["n", "b", "r", "q"]) expect(strangerAnim({ anim: "capture", key: "capture:3" }, state({ lastMove: { captured: k } })), k).toBe("idle");
    // A check: the double slash (his kit's), a pawn taken with it one of the three.
    expect(strangerAnim({ anim: "check", key: "check:3" }, state({}))).toBeUndefined();
    expect(STRANGER_SLASHES).toContain(strangerAnim({ anim: "check", key: "check:3" }, state({ lastMove: { captured: "p" } })));
    for (const a of [...STRANGER_SLASHES, "block", "flourishAll", "hop", ...FINISHERS.map((f) => `fin_${f}`)]) expect(STRANGER.anims[a], a).toBeTruthy();
  });

  it("a piece of his taken that isn't a pawn: his block; a pawn: his flinch; every third quiet move of his, his flourish", () => {
    // You (White) took his knight on f6 with your bishop; then his pawn on e5 with your d-pawn.
    const before = "rnbqkb1r/pppp1ppp/5n2/4p1B1/3PP3/8/PPP2PPP/RN1QKBNR w KQkq - 0 4";
    const knight = "rnbqkb1r/pppp1ppp/5B2/4p3/3PP3/8/PPP2PPP/RN1QKBNR b KQkq - 0 4";
    const pawn = "rnbqkb1r/pppp1ppp/5n2/4P1B1/4P3/8/PPP2PPP/RN1QKBNR b KQkq - 0 4";
    const bases = [{ ply: 0, fen: before }];
    expect(strangerAnim({ anim: "hurt", key: "hurt:1" }, state({ fen: knight, history: ["g5f6"], bases }))).toBe("block");
    expect(strangerAnim({ anim: "hurt", key: "hurt:1" }, state({ fen: pawn, history: ["d4e5"], bases }))).toBeUndefined();
    const moves = [1, 2, 3, 4, 5, 6].map((n) => strangerAnim({ anim: "move", key: `move:${2 * n}` }, state({ history: Array(2 * n).fill("e2e4") })));
    expect(moves).toEqual([undefined, undefined, "flourishAll", undefined, undefined, "flourishAll"]);
    expect(STRANGER_FLOURISH_EVERY).toBe(3);
  });

  it("each finisher's beats in order, his hop back home before the moment ends, the piece gone after its board art lands", () => {
    for (const kind of FINISHERS) {
      const tl = finishTimeline(kind);
      expect(tl.landAt, kind).toBeLessThan(tl.finAt);
      expect(tl.finAt, kind).toBeLessThan(tl.hitAt);
      expect(tl.hitAt, kind).toBeLessThan(tl.goneAt);
      expect(tl.goneAt, kind).toBeLessThan(tl.backAt);
      // (Home at least FINISHER_MARGIN_MS before his move shows: a device that saw the event late still sees him land. Review of #1002.)
      expect(tl.backAt + STRANGER_HOP.ms + FINISHER_MARGIN_MS, kind).toBeLessThanOrEqual(tl.ms);
      if (kind === "ice") expect(tl.shatterAt).toBeGreaterThan(tl.hitAt + 400);
      if (kind === "frostfire") expect(tl.igniteAt).toBeGreaterThan(tl.hitAt);
    }
    // His shout (the God King's, Eric's) as every strike winds up; his clang as he blocks.
    for (const a of [...STRANGER_SLASHES, ...FINISHERS.map((f) => `fin_${f}`)]) expect(STRANGER.anims[a]!.frames.some((f) => f.cue === "shout"), a).toBe(true);
    expect(STRANGER.anims.block!.frames.some((f) => f.cue === "clang")).toBe(true);
    // (His thinking lasts at least his block, so his finisher comes as it ends: the block's whole animation within it.)
    expect(animLength(STRANGER.anims.block!)).toBeLessThanOrEqual(FINISHER_BLOCK_MS);
    expect(STRANGER_SOUNDS.shout).toBe("gkHyuah");
  });

  it("where he stands to strike: beside the piece, toward the board's middle, his head no more than a little over the board's top", () => {
    for (const computer of [false, true])
      for (const o of ["white", "black"] as const)
        for (const f of "abcdefgh")
          for (let r = 1; r <= 8; r++) {
            const at = finisherStand(`${f}${r}`, o, computer);
            expect(at.x, `${f}${r}`).toBeGreaterThan(15);
            expect(at.x, `${f}${r}`).toBeLessThan(85);
            expect(at.y, `${f}${r}`).toBeLessThanOrEqual(100);
            expect(at.y - (110 * 38) / 128, `${f}${r}`).toBeGreaterThanOrEqual(computer ? -0.01 : -8.01);
          }
  });

  it("his hop never rises above his corner on a phone (the highest the e2e proves on screen), nor his head over the board's top on a computer", () => {
    for (const computer of [false, true])
      for (const o of ["white", "black"] as const)
        for (const f of "abcdefgh")
          for (let r = 1; r <= 8; r++) {
            const corner = cornerOf(computer);
            const stand = finisherStand(`${f}${r}`, o, computer);
            const h = hopHeight(corner, stand, computer);
            // (The whole arc, both ways: its highest point is at u = 0.5 only when its ends are level.)
            let top = Infinity;
            for (let i = 0; i <= 100; i++) top = Math.min(top, arc(corner, stand, h, i / 100).y, arc(stand, corner, h, i / 100).y);
            expect(top, `${f}${r} ${o}${computer ? " computer" : ""}`).toBeGreaterThanOrEqual(computer ? (UP * 38) / 128 - 0.01 : corner.y - 0.01);
            // (A real hop: the full height wherever it fits, and some rise always.)
            expect(h, `${f}${r}`).toBeGreaterThan(4);
          }
  });

  it("his Frostfire's burn is quiet (Grex's tile and burn art: their poof and fizz are Grex's)", () => {
    for (const burnt of [[{ square: "e4", piece: "n" }], [{ square: "e4" }], [{ square: "e4", fizzled: true }]]) expect(fireBurnItems(burnt, 0, true).every((i) => i.quiet), JSON.stringify(burnt)).toBe(true);
    // (Grex's own keeps his poof.)
    expect(fireBurnItems([{ square: "e4", piece: "n" }], 0).some((i) => !i.quiet)).toBe(true);
  });

  it("his piece on his Frostfire's tile is shown spared (Nov 29: his pieces never burn): the fire fizzles under it, nothing burns", () => {
    // (The rules' event for it: his knight on d1 spared, `fizzled` on its square; your knight there: burnt.)
    const his = { square: "d1", shape: "n" as const, fizzled: ["d1"] };
    expect(fireBurnItems(frostfireBurnt(his), 0, true).map((i) => [i.name, i.anim])).toEqual([["fireTile", "fizzle"]]);
    expect(STRANGER_UI.moments.frostfireBurn.dock!({ kind: "frostfireBurn", ...his })).toBe("The fire spared the piece there.");
    const yours = { square: "d1", shape: "n" as const };
    expect(fireBurnItems(frostfireBurnt(yours), 0, true).map((i) => i.name)).toEqual(["fireTile", "pieceBurn"]);
    expect(STRANGER_UI.moments.frostfireBurn.dock!({ kind: "frostfireBurn", ...yours })).toBe("The square burnt.");
  });
});

describe("his storm's polish (Eric, Nov 27 and 28; docs/decisions/2026-11-27-stranger-polish.md)", () => {
  const S = STORM_SCENE;

  it("nothing of the storm before its scene: a storm moment still to come says so, one playing gives its clock, none (the storm's turns) neither", () => {
    const m = { kind: "storm" as const, at: 10_000, ms: S.ms, lead: 2249 };
    expect(sceneOf([m], 7000)).toEqual({ at: null, ahead: true });
    expect(sceneOf([m], 7751)).toEqual({ at: 10_000, ahead: false });
    expect(sceneOf([m], 10_000 + S.ms - 1)).toEqual({ at: 10_000, ahead: false });
    expect(sceneOf([m], 10_000 + S.ms)).toEqual({ at: null, ahead: false });
    expect(sceneOf([], 7000)).toEqual({ at: null, ahead: false });
  });

  it("the ring gathers from nothing: each element from its own sword's slam, whole by his grip, never falling; steady through the turns", () => {
    expect(stormLevel(0, S.fireAt - 1)).toMatchObject({ fire: 0, ice: 0 });
    expect(stormLevel(0, S.fireAt + 1).fire).toBeLessThan(0.01);
    expect(stormLevel(0, S.iceAt).ice).toBe(0);
    expect(stormLevel(0, S.gripAt)).toMatchObject({ fire: 1, ice: 1 });
    let last = 0;
    for (let t = S.fireAt; t <= S.gripAt; t += 50) {
      const now = stormLevel(0, t).fire;
      expect(now).toBeGreaterThanOrEqual(last);
      last = now;
    }
    expect(stormLevel(null, 123)).toEqual({ fire: 1, ice: 1, chaos: 0 });
    expect(buildStep(0)).toBe(0);
    expect(buildStep(1)).toBe(STORM_ART.steps);
  });

  it("the ring's build: every pixel joins by the end, the board's edge near each element's start first, the far corner and the outer rim last", () => {
    const { at, ice } = ringArrivals();
    const n = STORM_ART.px;
    expect(at.length).toBe(n * n);
    expect(Math.max(...at)).toBeLessThan(255);
    expect(RING_BUILD.along + RING_BUILD.off + RING_BUILD.rough).toBeCloseTo(1);
    const lo = Math.round((n * STORM_ART.margin) / (1 + 2 * STORM_ART.margin));
    const px = (x: number, y: number) => y * n + x;
    // (The fire: up the left side from the bottom-left corner. The ice: down the right side from the top-right.)
    expect(ice[px(lo, n - lo - 20)]).toBe(0);
    expect(ice[px(n - lo, lo + 20)]).toBe(1);
    expect(at[px(lo, n - lo - 20)]!).toBeLessThan(at[px(lo, lo + 20)]!);
    expect(at[px(lo, lo + 20)]!).toBeLessThan(at[px(n - lo - 20, lo)]!);
    expect(at[px(n - lo, lo + 20)]!).toBeLessThan(at[px(n - lo, n - lo - 20)]!);
    // (On the edge line before the rim far outside it, at the same place along.)
    expect(at[px(lo, 125)]!).toBeLessThan(at[px(1, 125)]! + 40);
  });

  it("his hop's size: from one box to the other, eased, the two ends exact (Eric: 'it almost looked like his size shrunk a bit')", () => {
    const home = { x: 14, y: -4, w: 28 };
    const stand = { x: 50, y: 56, w: 38 };
    expect(fly(home, stand, 14, 0)).toEqual(home);
    expect(fly(home, stand, 14, 1)).toEqual(stand);
    let w = home.w;
    for (let u = 0; u <= 1; u += 0.05) {
      const at = fly(home, stand, 14, u);
      expect(at.w).toBeGreaterThanOrEqual(w - 1e-9);
      w = at.w;
    }
  });

  it("the pieces his swords throw (Eric, Nov 28): the middle's, knocked back a little on the first stab, at the board's edge after the second, home as he leaps away; always on the board", () => {
    const fen = "r1bqkb1r/pp3ppp/2n2n2/2ppp3/2BPP3/2N2N2/PPP2PPP/R1BQK2R w KQkq - 0 6";
    for (const o of ["white", "black"] as const) {
      const all = nudged(fen, o);
      const names = all.map((n) => n.square);
      // (The middle's pieces, not the back ranks' corners.)
      for (const sq of ["d4", "e4", "d5", "e5", "c4", "c5", "c3", "f3", "c6", "f6"]) expect(names, `${sq} (${o})`).toContain(sq);
      for (const sq of ["a1", "h1", "a8", "h8", "a2", "h7"]) expect(names).not.toContain(sq);
      for (const n of all) {
        expect(Math.hypot(n.ux, n.uy)).toBeCloseTo(1);
        expect(thrownAt(n, S.nudgeAt - 1)).toMatchObject({ out: 0, turn: 0 });
        const knocked = thrownAt(n, S.iceAt - 1).out;
        const edge = thrownAt(n, S.iceAt + THROW.blastMs + 1).out;
        expect(knocked - n.shove, `${n.square} knocked`).toBeGreaterThan(THROW.knock * 0.45);
        expect(knocked - n.shove).toBeLessThan(THROW.knock * 1.05);
        expect(edge, `${n.square} blasted further than knocked`).toBeGreaterThanOrEqual(knocked - 0.01);
        expect(thrownAt(n, S.healAt - 1).out).toBeCloseTo(n.far);
        expect(thrownAt(n, S.healAt + S.healMs)).toMatchObject({ out: 0, turn: 0, moving: false });
        // (Its square's middle plus its way out: inside the board at every beat, a bounce and a hop aside.)
        const file = n.square.charCodeAt(0) - 97;
        const rank = Number(n.square[1]);
        const cx = ((o === "white" ? file : 7 - file) + 0.5) * 12.5;
        const cy = ((o === "white" ? 8 - rank : rank - 1) + 0.5) * 12.5;
        for (let t = 0; t <= S.ms; t += 40) {
          const at = thrownAt(n, t);
          const x = cx + n.ux * at.out;
          const y = cy + n.uy * at.out;
          expect(x, `${n.square} at ${t}`).toBeGreaterThan(2);
          expect(x).toBeLessThan(98);
          expect(y).toBeGreaterThan(2);
          expect(y).toBeLessThan(98);
        }
      }
      // (Thrown along one line, they land one behind another, never on one spot.)
      const ends = all.map((n) => `${Math.round(n.ux * 30)},${Math.round(n.uy * 30)},${Math.round(n.far)}`);
      expect(new Set(ends).size).toBe(all.length);
    }
    // (He leaps away, they fly home: from his leap, done before the scene ends.)
    expect(S.healAt).toBeGreaterThanOrEqual(S.leapAt);
    expect(S.healAt + S.healMs).toBeLessThanOrEqual(S.homeAt + 400);
  });
});

describe("his Gravity Well on screen (Eric, Dec 10)", () => {
  const well = { at: 2, before: "rnbqkbnr/pppp1ppp/8/4p3/3PP3/8/PPP2PPP/RNBQKBNR b KQkq - 0 2", moves: [{ from: "a1", to: "b3", piece: "r", side: "w" as const }], loss: 0.6 };
  const moment = [{ kind: "gravity" as const, at: 10_000 }];
  const S = WELL_SCENE;

  it("the board holds the position before it, still, through its banner and until his first push; then the same without the pulled pieces until they land; then the board as it is", () => {
    const before = { fen: well.before, still: true, evalFen: well.before };
    expect(wellBoard(well, moment, 8_000)).toEqual(before);
    expect(wellBoard(well, moment, 10_000 + S.pulses[0] - 1)).toEqual(before);
    // (The scene draws the pulled pieces from here: the rook off a1 in the board's own drawing, the eval bar still on the position before.)
    const pulled = { fen: "rnbqkbnr/pppp1ppp/8/4p3/3PP3/8/PPP2PPP/1NBQKBNR b KQkq - 0 2", still: true, evalFen: well.before };
    expect(wellBoard(well, moment, 10_000 + S.pulses[0])).toEqual(pulled);
    expect(wellBoard(well, moment, 10_000 + S.squeezeAt + S.landMs - 1)).toEqual(pulled);
    expect(wellBoard(well, moment, 10_000 + S.squeezeAt + S.landMs)).toBeNull();
    // Nothing moved (no engine anywhere), no well, or another moment: the board as it is.
    expect(wellBoard({ ...well, moves: [] }, moment, 10_000)).toBeNull();
    expect(wellBoard(null, moment, 10_000)).toBeNull();
    expect(wellBoard(well, [{ kind: "storm", at: 10_000 }], 10_000)).toBeNull();
  });

  it("its beats in Eric's order, inside its moment: the lob, into the board, the ripples, the beams, the dome, his pushes, the squeeze, the fade", () => {
    const beats = [0, S.tossAt, S.sinkAt, ...S.ripples, S.beamsAt, S.domeAt, S.handsAt, ...S.pulses, S.squeezeAt, S.squeezeAt + S.landMs, S.fadeAt, S.fadeAt + S.fadeMs, S.ms];
    expect([...beats].sort((a, b) => a - b)).toEqual(beats);
    // (The first ripple as the orb breaks through the board.)
    expect(S.ripples[0]).toBeGreaterThan(S.sinkAt);
    expect(S.ripples[0]).toBeLessThanOrEqual(S.sinkAt + S.sinkMs);
    // (One ripple, another, then a few building: each gap no longer than the one before.)
    const gaps = S.ripples.slice(1).map((at, i) => at - S.ripples[i]!);
    expect(S.ripples.length).toBeGreaterThanOrEqual(4);
    expect([...gaps].sort((a, b) => b - a)).toEqual(gaps);
    // (The pieces land with time left to see them there before the dome goes; the shade, off from the fade, is gone by the end.)
    expect(S.fadeAt - (S.squeezeAt + S.landMs)).toBeGreaterThanOrEqual(500);
    expect(S.ms - S.fadeAt).toBeGreaterThanOrEqual(400 + STORM_ART.dimOut - 100);
    // (His toss's release is the orb's start, and every animation of the scene is his.)
    expect(cueAt(STRANGER.anims.wellToss!, "wellOrb")).toBe(S.tossAt);
    for (const t of [0, S.handsAt, ...S.pulses, S.squeezeAt]) expect(STRANGER.anims[wellAnim(t).anim]).toBeTruthy();
    expect([0, S.handsAt, S.pulses[0], S.pulses[2], S.squeezeAt, S.ms].map((t) => wellAnim(t).anim)).toEqual(["wellToss", "wellWide", "wellPush1", "wellPush3", "wellSqueeze", "wellSqueeze"]);
    expect(wellAnim(S.pulses[1] + 50).since).toBe(S.pulses[1]);
  });

  it("the dome plays from its sheet: its opening from the beams, its loop, its fade from a loop's end, nothing before or after", () => {
    const A = WELL_ART;
    // (The scene's beats are the sheet's: the opening's length, then whole loops until the fade.)
    expect(Math.abs(S.domeAt - S.beamsAt - (A.open * 1000) / A.fps)).toBeLessThan(1);
    expect(Math.abs((((S.fadeAt - S.domeAt) * A.fps) / 1000 / A.loop) % 1)).toBeLessThan(0.01);
    expect(Math.abs(S.fadeMs - (A.fade * 1000) / A.fps)).toBeLessThan(1);
    expect(wellFrame(S.beamsAt - 1)).toBe(-1);
    expect(wellFrame(S.beamsAt)).toBe(0);
    expect(wellFrame(S.domeAt - 5)).toBe(A.open - 1);
    expect(wellFrame(S.domeAt + 5)).toBe(A.open);
    expect(wellFrame(S.fadeAt - 5)).toBe(A.open + A.loop - 1);
    expect(wellFrame(S.fadeAt)).toBe(A.open + A.loop);
    expect(wellFrame(S.fadeAt + S.fadeMs - 5)).toBe(A.open + A.loop + A.fade - 1);
    expect(wellFrame(S.fadeAt + S.fadeMs + 5)).toBe(-1);
    // (Every frame it asks for is in the sheet.)
    for (let t = S.beamsAt; t < S.ms; t += 7) expect(wellFrame(t)).toBeLessThan(A.open + A.loop + A.fade);
    // (Its color pulses with each push and hardest at the squeeze, and is still between them.)
    expect(wellGlow(S.pulses[0] - 1)).toBe(0);
    for (const at of S.pulses) expect(wellGlow(at)).toBe(1);
    expect(wellGlow(S.squeezeAt)).toBe(2);
    expect(wellGlow(S.pulses[0] + WELL_PULL.glowMs)).toBe(0);
  });

  it("its ripples play from their sheet: one out at each of its beats, one drawn in with each push and two at the squeeze, every frame in the sheet", () => {
    const R = WELL_ART.ripple;
    expect(wellRipplesAt(S.ripples[0] - 1)).toEqual([]);
    expect(wellRipplesAt(S.ripples[0])).toEqual([0]);
    expect(wellRipplesAt(S.ripples[0] + THROW.rippleMs - 1)).toContain(R.frames - 1);
    // (A few building: more than one on the board at once before the beams.)
    expect(Math.max(...Array.from({ length: 200 }, (_, i) => wellRipplesAt(S.ripples[0] + i * 10).length))).toBeGreaterThanOrEqual(3);
    // (Drawn in: the same frames backward, from the board's edge to its center.)
    expect(wellRipplesAt(S.pulses[0])).toEqual([R.frames - 1]);
    expect(wellRipplesAt(S.pulses[0] + R.inMs - 1)).toEqual([0]);
    expect(wellRipplesAt(S.squeezeAt + THROW.rippleGap + 10).length).toBe(2);
    for (let t = 0; t < S.ms; t += 9) for (const f of wellRipplesAt(t)) expect(f >= 0 && f < R.frames).toBe(true);
    expect(wellRipplesAt(S.fadeAt)).toEqual([]);
  });

  it("the pull: nothing until his first push, a lurch and a slip back with each, further each time, then all the way at the squeeze", () => {
    expect(wellPullAt(S.pulses[0] - 1)).toEqual({ u: 0, moving: false, held: false });
    const held = S.pulses.map((at, k) => wellPullAt((S.pulses[k + 1] ?? S.squeezeAt) - 1).u);
    S.pulses.forEach((at, k) => {
      // (Past its mark as his hands push, then dragged back short of it: the resisting.)
      const peak = Math.max(...Array.from({ length: 40 }, (_, i) => wellPullAt(at + (i * WELL_PULL.pulseMs) / 40).u));
      expect(peak).toBeGreaterThan(WELL_PULL.steps[k]!);
      expect(held[k]!).toBeLessThan(WELL_PULL.steps[k]!);
      expect(wellPullAt(at + 30).moving).toBe(true);
    });
    expect([...held].sort((a, b) => a - b)).toEqual(held);
    expect(held[2]!).toBeLessThan(0.5);
    // (Never a jump: a frame's step is small until the squeeze, and it never passes its square.)
    let last = 0;
    for (let t = S.pulses[0]; t <= S.squeezeAt + S.landMs + 50; t += 8) {
      const u = wellPullAt(t).u;
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThanOrEqual(1);
      expect(Math.abs(u - last)).toBeLessThan(0.06);
      last = u;
    }
    expect(wellPullAt(S.squeezeAt + S.landMs)).toEqual({ u: 1, moving: false, held: false });
  });

  it("its own screen on the turn it came, he stays where he stands, and the rage warning names this battle's ultimate", () => {
    const boss = (stranger: object, crowdMoves = 2) => ({ crowdMoves, powers: { stranger, events: [{ kind: "gravity", turn: 3 }] } }) as never;
    expect(wellNow(boss({ well }))).toBe(true);
    expect(wellNow(boss({ well }, 3))).toBe(false);
    expect(wellNow(boss({}))).toBe(false);
    expect(STRANGER_UI.moments.gravity.own(boss({ well }))).toBe(true);
    expect(STRANGER_UI.ultimate.in(boss({ ult: "gravity" }))).toEqual({ name: "Gravity Well", when: "After your move" });
    expect(STRANGER_UI.ultimate.in(boss({ ult: "soulblade" }))).toEqual({ name: "Soul Blade", when: "After your move" });
    expect(STRANGER_UI.ultimate.in(boss({}))).toBeNull();
    expect(STRANGER_UI.ultimate.name).toBe("the Storm of Two Worlds");
    // (The dock's words: no longer than his storm's, whole on a 360 px phone.)
    expect(STRANGER_UI.moments.gravity.dock().length).toBeLessThanOrEqual(18);
    // (His line for it: his own, as his hands go out, with his voice.)
    const said = STRANGER_UI.moments.gravity.line(null, { key: "k1" } as never);
    expect(STRANGER_WELL_LINES).toContain(said);
    expect(STRANGER_UI.moments.gravity.lineAt).toBe(WELL_SCENE.handsAt);
    for (const line of STRANGER_WELL_LINES) expect(lineSounds.get(line)).toBe("strangerVoice");
  });
});

describe("his Cyclone on screen (Eric, Dec 13)", () => {
  const S = CYCLONE_SCENE;
  const A = CYCLONE_ART;
  // (Him Black: his queen on d8 standing on d8, e7 and f6 once it has landed.)
  const fen = "r1b1kbnr/1ppnqp2/3p1qp1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R b KQkq - 0 7".replace("r1b1kbnr", "r1bqkbnr");
  const boss = { crowdSide: "w", powers: { stranger: { cyclone: { at: 1, piece: "q", from: "d8", landed: ["d8", "e7", "f6"], squares: ["d8", "e7", "f6"] } } } } as never;
  const moment = [{ kind: "cyclone" as const, at: 10_000, square: "d8", squares: ["d8", "e7", "f6"], shape: "q" as const }];

  it("its beats in Eric's order inside its moment, his hop's own, the twister's rise then whole loops until it winds down", () => {
    const beats = [S.leapAt, S.landAt, S.spinAt, S.twisterAt, S.splitAt, S.splitAt + S.flyMs, S.windAt, S.backAt, S.homeAt, S.ms];
    expect([...beats].sort((a, b) => a - b)).toEqual(beats);
    expect(S.landAt).toBe(STRANGER_HOP.landAt);
    expect(S.homeAt).toBe(S.backAt + STRANGER_HOP.landAt);
    // (The twister: its rise from his spin, then whole loops, so its wind-down's first frame follows a loop's last; gone before he leaves.)
    expect(Math.abs((((S.windAt - S.spinAt - (A.open * 1000) / A.fps) * A.fps) / 1000 / A.loop) % 1)).toBeLessThan(0.01);
    expect(S.windAt + (A.close * 1000) / A.fps).toBeLessThanOrEqual(S.backAt + 50);
    expect(twisterFrame(S.spinAt - 1)).toBe(-1);
    expect(twisterFrame(S.spinAt)).toBe(0);
    expect(twisterFrame(S.windAt - 1)).toBe(A.open + A.loop - 1);
    expect(twisterFrame(S.windAt)).toBe(A.open + A.loop);
    expect(twisterFrame(S.windAt + (A.close * 1000) / A.fps + 5)).toBe(-1);
    for (let t = 0; t < S.ms; t += 7) expect(twisterFrame(t)).toBeLessThan(A.open + A.loop + A.close);
    // (His spin speeds up until the twister hides him and slows to a stop as it winds down: never a jump.)
    let last = 0;
    for (let t = S.spinAt; t < S.windAt + 600; t += 10) {
      const turns = spinTurns(t);
      expect(turns).toBeGreaterThanOrEqual(last - 1e-9);
      expect(turns - last).toBeLessThan(0.08);
      last = turns;
    }
  });

  it("the sheets are the art's size: the twister's frames and the poof's cells", () => {
    const size = (name: string) => {
      const b = readFileSync(join(__dirname, "../src/characters", name));
      // (A lossless WebP's VP8L header: 14 bits each of width and height, less one.)
      const bits = b.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >> 14) & 0x3fff) + 1];
    };
    expect(size("stranger-cyclone.webp")).toEqual([A.cols * A.w, Math.ceil((A.open + A.loop + A.close) / A.cols) * A.h]);
    expect(size("stranger-poof.webp")).toEqual([A.poof.px * A.poof.frames, A.poof.px]);
  });

  it("the board: the position before it until the twister takes the piece, then none of the three until they land; then the board as it is", () => {
    const before = cycloneBoard(boss, moment, 9_000, fen)!;
    expect(before.still).toBe(true);
    expect(before.fen.split(" ")[0]).toBe("r1bqkbnr/1ppn1p2/3p2p1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R");
    expect(cycloneBoard(boss, moment, 10_000 + S.twisterAt - 1, fen)!.fen).toBe(before.fen);
    expect(cycloneBoard(boss, moment, 10_000 + S.twisterAt, fen)!.fen.split(" ")[0]).toBe("r1b1kbnr/1ppn1p2/3p2p1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R");
    expect(cycloneBoard(boss, moment, 10_000 + S.splitAt + S.flyMs, fen)).toBeNull();
    // (The fakes vanishing: each on its square until its poof's peak, then gone.)
    const after = "r1bqkbnr/1ppn1p2/3p2p1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R w KQkq - 0 8";
    const gone = [{ kind: "cycloneGone" as const, at: 20_000, squares: ["e7", "f6"], shape: "q" as const }];
    expect(cycloneBoard(boss, gone, 19_000, after)!.fen.split(" ")[0]).toBe("r1bqkbnr/1ppnqp2/3p1qp1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R");
    expect(cycloneBoard(boss, gone, 20_000 + POOF_PEAK, after)!.fen.split(" ")[0]).toBe("r1bqkbnr/1ppn1p2/3p1qp1/3Np3/2B1P3/P2P1N2/1PP2PPP/R1BQK2R");
    expect(cycloneBoard(boss, gone, 20_000 + POOF_PEAK + 200, after)).toBeNull();
  });

  it("drawn smaller near the board's top within the room above it, and only as low as it must stand where there's little room", () => {
    // (On the board's middle: whole, on the square.)
    expect(cyclonePlace({ x: 50, y: 56.25 }, 20)).toEqual({ foot: { x: 50, y: 58.25 }, k: 1 });
    // (The top rank on a phone, its bar above: smaller, on the square.)
    const phone = cyclonePlace({ x: 43.75, y: 6.25 }, 28);
    expect(phone.foot.y).toBe(8.25);
    expect(phone.k).toBeLessThan(1);
    // (A computer's, with little room: its smallest, stood a little lower, its top still on the screen.)
    const desk = cyclonePlace({ x: 43.75, y: 6.25 }, 3);
    expect(desk.k).toBe(0.6);
    expect(desk.foot.y - ((A.footY / A.board) * 100 * desk.k)).toBeGreaterThanOrEqual(-3 - 1e-9);
    expect(desk.foot.y).toBeLessThan(25);
  });

  it("a fake taken and the fakes going, while he thinks: their moments at once; his lines his own, with his voice", () => {
    const view = (events: object[]) => ({ id: "stranger", startMove: 1, powers: { turn: 4, events } }) as never;
    const seen = strangerTurnMoments(view([{ kind: "cyclonePoof", turn: 4, square: "e7", shape: "q", pick: 5 }]), 1000);
    expect(seen).toMatchObject([{ kind: "cyclonePoof", square: "e7", pick: 5, at: 1000 }]);
    expect(strangerTurnMoments(view([{ kind: "cycloneGone", turn: 4, squares: ["e7", "f6"], shape: "q" }]), 1000)).toMatchObject([{ kind: "cycloneGone", squares: ["e7", "f6"] }]);
    expect(STRANGER_POOF_LINES).toContain(STRANGER_UI.moments.cyclonePoof.line(null, { key: "k", pick: 5 } as never));
    expect(STRANGER_CYCLONE_LINES).toContain(STRANGER_UI.moments.cyclone.line(null, { key: "k1" } as never));
    expect(STRANGER_UI.moments.cyclone.lineAt).toBe(S.splitAt);
    for (const line of [...STRANGER_CYCLONE_LINES, ...STRANGER_POOF_LINES]) expect(lineSounds.get(line)).toBe("strangerVoice");
    // (Several lines a moment, Eric, Dec 13: 4 for its announce, 3 for the poof; each fits two rows of his bubble, 48 characters.)
    expect(STRANGER_CYCLONE_LINES.length).toBeGreaterThanOrEqual(4);
    expect(STRANGER_POOF_LINES.length).toBeGreaterThanOrEqual(3);
    for (const line of [...STRANGER_CYCLONE_LINES, ...STRANGER_POOF_LINES]) expect(line.length, line).toBeLessThanOrEqual(48);
    // (The dock's words whole in every key size, the small phone's 360 x 640 the narrowest: 167 px after "Stranger:", measured in the
    // fix round of #1401 (12 characters fit; "One became three." didn't). LESSONS: measure a one-line text at 360 px.)
    for (const k of ["cyclone", "cyclonePoof", "cycloneGone"] as const) expect(STRANGER_UI.moments[k].dock().length).toBeLessThanOrEqual(12);
    for (const k of ["cycloneSpin", "cycloneCrackle", "cycloneSplit", "cycloneWind", "cyclonePoof"]) expect(STRANGER_SOUNDS[k]).toBeTruthy();
  });
});
