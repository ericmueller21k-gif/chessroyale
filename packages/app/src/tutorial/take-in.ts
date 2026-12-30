import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { account, onAccountChange } from "../account.ts";
import { friendsLoad, onFriendsChange } from "../friends.ts";
import { fetchTutorial } from "./Layer.tsx";
import { appBusy, holdTutorials, tutorialOpen, useTutorialOpen, watchTutorials } from "./open.ts";
import { takeIn, tutorialDue, tutorialWaits } from "./progress.ts";

/**
 * Takes a new account into `part` from the screen that calls it, once `here` is true and nothing holds it (open.ts `tutorialsHeld`). It first
 * hears whether a friend's invite is waiting, for `inviteWaitMs` at most. Answers whether the part is still to come, for what waits for it.
 */
export function useTakeIn(part: TutorialPartId, here: boolean): boolean {
  // (Not while another tutorial is open: it starts as that one ends.)
  const free = () => tutorialWaits(part) && !tutorialOpen();
  const [, draw] = useState("");
  const [heard, setHeard] = useState(() => friendsLoad() !== "waiting");
  useEffect(() => {
    const look = () => draw(`${tutorialWaits(part)} ${free()}`);
    const listen = () => friendsLoad() !== "waiting" && setHeard(true);
    const off = [watchTutorials(look), onAccountChange(look), onFriendsChange(listen)];
    look();
    listen();
    return () => off.forEach((f) => f());
  }, [part]);
  const waits = tutorialWaits(part);
  const go = free() && here;
  useEffect(() => {
    if (!go) return;
    if (heard) return takeIn(part);
    const t = setTimeout(() => setHeard(true), TUTORIAL.inviteWaitMs);
    return () => clearTimeout(t);
  }, [go, heard]);
  return waits;
}

/**
 * Once `part`, about to open by itself, has been played or left, or isn't to open now after all (an invite came: it waits its turn). The screen
 * it opens over stays dark until then, so it never shows for a moment first.
 */
export function tookIn(part: TutorialPartId): Promise<void> {
  return new Promise((ok) => {
    const over = () => {
      clearTimeout(t);
      off.forEach((f) => f());
      ok();
    };
    const look = () => !tutorialOpen() && !tutorialWaits(part) && over();
    // (Never dark for longer than it may wait for an invite, should nothing open.)
    const t = setTimeout(() => !tutorialOpen() && over(), TUTORIAL.inviteWaitMs + 1000);
    const off = [watchTutorials(look), onAccountChange(look)];
    look();
  });
}

/** Holds the tutorials' automatic start while `on`: something the player has open that one mustn't cover. */
export function useHoldTutorials(on = true): void {
  useLayoutEffect(() => (on ? holdTutorials() : undefined), [on]);
}

/**
 * A new account goes straight into its first tutorial (Eric, Dec 30): home stays dark from its first drawing until the part's own dark opens
 * over it, with no walkthrough. If anything was in the way on this page load (a friend's invite, a match, a search, a party), or the part didn't
 * load, this account has home as it always was: the walkthrough, then the tutorial as that closes.
 */
const FIRST = TUTORIAL.parts[0];
let usual: string | null = null;
const user = () => account().profile?.user.id ?? null;
const homeFirst = () => void (usual = user());
/** Told by the app as it draws: something came before home. */
export const noteTutorialsBusy = (): void => void (usual !== user() && appBusy() && tutorialDue(FIRST) && homeFirst());

/** The first part's code: here, and whether home has stopped waiting for it on this page load (it failed, or `TUTORIAL.firstWaitMs` went by). */
let loaded = false;
let gaveUp = false;

/**
 * `asked`: the walkthrough was asked for, so it comes first. `carded`: one of the account's cards is up over the dark, so the wait stands still.
 * Its answer: whether home goes straight in, whether the part has been loaded, and `may`, whether it may open on this visit once home has shown.
 */
export function useStraightIn(asked: () => boolean, carded: boolean) {
  const [on, setOn] = useState(() => tutorialDue(FIRST) && usual !== user() && !asked());
  const [code, setCode] = useState<"coming" | "here" | "failed">("coming");
  useEffect(() => {
    if (!on) return;
    const over = (ok: boolean) => {
      loaded ||= ok;
      setCode((was) => (was !== "coming" ? was : ok ? "here" : "failed"));
    };
    void fetchTutorial(FIRST).then(over);
  }, []);
  // (A request that hangs neither loads nor fails: after this long it counts as failed, and code that lands later changes nothing.)
  const left = useRef<number>(TUTORIAL.firstWaitMs);
  useEffect(() => {
    if (!on || code !== "coming" || carded) return;
    const from = performance.now();
    const t = setTimeout(() => setCode("failed"), left.current);
    return () => {
      clearTimeout(t);
      left.current -= performance.now() - from;
    };
  }, [on, code, carded]);
  if (code === "failed") gaveUp = true;
  // (Given up on, it opens as the walkthrough closes only if its code is here by then: else home stays, and it waits for the next visit.)
  const byThen = useRef<boolean | null>(null);
  const may = (touring: boolean) => !gaveUp || (!on && !touring && (byThen.current ??= loaded));
  return { on, here: code === "here", failed: code === "failed", setOn, may };
}

/**
 * Whether home is dark now. `inTheWay`: something of home's own is open. Going in, `seen` is called (the walkthrough counts as seen); `onHome` is
 * called as home shows, before the frame is drawn: once the tutorial is over, or at once with something in the way.
 */
export function useHomeDark({ on, failed, setOn }: ReturnType<typeof useStraightIn>, inTheWay: boolean, seen: () => void, onHome: () => void): boolean {
  const open = !!useTutorialOpen();
  const home = on && !open && (inTheWay || failed || appBusy() || !tutorialDue(FIRST));
  useLayoutEffect(() => {
    if (on && open) seen();
  }, [on, open]);
  useLayoutEffect(() => {
    if (!home) return;
    homeFirst();
    setOn(false);
    onHome();
  }, [home]);
  return on && !home;
}
