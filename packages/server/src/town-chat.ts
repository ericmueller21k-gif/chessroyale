import { TOWER_PARTY, TOWN_CHAT } from "@chessroyale/core";
import { FILLERS, chatRefusal } from "./text-filter.ts";

/**
 * The town square's chat room, as pure logic (the live hub, live-hub.ts, keeps one). The one chat with typed messages
 * (Eric, Oct 28): signed-in players only (the Worker checks that before anything reaches here), at most
 * TOWN_CHAT.maxChars after trimming, one message per account every TOWN_CHAT.gapMs, not the same message again within
 * TOWN_CHAT.repeatMs, and through the filter (slurs, hate terms and swear words refused alike; links and contact details
 * refused with their own reason: text-filter.ts).
 *
 * Nothing is stored: the lines live in this object's memory for TOWN_CHAT.lineMs each (5 minutes since Oct 28: the app's log
 * scrolls back that far, and Report and Remove work on any line it shows), and a restart forgets them (a new `room`, so every
 * app starts its players' lines afresh). The live hub sweeps it on an alarm when the next line is due to go (`sweep`,
 * `nextExpiry`), so nothing stays past it even in an empty town; what's kept for the wait and the repeat is when and a hash of
 * the words, never the words. A newcomer gets the last TOWN_CHAT.keep. A moderator can take one line out (`remove`); its number
 * is kept for the same time so every reader's log drops it too.
 * See docs/decisions/2026-10-28-town-chat-typing.md.
 */

/** The town's own chat room, its key in the live hub (a test's own room is `test:<name>`: town-chat-api.ts `chatRoomOf`). */
export const TOWN_CHAT_ROOM = "town";

export interface TownLine {
  /** Its number, counting up (the app asks for the lines after the last one it has). */
  n: number;
  /** When it was said (ms, the server's clock). */
  at: number;
  /** Who said it: their account id (their profile, Mute and Report go by it). */
  from: string;
  /** From the account, never from the message. */
  name: string;
  /** What they typed, tidied (the filter has passed it). */
  text: string;
  /**
   * The name color their device picked when it joined the town (Eric, Oct 28: a random color from a palette each time you
   * join): a small whole number the app reads into its palette. Absent when the sender's app sent none. Cosmetic only.
   */
  color?: number;
  /**
   * A line the server says itself, not a player (`name` empty, no menu): "challenge", a boss challenged from the town and how its battle
   * ended (`challenge`), in its own blue; "enter", a player came into the town (`arrive`: Nov 12), in a quiet gray; "party", a Battle
   * Tower party open to the town (Nov 20: `party`, its code, for the line's "Go to the tower"). `from` is the account a line is about
   * when one account made it happen: a party line's leader (the delta review of #835, finding 8) and, since Dec 4 (the town audit, M2),
   * a challenge line's challenger, so Mute and blocking hide it, a report of it names them, and it leaves with their other lines. An
   * "enter" line and the Hidden Boss's four have none (his line names four accounts; each waits as for a "challenged" line: `fighting`).
   */
  sys?: TownSys;
  /** A "party" line's party: its code (the app's Join goes into it). */
  party?: string;
}

/** The server's own kinds of line. */
export type TownSys = "challenge" | "enter" | "party";

/**
 * A Battle Tower party's open line (Eric, Nov 20: "it maybe sends a message in the town that just says like player is ... looking for
 * others to join"): "Ann is looking for 3 more to climb the Battle Tower".
 */
export const partyOpenText = (name: string, free: number): string => `${name} is looking for ${free} more to climb the Battle Tower`;

/** What the server knows of someone sending, from their account (never from the request). */
export interface TownSender {
  id: string;
  name: string;
  /** The color number the sender's device sent (already checked with `tidyColor`), if any. */
  color?: number;
}

/** A color number is a whole number below this (the app's palette is smaller and reads it modulo its size). */
export const TOWN_COLOR_LIMIT = 32;
/** The color number a request carried, or undefined when it isn't a whole number from 0 to TOWN_COLOR_LIMIT - 1 (nothing is refused for it). */
export const tidyColor = (c: unknown): number | undefined => (typeof c === "number" && Number.isInteger(c) && c >= 0 && c < TOWN_COLOR_LIMIT ? c : undefined);

export type TownPost =
  | { ok: true; line: TownLine }
  | { ok: false; reason: "text"; message: string }
  | { ok: false; reason: "rate" | "repeat"; message: string; retryMs: number };

