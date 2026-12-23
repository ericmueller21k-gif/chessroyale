import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { useEffect, useState } from "preact/hooks";
import { account } from "../account.ts";
import { testParams, testSwitchesAllowed } from "../test-switches.ts";

/** A part, the locker walk after the Welcome Chest (chest/: on the checklist, not one of the five), or the kit's own sample (sample/index.tsx: the admins' switch alone opens it). */
export type TutorialId = TutorialPartId | "chest" | "sample";

/** Which tutorial is open, if any (light: home, Settings and the tower open one from here; the kit itself loads with the first). */
export interface Opened {
  part: TutorialId;
  /** The step it starts at (`&at=`, a test switch). */
  at: string | null;
}
let opened: Opened | null = null;
const subs = new Set<() => void>();

const isPart = (p: string | null): p is TutorialId => p === "sample" || p === "chest" || (TUTORIAL.parts as readonly (string | null)[]).includes(p);

/** Whether this account has tutorials: everyone signed in once they're live, only admins (and test servers) until then. Guests never. */
export const hasTutorials = (): boolean => testSwitchesAllowed() || (TUTORIAL.live && !!account().profile?.user.signedIn);

export const tutorialOpen = (): Opened | null => opened;
export function openTutorial(part: TutorialId, at: string | null = null): void {
  set({ part, at });
}
export function closeTutorial(): void {
  set(null);
}
function set(o: Opened | null): void {
  opened = o;
  for (const f of [...subs]) f();
}

/** The address's `?tutorial=<part>&at=<step>`, once the account says it may. */
export function tutorialAsked(): Opened | null {
  const q = testParams();
  const part = q.get("tutorial");
  return isPart(part) ? { part, at: q.get("at") } : null;
}

export function useTutorialOpen(): Opened | null {
  const [seen, draw] = useState(opened);
  useEffect(() => {
    const f = () => draw(opened);
    subs.add(f);
    // (Opened between this drawing and its effect.)
    if (opened !== seen) f();
    return () => void subs.delete(f);
  }, []);
  return seen;
}
