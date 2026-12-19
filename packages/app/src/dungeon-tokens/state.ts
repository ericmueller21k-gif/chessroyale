/**
 * Your run through a token maze, kept on this device, and for a signed-in player on the server too at checkpoints (server-save.ts). Where
 * you stand, the minions you've beaten, your tokens and lives, the presents opened, the tiles you've seen (the minimap's fog of war), and
 * the fight waiting for its result.
 */
import { hasKingAttack } from "@chessroyale/chess";
import { DUNGEON_TOKENS, bossDef, isMinion } from "@chessroyale/core";
import { isGoal, same, type MazeData, type MinionDef, type Piece, type Place, type Tile } from "./rules.ts";

/**
 * The boss a minion's fight is played against: its kind's roster id (`MinionDef.sheet`), once that kind is a minion on the roster
 * with its battle kit on main. An attack of its own on a king is the sign of a kit (KING_ATTACKERS: every boss with a kit has one, and
 * the tests hold a new kit to it). Until then it's the stand-in, because a boss with no kit shows an icon and the default slashes
 * (the director, Dec 18: nothing wires a dungeon boss into the maze before his kit). So the Abominable Snowman joins by himself the
 * day his kit lands.
 */
export function bossOf(m: Pick<MinionDef, "sheet">): string {
  const b = bossDef(m.sheet);
  return isMinion(b) && hasKingAttack(b.id) ? b.id : DUNGEON_TOKENS.standIn;
}

/**
 * The music a minion's fight plays (a key in themes.json): its own (`MinionDef.theme`: Santa's `santa`), or the maze's (`MazeData.music`),
 * which then carries on from the maze, through the fight and back (Eric, Dec 19: "keep the music running for the dungeon except for vs
 * Santa ofc"; music.ts `roomMusicHold`).
 */
export function themeOf(m: Pick<MinionDef, "theme">, maze: Pick<MazeData, "music">): string {
  return m.theme ?? maze.music;
}

export type Token = Exclude<Piece, "king">;
export type Tokens = Record<Token, number | null>;
export interface Fight {
  minion: string;
  /** The move that met it: where it started, the tile it stopped on, and the token spent. */
  from: Tile;
  at: Tile;
  piece: Piece;
}
export interface Run {
  at: Tile;
  beaten: string[];
  tokens: Tokens;
  /** Lives left beyond this one (Eric: "one extra life"). */
  lives: number;
  fight: Fight | null;
  /** Presents opened, as "c,r". */
  opened: string[];
  /** The golden present's prize is yours (shown only: nothing is granted yet). */
  golden: boolean;
  /** The tiles seen, one character a tile by `r * w + c` ("1" seen): the minimap's fog of war. */
  seen: string;
  /** You reached the goal. */
  done: boolean;
}

/** What a present held. */
export type Prize = { kind: "tokens"; piece: Token; n: number } | { kind: "coal" } | { kind: "lose"; piece: Token | null } | { kind: "trap"; to: Tile } | { kind: "golden" };

export const keyOf = (t: Tile) => `${t.c},${t.r}`;

export function newRun(p: Place): Run {
  return reveal({ at: { ...p.start }, beaten: [], tokens: { ...DUNGEON_TOKENS.start }, lives: DUNGEON_TOKENS.lives, fight: null, opened: [], golden: false, seen: "0".repeat(p.w * p.d), done: false }, p, p.start);
}

export const storeKey = (p: Place) => `hunchess.tokenMaze.${p.maze.id}.v1`;
/** A kept run (this device's, or the server's copy: server-save.ts) as a run of this maze, or null when it isn't one. */
export function runFrom(p: Place, v: unknown): Run | null {
  const r = v as Run | null;
  // (The tiles round where you stand are always seen.)
  if (r && typeof r === "object" && typeof r.at?.c === "number" && Array.isArray(r.beaten) && r.tokens && r.seen?.length === p.w * p.d) return reveal({ ...newRun(p), ...r }, p, r.at);
  return null;
}
export function loadRun(p: Place): Run {
  try {
    const raw = localStorage.getItem(storeKey(p));
    const r = raw ? runFrom(p, JSON.parse(raw)) : null;
    if (r) return r;
  } catch {
    /* No storage, or a damaged entry: a new run. */
  }
  return newRun(p);
}
export function saveRun(p: Place, r: Run): void {
  try {
    localStorage.setItem(storeKey(p), JSON.stringify(r));
  } catch {
    /* No storage: the run lasts this visit. */
  }
}
export function clearRun(p: Place): void {
  try {
    localStorage.removeItem(storeKey(p));
  } catch {
    /* Nothing kept. */
  }
}

