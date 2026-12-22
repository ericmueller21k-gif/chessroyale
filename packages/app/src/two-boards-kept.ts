import type { Settings } from "@chessroyale/core";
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
}
export interface KeptBoard {
  settings: Settings;
  game: KeptGame;
}

const KEY = "brc.pairKept";

/** The match kept for the fight `key`; null when there's none, or it's another's or damaged. */
export function loadKeptPair(key: string): KeptPair | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<KeptPair> | null;
    if (!k || k.v !== 1 || k.key !== key || !Number.isFinite(k.bank) || !Array.isArray(k.outcomes) || !Array.isArray(k.turns) || !Array.isArray(k.boards)) return null;
    const boards = k.boards.map((b) => ({ settings: b?.settings, game: readKeptGame(b?.game) }));
    if (!boards.length || !boards.every((b) => b.settings && b.game)) return null;
    return { v: 1, key, bank: k.bank!, charges: typeof k.charges === "number" ? k.charges : null, outcomes: k.outcomes, turns: k.turns, boards: boards as KeptBoard[] };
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
