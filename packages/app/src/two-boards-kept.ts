import { ownMoves, type Settings } from "@chessroyale/core";
import { keptStale, type KeptSolo } from "./solo-kept.ts";
import { readKeptGame, type KeptGame } from "./tower.ts";
import type { BoardOutcome } from "./two-boards.ts";

/**
 * A two-board match kept on this device after every step (Eric, Dec 22: "I also lost my trophy to automatically"), as a boss battle of one
 * board is (solo-kept.ts): each board's game, your clock and the God King's charges. The fight it was kept for picks it up again where it
 * stood, so a reload, a deploy or a closed app costs nothing. One a device; it goes as the match ends.
 */
export interface KeptPair {
  v: 1;
  /** The fight it's for (`TwoBoardOptions.keep`): another's is never picked up. */
  key: string;
  /** Your clock's time left (ms). */
  bank: number;
  charges: number | null;
  outcomes: (BoardOutcome | null)[];
  /** The turn each board last added the increment for. */
  turns: (string | null)[];
  boards: KeptBoard[];
  /** Its one game on the server (two-boards-xp.ts), named as a kept boss battle's is; none before the server answered, or with no account. */
  server?: PairServer;
}
/** The match's game on the server, as a kept boss battle names its own (KeptSolo): whose, its id, when it began, its loss row's facts, its minion. */
export type PairServer = Pick<KeptSolo, "user" | "game" | "at" | "facts" | "dungeon">;
export interface KeptBoard {
  settings: Settings;
  game: KeptGame;
}

const KEY = "brc.pairKept";

/** The match kept for the fight `key`; null when there's none, or it's another's, stale or damaged. */
export function loadKeptPair(key: string, now = Date.now()): KeptPair | null {
  const k = readKeptPair(now);
  return k?.key === key ? k : null;
}

/** (A stale one is none, for every reader: the server has its game as left, so the fight starts again, as a boss battle of one board does.) */
function readKeptPair(now = Date.now()): KeptPair | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<KeptPair> | null;
    if (!k || k.v !== 1 || typeof k.key !== "string" || !Number.isFinite(k.bank) || !Array.isArray(k.outcomes) || !Array.isArray(k.turns) || !Array.isArray(k.boards)) return null;
    const boards = k.boards.map((b) => ({ settings: b?.settings, game: readKeptGame(b?.game) }));
    if (!boards.length || !boards.every((b) => b.settings && b.game)) return null;
    const s = k.server;
    const server = typeof s?.user === "string" && typeof s.game === "string" && Number.isFinite(s.at) && s.facts && typeof s.facts === "object" ? s : null;
    if (server && keptStale(server, now)) return null;
    return { v: 1, key: k.key, bank: k.bank!, charges: typeof k.charges === "number" ? k.charges : null, outcomes: k.outcomes, turns: k.turns, boards: boards as KeptBoard[], ...(server ? { server } : {}) };
  } catch {
    return null;
  }
}

/** Kept (null: dropped). */
export function saveKeptPair(k: KeptPair | null): void {
  try {
    if (k) localStorage.setItem(KEY, JSON.stringify(k));
    else localStorage.removeItem(KEY);
  } catch {
    // (No storage, or full: a reload starts the fight again.)
  }
}

/** The board you've made the most moves on (the first of equals): the match's one game on the server is this board's (two-boards-xp.ts). */
export const mostPlayed = <T>(boards: readonly T[], moves: (b: T) => Parameters<typeof ownMoves>[0]): T => boards.reduce((a, b) => (ownMoves(moves(b)) > ownMoves(moves(a)) ? b : a));

/**
 * The match kept on this device as the one solo game it is on the server: another game's start asks about it, and forfeits it, as it does a
 * kept boss battle's (account.ts). Null: none, one with no game there, or a stale one (the server has it as left).
 */
export function keptPairGame(now = Date.now()): KeptSolo | null {
  const k = readKeptPair(now);
  if (!k?.server) return null;
  const b = mostPlayed(k.boards, (b) => b.game.moves);
  return { v: 1, ...k.server, battle: null, settings: b.settings, bots: false, boss: k.server.facts.bossId ?? "", kept: b.game };
}

/** The kept match dropped, if it's this game's. */
export function clearKeptPair(game: string): void {
  if (readKeptPair()?.server?.game === game) saveKeptPair(null);
}