/** The run with every tile within `DUNGEON_TOKENS.reveal` of `t` seen. */
export function reveal(r: Run, p: Place, t: Tile): Run {
  const k = DUNGEON_TOKENS.reveal;
  let seen: string[] | null = null;
  for (let y = Math.max(0, t.r - k); y <= Math.min(p.d - 1, t.r + k); y++)
    for (let x = Math.max(0, t.c - k); x <= Math.min(p.w - 1, t.c + k); x++)
      if (r.seen[y * p.w + x] !== "1") (seen ??= r.seen.split(""))[y * p.w + x] = "1";
  return seen ? { ...r, seen: seen.join("") } : r;
}

/** A token can be spent: the king always, any other while its count is unlimited or above 0. */
export const canSpend = (t: Tokens, p: Piece): boolean => p === "king" || t[p] === null || t[p]! > 0;
/** The tokens after spending (or, `n` positive, gaining) `n` of `p` (the king and unlimited counts never change). */
export function spend(t: Tokens, p: Piece, n = -1): Tokens {
  if (p === "king" || t[p] === null) return t;
  return { ...t, [p]: Math.max(0, t[p]! + n) };
}

/**
 * A fight's result. A win leaves you where the move stopped, the minion beaten. A loss (or a draw, or leaving) costs a life: you're back
 * where the move started, the token given back. With no life left the run starts over (Eric: "If you lose, you lose the whole challenge.
 * Actually let's add one extra life"). `over`: it did.
 */
export function settle(r: Run, p: Place, won: boolean): { run: Run; over: boolean } {
  const f = r.fight;
  if (!f) return { run: r, over: false };
  if (won) return { run: { ...r, at: { ...f.at }, beaten: r.beaten.includes(f.minion) ? r.beaten : [...r.beaten, f.minion], fight: null }, over: false };
  if (r.lives <= 0) return { run: newRun(p), over: true };
  return { run: { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), lives: r.lives - 1, fight: null }, over: false };
}

/**
 * Opens the present on your tile, if there's one not yet opened (a present opens when a move ends on it). `back`: the tile two back
 * along the way you came, for a candy-cane trap. `rng`: 0 to 1 (Math.random; a test's own).
 */
export function openPresent(r: Run, p: Place, back: Tile, rng: () => number = Math.random): { run: Run; prize: Prize | null } {
  const here = r.at;
  if (r.opened.includes(keyOf(here))) return { run: r, prize: null };
  const opened = [...r.opened, keyOf(here)];
  if (p.golden && same(p.golden, here)) return { run: { ...r, opened, golden: true }, prize: { kind: "golden" } };
  if (!p.presents.some((t) => same(t, here))) return { run: r, prize: null };
  const all = DUNGEON_TOKENS.presents;
  let x = rng() * all.reduce((s, e) => s + e.weight, 0);
  const e = all.find((o) => (x -= o.weight) < 0) ?? all[0]!;
  const run = { ...r, opened };
  if (e.kind === "tokens") return { run: { ...run, tokens: spend(run.tokens, e.piece, e.n) }, prize: { kind: "tokens", piece: e.piece, n: e.n } };
  if (e.kind === "coal") return { run, prize: { kind: "coal" } };
  if (e.kind === "lose") {
    const have = (["pawn", "knight", "bishop", "rook", "queen"] as const).filter((t) => (run.tokens[t] ?? 0) > 0);
    const piece = have.length ? have[Math.floor(rng() * have.length) % have.length]! : null;
    return { run: piece ? { ...run, tokens: spend(run.tokens, piece) } : run, prize: { kind: "lose", piece } };
  }
  return { run: reveal({ ...run, at: { ...back } }, p, back), prize: { kind: "trap", to: back } };
}

/** You're on the goal. */
export const atGoal = (r: Run, p: Place): boolean => isGoal(p, r.at);
