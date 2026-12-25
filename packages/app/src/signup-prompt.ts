import { useEffect, useState } from "preact/hooks";
import { limitedGuest } from "./account.ts";

/**
 * The sign-up prompt (Eric, Dec 2; docs/decisions/2026-12-14-guests-bosses-only.md): a guest where sign-in is set up sees it on tapping
 * anything locked (greyed: a boss beyond a guest's, every other mode, the shop, Chess Town, chat and the rest). Since Dec 14 a guest's end
 * screen has the ways in itself (screens/Results.tsx), so the prompt no longer opens after a first finished game.
 * The card is components/SignUpPrompt.tsx; its Sign up opens the sign-in box at Sign up (App.tsx).
 */

let open = false;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());

/** A locked thing was tapped: the prompt, for a guest. True if it opened (or was open). */
export function openSignUp(): boolean {
  if (!limitedGuest()) return false;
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

/**
 * A locked thing's tap for a guest: the prompt (true: the tap is taken). Anyone else: false, and the
 * thing does what it does (or nothing, if the server refuses it).
 */
export const guestTap = (): boolean => openSignUp();
