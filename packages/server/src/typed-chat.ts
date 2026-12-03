import { CHAT_TYPED, FAIRPLAY, GLOBAL_CHAT } from "@chessroyale/core";
import { chatRefusal } from "./text-filter.ts";
import { charCount, tidyMessage, TOWN_INPUT_MAX } from "./town-chat.ts";

/**
 * Typed chat's checks, shared by the global chat (global-chat.ts) and a match's and its lobby's chat (lobby.ts, duel-room.ts):
 * the town square's tidy, the filter on every message, GLOBAL_CHAT.maxChars, one typed message per player every GLOBAL_CHAT.gapMs,
 * and who may type (signed in, chat on, not a device the age gate marked too young) and who reads typed lines (chat on, not too
 * young). docs/decisions/2026-11-07-typed-chat-column.md, 2026-11-07-typed-chat-everywhere.md.
 */

/** A device the age gate marked too young (signed in there all the same): the quick chips only. */
export const TYPED_AGE = "Typing in chat is for players 13 and older. You can still send the quick chat lines.";
export const TYPED_EMPTY = "Type a message first.";
export const TYPED_OFF = "Turn on chat to type.";
export const typedTooLong = (max: number) => `Messages are at most ${max} characters.`;
export const typedWait = (gapMs: number) => `One message every ${Math.round(gapMs / 1000)} s.`;
/**
 * To one who typed, in a 1 v 1, when the other player won't see it: their chat is off ("off"), or typed lines are off there (a device
 * with chat's opt-in off, or a quick-lines-only one: "typed"). Never for a mute.
 */
export const typedUnseen = (name: string, why: "off" | "typed") =>
  why === "off" ? `${name} has chat off, so they won't see this.` : `${name} doesn't see typed messages, only the quick lines.`;

/** A typed message as it's shown (tidied, through the filter, at most `max` characters), or why it can't go. */
export function typedText(text: unknown, max: number = GLOBAL_CHAT.maxChars): { ok: true; text: string } | { ok: false; message: string } {
  const said = tidyMessage(typeof text === "string" ? text.slice(0, TOWN_INPUT_MAX) : text);
  if (!said) return { ok: false, message: TYPED_EMPTY };
  if (charCount(said) > max || [...said].length > 3 * max) return { ok: false, message: typedTooLong(max) };
  const refused = chatRefusal(said);
  return refused ? { ok: false, message: refused } : { ok: true, text: said };
}

/** Who types and who reads typed lines in one match's chat (kept in its record), by seat. */
export interface TypedSeats {
  /** May type: signed in, chat on (the account's, as the server read it), not too young. */
  may?: Record<string, true>;
  /** Gets players' typed lines: chat on (this device says so), not too young. */
  reads?: Record<string, true>;
  /** A device the age gate marked too young: never reads or types. */
  young?: Record<string, true>;
  /** When each (by its limit's key) last typed. */
  at?: Record<string, number>;
}

/** A seat as the server found it joining (or turning chat on): may it type, is it too young. */
export function typedSeat(st: TypedSeats, who: string, o: { may: boolean; young: boolean }) {
  if (o.young) st.young = { ...st.young, [who]: true };
  else if (st.young?.[who]) delete st.young[who];
  if (o.may && !o.young) st.may = { ...st.may, [who]: true };
  else if (st.may?.[who]) delete st.may[who];
  if (o.young && st.reads?.[who]) delete st.reads[who];
}

/** This device turned typed lines on or off (its opt-in). Whether it newly reads them (send it the log again). */
export function typedReads(st: TypedSeats, who: string, on: boolean): boolean {
  const had = !!st.reads?.[who];
  if (on && !st.young?.[who]) st.reads = { ...st.reads, [who]: true };
  else if (st.reads?.[who]) delete st.reads[who];
  return !had && !!st.reads?.[who];
}

/** Whether `who` is sent this line: anything but a typed line, their own, or a typed line when they read them. */
export const hearsTyped = (st: TypedSeats, who: string, line: { from: string; text?: string }) => line.text === undefined || line.from === who || !!st.reads?.[who];

/**
 * A typed message from `who` (its limit counted by `key`, an account's when there is one): CHAT_TYPED, may they type, the text, and
 * the one-message-every-gapMs limit. A refusal never starts the wait.
 */
export function typedSay(
  st: TypedSeats,
  who: string,
  key: string,
  text: unknown,
  now: number,
  gapMs: number = GLOBAL_CHAT.gapMs,
): { ok: true; text: string } | { ok: false; reason: "typed" | "text" | "gap"; message: string; retryAt: number } {
  if (!CHAT_TYPED) return { ok: false, reason: "typed", message: "Only the preset lines can go in the chat.", retryAt: now };
  if (!st.may?.[who]) return { ok: false, reason: "typed", message: st.young?.[who] ? TYPED_AGE : TYPED_OFF, retryAt: now };
  const t = typedText(text);
  if (!t.ok) return { ok: false, reason: "text", message: t.message, retryAt: now };
  const last = st.at?.[key] ?? -Infinity;
  if (now - last < gapMs) return { ok: false, reason: "gap", message: typedWait(gapMs), retryAt: last + gapMs };
  st.at = { ...Object.fromEntries(Object.entries(st.at ?? {}).filter(([, at]) => now - at < gapMs)), [key]: now };
  return { ok: true, text: t.text };
}

/**
 * A typed line a room holds for chat reports (holdTyped, read by chat-report.ts): the sender's account, when it showed, the words,
 * and in a match who it went to (everyone, or one team's side). A global chat line keeps its number.
 */
export interface TypedHeld {
  by: string;
  at: number;
  text: string;
  ch?: "all" | "w" | "b";
  n?: number;
}

/**
 * A room holds a typed line for chat reports (the review of #1220, S1: a room's chat log is shared with every quick line and keeps
 * only QUICK_CHAT.logSize, so a busy match lost them in minutes). Each account keeps its newest FAIRPLAY.reports.typedLines from the
 * last typedWindowMs, and the room at most `cap` (a match's roomHold; the global chat's whole window), the oldest going first past it.
 * Oldest first.
 */
export function holdTyped(held: readonly TypedHeld[] | undefined, line: TypedHeld, now: number, cap: number = FAIRPLAY.reports.roomHold): TypedHeld[] {
  const r = FAIRPLAY.reports;
  const out = [...(held ?? []).filter((l) => l.at >= now - r.typedWindowMs), line];
  let mine = 0;
  for (let i = out.length - 1; i >= 0; i--) if (out[i]!.by === line.by && ++mine > r.typedLines) out.splice(i, 1);
  return out.length > cap ? out.slice(-cap) : out;
}
