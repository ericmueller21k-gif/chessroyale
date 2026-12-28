import { timeLeft } from "./quest-words.ts";
import { deviceNow } from "./device-time.ts";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { QUESTS, type QuestsAnswer } from "@chessroyale/core";
import { account, fetchQuests, mustSignInToPlayOnline, rerollQuestNow, setTestQuests } from "./account.ts";
import { sayWhy } from "./said.ts";
import { testParams } from "./test-switches.ts";
import { popupFree, takePopup } from "./first-games.ts";
import { tutorialsHeld } from "./tutorial/open.ts";

/**
 * Quests on home (Nov 9, phase 3; the server deals and pays them: server/quests.ts): the overlay's data, its once-a-day showing, the
 * reroll, and the test switch. The overlay itself draws what it's given (components/QuestsOverlay.tsx).
 */

/** This device's last XP day the overlay showed itself (a number: the day's start). e2e/helpers.ts starts every test with it set. */
export const QUESTS_SEEN_KEY = "hunchess.quests.seenDay";

/** Quests are yours: signed in, or anyone where sign-in isn't set up (as XP is). Null: not known yet (no account or config loaded). */
export function questsForYou(): boolean | null {
  const a = account();
  if (!a.profile || !a.config) return null;
  return !mustSignInToPlayOnline();
}

/**
 * The overlay shows itself on the XP day's first home visit (the design: "the first time you open the app each day"): signed in
 * (an account, not a guest), on this device, once a day. Everyone opens it from the Quests button any time.
 */
export function questsDueToday(a: QuestsAnswer): boolean {
  if (!account().profile?.user.signedIn) return false;
  try {
    // (Never over the first-time walkthrough: useQuests's `wait` holds it until the walkthrough closes, Dec 9.)
    const seen = Number(localStorage.getItem(QUESTS_SEEN_KEY));
    return !(Number.isFinite(seen) && seen >= a.day);
  } catch {
    return false;
  }
}
export function markQuestsSeen(a: QuestsAnswer): void {
  try {
    localStorage.setItem(QUESTS_SEEN_KEY, String(a.day));
  } catch {
    // (No storage: it may show again on the next visit today.)
  }
}

/**
 * Each quest's count as this device last saw it, for your account (Nov 10, quest progress shown): back on home, a quest whose count
 * went up since was moved by a game: the Quests button gets its green dot, and the overlay's next opening slides it (Dec 17: a move no
 * longer opens it by itself). Stored per account, so another account's never counts.
 */
export const QUESTS_SHOWN_KEY = "hunchess.quests.shown";

/**
 * The green dot on the Quests button (Eric, Dec 17: "a little green indicator light ... you made progress on the quest", phone and
 * computer): a quest moved since you last opened the overlay. Set as quests are read (home, an end screen), cleared as it opens.
 */
let dot: { user: string; on: boolean } = { user: "", on: false };
const dotWatchers = new Set<() => void>();
function setQuestsDot(user: string, on: boolean): void {
  if (dot.user === user && dot.on === on) return;
  dot = { user, on };
  for (const f of dotWatchers) f();
}
/** Whether the Quests button shows its green dot now (your account's), redrawn as it changes. */
export function useQuestsDot(): boolean {
  const [, redraw] = useState(0);
  useLayoutEffect(() => {
    const f = () => redraw((n) => n + 1);
    dotWatchers.add(f);
    return () => void dotWatchers.delete(f);
  }, []);
  const p = account().profile;
  return dot.on && !!p && dot.user === p.user.id;
}

