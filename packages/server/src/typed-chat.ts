import { CHAT_TYPED, FAIRPLAY, GLOBAL_CHAT } from "@chessroyale/core";
import { chatRefusal } from "./text-filter.ts";
import { charCount, tidyMessage, TOWN_INPUT_MAX } from "./town-chat.ts";

/**
 * Typed chat's checks, shared by the global chat (global-chat.ts) and a match's and its lobby's chat (lobby.ts, duel-room.ts):
 * the town square's tidy, the filter on every message, GLOBAL_CHAT.maxChars, one typed message per player every GLOBAL_CHAT.gapMs,
 * and who may type (signed in, chat on, not a device the age gate marked too young) and who reads typed lines (chat on; since Dec 3 a
 * device too young too). A guest and a device too young read; neither sends anything, typed or a quick line (`socketRefusal`).
 * docs/decisions/2026-11-07-typed-chat-column.md, 2026-11-07-typed-chat-everywhere.md, 2026-12-03-guest-chat-view.md.
 */

/**
 * A device the age gate marked too young (signed in there all the same): reads, sends nothing (Dec 3, Eric: "the underage can just read
 * like guests"). The words never ask a child to sign in or to change their age.
 */
export const TYPED_AGE = "Chat is read-only.";
export const TYPED_EMPTY = "Type a message first.";
/** A guest's send, typed or a quick line (Dec 3, Eric: guests "just aren't allowed to chat"; the app greys their field the same). */
export const GUEST_SEND = "Sign in to chat.";

/**
 * A socket as the server marked it when it opened (lobby-do.ts, duel-do.ts `fetch`), from its session and the device's age answer and
 * never from a message: `typer` is a signed-in account on a device not too young, `young` a device the age gate marked too young.
 */
export interface ChatSocket {
  typer?: boolean;
  young?: boolean;
}

/**
 * Why this socket sends nothing in chat, typed or a quick line, or null when it may send (Dec 3; the review of #1228, M1 and S1). The
 * rule is the socket's and never the seat's: one account can hold a seat from two devices, one of them too young, and a socket can
 * send before its hello. A socket with no `typer` mark is refused, so a mark that was never set (or lost) sends nothing. The Durable
 * Object asks this for every `chat` message before the room sees it, and answers that socket alone.
 */
export const socketRefusal = (a: ChatSocket | null | undefined): string | null => (a?.typer ? null : a?.young ? TYPED_AGE : GUEST_SEND);

/** The refusal `socketRefusal` gave, as the message that socket is sent (the room's own `chatNo`, with these words). */
export const socketChatNo = (say: unknown, message: string, now: number) => ({ t: "chatNo" as const, say: String(say ?? "").slice(0, 40), reason: "typed" as const, retryAt: now, message, now });
export const TYPED_OFF = "Turn on chat to type.";
export const typedTooLong = (max: number) => `Messages are at most ${max} characters.`;
export const typedWait = (gapMs: number) => `One message every ${Math.round(gapMs / 1000)} s.`;
/**
 * To one who typed, in a 1 v 1, when the other player won't see it: their chat is off ("off"), or typed lines are off there (a device
 * with chat's opt-in off: "typed"). Never for a mute.
 */
export const typedUnseen = (name: string, why: "off" | "typed") =>
  why === "off" ? `${name} has chat off, so they won't see this.` : `${name} hasn't turned on typed chat, so they won't see this.`;

/** A typed message as it's shown (tidied, through the filter, at most `max` characters), or why it can't go. */
export function typedText(text: unknown, max: number = GLOBAL_CHAT.maxChars): { ok: true; text: string } | { ok: false; message: string } {
  const said = tidyMessage(typeof text === "string" ? text.slice(0, TOWN_INPUT_MAX) : text);
  if (!said) return { ok: false, message: TYPED_EMPTY };
  if (charCount(said) > max || [...said].length > 3 * max) return { ok: false, message: typedTooLong(max) };
  const refused = chatRefusal(said);
  return refused ? { ok: false, message: refused } : { ok: true, text: said };
}

/**
 * Who types and who reads typed lines in one match's chat (kept in its record), by seat. Who may send at all is each socket's
 * (`socketRefusal`), not kept here: a record stored before Dec 4 may still carry `guest` and `young` marks, which nothing reads.
 */
export interface TypedSeats {
  /** May type: the account's chat is on (as the server read it, on a hello or a chat switch from one of its `typer` sockets). */
  may?: Record<string, true>;
  /** Gets players' typed lines: chat on (this device says so). */
  reads?: Record<string, true>;
  /** When each (by its limit's key) last typed. */
  at?: Record<string, number>;
}

/** A seat's account as the server read it from one of its `typer` sockets (joining, or turning chat on): is its chat on. */
export function typedSeat(st: TypedSeats, who: string, may: boolean) {
  if (may) st.may = { ...st.may, [who]: true };
  else if (st.may?.[who]) delete st.may[who];
}

/** This device turned typed lines on or off (its opt-in). Whether it newly reads them (send it the log again). */
export function typedReads(st: TypedSeats, who: string, on: boolean): boolean {
  const had = !!st.reads?.[who];
  if (on) st.reads = { ...st.reads, [who]: true };
  else if (st.reads?.[who]) delete st.reads[who];
  return !had && !!st.reads?.[who];
}

/** Whether `who` is sent this line: anything but a typed line, their own, or a typed line when they read them. */
export const hearsTyped = (st: TypedSeats, who: string, line: { from: string; text?: string }) => line.text === undefined || line.from === who || !!st.reads?.[who];

/**
 * A typed message from `who` (its limit counted by `key`, an account's when there is one), from a socket that may send
 * (`socketRefusal`): CHAT_TYPED, is the account's chat on, the text, and the one-message-every-gapMs limit. A refusal never starts the wait.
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
  if (!st.may?.[who]) return { ok: false, reason: "typed", message: TYPED_OFF, retryAt: now };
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
