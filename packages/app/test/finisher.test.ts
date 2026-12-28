import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, FINISHER, dungeonOnly } from "@chessroyale/core";
import { CHAMPIONS } from "../src/characters/champions-all.ts";
import { beatAt, clipOf, msOf } from "../src/champion-tab/moves.ts";
import { FX_MS } from "../src/characters/champion-fx.tsx";
import { bodyHeight } from "../src/characters/body.ts";
import { GOD_KING_BOX } from "../src/characters/god-king.ts";
import { bossKitOf } from "../src/characters/kits.ts";
import { renderFrame } from "../src/characters/sprite.ts";
import { LAID_DEG, boardFrames, boardPlace, championScale, finisherPlan, kingAt, tipped, type Drawn, foughtHere, laidDown, takeFinisher, type FinisherKind } from "../src/finisher.ts";

/** The champion's finisher on a Boss Battle's end page (Eric, Dec 28): what each champion does and when. */
for (const [id, { ch }] of Object.entries(CHAMPIONS))
  describe(`${id}'s finisher`, () => {
    const plan = (kind: FinisherKind, still = false) => finisherPlan(ch, kind, still);
    const cues = (kind: FinisherKind, still = false) => plan(kind, still).beats.map((b) => b.frame.cue);
    it("drops from out of sight, lands, and is out of sight again as it ends; its frames fill it and its sounds are in order", () => {
      for (const kind of ["win", "fallen", "loss"] as const) {
        const p = plan(kind);
        expect(p.ms, kind).toBe(msOf(p.beats));
        expect([p.high(0), p.high(p.land), p.high(p.leave), p.high(p.ms)], kind).toEqual([1, 0, 0, 1]);
        for (let t = p.land; t < p.leave; t += 50) expect(p.high(t), `${kind} ${t}`).toBe(0);
        expect(p.land, kind).toBe(FINISHER.dropMs);
        expect(p.sounds.map((s) => s.at), kind).toEqual(p.sounds.map((s) => s.at).sort((a, b) => a - b));
        expect(p.sounds.every((s) => s.at >= p.land && s.at < p.ms), kind).toBe(true);
        expect(p.ms, kind).toBeLessThan(5000);
      }
    });
    it("a win: his own strike's three hits, with as long between them, all before he goes; the last one's thud is the boss's fall", () => {
      const p = plan("win");
      const own = clipOf(ch, "strike").fx!.at;
      expect(p.hits).toHaveLength(3);
      expect(p.hits.map((h) => h - p.hits[0]!)).toEqual(own.map((h) => h - own[0]!));
      expect(p.hits[0]!).toBeGreaterThanOrEqual(p.land + FINISHER.landMs);
      // (Each hit is on its own blow's frame, and its drawing is over before he leaps.)
      for (const h of p.hits) expect(beatAt(p.beats, h).beat.frame.cue).toBe("slash");
      expect(p.hits[2]! + FX_MS.strike).toBeLessThan(p.leave);
      expect(p.sounds.filter((s) => s.name === "gkHit" && s.at >= p.hits[2]!)).toEqual([]);
      expect(p.sounds.filter((s) => s.name === "gkSlash")).toHaveLength(3);
      expect([p.up, p.turned]).toEqual([null, null]);
    });
    it("a loss, or a boss already down: no blow; on a loss he turns to your pawn, helps it up, and turns back", () => {
      for (const kind of ["fallen", "loss"] as const) {
        expect(plan(kind).hits, kind).toEqual([]);
        expect(cues(kind), kind).not.toContain("slash");
        expect(plan(kind).sounds.some((s) => s.name === "gkSlash" || s.name === "gkHit"), kind).toBe(false);
      }
      const p = plan("loss");
      expect(p.turned!.from).toBeGreaterThanOrEqual(p.land);
      expect(p.up!).toBeGreaterThan(p.turned!.from);
      expect(p.up!).toBeLessThan(p.turned!.to);
      expect(p.turned!.to).toBeLessThan(p.leave);
      expect(plan("fallen").up).toBeNull();
    });
    it("reduced motion: never off the ground, faded in and out, one hit on a win and none on a loss", () => {
      for (const kind of ["win", "fallen", "loss"] as const) {
        const p = plan(kind, true);
        expect(p.ms, kind).toBe(msOf(p.beats));
        expect(p.hits, kind).toHaveLength(kind === "win" ? 1 : 0);
        expect([p.alpha(0), p.alpha(FINISHER.fadeMs), p.alpha(p.leave), p.alpha(p.ms)], kind).toEqual([0, 1, 1, 0]);
        for (let t = 0; t <= p.ms; t += 50) expect(p.high(t), `${kind} ${t}`).toBe(0);
        expect([p.up, p.turned], kind).toEqual([null, null]);
      }
    });
  });

