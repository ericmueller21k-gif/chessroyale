import { RUSH } from "@chessroyale/core";
import { canTurn, countUnits, fileOf, fileX, homeY, landing, LENGTH, putStatus, repaint, rewind, roll, spawn, strike, turnHome, WIDTH } from "../acts.ts";
import { FILES, SQUARE, type Battle, type RushEvent, type Side, type StatusId, type Unit } from "../types.ts";
import { baseDef, forward, has, isHero, untouchable } from "../units.ts";
import { hurtChamp } from "./body.ts";
import type { Champ, Effect, Field, Part, Pick, Place } from "./types.ts";

/**
 * What the champions' parts do. The one order of things for clashes:
 *   1. In one step, what helps a side comes before what harms the other, so a shield is up in time.
 *   2. A shield stops all damage and any turning or repainting. A mark doubles what gets through.
 *   3. A frozen piece can't be turned until it thaws.
 *   4. A piece in the air (a bubble, a hop) is out of reach of everything.
 *   5. A repaint takes everything off a piece.
 *   6. One of each status at most on a piece, the longer one.
 *   7. One field at most does something to a piece in a step, the one that has been there the longest.
 *   8. A freeze, a slow or a hold lasts half as long on a champion, and nothing pushes, turns or lifts him.
 */

/** Whose part it is, and where he stands (or the field it comes from lies). */
export interface From { side: Side; by: string; x: number; y: number; /** Half the room a champion takes. */ wide?: number; deep?: number }
/** Something decided on, still to happen. */
export interface Job { helps: boolean; run: () => void }
interface Spot { x: number; y: number }

/** How far something is from a side's own edge. */
const far = (side: Side, y: number): number => (side === 0 ? y : LENGTH - y);
const helps = (p: Part): boolean => (p.do === "touch" ? p.pick.who === "yours" : p.do !== "shot");

/** Whether it would do anything to this piece now. */
function useful(b: Battle, side: Side, e: Effect, u: Unit): boolean {
  switch (e.do) {
    case "status":
      return !has(u, e.status) && (e.status === "burning" || e.status === "marked" ? !has(u, "shielded") : u.wind > 0);
    case "damage": return !has(u, "shielded");
    case "wind": return e.percent < 0 ? u.wind > 0 : u.wind < u.maxWind * 0.75;
    case "turn": return u.wind > 0 && canTurn(u);
    case "shove": case "lift": return u.wind > 0 && !has(u, "shoved") && far(u.side, u.y) > SQUARE;
    case "repaint": return !isHero(u.kind) && !has(u, "shielded") && countUnits(b, side) < RUSH.maxUnits;
  }
}

function does(b: Battle, ev: RushEvent[], from: From, e: Effect, u: Unit): void {
  switch (e.do) {
    case "status": return putStatus(u, e.status, e.steps, e.power, from.by);
    case "damage": return strike(ev, u, e.amount);
    case "wind": return rewind(ev, u, e.percent);
    case "turn": return void turnHome(ev, u);
    case "lift":
      putStatus(u, "lifted", e.squares * 10, undefined, from.by);
      return putStatus(u, "shoved", e.squares * 10, undefined, from.by);
    case "shove": return putStatus(u, "shoved", e.squares * 10, undefined, from.by);
    case "repaint":
      if (useful(b, from.side, e, u)) repaint(ev, u, from.side);
  }
}

const HOLDS: readonly StatusId[] = ["frozen", "slowed", "stuck"];
/** The parts of an effect a champion feels. */
const feels = (e: Effect): boolean => e.do === "damage" || (e.do === "status" && (e.status === "burning" || e.status === "marked" || HOLDS.includes(e.status)));
function doesToChamp(ev: RushEvent[], from: From, e: Effect, c: Champ): void {
  if (e.do === "damage") hurtChamp(ev, c, e.amount);
  else if (e.do === "status" && feels(e)) putStatus(c, e.status, HOLDS.includes(e.status) ? Math.round((e.steps * RUSH.champs.holds) / 100) : e.steps, e.power, from.by);
}

