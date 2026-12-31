import { RUSH } from "@chessroyale/core";
import { between, countUnits, fileOf, fileX, friendAt, homeY, lands, LENGTH, putStatus, rewind, roll, spawn, strike, turnBack, turnHome, WIDTH, zap } from "./acts.ts";
import { runEffects } from "./effects.ts";
import { champions, champsGone, hopOver, hurtChamp, press, stopAt, wayAcross } from "./champions/body.ts";
import { fillChampions, newHand, playChampion } from "./champions/hand.ts";
import type { Champ, ChampionId } from "./champions/types.ts";
import { heroOf } from "./heroes.ts";
import { cardDef } from "./registry.ts";
import { FILES, type Battle, type CardId, type Command, type Level, type PieceId, type RushEvent, type Side, type SideState, type Unit, type UnitDef } from "./types.ts";
import { baseDef, forward, has, isHero, isTurned, statusOf, unitDef, untouchable } from "./units.ts";

/** The battle itself: one `step` is 50 ms. Pure: the same seed and the same commands always give the same battle. */

/**
 * Pieces whose sides are this close (thousandths of a square) are touching. Wide enough that easing a piece off one of the two it stands
 * against (a hand and the friend it walks through) leaves it touching the other, or they'd push by turns.
 */
const TOUCH = 30;
/** Overlapping pieces are moved apart by at most this much a step. */
const APART = 90;

export function newBattle(seed: number, decks: [CardId[], CardId[]], champions: [ChampionId[], ChampionId[]] = [[], []]): Battle {
  const side = (cards: CardId[]): SideState => ({
    aim: 3, bar: RUSH.bar.start, waiting: [], points: 0, hand: [], deck: RUSH.cards.on ? [...cards] : [], discard: [], passives: [], drawIn: RUSH.cards.drawSteps, champs: newHand(),
  });
  const b: Battle = { tick: 0, seed, rng: seed >>> 0, level: 1, sides: [side(decks[0]), side(decks[1])], units: [], walls: [], champions: champions.some((deck) => deck.length > 0), champs: [], shots: [], fields: [], nextId: 1, pull: 0, over: null };
  for (const s of b.sides) {
    shuffle(b, s.deck);
    for (let i = 0; i < RUSH.cards.hand; i++) draw(b, s);
  }
  for (const side of [0, 1] as const) {
    const deck = [...champions[side]];
    shuffle(b, deck);
    b.sides[side].champs = newHand(deck);
  }
  return b;
}

function shuffle(b: Battle, cards: string[]): void {
  for (let i = cards.length - 1; i > 0; i--) {
    const j = roll(b, i + 1);
    [cards[i], cards[j]] = [cards[j]!, cards[i]!];
  }
}

/** Draws the first card the level allows (`only`: the first of that level); with none left, the played ones are shuffled back in. Null when the hand is full or nothing can be drawn. */
export function draw(b: Battle, s: SideState, only?: Level): CardId | null {
  if (s.hand.length >= RUSH.cards.max) return null;
  const ready = (): number => s.deck.findIndex((id) => (only ? cardDef(id)?.tier === only : (cardDef(id)?.tier ?? 9) <= b.level));
  let at = ready();
  if (at < 0 && !only && s.discard.length) {
    s.deck.push(...s.discard);
    s.discard = [];
    shuffle(b, s.deck);
    at = ready();
  }
  if (at < 0) return null;
  const [id] = s.deck.splice(at, 1);
  s.hand.push(id!);
  return id!;
}

