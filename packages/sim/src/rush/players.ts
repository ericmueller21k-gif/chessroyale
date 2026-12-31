import { RUSH } from "@chessroyale/core";
import { CARDS, cardDef, FILES, unitDef, type Battle, type CardDef, type Command, type PieceId, type Side, type Unit, type UnitDef } from "@chessroyale/chess/rush";
import { ALL_PIECES, fits, type Way } from "./ways.ts";

/** One small player's body: eyes that see a little late, hands that take time, and a way of playing (ways.ts) that decides. */

type Dice = (n: number) => number;
export function dice(seed: number): Dice {
  let a = (seed * 2654435761) >>> 0;
  return (n) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

type Act = { piece: PieceId; file: number; notches: number } | { card: CardDef; file: number };
export type Player = (b: Battle, side: Side) => Command[];

const LENGTH = 8000;
const forward = (side: Side): 1 | -1 => (side === 0 ? 1 : -1);
const fileOf = (x: number): number => Math.max(0, Math.min(FILES - 1, Math.floor(x / 1000)));
const far = (u: Unit, side: Side): number => (side === 0 ? u.y : LENGTH - u.y);
const has = (u: Unit, what: string): boolean => u.on.some((s) => s.effect === what);
const pace = (d: UnitDef): number => (d.kind === "king" ? (d.speed * RUSH.king.walk) / (RUSH.king.walk + RUSH.king.rest) : d.speed);

/** What a good player has learned answers each piece, best first. */
const ANSWERS: Readonly<Record<string, readonly PieceId[]>> = {
  pawn: ["fork", "king", "pawn"], passer: ["pawn", "hand"], knight: ["king", "jester", "pawn"], bishop: ["jester", "fork", "clock"], rook: ["clock", "pawn"],
  queen: ["rook", "clock", "jester"], king: ["rook", "clock", "bishop"], jester: ["fork", "rook"], clock: ["rook", "pawn"], hand: ["pawn", "fork"],
  fork: ["rook", "clock"], broker: ["fork", "pawn"], tiny: ["pawn", "fork"], hero: ["rook", "clock", "pawn"],
};

export function deckOf(way: Way, seed: number, ready: (seed: number) => string[]): string[] {
  if (!way.deck) return ready(seed);
  const roll = dice(seed + 77);
  const pool = CARDS.filter((c) => fits(way.deck!, c)).flatMap((c) => Array<string>(c.rarity === "legendary" ? 1 : 3).fill(c.id));
  const deck: string[] = [];
  while (deck.length < 20 && pool.length) deck.push(pool.splice(roll(pool.length), 1)[0]!);
  // Too few of a kind: the ready-made deck fills it up.
  for (const id of ready(seed)) if (deck.length < 20) deck.push(id);
  return deck;
}

export function player(way: Way, seed: number): Player {
  const roll = dice(seed);
  const chance = (percent: number): boolean => roll(100) < percent;
  const { hands } = way;
  const seen = new Map<number, number>();
  const answered = new Map<number, number>();
  /** How often each of its own has had a hand sent after it, and each of theirs an answer. */
  const helped = new Map<number, number>();
  const tries = new Map<number, number>();
  let think = 10 + roll(20);
  let ready = 0;
  let queue: Act[] = [];
  let next: PieceId | null = null;
  let turn = roll(FILES);
  const mainFile = 2 + roll(4);
  const weights = ALL_PIECES.map((p) => [p, way.attack[p] ?? 0] as const);
  const total = weights.reduce((n, [, w]) => n + w, 0);
  const some = (): PieceId => {
    let at = roll(total);
    return weights.find(([, w]) => (at -= w) < 0)![0];
  };

  return (b, side) => {
    const s = b.sides[side];
    const them = (1 - side) as Side;
    const def = (u: Unit): UnitDef => unitDef(b, u.side, u.kind);
    const mine = (p: PieceId): UnitDef => unitDef(b, side, p);
    const notchesTo = (p: PieceId, squares: number): number => {
      const d = mine(p);
      return Math.max(1, Math.min(d.notches, Math.ceil((squares * 1000) / (pace(d) * d.windPerNotch))));
    };
    for (const u of b.units) if (!seen.has(u.id)) seen.set(u.id, b.tick);
    const visible = b.units.filter((u) => u.side === side || (b.tick - seen.get(u.id)! >= hands.react && !has(u, "hidden")));
    const theirs = visible.filter((u) => u.side === them);
    const ours = visible.filter((u) => u.side === side);
    const inLane = (us: readonly Unit[], file: number, wide = 600): Unit[] => us.filter((u) => Math.abs(u.x - file * 1000 - 500) < wide);

    // The finger is down: it lets go when the notches are in, or the bar has run dry.
    if (s.winding) {
      const act = queue[0] as Extract<Act, { piece: PieceId }> | undefined;
      if (act && s.winding.notches < act.notches && s.bar >= mine(act.piece).notchCost) return [];
      queue.shift();
      ready = b.tick + 2;
      return [{ side, do: "send" }];
    }
    if (queue.length) return act(queue[0]!);
    if (b.tick < think) return [];
    think = b.tick + hands.think + roll(hands.think);

    const threat = worst();
    if (threat) queue = [threat];
    if (!queue.length && way.cards !== "none") {
      const card = pickCard();
      if (card) queue = [card];
    }
    if (!queue.length) queue = attack();
    if (queue.length) {
      const first = queue[0]!;
      if (chance(hands.fileOff)) first.file = Math.max(0, Math.min(FILES - 1, first.file + (roll(2) ? 1 : -1)));
      for (const a of queue) if ("piece" in a && hands.windOff) a.notches = Math.max(1, Math.min(mine(a.piece).notches, a.notches + roll(2 * hands.windOff + 1) - hands.windOff));
      ready = b.tick + (first.file === s.aim ? 1 : hands.aim[0] + hands.aim[1] * Math.abs(first.file - s.aim));
    }
    return [];

    function act(a: Act): Command[] {
      if (b.tick < ready) return [];
      if ("card" in a) {
        queue.shift();
        return [{ side, do: "aim", file: a.file }, { side, do: "card", card: a.card.id }];
      }
      if (s.bar < mine(a.piece).notchCost * Math.min(2, a.notches) || ours.length >= RUSH.maxUnits) {
        // An answer that can't be paid for is let go; a pair waits for its second piece.
        if (b.tick > ready + 60) queue.shift();
        return [];
      }
      return [{ side, do: "aim", file: a.file }, { side, do: "wind", piece: a.piece }];
    }

    /** The piece most worth answering, and its answer. */
    function worst(): Act | null {
      let best: { u: Unit; weight: number; steps: number } | null = null;
      for (const u of theirs) {
        if (u.dir !== forward(them) || u.wind === 0 || (answered.get(u.id) ?? 0) > b.tick || (tries.get(u.id) ?? 0) > 2) continue;
        const d = def(u);
        if (d.points < way.answerFrom) continue;
        const steps = far(u, side) / pace(d);
        if (steps > u.wind * 1.1 && u.kind !== "rook" && far(u, side) > 1500) continue;
        if (u.kind === "rook" && far(u, side) > 4500) continue;
        // Ours in its way and pushing as hard: it's being dealt with.
        const held = inLane(ours, fileOf(u.x)).filter((o) => o.wind > 0 && o.dir === forward(side) && far(o, side) < far(u, side) + 300);
        if (held.some((o) => o.kind === "jester" || o.kind === "clock" || o.kind === "king") || held.reduce((n, o) => n + def(o).push, 0) >= d.push) continue;
        const weight = (d.points * 1000) / (steps + 30);
        if (!best || weight > best.weight) best = { u, weight, steps };
      }
      if (!best) return null;
      const { u, steps } = best;
      answered.set(u.id, b.tick + 50 + roll(30));
      tries.set(u.id, (tries.get(u.id) ?? 0) + 1);
      if (!chance(way.answer)) return null;
      const known = ANSWERS[u.kind.startsWith("hero:") ? "hero" : u.kind]!.filter((p) => p !== way.never);
      const alike = theirs.filter((o) => o.kind === u.kind && Math.abs(o.x - u.x) < 1300 && Math.abs(o.y - u.y) < 1500).length;
      const wise = u.kind === "pawn" && alike < 2 ? (["pawn", "king", "fork"] as const).filter((p) => p !== way.never) : known;
      const able = wise.filter((p) => s.bar >= mine(p).notchCost * 2);
      if (!able.length) return null;
      const piece = chance(hands.wrong) ? ALL_PIECES[roll(ALL_PIECES.length)]! : able[chance(75) ? 0 : roll(able.length)]!;
      const d = def(u);
      const meetIn = far(u, side) / (pace(d) + pace(mine(piece)));
      const x = u.kind === "bishop" ? bounce(u.x + u.dx * d.speed * Math.min(steps, meetIn)) : u.x;
      const meet = (pace(mine(piece)) * meetIn) / 1000;
      const squares = piece === "clock" ? meet : piece === "pawn" || piece === "rook" ? meet + 3 : 7.8;
      return { piece, file: fileOf(x), notches: notchesTo(piece, Math.min(7.8, squares)) };
    }

    function attack(): Act[] {
      // One of ours that has stopped or been turned, well on its way, is worth a hand.
      // (Not one with a hand on its way already, nor one that has had its hands and is still held.)
      const lost = ours.find((u) => def(u).points >= 3 && u.kind !== "bishop" && (u.wind < 20 || u.dir !== forward(side)) && far(u, side) > 2000 && (helped.get(u.id) ?? 0) < 2
        && !inLane(ours, fileOf(u.x)).some((o) => o.kind === "hand" && o.wind > 0 && far(o, side) < far(u, side)));
      if (lost && way.never !== "hand" && way.answer > 0 && chance(60) && s.bar >= 1300) {
        helped.set(lost.id, (helped.get(lost.id) ?? 0) + 1);
        return [{ piece: "hand", file: fileOf(lost.x), notches: notchesTo("hand", Math.min(7.8, far(lost, side) / 1000 + 1.5)) }];
      }
      const piece = (next ??= some());
      const notches = notchesTo(piece, 7.8);
      const cost = notches * mine(piece).notchCost;
      if (s.bar < Math.min(RUSH.bar.max - 100, cost + saving())) return [];
      next = null;
      const block = (f: number): number => inLane(theirs, f, 700).filter((u) => u.dir === forward(them) || u.wind === 0).length * (piece === "knight" ? 1 : 3) + inLane(ours, f, 700).filter((u) => u.wind === 0).length * 2;
      const files = [...Array(FILES).keys()];
      const open = (): number => files.map((f) => ({ f, n: block(f) + roll(3) })).sort((p, q) => p.n - q.n)[0]!.f;
      const file = way.where === "one" ? mainFile : way.where === "spread" ? (turn = (turn + 3) % FILES) : way.where === "any" ? roll(FILES) : open();
      const first: Act = { piece, file, notches };
      const hand: Act = { piece: "hand", file, notches: notchesTo("hand", 7.8) };
      if (piece === "rook" && way.combos > 0 && way.never !== "hand") return [first, hand];
      if (!chance(way.combos)) return [first];
      if (piece === "pawn") return [first, { ...first }, roll(2) && way.never !== "clock" ? { piece: "clock", file, notches: mine("clock").notches } : { ...first }];
      if ((piece === "king" || piece === "broker") && way.never !== "pawn") return [first, { piece: "pawn", file, notches: notchesTo("pawn", 7.8) }];
      return [first];
    }

    /** What it holds back: for an answer, and for the hero in its hand when it saves for them. */
    function saving(): number {
      if (way.cards !== "heroes") return way.keep;
      const hero = s.hand.map((id) => cardDef(id)!).filter((c) => c.type === "hero" && c.tier <= b.level).sort((p, q) => p.cost - q.cost)[0];
      return hero ? Math.max(way.keep, hero.cost) : way.keep;
    }

    function pickCard(): Act | null {
      let best: { card: CardDef; file: number; gain: number } | null = null;
      for (const id of s.hand) {
        const card = cardDef(id)!;
        if (card.tier > b.level || card.cost > s.bar) continue;
        for (let file = 0; file < FILES; file++) {
          const worth = worthOf(card, file);
          const bar = way.cards === "all" ? 0.35 : way.cards === "heroes" && card.type === "hero" ? 0 : 1;
          const gain = worth - card.cost * bar;
          if (gain > 0 && (!best || gain > best.gain)) best = { card, file, gain };
          if (card.aim !== "file") break;
        }
      }
      return best && { card: best.card, file: best.file };
    }

    /** What a card would do there now, in the bar's thousandths. A point that's coming at you, stopped, is worth 1000. */
    function worthOf(card: CardDef, file: number): number {
      const on = (us: readonly Unit[], where: string): Unit[] => (where === "board" ? [...us] : inLane(us, file, where === "wide" ? 1500 : 500));
      // Theirs that can still get here count whole, a stopped one nearly nothing.
      const danger = (u: Unit): number => (u.dir !== forward(them) ? 0 : u.wind === 0 ? 0.15 : 1) * def(u).points * 1000;
      const hope = (u: Unit): number => (u.dir === forward(side) ? 1 : 0.3) * def(u).points * 1000;
      const sum = (us: readonly Unit[], of: (u: Unit) => number): number => us.reduce((n, u) => n + of(u), 0);
      let worth = 0;
      for (const e of card.effects) {
        if (e.do === "turn") worth += (e.who === "all" ? 1 : 1.6) * sum(on(theirs, e.where).filter((u) => u.kind !== "rook" && u.kind !== "fork" && !u.kind.startsWith("hero:")), danger) - (e.who === "all" ? sum(on(ours, e.where), hope) : 0);
        else if (e.do === "damage" || e.do === "zapSame") worth += sum(on(theirs, e.do === "zapSame" ? "file" : e.where), (u) => danger(u) * Math.min(1, e.amount / Math.max(1, u.hp)));
        else if (e.do === "swap") worth += 1.7 * sum(on(theirs, e.where).sort((p, q) => far(p, side) - far(q, side)).slice(0, e.count), danger);
        else if (e.do === "shove") worth += 0.22 * e.squares * sum(on(theirs, e.where), danger);
        else if (e.do === "unwind") worth += 0.2 * e.notches * sum(on(theirs, e.where), danger);
        else if (e.do === "wind") worth += sum(on(ours, e.where).filter((u) => u.wind < u.maxWind / 3), hope);
        else if (e.do === "wall") worth += e.ranks * 0.5 * sum(theirs.filter((u) => far(u, side) < 5500 && far(u, side) > 2000), danger);
        else if (e.do === "pull") worth += 0.6 * (sum(theirs.filter((u) => far(u, side) < 3500), danger) - sum(ours.filter((u) => far(u, side) > 4500), hope));
        else if (e.do === "status") {
          const good = e.status === "hasted" || e.status === "shielded" || e.status === "strong" || e.status === "hidden";
          const share = Math.min(1, e.steps / 200);
          worth += share * (good ? 0.5 * sum(on(ours, e.where).filter((u) => u.wind > 0), hope) : 0.7 * sum(on(theirs, e.where), danger));
        } else if (e.do === "send") worth += e.count * unitDef(b, side, e.kind).points * 950;
        else if (e.do === "hero") worth += 5200 - inLane(theirs, file).filter((u) => u.kind === "rook" || u.kind === "clock").length * 1500 + roll(400);
        else if (e.do === "bar") worth += s.bar + e.amount <= RUSH.bar.max ? e.amount : 0;
        else if (e.do === "draw") worth += s.hand.length <= 3 ? e.count * 700 : 0;
        else if (e.do === "upgrade") {
          // Worth more the sooner it's played and the more of those pieces it sends.
          const share = e.kinds === "all" ? 1 : e.kinds.reduce((n, k) => n + (way.attack[k] ?? 0), 0) / Math.max(1, total);
          worth += Math.max(0, 1 - b.tick / 3600) * share * Math.abs(e.percent) * 400;
        }
      }
      return worth;
    }
  };
}

/** Off the board's sides and back, as a bishop goes. */
function bounce(x: number): number {
  const at = ((x % 16000) + 16000) % 16000;
  return at > 8000 ? 16000 - at : at;
}
