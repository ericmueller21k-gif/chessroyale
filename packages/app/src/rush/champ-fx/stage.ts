/**
 * Everything the champions put on Rush's board: themselves, and what they throw, lay down and build. It reads the battle and hears its events,
 * and draws in three goes: `ground` before the pieces, `standing(y)` among them (the far ones first) and `air` over them. draw.ts calls it, and so does the page
 * to look at them (ChampScene.tsx). It keeps its own places from step to step, so whoever calls it owes it nothing but the view.
 */
import { RUSH } from "@chessroyale/core";
import { championDef, SQUARE, type Battle, type Champ, type Field, type RushEvent, type Side, type StatusId, type Unit, type Wall } from "@chessroyale/chess/rush";
import { drawOverHead } from "../champs/over-head.ts";
import { drawEffect, EFFECTS, type EffectId, type FigureLook } from "../figures/index.ts";
import { BLOW_MS, drawBlow } from "./blow.ts";
import { Body, DOWN_MS, drawChampion, JAB_AFTER, LANDS_MS } from "./figure.ts";
import { hasLook, lookOf, wornOf } from "./index.ts";
import { clamp } from "./ease.ts";
import { FEET, type At, type Fx } from "./types.ts";
import { STEP_MS } from "../rules.ts";

const WINDUP_MS = RUSH.champs.windup * STEP_MS;

export interface View {
  /** Untransformed: drawn in the canvas's own pixels. */
  g: CanvasRenderingContext2D;
  /** A square, in those pixels, and where a place of the rules is. */
  sq: number;
  x(x: number): number;
  y(y: number): number;
  b: Battle;
  /** How far into the next step, 0 to 1. */
  part: number;
  now: number;
  /** Where a piece is drawn, in the rules' own measure, if that isn't just where the rules have it. */
  seen?(id: number): Spot | undefined;
}

/** Where something was a step ago and is now. */
interface Track { x0: number; y0: number; x1: number; y1: number; tick: number; since: number }
interface Spot { x: number; y: number }
/** One moment being played. `ids`: whom it reached, followed while they're there. */
type Moment = { at: number; ms: number; side: Side; by: string; look: string; seed: number } & (
  | { kind: "touch"; champ: number | null; from: Spot; ids: (number | null)[]; to: Spot[] }
  | { kind: "end"; spot: Spot; why: "hit" | "used" | "time" | "broken" }
  | { kind: "effect"; id: EffectId; spot: Spot; big: number }
  | { kind: "blow"; spot: Spot; big: number }
);
interface Down { body: Body; at: number; x: number; y: number }
/** What he wears while something is on him, as the pieces do. */
const WORN: Partial<Record<StatusId, EffectId>> = { shielded: "shield", burning: "flame", stuck: "goo" };
/** What only his own side puts on a piece. */
const GOOD: ReadonlySet<StatusId> = new Set<StatusId>(["shielded", "hasted", "strong"]);
const MOST = 48;

export class Stage {
  private tracks = new Map<number, Track>();
  private bodies = new Map<number, Body>();
  private moments: Moment[] = [];
  private downs: Down[] = [];
  /** Whole when they came: a wall's `hp`, and what it was, for its end. */
  private walls = new Map<number, { wall: Wall; hp: number; since: number }>();
  private known = new Set<number>();
  /** When what's worn came on, by who wears it and what it is. */
  private worn = new Map<string, { since: number; seen: number; most: number }>();
  private tick = -1;
  private left: { y: number; draw: () => void }[] = [];
  /** When the last frame was, and how long this one is (ms). */
  private drawn = 0;
  private ms = 0;
  /** How high each one's head is, for the bars over it. */
  private heads = new Map<number, number>();
  /** Something landed so hard that the board shakes (ms). */
  shook = -1e9;

  /** A new battle. */
  clear(): void {
    this.tracks.clear();
    this.bodies.clear();
    this.walls.clear();
    this.known.clear();
    this.worn.clear();
    this.moments.length = this.downs.length = this.left.length = 0;
    this.tick = -1;
  }

