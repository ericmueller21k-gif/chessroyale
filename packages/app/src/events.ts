import { lang, locale, t, type Key } from "./i18n/index.ts";
import { fromServer } from "./i18n/server-line.ts";
import { deviceNow } from "./device-time.ts";
import { useLayoutEffect, useState } from "preact/hooks";
import {
  FRONT_DOOR,
  WEEKLY_CUP,
  WEEKLY_CUP_TEXT,
  checkInOpensAt,
  type CupFeatured,
  type CupList,
  type CupYourGame,
  type CupPage,
  type CupPast,
  type CupSummary,
  type CupYou,
} from "@chessroyale/core";
import { account, api, badAnswer, failureOf, having, type AccountFailure } from "./account.ts";

/**
 * The Weekly Cup in the app (docs/areas/events.md): one shared read of GET /api/events (the Events card, the pop-up, home's prize notice,
 * the pull into your game), asked every WEEKLY_CUP.pollIdleMs, and every pollLiveMs while you're in a running event or its start is under
 * an hour away; the event's page (its own poll); the actions; the chest; the live window's board. Nothing here decides anything: the
 * server does.
 */

type Listener = () => void;
let list: CupList | null = null;
/** The difference between the server's clock and this device's (ms), from the last answer: countdowns run on the server's time. */
let skew = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let asking = false;
/** Why there's no list yet, and how many asks in a row have failed. */
let trouble: AccountFailure | null = null;
let misses = 0;
const listeners = new Set<Listener>();

/** The server's time now (countdowns and windows read this, never the device's own clock alone). */
export const serverNow = () => deviceNow() + skew;

/** The event the card and the pop-up are about: the live one, else the next that isn't cancelled (a cancelled week's next). */
export function currentEvent(l: CupList | null = list): CupSummary | null {
  if (!l) return null;
  return (
    l.events.find((e) => e.status === "running") ??
    l.events.find((e) => e.status === "scheduled") ??
    l.events[0] ??
    null
  );
}

/** Your game being played in any event you're in (null: none): what pulls you into it, whichever event is listed first. */
export function yourLiveGame(l: CupList | null = list): CupYourGame | null {
  if (!l) return null;
  for (const e of l.events) {
    const g = l.you[e.id]?.game;
    if (g && !g.over) return g;
  }
  return null;
}

/**
 * Whether the app pulls you into your Cup game now (App.tsx): a game not over and not pulled before, unless you're in a crowd match or
 * Squads (`busy`), already in it, or in another 1 v 1 game still being played (a ranked game or a bot's: the Weekly Cup audit's issue 2,
 * a Cup game never ends another game). `onScreen`: the 1 v 1 game on screen now, if any.
 */
export function pullNow(g: CupYourGame | null, pulled: ReadonlySet<string>, busy: boolean, onScreen: { code: string | null; phase: string } | null): boolean {
  if (!g || g.over || pulled.has(g.code) || busy) return false;
  if (onScreen && (onScreen.code === g.code || onScreen.phase !== "over")) return false;
  return true;
}

/** You in the current event (null: not signed up). */
export function youNow(l: CupList | null = list): CupYou | null {
  const e = currentEvent(l);
  return e && l ? (l.you[e.id] ?? null) : null;
}

/** It starts within seconds, or its time has come and the answer here is from before: ask often, so 0:00 turns into Live (Dec 24). */
export const startsNow = (e: { status: string; startsAt: number }, now = serverNow()): boolean => e.status === "scheduled" && e.startsAt - now < WEEKLY_CUP.pollLiveMs * 4;

/**
 * How soon to ask again: often while you're in a running event or its start is near, else rarely. Round 1's games open at the start, and
 * White's first move is due 30 s after the versus screen (WEEKLY_CUP.firstMoveSeconds), so an entrant asks as often from 2 minutes before
 * the start as during the rounds: the pull into the game comes within seconds.
 */
