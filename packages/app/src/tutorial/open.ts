import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useState } from "preact/hooks";
import { account } from "../account.ts";
import { testParams, testSwitchesAllowed } from "../test-switches.ts";

/** A part, the walk through the locker (chest/: after the first free crate, and on the checklist; not one of the five), the kit's own sample (sample/index.tsx), or the 1 v 1's climb until it's wired in (climb/climb.ts): the admins' switch alone opens those two. */
export type TutorialId = TutorialPartId | "chest" | "sample" | "climb";

/** Which tutorial is open, if any (light: home, Settings and the tower open one from here; the kit itself loads with the first). */
export interface Opened {
  part: TutorialId;
  /** The step it starts at (`&at=`, a test switch). */
  at: string | null;
  /** The locker's walk after a part's free crate: that part, whose end card comes as the walk ends. */
  after?: TutorialPartId;
}
let opened: Opened | null = null;
const subs = new Set<() => void>();
export function watchTutorials(f: () => void): () => void {
  subs.add(f);
  return () => void subs.delete(f);
}

const isPart = (p: string | null): p is TutorialId => p === "sample" || p === "climb" || p === "chest" || (TUTORIAL.parts as readonly (string | null)[]).includes(p);

/** Whether this account has tutorials: everyone signed in once they're live, only admins (and test servers) until then. Guests never. */
export const hasTutorials = (): boolean => testSwitchesAllowed() || (TUTORIAL.live && !!account().profile?.user.signedIn);

export const tutorialOpen = (): Opened | null => opened;
/** The matches with a socket of their own (link.ts). A tutorial never opens over one: the match goes on, and a tutorial stops the clock on the screen. */
export const realMatches = new Set<{ closed: boolean }>();
export function matchOn(): boolean {
  for (const m of realMatches) if (m.closed) realMatches.delete(m);
  return realMatches.size > 0;
}
const onMatch = new Set<() => void>();
/** Told as a real match starts: what's open over the app by itself closes, so the match is what you see (welcome-chest/Layer.tsx). */
export function onMatchStart(f: () => void): () => void {
  onMatch.add(f);
  return () => void onMatch.delete(f);
}
/** A real match's socket is made (link.ts), the first time or again: as it starts, a tutorial and the tutorials' list close, and with them a free crate opening over either (it waits on the list). */
export function matchStarts(m: { closed: boolean }): void {
  if (realMatches.has(m)) return;
  realMatches.add(m);
  if (opened) closeTutorial();
  if (listed) showTutorials(false);
  for (const f of [...onMatch]) f();
}
/** False: it didn't open, for a match is on. */
export function openTutorial(part: TutorialId, at: string | null = null, after?: TutorialPartId): boolean {
  if (matchOn()) return false;
  set({ part, at, ...(after ? { after } : {}) });
  return true;
}
export function closeTutorial(): void {
  set(null);
}

/**
 * Whether you're in the middle of something a tutorial must not open over by itself: a match, a search or lobby (stepped out of too), a party or
 * its sheet, an invite. The app says (App.tsx, `setBusy` as it draws); `busyChanged` tells those waiting for it to end. (One you ask for from
 * the list is stopped by a match alone.)
 */
let busyNow = () => false;
let wasBusy = false;
export const setBusy = (f: () => boolean): void => void (busyNow = f);
/** The app's own word alone: a match, a search, a lobby, a party or an invite, whatever is open on the screen. */
export const appBusy = (): boolean => matchOn() || busyNow();
let holds = 0;
export const tutorialsHeld = (): boolean => holds > 0 || appBusy();
/** Holds them until the answer is called: a join under way, a card or pop-up open (`useHoldTutorials`, take-in.ts). */
export function holdTutorials(): () => void {
  let on = true;
  holds++;
  busyChanged();
  return () => {
    if (!on) return;
    on = false;
    holds--;
    busyChanged();
  };
}
export function busyChanged(): void {
  if (wasBusy === (wasBusy = tutorialsHeld())) return;
  for (const f of [...subs]) f();
}
/** `tutorialsHeld`, redrawn as it changes: for home's walkthrough and pop-ups, which don't open over any of it either (Dec 26). */
export function useTutorialsHeld(): boolean {
  const held = useStore(tutorialsHeld);
  // (What it read as it drew is what the next change is told from.)
  useEffect(busyChanged);
  return held;
}

/** What's still to come has changed by itself (the tower's door has its answer): those waiting look again. */
export const tutorialsChanged = (): void => [...subs].forEach((f) => f());

function set(o: Opened | null): void {
  opened = o;
  for (const f of [...subs]) f();
}

/** The tutorials' list (Checklist.tsx), over whatever you're on. */
let listed = false;
export function showTutorials(on: boolean): void {
  listed = on;
  for (const f of [...subs]) f();
}
export const tutorialsListed = (): boolean => listed;
export const useTutorialsListed = (): boolean => useStore(tutorialsListed);

/** "Don't show this on my home page" (Eric, Dec 24), ticked on the list: home's button goes, and Settings keeps the list. Kept on the device. */
const HIDDEN_KEY = "hunchess.tutorials.hidden";
let hidden: boolean | null = null;
function homeLinkHidden(): boolean {
  if (hidden === null)
    try {
      hidden = localStorage.getItem(HIDDEN_KEY) === "1";
    } catch {
      hidden = false;
    }
  return hidden;
}
export function hideHomeLink(on: boolean): void {
  hidden = on;
  try {
    if (on) localStorage.setItem(HIDDEN_KEY, "1");
    else localStorage.removeItem(HIDDEN_KEY);
  } catch {
    // (It lasts until a reload.)
  }
  for (const f of [...subs]) f();
}
export const useHomeLinkHidden = (): boolean => useStore(homeLinkHidden);

/** The address's `?tutorial=<part>&at=<step>`, once the account says it may. */
export function tutorialAsked(): Opened | null {
  const q = testParams();
  const part = q.get("tutorial");
  return isPart(part) ? { part, at: q.get("at") } : null;
}

export const useTutorialOpen = (): Opened | null => useStore(() => opened);

function useStore<T>(read: () => T): T {
  const [seen, draw] = useState(read);
  useEffect(() => {
    const f = () => draw(read);
    subs.add(f);
    // (Changed between this drawing and its effect.)
    f();
    return () => void subs.delete(f);
  }, []);
  return seen;
}
