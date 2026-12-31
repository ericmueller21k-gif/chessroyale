import { RUSH } from "@chessroyale/core";
import { fileOf, fileX, LENGTH, roll, WIDTH } from "./acts.ts";
import { cardDef } from "./registry.ts";
import { FILES, SQUARE, type Battle, type CardDef, type CardId, type Command, type PieceId, type Side, type Unit, type UnitKind } from "./types.ts";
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
  /** The card it's about to play, once its arrow is on the file. */
  playing: { card: CardId; file: number } | null;
  /** What it's saving the bar for: a piece, or a big card. */
  want: PieceId | null;
  saving: CardId | null;
  /** The step it stops waiting for the right moment for that card at. */
  until: number;
  /** The last big card it decided not to save for. */
  passed: CardId | null;
  /** The step it may attack at next. */
  rest: number;
  /** The step it last sent a piece or played a card at (null: not yet). */
  last: number | null;
  /** The step it first saw each of the other side's pieces, and the ones it has answered (until when it leaves them be). */
  seen: Record<number, number>;
  answered: Record<number, number>;
}

/** The step it opens at: its first piece is out about 4 seconds in, whatever its level. */
const OPENS = 50;

export const newBotMemory = (seed: number): BotMemory => ({ rng: seed >>> 0, think: OPENS, move: 0, plan: [], playing: null, want: null, saving: null, until: 0, passed: null, rest: 0, last: null, seen: {}, answered: {} });

/** What answers each piece, best first. */
const ANSWERS: Readonly<Record<PieceId | "tiny", readonly PieceId[]>> = {
  pawn: ["king", "fork"],
  passer: ["hand", "pawn", "fork"],
  knight: ["king", "jester", "clock"],
  bishop: ["fork", "jester", "clock", "rook"],
  rook: ["pawn", "clock", "rook"],
  queen: ["rook", "clock", "jester"],
  king: ["rook", "bishop", "clock"],
  jester: ["fork", "rook"],
  clock: ["king", "pawn"],
  hand: ["pawn", "fork"],
  fork: ["clock", "queen"],
  broker: ["fork"],
  tiny: ["fork", "king"],
};
/** Many of one kind at once: what gets the most out of it. A knight goes over pawns, and a clock or a fork takes several with it. */
const CROWDS: Readonly<Partial<Record<PieceId | "tiny", readonly PieceId[]>>> = {
  pawn: ["knight", "fork", "knight", "clock"],
  tiny: ["fork", "knight"],
  rook: ["knight", "bishop"],
};
/** What it keeps the battle going with when it has nothing better to do. */
const LIGHT: readonly PieceId[] = ["pawn", "pawn", "pawn", "passer"];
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
    // One it has let go waits for room: for two seconds, and then it thinks again.
    if (s.winding?.waits !== undefined) return b.tick - s.winding.since > 40 ? [{ side, do: "drop" }] : [];
    if (!s.winding && !memory.playing && b.tick >= memory.think) {
      memory.think = b.tick + how.think + pick(how.think);
      const answer = defend(b, side, how.sees, memory, pick, how.wrong);
      // An answer comes before an attack that hasn't started.
      if (answer) memory.plan = [answer];
      else {
        const resting = b.tick < memory.rest;
        saveUp(b, side, how.saves, memory, pick);
        if (resting && idle(b, side)) {
          // It goes easy on someone who isn't answering yet, cards and all. Its first go is always a piece.
        } else if (memory.last !== null && (memory.saving || pick(100) < how.cards)) {
          memory.playing = playCard(b, side, memory, how.care, pick);
          if (memory.playing) {
            if (idle(b, side)) memory.rest = b.tick + how.restIdle;
            memory.saving = null;
          }
        }
        if (!memory.playing && !memory.plan.length) memory.plan = rescue(b, side, pick);
        if (!memory.playing && !memory.plan.length && !memory.saving && !resting) {
          memory.plan = attack(b, side, how.keep, memory, pick);
          if (memory.plan.length) memory.rest = b.tick + (idle(b, side) ? how.restIdle : how.rest);
        }
      }
    }
    // It opens with something light, and never leaves the board quiet for long.
    if (!s.winding && !memory.playing && !memory.plan.length && b.tick >= (memory.last === null ? OPENS : memory.last + how.quiet)) memory.plan = light(b, side, idle(b, side) ? 90 : how.short, pick);
    const walk = (file: number): Command[] => {
      if (b.tick < memory.move) return [];
      memory.move = b.tick + how.aim;
      return [{ side, do: "aim", file: s.aim + Math.sign(file - s.aim) }];
    };
    if (memory.playing && !s.winding) {
      const { card, file } = memory.playing;
      if (s.aim !== file) return walk(file);
      memory.playing = null;
      memory.last = b.tick;
      return [{ side, do: "card", card }];
    }
    const next = memory.plan[0];
    if (!next) return [];
    const cost = unitDef(b, side, next.piece).notchCost;
    if (s.winding) {
      // It lets go when the notches are in, or when the bar has run dry on the way.
      if (s.winding.notches < next.notches && s.bar >= cost) return [];
      memory.plan.shift();
      memory.last = b.tick;
      return [{ side, do: "send" }];
    }
    if (s.aim !== next.file) return walk(next.file);
    return s.bar >= cost * Math.max(1, next.notches - 1) ? [{ side, do: "wind", piece: next.piece }] : [];
  } finally {
    memory.rng = dice.rng;
  }
}

