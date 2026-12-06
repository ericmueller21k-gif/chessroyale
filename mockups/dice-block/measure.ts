/**
 * The Dice Block mockup's gain helper (throwaway; notes/briefs/dice-block.md, "the boss move's odds come in tiers"):
 * every boss power that can be cast for the player, cast against the boss on about a dozen near-level positions, its gain in
 * pawns measured as Alfil's Slam and the piece items measure it: the crowd's expected score before against after, 20,000 nodes,
 * (logit(after) - logit(before)) / BOSS_POWERS.bouncePawnLogit.
 *
 * A power that lasts turns (a freeze, a fire) is played out: the crowd plays the engine's best, the boss the engine's best of
 * what the power leaves him, for as many of his moves as it lasts; "before" is the same line played with no power, so the
 * horizon is the same on both sides. A power that edits the board (a fusion, a bounce) is scored on the board as it lands.
 * Where the power has a band of its own (the drag, the bounce, the Slam, the Repaint) the engine keeps it; where the boss's
 * pick is random it stays random (the Blizzard, the flurry, the Gnaw); otherwise the engine takes the target that helps most.
 *
 *   npx tsx mockups/dice-block/measure.ts mockups/dice-block/gains.json
 */
import { writeFileSync, readFileSync } from "node:fs";
import { createNodeEngine } from "../../packages/chess/src/node.ts";
import type { UciEngine } from "../../packages/chess/src/uci.ts";
import { stockfishRefuses } from "../../packages/chess/src/uci.ts";
import { legalMoves, applyMove, inCheck, mateInOne } from "../../packages/chess/src/rules.ts";
import { editedFen } from "../../packages/chess/src/bosses/alfil.ts";
import { gridOf, gridAttackers, PIECE_VALUE, type Grid } from "../../packages/chess/src/bosses/grid.ts";
import { logit } from "../../packages/chess/src/bosses/base.ts";
import { BOSS_POWERS } from "../../packages/core/src/settings.ts";

const NODES = 20_000;
const POSITIONS = 12;
const PAWN = BOSS_POWERS.bouncePawnLogit;
type Side = "w" | "b";
const FILES = "abcdefgh";
const other = (s: Side): Side => (s === "w" ? "b" : "w");
const sideOf = (c: string): Side => (c === c.toUpperCase() ? "w" : "b");
const sq = (f: number, r: number) => `${FILES[f]}${r}`;
const fi = (s: string) => s.charCodeAt(0) - 97;
const ri = (s: string) => Number(s[1]);
const gain = (before: number, after: number) => (logit(after) - logit(before)) / PAWN;

/** A small seeded random (mulberry32), so every run picks the same random targets. */
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ok = (fen: string) => {
  try {
    return !stockfishRefuses(fen) && legalMoves(fen).length > 0;
  } catch {
    return false;
  }
};

/** Pieces of `side` (not the king) on the grid, most valuable first. */
const piecesOf = (g: Grid, side: Side, kinds = "pnbrq") =>
  [...g.entries()].filter(([, c]) => sideOf(c) === side && kinds.includes(c.toLowerCase())).sort((a, b) => PIECE_VALUE[b[1].toLowerCase()]! - PIECE_VALUE[a[1].toLowerCase()]!).map(([s]) => s);

/** The same position with the other side to move (to read what the boss would do now). */
function nullMove(fen: string): string | null {
  const p = fen.split(" ");
  p[1] = p[1] === "w" ? "b" : "w";
  p[3] = "-";
  const f = p.join(" ");
  return ok(f) && !inCheck(fen) ? f : null;
}

/** The squares a move passes over (a slide's squares between, none for a knight or a step). */
function between(m: string): string[] {
  const a = m.slice(0, 2), b = m.slice(2, 4);
  const df = fi(b) - fi(a), dr = ri(b) - ri(a);
  if (!(df === 0 || dr === 0 || Math.abs(df) === Math.abs(dr))) return [];
  const n = Math.max(Math.abs(df), Math.abs(dr));
  const out: string[] = [];
  for (let i = 1; i < n; i++) out.push(sq(fi(a) + Math.sign(df) * i, ri(a) + Math.sign(dr) * i));
  return out;
}

// ---------------- The engine's lines ----------------

interface Rule {
  /** Boss's k-th move allowed? (k from 0) */
  boss?: (k: number, m: string, fen: string) => boolean;
  /** Crowd's k-th move allowed? */
  crowd?: (k: number, m: string, fen: string) => boolean;
  /** A square burning at the boss's k-th move: his piece on it after that move is lost. */
  fire?: (k: number) => string | null;
  /** Pieces taken off now and put back as the crowd's turn `back` begins (the Slam). */
  lift?: { squares: Map<string, string>; back: number };
}