/** All that a pick may choose from. With no effects to go by, any that's walking. */
function choices(b: Battle, from: From, p: Pick, each: readonly Effect[] | null): Unit[] {
  const { side } = from;
  const all = b.units.filter((u) =>
    (p.who === "yours") === (u.side === side) && !untouchable(u) && (p.ranks === undefined || far(side, u.y) < p.ranks * SQUARE)
    && (p.reach === undefined || Math.max(0, Math.abs(u.x - from.x) - (from.wide ?? 0)) ** 2 + Math.max(0, Math.abs(u.y - from.y) - (from.deep ?? 0)) ** 2 <= p.reach ** 2)
    && (each ? each.some((e) => useful(b, side, e, u)) : u.wind > 0));
  if (p.files !== 3 || !all.length) return all;
  const middle = busiest3(all);
  return all.filter((u) => Math.abs(fileOf(u.x) - middle) <= 1);
}

/** The middle of the 3 files with the most of these. */
function busiest3(us: readonly Unit[]): number {
  let best = { file: 1, n: -1 };
  for (let file = 1; file < FILES - 1; file++) {
    const n = us.filter((u) => Math.abs(fileOf(u.x) - file) <= 1).length;
    if (n > best.n) best = { file, n };
  }
  return best.file;
}

const pick = (b: Battle, from: From, p: Pick, each: readonly Effect[] | null): Unit[] => first(b, from, p, choices(b, from, p, each));
/** As many of these as the pick takes, in its order. */
function first(b: Battle, from: From, p: Pick, all: Unit[]): Unit[] {
  if (p.count === "all") return all;
  const edge = (u: Unit): number => far(from.side, u.y);
  const order: Record<NonNullable<Pick["by"]>, (u: Unit) => number> = {
    edge,
    him: (u) => (u.x - from.x) ** 2 + (u.y - from.y) ** 2,
    worth: (u) => edge(u) - baseDef(u.kind).points * LENGTH,
    any: () => roll(b, 1000),
  };
  const of = order[p.by ?? "edge"];
  return all.map((u) => ({ u, n: of(u) })).sort((a, c) => a.n - c.n || a.u.id - c.u.id).slice(0, p.count ?? 1).map(({ u }) => u);
}

/** The pieces a wall could go in front of: it'd be whole on the board, and none of his side's walls is there already. */
function blockable(b: Battle, from: From, place: Extract<Place, { at: "piece" }>): Unit[] {
  const ahead = place.ahead ?? 0;
  return choices(b, from, place.pick, null).filter((u) => {
    const y = u.y + u.dir * ahead;
    return far(from.side, y) >= WHOLE && far(from.side, y) <= LENGTH - WHOLE
      && !b.walls.some((w) => w.side === from.side && (w.y - u.y) * u.dir > 0 && (w.y - y) * u.dir <= 300 && (w.from === undefined || (w.from <= fileOf(u.x) && fileOf(u.x) <= w.to!)));
  });
}
/** How far from an edge a wall's line must be for its block to be whole on the board. */
const WHOLE = 700;

const walking = (b: Battle, side: Side): Unit[] => b.units.filter((u) => u.side !== side && u.wind > 0);

/** Whether a part has anything to do now. It rolls nothing, so a champion can ask at every step. */
export function can(b: Battle, from: From, p: Part): boolean {
  switch (p.do) {
    case "touch": return choices(b, from, p.pick, p.each).length > 0;
    case "shot": return b.units.some((u) => u.side !== from.side);
    case "field":
      if (p.place.at === "piece") return choices(b, from, p.place.pick, null).length > 0;
      return p.who === undefined || b.units.some((u) => (u.side === from.side) === (p.who === "yours") && u.wind > 0);
    case "wall": {
      if (p.place.at === "piece") return blockable(b, from, p.place).length > 0;
      const { rank } = p.place;
      return walking(b, from.side).some((u) => far(from.side, u.y) > rank * SQUARE);
    }
    case "send": return countUnits(b, from.side) < RUSH.maxUnits;
    case "oneOf": return p.of.some(([, q]) => q && can(b, from, q));
  }
}

