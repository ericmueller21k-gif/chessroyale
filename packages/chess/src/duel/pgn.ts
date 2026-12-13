import { Chess } from "chess.js";
import type { DuelReason, DuelResult } from "./rules.ts";

/**
 * A 1 v 1 game as PGN (Eric, Dec 13: "download the move list ... however normal chess sites read chess";
 * docs/decisions/2026-12-13-pgn-download.md): the standard seven tags (Event, Site, Date, Round, White, Black, Result), the time
 * control and how it ended, then the moves in SAN with their numbers, wrapped at 80 characters, and the result. Lichess's and
 * Chess.com's analysis boards read it as is. Built from the moves the game keeps (from the standard start: a 1 v 1 has no dealt
 * opening). Pure, for the end page (the app) and the match history's download (the server) alike.
 */
export interface PgnGame {
  white: string;
  black: string;
  /** The game's result; "aborted" (never a PGN result) is written "*". */
  result: DuelResult | "*";
  reason?: DuelReason | null;
  /** The moves in UCI ("e2e4", "e7e8q"), from the standard start. */
  moves: readonly string[];
  /** When it was played (ms since 1970): the Date tag, in UTC. */
  at: number;
  /** The clock: base seconds and the increment ("180+2"); none for a game without one. */
  control?: { baseSeconds: number; incrementSeconds: number } | null;
  /** The Event tag: "HunChess ranked 1 v 1" unless given (a Weekly Cup game's event name). */
  event?: string;
}

/** PGN's Termination tag: how it ended, in the words chess sites use. */
const TERMINATION: Partial<Record<DuelReason, string>> = {
  checkmate: "Normal",
  resign: "Normal",
  stalemate: "Normal",
  repetition: "Normal",
  fifty_moves: "Normal",
  insufficient_material: "Normal",
  agreement: "Normal",
  timeout: "Time forfeit",
  timeout_vs_insufficient: "Time forfeit",
  abort: "Abandoned",
  no_first_move: "Abandoned",
  no_show: "Abandoned",
};

/** A tag's value: a quote becomes an apostrophe and a backslash goes (PGN allows them escaped, but not every reader takes that: chess.js
 * doesn't), and no line breaks. */
const tagValue = (v: string) => v.replace(/"/g, "'").replace(/[\\\r\n]/g, "");

const date = (at: number) => {
  const d = new Date(at);
  return `${d.getUTCFullYear()}.${String(d.getUTCMonth() + 1).padStart(2, "0")}.${String(d.getUTCDate()).padStart(2, "0")}`;
};

/** The moves in SAN, numbered ("1. e4 e5 2. Nf3"); stops at the first move that isn't legal (a game's record never has one). */
export function sanMoves(moves: readonly string[]): string[] {
  const c = new Chess();
  const out: string[] = [];
  for (const m of moves) {
    const white = c.turn() === "w";
    const no = c.moveNumber();
    let san: string;
    try {
      san = c.move({ from: m.slice(0, 2), to: m.slice(2, 4), ...(m[4] ? { promotion: m[4] } : {}) }).san;
    } catch {
      break;
    }
    out.push(white ? `${no}. ${san}` : out.length === 0 ? `${no}... ${san}` : san);
  }
  return out;
}

/** Words wrapped at `width` characters a line (PGN's export format asks for 80 at most). */
function wrap(words: readonly string[], width = 80): string {
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    if (line && line.length + 1 + w.length > width) {
      lines.push(line);
      line = w;
    } else line = line ? `${line} ${w}` : w;
  }
  if (line) lines.push(line);
  return lines.join("\n");
}

export function gamePgn(g: PgnGame): string {
  const result = g.result === "aborted" ? "*" : g.result;
  const tags: [string, string][] = [
    ["Event", g.event ?? "HunChess ranked 1 v 1"],
    ["Site", "HunChess"],
    ["Date", date(g.at)],
    ["Round", "-"],
    ["White", g.white || "?"],
    ["Black", g.black || "?"],
    ["Result", result],
    ["TimeControl", g.control ? `${g.control.baseSeconds}+${g.control.incrementSeconds}` : "-"],
  ];
  const term = g.reason ? TERMINATION[g.reason] : undefined;
  if (term) tags.push(["Termination", term]);
  const head = tags.map(([k, v]) => `[${k} "${tagValue(v)}"]`).join("\n");
  return `${head}\n\n${wrap([...sanMoves(g.moves), result])}\n`;
}

/** The file's name: "hunchess-<white>-vs-<black>-<date>.pgn", the names cut to letters, digits and dashes. */
export function pgnFileName(g: Pick<PgnGame, "white" | "black" | "at">): string {
  const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 24) || "player";
  return `hunchess-${slug(g.white)}-vs-${slug(g.black)}-${date(g.at).replace(/\./g, "-")}.pgn`;
}
