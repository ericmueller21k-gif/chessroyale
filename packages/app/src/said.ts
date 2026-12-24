import { t } from "./i18n/index.ts";

/** The line on screen, and which one it is (the same words twice are said twice). components/SaidNote.tsx draws it. */
export type Said = { line: string; n: number } | null;
let said: Said = null;
const listeners = new Set<(s: Said) => void>();
export const saidNow = () => said;
export function onSaid(fn: (s: Said) => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}
export function clearSaid(): void {
  said = null;
  listeners.forEach((f) => f(said));
}

/**
 * Says why a tap changed nothing, in the error's own words (`api` always gives some a player can read): over the foot of whatever screen
 * you're on, for a few seconds (Dec 24: Sign out, a quest's reroll and Settings' switches stayed, or went back, without a word while the
 * server couldn't answer). A place with a line of its own for this (the locker's, the friends pages') keeps it.
 */
export function sayWhy(e: unknown): void {
  said = { line: e instanceof Error && e.message ? e.message : t("common.wrong"), n: (said?.n ?? 0) + 1 };
  listeners.forEach((f) => f(said));
}