export function step(b: Battle, commands: readonly Command[]): RushEvent[] {
  const ev: RushEvent[] = [];
  if (b.over) return ev;
  b.tick++;
  const level = (1 + RUSH.levelSteps.filter((at) => b.tick >= at).length) as Level;
  if (level !== b.level) {
    b.level = level;
    ev.push({ e: "level", level });
    // A new level starts with one of its own cards for each side, if there's one in the deck and room in the hand.
    for (const side of [0, 1] as const) {
      const card = draw(b, b.sides[side], level);
      if (card !== null) ev.push({ e: "drew", side, card });
    }
  }
  for (const side of [0, 1] as const) refill(b, ev, side);
  for (const side of [0, 1] as const) letOut(b, ev, side);
  for (const c of commands) obey(b, ev, c);
  champions(b, ev);
  moveAll(b, ev);
  cross(b, ev);
  bury(b, ev);
  finish(b, ev);
  return ev;
}

/** A side's own pieces past the middle, heroes and turned ones aside. */
const pastMiddle = (b: Battle, side: Side): number =>
  b.units.reduce((n, u) => n + (u.side === side && !isHero(u.kind) && !isTurned(u) && (u.y - LENGTH / 2) * forward(side) > 0 ? 1 : 0), 0);

/** What a step adds to a side's bar: more at each level, more for the side that's behind, and more for getting pieces past the middle. */
function fills(b: Battle, side: Side): number {
  const behind = Math.max(0, b.sides[1 - side]!.points - b.sides[side].points);
  const ahead = RUSH.bar.forward && RUSH.bar.forward * Math.min(RUSH.bar.forwardMost, pastMiddle(b, side));
  return Math.round((RUSH.bar.perStep * (RUSH.bar.byLevel[b.level - 1]! + RUSH.bar.behind * behind + ahead)) / 100);
}

function refill(b: Battle, ev: RushEvent[], side: Side): void {
  const s = b.sides[side];
  s.bar = Math.min(RUSH.bar.max, s.bar + fills(b, side));
  fillChampions(b, s);
  if (s.drawIn > 0) s.drawIn--;
  if (s.drawIn === 0) {
    const card = draw(b, s);
    if (card !== null) {
      s.drawIn = RUSH.cards.drawSteps;
      ev.push({ e: "drew", side, card });
    }
  }
}

function obey(b: Battle, ev: RushEvent[], c: Command): void {
  const s = b.sides[c.side];
  switch (c.do) {
    case "aim":
      s.aim = Math.max(0, Math.min(FILES - 1, Math.trunc(c.file)));
      return;
    case "send": {
      const cost = unitDef(b, c.side, c.piece).cost;
      if (s.bar < cost) return void ev.push({ e: "refused", side: c.side, why: "bar" });
      if (countUnits(b, c.side) + s.waiting.length >= RUSH.maxUnits) return void ev.push({ e: "refused", side: c.side, why: "full" });
      if (!setOff(b, ev, c.side, c.piece, s.aim)) {
        if (s.waiting.length >= RUSH.waits) return void ev.push({ e: "refused", side: c.side, why: "full" });
        s.waiting.push({ piece: c.piece, file: s.aim });
      }
      s.bar -= cost;
      return;
    }
    case "champ":
      return playChampion(b, ev, c.side, c.slot, c.champ);
    case "card": {
      const at = s.hand.indexOf(c.card);
      const card = cardDef(c.card);
      if (at < 0 || !card) return;
      if (card.tier > b.level) return void ev.push({ e: "refused", side: c.side, why: "level" });
      if (s.bar < card.cost) return void ev.push({ e: "refused", side: c.side, why: "bar" });
      s.bar -= card.cost;
      s.hand.splice(at, 1);
      ev.push({ e: "card", side: c.side, card: card.id, file: s.aim });
      if (card.type === "passive") s.passives.push(card.id);
      else if (!card.once) s.discard.push(card.id);
      runEffects(b, ev, c.side, s.aim, card.effects);
      return;
    }
  }
}

/** Puts a piece on its home square, if that's clear of friends and the side has fewer than its most pieces. */
function setOff(b: Battle, ev: RushEvent[], side: Side, piece: PieceId, file: number): boolean {
  if (countUnits(b, side) >= RUSH.maxUnits || friendAt(b, side, piece, fileX(file), homeY(side))) return false;
  spawn(b, ev, side, piece, fileX(file), homeY(side));
  return true;
}

