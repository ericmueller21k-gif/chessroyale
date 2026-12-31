import { RUSH } from "@chessroyale/core";
import { between, lands, LENGTH, putStatus, WIDTH } from "../acts.ts";
import type { Battle, RushEvent, Unit } from "../types.ts";
import { has, isTurned, untouchable } from "../units.ts";
import { championDef } from "./index.ts";
import { can, fields, plan, shots, type Job } from "./parts.ts";
import type { Champ, TimedPart } from "./types.ts";

/** A champion on the board: how he walks, how he's in the way, and when he does what he does (parts.ts says how). */

const HOW = RUSH.champs;
/** As between two pieces: this close is touching, and this far apart sideways is past each other. */
const TOUCH = 30;
export const wideOf = (c: Champ): number => championDef(c.champ).wide ?? HOW.wide;
/** The nearest place to this one where all of him is on the board. */
export const whole = (def: { drawn: number }, x: number): number => Math.max(def.drawn, Math.min(WIDTH - def.drawn, x));
const lane = (radius: number, c: Champ): number => Math.round(((radius + wideOf(c)) * RUSH.lane) / 100);
/** The biggest piece's radius. */
const BIG = Math.max(...Object.values(RUSH.pieces).map((p) => p.radius));
/**
 * Whether a piece at `x` is in his way sideways, with him at `at`. As far to a side as he gets, he's in the way out to the board's edge on that side: his drawing reaches it, so nothing gets by
 * behind his back. That's also so from where the biggest piece on the outer file would touch him, and a step (`short`) before: a piece he meets can stop him there, and he looks in place.
 */
const meets = (radius: number, c: Champ, x: number, at = c.x, short: number = HOW.speed): boolean => {
  const least = Math.max(championDef(c.champ).drawn, 500 + lane(BIG, c)) + short;
  return Math.abs(at - x) < lane(radius, c) || (at <= least && x < at) || (at >= WIDTH - least && x > at);
};

/**
 * Everything the champions do in a step, before the pieces move. All that's due is decided on the board as it is, then all of it happens
 * (what helps a side before what harms the other), so it's the same whichever side's champion is asked first.
 */
export function champions(b: Battle, ev: RushEvent[]): void {
  if (!b.champs.length && !b.fields.length && !b.shots.length) return;
  const jobs: Job[] = [];
  for (const c of b.champs) {
    act(b, ev, c, jobs);
    walk(b, c);
    wearOff(c);
  }
  for (const first of [true, false]) for (const job of jobs) if (job.helps === first) job.run();
  fields(b, ev);
  shots(b, ev);
}

function act(b: Battle, ev: RushEvent[], c: Champ, jobs: Job[]): void {
  // (Slowed, his clocks run at half their speed.)
  if (untouchable(c) || has(c, "frozen") || (has(c, "slowed") && b.tick % 2)) return;
  const { passive, ult } = championDef(c.champ);
  const from = { side: c.side, by: c.champ, x: c.x, y: c.y, wide: wideOf(c), deep: HOW.deep };
  if (c.doing.length) {
    for (const d of c.doing) if (--d.in <= 0) jobs.push(...plan(b, ev, from, d.part));
    c.doing = c.doing.filter((d) => d.in > 0);
  } else if (c.ult < ult.fills) c.ult++;
  else if (ult.parts.some((p) => can(b, from, p))) {
    c.ult = 0;
    c.doing = ult.parts.flatMap(timed);
    ev.push({ e: "ult", id: c.id, side: c.side, champ: c.champ });
  }
  if (c.next > 0) c.next--;
  if (c.next > 0 || c.doing.length) return;
  const now = passive.parts.filter((p) => can(b, from, p));
  if (!now.length) return;
  c.next = passive.every;
  ev.push({ e: "passive", id: c.id, side: c.side, champ: c.champ });
  for (const p of now) jobs.push(...plan(b, ev, from, p));
}

const timed = (p: TimedPart): Champ["doing"] => Array.from({ length: p.times ?? 1 }, (_, i) => ({ in: HOW.windup + (p.at ?? 0) + i * (p.again ?? 0), part: p }));

/** He walks out, then around near where he came in, and steps in the way of a piece that comes close. He stands while he's pressed or at his ult, never walks into their pieces, and keeps clear of his friend (`apart`). */
function walk(b: Battle, c: Champ): void {
  const def = championDef(c.champ);
  const pressed = c.pressed;
  delete c.pressed;
  if (pressed || c.doing.length || untouchable(c) || has(c, "frozen") || has(c, "stuck")) return;
  const comer = b.units.filter((u) => u.side !== c.side && u.wind > 0 && !isTurned(u) && !untouchable(u) && Math.abs(u.x - c.homeX) <= HOW.wander.side
    && (u.y - c.y) * u.dir < 0 && Math.abs(u.y - c.y) < HOW.meets).sort((p, q) => Math.abs(p.y - c.y) - Math.abs(q.y - c.y) || p.id - q.id)[0];
  if (comer) {
    c.pause = 0;
    c.toX = whole(def, comer.x);
    c.toY = c.y;
  }
  const friends = b.champs.filter((o) => o !== c && o.side === c.side);
  const near = (o: Champ, x: number): boolean => Math.abs(o.x - x) < HOW.apart.walks;
  // (A fight has brought them closer than they walk: he turns away now, not when his rest is over. At the board's side he's as far as he gets.)
  if (!comer && friends.some((o) => near(o, c.x) && near(o, c.toX) && c.toX !== whole(def, o.x > c.x ? 0 : WIDTH))) {
    wander(b, c, friends);
    c.pause = 0;
  }
  if (c.pause > 0) return void c.pause--;
  const speed = has(c, "slowed") ? HOW.speed >> 1 : HOW.speed;
  const [dx, dy] = [c.toX - c.x, c.toY - c.y];
  const far = Math.sqrt(dx * dx + dy * dy);
  const part = far <= speed ? 1 : speed / far;
  const [x, y] = [c.x + Math.round(dx * part), c.y + Math.round(dy * part)];
  const nearer = (o: { x: number; y: number }): boolean => (o.x - x) ** 2 + (o.y - y) ** 2 < (o.x - c.x) ** 2 + (o.y - c.y) ** 2;
  const blocked =
    friends.some((o) => Math.abs(o.x - x) < Math.abs(o.x - c.x) && Math.abs(o.x - x) < (comer ? Math.max(HOW.apart.meets, wideOf(o) + wideOf(c)) : HOW.apart.walks))
    || b.units.some((u) => u.side !== c.side && !untouchable(u) && nearer(u) && meets(400, c, u.x, x, 0) && Math.abs(u.y - y) < 400 + HOW.deep);
  if (!blocked) [c.x, c.y] = [x, y];
  if (comer || (!blocked && (c.x !== c.toX || c.y !== c.toY))) return;
  wander(b, c, friends);
  c.pause = between(b, HOW.pause);
}