type Shown = { user: string; at: Record<string, number> };
function lastShown(user: string): Record<string, number> | null {
  try {
    const v = JSON.parse(localStorage.getItem(QUESTS_SHOWN_KEY) ?? "null") as Shown | null;
    return v && v.user === user && v.at && typeof v.at === "object" ? v.at : null;
  } catch {
    return null;
  }
}
function rememberShown(user: string, a: QuestsAnswer): void {
  setQuestsDot(user, false);
  try {
    localStorage.setItem(QUESTS_SHOWN_KEY, JSON.stringify({ user, at: Object.fromEntries(a.quests.map((q) => [q.id, q.progress])) } satisfies Shown));
  } catch {
    // (No storage: nothing slides, the overlay still shows the counts.)
  }
}
/** The quests a game moved since this device last saw them (the same quest, its count up): its id and the count it had. */
export function questsMoved(before: Readonly<Record<string, number>> | null, a: QuestsAnswer): Record<string, number> {
  const moved: Record<string, number> = {};
  for (const q of a.quests) {
    const was = before?.[q.id];
    if (typeof was === "number" && was < q.progress && was < q.target) moved[q.id] = was;
  }
  return moved;
}
/**
 * When each account last closed the overlay on this device, or it last opened by itself (Nov 24, docs/decisions/2026-11-24-quests-gap.md;
 * Dec 17, -quests-pop-less.md): `{ [user id]: ms }`. For `QUESTS.autoOpenGapHours` (48) after it, the overlay doesn't open by itself;
 * the Quests button always opens it.
 */
export const QUESTS_CLOSED_KEY = "hunchess.quests.closedAt";
/** The overlay waits (doesn't open by itself): closed at `closedAt`, `now` is under the gap after it. A clock set back doesn't hold it. */
export function autoOpenWaits(closedAt: number | null, now: number, gapHours: number = QUESTS.autoOpenGapHours): boolean {
  if (closedAt === null || !Number.isFinite(closedAt)) return false;
  const gone = now - closedAt;
  return gone >= 0 && gone < gapHours * 3_600_000;
}
function closedTimes(): Record<string, number> {
  try {
    const v = JSON.parse(localStorage.getItem(QUESTS_CLOSED_KEY) ?? "null") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, number>) : {};
  } catch {
    return {};
  }
}
/** When `user` last closed the overlay on this device (null: never). */
export function questsClosedAt(user: string): number | null {
  const at = closedTimes()[user];
  return typeof at === "number" ? at : null;
}
/** The overlay closed (any way), or opened by itself: it waits the gap before opening by itself again for this account. */
export function noteQuestsClosed(user: string, now = Date.now()): void {
  try {
    localStorage.setItem(QUESTS_CLOSED_KEY, JSON.stringify({ ...closedTimes(), [user]: now }));
  } catch {
    // (No storage: it may open by itself again as before.)
  }
}

/**
 * The test switch `?quests=<kind>[:<progress>[:<drop>]],…` (test servers only, e.g. `?quests=warm-up:2:boost,squad-up,regular:9`):
 * your quests set to these as home loads, once a page. The drop (none | boost | bonus; none unless asked, Nov 26): what finishing
 * that quest rolls, so a test's drop is never chance. Null: not asked.
 */
let testAsked = false;
function testQuests(): { kind: string; progress: number; drop?: string }[] | null {
  const v = testParams().get("quests");
  if (!v || testAsked) return null;
  testAsked = true;
  return v.split(",").map((part) => {
    const [kind, n, drop] = part.split(":");
    return { kind: kind ?? "", progress: Math.max(0, Math.floor(Number(n) || 0)), ...(drop ? { drop } : {}) };
  });
}

/** The countdowns as the overlay says them ("12h", "4d"), against the server's clock as it answered. */
export function questCountdowns(a: QuestsAnswer, receivedAt: number, now = Date.now()): { daily: string; weekly: string } {
  const gone = Math.max(0, now - receivedAt);
  return { daily: timeLeft(a.dailyResetAt - a.now - gone), weekly: timeLeft(a.weeklyResetAt - a.now - gone) };
}

/** How long until the day of this answer is over (ms; 0: it is), by the time gone since it came, never by the device's date. */
export const nextDayIn = (a: QuestsAnswer, receivedAt: number, now = deviceNow()): number => Math.max(0, a.dailyResetAt - a.now - Math.max(0, now - receivedAt));

/** Another of home's notices is up (the chat notice, the Welcome Crate's): the overlay doesn't open by itself over it. */
export function otherNoticeUp(): boolean {
  const p = account().profile;
  const welcome = p?.locker?.welcome;
  return !!p?.chatMod?.notice || (welcome?.notice === true && welcome.status !== "locked");
}

