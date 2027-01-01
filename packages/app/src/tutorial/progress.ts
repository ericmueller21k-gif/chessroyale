import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { account, api, noteTutorials, noteTutorialTaken, refreshProfile } from "../account.ts";
import { hasTutorials, openTutorial, showTutorials, tutorialAsked, tutorialOpen, tutorialsChanged, tutorialsHeld, type TutorialId } from "./open.ts";

/**
 * Which tutorials you've finished: the account's, on the server (server tutorial.ts). This tells it when a part starts and when it's been played
 * to its end. A finish the server hasn't taken yet (no connection, or sooner than a part can be played) stays on this device and is sent again.
 */

const KEY = "brc.tutorialsPlayed";
/** The finishes to send, by account: two may share this device. */
type Unsent = Record<string, TutorialPartId[]>;
/** An account's finishes this device wouldn't store (its storage full or off), until it does. Otherwise storage alone says: another tab writes there too. */
const here: Unsent = {};
const isPart = (p: unknown): p is TutorialPartId => (TUTORIAL.parts as readonly unknown[]).includes(p);
const me = () => (account().profile?.user.signedIn ? account().profile!.user.id : null);

function kept(): Unsent {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Unsent) : {};
  } catch {
    return {};
  }
}
const unsent = (user: string): TutorialPartId[] => {
  const parts: unknown = here[user] ?? kept()[user];
  return Array.isArray(parts) ? parts.filter(isPart) : [];
};
function keep(user: string, parts: TutorialPartId[]): void {
  try {
    const { [user]: _was, ...others } = kept();
    const all = parts.length ? { ...others, [user]: parts } : others;
    if (Object.keys(all).length) localStorage.setItem(KEY, JSON.stringify(all));
    else localStorage.removeItem(KEY);
    delete here[user];
  } catch {
    here[user] = parts;
  }
}

/** (`user`: whose it is. Another account signed in meanwhile, in another tab, is refused: the finish stays kept for its own.) */
const post = <T>(what: "start" | "finish", part: TutorialPartId, user: string) => api<T>(`/api/tutorial/${what}`, { method: "POST", body: JSON.stringify({ part, user }) });

/** The parts you've finished, in their order: the server's, and those played here it hasn't answered for yet. */
export function finishedTutorials(): TutorialPartId[] {
  const user = me();
  if (!user) return [];
  const done = [...(account().profile?.tutorials ?? []), ...unsent(user)];
  return TUTORIAL.parts.filter((p) => done.includes(p));
}

const TAKEN_KEY = "hunchess.tutorials.taken";
/** The parts this device has taken an account into (`<account>:<part>`), so a start the server never heard of doesn't open one twice. (`all`: the e2e tests'.) */
function taken(): string[] {
  try {
    return (localStorage.getItem(TAKEN_KEY) ?? "").split(" ").filter(Boolean);
  } catch {
    return [];
  }
}
const isTaken = (part: TutorialPartId): boolean => taken().some((t) => t === "all" || t === `${me()}:${part}`);
/** The account whose first walk into the tower this is, though it isn't a new one (tower/door.ts, `doorSays`). */
let firstAtDoor: string | null = null;
/** Whether `part` is still to open by itself for this account: the server's word for a new one, the tower's door for any other. */
const toCome = (part: TutorialPartId): boolean => !!account().profile?.tutorialsWaiting?.includes(part) || (part === "tower" && firstAtDoor !== null && firstAtDoor === me());
/** The tower's door: whether it has to ask the server about this account. Every visit asks afresh until it's settled: you may have climbed since. */
export function doorAsks(): boolean {
  firstAtDoor = null;
  return !toCome("tower") && !isTaken("tower") && !account().profile?.towerTutorialBegun && !finishedTutorials().includes("tower");
}
/** Its answer about `user`: never climbed, so its tutorial is still to come; or it has, and it never opens by itself. */
export function doorSays(user: string, first: boolean): void {
  if (user !== me()) return;
  if (!first) return markTaken("tower");
  firstAtDoor = user;
  tutorialsChanged();
}
/** Whether an account is still to be taken into `part` by itself. (With a tutorial asked for by the address: not now, and nothing is spent.) */
export const tutorialDue = (part: TutorialPartId): boolean => !!me() && !tutorialAsked() && hasTutorials() && toCome(part) && !isTaken(part);
/** The same, and it may open now: nothing holds it (open.ts). */
export const tutorialWaits = (part: TutorialPartId): boolean => !tutorialsHeld() && tutorialDue(part);
/**
 * Takes an account into `part`, once ever. The first part: on home, as the walkthrough closes, the tutorials' list opens with its first one to
 * play (Eric, Jan 1). The tower's: as it walks into the tower, the part itself.
 */