describe("his size beside your pawn", () => {
  // (On the end page your pawn is drawn 3/4 as tall as the boss's body: end-screen.css, `--rd-q`.)
  const SCALE = 2;
  const beside = (name: string) => {
    const kit = bossKitOf({ name })!;
    const pawn = 0.75 * bodyHeight(kit.ch, kit.anims.idle ?? "idle") * SCALE;
    const own = (SCALE * GOD_KING_BOX.size) / pawn;
    return { own, drawn: (championScale(SCALE, pawn, GOD_KING_BOX.size) * GOD_KING_BOX.size) / pawn };
  };
  const drawn = BOSS_ROSTER.filter((b) => b.kit);
  it("never shorter than your pawn, never taller than beside Ginger, with every boss", () => {
    for (const { name } of drawn) {
      const { drawn: tall } = beside(name);
      expect(tall, name).toBeGreaterThanOrEqual(FINISHER.least - 1e-9);
      expect(tall, name).toBeLessThanOrEqual(FINISHER.most + 1e-9);
    }
  });
  it("the cap changes no ordinary Boss Battle: the most is the largest there, to 0.02; a dungeon's minions reach it", () => {
    const own = drawn.filter((b) => !dungeonOnly(b)).map(({ name }) => beside(name).own);
    expect(Math.max(...own)).toBeLessThan(FINISHER.most);
    expect(Math.max(...own)).toBeGreaterThan(FINISHER.most - 0.02);
    for (const { name } of drawn.filter((b) => b.minion)) expect(beside(name).drawn, name).toBeCloseTo(FINISHER.most);
  });
});

describe("your pawn knocked over", () => {
  it("lies on the line it stood on and inside the edge, whatever it wears or holds", () => {
    const a = (LAID_DEG * Math.PI) / 180;
    const pawn = { left: -40, right: 40, top: -110, bottom: -4 };
    for (const [name, drawn] of Object.entries({ bare: pawn, "a tall hat": { ...pawn, top: -160 }, "a long staff": { ...pawn, right: 85 } }))
      for (const edge of [60, 100, 400]) {
        const x = laidDown(drawn, edge);
        const [r, f] = [drawn.right, drawn.bottom];
        const corners = [drawn.left, r].flatMap((cx) => [drawn.top, f].map((cy) => [r + (cx - r) * Math.cos(a) - (cy - f) * Math.sin(a) + x, f + (cx - r) * Math.sin(a) + (cy - f) * Math.cos(a)]));
        expect(Math.max(...corners.map((c) => c[0]!)), `${name}, ${edge}: its right`).toBeLessThanOrEqual(edge + 1e-6);
        expect(Math.max(...corners.map((c) => c[1]!)), `${name}, ${edge}: its foot`).toBeCloseTo(f);
      }
  });
  it("turns as far as the page's style says", () => {
    expect(readFileSync(new URL("../src/components/finisher.css", import.meta.url), "utf8")).toContain(`rotate: ${LAID_DEG}deg;`);
  });
});

describe("which end page has a finisher", () => {
  it("the page the battle was fought on, once; never one opened later or reloaded", () => {
    const [here, later] = [{}, {}];
    foughtHere(here);
    expect(takeFinisher(here)).toBe(true);
    expect(takeFinisher(here)).toBe(false);
    expect(takeFinisher(later)).toBe(false);
  });
});