  /** The step's events, as soon as it's done. */
  hear(events: readonly RushEvent[], b: Battle, now: number): void {
    this.follow(b, now);
    for (const e of events) {
      if (e.e === "champHurt") {
        const body = this.bodies.get(e.id);
        const c = b.champs.find((o) => o.id === e.id);
        if (body) ((body.hurt = now), (body.blow = clamp(e.amount / 40)));
        // (Stars fly where a piece is hitting him. The rules have him wear down whoever presses on him: he hits back after each blow.)
        const by = e.from === undefined ? undefined : this.last(e.from)[0];
        if (c && by && body) {
          const far = Math.hypot(by.x - c.x, by.y - c.y) || 1;
          body.jab = { at: now + JAB_AFTER, x: (by.x - c.x) / far, y: (c.y - by.y) / far };
          if (!body.busy && Math.abs(by.x - c.x) > 250) body.look(by.x - c.x, now);
        }
        if (c && by) this.add({ kind: "blow", at: now, ms: BLOW_MS, side: c.side, by: "", look: "", seed: b.tick, big: 0.8 + clamp(e.amount / 60) * 0.7, spot: { x: (c.x + by.x) / 2, y: (c.y + by.y) / 2 + 250 } });
      } else if (e.e === "ult") {
        const body = this.bodies.get(e.id);
        if (body) body.ult = now;
      } else if (e.e === "champGone") {
        const body = this.bodies.get(e.id);
        if (body) this.downs.push({ body, at: now, x: e.x, y: e.y });
        this.effect("puff", e, now + DOWN_MS * 0.45, e.side, 1.3);
      } else if (e.e === "part") {
        const body = this.bodyOf(b, e.side, e.by);
        const name = e.look ?? e.part.do;
        // (A field, a wall or a shot goes to where it has just come to lie.)
        const laid = e.part.do === "field" ? b.fields : e.part.do === "shot" ? b.shots : e.part.do === "wall" ? b.walls.map((w) => ({ ...w, x: middle(w) })) : null;
        const to: { id: number | null; x: number; y: number }[] = laid
          ? laid.filter((o) => !this.known.has(o.id) && o.side === e.side && o.by === e.by && o.look === e.look).map((o) => ({ id: o.id, x: o.x, y: o.y }))
          : e.units.flatMap((id) => {
              const o = b.units.find((u) => u.id === id) ?? b.champs.find((c) => c.id === id);
              return o ? [{ id, x: o.x, y: o.y }] : this.last(id);
            });
        if (body) {
          // (He does nothing else while his ult lasts.)
          if (body.busy) body.ultLands = now;
          else body.passive = now;
          if (to[0]) body.look(to[0].x - e.x);
        }
        if (!laid || hasLook(e.by, name, "touch")) {
          const { ms, hops } = lookOf(e.by, name, "touch");
          if (body && hops && to[0]) body.hop = { at: now, ...hops, dx: to[0].x - e.x, dy: to[0].y - e.y };
          this.add({ kind: "touch", at: now, ms, side: e.side, by: e.by, look: name, seed: b.nextId + e.x, champ: body?.id ?? null, from: { x: e.x, y: e.y }, ids: to.map((o) => o.id), to: to.map(({ x, y }) => ({ x, y })) });
        }
      } else if (e.e === "shotHit") this.end(e, now, "hit", e);
      else if (e.e === "fieldHit") {
        const at = this.last(e.unit)[0];
        if (at && !events.some((o) => o.e === "fieldGone" && o.id === e.id)) this.end(e, now, "hit", at);
      } else if (e.e === "fieldGone") this.end(e, now, e.why, e);
      else if (e.e === "wallGone") {
        const was = this.walls.get(e.id);
        if (was) for (let f = was.wall.from ?? 0; f <= (was.wall.to ?? 7); f++) this.end(e, now, e.why, { x: (f + 0.5) * SQUARE, y: e.y });
        this.walls.delete(e.id);
      }
    }
    for (const list of [b.fields, b.shots, b.walls]) for (const o of list) this.known.add(o.id);
    for (const c of b.champs) {
      const body = this.bodies.get(c.id);
      if (body) body.busy = c.doing.length > 0;
    }
  }

  /** What lies under the pieces. */
  ground(v: View): void {
    this.ms = Math.max(0, Math.min(100, v.now - this.drawn));
    this.drawn = v.now;
    this.follow(v.b, v.now);
    this.stand(v);
    for (const f of v.b.fields) if (lookOf(f.by, f.look, "field").under) this.field(v, f);
    this.wears(v, true);
    this.onGround(v);
  }