/** The pieces that wait set off by themselves, the first sent first. */
function letOut(b: Battle, ev: RushEvent[], side: Side): void {
  const s = b.sides[side];
  if (s.waiting.length) s.waiting = s.waiting.filter((w) => !setOff(b, ev, side, w.piece, w.file));
}

/** One piece's part in this step. `vy` is what it's really doing once the pushing is settled. */
interface Mover {
  u: Unit;
  def: UnitDef;
  /** Walking on its own wind this step. */
  going: boolean;
  push: number;
  hit: number;
  vx: number;
  vy: number;
  /** Nothing touches it. */
  ghost: boolean;
  line: number;
}

const scaled = (n: number, percent: number): number => Math.round((n * percent) / 100);

function mover(b: Battle, u: Unit): Mover {
  const def = unitDef(b, u.side, u.kind);
  const still = has(u, "frozen") || has(u, "lifted");
  const going = u.wind > 0 && !still;
  let speed = def.speed;
  let push = def.push;
  let hit = def.hit;
  for (const s of u.on) {
    if (s.effect === "slowed") speed = scaled(speed, 100 - (s.power ?? 50));
    else if (s.effect === "hasted") speed = scaled(speed, 100 + (s.power ?? 50));
    else if (s.effect === "strong") {
      push = scaled(push, 100 + (s.power ?? 50));
      hit = scaled(hit, 100 + (s.power ?? 50));
    }
    else if (s.effect === "stuck") speed = 0;
  }
  if (!going) return { u, def, going, push: scaled(push, RUSH.deadWeight), hit: 0, vx: 0, vy: 0, ghost: untouchable(u), line: -1 };
  if (isTurned(u)) speed = scaled(speed, RUSH.turnedSpeed);
  let vx = 0;
  let vy = speed * u.dir;
  if (has(u, "hopping")) vy = RUSH.knight.speed * u.dir;
  switch (u.kind) {
    case "bishop":
      vx = speed * u.dx;
      break;
    case "passer":
      if (u.dx === 0 && --u.next! <= 0) {
        u.dx = u.x < 1000 ? 1 : u.x > WIDTH - 1000 ? -1 : roll(b, 2) ? 1 : -1;
        u.next = between(b, RUSH.passer.every);
      }
      vx = speed === 0 ? 0 : RUSH.passer.speed * u.dx;
      break;
    case "jester":
      if (--u.next! <= 0) {
        u.dx = (roll(b, 3) - 1) as -1 | 0 | 1;
        u.next = between(b, RUSH.jester.every);
      }
      vx = scaled(speed, RUSH.jester.sideways) * u.dx;
      break;
    case "king":
      if (u.resting) vy = 0;
      break;
    case "fork":
      if (u.next! > 0) u.next!--;
      break;
  }
  return { u, def, going, push, hit, vx, vy, ghost: untouchable(u), line: -1 };
}

/** What it does lands on the other side: a king's stomp, and most heroes' tricks. */
const harms = (u: Unit): boolean => u.kind === "king" || (isHero(u.kind) && heroOf(u.kind).trick.some((e) => ("who" in e ? e.who !== "yours" : e.do === "zapSame" || e.do === "pull")));

/**
 * What a walking king, broker or hero does by the clock. Everyone's clock is read first, then all of it happens (what helps a side before what
 * harms the other, so a shield is up in time for a blow of the same step), then all move: it's the same whichever side's piece is asked first.
 */