/** Decides a part on the board as it is now. What it returns does it. */
export function plan(b: Battle, ev: RushEvent[], from: From, p: Part): Job[] {
  if (p.do === "oneOf") {
    const of = p.of.filter(([, q]) => !q || can(b, from, q));
    let at = roll(b, of.reduce((n, [w]) => n + w, 0));
    const q = of.find(([w]) => (at -= w) < 0)![1];
    return q ? plan(b, ev, from, q) : [{ helps: true, run: () => void ev.push(told(from, p, null, [], true)) }];
  }
  if (!can(b, from, p)) return [];
  const units = p.do === "touch" ? pick(b, from, p.pick, p.each) : [];
  const missed = p.do === "touch" && p.chance !== undefined && roll(b, 100) >= p.chance;
  return [{ helps: helps(p), run: () => run(b, ev, from, p, units, missed) }];
}

const told = (from: From, part: Part, look: string | null, units: number[], missed = false): RushEvent =>
  ({ e: "part", side: from.side, by: from.by, part, look, x: from.x, y: from.y, units, ...(missed && { missed: true as const }) });

function run(b: Battle, ev: RushEvent[], from: From, p: Exclude<Part, { do: "oneOf" }>, units: Unit[], missed: boolean): void {
  const { side, by } = from;
  switch (p.do) {
    case "touch":
      ev.push(told(from, p, p.look ?? null, units.map((u) => u.id), missed));
      if (!missed) for (const u of units) for (const e of p.each) does(b, ev, from, e, u);
      return;
    case "shot":
      ev.push(told(from, p, p.look, []));
      for (const file of busiestFiles(b, side).slice(0, p.count))
        b.shots.push({ id: b.nextId++, side, by, look: p.look, x: fileX(file), y: side === 0 ? 0 : LENGTH, speed: p.speed, burst: p.burst, ...(p.through && { through: true }), met: [], each: p.each });
      return;
    case "field": {
      ev.push(told(from, p, p.look, []));
      for (const { x, y } of spots(b, ev, from, p.place, p.count ?? 1))
        b.fields.push({
          id: b.nextId++, side, by, look: p.look, x, y, w: p.size[0], h: p.size[1], left: p.steps, steps: p.steps, each: p.each ?? [], met: {},
          ...(p.who && { who: p.who }), ...(p.every && { every: p.every }), ...(p.uses && { uses: p.uses }), ...(p.then && { then: p.then }), ...(p.roams && { roams: p.roams }),
        });
      return;
    }
    case "wall": {
      ev.push(told(from, p, p.look, []));
      const wide = p.place.at === "rank" ? p.place.files : 1;
      const at: Spot[] = p.place.at === "rank" ? spots(b, ev, from, p.place, 1) : ahead(first(b, from, p.place.pick, blockable(b, from, p.place)), p.place.ahead);
      for (const { x, y } of at) {
        const from = wide === 8 ? 0 : fileOf(x) - (wide >> 1);
        b.walls.push({ id: b.nextId++, side, y, left: p.steps, hp: p.hp ?? 1, from, to: from + wide - 1, by, look: p.look, ...(p.hp === undefined && { solid: true }) });
      }
      return;
    }
    case "send": {
      const at = spots(b, ev, from, p.place, p.kinds.length);
      const sent = p.kinds.flatMap((kind, i) => {
        const spot = at[i % at.length];
        if (!spot || countUnits(b, side) >= RUSH.maxUnits) return [];
        return [spawn(b, ev, side, kind, spot.x, landing(b, side, kind, spot.x, spot.y)).id];
      });
      ev.push(told(from, p, p.look ?? null, sent));
    }
  }
}