export function nextAsk(l: CupList | null, now = serverNow()): number {
  if (!l) return WEEKLY_CUP.pollIdleMs;
  const mine = l.events.filter((x) => l.you[x.id]?.registered);
  if (mine.some((x) => x.status === "running" || (x.status === "scheduled" && x.startsAt - now < 120_000))) return WEEKLY_CUP.pollLiveMs;
  if (l.events.some((x) => startsNow(x, now))) return WEEKLY_CUP.pollLiveMs;
  if (l.events.some((x) => x.status === "scheduled" && x.startsAt - now < 3_600_000)) return WEEKLY_CUP.pollLiveMs * 4;
  return WEEKLY_CUP.pollIdleMs;
}

/** Asks for the list now (and sets the next ask). */
export async function refreshEvents(): Promise<void> {
  if (asking) return;
  asking = true;
  try {
    const before = deviceNow();
    const a = having(having(await api<CupList>("/api/events"), "events"), "you");
    skew = a.now - Math.round((before + deviceNow()) / 2);
    list = a;
    trouble = null;
    misses = 0;
    for (const f of listeners) f();
  } catch (e) {
    // (Offline, or no server: the card keeps what it had. With none yet, the Events page says why.)
    misses++;
    if (!list) {
      trouble = failureOf(e);
      for (const f of listeners) f();
    }
  } finally {
    asking = false;
    if (timer) clearTimeout(timer);
    if (listeners.size)
      timer = setTimeout(
        () => void refreshEvents(),
        document.hidden ? WEEKLY_CUP.pollIdleMs : list ? nextAsk(list) : Math.min(FRONT_DOOR.askAgain.maxMs, FRONT_DOOR.askAgain.firstMs * 2 ** (misses - 1)) * (0.75 + Math.random() / 2),
      );
  }
}

// (Back to the page after a while away: asked at once, so a round that paired meanwhile pulls you in now, not at a hidden tab's next ask.)
if (typeof document !== "undefined")
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && listeners.size) void refreshEvents();
  });

/** Why the list didn't load, while there is none (null: it has, or is on its way). It's asked for again by itself. */
export const eventsTrouble = () => trouble;

/** The shared list (null until the first answer). Any screen using it keeps the poll going. */
export function useEvents(): CupList | null {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const f = () => redraw((n) => n + 1);
    listeners.add(f);
    if (!list || listeners.size === 1) void refreshEvents();
    return () => {
      listeners.delete(f);
      if (!listeners.size && timer) {
        clearTimeout(timer);
        timer = null;
      }
    };
  }, []);
  return list;
}

/** The card's chip, from the list: the countdown, ✓ when you're in, Check in in its window, LIVE while it runs, or the medal alone. */
export type ChipState =
  | { kind: "soon" | "in"; left: number }
  | { kind: "checkin" }
  | { kind: "live" }
  | { kind: "none" };
export function chipState(l: CupList | null, now = serverNow()): ChipState {
  const e = currentEvent(l);
  if (!e || (e.status !== "scheduled" && e.status !== "running"))
    return { kind: "none" };
  if (e.status === "running") return { kind: "live" };
  const y = l?.you[e.id];
  if (
    y?.registered &&
    !y.checkedIn &&
    now >= checkInOpensAt(e.startsAt) &&
    now < e.startsAt
  )
    return { kind: "checkin" };
  return {
    kind: y?.registered ? "in" : "soon",
    left: Math.max(0, e.startsAt - now),
  };
}

// ---------------- The once-a-week pop-up ----------------

const SEEN_KEY = "hunchess.events.seen";
/**
 * Set by e2e/helpers.ts in every test's browser: the Weekly Cup keeps out of other tests' way. Its pop-up never opens by itself (it
 * would block a signed-in test's taps on home, as the quests overlay's QUESTS_SEEN_KEY guards), and a computer's live window never
 * switches to a Cup's board (another test's event, live on the same server). A test of either removes the key.
 */
export const EVENTS_QUIET_KEY = "hunchess.events.quiet";

export function eventsQuiet(): boolean {
  try {
    return !!localStorage.getItem(EVENTS_QUIET_KEY);
  } catch {
    return false;
  }
}

/**
 * The event whose pop-up this account has seen on this device, by itself or a tap, and when it last opened by itself (ms; 0: never).
 * Stored `{ [user id]: { id, at } }` (Dec 17; before it, the id alone, read as never opened by itself).
 */