function tricks(b: Battle, ev: RushEvent[]): void {
  const due = b.units.filter((u) => {
    if (u.wind <= 0 || has(u, "frozen") || !(u.kind === "king" || isHero(u.kind) || (u.kind === "broker" && !isTurned(u)))) return false;
    return --u.next! <= 0;
  });
  for (const u of [...due.filter((u) => !harms(u)), ...due.filter(harms)]) {
    if (u.kind === "king") {
      u.next = u.resting ? RUSH.king.walk : RUSH.king.rest;
      if (u.resting) delete u.resting;
      else {
        u.resting = true;
        stomp(b, ev, u);
      }
    } else if (u.kind === "broker") {
      u.next = RUSH.broker.every;
      const y = u.y + u.dir * (unitDef(b, u.side, u.kind).radius + RUSH.pieces.tiny.radius);
      if (countUnits(b, u.side) < RUSH.maxUnits && y > 0 && y < LENGTH) spawn(b, ev, u.side, "tiny", u.x, y);
    } else {
      const hero = heroOf(u.kind);
      u.next = hero.every;
      const file = fileOf(u.x);
      const acted: RushEvent & { e: "acted" } = { e: "acted", unit: u.id, side: u.side, hero: u.kind.slice("hero:".length), file, trick: hero.trick, units: [] };
      ev.push(acted);
      acted.units = [...new Set(runEffects(b, ev, u.side, file, hero.trick).map((v) => v.id))];
    }
  }
}

/** Everyone near him turns around, one in the air too. A queen stands her ground, and a bishop comes in from the side, so it misses them. */
function stomp(b: Battle, ev: RushEvent[], king: Unit): void {
  ev.push({ e: "stomped", unit: king.id, x: king.x, y: king.y });
  for (const u of b.units) if (u.side !== king.side && u.kind !== "queen" && u.kind !== "bishop" && near(king, u, RUSH.king.reach)) turnHome(ev, u);
}

type Spot = { x: number; y: number };
const near = (a: Spot, b: Spot, reach: number): boolean => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= reach * reach;
/** How far apart two pieces' middles must be sideways to pass each other. */
const lane = (a: Mover, b: Mover): number => scaled(a.def.radius + b.def.radius, RUSH.lane);
/** A hand walks through its friends, winding them as it goes. */
const through = (a: Mover, b: Mover): boolean => a.ghost || b.ghost || (a.u.side === b.u.side && (a.u.kind === "hand" || b.u.kind === "hand"));

function moveAll(b: Battle, ev: RushEvent[]): void {
  // (A list of its own: a broker's new pawn starts to walk on the next step.)
  const here = [...b.units];
  tricks(b, ev);
  const ms = here.map((u) => mover(b, u));
  if (b.pull > 0) {
    b.pull--;
    for (const { u } of ms) {
      u.x += Math.max(-60, Math.min(60, WIDTH / 2 - u.x));
      u.y += Math.max(-60, Math.min(60, LENGTH / 2 - u.y));
    }
    return;
  }
  sideways(b, ev, ms);
  straighten(ms);
  const pressed = pushing(ms);
  const against: [Mover, Champ][] = [];
  for (const m of ms) {
    const from = m.u.y;
    advance(b, m);
    const champ = m.ghost || has(m.u, "shoved") ? null : stopAt(b, m.u, m.def.radius, from);
    if (champ) against.push([m, champ]);
  }
  separate(ms);
  walls(b, ev);
  for (const m of ms) delete m.u.against;
  for (const [m, champ] of against) {
    m.u.against = champ.id;
    if (m.going && !hopOver(ev, m.u, m.def.radius, champ)) press(b, ev, m.u, m.hit, champ);
  }
  const hurt = new Map<Unit, number>();
  for (const [low, high] of pressed) meet(b, ev, low, high, hurt);
  // Wear is told once every half second, in one sum, so the screen isn't told 20 times a second.
  for (const [u, amount] of hurt) {
    u.hp -= amount;
    if (b.tick % 10 === 0) ev.push({ e: "hurt", unit: u.id, amount: amount * 10 });
  }
  for (const m of ms) if (m.u.kind === "hand" && m.going) windFriends(ev, m, ms);
  for (const { u, going } of ms) wearOff(ev, u, going);
}

/** A pull can leave a straight walker between two files: it eases to the middle of the nearer one as it walks. */
function straighten(ms: readonly Mover[]): void {
  for (const { u, vx, vy } of ms) {
    if (!vy || vx || u.kind === "bishop" || u.kind === "jester") continue;
    u.x += Math.max(-60, Math.min(60, fileX(fileOf(u.x)) - u.x));
  }
}

