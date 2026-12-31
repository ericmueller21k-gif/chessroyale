import { RUSH } from "@chessroyale/core";
import { fileOf, fileX, LENGTH, roll, WIDTH } from "./acts.ts";
import { cardDef } from "./registry.ts";
import { FILES, SQUARE, type Battle, type CardDef, type Command, type PieceId, type Side, type Unit, type UnitKind } from "./types.ts";
import { forward, has, isHero, unitDef } from "./units.ts";

export type BotSkill = "easy" | "normal" | "hard";

interface Send { piece: PieceId; file: number; notches: number }

/** What the computer keeps between steps. Start it with `newBotMemory(seed)`, one for each battle and side. */
export interface BotMemory {
  rng: number;
  /** The step it decides at next, and the one its arrow can move at next. */
  think: number;
  move: number;
  /** What it's about to send, in order. */
  plan: Send[];
  /** What it's saving the bar for. */
  want: PieceId | null;
  /** The step it first saw each of the other side's pieces, and the ones it has answered (until when it leaves them be). */
  seen: Record<number, number>;
  answered: Record<number, number>;
}

export const newBotMemory = (seed: number): BotMemory => ({ rng: seed >>> 0, think: 20, move: 0, plan: [], want: null, seen: {}, answered: {} });

/** What answers each piece, best first. */
const ANSWERS: Readonly<Record<PieceId | "tiny", readonly PieceId[]>> = {
  pawn: ["fork", "pawn", "king", "rook"],
  passer: ["pawn", "hand", "fork"],
  knight: ["king", "jester", "clock"],
  bishop: ["pawn", "clock", "fork", "rook"],
  rook: ["pawn", "clock", "rook"],
  queen: ["jester", "rook", "clock"],
  king: ["rook", "clock", "bishop"],
  jester: ["fork", "rook"],
  clock: ["rook", "pawn"],
  hand: ["pawn", "fork"],
  fork: ["rook", "king", "clock"],
  broker: ["fork", "pawn", "queen"],
  tiny: ["pawn", "fork"],
};
/** Many of one kind at once: what gets the most out of it. A knight goes over pawns, and a clock or a fork takes several with it. */
const CROWDS: Readonly<Partial<Record<PieceId | "tiny", readonly PieceId[]>>> = {
  pawn: ["knight", "fork", "knight", "clock"],
  tiny: ["fork", "knight"],
  rook: ["knight", "bishop"],
};
/** What it attacks with, and how often each comes up. A rook goes with a hand behind it, and pawns go in twos. */
const ATTACKS: readonly (readonly [PieceId, number])[] = [
  ["pawn", 5], ["passer", 4], ["knight", 4], ["bishop", 4], ["rook", 3], ["queen", 2], ["king", 3], ["jester", 3], ["fork", 3], ["broker", 3], ["clock", 1],
];

export function botCommands(b: Battle, side: Side, skill: BotSkill, memory: BotMemory): Command[] {
  if (b.over) return [];
  const how = RUSH.bot[skill];
  const s = b.sides[side];
  const dice = { rng: memory.rng } as Battle;
  const pick = (n: number): number => roll(dice, n);
  try {
    for (const u of b.units) if (u.side !== side && !has(u, "hidden")) memory.seen[u.id] ??= b.tick;
    if (!s.winding && b.tick >= memory.think) {
      memory.think = b.tick + how.think + pick(how.think);
      const answer = defend(b, side, how.sees, memory, pick, how.wrong);
      // An answer comes before an attack that hasn't started.
      if (answer) memory.plan = [answer];
      else if (pick(100) < how.cards) {
        const card = playCard(b, side, pick);
        if (card) return card;
      }
      if (!memory.plan.length) memory.plan = attack(b, side, how.keep, memory, pick);
    }
    const next = memory.plan[0];
    if (!next) return [];
    const cost = unitDef(b, side, next.piece).notchCost;
    if (s.winding) {
      // It lets go when the notches are in, or when the bar has run dry on the way.
      if (s.winding.notches < next.notches && s.bar >= cost) return [];
      memory.plan.shift();
      return [{ side, do: "send" }];
    }
    if (s.aim !== next.file) {
      if (b.tick < memory.move) return [];
      memory.move = b.tick + how.aim;
      return [{ side, do: "aim", file: s.aim + Math.sign(next.file - s.aim) }];
    }
    return s.bar >= cost * Math.max(1, next.notches - 1) ? [{ side, do: "wind", piece: next.piece }] : [];
  } finally {
    memory.rng = dice.rng;
  }
}

type Pick = (n: number) => number;

/** Notches for so many squares, and one to spare. */
function notchesTo(b: Battle, side: Side, piece: PieceId, squares: number): number {
  const d = unitDef(b, side, piece);
  const pace = piece === "king" ? (d.speed * RUSH.king.walk) / (RUSH.king.walk + RUSH.king.rest) : d.speed;
  return Math.max(1, Math.min(d.notches, 1 + Math.ceil((squares * SQUARE) / (pace * d.windPerNotch))));
}