type Seen = { id: string; at: number };
function seenAll(): Record<string, Seen | string> {
  try {
    const v = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, Seen | string>) : {};
  } catch {
    return {};
  }
}
function seenFor(uid: string): Seen | null {
  const v = seenAll()[uid];
  if (typeof v === "string") return { id: v, at: 0 };
  return v && typeof v.id === "string" ? { id: v.id, at: typeof v.at === "number" ? v.at : 0 } : null;
}

/**
 * Marks the event's pop-up seen for this account on this device (Eric, Dec 17: "that pop-up should never appear again unless you click
 * on it"): it never opens by itself for that event again. `byItself`: it opened by itself now, which starts the week before it may again.
 */
export function markPopSeen(eventId: string, byItself = true, now = serverNow()) {
  const uid = account().profile?.user.id;
  if (!uid) return;
  try {
    const all = seenAll();
    all[uid] = { id: eventId, at: byItself ? now : (seenFor(uid)?.at ?? 0) };
    localStorage.setItem(SEEN_KEY, JSON.stringify(all));
  } catch {
    // (Storage blocked: it may show again next visit.)
  }
}

/**
 * This week's event, open to you, that you haven't seen the pop-up for on this device (by itself or a tap): a signed-in account that can
 * enter (no refusal), an event this week (sign-up open, or running), not signed up already, Events not paused. The Events card's green
 * dot (Dec 17) until you open it. Null: none.
 */
export function unseenEvent(l: CupList | null = list, now = serverNow()): string | null {
  const p = account().profile;
  // (Only an account that can enter: the list's refusal is null. Dec 3, the first-hour review.)
  if (!l || l.paused || l.refusal !== null || !p?.user.signedIn) return null;
  const e = currentEvent(l);
  if (
    !e ||
    (e.status !== "scheduled" && e.status !== "running") ||
    (e.status === "scheduled" && now < e.signUpAt)
  )
    return null;
  if (l.you[e.id]?.registered) return null;
  if (seenFor(p.user.id)?.id === e.id) return null;
  return e.id;
}

/**
 * Whether the pop-up should open by itself now (Eric, Dec 3: "just once per week"; Dec 17: "the events thing can pop up once a week on
 * its own"): an unseen event (above), at least `WEEKLY_CUP.popGapDays` since it last opened by itself for this account on this device.
 * Home decides the moment (never over the walkthrough, a search or another notice).
 */
export function popDue(l: CupList | null, now = serverNow()): string | null {
  if (eventsQuiet()) return null;
  const id = unseenEvent(l, now);
  if (!id) return null;
  const last = seenFor(account().profile?.user.id ?? "")?.at ?? 0;
  const gone = now - last;
  // (A clock set back before the last opening doesn't hold it.)
  return gone >= 0 && gone < WEEKLY_CUP.popGapDays * 86_400_000 ? null : id;
}

// ---------------- The page and its actions ----------------

export async function fetchEventPage(id: string): Promise<CupPage> {
  const before = deviceNow();
  const p = await api<CupPage & { message?: string }>(`/api/events/${id}`);
  if (!p.event) throw p.message ? Object.assign(new Error(fromServer(p.message)), { status: 404 }) : badAnswer();
  skew = p.now - Math.round((before + deviceNow()) / 2);
  return p;
}

export type EventAction =
  | "register"
  | "unregister"
  | "checkin"
  | "back"
  | "withdraw";
/** An action on an event: { ok } or { ok: false, message }. The list is asked again after it. */
export async function eventAction(
  id: string,
  action: EventAction,
): Promise<{ ok: boolean; message?: string }> {
  try {
    const r = await api<{ ok: boolean; message?: string }>(
      `/api/events/${id}/${action}`,
      { method: "POST", body: "{}" },
    );
    return r;
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  } finally {
    void refreshEvents();
  }
}

export const fetchPast = async () => {
  const past = await api<CupPast[]>("/api/events/past");
  if (!Array.isArray(past)) throw badAnswer();
  return past;
};
export const fetchFeatured = () =>
  api<{ featured: CupFeatured | null }>("/api/events/featured").then(
    (r) => r.featured,
  );
