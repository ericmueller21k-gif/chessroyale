/**
 * Your run in the token dungeon, kept on this device only (a prototype: Dec 18). Where you stand, the minions you've beaten, your
 * tokens, and the fight waiting for its result (the move that met a minion: a loss puts you back where it started and gives the token
 * back; a win leaves you where it stopped).
 */
import { DUNGEON_TOKENS } from "@chessroyale/core";
import type { Piece, Tile } from "./rules.ts";

export type Tokens = Record<Exclude<Piece, "king">, number | null>;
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
  fight: Fight | null;
  /** You reached the goal. */
  done: boolean;
}

const KEY = "hunchess.dungeonTokens.v1";

export const newRun = (start: Tile): Run => ({ at: { ...start }, beaten: [], tokens: { ...DUNGEON_TOKENS.start }, fight: null, done: false });

export function loadRun(start: Tile): Run {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const r = JSON.parse(raw) as Run;
      if (r && typeof r.at?.c === "number" && Array.isArray(r.beaten) && r.tokens) return { ...newRun(start), ...r };
    }
  } catch {
    /* No storage, or a damaged entry: a new run. */
  }
  return newRun(start);
}
export function saveRun(r: Run): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* No storage: the run lasts this visit. */
  }
}

/** A token can be spent: the king always, any other while its count is unlimited or above 0. */
export const canSpend = (t: Tokens, p: Piece): boolean => p === "king" || t[p] === null || t[p]! > 0;
/** The tokens after spending (or, `back`, refunding) one of `p` (the king is never counted). */
export function spend(t: Tokens, p: Piece, back = false): Tokens {
  if (p === "king" || t[p] === null) return t;
  return { ...t, [p]: Math.max(0, t[p]! + (back ? 1 : -1)) };
}

/** The fight's result: a win leaves you where it stopped, the minion beaten; a loss (or a draw) puts you back where the move started, the token given back. */
export function settle(r: Run, won: boolean): Run {
  const f = r.fight;
  if (!f) return r;
  if (won) return { ...r, at: { ...f.at }, beaten: r.beaten.includes(f.minion) ? r.beaten : [...r.beaten, f.minion], fight: null };
  return { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, true), fight: null };
}
