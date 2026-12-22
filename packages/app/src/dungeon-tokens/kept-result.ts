/**
 * A fight's result on its way back into the token maze, kept for this tab (sessionStorage) from the moment the host hands it back until
 * the maze settles it (#1522's final delta review, nit 1). Back from a fight, the maze holds the result under the black cover while the
 * server answers (`DUNGEON_TOKENS.saveWaitMs` at most). A reload then lost it, so a won fight had to be won again, and Santa's daily limit
 * could refuse that fight until the next day.
 *
 * The host keeps it as it hands it back (App.tsx `backToDungeon`) and reads it as the page loads on the maze again. It's dropped as the
 * maze settles it (or drops it for a copy it takes), as the maze is left or entered from the town, and as a fight starts, and it names who
 * the fight was against (`FightResult.minion`), so it only ever settles the fight it's for, and once. A module of its own: the host loads
 * it with its first screen, and the maze's code loads only when the maze opens.
 */
import type { SantaFought } from "../dungeon/holiday/santa-match-net.ts";
import type { FightResult } from "./DungeonTokens.tsx";

const KEY = "hunchess.tokenMaze.result.v1";

/** What's kept: the result, and how the fight was fought (the host's `santaFought`, for the end card's line when it was the boss). */
export interface KeptResult {
  result: FightResult;
  fought: SantaFought;
}

/** Keeps the result waiting to be settled for this tab; null drops it. */
export function keepFightResult(k: KeptResult | null): void {
  try {
    if (k) sessionStorage.setItem(KEY, JSON.stringify(k));
    else sessionStorage.removeItem(KEY);
  } catch {
    // (No storage: a reload under the cover loses the result, as it did before.)
  }
}

/** The result kept for this tab, or null when there's none. */
export function keptFightResult(): KeptResult | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    const k = raw ? (JSON.parse(raw) as { result?: Partial<FightResult> | null; fought?: Partial<SantaFought> | null } | null) : null;
    const r = k?.result;
    const f = k?.fought;
    if (!r || typeof r.won !== "boolean" || typeof r.minion !== "string" || typeof r.n !== "number" || !Number.isSafeInteger(r.n)) return null;
    if (!f || typeof f.refereed !== "boolean" || !(f.had === null || typeof f.had === "boolean")) return null;
    const result: FightResult = { won: r.won, n: r.n, minion: r.minion, ...(r.none === true ? { none: true } : {}), ...(r.unmet === true ? { unmet: true } : {}), ...(typeof r.say === "string" ? { say: r.say } : {}), ...(typeof r.left === "number" && Number.isInteger(r.left) ? { left: r.left } : {}) };
    return { result, fought: { refereed: f.refereed, had: f.had } };
  } catch {
    return null;
  }
}

const MATCH_KEY = "hunchess.tokenMaze.match.v1";

/**
 * The maze's refereed match being played on this device (Santa's or the Abominable Snowman's), by its lobby's code: a page loaded again
 * during it joins it as the maze's again, so leaving it or its result goes back into the maze (Dec 22; App.tsx `mazeMatch`).
 */
export interface KeptMazeMatch {
  lobby: string;
  pass: string;
  minion: string;
  theme: string | null;
  /** Whether the account had the Claus Crate before it (`SantaFought.had`). */
  had: boolean | null;
}

/** Kept as its battle shows; null as the maze has its result. */
export function keepMazeMatch(k: KeptMazeMatch | null): void {
  try {
    if (k) localStorage.setItem(MATCH_KEY, JSON.stringify(k));
    else localStorage.removeItem(MATCH_KEY);
  } catch {
    // (No storage: after a reload it goes home, and the maze asks the server how it ended.)
  }
}

/** The one kept for this lobby's code, or null. */
export function keptMazeMatch(code: string): KeptMazeMatch | null {
  try {
    const k = JSON.parse(localStorage.getItem(MATCH_KEY) ?? "null") as Partial<KeptMazeMatch> | null;
    if (!k || k.lobby !== code.toUpperCase() || typeof k.pass !== "string" || typeof k.minion !== "string") return null;
    return { lobby: k.lobby, pass: k.pass, minion: k.minion, theme: typeof k.theme === "string" ? k.theme : null, had: typeof k.had === "boolean" ? k.had : null };
  } catch {
    return null;
  }
}
