import { FILES, RANKS, SQUARE, TICK_MS, type RushEvent, type Side, type Unit, type UnitKind } from "@chessroyale/chess/rush";
import { ACT_MS, GOING_MS, drawFigure, isDrawn, type Drawn, type FigureLook, type FigureState } from "./figures/index.ts";
import { IDLE_STEPS, reachOf, unitDef } from "./rules.ts";
import type { Runner } from "./runner.ts";
import type { Winder } from "./controls.ts";

/** What a piece did lately, for how it's drawn: when it came, was last hurt, did its own move and was turned, and the state it's in (ms). */
interface Look {
  born: number;
  hurt: number;
  act: number;
  hop: number;
  turn: number;
  state: FigureState;
  since: number;
}
/** A piece that's gone, falling where it was. */
interface Fallen {
  kind: Drawn;
  side: Side;
  x: number;
  y: number;
  up: boolean;
  at: number;
}
type Fx = { kind: "ring" | "burst" | "zap" | "puff" | "points" | "cross"; x: number; y: number; at: number; ms: number; text?: string; side?: Side; color?: string };

const GOLD = "#ffc83d";
const THEIRS = "#e2574c";
const easeOut = (t: number) => 1 - (1 - t) ** 3;
const NEVER = -1e9;
/** The canvas reaches this far under your strip, so the ring of notches is whole. */
export const FOOT = 12;
/** A figure's feet are this far under its middle, in squares. */
const FEET = 0.34;
/** A hop in the air, ms (the rules' steps). */
const HOP_MS = 8 * TICK_MS;
/** What a kind is drawn as (a hero as a big king, until his own drawing is here), and how big. */
const drawnAs = (kind: UnitKind): Drawn => (isDrawn(kind) ? kind : "king");
const bigness = (kind: UnitKind): number => (isDrawn(kind) ? 1 : 1.6);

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
    for (const e of events) {
      if (e.e === "hurt") this.look(e.unit, now).hurt = now;
      else if (e.e === "hopped") this.look(e.unit, now).hop = this.look(e.unit, now).act = now;
      else if (e.e === "turned") this.look(e.unit, now).turn = now;
      else if (e.e === "bumped") this.add({ kind: "puff", x: e.x, y: e.y, at: now, ms: 260 });
      else if (e.e === "stomped") {
        this.look(e.unit, now).act = now;
        this.add({ kind: "ring", x: e.x, y: e.y, at: now, ms: 460, color: "#fff" });
      } else if (e.e === "burst") ((this.shakeAt = now), this.add({ kind: "burst", x: e.x, y: e.y, at: now, ms: 520 }));
      else if (e.e === "gone") {
        this.looks.delete(e.unit);
        if (e.why !== "burst") this.fallen.push({ kind: drawnAs(e.kind), side: e.side, x: e.x, y: e.y, up: e.side === 0, at: now });
        this.add({ kind: e.why === "zapped" ? "zap" : e.why === "burst" ? "burst" : "puff", x: e.x, y: e.y, at: now, ms: 420 });
      } else if (e.e === "crossed") {
        this.looks.delete(e.unit);
        const y = e.side === 0 ? RANKS * SQUARE : 0;
        this.add({ kind: "cross", x: e.x, y, at: now, ms: 520, side: e.side });
        this.add({ kind: "points", x: e.x, y: e.side === 0 ? y - 300 : 300, at: now, ms: 1100, side: e.side, text: `+${e.points}` });
      } else if (e.e === "wound") {
        const u = run.battle.units.find((v) => v.id === e.unit);
        this.look(e.by, now).act = now;
        if (u) this.add({ kind: "ring", x: u.x, y: u.y, at: now, ms: 360, color: GOLD });
      } else if (e.e === "refused" && e.side === 0) this.refusedAt = now;
    }
  }
  private add(f: Fx): void {
    if (this.fx.length > 60) this.fx.shift();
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
    this.shake = now - this.shakeAt < 180 ? Math.sin(now / 11) * 2.5 * (1 - (now - this.shakeAt) / 180) : 0;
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
    let falling = 0;
    for (const f of this.fallen) {
      if (now - f.at >= GOING_MS) continue;
      this.fallen[falling++] = f;
      this.figure(f.kind, f.side, "going", now - f.at, this.px(f.x), this.py(f.y) + this.sq * FEET, f.up, 0, 0, 1, 1);
    }
    this.fallen.length = falling;
    for (const u of this.order) this.unit(run, u, now);

    this.arrow(1, now);
    this.arrow(0, now);
    this.effects(now);
  }

  /** Your arrow's file, lit, with how far the wind in your hand would carry the piece. */
  private file(run: Runner, winder: Winder, now: number, ms: number): void {
    const { g, sq } = this;
    const x = this.bx + (this.aim[0] - 0.5) * sq;
    const bottom = this.by + RANKS * sq;
    g.fillStyle = "rgba(255, 200, 61, 0.13)";
    g.fillRect(x, this.by, sq, RANKS * sq);
    const w = run.battle.sides[0].winding;
    if (!w || !winder.press) {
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
    const look: FigureLook | undefined = frozen ? "frozen" : now - l.hurt < 70 ? "flash" : undefined;

    // Out of wind it's paler, and blinks before it goes.
    let alpha = hidden ? 0.35 : 1;
    if (u.wind <= 0) {
      const left = 1 - u.idle / IDLE_STEPS;
      alpha *= left < 0.35 ? 0.3 + 0.5 * Math.abs(Math.sin(now / 110)) : 0.8;
    }
    const big = bigness(u.kind);
    // It lands on the board with a bounce, and spins as it's turned.
    const spin = Math.min(1, (now - l.turn) / 300);
    const grow = born < 1 ? 0.72 + 0.28 * easeOut(born) + Math.sin(born * Math.PI) * 0.16 : 1;
    const up = (u.dir === 1) !== (spin < 1 && Math.cos(spin * Math.PI * 3) < 0);
    this.figure(drawnAs(u.kind), u.side, state, frozen ? 0 : now - l.since + (state === "walk" ? (u.id % 6) * 85 : 0), x, y, up, u.dx, u.wind * TICK_MS, big * grow, alpha, look);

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
    for (const o of u.on) this.status(o.effect, x, this.py(uy), size, now);
    if (u.hp < u.maxHp) {
      const [bw, top] = [size * 0.56, y + 2];
      g.fillStyle = "rgba(0,0,0,0.7)";
      g.fillRect(x - bw / 2 - 1, top - 1, bw + 2, 5);
      g.fillStyle = u.side ? THEIRS : "#58c46a";
      g.fillRect(x - bw / 2, top, bw * Math.max(0, u.hp / u.maxHp), 3);
    }
  }

  /** One figure, its feet at (x, y) of the page's px. The pictures are copied to whole pixels of the screen, so the canvas's own scale is off. */
  private figure(kind: Drawn, side: Side, state: FigureState, t: number, x: number, y: number, up: boolean, dx: -1 | 0 | 1, wind: number, scale: number, alpha: number, look?: FigureLook): void {
    const { g, dpr } = this;
    g.setTransform(1, 0, 0, 1, this.shake * dpr, 0);
    drawFigure(g, { kind, side, state, t, px: this.sq * dpr * scale, x: x * dpr, y: y * dpr, up, dx, wind, look, alpha });
    g.setTransform(dpr, 0, 0, dpr, this.shake * dpr, 0);
  }

  private status(effect: string, x: number, y: number, size: number, now: number): void {
    const { g } = this;
    const color = { slowed: "#8fb7ff", hasted: "#ffe066", shielded: "#ffffff", stuck: "#b98a5a", strong: "#ffb03a", burning: "#ff6a2b" }[effect];
    if (!color) return;
    g.strokeStyle = color;
    g.lineWidth = 2;
    g.beginPath();
    g.arc(x, y, size * (0.48 + 0.02 * Math.sin(now / 120)), 0, 7);
    g.stroke();
  }

  /** An arrow in its strip; while its side winds, the piece stands on it with its notches round it. */
  private arrow(side: Side, now: number): void {
    const { g, sq } = this;
    const run = this.run!;
    const s = run.battle.sides[side];
    const mine = side === 0;
    const x = this.bx + this.aim[side] * sq;
    const room = mine ? this.strip : this.by;
    const y = mine ? this.by + RANKS * sq + room / 2 : room / 2;
    const w = s.winding;
    const winding = !!w && (!mine || !!this.winder!.press);
    const refused = mine && now - this.refusedAt < 260 ? Math.sin(now / 14) * 4 : 0;
    const r = Math.min(room * 0.42, sq * 0.42);
    const point = mine ? -1 : 1;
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

  private effects(now: number): void {
    const { g, sq } = this;
    let kept = 0;
    // (Rings and dust end at the board's own edge; the points may rise past it.)
    const onBoard = () => {
      g.save();
      g.beginPath();
      g.rect(this.bx, this.by, sq * FILES, sq * RANKS);
      g.clip();
    };
    for (const f of this.fx) {
      const t = (now - f.at) / f.ms;
      if (t >= 1) continue;
      this.fx[kept++] = f;
      const x = this.px(f.x);
      const y = this.py(f.y);
      const out = easeOut(t);
      g.globalAlpha = 1 - t;
      if (f.kind === "points") {
        g.globalAlpha = Math.min(1, (1 - t) * 2.5);
        g.font = `900 ${Math.round(sq * (0.62 + 0.2 * Math.sin(Math.min(1, t * 4) * Math.PI)))}px "Archivo Black", Archivo, sans-serif`;
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.lineWidth = 5;
        g.lineJoin = "round";
        g.strokeStyle = "rgba(0,0,0,0.75)";
        const to = y + (f.side === 0 ? 1 : -1) * out * sq * 0.9;
        const tx = Math.max(this.bx + sq * 0.45, Math.min(this.bx + sq * (FILES - 0.45), x));
        g.strokeText(f.text!, tx, to);
        g.fillStyle = f.side === 0 ? GOLD : "#ff8d80";
        g.fillText(f.text!, tx, to);
      } else if (f.kind === "cross") {
        g.fillStyle = f.side === 0 ? GOLD : THEIRS;
        g.globalAlpha = (1 - t) * 0.75;
        const half = sq * (0.5 + out * 1.6);
        g.fillRect(Math.max(this.bx, x - half), y - 3, Math.min(this.bx + FILES * sq, x + half) - Math.max(this.bx, x - half), 6);
      } else if (f.kind === "puff") {
        onBoard();
        g.fillStyle = "#fff6e0";
        for (let i = 0; i < 5; i++) {
          const a = i * 1.257 + f.at;
          g.beginPath();
          g.arc(x + Math.cos(a) * out * sq * 0.42, y + Math.sin(a) * out * sq * 0.34, sq * 0.09 * (1 - t) + 1, 0, 7);
          g.fill();
        }
        g.restore();
      } else {
        onBoard();
        const big = f.kind === "burst" ? 1.5 : 0.8;
        g.lineWidth = Math.max(2, sq * 0.16 * (1 - t));
        g.strokeStyle = f.kind === "burst" ? "#ff9a3a" : f.kind === "zap" ? "#7fe3ff" : f.color!;
        g.beginPath();
        g.arc(x, y, sq * (0.25 + big * out), 0, 7);
        g.stroke();
        if (f.kind === "burst") {
          g.fillStyle = "rgba(255, 224, 138, 0.6)";
          g.beginPath();
          g.arc(x, y, sq * 0.9 * (1 - t), 0, 7);
          g.fill();
        }
        g.restore();
      }
    }
    this.fx.length = kept;
    g.globalAlpha = 1;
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
  }
}