/**
 * Home's quests: fetched as home shows (whenever quests are yours), opened by itself on the day's first visit, at most once per
 * `QUESTS.autoOpenGapHours` (48: Eric, Dec 17), and from the Quests button any time. A game that moved a quest doesn't open it (Dec 17):
 * the button's green dot shows, and the next opening slides each moved quest from its old count to its new one (`from`; Nov 10).
 * `reroll`: today's free reroll (the answer replaces the list). `busy` (queueing), another notice up (review of #575,
 * m3), or a window you opened or an invite (`tutorialsHeld`, Dec 26): as the answer comes in, the overlay doesn't open by itself and the day isn't marked seen, so it stays due until the next
 * home visit; inside the gap the same. `manual`: the card is already showing (Chess Town's layer).
 * `wait` (the first-time walkthrough is up; Eric, Dec 8: "it just should take priority"): nothing is decided until it closes, then the
 * overlay opens if it's still due, in the same visit.
 */
export function useQuests(on: boolean, busy = false, manual = false, wait = false) {
  const [answer, setAnswer] = useState<{ a: QuestsAnswer; at: number } | null>(null);
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState<Record<string, number> | null>(null);
  // (Moved quests held back by the gap: the button's opening slides them.)
  const waiting = useRef<Record<string, number> | null>(null);
  const live = useRef(true);
  // (Whether this fetch's answer has had its one chance to open the overlay by itself; `settled`, the same as state, for home's pop-ups
  // that wait for it: the Item Forger's, Dec 17.)
  const decided = useRef(false);
  // (The Quests button tapped before the answer came in: it opens showing it, as Chess Town's card.)
  const tapped = useRef(false);
  const [settled, setSettled] = useState(false);
  useEffect(() => {
    live.current = true;
    decided.current = false;
    if (!on) return;
    const asked = testQuests();
    void (asked ? setTestQuests(asked) : fetchQuests())
      .then((a) => {
        if (!live.current) return;
        setAnswer({ a, at: deviceNow() });
        noteQuestCounts(account().profile?.user.id ?? "", a);
      })
      .catch(() => undefined);
    return () => {
      live.current = false;
    };
  }, [on]);
  // The day turns with home still open: the new day's quests are asked for then (a few seconds after, so not every open home at once; again
  // a minute later if that fails). A phone asleep runs no timer: back in view past the turn, they're asked for at once. Until Dec 24 the
  // old list stayed, its countdown on 1m, until home was opened again.
  useEffect(() => {
    if (!on || !answer) return;
    let over = false;
    let asking = false;
    const ask = () => {
      if (asking) return;
      asking = true;
      clearTimeout(timer);
      void fetchQuests()
        .then((a) => {
          if (over || !live.current) return;
          setAnswer({ a, at: deviceNow() });
          noteQuestCounts(account().profile?.user.id ?? "", a);
        })
        .catch(() => {
          asking = false;
          if (!over) timer = setTimeout(ask, 60_000);
        });
    };
    const back = () => document.visibilityState === "visible" && nextDayIn(answer.a, answer.at) === 0 && ask();
    let timer = setTimeout(ask, Math.max(60_000, nextDayIn(answer.a, answer.at)) + 1000 + Math.random() * 9000);
    document.addEventListener("visibilitychange", back);
    return () => {
      over = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", back);
    };
  }, [on, answer]);
  // Opens it by itself, once an answer is in and the walkthrough isn't up: at most once per answer fetched.
  useEffect(() => {
    if (!answer || wait || decided.current) return;
    decided.current = true;
    const a = answer.a;
    const user = account().profile?.user.id ?? "";
    const moved = questsMoved(lastShown(user), a);
    const any = Object.keys(moved).length > 0;
    const due = questsDueToday(a);
    if (manual || tapped.current) {
      // (Chess Town's card, or the button tapped before the answer came: already showing, it slides what moved.)
      if (due) markQuestsSeen(a);
      setFrom(any ? moved : null);
      rememberShown(user, a);
    } else if (due && !busy && !tutorialsHeld() && !otherNoticeUp() && popupFree("quests") && !autoOpenWaits(questsClosedAt(user), Date.now())) {
      // (Home's one pop-up a visit, after a first finished game: first-games.ts. Its 48 hours start now too, so it can't open by itself
      // again before then even if it's never closed: left open as you leave home.)
      markQuestsSeen(a);
      noteQuestsClosed(user);
      takePopup("quests");
      setFrom(any ? moved : null);
      setOpen(true);
      rememberShown(user, a);
    } else if (any) {
      // (Not opened: the old counts stay, the dot shows, and the button's opening slides them.)
      waiting.current = moved;
      setQuestsDot(user, true);
    } else rememberShown(user, a);
    setSettled(true);
  }, [answer, wait]);
  const reroll = useCallback((id: string) => {
    const got = (a: QuestsAnswer) => {
      if (!live.current) return;
      setAnswer({ a, at: deviceNow() });
      rememberShown(account().profile?.user.id ?? "", a);
      noteQuestCounts(account().profile?.user.id ?? "", a);
    };
    void rerollQuestNow(id)
      .then(got)
      .catch((e: unknown) => {
        sayWhy(e);
        return fetchQuests().then(got);
      })
      .catch(() => undefined);
  }, []);
  const close = useCallback(() => {
    tapped.current = false;
    setOpen(false);
    setFrom(null);
    noteQuestsClosed(account().profile?.user.id ?? "");
  }, []);
  const show = useCallback(() => {
    const moved = waiting.current;
    if (answer) {
      waiting.current = null;
      if (moved) setFrom(moved);
      rememberShown(account().profile?.user.id ?? "", answer.a);
    } else tapped.current = true;
    setOpen(true);
  }, [answer]);
  return { answer: answer?.a ?? null, receivedAt: answer?.at ?? 0, open: open && !!answer, from, show, close, reroll, settled };
}