export function takeIn(part: TutorialPartId): void {
  if (!tutorialWaits(part) || tutorialOpen()) return;
  if (part === TUTORIAL.parts[0]) showTutorials(true);
  else if (!openTutorial(part)) return;
  markTaken(part);
}
/** The list was seen, opened by itself or by a tap: it doesn't open by itself again. */
export const listSeen = (): void => markTaken(TUTORIAL.parts[0]);
/** Never opened by itself again: taken in, or begun from the list. (One that isn't still to come needs no note; the tower's always may be, at its door.) */
function markTaken(part: TutorialPartId): void {
  if ((part !== "tower" && !toCome(part)) || isTaken(part)) return;
  if (part === "tower") firstAtDoor = null;
  noteTutorialTaken(part);
  try {
    localStorage.setItem(TAKEN_KEY, [...taken(), `${me()}:${part}`].join(" "));
  } catch {
    // (No storage: the server's own note of its start has it.)
  }
}

/** A part begins, from its opening (a test's jump into its middle isn't one). */
export function tutorialStarted(part: TutorialId): void {
  const user = me();
  if (!isPart(part) || !user) return;
  markTaken(part);
  void post("start", part, user).catch(() => undefined);
}

/** A part was played to its end. The answer waits until the server has it (its free crate opens on that), and for the last of the five until the account is read again. */
export function tutorialFinished(part: TutorialId): Promise<void> {
  const user = me();
  // (Only what the server has is done with: one still kept here is sent again.)
  if (!isPart(part) || !user || account().profile?.tutorials?.includes(part)) return Promise.resolve();
  keep(user, [...new Set([...unsent(user), part])]);
  const sent = sendFinished();
  return TUTORIAL.crates || finishedTutorials().length === TUTORIAL.parts.length ? sent : Promise.resolve();
}

let sending: Promise<void> | null = null;
let again: ReturnType<typeof setTimeout> | undefined;
/** Sends the finishes this device still has: as a part ends, at each load, and as the connection comes back (Layer.tsx). */
export function sendFinished(): Promise<void> {
  const user = me();
  if (!sending && user && unsent(user).length) sending = send(user).finally(() => (sending = null));
  return sending ?? Promise.resolve();
}
async function send(user: string): Promise<void> {
  clearTimeout(again);
  let waitMs = 0;
  const tried = new Set<TutorialPartId>();
  try {
    // (Read afresh each time: another may finish while one is on its way.)
    for (let part; (part = unsent(user).find((p) => !tried.has(p))); ) {
      tried.add(part);
      const a = await post<{ finished: TutorialPartId[]; waitMs?: number }>("finish", part, user);
      if (me() !== user) return;
      if (a.waitMs) {
        waitMs = Math.max(waitMs, a.waitMs);
        continue;
      }
      noteTutorials(a.finished);
      keep(user, unsent(user).filter((p) => p !== part));
      // (The Welcome Chest waits in the locker from the fifth on.)
      if (a.finished.length === TUTORIAL.parts.length) await refreshProfile();
    }
  } catch {
    // (Not reached, or refused: it stays, for the next load.)
  }
  if (waitMs) again = setTimeout(() => void sendFinished(), waitMs + 250);
}