/** Where a piece will be, sideways, after so many steps: a bishop bounces off the board's sides. */
function xIn(u: Unit, speed: number, steps: number): number {
  if (u.kind !== "bishop") return u.x;
  const span = 2 * WIDTH;
  const x = (((u.x + u.dx * speed * steps) % span) + span) % span;
  return x > WIDTH ? span - x : x;
}

const farFrom = (u: Unit, side: Side): number => (side === 0 ? u.y : LENGTH - u.y);

/** The most pressing of the other side's pieces on its way here that nothing of ours is dealing with, and the piece that answers it. */
function defend(b: Battle, side: Side, sees: number, memory: BotMemory, pick: Pick, wrong: number): Send | null {
  const them = (1 - side) as Side;
  const s = b.sides[side];
  let worst: { u: Unit; weight: number; steps: number } | null = null;
  for (const u of b.units) {
    if (u.side === side || u.dir !== forward(them) || has(u, "hidden") || u.wind === 0) continue;
    if (b.tick - (memory.seen[u.id] ?? b.tick) < sees || (memory.answered[u.id] ?? 0) > b.tick) continue;
    const def = unitDef(b, them, u.kind);
    const far = farFrom(u, side);
    const steps = far / def.speed;
    // It won't get here on the wind it has: left alone until it's close.
    // (A rook never does, but a hand is often on its way to it.)
    if (steps > u.wind * 1.15 && far > (u.kind === "rook" ? 4500 : 1500)) continue;
    const met = b.units.some((o) => o.side === side && o.dir === forward(side) && o.wind > 0 && Math.abs(o.x - u.x) < 600 && farFrom(o, side) < far + 200);
    if (met && (u.kind !== "queen" || far > 4000)) continue;
    const weight = (def.points * 1000) / (steps + 40);
    if (!worst || weight > worst.weight) worst = { u, weight, steps };
  }
  if (!worst) return null;
  const { u, steps } = worst;
  memory.answered[u.id] = b.tick + 70;
  const known: UnitKind = isHero(u.kind) ? "queen" : u.kind;
  const answers = ANSWERS[known as PieceId | "tiny"].filter((p) => s.bar >= unitDef(b, side, p).notchCost * 2);
  if (!answers.length) return null;
  const amiss = pick(100) < wrong;
  let piece = answers[pick(3) === 0 ? pick(answers.length) : 0]!;
  let file = fileOf(xIn(u, unitDef(b, them, u.kind).speed, Math.max(0, steps * 0.5)));
  if (amiss) {
    if (pick(2)) file = Math.max(0, Math.min(FILES - 1, file + (pick(2) ? 1 : -1)));
    else piece = ATTACKS[pick(ATTACKS.length)]![0];
  }
  // Enough wind to win and walk on across; a pawn only holds the file, and a clock goes off where they meet.
  const meet = Math.max(1, Math.ceil(farFrom(u, side) / SQUARE / 2));
  const squares = piece === "clock" ? meet : piece === "pawn" ? meet + 3 : 8;
  const notches = Math.min(notchesTo(b, side, piece, squares), Math.floor(s.bar / unitDef(b, side, piece).notchCost));
  return { piece, file, notches };
}

/** Something of its own, once the bar holds enough to answer back as well. */
function attack(b: Battle, side: Side, keep: number, memory: BotMemory, pick: Pick): Send[] {
  const s = b.sides[side];
  // A stopped or turned piece of ours worth saving is worth a hand.
  const lost = b.units.find((u) => u.side === side && unitDef(b, side, u.kind).points >= 3 && (u.wind < 25 || u.dir !== forward(side)) && farFrom(u, side) > 1500);
  if (lost && pick(3) > 0 && s.bar >= 1500) return [{ piece: "hand", file: fileOf(lost.x), notches: notchesTo(b, side, "hand", farFrom(lost, side) / SQUARE + 1) }];
  let at = pick(ATTACKS.reduce((n, [, w]) => n + w, 0));
  // Many of one kind coming: what beats that kind, on the file with the most of them.
  const crowd = crowdOf(b, side);
  if (crowd && !memory.want && pick(100) < 60) {
    const answers = CROWDS[crowd.kind] ?? ANSWERS[crowd.kind].slice(0, 2);
    const piece = (memory.want = answers[pick(answers.length)]!);
    const notches = notchesTo(b, side, piece, 8);
    if (s.bar >= unitDef(b, side, piece).notchCost * notches + keep / 2) {
      memory.want = null;
      return [{ piece, file: crowd.file, notches }];
    }
    return [];
  }
  const piece = (memory.want ??= ATTACKS.find(([, w]) => (at -= w) < 0)![0]);
  const notches = notchesTo(b, side, piece, 8);
  const cost = unitDef(b, side, piece).notchCost * notches;
  if (s.bar < Math.min(RUSH.bar.max - 200, cost + keep)) return [];
  memory.want = null;
  // The file with the fewest of theirs in the way; a knight goes over two.
  const inTheWay = (file: number): number =>
    b.units.filter((u) => u.side !== side && Math.abs(u.x - fileX(file)) < 700).length * (piece === "knight" ? 0 : 3)
    + b.units.filter((u) => u.side === side && u.wind === 0 && Math.abs(u.x - fileX(file)) < 700).length + Math.abs(file - s.aim) / 8;
  const files = Array.from({ length: FILES }, (_, f) => ({ f, n: inTheWay(f) + pick(3) })).sort((p, q) => p.n - q.n);
  const file = files[0]!.f;
  const first: Send = { piece, file, notches };
  if (piece === "rook") return [first, { piece: "hand", file, notches: notchesTo(b, side, "hand", 7) }];
  if (piece === "pawn" && pick(2)) return [first, first];
  return [first];
}