/** All 8 files, the one with the most of theirs first, equal ones in any order. */
function busiestFiles(b: Battle, side: Side): number[] {
  const n = Array.from({ length: FILES }, () => roll(b, 100));
  for (const u of b.units) if (u.side !== side) n[fileOf(u.x)]! += u.wind > 0 ? 1000 : 100;
  return n.map((v, file) => ({ v, file })).sort((p, q) => q.v - p.v).map(({ file }) => file);
}

const ahead = (us: readonly Unit[], by = 0): Spot[] => us.map((u) => ({ x: u.x, y: Math.max(100, Math.min(LENGTH - 100, u.y + u.dir * by)) }));

function spots(b: Battle, ev: RushEvent[], from: From, place: Place, count: number): Spot[] {
  const { side } = from;
  switch (place.at) {
    case "here": return [{ x: from.x, y: from.y }];
    case "piece": return ahead(pick(b, from, { ...place.pick, count: place.pick.count ?? count }, null), place.ahead);
    case "rank": {
      const y = side === 0 ? place.rank * SQUARE : LENGTH - place.rank * SQUARE;
      if (place.files === 8) return [{ x: WIDTH / 2, y }];
      return [{ x: fileX(place.files === 3 ? busiest3(walking(b, side)) : busiestFiles(b, side)[0]!), y }];
    }
    case "squares": {
      const free: Spot[] = [];
      /** Under his own feet, where nobody would see it: only if there's nowhere else. */
      const hidden: Spot[] = [];
      for (let file = 0; file < FILES; file++)
        for (let rank = place.ranks[0]; rank <= place.ranks[1]; rank++) {
          const [x, y] = [fileX(file), side === 0 ? rank * SQUARE - 500 : LENGTH - rank * SQUARE + 500];
          if (place.near !== undefined && Math.abs(file - fileOf(from.x)) > place.near) continue;
          if (!b.fields.some((f) => f.side === side && !f.roams && Math.abs(f.x - x) < 500 && Math.abs(f.y - y) < 500))
            (Math.abs(x - from.x) < (from.wide ?? -250) + 250 && Math.abs(y - from.y) < (from.deep ?? 0) ? hidden : free).push({ x, y });
        }
      if (!free.length) free.push(...hidden);
      return Array.from({ length: Math.min(count, free.length) }, () => free.splice(roll(b, free.length), 1)[0]!);
    }
    case "fields": {
      const own = b.fields.filter((f) => f.side === side && f.by === from.by && f.look === place.look).slice(0, count);
      for (const f of own) gone(ev, f, "used");
      b.fields = b.fields.filter((f) => !own.includes(f));
      return [...own.map(({ x, y }) => ({ x, y })), ...spots(b, ev, from, { at: "squares", ranks: [1, 3], near: 1 }, count - own.length)];
    }
  }
}

const gone = (ev: RushEvent[], f: Field, why: "used" | "time"): void => void ev.push({ e: "fieldGone", id: f.id, side: f.side, by: f.by, look: f.look, x: f.x, y: f.y, why });