class Meter {
  constructor(private e: UciEngine) {}
  cache = new Map<string, number>();
  /** The side to move's expected score, best line, among `moves` (all: undefined). */
  async best(fen: string, moves?: string[]): Promise<{ move: string; expected: number } | null> {
    const [top] = await this.e.topMovesAt(fen, 1, NODES, moves);
    return top ? { move: top.move, expected: top.expected } : null;
  }
  /** The side to move's expected score (ends included). */
  async value(fen: string): Promise<number> {
    const k = fen;
    if (this.cache.has(k)) return this.cache.get(k)!;
    let v: number;
    const legal = legalMoves(fen);
    if (!legal.length) v = inCheck(fen) ? 0 : 0.5;
    else v = (await this.best(fen))?.expected ?? 0.5;
    this.cache.set(k, v);
    return v;
  }
  /**
   * The crowd's expected score after `K` rounds (its best move, then the boss's best of what `rule` leaves him), the crowd to move
   * at the end; K = 0: the position as it is.
   */
  async line(fen: string, K: number, rule: Rule = {}): Promise<number> {
    let f = fen;
    let lifted = rule.lift ? new Map(rule.lift.squares) : null;
    const end = (crowdToMove: boolean) => {
      const legal = legalMoves(f);
      if (legal.length) return null;
      const v = inCheck(f) ? 0 : 0.5;
      return crowdToMove ? v : 1 - v;
    };
    for (let k = 0; k < K; k++) {
      if (lifted && rule.lift && k === rule.lift.back) {
        f = landBack(f, lifted);
        lifted = null;
      }
      let e = end(true);
      if (e !== null) return e;
      const cm = rule.crowd ? legalMoves(f).filter((m) => rule.crowd!(k, m, f)) : null;
      const c = await this.best(f, cm && cm.length ? cm : undefined);
      if (!c) return 0.5;
      f = applyMove(f, c.move);
      e = end(false);
      if (e !== null) return e;
      const all = legalMoves(f);
      const bm = rule.boss ? all.filter((m) => rule.boss!(k, m, f)) : all;
      const allowed = bm.length ? bm : all;
      const burn = rule.fire?.(k) ?? null;
      const g = gridOf(f);
      const on = burn ? g.get(burn) : undefined;
      if (burn && on && on.toLowerCase() !== "k" && sideOf(on) === sideOf(f.split(" ")[1] === "w" ? "W" : "b")) {
        // Move it off (A), or leave it to burn (B): the boss takes what's better for him.
        const off = allowed.filter((m) => m.startsWith(burn));
        const a = off.length ? await this.best(f, off) : null;
        const g2 = new Map(g);
        g2.delete(burn);
        const f2 = editedFen(f, g2);
        const b2 = ok(f2) ? await this.best(f2, rule.boss ? legalMoves(f2).filter((m) => rule.boss!(k, m, f2)) : undefined) : null;
        if (a && (!b2 || a.expected >= b2.expected)) f = applyMove(f, a.move);
        else if (b2) f = applyMove(f2, b2.move);
        else if (a) f = applyMove(f, a.move);
        else return 0.5;
      } else {
        const b = await this.best(f, bm.length && bm.length < all.length ? bm : undefined);
        if (!b) return 0.5;
        f = applyMove(f, b.move);
      }
    }
    if (lifted) f = landBack(f, lifted);
    return this.value(f);
  }
}

/** The Slam's pieces land back on their own squares where they're empty (and the position stays one a game can have). */
function landBack(fen: string, lifted: Map<string, string>): string {
  let f = fen;
  for (const [s, c] of lifted) {
    const g = gridOf(f);
    if (g.has(s)) continue;
    g.set(s, c);
    const t = editedFen(f, g);
    if (ok(t) && !inCheck(t)) f = t;
  }
  return f;
}

// ---------------- The powers, cast for the player ----------------

interface Ctx {
  fen: string;
  crowd: Side;
  boss: Side;
  g: Grid;
  m: Meter;
  seed: number;
  /** The crowd's score before, played the same number of rounds with no power. */
  base(K: number): Promise<number>;
}
type Result = { gain: number; target: string } | null;
type Power = { id: string; boss: string; name: string; ult?: true; run: (c: Ctx) => Promise<Result> };

/** His pieces (not the king) that have a legal move now, most valuable first. */
function mobile(c: Ctx): string[] {
  const nf = nullMove(c.fen);
  if (!nf) return piecesOf(c.g, c.boss);
  const moves = legalMoves(nf);
  return piecesOf(c.g, c.boss).filter((s) => moves.some((m) => m.startsWith(s)));
}

