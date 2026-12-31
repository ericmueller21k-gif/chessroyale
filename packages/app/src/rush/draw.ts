import { FILES, RANKS, SQUARE, TICK_MS, type RushEvent, type Side, type Unit, type UnitKind } from "@chessroyale/chess/rush";
import { ACT_MS, BOLT_MS, EFFECTS, GOING_MS, HERO_DROP_MS, HERO_GOING_MS, HERO_LANDS, POINTS_MS, drawBolt, drawEffect, drawFigure, drawHero, drawPoints, drawWall, heroIn, isDrawn, type EffectId, type FigureLook, type FigureState } from "./figures/index.ts";
import { heroReady } from "./ready.ts";
import { IDLE_STEPS, reachOf, unitDef, upgradesOf } from "./rules.ts";
import { trickShows } from "./tricks.ts";
import type { Runner } from "./runner.ts";
import type { Winder } from "./controls.ts";

/** What a piece did lately, for how it's drawn: when it came, was last hurt, did its own move and was turned, and the state it's in (ms). */
interface Look {
  born: number;
  /** A hero has come down. */
  landed?: boolean;
  hurt: number;
  act: number;
  hop: number;
  turn: number;
  state: FigureState;
  since: number;
}
/** A piece that's gone, falling where it was. */
interface Fallen {
  kind: UnitKind;
  side: Side;
  x: number;
  y: number;
  up: boolean;
  at: number;
}
/** Something that happened, played once where it was: one of the figures' effects, points at the edge, the edge lit, a bolt between two. */
type Fx = { at: number; x: number; y: number; side: Side } & (
  | { kind: "effect"; id: EffectId; big?: number }
  | { kind: "points"; points: number }
  | { kind: "cross" }
  | { kind: "bolt"; x1: number; y1: number }
);
const CROSS_MS = 520;
const lasts = (f: Fx): number => (f.kind === "effect" ? EFFECTS[f.id].ms : f.kind === "points" ? POINTS_MS : f.kind === "bolt" ? BOLT_MS : CROSS_MS);
/** What a piece wears while something is on it (frozen is a look of its own). */
const WORN: Partial<Record<string, EffectId>> = { shielded: "shield", burning: "flame", stuck: "goo" };
const RINGS: Partial<Record<string, string>> = { slowed: "#6f9dff", hasted: "#ffe066", strong: "#ff9d2e" };

const GOLD = "#ffc83d";
const THEIRS = "#e2574c";
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const NEVER = -1e9;
/** The canvas reaches this far under your strip, so the ring of notches is whole. */
export const FOOT = 12;
/** Over their strip, up to the top of the screen: a hero coming down is whole (rush.css `.rb-canvas`). */
const HEAD = 51;
/** A figure's feet are this far under its middle, in squares. */
const FEET = 0.34;
/** Lightning's beat between two pieces it jumps to, ms. */
const JUMP_MS = 60;
/** A hop in the air, ms (the rules' steps). */
const HOP_MS = 8 * TICK_MS;
const heroId = (kind: UnitKind): string => kind.slice("hero:".length);

/**
 * The battle's one canvas: their arrow's strip, the board and your arrow's strip, with a margin all round so a figure at the edge is whole.
 * The squares are the page's own (rush.css). Drawn at the screen's rate, between the step before and this one; nothing is made per frame.
 */