  /** Whoever and whatever stands at `y` or farther up the board. Called with each piece's own `y`, the far ones first, and last with -1. */
  standing(y: number): void {
    while (this.left.length && this.left[0]!.y >= y) this.left.shift()!.draw();
  }

  /**
   * Where a piece belongs among what stands, for sorting them: its own `y`, but on its way through its own side's wall it's drawn over all
   * of it, never half behind.
   */
  depth(u: Unit, b: Battle): number {
    for (const w of b.walls) if (w.side === u.side && w.look && u.y >= w.y && u.y < w.y + 900 && u.x >= (w.from ?? 0) * SQUARE && u.x <= ((w.to ?? 7) + 1) * SQUARE) return w.y - 1;
    // (One that's hitting a champion is in front of him, so both can be seen.)
    for (const c of b.champs) if (c.side !== u.side && u.y >= c.y && u.y < c.y + 1500 && Math.abs(u.x - c.x) < Math.max(900, championDef(c.champ).drawn)) return c.y - 1;
    return u.y;
  }
  /** How a piece is drawn with this on it: colored, off the ground (in squares), and without what a shield, fire or goo usually puts on it (`own`). */
  dress(s: Unit["on"][number]): { look?: FigureLook; lift: number; own: boolean } {
    const worn = wornOf(s.by, s.effect);
    return { look: worn?.look, lift: worn?.lift ?? (s.effect === "lifted" ? 0.5 : 0), own: !!worn };
  }

  /** What flies over them, and every moment. */
  air(v: View): void {
    this.standing(-1e9);
    this.wears(v, false);
    for (const f of v.b.fields) if (!lookOf(f.by, f.look, "field").under) this.field(v, f);
    for (const s of v.b.shots) lookOf(s.by, s.look, "shot").call(null, this.fx(v, s, this.tracks.get(s.id)!.since, s.id), this.at(v, s));
    let kept = 0;
    for (const m of this.moments) {
      const ms = v.now - m.at;
      if (ms >= m.ms) continue;
      this.moments[kept++] = m;
      if (ms < 0) continue;
      if (m.kind === "effect" && EFFECTS[m.id].under) continue;
      const px = (o: Spot): At => ({ x: v.x(o.x), y: v.y(o.y) });
      if (m.kind === "blow") drawBlow(v.g, ms, v.sq * m.big, v.x(m.spot.x), v.y(m.spot.y), m.seed);
      else if (m.kind === "effect") drawEffect(v.g, { id: m.id, t: ms, px: v.sq, side: m.side, big: m.big, x: v.x(m.spot.x), y: v.y(m.spot.y) + v.sq * FEET });
      else if (m.kind === "end") lookOf(m.by, m.look, "end").draw(this.fx(v, m, m.at, m.seed), px(m.spot), m.why);
      else {
        if (m.champ !== null && this.tracks.has(m.champ)) m.from = this.place(v, m.champ);
        const look = lookOf(m.by, m.look, "touch");
        if (!look.still) m.ids.forEach((id, i) => void (id !== null && this.tracks.has(id) && (m.to[i] = this.place(v, id))));
        look.draw(this.fx(v, m, m.at, m.seed), px(m.from), m.to.map(px));
      }
    }
    this.moments.length = kept;
    for (const c of v.b.champs) this.bars(v, c);
  }

  private add(m: Moment): void {
    if (this.moments.length >= MOST) this.moments.shift();
    this.moments.push(m);
  }
  private effect(id: EffectId, spot: Spot, at: number, side: Side, big: number): void {
    this.add({ kind: "effect", id, spot: { x: spot.x, y: spot.y }, at, ms: EFFECTS[id].ms, side, big, by: "", look: "", seed: 0 });
  }
  private end(e: { id: number; side: Side; by: string; look: string }, now: number, why: "hit" | "used" | "time" | "broken", spot: Spot): void {
    this.add({ kind: "end", at: now, ms: lookOf(e.by, e.look, "end").ms, side: e.side, by: e.by, look: e.look, seed: e.id, spot: { x: spot.x, y: spot.y }, why });
  }
  private fx = (v: View, o: { side: Side }, since: number, seed: number): Fx => ({ ctx: v.g, sq: v.sq, ms: v.now - since, side: o.side, seed, up: o.side ? -1 : 1, board: { x: v.x(0), y: v.y(8 * SQUARE) } });
  private bodyOf = (b: Battle, side: Side, champ: string): Body | undefined => {
    const c = b.champs.find((o) => o.side === side && o.champ === champ);
    return c && this.bodies.get(c.id);
  };