/** The best of the targets, each scored by `score`. */
async function bestOf(c: Ctx, targets: string[][], K: number, rule: (t: string[]) => Rule | { fen: string }): Promise<Result> {
  const scored: { gain: number; target: string }[] = [];
  for (const t of targets) {
    const r = rule(t);
    const before = await c.base("fen" in r ? 0 : K);
    const after = "fen" in r ? await c.m.value(r.fen) : await c.m.line(c.fen, K, r);
    scored.push({ gain: gain(before, after), target: t.join(" ") });
  }
  return capped(scored);
}

/**
 * The engine's pick for the player (the mockup's call): the target that helps most up to CAP pawns (the top of the piece items'
 * swing, TOWER_SHOP.pieces.swing: "brings you back without being instantly game-winning"); every target over it, the one that helps least.
 */
const CAP = 2;
function capped(scored: { gain: number; target: string }[]): Result {
  const under = scored.filter((s) => s.gain <= CAP).sort((a, b) => b.gain - a.gain);
  if (under[0]) return under[0];
  return [...scored].sort((a, b) => a.gain - b.gain)[0] ?? null;
}

/** Of the edits, the one whose gain is in `band` nearest `aim` (none in it: the nearest to it): a power that keeps its own band. */
async function banded(c: Ctx, edits: { fen: string; target: string }[], band: [number, number], aim: number, K = 0, rule?: (fen: string) => Rule): Promise<Result> {
  const before = await c.base(K);
  const scored: { gain: number; target: string }[] = [];
  for (const e of edits) {
    const after = K ? await c.m.line(e.fen, K, rule?.(e.fen) ?? {}) : await c.m.value(e.fen);
    scored.push({ gain: gain(before, after), target: e.target });
  }
  const off = (g: number) => (g < band[0] ? band[0] - g : g > band[1] ? g - band[1] : 0);
  scored.sort((a, b) => off(a.gain) - off(b.gain) || Math.abs(a.gain - aim) - Math.abs(b.gain - aim));
  return scored[0] ?? null;
}

const frozen = (squares: Set<string>, plies: number) => ({ boss: (k: number, m: string) => !(k < plies && squares.has(m.slice(0, 2))) });