/** The sideways walkers. One that runs into another's side bounces off it. */
function sideways(b: Battle, ev: RushEvent[], ms: readonly Mover[]): void {
  for (const m of ms) {
    if (!m.vx) continue;
    const { u, def } = m;
    const vx = u.against !== undefined ? scaled(m.vx, RUSH.bishop.pressed) : m.vx;
    let x = u.x + vx;
    if (x < def.radius || x > WIDTH - def.radius) {
      x = Math.max(def.radius, Math.min(WIDTH - def.radius, x));
      u.dx = -u.dx as -1 | 1;
    } else if (!m.ghost && !wayAcross(b, u, def.radius, x)) {
      u.dx = -u.dx as -1 | 1;
      x = u.x;
    } else if (!m.ghost) {
      const hit = ms.find((o) => o !== m && !through(m, o) && Math.abs(o.u.y - u.y) < scaled(def.radius + o.def.radius, 70)
        && Math.abs(o.u.x - x) < lane(m, o) && Math.abs(o.u.x - u.x) >= lane(m, o));
      if (hit) {
        u.dx = -u.dx as -1 | 1;
        x = u.x;
        if (hit.u.side !== u.side) {
          ev.push({ e: "bumped", a: u.id, b: hit.u.id, x: (u.x + hit.u.x) >> 1, y: (u.y + hit.u.y) >> 1 });
          touch(ev, ms, m, hit);
          touch(ev, ms, hit, m);
        }
      }
    }
    // A passed pawn stops at the next file's middle.
    if (u.kind === "passer") {
      const middle = fileX(Math.floor(u.x / 1000));
      const next = u.x === middle ? middle + 1000 * Math.sign(x - u.x) : (u.x < middle) === (x > u.x) ? middle : middle + 1000 * Math.sign(x - u.x);
      if (x !== u.x && (x - next) * Math.sign(x - u.x) >= 0) {
        x = next;
        u.dx = 0;
      }
    }
    u.x = x;
  }
}

/**
 * Pieces that touch front to back move as one line: the push of everyone walking up against the push of everyone walking down, slowed by
 * whoever isn't walking. Even lines stand still. Returns the pairs that touch, the lower one first.
 */
function pushing(ms: readonly Mover[]): [Mover, Mover][] {
  const near: [Mover, Mover][] = [];
  for (let i = 0; i < ms.length; i++)
    for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i]!;
      const c = ms[j]!;
      const gap = Math.abs(a.u.y - c.u.y) - a.def.radius - c.def.radius;
      if (gap > TOUCH || Math.abs(a.u.x - c.u.x) >= lane(a, c) || through(a, c)) continue;
      near.push(ordered(a, c));
    }
  const pairs: [Mover, Mover][] = [];
  const lines: Mover[][] = [];
  for (let again = true; again; ) {
    again = false;
    for (let i = 0; i < near.length; i++) {
      const [low, high] = near[i]!;
      if (low.line >= 0 && low.line === high.line) continue;
      if (low.vy <= high.vy) continue;
      const all = [...(low.line >= 0 ? lines[low.line]! : [low]), ...(high.line >= 0 ? lines[high.line]! : [high])];
      for (const m of all) m.line = lines.length;
      lines.push(all);
      settle(all);
      again = true;
    }
  }
  for (const p of near) if (p[0].line >= 0 && p[0].line === p[1].line) pairs.push(p);
  return pairs;
}