  /** Notes where everything is, once a step. */
  private follow(b: Battle, now: number): void {
    if (b.tick === this.tick) return;
    const steps = this.tick < 0 ? 1 : b.tick - this.tick;
    this.tick = b.tick;
    const note = (o: { id: number; x: number; y: number }): void => {
      const t = this.tracks.get(o.id);
      if (!t) return void this.tracks.set(o.id, { x0: o.x, y0: o.y, x1: o.x, y1: o.y, tick: b.tick, since: now });
      // (More than one step since the last frame: only the last of them is still to be seen.)
      const k = (steps - 1) / steps;
      [t.x0, t.y0] = [t.x1 + (o.x - t.x1) * k, t.y1 + (o.y - t.y1) * k];
      [t.x1, t.y1, t.tick] = [o.x, o.y, b.tick];
    };
    for (const list of [b.units, b.champs, b.fields, b.shots]) for (const o of list) note(o);
    for (const c of b.champs) {
      let body = this.bodies.get(c.id);
      if (!body) {
        const drops = c.on.some((s) => s.effect === "hopping");
        this.bodies.set(c.id, (body = new Body(c.id, c.champ, c.side, drops ? now : now - 5000)));
        body.landed = !drops;
      }
      const t = this.tracks.get(c.id)!;
      const [dx, dy] = [t.x1 - t.x0, t.y1 - t.y0];
      body.went += Math.hypot(dx, dy) / SQUARE;
      if (Math.abs(dx) > 6) body.look(dx, now);
    }
    for (const w of b.walls) if (w.look && !this.walls.has(w.id)) this.walls.set(w.id, { wall: { ...w }, hp: w.hp, since: now });
    for (const [id, t] of this.tracks) if (b.tick - t.tick > 40) this.tracks.delete(id), this.bodies.delete(id);
  }
  private last(id: number): { id: number; x: number; y: number }[] {
    const t = this.tracks.get(id);
    return t ? [{ id, x: t.x1, y: t.y1 }] : [];
  }
  /** Where it is between two steps. */
  private place(v: View, id: number): Spot {
    const seen = v.seen?.(id);
    if (seen) return seen;
    const t = this.tracks.get(id)!;
    const k = t.tick === this.tick ? v.part : 1;
    return { x: t.x0 + (t.x1 - t.x0) * k, y: t.y0 + (t.y1 - t.y0) * k };
  }
  private at(v: View, o: { id: number }): At {
    const p = this.place(v, o.id);
    return { x: v.x(p.x), y: v.y(p.y) };
  }

  private field(v: View, f: Field): void {
    lookOf(f.by, f.look, "field").draw(this.fx(v, f, this.tracks.get(f.id)!.since, f.id), this.at(v, f), { w: (f.w / SQUARE) * v.sq, h: (f.h / SQUARE) * v.sq }, clamp((f.left - v.part) / f.steps));
  }

  /** The rings and dust on the ground. */
  private onGround(v: View): void {
    for (const m of this.moments)
      if (m.kind === "effect" && EFFECTS[m.id].under && v.now >= m.at) drawEffect(v.g, { id: m.id, t: v.now - m.at, px: v.sq, side: m.side, big: m.big, x: v.x(m.spot.x), y: v.y(m.spot.y) + v.sq * FEET });
  }

  /** What the champions' own drawings put on a piece. */
  private wears(v: View, under: boolean): void {
    for (const list of [v.b.units, v.b.champs])
      for (const o of list)
        for (const s of o.on) {
          const look = wornOf(s.by, s.effect);
          if (!look || !!look.under !== under || !this.tracks.has(o.id)) continue;
          const key = `${o.id}|${s.effect}|${s.by}`;
          let w = this.worn.get(key);
          if (!w || v.now - w.seen > 200) this.worn.set(key, (w = { since: v.now, seen: v.now, most: s.left }));
          w.seen = v.now;
          w.most = Math.max(w.most, s.left);
          look.draw(this.fx(v, { side: GOOD.has(s.effect) ? o.side : ((1 - o.side) as Side) }, w.since, o.id), this.at(v, o), clamp((s.left - v.part) / w.most));
        }
  }