/** Where he walks next: somewhere around where he came in, on his own side of his friend and clear of him. */
function wander(b: Battle, c: Champ, friends: readonly Champ[]): void {
  const { from, to, side } = HOW.wander;
  const { drawn: least } = championDef(c.champ);
  const most = WIDTH - least;
  let [lo, hi] = [Math.max(least, c.homeX - side), Math.min(most, c.homeX + side)];
  for (const o of friends)
    if (o.x > c.x) (hi = Math.max(least, Math.min(hi, o.x - HOW.apart.walks))), (lo = Math.min(lo, hi));
    else (lo = Math.min(most, Math.max(lo, o.x + HOW.apart.walks))), (hi = Math.max(lo, hi));
  const y0 = between(b, [from, to]);
  c.toX = between(b, [lo, hi]);
  c.toY = c.side === 0 ? y0 : LENGTH - y0;
}

function wearOff(c: Champ): void {
  const burning = c.on.find((s) => s.effect === "burning");
  if (burning) c.hp -= lands(c, burning.power ?? 1);
  if (!c.on.length) return;
  for (const s of c.on) s.left--;
  c.on = c.on.filter((s) => s.left > 0);
}

/** A piece of the other side walking at him stops there (one that has walked past him, or was turned, goes on). Returns who it touches. */
export function stopAt(b: Battle, u: Unit, radius: number, from: number): Champ | null {
  if (isTurned(u)) return null;
  for (const c of b.champs) {
    if (c.side === u.side || untouchable(c) || !meets(radius, c, u.x) || (c.y - from) * u.dir <= 0) continue;
    const at = c.y - u.dir * (radius + HOW.deep);
    if ((at - u.y) * u.dir > TOUCH) continue;
    // (One he came down on is eased out, never thrown.)
    if ((u.y - at) * u.dir > 0) u.y = (from - at) * u.dir > 60 ? from - u.dir * 60 : at;
    return c;
  }
  return null;
}

/** Whether a piece may go to this x beside him: one that would walk into his side can't. */
export const wayAcross = (b: Battle, u: Unit, radius: number, x: number): boolean =>
  !b.champs.some((c) => c.side !== u.side && !untouchable(c) && !isTurned(u) && Math.abs(c.y - u.y) < Math.round((radius + HOW.deep) * 0.8) && meets(radius, c, x) && !meets(radius, c, u.x));

/** A piece that presses on him wears him down, and a fork zaps him. He hits back, unless he's frozen. */
export function press(b: Battle, ev: RushEvent[], u: Unit, hit: number, c: Champ): void {
  c.pressed = (c.pressed ?? 0) + 1;
  const back = has(c, "frozen") ? 0 : lands(u, HOW.hit[championDef(c.champ).cost - 1]!);
  u.hp -= back;
  if (b.tick % 10 === 0 && back) ev.push({ e: "hurt", unit: u.id, amount: back * 10 });
  const worn = lands(c, hit);
  c.hp -= worn;
  if (b.tick % 10 === 0 && worn) ev.push({ e: "champHurt", id: c.id, amount: worn * 10, from: u.id });
  if (u.kind !== "fork" || u.next) return;
  u.next = RUSH.fork.every;
  ev.push({ e: "zapped", side: u.side, by: u.id, units: [{ id: c.id, x: c.x, y: c.y, from: null }] });
  hurtChamp(ev, c, RUSH.fork.damage, u.id);
}

/** A knight goes over him, as it does over a piece. */
export function hopOver(ev: RushEvent[], u: Unit, radius: number, c: Champ): boolean {
  if (!u.hops || has(u, "stuck")) return false;
  u.hops--;
  putStatus(u, "hopping", 1 + Math.ceil((Math.abs(c.y - u.y) + radius + HOW.deep) / RUSH.knight.speed));
  ev.push({ e: "hopped", unit: u.id });
  return true;
}

/** A single blow. */
export function hurtChamp(ev: RushEvent[], c: Champ, full: number, from?: number): void {
  const amount = lands(c, full);
  if (amount <= 0) return;
  c.hp -= amount;
  ev.push({ e: "champHurt", id: c.id, amount, ...(from !== undefined && { from }) });
}

/** A beaten champion goes, and what was still to come of his ult with him. What he has set down stays. */
export function champsGone(b: Battle, ev: RushEvent[]): void {
  if (!b.champs.some((c) => c.hp <= 0)) return;
  for (const c of b.champs) if (c.hp <= 0) ev.push({ e: "champGone", id: c.id, side: c.side, champ: c.champ, x: c.x, y: c.y });
  b.champs = b.champs.filter((c) => c.hp > 0);
}