function settle(line: readonly Mover[]): void {
  const ups: number[] = [];
  const downs: number[] = [];
  let dead = 0;
  let upSpeed = Infinity;
  let downSpeed = Infinity;
  for (const { u, def, going, push } of line) {
    if (!going) dead += push;
    else (u.dir === 1 ? ups : downs).push(push);
    if (going) {
      const speed = u.resting || has(u, "stuck") ? 0 : def.speed;
      if (u.dir === 1) upSpeed = Math.min(upSpeed, speed);
      else downSpeed = Math.min(downSpeed, speed);
    }
  }
  // (Only the strongest few of a line push.)
  const most = (pushes: number[]): number => pushes.sort((p, q) => q - p).slice(0, RUSH.pushers).reduce((n, p) => n + p, 0);
  const [up, down] = [most(ups), most(downs)];
  const net = up - down;
  const v = net === 0 ? 0 : Math.trunc(((net > 0 ? upSpeed : downSpeed) * net) / (up + down + dead));
  for (const m of line) m.vy = v;
}

function advance(b: Battle, m: Mover): void {
  const { u, vy } = m;
  if (has(u, "shoved")) {
    const home = homeY(u.side);
    u.y -= forward(u.side) * Math.min(100, Math.max(0, (u.y - home) * forward(u.side)));
    return;
  }
  const from = u.y;
  u.y += vy;
  // A wall stops the other side's pieces, and what presses on it wears it down.
  if (m.ghost || !b.walls.length) return;
  for (const w of b.walls) {
    if (w.side === u.side || (w.from !== undefined && (u.x < w.from * 1000 || u.x >= (w.to! + 1) * 1000)) || (w.by && isTurned(u))) continue;
    const front = u.dir * m.def.radius;
    if ((from + front - w.y) * u.dir <= TOUCH && (u.y + front - w.y) * u.dir > 0) {
      u.y = w.y - front;
      if (m.going && !w.solid) w.hp -= m.hit;
    }
  }
}

function walls(b: Battle, ev: RushEvent[]): void {
  if (!b.walls.length) return;
  for (const w of b.walls) {
    w.left--;
    if (w.by && (w.left <= 0 || w.hp <= 0)) ev.push({ e: "wallGone", id: w.id, side: w.side, by: w.by, look: w.look!, y: w.y, why: w.hp <= 0 ? "broken" : "time" });
  }
  b.walls = b.walls.filter((w) => w.left > 0 && w.hp > 0);
}

/** Two pieces, the lower one first. Side by side, white is lower, and of two friends the one sent later is behind. */
function ordered(a: Mover, c: Mover): [Mover, Mover] {
  const up = a.u.y - c.u.y || a.u.side - c.u.side || (a.u.id - c.u.id) * -forward(a.u.side);
  return up < 0 ? [a, c] : [c, a];
}

/**
 * Pieces that overlap are eased apart: of two friends the one behind steps back, of two enemies both do. Nobody is moved off the board by it.
 * Each pair is measured where the pieces stood, and a piece moves once, by at most APART: among many at once (a pull ending) none leaps, and
 * the order they're asked in changes nothing.
 */
function separate(ms: readonly Mover[]): void {
  const by = new Map<Mover, number>();
  const ease = (m: Mover, n: number): void => void by.set(m, (by.get(m) ?? 0) + n);
  for (let i = 0; i < ms.length; i++)
    for (let j = i + 1; j < ms.length; j++) {
      const a = ms[i]!;
      const c = ms[j]!;
      const over = a.def.radius + c.def.radius - Math.abs(a.u.y - c.u.y);
      if (over <= 0 || Math.abs(a.u.x - c.u.x) >= lane(a, c) || through(a, c)) continue;
      const [low, high] = ordered(a, c);
      if (low.u.side !== high.u.side) {
        ease(low, -Math.ceil(over / 2));
        ease(high, Math.ceil(over / 2));
      } else if (forward(low.u.side) === 1) ease(low, -over);
      else ease(high, over);
    }
  for (const [m, n] of by) {
    const y = m.u.y + Math.max(-APART, Math.min(APART, n));
    m.u.y = n > 0 ? Math.max(m.u.y, Math.min(LENGTH - RUSH.startY, y)) : Math.min(m.u.y, Math.max(RUSH.startY, y));
  }
}