const POWERS: Power[] = [
  {
    id: "freeze", boss: "Ginger", name: "Freeze",
    // One of his three most valuable pieces that can move, frozen for 2 of his moves; the engine takes the one that helps most.
    run: (c) => bestOf(c, mobile(c).slice(0, 3).map((s) => [s]), 2, ([s]) => frozen(new Set([s!]), 2)),
  },
  {
    id: "superfreeze", boss: "Ginger", name: "Super Freeze",
    // A 3 x 3 block of ice round his piece with the most of his pieces round it: every piece of his in it but the king, 1 move.
    run: async (c) => {
      const mine = piecesOf(c.g, c.boss);
      const around = (s: string) => mine.filter((t) => Math.abs(fi(t) - fi(s)) <= 1 && Math.abs(ri(t) - ri(s)) <= 1);
      const mid = [...mine].sort((a, b) => around(b).length - around(a).length)[0];
      if (!mid) return null;
      return bestOf(c, [around(mid)], 1, (t) => frozen(new Set(t), 1));
    },
  },
  {
    id: "moonbeam", boss: "Moo & Moon", name: "Moonbeam",
    // One of his pieces can't move on his next turn; the engine takes the one that helps most (of his four most valuable that move).
    run: (c) => bestOf(c, mobile(c).slice(0, 4).map((s) => [s]), 1, ([s]) => frozen(new Set([s!]), 1)),
  },
  {
    id: "rapidfire", boss: "Chandy", name: "Rapid Fire",
    // Three of his pieces dizzy for his next move: his three most valuable that can move.
    run: async (c) => {
      const t = mobile(c).slice(0, 3);
      return t.length ? bestOf(c, [t], 1, (x) => frozen(new Set(x), 1)) : null;
    },
  },
  {
    id: "pie", boss: "Boingo the Clown", name: "Pie",
    // A pie in the face of one of his pieces whose two squares diagonally behind it (toward his side) are empty: nobody may move
    // onto them for a turn. Of the three that take away the most of his moves, the engine takes the one that helps most.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const his = legalMoves(nf);
      const back = c.boss === "w" ? -1 : 1;
      const opts = piecesOf(c.g, c.boss).flatMap((s) => {
        const sqs = [-1, 1].map((d) => [fi(s) + d, ri(s) + back] as const).filter(([f, r]) => f >= 0 && f < 8 && r >= 1 && r <= 8).map(([f, r]) => sq(f, r));
        if (sqs.length !== 2 || sqs.some((x) => c.g.has(x))) return [];
        return [{ sqs, cut: his.filter((m) => sqs.includes(m.slice(2, 4))).length + his.filter((m) => m.startsWith(s) && sqs.includes(m.slice(2, 4))).length }];
      });
      opts.sort((a, b) => b.cut - a.cut);
      const top = opts.slice(0, 3).filter((o) => o.cut > 0);
      if (!top.length) return null;
      return bestOf(c, top.map((o) => o.sqs), 1, (sqs) => ({ boss: (_k, m) => !sqs.includes(m.slice(2, 4)), crowd: (_k, m) => !sqs.includes(m.slice(2, 4)) }));
    },
  },
  {
    id: "sparkler", boss: "Grex", name: "Sparkler",
    // A fire under one of his pieces, burning in 3 stages: his piece still on it after his 3rd move burns.
    run: (c) => bestOf(c, mobile(c).slice(0, 4).map((s) => [s]), 3, ([s]) => ({ fire: (k) => (k === 2 ? s! : null) })),
  },
  {
    id: "train", boss: "Birdie", name: "The Train",
    // A line with exactly one of his pieces (never his king): his piece still on it after his next move is smashed.
    run: async (c) => {
      const mine = piecesOf(c.g, c.boss, "pnbrqk");
      const alone = mobile(c).filter((s) => mine.filter((t) => fi(t) === fi(s)).length === 1 || mine.filter((t) => ri(t) === ri(s)).length === 1);
      if (!alone.length) return null;
      return bestOf(c, alone.slice(0, 4).map((s) => [s]), 1, ([s]) => ({ fire: (k) => (k === 0 ? s! : null) }));
    },
  },
  {
    id: "frostfire", boss: "The Stranger", name: "Frostfire",
    // His most valuable piece frozen for his next move, then he has one move to take it off its square before it burns.
    run: async (c) => {
      const s = mobile(c)[0];
      if (!s) return null;
      return bestOf(c, [[s]], 2, () => ({ boss: (k, m) => !(k === 0 && m.startsWith(s)), fire: (k) => (k === 1 ? s : null) }));
    },
  },
  {
    id: "blocks", boss: "Big Boy", name: "Toy Tower",
    // A toy block on an empty square of his half that one of his pieces could move to: nothing slides through it or moves onto it
    // for 2 of his moves (either side). Of the four squares that stop the most of his moves, the one that helps most.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const his = legalMoves(nf);
      const half = (s: string) => (c.boss === "w" ? ri(s) <= 4 : ri(s) >= 5);
      const cands = [...new Set(his.map((m) => m.slice(2, 4)))].filter((s) => !c.g.has(s) && half(s));
      const cut = (s: string) => his.filter((m) => m.slice(2, 4) === s || between(m).includes(s)).length;
      cands.sort((a, b) => cut(b) - cut(a));
      const stop = (s: string) => (_k: number, m: string) => !(m.slice(2, 4) === s || between(m).includes(s));
      return bestOf(c, cands.slice(0, 4).map((s) => [s]), 2, ([s]) => ({ boss: stop(s!), crowd: stop(s!) }));
    },
  },
  {
    id: "cuts", boss: "Sawyer", name: "Saw Cuts",
    // A cut on an edge between two squares of his half: no straight move across it (slides, pawn steps, king steps), either side,
    // for 3 of his moves. Of the four edges that stop the most of his moves, the one that helps most.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const his = legalMoves(nf);
      const half = (s: string) => (c.boss === "w" ? ri(s) <= 4 : ri(s) >= 5);
      const steps = (m: string) => {
        const a = m.slice(0, 2), b = m.slice(2, 4);
        const df = fi(b) - fi(a), dr = ri(b) - ri(a);
        if (!(df === 0 || dr === 0)) return [] as string[];
        const path = [a, ...between(m), b];
        return path.slice(1).map((x, i) => [path[i]!, x].sort().join("|"));
      };
      const count = new Map<string, number>();
      for (const m of his) for (const e of steps(m)) if (e.split("|").every(half)) count.set(e, (count.get(e) ?? 0) + 1);
      const edges = [...count.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([e]) => e);
      if (!edges.length) return null;
      const stop = (e: string) => (_k: number, m: string) => !steps(m).includes(e) && !(m.length === 4 && /^e[18](g|c)[18]$/.test(m) && false);
      return bestOf(c, edges.map((e) => [e]), 3, ([e]) => ({ boss: stop(e!), crowd: stop(e!) }));
    },
  },
  {
    id: "drag", boss: "Wrangler", name: "Lasso Drag",
    // One of his pieces (never his king or a bishop) dragged a square up, down, left or right onto an empty square; a pawn never to
    // the first or last rank. His own band: the engine takes the drag nearest the middle of 0.1 to 0.9 of a pawn.
    run: async (c) => {
      const edits: { fen: string; target: string }[] = [];
      for (const s of piecesOf(c.g, c.boss, "pnrq"))
        for (const [df, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
          const f = fi(s) + df, r = ri(s) + dr;
          if (f < 0 || f > 7 || r < 1 || r > 8) continue;
          const to = sq(f, r);
          if (c.g.has(to) || (c.g.get(s)!.toLowerCase() === "p" && (r === 1 || r === 8))) continue;
          const g = new Map(c.g);
          g.set(to, g.get(s)!);
          g.delete(s);
          const fen = editedFen(c.fen, g);
          if (ok(fen) && !inCheck(fen)) edits.push({ fen, target: `${s}-${to}` });
        }
      return edits.length ? banded(c, edits, [0.1, 0.9], 0.5) : null;
    },
  },
  {
    id: "leapfrog", boss: "Chub & Chirp", name: "Leapfrog",
    // One of your pawns nose to nose with one of his hops over it onto the empty square beyond (never onto your last two ranks,
    // never giving check). The engine takes the hop that helps most.
    run: async (c) => {
      const fwd = c.crowd === "w" ? 1 : -1;
      const edits: { fen: string; target: string }[] = [];
      for (const s of piecesOf(c.g, c.crowd, "p")) {
        const front = sq(fi(s), ri(s) + fwd), land = sq(fi(s), ri(s) + 2 * fwd);
        const lr = ri(s) + 2 * fwd;
        if (lr < 1 || lr > 8 || (c.crowd === "w" ? lr >= 7 : lr <= 2)) continue;
        if (c.g.get(front) !== (c.boss === "w" ? "P" : "p") || c.g.has(land)) continue;
        const g = new Map(c.g);
        g.set(land, g.get(s)!);
        g.delete(s);
        const fen = editedFen(c.fen, g);
        const check = (() => { const p = fen.split(" "); p[1] = c.crowd; return inCheck(p.join(" ").replace(` ${c.crowd} `, ` ${c.boss} `)); })();
        if (ok(fen) && !check) edits.push({ fen, target: `${s}-${land}` });
      }
      if (!edits.length) return null;
      return bestOf(c, edits.map((e) => [e.fen]), 0, ([fen]) => ({ fen: fen! })).then((r) => r && { ...r, target: edits.find((e) => e.fen === r.target)!.target });
    },
  },
  {
    id: "scatter", boss: "Chandy", name: "Scatter Shot",
    // Four squares he can't move onto on his next move: the squares his four best moves (as the board stands) go to.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const top = await (c.m as any).e.topMovesAt(nf, 6, NODES);
      const sqs = [...new Set((top as { move: string }[]).map((t) => t.move.slice(2, 4)))].slice(0, 4);
      if (!sqs.length) return null;
      return bestOf(c, [sqs], 1, (t) => ({ boss: (_k, m) => !t.includes(m.slice(2, 4)) }));
    },
  },
  {
    id: "beam", boss: "Chandy", name: "Beam",
    // A rank and a file held for his next move: none of his moves onto them or across them. The pair that stops the most of his moves.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const his = legalMoves(nf);
      const hits = (m: string, f: number, r: number) => [m.slice(2, 4), ...between(m)].some((x) => fi(x) === f || ri(x) === r) || (fi(m) !== f && fi(m.slice(2)) !== f && Math.sign(fi(m) - f) !== Math.sign(fi(m.slice(2)) - f)) || (ri(m) !== r && ri(m.slice(2)) !== r && Math.sign(ri(m) - r) !== Math.sign(ri(m.slice(2)) - r));
      const pairs: [number, number, number][] = [];
      for (let f = 0; f < 8; f++) for (let r = 1; r <= 8; r++) pairs.push([f, r, his.filter((m) => hits(m, f, r)).length]);
      pairs.sort((a, b) => b[2] - a[2]);
      return bestOf(c, pairs.slice(0, 2).map(([f, r]) => [`${f}`, `${r}`]), 1, ([f, r]) => ({ boss: (_k, m) => !hits(m, Number(f), Number(r)) }));
    },
  },
  {
    id: "shields", boss: "Chandy", name: "Shields",
    // Your two most valuable pieces he attacks are shielded: he can't take them on his next move.
    run: async (c) => {
      const att = piecesOf(c.g, c.crowd).filter((s) => gridAttackers(c.g, s, c.boss).length).slice(0, 2);
      if (!att.length) return null;
      return bestOf(c, [att], 1, (t) => ({ boss: (_k, m) => !t.includes(m.slice(2, 4)) }));
    },
  },
  {
    id: "tusks", boss: "Alfil", name: "Tusks",
    // Two of your pawns fuse into a bishop on one of their two squares (never giving check, never a bishop left hanging). The engine
    // takes the fusion that helps most.
    run: async (c) => {
      const pawns = piecesOf(c.g, c.crowd, "p");
      const b = c.crowd === "w" ? "B" : "b";
      const edits: string[][] = [];
      for (let i = 0; i < pawns.length; i++)
        for (let j = i + 1; j < pawns.length; j++)
          for (const land of [pawns[i]!, pawns[j]!]) {
            const g = new Map(c.g);
            g.delete(pawns[i]!);
            g.delete(pawns[j]!);
            g.set(land, b);
            const fen = editedFen(c.fen, g);
            const hung = gridAttackers(g, land, c.boss).length > 0 && gridAttackers(g, land, c.crowd).length === 0;
            const theirs = fen.replace(` ${c.crowd} `, ` ${c.boss} `);
            const mates = (() => { try { return ok(theirs) && !!mateInOne(theirs); } catch { return true; } })();
            if (ok(fen) && !inCheck(fen) && !hung && !mates) edits.push([fen, `${pawns[i]}+${pawns[j]}→${land}`]);
          }
      // (Cheap first: score them all at a tenth of the budget is not possible here, so a seeded dozen.)
      const r = rng(c.seed ^ 0x7a5c);
      const pick = edits.sort(() => r() - 0.5).slice(0, 12);
      if (!pick.length) return null;
      const res = await bestOf(c, pick, 0, ([fen]) => ({ fen: fen! }));
      return res && { gain: res.gain, target: pick.find((p) => p.join(" ") === res.target)![1]! };
    },
  },
  // ---------------- Ultimates ----------------
  {
    id: "blizzard", boss: "Ginger", name: "Blizzard", ult: true,
    // 3 of his turns: on the first only one of his pieces may move (at random, of those with a move; in check, any way out), on the
    // second 4 may; the third, all.
    run: async (c) => {
      const firsts = mobile(c).slice(0, 6);
      if (!firsts.length) return null;
      return bestOf(c, firsts.map((s) => [s]), 2, ([first]) => blizzard(c, first!));
    },
  },
  {
    id: "blizzard-random", boss: "Ginger", name: "Blizzard, his random pick", ult: true,
    run: (c) => bestOf(c, [["random"]], 2, () => blizzard(c, null)),
  },
  {
    id: "flurry", boss: "Moo & Moon", name: "Full Moon's flurry", ult: true,
    // 5 moonbeams on 5 different pieces of his that can move, each stuck for his next move. Of four seeded sets, the engine's pick.
    run: async (c) => {
      const r = rng(c.seed ^ 0xf1);
      const sets = [0, 1, 2, 3].map(() => [...mobile(c)].sort(() => r() - 0.5).slice(0, 5));
      return sets[0]!.length ? bestOf(c, sets, 1, (x) => frozen(new Set(x), 1)) : null;
    },
  },
];