export const seenPrizes = () =>
  api<{ ok: boolean }>("/api/events/prizes/seen", {
    method: "POST",
    body: "{}",
    keepalive: true,
  }).then(() => refreshEvents());

/**
 * The Weekly Cup's own lines (why you can't enter, a cancelled week's note) come from the server in English: one this app knows shows in
 * the language on screen, any other as it was sent.
 */
export function cupLine(sent: string): string {
  const { young, games, ...lines } = WEEKLY_CUP_TEXT;
  const known = Object.entries(lines).find(([, text]) => text === sent);
  if (known) return t(`events.why.${known[0]}` as Key);
  const [a, , , have] = (sent.match(/\d+/g) ?? []).map(Number);
  if (a !== undefined && sent === young(a)) return t("events.why.young", { n: a });
  if (a !== undefined && have !== undefined && sent === games(have, a)) return t("events.why.games", { need: a, have });
  return fromServer(sent);
}

/** "Sat, Dec 5 · 1:00 PM CST": a start in the device's own time zone. */
export function localStart(at: number): string {
  const day = new Intl.DateTimeFormat(locale(), {
    weekday: "short",
    month: "short",
    day: "numeric",
  }).format(at);
  const time = new Intl.DateTimeFormat(locale(), {
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(at);
  return `${day} · ${time}`;
}

/** A time of day in the player's own clock: "2:47 PM". */
export function clockTime(at: number): string {
  return new Intl.DateTimeFormat(locale(), { hour: "numeric", minute: "2-digit" }).format(at);
}

/**
 * The line that says when a round starts (the Weekly Cup audit's issue 4: its clocks start on a whole minute shown in advance), while it's
 * still to come; null once it has started.
 */
export function roundStartLine(ev: Pick<CupSummary, "round" | "roundStartsAt">, now = serverNow()): string | null {
  return ev.roundStartsAt !== null && now < ev.roundStartsAt ? t("events.roundStarts", { n: ev.round, time: clockTime(ev.roundStartsAt) }) : null;
}

/** About how long from the last game of a round to the next round's start (minutes): the break, then the wait to a whole minute. */
export const minutesToNextRound = () => Math.max(1, Math.round((WEEKLY_CUP.breakMs + WEEKLY_CUP.roundStartSeconds * 1000 + 30_000) / 60_000));

const pad = (n: number) => String(n).padStart(2, "0");
/** The card's short countdown: "2d 14h", "14h 05m", "42:15". */
export function shortLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (d) return `${t("common.daysShort", { n: d })} ${t("common.hoursShort", { n: h })}`;
  if (h) return `${t("common.hoursShort", { n: h })} ${t("common.minutesShort", { n: pad(m) })}`;
  return `${m}:${pad(s % 60)}`;
}
/** The page's countdown: "2d 14:05:33", "42:15". */
export function longLeft(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const hms =
    h || d ? `${pad(h)}:${pad(m)}:${pad(s % 60)}` : `${m}:${pad(s % 60)}`;
  return d ? `${t("common.daysShort", { n: d })} ${hms}` : hms;
}
/** Days, hours, minutes and seconds, each a tile's digits. */
export function countParts(ms: number): string[] {
  const t = Math.max(0, Math.floor(ms));
  const d = Math.floor(t / 86_400_000);
  const h = Math.floor((t % 86_400_000) / 3_600_000);
  const m = Math.floor((t % 3_600_000) / 60_000);
  const s = Math.floor((t % 60_000) / 1000);
  return [pad(d), pad(h), pad(m), pad(s)];
}

/** A place: "2nd" in English, "#2" in the other languages. */
export const ordinal = (n: number) =>
  lang() !== "en" ? (n === 1 ? t("common.first") : t("common.nth", { n })) : `${n}${n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"}`;
/** Points as chess writes them: 4.5 → "4½". */
export const scoreText = (x: number) =>
  `${Math.floor(x) || (x % 1 ? "" : "0")}${x % 1 ? "½" : ""}`;