/**
 * The end screen's quests (Nov 20, docs/decisions/2026-11-20-end-screen.md): the quests a match moved, each with the count it had.
 * Each quest's count as this page last read it (home's, the last end screen's), per account: the next end screen compares against it,
 * so each match shows its own moves, not every move since home. (Not home's QUESTS_SHOWN_KEY: home still slides what it hasn't shown.)
 */
let counts: { user: string; at: Record<string, number> } | null = null;
function noteQuestCounts(user: string, a: QuestsAnswer): void {
  counts = { user, at: Object.fromEntries(a.quests.map((q) => [q.id, q.progress])) };
}
/** One quest a match moved: the quest after it, and the count it had. */
export interface QuestMoved {
  quest: QuestsAnswer["quests"][number];
  from: number;
}
/** One of your quests on an end screen that shows them all (ranked 1 v 1's, Nov 25): its count before this game, and whether it moved. */
export interface QuestRow extends QuestMoved {
  moved: boolean;
}
/** The answer for each grant, asked once: a second end screen for the same game (Squads' card, then its results) shows the same. */
const rowsBy = new WeakMap<object, Promise<QuestRow[]>>();
/**
 * Every quest you have (the dailies, then the weekly), each with its count before this game (its XP `grant` has come: the server counted
 * them in the same batch) and whether this game moved it. Against this page's last read, or (none this page) home's last shown; a quest
 * neither knows didn't move. `grant` null (no XP came): the quests as they stand, none moved.
 */
export function questRowsBy(grant: object | null): Promise<QuestRow[]> {
  let p = grant ? rowsBy.get(grant) : undefined;
  if (p) return p;
  const user = account().profile?.user.id ?? "";
  const before = counts?.user === user ? counts.at : lastShown(user);
  p = fetchQuests()
    .then((a) => {
      noteQuestCounts(user, a);
      // (The Quests button's dot, against what home last showed: a game screen's side menu shows it too.)
      if (Object.keys(questsMoved(lastShown(user), a)).length > 0) setQuestsDot(user, true);
      const was = grant ? questsMoved(before, a) : {};
      return a.quests.map((q) => ({ quest: q, from: q.id in was ? was[q.id]! : q.progress, moved: q.id in was }));
    })
    .catch(() => []);
  if (grant) rowsBy.set(grant, p);
  return p;
}
/** The quests this game moved (questRowsBy's moved rows). */
export function questsMovedBy(grant: object): Promise<QuestMoved[]> {
  return questRowsBy(grant).then((rows) => rows.filter((r) => r.moved).map(({ quest, from }) => ({ quest, from })));
}