/** Two pieces pressed together, front to back. */
function meet(b: Battle, ev: RushEvent[], low: Mover, high: Mover, hurt: Map<Unit, number>): void {
  if (low.u.side !== high.u.side) fight(b, ev, low, high, hurt);
  hop(b, ev, low, high, 1);
  hop(b, ev, high, low, -1);
}

function fight(b: Battle, ev: RushEvent[], low: Mover, high: Mover, hurt: Map<Unit, number>): void {
  if (low.u.against === undefined && high.u.against === undefined && b.tick % 10 === 0) ev.push({ e: "bumped", a: low.u.id, b: high.u.id, x: (low.u.x + high.u.x) >> 1, y: (low.u.y + high.u.y) >> 1 });
  low.u.against = high.u.id;
  high.u.against = low.u.id;
  // Two walking the same way (one of them turned) don't fight.
  if (low.u.dir !== high.u.dir || !low.going || !high.going) {
    for (const [from, to] of [[low, high], [high, low]] as const)
      if (from.going && !has(to.u, "shielded")) hurt.set(to.u, (hurt.get(to.u) ?? 0) + lands(to.u, from.hit));
  }
  touch(ev, b.units, low, high);
  touch(ev, b.units, high, low);
}

/**
 * Over the piece in front and whatever stands packed behind it, down right behind the last. A line longer than the hops it has left leaves
 * it nowhere to land, so it stays and fights: three pawns stop a knight.
 */
function hop(b: Battle, ev: RushEvent[], m: Mover, over: Mover, way: 1 | -1): void {
  const { u } = m;
  if (!u.hops || !m.going || u.dir !== way || has(u, "stuck")) return;
  const wide = 2 * m.def.radius;
  let last = over.u;
  let count = 1;
  for (let more = true; more; ) {
    more = false;
    for (const o of b.units) {
      if (o === u || o === last || untouchable(o) || (o.y - last.y) * way <= 0) continue;
      const [r, s] = [unitDef(b, o.side, o.kind).radius, unitDef(b, last.side, last.kind).radius];
      if (Math.abs(o.x - u.x) >= scaled(r + m.def.radius, RUSH.lane) || (o.y - last.y) * way - r - s >= wide) continue;
      last = o;
      count++;
      more = true;
      break;
    }
  }
  if (count > u.hops) return;
  u.hops -= count;
  const def = unitDef(b, last.side, last.kind);
  const far = Math.abs(last.y - u.y) + m.def.radius + def.radius;
  const meeting = last.wind > 0 && last.dir !== u.dir && !has(last, "frozen") ? def.speed : 0;
  putStatus(u, "hopping", 1 + Math.ceil(far / (RUSH.knight.speed + meeting)));
  ev.push({ e: "hopped", unit: u.id });
}

/** What a piece does to one of the other side it touches, besides pushing. */
function touch(ev: RushEvent[], all: readonly (Unit | Mover)[], m: Mover, other: Mover): void {
  if (!m.going || other.ghost) return;
  // (Every turn takes some of a jester's own wind.)
  if (m.u.kind === "jester" && turnHome(ev, other.u)) m.u.wind = Math.max(1, m.u.wind - RUSH.jester.turnWind);
  if (m.u.kind === "fork" && !m.u.next) {
    m.u.next = RUSH.fork.every;
    const kin = all.map((a) => ("u" in a ? a.u : a)).filter((u) => u.kind === other.u.kind && u.side === other.u.side && !untouchable(u));
    zap(ev, m.u.side, m.u.id, other.u, kin, RUSH.fork.damage, RUSH.fork.link);
  }
}

function windFriends(ev: RushEvent[], hand: Mover, ms: readonly Mover[]): void {
  for (const o of ms) {
    const { u } = o;
    if (u.side !== hand.u.side || u.kind === "hand" || o.ghost || hand.u.wound!.includes(u.id)) continue;
    const reach = hand.def.radius + o.def.radius;
    if (Math.abs(u.x - hand.u.x) >= lane(hand, o) || Math.abs(u.y - hand.u.y) >= reach) continue;
    hand.u.wound!.push(u.id);
    turnBack(ev, u);
    rewind(ev, u, RUSH.hand.winds, hand.u.id);
  }
}