export interface TownSnapshot {
  /** This room's id: a new one after a restart, so an app knows its line numbers start over. */
  room: string;
  /** The newest line's number (0 for none yet). */
  n: number;
  /** The lines held (said within TOWN_CHAT.lineMs), oldest first. */
  lines: TownLine[];
  /** Lines a moderator took out within the last TOWN_CHAT.lineMs: every log drops them. */
  gone: number[];
}

/** What a reader gets: the lines after the last one it has (at most TOWN_CHAT.keep, the newest), and lines taken out. */
export interface TownSlice {
  room: string;
  n: number;
  lines: TownLine[];
  gone?: number[];
  /** A new room (a restart), or the reader's count is ahead of it: the app forgets its players' lines and takes these. */
  reset?: true;
}

export type TownChatOptions = { [K in keyof typeof TOWN_CHAT]: number };

export const TOWN_TOO_LONG = `Messages are at most ${TOWN_CHAT.maxChars} characters.`;
export const TOWN_EMPTY = "Type a message first.";
export const TOWN_REPEAT = "You said that a moment ago.";
export const townWait = (gapMs: number) => `One message every ${Math.round(gapMs / 1000)} s.`;

/** The most of a message the Worker passes on to the room (the rest is cut before it leaves the Worker). */
export const TOWN_INPUT_MAX = 1024;

/**
 * A message as it's shown: invisible and control characters out (a zero-width joiner stays between two emoji, so 👩‍💻
 * and 🏳️‍🌈 hold together), fillers that show as nothing out, a pile of accents on one letter cut to two, spaces tidied and
 * trimmed. Null when it isn't text.
 */