/** Every field's step: it moves, touches what's in it, and ends. */
export function fields(b: Battle, ev: RushEvent[]): void {
  if (!b.fields.length) return;
  /** The pieces and champions a field has done something to in this step. */
  const done = new Set<number>();
  const then: Field[] = [];
  for (const f of b.fields) {
    if (f.roams) roam(b, f);
    for (const id in f.met) if (f.met[id] !== null && --f.met[id]! <= 0) delete f.met[id];
    const from: From = { side: f.side, by: f.by, x: f.x, y: f.y };
    const inside = (o: Spot & { id: number }): boolean => f.uses !== 0 && Math.abs(o.x - f.x) <= f.w && Math.abs(o.y - f.y) <= f.h && !done.has(o.id) && !(o.id in f.met);
    const touch = (id: number): void => {
      f.met[id] = f.every ?? null;
      if (f.uses) f.uses--;
      ev.push({ e: "fieldHit", id: f.id, side: f.side, by: f.by, look: f.look, unit: id });
      done.add(id);
    };
    if (f.who) {
      for (const u of b.units) {
        if ((u.side === f.side) !== (f.who === "yours") || !inside(u) || untouchable(u) || (f.each.length && !f.each.some((e) => useful(b, f.side, e, u)))) continue;
        touch(u.id);
        for (const e of f.each) does(b, ev, from, e, u);
      }
      if (f.who === "theirs" && f.each.some(feels))
        for (const c of b.champs) {
          if (c.side === f.side || !inside(c) || untouchable(c)) continue;
          touch(c.id);
          for (const e of f.each) doesToChamp(ev, from, e, c);
        }
    }
    f.left--;
    if (f.uses === 0) gone(ev, f, "used");
    else if (f.left <= 0) {
      gone(ev, f, "time");
      if (f.then) then.push(f);
    }
  }
  b.fields = b.fields.filter((f) => f.left > 0 && f.uses !== 0);
  for (const f of then) for (const p of f.then!) for (const job of plan(b, ev, { side: f.side, by: f.by, x: f.x, y: f.y }, p)) job.run();
}

/** It goes after the nearest walking piece it hasn't just touched, and up the board when there's none. */
function roam(b: Battle, f: Field): void {
  let to: Spot = { x: f.x, y: f.side === 0 ? LENGTH - f.h : f.h };
  let best = Infinity;
  for (const u of walking(b, f.side)) {
    const d = (u.x - f.x) ** 2 + (u.y - f.y) ** 2;
    if (d < best && !(u.id in f.met) && !untouchable(u)) [best, to] = [d, u];
  }
  const way = Math.sqrt((to.x - f.x) ** 2 + (to.y - f.y) ** 2);
  const part = way <= f.roams! ? 1 : f.roams! / way;
  f.x += Math.round((to.x - f.x) * part);
  f.y += Math.round((to.y - f.y) * part);
}

/** Every shot's step up its file. */
export function shots(b: Battle, ev: RushEvent[]): void {
  if (!b.shots.length) return;
  for (const s of b.shots) {
    const way = forward(s.side);
    const was = s.y;
    s.y += way * s.speed;
    const met = <T extends Spot & { id: number; side: Side; on: Unit["on"] }>(os: readonly T[]): T[] =>
      os.filter((o) => o.side !== s.side && !untouchable(o) && !s.met.includes(o.id) && Math.abs(o.x - s.x) <= 500 && (o.y - was) * way > -300 && (o.y - s.y) * way <= 300);
    const from: From = { side: s.side, by: s.by, x: s.x, y: s.y };
    let [us, cs] = [met(b.units), met(b.champs)];
    if (!us.length && !cs.length) continue;
    if (!s.through) {
      // The first one in its way, and with a burst all of theirs around that.
      const first = [...us, ...cs].sort((p, q) => (p.y - q.y) * way || p.id - q.id)[0]!;
      const by = (o: Spot & { id: number; side: Side; on: Unit["on"] }): boolean => o === first || (o.side !== s.side && !untouchable(o) && (o.x - first.x) ** 2 + (o.y - first.y) ** 2 <= s.burst ** 2);
      [us, cs] = [b.units.filter(by), b.champs.filter(by)];
      s.speed = 0;
      [from.x, from.y] = [first.x, first.y];
    }
    s.met.push(...us.map((u) => u.id), ...cs.map((c) => c.id));
    ev.push({ e: "shotHit", id: s.id, side: s.side, by: s.by, look: s.look, x: from.x, y: from.y, units: [...us, ...cs].map((o) => o.id) });
    for (const u of us) for (const e of s.each) does(b, ev, from, e, u);
    for (const c of cs) for (const e of s.each) doesToChamp(ev, from, e, c);
  }
  b.shots = b.shots.filter((s) => s.speed > 0 && s.y > 0 && s.y < LENGTH);
}