/** The Blizzard's rule: on his first move only `first` (null: one at random) may move; on his second, 4 pieces; then all. */
function blizzard(c: Ctx, first: string | null): Rule {
      const r = rng(c.seed ^ 0xb11);
      let free: string[] = first ? [first] : [];
      const rule: Rule = {
        boss: (k, m, fen) => {
          if (k > 1 || inCheck(fen)) return true;
          const legal = legalMoves(fen);
          const movers = [...new Set(legal.map((x) => x.slice(0, 2)))].filter((s) => gridOf(fen).get(s)!.toLowerCase() !== "k");
          if (k === 0 && !free.length) free = [movers[Math.floor(r() * movers.length)]!].filter(Boolean);
          if (k === 1 && free.length < 4) {
            free = free.filter((s) => movers.includes(s));
            const rest = movers.filter((s) => !free.includes(s));
            while (free.length < 4 && rest.length) free.push(rest.splice(Math.floor(r() * rest.length), 1)[0]!);
          }
          return free.includes(m.slice(0, 2));
        },
      };
      return rule;
}

const ULTS: Power[] = [
  {
    id: "slam", boss: "Alfil", name: "Mammoth Slam", ult: true,
    // 2 of his pawns and 1 of his knights or bishops fly up for 3 of his turns, then land back. His own band: nearest 0.75 of a
    // pawn in 0.25 to 1.5, of a seeded eight sets.
    run: async (c) => {
      const pawns = piecesOf(c.g, c.boss, "p");
      const minors = piecesOf(c.g, c.boss, "nb");
      const sets: string[][] = [];
      for (let i = 0; i < pawns.length; i++) for (let j = i + 1; j < pawns.length; j++) for (const m of minors) sets.push([pawns[i]!, pawns[j]!, m]);
      const r = rng(c.seed ^ 0x51a);
      const pick = sets.sort(() => r() - 0.5).slice(0, 8);
      const edits = pick.flatMap((t) => {
        const g = new Map(c.g);
        for (const s of t) g.delete(s);
        const fen = editedFen(c.fen, g);
        return ok(fen) ? [{ fen, target: t.join(" ") }] : [];
      });
      if (!edits.length) return null;
      const lifts = new Map(pick.map((t) => [t.join(" "), new Map(t.map((s) => [s, c.g.get(s)!]))]));
      const before = await c.base(3);
      const scored: { gain: number; target: string }[] = [];
      for (const e of edits) scored.push({ gain: gain(before, await c.m.line(e.fen, 3, { lift: { squares: lifts.get(e.target)!, back: 3 } })), target: e.target });
      const off = (g: number) => (g < 0.25 ? 0.25 - g : g > 1.5 ? g - 1.5 : 0);
      scored.sort((a, b) => off(a.gain) - off(b.gain) || Math.abs(a.gain - 0.75) - Math.abs(b.gain - 0.75));
      return scored[0] ?? null;
    },
  },
  {
    id: "bounce", boss: "Big Boy", name: "Big Bounce", ult: true,
    // 2 to 6 of his pieces (never the king) bounce to empty squares up to 2 away (pawns only sideways). His own band: nearest 1 pawn
    // in 0.5 to 1.5, of a seeded sixteen bounces.
    run: async (c) => {
      const r = rng(c.seed ^ 0xb0);
      const edits: { fen: string; target: string }[] = [];
      for (let tries = 0; tries < 80 && edits.length < 16; tries++) {
        const g = new Map(c.g);
        const mine = piecesOf(g, c.boss).sort(() => r() - 0.5).slice(0, 2 + Math.floor(r() * 5));
        const moved: string[] = [];
        for (const s of mine) {
          const pawn = g.get(s)!.toLowerCase() === "p";
          const opts: string[] = [];
          for (let df = -2; df <= 2; df++)
            for (let dr = -2; dr <= 2; dr++) {
              if ((!df && !dr) || (pawn && dr)) continue;
              const f = fi(s) + df, rr = ri(s) + dr;
              if (f < 0 || f > 7 || rr < 1 || rr > 8 || g.has(sq(f, rr))) continue;
              opts.push(sq(f, rr));
            }
          if (!opts.length) continue;
          const to = opts[Math.floor(r() * opts.length)]!;
          g.set(to, g.get(s)!);
          g.delete(s);
          moved.push(`${s}-${to}`);
        }
        const fen = editedFen(c.fen, g);
        if (moved.length >= 2 && ok(fen) && !inCheck(fen)) edits.push({ fen, target: moved.join(" ") });
      }
      return edits.length ? banded(c, edits, [0.5, 1.5], 1) : null;
    },
  },
  {
    id: "repaint", boss: "Smudgy", name: "Repaint", ult: true,
    // One of your pawns painted his color and one of his knights or bishops yours. His own band: nearest 2 pawns in 1.5 to 2.5;
    // never a pawn of yours one step from promoting for him, never a ninth pawn for him, never a check either way.
    run: async (c) => {
      if (piecesOf(c.g, c.boss, "p").length >= 8) return null;
      const second = c.crowd === "w" ? 2 : 7;
      const edits: { fen: string; target: string }[] = [];
      for (const p of piecesOf(c.g, c.crowd, "p").filter((s) => ri(s) !== second))
        for (const n of piecesOf(c.g, c.boss, "nb")) {
          const g = new Map(c.g);
          g.set(p, c.boss === "w" ? "P" : "p");
          const pc = g.get(n)!;
          g.set(n, c.crowd === "w" ? pc.toUpperCase() : pc.toLowerCase());
          const fen = editedFen(c.fen, g);
          if (ok(fen) && !inCheck(fen) && !inCheck(fen.replace(` ${c.crowd} `, ` ${c.boss} `))) edits.push({ fen, target: `${p}→his, ${n}→yours` });
        }
      return edits.length ? banded(c, edits.slice(0, 16), [1.5, 2.5], 2) : null;
    },
  },
  {
    id: "gnaw", boss: "Timber", name: "Gnaw", ult: true,
    // One of his pawns at random is eaten (never one whose going opens a line onto his king). Random, so the average over them.
    run: async (c) => {
      const king = piecesOf(c.g, c.boss, "k")[0]!;
      const ring = (g: Grid) => [king, ...[-1, 0, 1].flatMap((df) => [-1, 0, 1].map((dr) => sq(fi(king) + df, ri(king) + dr)))].filter((s) => /^[a-h][1-8]$/.test(s)).reduce((t, s) => t + gridAttackers(g, s, c.crowd).length, 0);
      const before = ring(c.g);
      const fens = piecesOf(c.g, c.boss, "p").flatMap((p) => {
        const g = new Map(c.g);
        g.delete(p);
        const fen = editedFen(c.fen, g);
        return ok(fen) && ring(g) <= before ? [fen] : [];
      });
      if (!fens.length) return null;
      return bestOf(c, fens.map((f) => [f]), 0, ([fen]) => ({ fen: fen! })).then((x) => x && { ...x, target: "a pawn" });
    },
  },
  {
    id: "hoops", boss: "Babur", name: "Hoops", ult: true,
    // 3 burning hoops, each round a 2 x 2 block off the first and last rows, room between them: nothing moves into, out of or
    // through a block for your move and his. The engine picks the three that hem him in most.
    run: async (c) => {
      const nf = nullMove(c.fen);
      if (!nf) return null;
      const his = legalMoves(nf);
      const blocks: string[][] = [];
      for (let f = 0; f < 7; f++) for (let r = 2; r <= 6; r++) blocks.push([sq(f, r), sq(f + 1, r), sq(f, r + 1), sq(f + 1, r + 1)]);
      const crosses = (m: string, b: string[]) => b.includes(m.slice(0, 2)) !== b.includes(m.slice(2, 4)) || between(m).some((x) => b.includes(x));
      const chosen: string[][] = [];
      const near = (a: string[], b: string[]) => a.some((x) => b.some((y) => Math.abs(fi(x) - fi(y)) <= 1 && Math.abs(ri(x) - ri(y)) <= 1));
      for (let i = 0; i < 3; i++) {
        const left = blocks.filter((b) => !chosen.some((x) => near(x, b)));
        left.sort((a, b) => his.filter((m) => crosses(m, b)).length - his.filter((m) => crosses(m, a)).length);
        if (left[0]) chosen.push(left[0]);
      }
      const stop = (_k: number, m: string) => !chosen.some((b) => crosses(m, b));
      return bestOf(c, [chosen.map((b) => b[0]!)], 1, () => ({ boss: stop, crowd: stop }));
    },
  },
];