export function tidyMessage(text: unknown): string | null {
  if (typeof text !== "string") return null;
  return text
    .slice(0, TOWN_INPUT_MAX)
    .normalize("NFC")
    .replace(/[\p{Cc}\p{Zl}\p{Zp}]/gu, " ")
    .replace(/(?!\u200D)\p{Cf}/gu, "")
    .replace(/(?<![\p{Extended_Pictographic}\uFE0F\u{1F3FB}-\u{1F3FF}])\u200D|\u200D(?!\p{Extended_Pictographic})/gu, "")
    .replace(FILLERS, "")
    .replace(/(\p{M}{2})\p{M}+/gu, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

const graphemes = new Intl.Segmenter(undefined, { granularity: "grapheme" });
/** A character made of more code points than this counts as its code points (a long joined chain, a pile of skin tones). */
export const CHAR_MAX_PARTS = 8;
/** At most this many code points in all (3 × maxChars), so 80 medium characters can't carry hundreds of emoji. */
export const TOWN_MAX_PARTS = 3 * TOWN_CHAT.maxChars;
/**
 * Its length as people count it: what shows as one character is one (an emoji with its skin tone, or joined into one, as
 * 👩‍💻), up to CHAR_MAX_PARTS code points; a "character" longer than that counts every code point, so 80 can't be beaten
 * with one huge one. The app counts the same way (chat-net.ts, `townChars`).
 */
export function charCount(text: string): number {
  let n = 0;
  for (const { segment } of graphemes.segment(text)) {
    const parts = [...segment].length;
    n += parts <= CHAR_MAX_PARTS ? 1 : parts;
  }
  return n;
}

/**
 * The same message, whatever its case, spacing, accents or punctuation ("gg!!" is "GG"), as a hash (53 bits): what the
 * room keeps to spot a repeat, never the words.
 */
export function sameKey(text: string): number {
  const key = text.normalize("NFKD").replace(/[\p{M}\p{Cf}]/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "") || text;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < key.length; i++) {
    const c = key.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return 4294967296 * (2097151 & h2) + (h1 >>> 0);
}

/**
 * A town challenge's battle ended: you won, the boss won, a draw, or you surrendered (resigned: a line only after
 * TOWN_CHAT.challengeSurrenderMoves of your moves; before, and a leave, is a quit: no line at all).
 */
export type ChallengeOutcome = "won" | "lost" | "drew" | "surrendered";
/** How it ended, for a line: its outcome, your moves (null: not known) and the boss token it dropped (its boss's name; null: none). */
export interface ChallengeEnd {
  outcome: ChallengeOutcome;
  moves: number | null;
  token: string | null;
}
/**
 * The server's challenge lines (Eric, Nov 2): "Ann challenged Alfil!"; "Ann beat Alfil in 34 moves!", "Alfil beat Ann in 21 moves.",
 * "Ann drew with Alfil in 40 moves.", "Ann surrendered to Alfil after 15 moves."; a token the battle dropped on the end: " + Alfil token".
 */
export function challengeText(name: string, boss: string, end?: ChallengeEnd): string {
  if (!end) return `${name} challenged ${boss}!`;
  const n = end.moves;
  // (No count when it's not known, or none of your moves were played: "Alfil beat Ann.")
  const moves = (word: string) => (!n ? "" : ` ${word} ${n} move${n === 1 ? "" : "s"}`);
  const line =
    end.outcome === "won"
      ? `${name} beat ${boss}${moves("in")}!`
      : end.outcome === "lost"
        ? `${boss} beat ${name}${moves("in")}.`
        : end.outcome === "drew"
          ? `${name} drew with ${boss}${moves("in")}.`
          : `${name} surrendered to ${boss}${moves("after")}.`;
  return end.token ? `${line} + ${end.token} token` : line;
}
/**
 * Who came into the town, as one line (Eric, Nov 12): "Ann has entered the town."; a burst of them, "Ann and Bo entered the town.",
 * "Ann, Bo and Cy entered the town.", "Ann, Bo and 3 others entered the town."
 */
export function enterText(names: readonly string[]): string {
  if (names.length <= 1) return `${names[0] ?? "Someone"} has entered the town.`;
  if (names.length === 2) return `${names[0]} and ${names[1]} entered the town.`;
  if (names.length === 3) return `${names[0]}, ${names[1]} and ${names[2]} entered the town.`;
  return `${names[0]}, ${names[1]} and ${names.length - 2} others entered the town.`;
}

/**
 * A challenge's step, as the Worker passes it on: its battle started (its id on the server), or that battle finished, with how and
 * whether the server counted it (boss-tokens.ts `endSoloBattle`: BOSS_TOKENS.minutes by its own clock).
 */
export type ChallengeNote = { kind: "start"; boss: string; battle: string | null } | ({ kind: "finish"; battle: string; counted: boolean } & ChallengeEnd);
/** A finish that ends a challenge with a line: not a surrender before TOWN_CHAT.challengeSurrenderMoves of your moves (that's a quit). */
export const endsChallenge = (end: ChallengeEnd, surrenderMoves: number = TOWN_CHAT.challengeSurrenderMoves): boolean =>
  end.outcome !== "surrendered" || (end.moves ?? 0) >= surrenderMoves;

export class TownChat {
  /** This room's id (a new one with every start). */
  readonly room = crypto.randomUUID().slice(0, 8);
  private held: TownLine[] = [];
  private n = 0;
  private gone: { n: number; at: number }[] = [];
  /** Each account's messages within TOWN_CHAT.repeatMs: when, and a hash of what (`sameKey`), for the wait and the repeat. */
  private sent = new Map<string, { at: number; key: number }[]>();
  /**
   * Each account's town challenge whose start line went out and whose battle hasn't finished yet (one at a time: no spam): its boss
   * (by name, as the lines say it) and the battle whose finish ends it (the newest one started since).
   */
  private open = new Map<string, { boss: string; battle: string | null; at: number }>();
  /**
   * When each account's last "challenged" line went out (a boss's from the town, or the Hidden Boss's four's: `fighting`), kept
   * TOWN_CHAT.challengeGapMs: the next waits that long (the town audit, M2).
   */
  private challenged = new Map<string, number>();
  /** Each account's last beat in this town (`arrive`), kept TOWN_CHAT.enterRejoinMs: back within it is the same visit. Ids and times only. */
  private seen = new Map<string, number>();
  /** When the last "entered" line went out, and the names that came since it (held for one line when TOWN_CHAT.enterBurstMs is up). */
  private lastEnter = -Infinity;
  private entering: string[] = [];
  /**
   * Each account's Battle Tower party line (Nov 20; the review of #835, finding 2): its number and when it went up. One an account at a
   * time (a newer replaces the older), a new one at most every TOWER_PARTY.openGapMs; kept for the longer of that and a line's life.
   */
  private parties = new Map<string, { n: number; at: number }>();

  constructor(private o: TownChatOptions = TOWN_CHAT) {}

  /** When this account may send again (now or later). */
  readyAt(accountId: string, now: number): number {
    const last = this.sent.get(accountId)?.at(-1)?.at ?? -Infinity;
    return Math.max(now, last + this.o.gapMs);
  }

  /**
   * Someone sends. The Worker has already checked they're signed in, old enough, not banned and that the chat isn't
   * paused; this tidies the message and checks its length, the filter, the wait and the repeat. A refused message
   * doesn't start the wait.
   */
  post(sender: TownSender, raw: unknown, now: number): TownPost {
    const text = tidyMessage(raw);
    if (!text) return { ok: false, reason: "text", message: TOWN_EMPTY };
    if (charCount(text) > this.o.maxChars || [...text].length > TOWN_MAX_PARTS) return { ok: false, reason: "text", message: TOWN_TOO_LONG };
    const refused = chatRefusal(text);
    if (refused) return { ok: false, reason: "text", message: refused };
    const ready = this.readyAt(sender.id, now);
    if (ready > now) return { ok: false, reason: "rate", message: townWait(this.o.gapMs), retryMs: ready - now };
    this.sweep(now);
    const key = sameKey(text);
    const mine = this.sent.get(sender.id) ?? [];
    const same = mine.find((s) => s.key === key);
    if (same) return { ok: false, reason: "repeat", message: TOWN_REPEAT, retryMs: same.at + this.o.repeatMs - now };
    mine.push({ at: now, key });
    this.sent.set(sender.id, mine);
    const color = tidyColor(sender.color);
    const line: TownLine = { n: ++this.n, at: now, from: sender.id, name: sender.name, text, ...(color !== undefined ? { color } : {}) };
    this.held.push(line);
    if (this.held.length > this.o.holdMax) this.held.splice(0, this.held.length - this.o.holdMax);
    return { ok: true, line };
  }

  /**
   * A boss challenged from the town (the Worker has checked the account may be in the town's chat). Its battle starting posts
   * "Ann challenged Alfil!", unless one of theirs is still unfinished, or their last such line went out less than
   * TOWN_CHAT.challengeGapMs ago: then nothing goes out, but this battle is now the one whose finish counts. A battle finishing (won,
   * lost, drawn, or surrendered after enough moves: `endsChallenge`) closes the challenge, only when it's that battle, and posts how
   * it went when the server counted it (`counted`: BOSS_TOKENS.minutes by its own clock, so a result line can't follow its start
   * sooner). One it didn't count closes the challenge with no line (the review of #1231, S-3: left open, it kept every later start
   * silent for TOWN_CHAT.challengeOpenMs). Anything else (a quit) posts nothing and leaves it open. Each line carries the account
   * (`from`). The line, or null.
   */
  challenge(sender: Pick<TownSender, "id" | "name">, bossName: string, note: ChallengeNote, now: number): TownLine | null {
    this.sweep(now);
    const open = this.open.get(sender.id);
    if (note.kind === "start") {
      this.open.set(sender.id, { boss: bossName, battle: note.battle, at: now });
      if (open || this.challenged.has(sender.id)) return null;
      this.challenged.set(sender.id, now);
      return this.notice(challengeText(sender.name, bossName), now, "challenge", undefined, sender.id);
    }
    if (!open || !open.battle || open.battle !== note.battle || !endsChallenge(note, this.o.challengeSurrenderMoves)) return null;
    this.open.delete(sender.id);
    return note.counted ? this.notice(challengeText(sender.name, open.boss, note), now, "challenge", undefined, sender.id) : null;
  }

  /** Whether this account has a challenge still unfinished (its next start posts no line). */
  challengeOpen(accountId: string): boolean {
    return this.open.has(accountId);
  }

  /**
   * A player's device beat in this town (live-hub.ts, every beat): `fresh` when their pawn wasn't there (town-here.ts `beat`). A fresh
   * pawn whose last beat was more than TOWN_CHAT.enterRejoinMs ago (or never) has entered the town: "Ann has entered the town." at once,
   * unless an "entered" line went out within TOWN_CHAT.enterBurstMs; then the name waits and goes out with the others that come in that
   * time, as one line, when it's up (`sweep`). The line posted now, or null.
   */
  arrive(sender: Pick<TownSender, "id" | "name">, now: number, fresh: boolean): TownLine | null {
    const last = this.seen.get(sender.id);
    this.seen.delete(sender.id); // (re-set last, so the map's order is the beats' and `sweep` can stop at the first recent one)
    this.seen.set(sender.id, now);
    this.flush(now);
    if (!fresh || (last !== undefined && now - last < this.o.enterRejoinMs)) return null;
    if (now - this.lastEnter < this.o.enterBurstMs) {
      this.entering.push(sender.name);
      return null;
    }
    this.lastEnter = now;
    return this.notice(enterText([sender.name]), now, "enter");
  }

  /** Whether names are held for a burst's line (the hub's alarm is set for when it goes). */
  get holdsEntering(): boolean {
    return this.entering.length > 0;
  }

  /** The names held for a burst go out as one line once TOWN_CHAT.enterBurstMs has passed since the last "entered" line. */
  private flush(now: number) {
    if (!this.entering.length || now - this.lastEnter < this.o.enterBurstMs) return;
    const names = this.entering;
    this.entering = [];
    this.lastEnter = now;
    this.notice(enterText(names), now, "enter");
  }

  /**
   * The Hidden Boss's room's four go into his fight (Nov 13): "Ann, Bo, Cy and Di are fighting the Hidden Boss." in the challenge
   * lines' blue (hidden-room.ts `fightingText`). It is a "challenged" line of each of its people (`ids`, their accounts), with the
   * same wait: none goes out while any of them had one within TOWN_CHAT.challengeGapMs (the review of #1231, S-4: the line had no
   * wait, so four accounts fighting over and over filled the chat). The line, or null.
   */
  fighting(ids: readonly string[], text: string, now: number): TownLine | null {
    this.sweep(now);
    if (ids.some((id) => this.challenged.has(id))) return null;
    for (const id of ids) this.challenged.set(id, now);
    return this.notice(text, now);
  }

  /**
   * A Battle Tower party open to the town (Nov 20), its leader's (`by`, their account; the party's Durable Object has run the town chat's
   * checks for them): its line, with its code for the app's Join. One an account: a newer takes the older one's place; a new one sooner
   * than `gapMs` after the last is refused (`retryMs`). It lapses sooner than the town's lines do when the party fills, starts or its
   * leader leaves (the party's Durable Object takes it out: `removeParty`).
   */
  partyOpen(by: string, text: string, code: string, now: number, gapMs: number = TOWER_PARTY.openGapMs): { ok: true; line: TownLine } | { ok: false; retryMs: number } {
    this.sweep(now);
    const was = this.parties.get(by);
    if (was && now - was.at < gapMs) return { ok: false, retryMs: was.at + gapMs - now };
    if (was) this.remove(was.n, now);
    // (Its leader's account behind it, `from` (the delta review of #835, finding 8): muting or blocking them hides it, as their own lines.)
    const line = this.notice(text, now, "party", code, by);
    this.parties.delete(by);
    this.parties.set(by, { n: line.n, at: now });
    return { ok: true, line };
  }

  /**
   * A party's own line taken out by its party (it lapsed): only while line `n` is that party's (`code`), never a line that took its number
   * since (the room's numbers start again after a restart, and every deploy restarts it: the review of #835, finding 4). Whether it was.
   */
  removeParty(n: number, code: string, now: number): boolean {
    const l = this.held.find((x) => x.n === n);
    return !!l && l.sys === "party" && l.party === code && this.remove(n, now);
  }

  /** A line the server says itself (`sys`), held as players' lines are, for TOWN_CHAT.lineMs. */
  private notice(text: string, now: number, sys: TownSys = "challenge", party?: string, from = ""): TownLine {
    const line: TownLine = { n: ++this.n, at: now, from, name: "", text, sys, ...(party ? { party } : {}) };
    this.held.push(line);
    if (this.held.length > this.o.holdMax) this.held.splice(0, this.held.length - this.o.holdMax);
    return line;
  }

  /** The room now: the lines held and the ones taken out, each within TOWN_CHAT.lineMs. */
  snapshot(now: number): TownSnapshot {
    this.sweep(now);
    return { room: this.room, n: this.n, lines: this.held.slice(), gone: this.gone.map((g) => g.n) };
  }

  /** One line still held, by its number (a report reads what was said from here, never from the reporter). */
  line(n: number, now: number): TownLine | null {
    this.sweep(now);
    return this.held.find((l) => l.n === n) ?? null;
  }

  /** A moderator takes one line out: it leaves the room, and every log drops it. Whether it was there. */
  remove(n: number, now: number): boolean {
    const i = this.held.findIndex((l) => l.n === n);
    if (i < 0) return false;
    this.held.splice(i, 1);
    this.gone.push({ n, at: now });
    return true;
  }

  /**
   * A player's lines leave (a deleted account, or a moderator reset their name). Whether any did. Their wait to send
   * again stays (a deleted account's goes: `forget`).
   */
  dropAccount(accountId: string, now: number, forget = false): boolean {
    if (forget) {
      this.sent.delete(accountId);
      this.open.delete(accountId);
      this.challenged.delete(accountId);
    }
    const mine = this.held.filter((l) => l.from === accountId);
    for (const l of mine) this.remove(l.n, now);
    // (Their Battle Tower party's line too: it carries their name.)
    const party = this.parties.get(accountId);
    const theirs = !!party && this.remove(party.n, now);
    if (forget) this.parties.delete(accountId);
    return mine.length > 0 || theirs;
  }

  /**
   * Lines past their minute go, and so do old removals, and sends past the wait and the repeat (TOWN_CHAT.repeatMs). The
   * live hub calls it on its alarm too, at `nextExpiry`.
   */
  sweep(now: number) {
    this.flush(now);
    for (const [id, at] of this.seen) {
      if (now - at < this.o.enterRejoinMs) break;
      this.seen.delete(id);
    }
    const old = (at: number) => now - at >= this.o.lineMs;
    if (this.held.length && old(this.held[0]!.at)) this.held = this.held.filter((l) => !old(l.at));
    if (this.gone.length && old(this.gone[0]!.at)) this.gone = this.gone.filter((g) => !old(g.at));
    for (const [id, c] of this.open) if (now - c.at >= this.o.challengeOpenMs) this.open.delete(id);
    // (In the order they went out, so it stops at the first one still waiting.)
    for (const [id, at] of this.challenged) {
      if (now - at < this.o.challengeGapMs) break;
      this.challenged.delete(id);
    }
    const keep = Math.max(this.o.repeatMs, this.o.gapMs);
    for (const [id, s] of this.sent) {
      const recent = s.filter((x) => now - x.at < keep);
      if (!recent.length) this.sent.delete(id);
      else if (recent.length !== s.length) this.sent.set(id, recent);
    }
    for (const [id, p] of this.parties) if (now - p.at >= this.partyKeep) this.parties.delete(id);
  }

  /** How long an account's party line is remembered: its life, or the wait for the next, the longer. */
  private get partyKeep(): number {
    return Math.max(this.o.lineMs, TOWER_PARTY.openGapMs);
  }

  /** When the next thing held goes (a line, a removal or a send), or null when the room holds nothing. */
  nextExpiry(): number | null {
    let at = Infinity;
    if (this.held.length) at = Math.min(at, this.held[0]!.at + this.o.lineMs);
    if (this.gone.length) at = Math.min(at, this.gone[0]!.at + this.o.lineMs);
    const keep = Math.max(this.o.repeatMs, this.o.gapMs);
    for (const s of this.sent.values()) if (s.length) at = Math.min(at, s[0]!.at + keep);
    for (const p of this.parties.values()) at = Math.min(at, p.at + this.partyKeep);
    if (this.entering.length) at = Math.min(at, this.lastEnter + this.o.enterBurstMs);
    return at === Infinity ? null : at;
  }

  /** Whether it holds anything at all (tests: nothing outlives its minute). */
  get empty(): boolean {
    return !this.held.length && !this.gone.length && !this.sent.size && !this.parties.size;
  }
}

/**
 * The lines after `since`, the newest TOWN_CHAT.keep at most. All of them again, marked `reset`, when the reader's room
 * isn't this one (a restart) or its count is ahead of it.
 */
export function townSince(snap: TownSnapshot, since: number, keep: number = TOWN_CHAT.keep, room?: string | null): TownSlice {
  const reset = !(since >= 0) || since > snap.n || (!!room && room !== snap.room);
  const lines = (reset ? snap.lines : snap.lines.filter((l) => l.n > since)).slice(-keep);
  return { room: snap.room, n: snap.n, lines, ...(snap.gone.length ? { gone: snap.gone } : {}), ...(reset ? { reset: true as const } : {}) };
}

/** A slice with the server's "entered the town" lines alone (a device the age gate marked too young: no one's typed words). */
export const enterOnly = (slice: TownSlice): TownSlice => ({ ...slice, lines: slice.lines.filter((l) => l.sys === "enter") });