export class Painter {
  private g: CanvasRenderingContext2D;
  private dpr = 1;
  private w = 0;
  private h = 0;
  /** The board's corner and square in the canvas, px of the page. */
  private bx = 0;
  private by = 0;
  sq = 40;
  private strip = 40;
  private looks = new Map<number, Look>();
  private fx: Fx[] = [];
  private fallen: Fallen[] = [];
  private wallHp = new Map<number, number>();
  private order: Unit[] = [];
  private aim: [number, number] = [3.5, 3.5];
  /** Your wind as it's shown: the notches it has, eased, and when the last one came. */
  private wound = 0;
  private notchAt = NEVER;
  private notches = 0;
  private refusedAt = NEVER;
  private shakeAt = NEVER;
  private shake = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
  }

  /** Reads the boxes the styles gave (the canvas over the field, the board in it). */
  fit(board: DOMRect): void {
    const at = this.canvas.getBoundingClientRect();
    // (The front door's column may be zoomed: the page's own px are the canvas's, the boxes are the window's.)
    const zoom = at.width / (this.canvas.offsetWidth || at.width || 1) || 1;
    this.dpr = Math.min(3, (window.devicePixelRatio || 1) * zoom);
    this.w = at.width / zoom;
    this.h = at.height / zoom;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.bx = (board.left - at.left) / zoom;
    this.by = (board.top - at.top) / zoom;
    this.sq = board.width / zoom / FILES;
    this.strip = this.h - FOOT - this.by - this.sq * RANKS;
  }

  private px = (x: number) => this.bx + (x / SQUARE) * this.sq;
  private py = (y: number) => this.by + (RANKS - y / SQUARE) * this.sq;

  hear(events: readonly RushEvent[], run: Runner, now: number): void {
    const at = now;
    const effect = (id: EffectId, x: number, y: number, side: Side = 0, big?: number, wait = 0) => this.add({ kind: "effect", id, x, y, side, big, at: at + wait });
    const of = (id: number) => run.battle.units.find((u) => u.id === id);
    for (const e of events) {
      if (e.e === "hurt") this.look(e.unit, now).hurt = now;
      else if (e.e === "hopped") {
        this.look(e.unit, now).hop = this.look(e.unit, now).act = now;
        const u = of(e.unit);
        if (u) effect("dust", u.x, u.y);
      } else if (e.e === "turned") {
        this.look(e.unit, now).turn = now;
        const u = of(e.unit);
        if (u) effect("turn", u.x, u.y);
      } else if (e.e === "bumped") effect("dust", e.x, e.y);
      else if (e.e === "stomped") {
        this.look(e.unit, now).act = now;
        effect("stomp", e.x, e.y);
      } else if (e.e === "burst") {
        this.shakeAt = now;
        effect("burst", e.x, e.y);
      } else if (e.e === "gone") {
        this.looks.delete(e.unit);
        if (e.why !== "burst") this.fallen.push({ kind: e.kind, side: e.side, x: e.x, y: e.y, up: e.side === 0, at: now });
        if (e.why === "beaten") effect("puff", e.x, e.y);
      } else if (e.e === "acted") {
        this.look(e.unit, now).act = now;
        for (const s of trickShows(e, events, run.battle)) effect(s.id, s.x, s.y, s.side, s.big);
        // Lightning leaves him for the first piece it strikes.
        const [him, zap] = [of(e.unit), e.trick.some((t) => t.do === "zapSame") && events.find((z) => z.e === "zapped" && z.by === null && z.side === e.side)];
        if (him && zap && zap.e === "zapped") this.add({ kind: "bolt", x: him.x, y: him.y, x1: zap.units[0]!.x, y1: zap.units[0]!.y, side: e.side, at });
      } else if (e.e === "zapped") {
        if (e.by !== null) this.look(e.by, now).act = now;
        // The lightning jumps from piece to piece, a beat for each jump.
        e.units.forEach((u, i) => {
          const wait = Math.min(i, 6) * JUMP_MS;
          effect("zap", u.x, u.y, e.side, undefined, wait);
          const from = e.units.find((v) => v.id === u.from);
          if (from) this.add({ kind: "bolt", x: from.x, y: from.y, x1: u.x, y1: u.y, side: e.side, at: at + wait });
        });
      } else if (e.e === "crossed") {
        this.looks.delete(e.unit);
        const y = e.side === 0 ? RANKS * SQUARE : 0;
        this.add({ kind: "cross", x: e.x, y, side: e.side, at });
        this.add({ kind: "points", points: e.points, x: Math.max(700, Math.min(FILES * SQUARE - 700, e.x)), y: e.side === 0 ? y - 500 : 500, side: e.side, at });
      } else if (e.e === "wound") {
        if (e.by) this.look(e.by, now).act = now;
        const u = of(e.unit);
        if (u) effect("wound", u.x, u.y);
      } else if (e.e === "refused" && e.side === 0) this.refusedAt = now;
    }
  }
  private add(f: Fx): void {
    if (this.fx.length > 120) this.fx.shift();
    this.fx.push(f);
  }
  private look(id: number, now: number): Look {
    let l = this.looks.get(id);
    if (!l) this.looks.set(id, (l = { born: now, hurt: NEVER, act: NEVER, hop: NEVER, turn: NEVER, state: "walk", since: now }));
    return l;
  }

  draw(run: Runner, winder: Winder, aim: number, now: number, ms: number): void {
    const { g } = this;
    const b = run.battle;
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    this.shake = now >= this.shakeAt && now - this.shakeAt < 180 ? Math.sin(now / 11) * 2.5 * (1 - (now - this.shakeAt) / 180) : 0;
    g.translate(this.shake, 0);

    // The arrows glide to their files: yours almost at once, theirs as they are.
    const glide = 1 - Math.exp(-ms / 28);
    this.aim[0] += (aim + 0.5 - this.aim[0]) * glide;
    this.aim[1] += (b.sides[1].aim + 0.5 - this.aim[1]) * (1 - Math.exp(-ms / 60));

    this.file(run, winder, now, ms);

    // The pieces, the far ones first.
    this.order.length = 0;
    for (const u of b.units) this.order.push(u);
    this.order.sort((p, q) => q.y - p.y || p.id - q.id);
    // (The arrows first: a tall piece on the first rank stands before them.)
    this.arrow(1, now);
    this.arrow(0, now);
    this.effects(now, true);
    let falling = 0;
    for (const f of this.fallen) {
      if (now - f.at >= (isDrawn(f.kind) ? GOING_MS : HERO_GOING_MS)) continue;
      this.fallen[falling++] = f;
      this.figure(f.kind, f.side, "going", now - f.at, this.px(f.x), this.py(f.y) + this.sq * FEET, f.up, 0, 0, 1, 1);
    }
    this.fallen.length = falling;
    let walls = b.walls.length ? [...b.walls].sort((p, q) => q.y - p.y) : [];
    const before = (y: number) => {
      while (walls.length && walls[0]!.y >= y) {
        const w = walls[0]!;
        walls = walls.slice(1);
        const whole = this.wallHp.get(w.id) ?? w.hp;
        this.wallHp.set(w.id, whole);
        this.raw(() => {
          for (let f = 0; f < FILES; f++) drawWall(this.g, { side: w.side, px: this.sq * this.dpr, x: this.px(f * SQUARE + 500) * this.dpr, y: (this.py(w.y) + this.sq * 0.2) * this.dpr, worn: 1 - w.hp / whole });
        });
      }
    };
    for (const u of this.order) {
      before(u.y);
      this.unit(run, u, now);
    }
    before(-SQUARE);

    this.effects(now, false);
  }

  /** Your arrow's file, lit, with how far the wind in your hand would carry the piece. */
  private file(run: Runner, winder: Winder, now: number, ms: number): void {
    const { g, sq } = this;
    const x = this.bx + (this.aim[0] - 0.5) * sq;
    const bottom = this.by + RANKS * sq;
    g.fillStyle = "rgba(255, 200, 61, 0.13)";
    g.fillRect(x, this.by, sq, RANKS * sq);
    const w = run.battle.sides[0].winding;
    if (!w || w.waits !== undefined || !winder.press) {
      this.wound = 0;
      this.notches = 0;
      return;
    }
    if (w.notches !== this.notches) {
      this.notches = w.notches;
      this.notchAt = now;
    }
    this.wound += (w.notches - this.wound) * (1 - Math.exp(-ms / 45));
    const [low, part] = [Math.floor(this.wound), this.wound % 1];
    const from = low ? reachOf(run.battle, w.piece, low) : 0;
    const reach = part > 0.01 ? from + (reachOf(run.battle, w.piece, low + 1) - from) * part : from;
    const top = bottom - reach * sq;
    const over = reach >= RANKS - 0.02;
    g.fillStyle = over ? "rgba(255, 200, 61, 0.42)" : "rgba(255, 200, 61, 0.3)";
    g.fillRect(x, top, sq, reach * sq);
    // Chevrons running up it.
    g.save();
    g.beginPath();
    g.rect(x, top, sq, reach * sq);
    g.clip();
    g.strokeStyle = "rgba(120, 66, 0, 0.45)";
    g.lineWidth = Math.max(2, sq * 0.07);
    g.lineJoin = "round";
    g.beginPath();
    const gap = sq * 0.5;
    for (let y = bottom + gap - ((now / 6) % gap); y > top - gap; y -= gap) {
      g.moveTo(x + sq * 0.28, y);
      g.lineTo(x + sq * 0.5, y - sq * 0.2);
      g.lineTo(x + sq * 0.72, y);
    }
    g.stroke();
    g.restore();
    // Where it would stop: a line that jumps with each notch.
    const kick = Math.max(0, 1 - (now - this.notchAt) / 160);
    g.fillStyle = over ? "#fff3c4" : GOLD;
    g.fillRect(x - kick * 3, top - 2 - kick * 1.5, sq + kick * 6, 4 + kick * 3);
  }

  private unit(run: Runner, u: Unit, now: number): void {
    const { g, sq } = this;
    const was = run.was.get(u.id);
    const k = run.part;
    const ux = was ? was.x + (u.x - was.x) * k : u.x;
    const uy = was ? was.y + (u.y - was.y) * k : u.y;
    const l = this.look(u.id, now);
    const hidden = u.on.some((o) => o.effect === "hidden");
    if (hidden && u.side === 1) return;
    const frozen = u.on.some((o) => o.effect === "frozen");
    const x = this.px(ux);
    const hop = (now - l.hop) / HOP_MS;
    const born = Math.min(1, (now - l.born) / 190);
    // (One just sent leaps off its arrow's strip onto the board.)
    const home = u.side === 0 ? uy : RANKS * SQUARE - uy;
    const leap = born < 1 && home < SQUARE ? (1 - easeOut(born)) * sq * 0.75 * (u.side === 0 ? 1 : -1) : 0;
    const y = this.py(uy) + sq * FEET + leap - (hop < 1 ? Math.sin(hop * Math.PI) * sq * 0.65 : 0);

    const state: FigureState =
      now - l.act < ACT_MS ? "act" : u.wind <= 0 ? "stopped" : now - l.hurt < 180 ? "hurt" : u.against !== undefined || u.on.some((o) => o.effect === "shoved") ? "push" : u.resting ? "stopped" : "walk";
    if (state !== l.state) ((l.state = state), (l.since = now));
    const steel = upgradesOf(run.battle, u.side, u.kind);
    const look: FigureLook | undefined = frozen ? "frozen" : now - l.hurt < 70 ? "flash" : steel > 1 ? "gold" : steel ? "steel" : undefined;

    // Out of wind it's paler, and blinks before it goes.
    let alpha = hidden ? 0.35 : 1;
    if (u.wind <= 0) {
      const left = 1 - u.idle / IDLE_STEPS;
      alpha *= left < 0.35 ? 0.3 + 0.5 * Math.abs(Math.sin(now / 110)) : 0.8;
    }
    const big = isDrawn(u.kind) ? 1 : 1.6;
    // It lands on the board with a bounce, and spins as it's turned.
    const spin = Math.min(1, (now - l.turn) / 300);
    const grow = born < 1 ? 0.72 + 0.28 * easeOut(born) + Math.sin(born * Math.PI) * 0.16 : 1;
    const up = (u.dir === 1) !== (spin < 1 && Math.cos(spin * Math.PI * 3) < 0);
    const hero = !isDrawn(u.kind);
    const drop = hero && now - l.born < HERO_DROP_MS;
    // A hero comes down from the sky: the ground shakes where he lands.
    if (drop && !l.landed && now - l.born >= HERO_LANDS) {
      l.landed = true;
      this.shakeAt = now;
      this.add({ kind: "effect", id: "stomp", x: ux, y: uy, side: u.side, big: 1.3, at: now });
    }
    this.wears(u, x, y, big, now, true);
    // (Slowed, hasted or strong: a ring on the ground behind its feet.)
    for (const o of u.on) {
      const ring = RINGS[o.effect];
      if (!ring) continue;
      g.strokeStyle = ring;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, sq * big * 0.4, sq * big * 0.18, 0, 0, 7);
      g.stroke();
    }
    const t = frozen ? 0 : drop ? now - l.born : now - l.since + (state === "walk" ? (u.id % 6) * 85 : 0);
    this.figure(u.kind, u.side, drop ? "drop" : state, t, x, y - (drop ? leap : 0), up, u.dx, u.wind * TICK_MS, drop ? 1 : grow, alpha, look);

    const size = sq * big;
    // Turned back: an arrow says it's walking home.
    if ((u.side === 0) === u.dir < 0 && u.wind > 0) {
      const [cy, d] = [this.py(uy) - u.dir * size * 0.58, u.dir * sq * 0.09];
      for (const [color, wide] of [["#000", 5], [u.side ? GOLD : "#ff8d80", 2.5]] as const) {
        g.strokeStyle = color;
        g.lineWidth = wide;
        g.beginPath();
        g.moveTo(x - sq * 0.14, cy + d);
        g.lineTo(x, cy - d);
        g.lineTo(x + sq * 0.14, cy + d);
        g.stroke();
      }
    }
    this.wears(u, x, y, big, now, false);
    if (u.hp < u.maxHp) {
      const [bw, top] = [size * 0.56, y + 2];
      g.fillStyle = "rgba(0,0,0,0.7)";
      g.fillRect(x - bw / 2 - 1, top - 1, bw + 2, 5);
      g.fillStyle = u.side ? THEIRS : "#58c46a";
      g.fillRect(x - bw / 2, top, bw * Math.max(0, u.hp / u.maxHp), 3);
    }
  }

  /** The shield, flames or goo a piece wears. */
  private wears(u: Unit, x: number, y: number, big: number, now: number, under: boolean): void {
    for (const o of u.on) {
      const id = WORN[o.effect];
      if (id && EFFECTS[id].under === under) this.raw(() => drawEffect(this.g, { id, t: now, px: this.sq * this.dpr, x: x * this.dpr, y: y * this.dpr, side: u.side, big }));
    }
  }
  /** Draws in the screen's own pixels: the figures copy their pictures to whole ones. */
  private raw(draw: () => void): void {
    this.g.setTransform(1, 0, 0, 1, Math.round(this.shake * this.dpr), 0);
    draw();
    this.g.setTransform(this.dpr, 0, 0, this.dpr, this.shake * this.dpr, 0);
  }
  /** One figure, its feet at (x, y) of the page's px. A hero whose own drawing isn't here is a big king. */
  private figure(kind: UnitKind, side: Side, state: FigureState | "drop", t: number, x: number, y: number, up: boolean, dx: -1 | 0 | 1, wind: number, scale: number, alpha: number, look?: FigureLook): void {
    const at = { side, t, x: x * this.dpr, y: y * this.dpr, alpha };
    const px = this.sq * this.dpr * scale;
    this.raw(() => {
      if (!isDrawn(kind) && heroIn(heroId(kind))) drawHero(this.g, { ...at, id: heroId(kind), state: heroReady(heroId(kind)) || state === "drop" || state === "going" ? state : "stopped", px, look: look === "frozen" || look === "flash" ? look : undefined });
      else drawFigure(this.g, { ...at, kind: isDrawn(kind) ? kind : "king", state: state === "drop" ? "walk" : state, px: isDrawn(kind) ? px : px * 1.6, up, dx, wind, look });
    });
  }

  /** An arrow in its strip; while its side winds, the piece stands on it with its notches round it. */
  private arrow(side: Side, now: number): void {
    const { g, sq } = this;
    const run = this.run!;
    const s = run.battle.sides[side];
    const mine = side === 0;
    const x = this.bx + this.aim[side] * sq;
    const room = mine ? this.strip : this.by - HEAD;
    const y = mine ? this.by + RANKS * sq + room / 2 : HEAD + room / 2;
    const w = s.winding;
    const winding = !!w && w.waits === undefined && (!mine || !!this.winder!.press);
    const refused = mine && now - this.refusedAt < 260 ? Math.sin(now / 14) * 4 : 0;
    const r = Math.min(room * 0.42, sq * 0.42);
    const point = mine ? -1 : 1;
    // One let go that waits for room stands under its own file, fully drawn, till it sets off.
    if (w?.waits !== undefined) {
      const size = Math.min(room * 0.92, sq);
      this.figure(w.piece, side, "walk", 0, this.bx + (w.waits + 0.5) * sq, y + size * 0.36, mine, 0, w.notches * unitDef(run.battle, side, w.piece).windPerNotch * TICK_MS, size / sq, 1);
      if (Math.abs(this.aim[side] - w.waits - 0.5) < 0.6) return;
    }
    if (!winding) {
      g.fillStyle = refused ? THEIRS : mine ? GOLD : THEIRS;
      g.strokeStyle = "rgba(0,0,0,0.6)";
      g.lineWidth = 2;
      g.lineJoin = "round";
      const bob = mine ? Math.sin(now / 260) * 1.2 : 0;
      g.beginPath();
      g.moveTo(x + refused, y + point * (r + bob));
      g.lineTo(x + refused + r * 1.15, y - point * r * 0.7 + point * bob);
      g.lineTo(x + refused, y - point * r * 0.25 + point * bob);
      g.lineTo(x + refused - r * 1.15, y - point * r * 0.7 + point * bob);
      g.closePath();
      g.stroke();
      g.fill();
      return;
    }
    const d = unitDef(run.battle, side, w.piece);
    // Tighter and tighter: it trembles more with each notch, and jumps as one clicks in.
    const tight = w.notches / d.notches;
    const kick = mine ? Math.max(0, 1 - (now - this.notchAt) / 150) : 0;
    const shiver = mine ? Math.sin(now / 13) * tight * 1.6 : 0;
    const size = Math.min(room * 0.92, sq);
    this.figure(w.piece, side, "walk", 0, x + shiver, y + size * 0.36, mine, 0, w.notches * d.windPerNotch * TICK_MS, (size / sq) * (1 + kick * 0.18), 1);
    if (!mine) return;
    // Its notches, a ring of them.
    const ring = room * 0.5 + 2;
    g.lineWidth = Math.max(4, sq * 0.11);
    g.lineCap = "butt";
    const each = (Math.PI * 2) / d.notches;
    for (let i = 0; i < d.notches; i++) {
      const from = -Math.PI / 2 + i * each + 0.07;
      const on = i < w.notches;
      g.strokeStyle = "rgba(0,0,0,0.55)";
      g.lineWidth += 2;
      g.beginPath();
      g.arc(x, y, ring, from - 0.02, from + each - 0.12);
      g.stroke();
      g.lineWidth -= 2;
      g.strokeStyle = !on ? "rgba(255,255,255,0.22)" : i === w.notches - 1 && kick ? "#fff3c4" : w.notches === d.notches ? "#ffe08a" : GOLD;
      g.beginPath();
      g.arc(x, y, ring, from, from + each - 0.14);
      g.stroke();
    }
  }

  /** What just happened: what lies on the ground under the pieces, the rest over them. */
  private effects(now: number, under: boolean): void {
    const { g, sq, dpr } = this;
    // (Rings and dust end at the board's own edge.)
    g.save();
    g.beginPath();
    g.rect(this.bx, this.by, sq * FILES, sq * RANKS);
    g.clip();
    let kept = 0;
    for (const f of this.fx) {
      if (now - f.at >= lasts(f)) continue;
      this.fx[kept++] = f;
      const t = now - f.at;
      if (t < 0 || (f.kind === "effect" && EFFECTS[f.id].under) !== under) continue;
      const [x, y] = [this.px(f.x), this.py(f.y) + (f.kind === "effect" || f.kind === "bolt" ? sq * FEET : 0)];
      if (f.kind === "cross") {
        const out = easeOut(t / CROSS_MS);
        g.fillStyle = f.side === 0 ? GOLD : THEIRS;
        g.globalAlpha = (1 - t / CROSS_MS) * 0.8;
        g.fillRect(x - sq * (0.5 + out * 1.6), y - 4, sq * (1 + out * 3.2), 8);
        g.globalAlpha = 1;
        continue;
      }
      this.raw(() => {
        const at = { t, px: sq * dpr, x: x * dpr, y: y * dpr };
        if (f.kind === "effect") drawEffect(g, { ...at, id: f.id, side: f.side, big: f.big });
        else if (f.kind === "points") drawPoints(g, { ...at, points: f.points, side: f.side, down: f.side === 0 });
        else drawBolt(g, { t, px: sq * dpr, x0: at.x, y0: at.y, x1: this.px(f.x1) * dpr, y1: (this.py(f.y1) + sq * FEET) * dpr });
      });
    }
    this.fx.length = kept;
    g.restore();
  }

  /** The battle it draws (the arrows read it). */
  private run: Runner | null = null;
  private winder: Winder | null = null;
  use(run: Runner, winder: Winder): void {
    this.run = run;
    this.winder = winder;
    this.looks.clear();
    this.fx.length = 0;
    this.fallen.length = 0;
    this.wallHp.clear();
  }
}
