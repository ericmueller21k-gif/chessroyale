import { SOLO_PARTY, bossDef, soloBotRating, type SoloBot } from "@chessroyale/core";
import { BOT_NAMES } from "@chessroyale/chess";

/**
 * Solo's party on this device (Eric, Dec 17; SOLO_PARTY): the Boss Battle screen's two seats behind you, each its bot (or nobody) and
 * its slider's rating, remembered here for next time. A seat keeps its rating when its bot leaves, for the next one.
 * docs/decisions/2026-12-17-solo-bot-party.md.
 */
export type SoloSeat = { bot: string | null; rating: number };

const KEY = "hunchess.soloParty";

const empty = (): SoloSeat[] => Array.from({ length: SOLO_PARTY.bots }, () => ({ bot: null, rating: SOLO_PARTY.start }));

/** The seats as this device last left them (nobody in them the first time). */
export function soloSeats(): SoloSeat[] {
  const seats = empty();
  try {
    const kept: unknown = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!Array.isArray(kept)) return seats;
    return seats.map((s, i) => {
      const k = kept[i] as Partial<SoloSeat> | undefined;
      const bot = typeof k?.bot === "string" && BOT_NAMES.includes(k.bot) ? k.bot : null;
      return { bot, rating: soloBotRating(k?.rating ?? s.rating) };
    });
  } catch {
    return seats;
  }
}

export function saveSoloSeats(seats: readonly SoloSeat[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(seats));
  } catch {
    // No storage: the seats last for this visit.
  }
}

/** A bot for an empty seat: a name from the bots' list that isn't in the other seat. */
export function newSoloBot(seats: readonly SoloSeat[], rng: () => number = Math.random): string {
  const taken = new Set(seats.map((s) => s.bot));
  const free = BOT_NAMES.filter((n) => !taken.has(n));
  return free[Math.floor(rng() * free.length)] ?? BOT_NAMES[0]!;
}

/** The bots in your party now, in seat order: the battle's (Settings.soloParty). */
export const soloTeam = (seats: readonly SoloSeat[]): SoloBot[] => seats.flatMap((s) => (s.bot ? [{ name: s.bot, rating: s.rating }] : []));

/**
 * Whether solo's party may fight this boss (Settings.bossId; "" random): never the Hidden Boss, whose fight is Boss alone's (his phase 2,
 * Boss alone's scoring). With him picked the seats show greyed and START goes alone.
 */
export const partyMayMeet = (bossId: string | null | undefined): boolean => !bossDef(bossId)?.adminOnly;
