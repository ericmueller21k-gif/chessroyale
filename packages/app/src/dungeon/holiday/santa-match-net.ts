import { api } from "../../account.ts";

/**
 * Santa's refereed match, the app's side (the server's: server/src/santa-match.ts; docs/areas/santa-match.md). The token maze's host
 * (App.tsx) asks for it as his fight starts, and asks where the account's Claus Crate is once he's beaten. Two requests a fight at
 * the most; nothing here runs in a frame loop.
 */

/** A seat in his match: a one-seat lobby only this account can sit in, joined as a party battle with this pass. */
export interface SantaSeat {
  lobby: string;
  pass: string;
  seat: number;
}

/**
 * Asks the server for his match (POST /api/dungeon/santa). Null: it can't be had now (a guest, no answer, Santa or boss battles
 * resting, a refusal of any kind): the caller plays him on the device instead, which wins no crate.
 */
export async function askSantaMatch(): Promise<SantaSeat | null> {
  try {
    const r = await api<Partial<SantaSeat>>("/api/dungeon/santa", { method: "POST" });
    return typeof r.lobby === "string" && !!r.lobby && typeof r.pass === "string" && typeof r.seat === "number" ? { lobby: r.lobby, pass: r.pass, seat: r.seat } : null;
  } catch {
    return null;
  }
}

/** Where the account's Claus Crate is: given, held for a person to look at the win, or not won yet. */
export type SantaPrize = "granted" | "held" | "open";

/** What the end of the dungeon says about the Claus Crate (docs/rules/writing.md), by where the server says it is. */
export const SANTA_PRIZE_LINES: Readonly<Record<SantaPrize, string>> = {
  granted: "You won the Claus Crate. Each account can win it once.",
  held: "Your win is being looked over before the Claus Crate is handed out.",
  open: "Our server couldn't referee this match, so it didn't win the Claus Crate. Beat him again to win it.",
};

/** The line for the end of the dungeon (GET /api/dungeon/santa), or null when the server can't be asked (the card then says nothing of it). */
export async function santaPrizeLine(): Promise<string | null> {
  try {
    const r = await api<{ prize?: string }>("/api/dungeon/santa");
    return r.prize === "granted" || r.prize === "held" || r.prize === "open" ? SANTA_PRIZE_LINES[r.prize] : null;
  } catch {
    return null;
  }
}