type Pick = (n: number) => number;

/** The other side has nothing on the board and isn't ahead: someone still finding their way. */
const idle = (b: Battle, side: Side): boolean => b.sides[side].points >= b.sides[1 - side]!.points && !b.units.some((u) => u.side !== side);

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

/** A stopped or turned piece of ours worth 3 or more is worth a hand. */
function rescue(b: Battle, side: Side, pick: Pick): Send[] {
  if (b.sides[side].bar < 1500 || pick(3) === 0) return [];
  const lost = b.units.find((u) => u.side === side && unitDef(b, side, u.kind).points >= 3 && (u.wind < 25 || u.dir !== forward(side)) && farFrom(u, side) > 1500);
  return lost ? [{ piece: "hand", file: fileOf(lost.x), notches: notchesTo(b, side, "hand", farFrom(lost, side) / SQUARE + 1) }] : [];
}

/** Something of its own, once the bar holds enough to answer back as well. */
function attack(b: Battle, side: Side, keep: number, memory: BotMemory, pick: Pick): Send[] {
  const s = b.sides[side];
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
  let at = pick(ATTACKS.reduce((n, [, w]) => n + w, 0));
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

/** A light piece near its arrow, if the bar has it. `short`: how often (percent) it's wound too little to get across (nearly always against someone still finding their way). */
function light(b: Battle, side: Side, short: number, pick: Pick): Send[] {
  const s = b.sides[side];
  const piece = LIGHT[pick(LIGHT.length)]!;
  const full = notchesTo(b, side, piece, 8);
  const notches = pick(100) < short ? Math.max(2, full - 1 - pick(3)) : full;
  if (s.bar < unitDef(b, side, piece).notchCost * notches) return [];
  const theirs = (file: number): number => b.units.filter((u) => u.side !== side && Math.abs(u.x - fileX(file)) < 700).length;
  const files = [-2, -1, 0, 1, 2].map((d) => s.aim + d).filter((f) => f >= 0 && f < FILES).map((f) => ({ f, n: theirs(f) * 3 + pick(3) }));
  return [{ piece, file: files.sort((p, q) => p.n - q.n)[0]!.f, notches }];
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

/** The cards worth saving for: those of the top level, and any that cost 5 or more. */
const isBig = (card: CardDef): boolean => card.tier === 3 || card.cost >= 5000;

/** Now and then it sets its mind on a big card it holds, and lets the bar fill for it. It gives up on one it can't play any more. */
function saveUp(b: Battle, side: Side, saves: number, memory: BotMemory, pick: Pick): void {
  const { hand } = b.sides[side];
  if (memory.saving && (!hand.includes(memory.saving) || b.tick >= memory.until)) {
    memory.passed = memory.saving;
    memory.saving = null;
  }
  if (memory.saving) return;
  const big = hand.filter((id) => {
    const card = cardDef(id);
    return card && card.tier <= b.level && isBig(card) && card.cost <= RUSH.bar.max - 500 && memory.passed !== id;
  });
  const card = big[pick(Math.max(1, big.length))];
  if (!card) return;
  if (pick(100) < saves) {
    memory.saving = card;
    memory.until = b.tick + 400;
  }
  // Decided against it: it doesn't ask itself again at every step.
  else memory.passed = card;
}

/** The card that would do the most right now, on the file where it does it, if that's `care` percent of its cost. With one it has saved for, only that one. */
function playCard(b: Battle, side: Side, memory: BotMemory, care: number, pick: Pick): BotMemory["playing"] {
  const only = memory.saving;
  const s = b.sides[side];
  let best: { card: CardDef; file: number; worth: number } | null = null;
  for (const id of only ? [only] : s.hand) {
    const card = cardDef(id);
    if (!card || card.tier > b.level || card.cost > s.bar) continue;
    for (let file = 0; file < FILES; file++) {
      // A big one goes out once it's worth about its cost. One it has saved for: the longer it has waited, the less the moment has to be right.
      const enough = only ? Math.max(20, Math.min(90, (memory.until - b.tick) / 4)) : isBig(card) ? Math.min(care, 90) : care;
      const worth = worthOf(b, side, card, file) - (card.cost * enough) / 100 + pick(400);
      if (worth > 0 && (!best || worth > best.worth)) best = { card, file, worth };
      if (card.aim !== "file") break;
    }
  }
  if (!best) return null;
  return { card: best.card.id, file: best.card.aim === "file" ? best.file : s.aim };
}

/** What a piece is worth to its side now: more the nearer it is to crossing, little once it has stopped or turned. */
function valueOf(b: Battle, u: Unit): number {
  const gone = farFrom(u, u.side) / LENGTH;
  const walking = u.dir === forward(u.side) && u.wind > 15;
  return unitDef(b, u.side, u.kind).points * (walking ? 350 + 750 * gone : 150);
}

const top = (ns: number[], count: number): number => ns.sort((p, q) => q - p).slice(0, count).reduce((n, v) => n + v, 0);

/** What a card would do on a file now, in the bar's own thousandths: a guess, as a person's is. */
function worthOf(b: Battle, side: Side, card: CardDef, file: number): number {
  const on = (who: "theirs" | "yours", where: "file" | "wide" | "board"): Unit[] => {
    const half = where === "board" ? Infinity : where === "wide" ? 1500 : 500;
    return b.units.filter((u) => (u.side === side) === (who === "yours") && Math.abs(u.x - fileX(file)) <= half && !(u.side !== side && has(u, "hidden")));
  };
  const value = (us: readonly Unit[]): number => us.reduce((n, u) => n + valueOf(b, u), 0);
  const early = b.tick < RUSH.endStep / 3;
  let worth = 0;
  for (const e of card.effects) {
    switch (e.do) {
      case "status": {
        const good = e.status === "hasted" || e.status === "shielded" || e.status === "strong" || e.status === "hidden";
        worth += value(on(good ? "yours" : "theirs", e.where)) * (e.status === "hidden" ? 0.3 : 0.6);
        break;
      }
      case "damage": case "zapSame":
        worth += on("theirs", e.where).reduce((n, u) => n + valueOf(b, u) * (e.amount >= u.hp ? 1.2 : (0.5 * e.amount) / u.hp), 0);
        break;
      case "turn": {
        const can = on("theirs", e.where).filter((u) => u.kind !== "rook" && u.kind !== "fork" && !isHero(u.kind) && u.dir !== forward(side));
        worth += top(can.map((u) => valueOf(b, u) * 1.6), e.count ?? Infinity);
        break;
      }
      // One fewer coming here, and one more going there.
      case "swap": worth += top(on("theirs", e.where).filter((u) => !isHero(u.kind)).map((u) => valueOf(b, u) + unitDef(b, side, u.kind).points * 900), e.count); break;
      case "shove": worth += value(on("theirs", e.where)) * 0.2 * e.squares; break;
      case "pull": worth += value(on("theirs", "board")) * 0.6 - value(on("yours", "board")) * 0.6; break;
      // Wind is worth it for a big piece that's running down.
      case "wind": worth += on("yours", e.where).reduce((n, u) => n + (u.wind < u.maxWind / 3 ? unitDef(b, side, u.kind).points * 700 : 0), 0); break;
      case "unwind": worth += value(on("theirs", e.where)) * Math.min(1, 0.25 * e.notches); break;
      case "wall": worth += value(on("theirs", "board").filter((u) => farFrom(u, side) > 2500)) * 0.5; break;
      // A hero wants its file open.
      case "hero": worth += card.cost * (1.9 - 0.5 * on("theirs", "file").length); break;
      case "send": worth += card.cost * (1.7 - 0.12 * on("theirs", e.where === "spread" ? "board" : e.where).length); break;
      case "bar": worth += b.sides[side].bar + e.amount < RUSH.bar.max ? e.amount * 1.5 : 0; break;
      case "draw": worth += b.sides[side].hand.length < 3 ? e.count * 900 : 0; break;
      // An upgrade pays back over the battle, and only for pieces that go out often.
      case "upgrade": worth += card.cost * (!early ? 0.6 : e.kinds === "all" || e.kinds.some((k) => k === "pawn" || k === "rook" || k === "hand" || k === "fork") ? 1.7 : 1.2); break;
    }
  }
  return worth;
}
