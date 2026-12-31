import { FILES, RANKS, SQUARE, type CardDef, type PieceId, type RushEvent, type Side, type Unit, type UnitKind } from "@chessroyale/chess/rush";
import { ACT_MS, BOLT_MS, CRY_MS, EFFECTS, GOING_MS, HERO_DROP_MS, HERO_GOING_MS, HERO_LANDS, POINTS_MS, WALK_MS, WOKEN_MS, crankAt, drawBolt, drawEffect, drawFigure, drawHero, drawPoints, drawWall, heroIn, isDrawn, type EffectId, type FigureLook, type FigureState } from "./figures/index.ts";
import { Stage, type View } from "./champ-fx/stage.ts";
import { EASE_MS, GAITS, LEAP_MS, coilOf, PIECE_SIZE, STAGGER, Sharpness, TIRED_STEPS, reachesOf, recoil, squash, stanceOf, type Met } from "./feel.ts";
import { heroReady } from "./ready.ts";
import { STEP_MS, unitDef, upgradesOf } from "./rules.ts";
import { trickShows } from "./tricks.ts";
import type { Runner } from "./runner.ts";

/** What a piece did lately, for how it's drawn: when it came, was last hurt, did its own move and was turned, and the state it's in (ms). */
interface Look {
  born: number;
  /** It leaps onto the board from its side's arrow. */
  leaps?: boolean;
  /** A hero has come down. */
  landed?: boolean;
  /** Where it's drawn, a little behind the rules, and how far it has walked, in squares. */
  x: number;
  y: number;
  went: number;
  side: Side;
  /** In a line, which side of its file it stands on (-1, 0, 1), and how far it is over there now. */
  stands: number;
  aside: number;
  hurt: number;
  /** Worn down a little by what it pushes against. */
  worn: number;
  /** It ran into something, or came down: how hard (0 to 1), and which way that knocks it (1: up the board). */
  struck: number;
  blow: number;
  back: number;
  act: number;
  /** A hand has just wound it; or it's the hand, winding `friend`. */
  woken: number;
  cranks: number;
  friend: number;
  hop: number;
  hopMs: number;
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
  /** Knocked that way as it falls (1: up the board). */
  back: number;
}
/** A piece that's across, on its way out over the edge. */
interface Leaving extends Fallen {
  own: boolean;
}
const LEAVE_MS = 340;
/** Something that happened, played once where it was: one of the figures' effects, points at the edge, the edge lit, a bolt between two. */
type Fx = { at: number; x: number; y: number; side: Side } & (
  | { kind: "effect"; id: EffectId; big?: number }
  | { kind: "points"; points: number }
  | { kind: "cross"; big: number }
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
/** The canvas reaches this far under your strip, so what stands in it is whole. */
export const FOOT = 12;
/** Over their strip, up to the top of the screen: a hero coming down is whole (rush.css `.rb-canvas`). */
const HEAD = 51;
/** A figure's feet are this far under its middle, in squares. */
const FEET = 0.34;
/** Lightning's beat between two pieces it jumps to, ms. */
const JUMP_MS = 60;
/** A king is this many steps into his stomp as the rules land it: his feet and the ring come down together. */
const STOMP_STEPS = 4;
/** Where a walking piece is in its walk's frames (`TIMES.walk`), by the way it has come. */
const walkMs = (kind: PieceId | "tiny", went: number): number => ((went / GAITS[kind].stride) % 1) * WALK_MS;
/** (Kept from battle to battle, while the page is open.) */
const sharpness = new Sharpness();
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
  private leaving: Leaving[] = [];
  /** The card you're aiming, shown on the squares it reaches. */
  card: { def: CardDef; ok: boolean } | null = null;
  /** How long this frame was. */
  private ms = 0;
  /** How far to the side each piece that waits in a strip stands, eased: they step up as the first one goes. */
  private stood = new WeakMap<object, number>();
  private wallHp = new Map<number, number>();
  private order: Unit[] = [];
  private aim: [number, number] = [3.5, 3.5];
  private refusedAt = NEVER;
  private shakeAt = NEVER;
  private shake = 0;
  /** The champions, and all they throw, lay down and build. */
  private stage = new Stage();

  constructor(private canvas: HTMLCanvasElement) {
    this.g = canvas.getContext("2d")!;
  }

  /** Reads the boxes the styles gave (the canvas over the field, the board in it). */
  fit(board: DOMRect): void {
    const at = this.canvas.getBoundingClientRect();
    // (The front door's column may be zoomed: the page's own px are the canvas's, the boxes are the window's.)
    const zoom = at.width / (this.canvas.offsetWidth || at.width || 1) || 1;
    this.dpr = Math.min(sharpness.most, (window.devicePixelRatio || 1) * zoom);
    this.w = at.width / zoom;
    this.h = at.height / zoom;
    this.canvas.width = Math.round(this.w * this.dpr);
    this.canvas.height = Math.round(this.h * this.dpr);
    this.bx = (board.left - at.left) / zoom;
    this.by = (board.top - at.top) / zoom;
    this.sq = board.width / zoom / FILES;
    this.strip = this.h - FOOT - this.by - this.sq * RANKS;
  }

  /** After a frame of `ms`: true when frames stay slow and it's to be fitted again, less sharp. */
  slowed = (ms: number): boolean => sharpness.frame(ms, this.dpr);

  private px = (x: number) => this.bx + (x / SQUARE) * this.sq;
  private py = (y: number) => this.by + (RANKS - y / SQUARE) * this.sq;

  hear(events: readonly RushEvent[], run: Runner, now: number, met: readonly Met[] = []): void {
    const at = now;
    this.stage.hear(events, run.battle, now);
    // (A blow, or only the wear of pushing, which the rules sum up every half second?)
    const sudden = events.some((e) => e.e === "burst" || e.e === "zapped" || e.e === "acted" || e.e === "card");
    const effect = (id: EffectId, x: number, y: number, side: Side = 0, big?: number, wait = 0) => this.add({ kind: "effect", id, x, y, side, big, at: at + wait });
    const of = (id: number) => run.battle.units.find((u) => u.id === id);
    for (const m of met) {
      const [a, o] = [of(m.a), of(m.b)];
      if (!a || !o) continue;
      const [pa, po] = [unitDef(run.battle, a.side, a.kind).push, unitDef(run.battle, o.side, o.kind).push];
      for (const [u, other, mine, theirs] of [[a, o, pa, po], [o, a, po, pa]] as const) {
        const l = this.look(u.id, now);
        l.struck = now;
        l.blow = Math.min(1, (0.35 + m.weight) * ((2 * theirs) / (mine + theirs)));
        l.back = u.y < other.y ? -1 : 1;
      }
      effect("dust", m.x, m.y, 0, 0.8 + 0.7 * m.weight);
    }
    for (const e of events) {
      if (e.e === "hurt") {
        const l = this.look(e.unit, now);
        if (sudden || e.amount >= 40) l.hurt = now;
        else l.worn = now;
      } else if (e.e === "sent") {
        const u = of(e.unit);
        if (!u) continue;
        const l = this.look(e.unit, now);
        l.leaps = isDrawn(e.kind) && e.kind !== "tiny" && Math.abs(u.y - (u.side === 0 ? 0 : RANKS * SQUARE)) < SQUARE;
      } else if (e.e === "hopped") {
        const l = this.look(e.unit, now);
        l.hop = l.act = now;
        const u = of(e.unit);
        l.hopMs = (u?.on.find((o) => o.effect === "hopping")?.left ?? 7) * STEP_MS;
        if (u) effect("dust", u.x, u.y);
      } else if (e.e === "turned") {
        this.look(e.unit, now).turn = now;
        const u = of(e.unit);
        if (u) effect("turn", u.x, u.y);
      } else if (e.e === "bumped") {
        if (!met.length) effect("dust", e.x, e.y, 0, 0.7);
      } else if (e.e === "stomped") {
        effect("stomp", e.x, e.y);
      } else if (e.e === "burst") {
        this.shakeAt = now;
        effect("burst", e.x, e.y);
      } else if (e.e === "gone") {
        const l = this.looks.get(e.unit);
        this.looks.delete(e.unit);
        // (Beaten, it's knocked back the way it came.)
        if (e.why !== "burst") this.fallen.push({ kind: e.kind, side: e.side, x: (l?.x ?? e.x) + (l?.aside ?? 0) * SQUARE, y: l?.y ?? e.y, up: e.side === 0, at: now, back: l?.back || (e.side === 0 ? -1 : 1) });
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
        const l = this.looks.get(e.unit);
        this.looks.delete(e.unit);
        if (l) this.leaving.push({ kind: e.kind, side: l.side, x: l.x, y: l.y, up: e.side === 0, at: now, back: e.side === 0 ? 1 : -1, own: l.side === e.side });
        if (e.points >= 5) this.shakeAt = now;
        const y = e.side === 0 ? RANKS * SQUARE : 0;
        this.add({ kind: "cross", x: e.x, y, side: e.side, at, big: 1 + 0.14 * Math.min(9, e.points) });
        this.add({ kind: "points", points: e.points, x: Math.max(700, Math.min(FILES * SQUARE - 700, e.x)), y: e.side === 0 ? y - 500 : 500, side: e.side, at });
      } else if (e.e === "wound") {
        // (By a hand: it grips the friend's key and cranks.)
        if (e.by) Object.assign(this.look(e.by, now), { cranks: now, friend: e.unit });
        if (e.by) this.look(e.unit, now).woken = now;
        const u = of(e.unit);
        if (u) effect("wound", u.x, u.y);
      }
    }
  }
  /** No room for one more: your arrow shakes, red. */
  refuse(now: number): void {
    this.refusedAt = now;
  }
  private add(f: Fx): void {
    if (this.fx.length > 120) this.fx.shift();
    this.fx.push(f);
  }
  private look(id: number, now: number): Look {
    let l = this.looks.get(id);
    if (!l) this.looks.set(id, (l = { born: now, x: NaN, y: NaN, went: (id % 7) / 7, side: 0, stands: 0, aside: 0, hurt: NEVER, worn: NEVER, struck: NEVER, blow: 0, back: 0, act: NEVER, woken: NEVER, cranks: NEVER, friend: 0, hop: NEVER, hopMs: 0, turn: NEVER, state: "walk", since: now }));
    return l;
  }

  draw(run: Runner, aim: number, now: number, ms: number): void {
    const { g } = this;
    const b = run.battle;
    this.ms = ms;
    this.shakeAt = Math.max(this.shakeAt, this.stage.shook);
    const { dpr } = this;
    const view: View = {
      g, sq: this.sq * dpr, x: (x) => this.px(x) * dpr, y: (y) => this.py(y) * dpr, b, part: run.part, now,
      seen: (id) => {
        const l = this.looks.get(id);
        return l && l.x === l.x ? { x: l.x + l.aside * SQUARE, y: l.y } : undefined;
      },
    };
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    g.clearRect(0, 0, this.w, this.h);
    this.shake = now >= this.shakeAt && now - this.shakeAt < 180 ? Math.sin(now / 11) * 2.5 * (1 - (now - this.shakeAt) / 180) : 0;
    g.translate(this.shake, 0);

    // The arrows glide to their files: yours almost at once, theirs as they are.
    const glide = 1 - Math.exp(-ms / 28);
    this.aim[0] += (aim + 0.5 - this.aim[0]) * glide;
    this.aim[1] += (b.sides[1].aim + 0.5 - this.aim[1]) * (1 - Math.exp(-ms / 60));

    g.fillStyle = "rgba(255, 200, 61, 0.2)";
    g.fillRect(this.bx + (this.aim[0] - 0.5) * this.sq, this.by, this.sq, RANKS * this.sq);
    this.lands(aim, now);

    // The pieces, the far ones first.
    this.order.length = 0;
    for (const u of b.units) this.order.push(u);
    this.order.sort((p, q) => q.y - p.y || p.id - q.id);
    // (The arrows first: a tall piece on the first rank stands before them.)
    this.arrow(1, now);
    this.arrow(0, now);
    this.effects(now, true);
    this.raw(() => this.stage.ground(view));
    let falling = 0;
    for (const f of this.fallen) {
      if (now - f.at >= (isDrawn(f.kind) ? GOING_MS : HERO_GOING_MS)) continue;
      this.fallen[falling++] = f;
      const away = easeOut(Math.min(1, (now - f.at) / 260)) * 0.28 * f.back;
      this.figure(f.kind, f.side, "going", now - f.at, this.px(f.x), this.py(f.y) + this.sq * (FEET - away), f.up, 0, 0, 1, 1);
    }
    this.fallen.length = falling;
    // (A champion's own walls are the stage's.)
    let walls = b.walls.length ? b.walls.filter((w) => !w.look).sort((p, q) => q.y - p.y) : [];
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
      this.raw(() => this.stage.standing(y));
    };
    // (Who stands behind whom changes only as the rules step.)
    if (this.steppedAt !== run.battle.tick) this.stagger(now);
    this.steppedAt = run.battle.tick;
    const deep = (u: Unit) => this.stage.depth(u, b);
    if (b.champs.length || b.walls.length) this.order.sort((p, q) => deep(q) - deep(p) || p.id - q.id);
    // (Those that have stopped lie under those that walk, or a pile of them hides who's coming. Between walls, and beside a champion, each is in its own place.)
    const flat = !b.walls.length;
    const lies = (u: Unit) => flat && u.wind <= 0 && !b.champs.some((c) => Math.abs(c.x - u.x) < 2 * SQUARE && Math.abs(c.y - u.y) < 2 * SQUARE);
    for (const u of this.order) if (lies(u)) this.unit(run, u, now);
    for (const u of this.order) {
      if (lies(u)) continue;
      before(deep(u));
      this.unit(run, u, now);
    }
    before(-SQUARE);
    this.leave(now);

    this.effects(now, false);
    this.raw(() => this.stage.air(view));
  }

  private steppedAt = -1;
  /** Pieces close behind each other on a file step to its two sides by turns. A piece keeps its side while it can, so none swaps back and forth. */
  private stagger(now: number): void {
    const close = (p: Unit, q: Unit) => Math.abs(p.y - q.y) < 1000 && Math.abs(p.x - q.x) < 350;
    this.order.forEach((u, i) => {
      const l = this.look(u.id, now);
      let before: Unit | undefined;
      for (let j = i - 1; j >= 0 && this.order[j]!.y - u.y < 1000 && !before; j--) if (close(this.order[j]!, u)) before = this.order[j];
      let after = false;
      for (let j = i + 1; j < this.order.length && u.y - this.order[j]!.y < 1000 && !after; j++) after = close(this.order[j]!, u);
      const other = before ? this.look(before.id, now).stands : 0;
      l.stands = !isDrawn(u.kind) || (!before && !after) ? 0 : other ? -other : l.stands || (u.id % 2 ? 1 : -1);
    });
  }

  /** What's across hops off over the edge (one turned around is thrown off its own). */
  private leave(now: number): void {
    let kept = 0;
    for (const f of this.leaving) {
      const t = (now - f.at) / LEAVE_MS;
      if (t >= 1) continue;
      this.leaving[kept++] = f;
      const hero = !isDrawn(f.kind);
      const up = Math.sin(Math.min(1, t * 1.3) * Math.PI) * (hero ? 0.05 : 0.24);
      const out = easeOut(t) * (hero ? 0.1 : 0.4) * f.back;
      this.figure(f.kind, f.side, f.own ? "act" : "hurt", now - f.at, this.px(f.x), this.py(f.y) + this.sq * (FEET - out - up), f.up, 0, 400, 1, Math.min(1, (1 - t) * 2.6), undefined, 1 + 0.1 * Math.sin(t * Math.PI));
    }
    this.leaving.length = kept;
  }

  /** The squares the card in your hand would reach from here, and what it would put there. Red while it can't be played. */
  private lands(aim: number, now: number): void {
    const { g, sq } = this;
    const to = this.card && reachesOf(this.card.def, aim);
    if (!to) return;
    const ok = this.card!.ok;
    const [x, w] = [this.bx + to.from * sq, (to.to - to.from + 1) * sq];
    // (A wall lights only where it will stand. All of the board is lit fainter: it's a lot of light.)
    const [top, h] = to.wall ? [this.py(to.wall * SQUARE) - sq * 0.3, sq * (to.wall - 1.4)] : [this.by, RANKS * sq];
    const light = to.wall || w < RANKS * sq ? 0.24 : 0.12;
    g.fillStyle = ok ? `rgba(255, 200, 61, ${light + 0.3 * light * Math.sin(now / 130)})` : `rgba(226, 87, 76, ${light})`;
    g.fillRect(x, top, w, h);
    g.strokeStyle = ok ? GOLD : THEIRS;
    g.lineWidth = 3;
    g.strokeRect(x + 1.5, top + 1.5, w - 3, h - 3);
    if (to.drops) for (let f = to.from; f <= to.to; f++) this.figure(to.drops, 0, "walk", 0, this.px(f * SQUARE + 500), this.py(400) + sq * FEET, true, 0, 0, 1, ok ? 0.6 : 0.35);
  }

  private unit(run: Runner, u: Unit, now: number): void {
    const { g, sq } = this;
    const l = this.look(u.id, now);
    const was = run.was.get(u.id);
    const k = run.part;
    const [tx, ty] = was ? [was.x + (u.x - was.x) * k, was.y + (u.y - was.y) * k] : [u.x, u.y];
    // It glides after where the rules have it, so nothing pops as pieces push each other about.
    const ease = Math.abs(ty - l.y) < 1500 ? 1 - Math.exp(-this.ms / EASE_MS) : 1;
    if (ease === 1) ((l.x = tx), (l.y = ty));
    const [dx, dy] = [(tx - l.x) * ease, (ty - l.y) * ease];
    l.x += dx;
    l.y += dy;
    l.went += Math.hypot(dx, dy) / SQUARE;
    l.side = u.side;
    const [ux, uy] = [l.x, l.y];
    // (On the board's outer files a line stands a little further in, or a rook's arm is off a phone's screen.)
    const inward = u.x < SQUARE ? 0.09 : u.x > (FILES - 1) * SQUARE ? -0.09 : 0;
    l.aside += ((l.stands && l.stands * STAGGER + inward) - l.aside) * (1 - Math.exp(-this.ms / 90));
    const hidden = u.on.some((o) => o.effect === "hidden");
    if (hidden && u.side === 1) return;
    const frozen = u.on.some((o) => o.effect === "frozen");
    const hero = !isDrawn(u.kind);

    // A king starts his stomp early, so he lands as the ground shakes.
    if (u.kind === "king" && !u.resting && u.wind > 0 && !frozen && u.next! <= STOMP_STEPS && now - l.act > 600) l.act = now;
    const low = u.wind > 0 && u.wind < TIRED_STEPS;
    const friend = u.kind === "hand" && now - l.cranks < WOKEN_MS ? run.battle.units.find((v) => v.id === l.friend) : undefined;
    const cranks = friend ? now - l.cranks : NEVER * -1;
    const state: FigureState =
      cranks < WOKEN_MS ? "crank" : now - l.woken < WOKEN_MS ? "woken" : now - l.act < ACT_MS ? "act" : u.wind <= 0 ? "stopped" : now - l.hurt < 180 ? "hurt"
      : u.against !== undefined || u.on.some((o) => o.effect === "shoved") ? "push" : u.resting ? "rest" : now - l.born < CRY_MS && l.leaps ? "cry" : low ? "tired" : "walk";
    if (state !== l.state) ((l.state = state), (l.since = now));
    const steel = upgradesOf(run.battle, u.side, u.kind);
    // (What a champion put on it may color it, lift it, and be drawn by his own hand.)
    let [painted, lifted, iced]: [FigureLook | undefined, number, boolean] = [undefined, 0, false];
    for (const o of u.on) {
      const by = this.stage.dress(o);
      if (o.effect === "frozen" && !by.own) iced = true;
      painted ??= by.look;
      lifted = Math.max(lifted, by.lift);
    }
    const look: FigureLook | undefined = painted ? painted : iced ? "frozen" : now - l.hurt < 70 ? "flash" : steel > 1 ? "gold" : steel ? "steel" : undefined;

    // How it stands: its own gait, squashed by a blow and knocked back a little.
    const gait = !hero && (state === "walk" || state === "cry") && !frozen ? stanceOf(u.kind as PieceId | "tiny", l.went) : { up: 0, side: 0, tall: 1 };
    let [side, over] = [l.aside + gait.side, gait.up];
    const shaken = Math.max(0, 1 - (now - l.hurt) / 200) * 0.07 || Math.max(0, 1 - (now - l.worn) / 140) * 0.03;
    if (shaken) side += Math.sin(now / 9) * shaken;
    over += recoil(now - l.struck, l.blow) * l.back;
    let tall = gait.tall * squash(now - l.struck, l.blow);
    // A knight comes down with its weight.
    if (l.hopMs) {
      const hop = (now - l.hop) / l.hopMs;
      if (hop < 1) over += Math.sin(hop * Math.PI) * 0.7;
      else {
        ((l.hopMs = 0), (l.struck = now), (l.blow = 0.8), (l.back = 0));
        this.add({ kind: "effect", id: "dust", x: ux, y: uy, side: u.side, at: now });
      }
    }
    // About to turn forward by itself, it crouches and trembles, more and more.
    const coil = frozen ? 0 : coilOf(u, k);
    if (coil) {
      tall *= 1 - 0.2 * easeOut(coil);
      side += Math.sin(now / 13) * 0.05 * coil;
    }
    // Turned, it spins with a hop.
    const spin = Math.min(1, (now - l.turn) / 300);
    if (spin < 1) over += Math.sin(spin * Math.PI) * 0.24;
    const up = (u.dir === 1) !== (spin < 1 && Math.cos(spin * Math.PI * 3) < 0);

    // One just sent leaps from its arrow's strip onto the board, and gives a little as it lands.
    const born = now - l.born;
    let [x, y, grow] = [this.px(ux), this.py(uy) + sq * FEET, 1];
    if (l.leaps) {
      if (born < LEAP_MS) ({ x, y, scale: grow } = this.leap(u.side, born / LEAP_MS, x, y));
      else tall *= squash(born - LEAP_MS, 0.55);
    } else if (!hero && born < 190) grow = 0.72 + 0.28 * easeOut(born / 190) + Math.sin((born / 190) * Math.PI) * 0.16;
    x += side * sq;
    y -= (over + lifted) * sq;

    const alpha = hidden ? 0.35 : 1;
    const big = hero ? 1.6 : 1;
    const drop = hero && born < HERO_DROP_MS;
    // A hero comes down from the sky: the ground shakes where he lands.
    if (drop && !l.landed && born >= HERO_LANDS) {
      l.landed = true;
      this.shakeAt = now;
      this.add({ kind: "effect", id: "stomp", x: ux, y: uy, side: u.side, big: 1.3, at: now });
    }
    this.wears(u, x, y, big, now, true);
    // (Slowed, hasted or strong: a ring on the ground behind its feet.)
    for (const o of u.on) {
      const ring = RINGS[o.effect];
      if (!ring || this.stage.dress(o).own) continue;
      g.strokeStyle = ring;
      g.lineWidth = 2;
      g.beginPath();
      g.ellipse(x, y, sq * big * 0.4, sq * big * 0.18, 0, 0, 7);
      g.stroke();
    }
    // (Its feet go as far as it does: a walk's frames follow the way it has come.)
    const t = frozen ? 0 : drop ? born : state === "walk" && !hero ? walkMs(u.kind as PieceId | "tiny", l.went) : state === "crank" ? cranks : now - l.since;
    const f = friend && this.looks.get(friend.id);
    if (f) {
      const at = crankAt({ x, y }, { kind: friend.kind, x: this.px(f.x) + f.aside * sq, y: this.py(f.y) + sq * FEET, up: friend.dir === 1, px: sq * PIECE_SIZE * (isDrawn(friend.kind) ? 1 : 1.6) }, t);
      ({ x, y } = at);
    }
    this.figure(u.kind, u.side, drop ? "drop" : state, t, x, y, up, u.dx, u.wind * STEP_MS, grow, alpha, look, tall);

    const size = sq * big;
    // Turned back: an arrow says it's walking home, and swings around as the piece is about to.
    if ((u.side === 0) === u.dir < 0 && u.wind > 0) {
      const [cy, d] = [this.py(uy) - u.dir * size * (0.58 + 0.1 * coil), u.dir * sq * 0.09 * Math.cos(coil * Math.PI) * (1 + 0.5 * coil)];
      for (const [color, wide] of [["#000", 5], [(u.side === 1) === coil < 0.5 ? GOLD : "#ff8d80", 2.5]] as const) {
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
      if (id && EFFECTS[id].under === under && !this.stage.dress(o).own) this.raw(() => drawEffect(this.g, { id, t: now, px: this.sq * this.dpr, x: x * this.dpr, y: y * this.dpr, side: u.side, big }));
    }
  }
  /** Draws in the screen's own pixels: the figures copy their pictures to whole ones. */
  private raw(draw: () => void): void {
    this.g.setTransform(1, 0, 0, 1, Math.round(this.shake * this.dpr), 0);
    draw();
    this.g.setTransform(this.dpr, 0, 0, this.dpr, this.shake * this.dpr, 0);
  }
  /** One figure, its feet at (x, y) of the page's px. A hero whose own drawing isn't here is a big king. */
  private figure(kind: UnitKind, side: Side, state: FigureState | "drop", t: number, x: number, y: number, up: boolean, dx: -1 | 0 | 1, wind: number, scale: number, alpha: number, look?: FigureLook, tall = 1): void {
    const at = { side, t, x: x * this.dpr, y: y * this.dpr, alpha, tall };
    const px = this.sq * this.dpr * scale * (isDrawn(kind) ? PIECE_SIZE : 1);
    this.raw(() => {
      // (One whose pictures aren't made yet stands still, which takes one.)
      const made = heroReady(heroId(kind)) || state === "drop" || state === "going" || state === "stopped";
      if (!isDrawn(kind) && heroIn(heroId(kind))) drawHero(this.g, { ...at, id: heroId(kind), state: made ? state : "walk", t: made ? t : 0, px, look: look === "steel" || look === "gold" || look === "burning" ? undefined : look });
      else drawFigure(this.g, { ...at, kind: isDrawn(kind) ? kind : "king", state: state === "drop" ? "walk" : state, px: isDrawn(kind) ? px : px * 1.6, up, dx, wind, look });
    });
  }

  /** Where a side's hand is, in its strip: the middle, and how big a piece stands in it. */
  private strips(side: Side): { y: number; room: number; size: number } {
    const room = side === 0 ? this.strip : this.by - HEAD;
    return { room, y: side === 0 ? this.by + RANKS * this.sq + room / 2 : HEAD + room / 2, size: Math.min(room * 0.92, this.sq) };
  }
  /** A piece `t` of its way (0 to 1) from its side's strip to where it stands on the board. */
  private leap(side: Side, t: number, x: number, y: number): { x: number; y: number; scale: number } {
    const { sq } = this;
    const hand = this.strips(side);
    const e = easeOut(Math.min(1, t));
    const y0 = hand.y + hand.size * 0.36;
    return { x, y: y0 + (y - y0) * e - Math.sin(Math.min(1, t) * Math.PI) * sq * 0.28, scale: hand.size / sq + (1 - hand.size / sq) * e };
  }

  /** An arrow in its strip, and the pieces that stand there: one just tapped, and those that wait for room, the first in the middle of its file. */
  private arrow(side: Side, now: number): void {
    const { g, sq } = this;
    const run = this.run!;
    const s = run.battle.sides[side];
    const mine = side === 0;
    const { room, y, size } = this.strips(side);
    const refused = mine && now - this.refusedAt < 260 ? Math.sin(now / 14) * 4 : 0;
    const x = this.bx + this.aim[side] * sq + refused;
    const r = Math.min(room, sq) * 0.42;
    const point = mine ? -1 : 1;
    const bob = mine ? Math.sin(now / 260) * 1.2 : 0;
    g.fillStyle = refused || !mine ? THEIRS : GOLD;
    g.strokeStyle = "rgba(0,0,0,0.6)";
    g.lineWidth = 2;
    g.lineJoin = "round";
    g.beginPath();
    g.moveTo(x, y + point * (r + bob));
    g.lineTo(x + r * 1.15, y - point * r * 0.7 + point * bob);
    g.lineTo(x, y - point * r * 0.25 + point * bob);
    g.lineTo(x - r * 1.15, y - point * r * 0.7 + point * bob);
    g.closePath();
    g.stroke();
    g.fill();
    const line = mine && run.tapped.length ? [...s.waiting, ...run.tapped] : s.waiting;
    // (The last one behind, toward the board's middle.)
    for (let i = line.length - 1; i >= 0; i--) {
      const w = line[i]!;
      let before = 0;
      for (let j = 0; j < i; j++) if (line[j]!.file === w.file) before++;
      const to = before * (w.file < FILES / 2 ? 0.34 : -0.34);
      const at = this.stood.get(w) ?? to;
      const aside = at + (to - at) * (1 - Math.exp(-this.ms / 50));
      this.stood.set(w, aside);
      const kick = i >= s.waiting.length ? 0.16 * Math.max(0, 1 - (now - run.tapped[i - s.waiting.length]!.at) / 110) : 0;
      this.figure(w.piece, side, "walk", 0, this.bx + (w.file + 0.5 + aside) * sq, y + size * 0.36, mine, 0, 9000, (size / sq) * (1 + kick), 1);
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
        const [wide, thick] = [sq * (0.5 + out * 1.6) * f.big, 7 * f.big];
        g.fillRect(x - wide, y - thick, wide * 2, thick * 2);
        g.globalAlpha = 1;
        continue;
      }
      this.raw(() => {
        const at = { t, px: sq * dpr, x: x * dpr, y: y * dpr };
        if (f.kind === "effect") drawEffect(g, { ...at, id: f.id, side: f.side, big: f.big });
        else if (f.kind === "points") drawPoints(g, { ...at, points: f.points, side: f.side, down: f.side === 0, big: 1.15 + 0.09 * Math.min(9, f.points) });
        else drawBolt(g, { t, px: sq * dpr, x0: at.x, y0: at.y, x1: this.px(f.x1) * dpr, y1: (this.py(f.y1) + sq * FEET) * dpr });
      });
    }
    this.fx.length = kept;
    g.restore();
  }

  /** The battle it draws (the arrows read it). */
  private run: Runner | null = null;
  use(run: Runner): void {
    this.run = run;
    this.looks.clear();
    this.fx.length = 0;
    this.fallen.length = 0;
    this.leaving.length = 0;
    this.wallHp.clear();
    this.stage.clear();
  }
}