/** The kind the other side has at least four of on the board, and the file they're thickest on. */
function crowdOf(b: Battle, side: Side): { kind: PieceId | "tiny"; file: number } | null {
  const kinds = new Map<UnitKind, Unit[]>();
  for (const u of b.units) if (u.side !== side && !isHero(u.kind) && !has(u, "hidden")) kinds.set(u.kind, [...(kinds.get(u.kind) ?? []), u]);
  let most: Unit[] = [];
  for (const us of kinds.values()) if (us.length > most.length) most = us;
  if (most.length < 4) return null;
  const files = Array.from({ length: FILES }, (_, f) => most.filter((u) => fileOf(u.x) === f).length);
  return { kind: most[0]!.kind as PieceId | "tiny", file: files.indexOf(Math.max(...files)) };
}

/** The card that would do the most right now, on the file where it does it, if any is worth its cost. */
function playCard(b: Battle, side: Side, pick: Pick): Command[] | null {
  const s = b.sides[side];
  let best: { card: CardDef; file: number; worth: number } | null = null;
  for (const id of s.hand) {
    const card = cardDef(id);
    if (!card || card.tier > b.level || card.cost > s.bar) continue;
    for (let file = 0; file < FILES; file++) {
      const worth = worthOf(b, side, card, file) - card.cost + pick(400);
      if (worth > 0 && (!best || worth > best.worth)) best = { card, file, worth };
      if (card.aim !== "file") break;
    }
  }
  if (!best) return null;
  const file = best.card.aim === "file" ? best.file : s.aim;
  return [{ side, do: "aim", file }, { side, do: "card", card: best.card.id }];
}

/** What a card would do on a file now, in the bar's own thousandths: a guess, as a person's is. */
function worthOf(b: Battle, side: Side, card: CardDef, file: number): number {
  const on = (who: "theirs" | "yours" | "all", where: "file" | "wide" | "board"): Unit[] => {
    const half = where === "board" ? Infinity : where === "wide" ? 1500 : 500;
    const mine = who === "yours";
    return b.units.filter((u) => (u.side === side) === mine && Math.abs(u.x - fileX(file)) <= half && !(u.side !== side && has(u, "hidden")));
  };
  const value = (us: readonly Unit[]): number => us.reduce((n, u) => n + unitDef(b, u.side, u.kind).points * 700, 0);
  let worth = 0;
  for (const e of card.effects) {
    switch (e.do) {
      case "status": {
        const good = e.status === "hasted" || e.status === "shielded" || e.status === "strong" || e.status === "hidden";
        worth += value(on(good ? "yours" : "theirs", e.where)) * 0.7;
        break;
      }
      case "damage": case "zapSame":
        worth += on("theirs", e.where).reduce((n, u) => n + unitDef(b, u.side, u.kind).points * 800 * Math.min(1, e.amount / Math.max(1, u.hp)), 0);
        break;
      case "turn": case "swap": worth += value(on("theirs", e.where)) * 1.6; break;
      case "shove": worth += value(on("theirs", e.where)) * 0.2 * e.squares; break;
      case "pull": worth += value(on("theirs", "board")) * 0.6 - value(on("yours", "board")) * 0.6; break;
      case "wind": worth += value(on("yours", e.where).filter((u) => u.wind < u.maxWind / 3)); break;
      case "unwind": worth += value(on("theirs", e.where)) * 0.25 * e.notches; break;
      case "wall": worth += on("theirs", "board").filter((u) => farFrom(u, side) < 5000).length * 900 * e.ranks; break;
      case "send": case "hero": worth += card.cost * 1.1; break;
      case "bar": worth += b.sides[side].bar + e.amount < RUSH.bar.max ? e.amount : 0; break;
      case "draw": worth += b.sides[side].hand.length < 3 ? e.count * 900 : 0; break;
      case "upgrade": worth += card.cost * (b.tick < RUSH.endStep / 2 ? 1.15 : 0.6); break;
    }
  }
  return worth;
}