const ALL = [...POWERS, ...ULTS];

// ---------------- The positions ----------------

function positions(): string[] {
  const lib = JSON.parse(readFileSync(new URL("../../packages/chess/data/openings.json", import.meta.url), "utf8")) as { moves: string[]; unusual: boolean; expected: Record<string, number> }[];
  const long = lib.filter((o) => !o.unusual && o.moves.length >= 12);
  const level = long.filter((o) => {
    const e = o.expected[String(o.moves.length)];
    return e !== undefined && e > 0.42 && e < 0.58;
  });
  const step = Math.max(1, Math.floor(level.length / POSITIONS));
  const out: string[] = [];
  for (let i = 0; out.length < POSITIONS && i < level.length; i += step) {
    let fen = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";
    for (const m of level[i]!.moves) fen = applyMove(fen, m);
    if (ok(fen) && !inCheck(fen)) out.push(fen);
  }
  return out;
}

async function main() {
  const out = process.argv[2] ?? "gains.json";
  const fens = positions();
  console.log(`${fens.length} positions`);
  const engines = await Promise.all([0, 1, 2, 3].map(() => createNodeEngine({ nodes: NODES, hashMb: 16 })));
  const rows: Record<string, { gains: (number | null)[]; targets: (string | null)[] }> = {};
  for (const p of ALL) rows[p.id] = { gains: [], targets: [] };
  const t0 = Date.now();
  await Promise.all(
    engines.map(async (e, w) => {
      for (let i = w; i < fens.length; i += engines.length) {
        const fen = fens[i]!;
        const crowd = fen.split(" ")[1] as Side;
        const m = new Meter(e);
        (m as any).e = e;
        const bases = new Map<number, Promise<number>>();
        const ctx: Ctx = { fen, crowd, boss: other(crowd), g: gridOf(fen), m, seed: 1000 + i, base: (K) => bases.get(K) ?? (bases.set(K, m.line(fen, K)), bases.get(K)!) };
        for (const p of ALL) {
          const r = await p.run(ctx).catch((err) => (console.error(p.id, err.message), null));
          rows[p.id]!.gains[i] = r ? Math.round(r.gain * 100) / 100 : null;
          rows[p.id]!.targets[i] = r?.target ?? null;
        }
        console.log(`position ${i + 1} done (${Math.round((Date.now() - t0) / 1000)} s)`);
      }
    }),
  );
  engines.forEach((e) => e.close?.());
  const summary = ALL.map((p) => {
    const g = rows[p.id]!.gains.filter((x): x is number => x !== null);
    const mean = g.length ? g.reduce((a, b) => a + b, 0) / g.length : null;
    const sorted = [...g].sort((a, b) => a - b);
    const median = g.length ? sorted[Math.floor(g.length / 2)]! : null;
    return { id: p.id, boss: p.boss, name: p.name, ult: !!p.ult, landed: `${g.length}/${fens.length}`, mean: mean === null ? null : Math.round(mean * 100) / 100, median, ...rows[p.id] };
  });
  writeFileSync(out, JSON.stringify({ nodes: NODES, pawnLogit: PAWN, positions: fens, summary }, null, 1));
  for (const s of summary) console.log(`${s.name.padEnd(22)} ${s.boss.padEnd(18)} landed ${s.landed}  mean ${s.mean}  median ${s.median}`);
  process.exit(0);
}

main();