/** The step's end for one piece: its wind, its statuses and its rest. */
function wearOff(ev: RushEvent[], u: Unit, going: boolean): void {
  const burning = statusOf(u, "burning");
  if (burning) u.hp -= lands(u, burning.power ?? 1);
  // (A queen walking back keeps her wind, so one jester is never enough to stop her.)
  if (going && !(u.kind === "queen" && u.back)) u.wind = Math.max(0, u.wind - 1);
  // (A turned piece comes back by itself. At 0 it has been turned once, and never is again.)
  if (going && u.back && --u.back === 0) turnBack(ev, u);
  if (going && u.wind === 0) ev.push({ e: "stopped", unit: u.id });
  if (u.on.length) {
    for (const s of u.on) s.left--;
    u.on = u.on.filter((s) => s.left > 0);
  }
}

/** Pieces that have left the board: over the far edge or the near one, the side attacking that edge gets the points. */
function cross(b: Battle, ev: RushEvent[]): void {
  b.units = b.units.filter((u) => {
    if (u.y > 0 && u.y < LENGTH) return true;
    const side: Side = u.y >= LENGTH ? 0 : 1;
    // A side's own upgrades never add to what the other side gets.
    const points = (side === u.side ? unitDef(b, side, u.kind).points : baseDef(u.kind).points) + (b.champions ? RUSH.champs.extraPoints[b.level - 1]! : 0);
    const s = b.sides[side];
    s.points += points;
    // (A broker's tiny pawns give no bar back, or a row of brokers would pay for itself.)
    if (side === u.side && u.kind !== "tiny") s.bar = Math.min(RUSH.bar.max, s.bar + RUSH.bar.crossBack);
    ev.push({ e: "crossed", unit: u.id, side, kind: u.kind, points, x: u.x });
    return false;
  });
}

/** Beaten pieces go, and a stopped one never does by itself; a clock that's beaten or run down bursts, and the burst can set off the next one. */
function bury(b: Battle, ev: RushEvent[]): void {
  const zapped = new Set(ev.flatMap((e) => (e.e === "zapped" ? e.units.map((u) => u.id) : [])));
  for (let again = true; again; ) {
    again = false;
    for (const u of [...b.units]) {
      const beaten = u.hp <= 0;
      const burst = u.kind === "clock" && (beaten || u.wind === 0);
      if (!beaten && !burst) continue;
      b.units.splice(b.units.indexOf(u), 1);
      ev.push({ e: "gone", unit: u.id, kind: u.kind, side: u.side, x: u.x, y: u.y, why: burst ? "burst" : zapped.has(u.id) ? "zapped" : "beaten" });
      if (!burst) continue;
      again = true;
      ev.push({ e: "burst", unit: u.id, x: u.x, y: u.y });
      for (const o of b.units) if (o.side !== u.side && !untouchable(o) && near(u, o, RUSH.clock.reach)) strike(ev, o, RUSH.clock.damage);
      for (const c of b.champs) if (c.side !== u.side && !untouchable(c) && near(u, c, RUSH.clock.reach)) hurtChamp(ev, c, RUSH.clock.damage, u.id);
    }
  }
  champsGone(b, ev);
}

function finish(b: Battle, ev: RushEvent[]): void {
  const [mine, theirs] = [b.sides[0].points, b.sides[1].points];
  const late = b.tick >= RUSH.endStep;
  // Level on points, both over the target or at the whistle: the next to cross wins.
  if (mine === theirs || (Math.max(mine, theirs) < RUSH.target && !late)) return;
  const winner: Side = mine > theirs ? 0 : 1;
  b.over = { winner, why: Math.max(mine, theirs) >= RUSH.target ? "points" : "time" };
  ev.push({ e: "over", winner });
}