/** The winner's champion on a ranked 1 v 1's final board (Dec 28; docs/decisions/2026-12-28-finisher-1v1.md). */
describe("on a 1 v 1's board", () => {
  const { board } = FINISHER;
  const all = Array.from({ length: 64 }, (_, i) => ({ col: i % 8, row: i >> 3 }));
  for (const [id, { ch }] of Object.entries(CHAMPIONS))
    it(`${id}: whole on the board and beside the king wherever it is, whichever way the board is turned`, () => {
      const drawn: Drawn = { left: ch.w, right: 0, top: ch.h, bottom: 0 };
      for (const f of boardFrames(finisherPlan(ch, "win"))) {
        const r = renderFrame(ch, f);
        for (let y = 0; y < r.h; y++)
          for (let x = 0; x < r.w; x++)
            if (r.data[(y * r.w + x) * 4 + 3]) {
              drawn.left = Math.min(drawn.left, x);
              drawn.right = Math.max(drawn.right, x + 1);
              drawn.top = Math.min(drawn.top, y);
              drawn.bottom = Math.max(drawn.bottom, y + 1);
            }
      }
      const [fx, fy] = ch.foot;
      for (const king of all) {
        const { k, side, x, y } = boardPlace(ch.foot, drawn, king);
        const at = `king ${king.col},${king.row}`;
        // (As he's drawn he looks left: on the king's left he's turned about his feet.)
        const [left, right] = side === 1 ? [x - (fx - drawn.left) * k, x + (drawn.right - fx) * k] : [x - (drawn.right - fx) * k, x + (fx - drawn.left) * k];
        expect(left, at).toBeGreaterThanOrEqual(-1e-9);
        expect(right, at).toBeLessThanOrEqual(8 + 1e-9);
        expect(y - (fy - drawn.top) * k, at).toBeGreaterThanOrEqual(-1e-9);
        expect(y + (drawn.bottom - fy) * k, at).toBeLessThanOrEqual(8 + 1e-9);
        // On the side with more room, looking at the king, his feet about a square from its middle, on its line or (the top two ranks, for all he holds up to fit) under it.
        expect(side, at).toBe(king.col < 4 ? 1 : -1);
        expect((x - (king.col + 0.5)) * side, at).toBeGreaterThan(0.75);
        expect(Math.abs(x - (king.col + 0.5)), at).toBeLessThan(1.65);
        expect(y - (king.row + 1 - board.ground), at).toBeLessThan(1.65);
        if (king.row >= 2) expect(Math.abs(y - (king.row + 1 - board.ground)), at).toBeLessThan(0.65);
      }
    });
  it("the losing king's square, from both sides", () => {
    const fen = "4k3/8/8/8/8/8/8/6K1 w - - 0 1";
    expect([kingAt(fen, "b", "white"), kingAt(fen, "b", "black")]).toEqual([{ col: 4, row: 0 }, { col: 3, row: 7 }]);
    expect([kingAt(fen, "w", "white"), kingAt(fen, "w", "black")]).toEqual([{ col: 6, row: 7 }, { col: 1, row: 0 }]);
    expect(kingAt("8/8/8/8/8/8/8/8 w - - 0 1", "w", "white")).toBeNull();
  });
  it("the king falls flat and stays; a phone's end page never waits past `mostMs`, longer than any champion's part begun as late as it may be", () => {
    expect([tipped(0), tipped(board.tipMs), tipped(9_999)]).toEqual([0, 90, 90]);
    for (const [id, { ch }] of Object.entries(CHAMPIONS)) {
      const ms = finisherPlan(ch, "win").ms;
      expect(board.phoneAt + FINISHER.lateMs + ms, id).toBeLessThan(board.mostMs);
      expect(board.phoneAt + ms, id).toBeLessThanOrEqual(4_300);
    }
  });
});
