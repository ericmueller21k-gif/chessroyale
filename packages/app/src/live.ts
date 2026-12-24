import { num, t, type Key } from "./i18n/index.ts";
import { useLayoutEffect, useState } from "preact/hooks";
import { FRONT_DOOR, LIVE_LINE, type Activity } from "@chessroyale/core";
import { limitedGuest } from "./account.ts";

/**
 * The live line ("214 online · 1,234 games played today") and the playing-now list, from GET /api/live.
 * The same request tells the server you're here, so it runs on every screen: every few seconds while a front-door
 * screen shows the numbers (`useLive`), every 30 s otherwise (a match), and not while the tab is hidden.
 */

export interface PlayingNow {
  mode: "crowd" | "boss" | "classic";
  alive: number | null;
  total: number | null;
  bossElo: number | null;
  startedAt: number | null;
}

/** A running match's board (Crowd and raids): the position, the move just played, the crowd's top votes on it. */
export interface LiveMatchBoard {
  fen: string;
  lastMove: string | null;
  /** [SAN, count], most first (a final's one player: [SAN, 1]; none for a boss's move). */
  votes: [string, number][];
  ply: number;
}

export interface LiveCounts {
  online: number;
  matches: number;
  queue: number;
  playing: PlayingNow[];
  /** One running match for the home page's live window (with the most people in it), or null. */
  featured?: (PlayingNow & { board: LiveMatchBoard }) | null;
  waits: { crowd: number | null; boss: number | null };
  /** Home's line: matches recorded in the last GAMES_TODAY.windowHours (24), every kind; null (or missing) until the server has counted. */
  gamesToday?: number | null;
  /** Seconds a matchmade lobby waits before bots fill it. */
  fillSeconds?: number;
  /** Friends' news for you (when something last arrived): it grows, and friends.ts fetches the friends list. */
  inbox?: number;
}

let current: LiveCounts | null = null;
const listeners = new Set<() => void>();
let watchers = 0;
let timer: ReturnType<typeof setTimeout> | null = null;
let started = false;
let inFlight = false;

/**
 * Something that rides on the live line's request: the home page's global chat asks for its new lines this way, so it
 * adds no request of its own (global-chat.ts). `query` is added to the URL; `take` gets the whole answer, unless it got off meanwhile.
 */
export interface LiveRider {
  query(): string;
  take(body: unknown): void;
}
/** Every rider on now (the global chat and the town square's chat both ride on the town page): their queries go together. */
const riders = new Set<LiveRider>();
/** This app is in a match (App says): the request says so, and friends lists show "In a match". */
let busy = false;
/** The live line below LIVE_LINE.minGames games today (Dec 3): something true, in the count's place. */
export const LIVE_FEW_GAMES: Key = "home.anyTime";

/**
 * Home's live line in words: "34 online · 1,234 games played today" (just the online count until the server has counted). Below
 * LIVE_LINE.minGames games today the count gives way to LIVE_FEW_GAMES (Dec 3, the first-hour review: "0 games played today" says
 * nobody is here), so the line keeps its box.
 */
export function liveLineParts(live: LiveCounts): string[] {
  const n = live.gamesToday;
  // (The online count hidden while LIVE_LINE.showOnline is off: Eric, Nov 28. The server still sends it.)
  return [
    LIVE_LINE.showOnline ? t("home.online", { n: num(live.online) }) : null,
    typeof n !== "number" ? null : n < LIVE_LINE.minGames ? t(LIVE_FEW_GAMES) : t("home.gamesToday", { n: num(n) }),
  ].filter((x): x is string => x !== null);
}

export function setLiveBusy(on: boolean) {
  busy = on;
}
/**
 * What this app is doing (App says): the request says so, and friends' lists show it ("In Chess Town"; core's ACTIVITIES). A change
 * is told at once (one request), not at the next heartbeat, so a friend's list is right within seconds.
 */
let doing: Activity | null = null;
export function setLiveDoing(what: Activity) {
  if (doing === what) return;
  const told = doing !== null;
  doing = what;
  if (!told || !started) return;
  if (inFlight) again = true;
  else void poll();
}
/** Hears every answer (friends.ts reads `inbox`). */
export function onLive(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
/** A rider joined while a request was out: ask again as soon as it's back. */
let again = false;

/** Rides on the live line's request until the returned function is called (and asks now). */
export function rideLive(r: LiveRider): () => void {
  riders.add(r);
  if (inFlight) again = true;
  else if (started) void poll();
  return () => void riders.delete(r);
}

async function poll() {
  if (inFlight) return;
  inFlight = true;
  try {
    // (Not for a guest where sign-in is set up, Dec 14: nothing is asked of our server for them, account.ts limitedGuest. Signed in later,
    // the next beat asks as ever.)
    if ((typeof document === "undefined" || document.visibilityState !== "hidden") && !limitedGuest()) {
      const rs = [...riders];
      const q = new URLSearchParams(rs.map((r) => r.query()).filter(Boolean).join("&"));
      if (busy) q.set("busy", "1");
      if (doing) q.set("doing", doing);
      // (Given up after liveTimeoutMs: a request that never answered stopped every later one, and the chats riding on them.)
      const res = await fetch(`/api/live${q.size ? `?${q}` : ""}`, { credentials: "same-origin", signal: AbortSignal.timeout(FRONT_DOOR.liveTimeoutMs) });
      if (res.ok) {
        const body = (await res.json()) as LiveCounts;
        current = body;
        // (Only riders still on: one that got off while this was out may have been replaced by one that asks from its own start, and an
        // answer to the old question moved the new one's count past lines it never got. Dec 22.)
        for (const r of rs) if (riders.has(r)) r.take(body);
        listeners.forEach((l) => l());
      }
    }
  } catch {
    // Offline or no server (local dev): try again later.
  } finally {
    inFlight = false;
    if (again) {
      again = false;
      void poll();
    } else schedule();
  }
}

function schedule() {
  if (timer) clearTimeout(timer);
  timer = setTimeout(() => void poll(), watchers > 0 ? FRONT_DOOR.livePollMs : FRONT_DOOR.heartbeatMs);
}

/** Starts the heartbeat (once, when the app knows it has accounts). */
export function startLive() {
  if (started) return;
  started = true;
  void poll();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void poll();
  });
}

export const liveNow = () => current;

/**
 * Asks every few seconds (FRONT_DOOR.livePollMs), as a front-door screen does, until the returned function is called:
 * for a screen with a rider but no numbers (the town square's chat). Nothing is asked while the tab is hidden.
 */
export function watchLive(): () => void {
  watchers++;
  if (started) void poll();
  let done = false;
  return () => {
    if (done) return;
    done = true;
    watchers--;
  };
}

/** The live numbers, refreshed every few seconds while the calling screen is open (null until known). */
export function useLive(): LiveCounts | null {
  const [, set] = useState(0);
  useLayoutEffect(() => {
    const fn = () => set((n) => n + 1);
    listeners.add(fn);
    watchers++;
    // Opening a front-door screen: fresh numbers now, then every few seconds.
    if (started) void poll();
    return () => {
      listeners.delete(fn);
      watchers--;
    };
  }, []);
  return current;
}