  /** Everyone and everything that stands, the far ones first. */
  private stand(v: View): void {
    this.left.length = 0;
    for (const w of v.b.walls) {
      const known = w.look && this.walls.get(w.id);
      if (!known) continue;
      const from = w.from ?? 0;
      const wide = (w.to ?? 7) - from + 1;
      this.left.push({ y: w.y, draw: () => lookOf(w.by!, w.look, "wall").call(null, this.fx(v, w, known.since, w.id), { x: v.x(from * SQUARE), y: v.y(w.y) }, wide * v.sq, clamp(w.hp / known.hp)) });
    }
    for (const c of v.b.champs) {
      const { x, y } = this.place(v, c.id);
      this.left.push({ y, draw: () => this.champion(v, c, v.x(x), v.y(y)) });
    }
    let kept = 0;
    for (const d of this.downs) {
      const down = v.now - d.at;
      if (down >= DOWN_MS) continue;
      this.downs[kept++] = d;
      this.left.push({ y: d.y, draw: () => void drawChampion(v.g, d.body, { x: v.x(d.x), y: v.y(d.y), sq: v.sq, now: v.now, windup: WINDUP_MS, frozen: false, weak: false, down }) });
    }
    this.downs.length = kept;
    this.left.sort((p, q) => q.y - p.y);
  }

  private champion(v: View, c: Champ, x: number, y: number): void {
    const body = this.bodies.get(c.id)!;
    const t = this.tracks.get(c.id)!;
    const walks = t.tick === this.tick && (Math.abs(t.x1 - t.x0) > 2 || Math.abs(t.y1 - t.y0) > 2);
    body.moving += ((walks ? 1 : 0) - body.moving) * (1 - Math.exp(-this.ms / 90));
    if (!body.landed && v.now - body.born >= LANDS_MS) {
      body.landed = true;
      this.shook = v.now;
      this.effect("stomp", c, v.now, c.side, 1.3);
    }
    const basic = (under: boolean): void => {
      for (const s of c.on) {
        const id = WORN[s.effect];
        if (id && EFFECTS[id].under === under) drawEffect(v.g, { id, t: v.now, px: v.sq, x, y: y + v.sq * FEET, side: c.side, big: 1.5 });
      }
    };
    basic(true);
    // (Leaping onto a piece and back, he's drawn over where he is.)
    const hop = body.hop && leapt(body.hop, v.now - body.hop.at);
    if (hop) (x += (hop.x / SQUARE) * v.sq), (y -= (hop.y / SQUARE + hop.high) * v.sq);
    this.heads.set(c.id, drawChampion(v.g, body, { x, y, sq: v.sq, now: v.now, windup: WINDUP_MS, frozen: c.on.some((s) => s.effect === "frozen"), weak: c.hp < c.maxHp * 0.3 }));
    basic(false);
  }

  /** His life and his ult, over his head and over everything. */
  private bars(v: View, c: Champ): void {
    if (c.on.some((s) => s.effect === "hopping")) return;
    const head = this.heads.get(c.id);
    if (head === undefined) return;
    const at = this.at(v, c);
    drawOverHead(v.g, { side: c.side, life: c.hp / c.maxHp, ult: c.doing.length ? 0 : c.ult / championDef(c.champ).ult.fills, x: at.x, y: at.y + v.sq * (FEET - 2.02), sq: v.sq });
  }
}

/** Where he is in his leap, from where he stands, and how high (squares). */
function leapt(h: NonNullable<Body["hop"]>, ms: number): { x: number; y: number; high: number } | null {
  if (ms < 0 || ms >= h.out + h.back) return null;
  const there = ms < h.out;
  const t = there ? ms / h.out : (ms - h.out) / h.back;
  const k = there ? t : 1 - t;
  return { x: h.dx * k, y: h.dy * k, high: Math.sin(t * Math.PI) * 0.8 + 0.45 * (there ? t : 1 - t) };
}
const middle = (w: { from?: number; to?: number }): number => (((w.from ?? 0) + (w.to ?? 7) + 1) / 2) * SQUARE;
