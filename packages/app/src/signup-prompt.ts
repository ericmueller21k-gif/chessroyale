import { useEffect, useState } from "preact/hooks";
import { limitedGuest, youngGuest } from "./account.ts";

/**
 * The sign-up prompt (Eric, Dec 2; docs/decisions/2026-12-02-guest-limits.md): a guest where sign-in is set up sees it on tapping
 * anything locked (greyed: a boss beyond a guest's, ranked, Squads, the shop, Chess Town, a second 50 v 50 today), and once after their
 * first finished game; never more than that. Never on a device the age gate marked too young: it can't sign up (its things stay greyed).
 * The card is components/SignUpPrompt.tsx; its Sign up opens the sign-in box at Sign up (App.tsx).
 */

let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** A locked thing was tapped: the prompt, for a guest who can sign up. True if it opened (or was open). */
export function openSignUp(): boolean {
  if (!limitedGuest() || youngGuest()) return false;
  if (!open) {
    open = true;
    emit();
  }
  return true;
}

/** Where the prompt's Sign up (`up`) and its "Have an account? Sign in" go (App.tsx sets it: the sign-in box, at that view). */
let signUpRoute: (up: boolean) => void = () => undefined;
export const setSignUpRoute = (f: (up: boolean) => void): void => void (signUpRoute = f);
export const goSignUp = (up = true): void => signUpRoute(up);

export function closeSignUp(): void {
  if (!open) return;
  open = false;
  emit();
}

/** Whether the prompt is open, redrawn as it opens and closes. */
export function useSignUpPrompt(): boolean {
  const [, redraw] = useState(0);
  useEffect(() => {
    const f = () => redraw((n) => n + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return open;
}

/** This device has had the prompt after a guest's first finished game (once ever, on this device). */
const AFTER_GAME_KEY = "hunchess.signUpAfterGame";

/** A guest's game just finished: the prompt once, the first time on this device. */
export function signUpAfterGame(): void {
  if (!limitedGuest() || youngGuest()) return;
  try {
    if (localStorage.getItem(AFTER_GAME_KEY)) return;
    localStorage.setItem(AFTER_GAME_KEY, "1");
  } catch {
    // (No storage: once per page load at most.)
    if (afterGameShown) return;
  }
  afterGameShown = true;
  openSignUp();
}
let afterGameShown = false;

/**
 * A locked thing's tap for a guest: the prompt (true: the tap is taken). Anyone else, or a device too young to sign up: false, and the
 * thing does what it does (or nothing, if the server refuses it).
 */
export const guestTap = (): boolean => limitedGuest() && (openSignUp() || youngGuest());
