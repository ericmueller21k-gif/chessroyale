import { TUTORIAL, type TutorialPartId } from "@chessroyale/core";
import { account, api, noteTutorials, refreshProfile } from "../account.ts";
import type { TutorialId } from "./open.ts";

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

/** A part begins, from its opening (a test's jump into its middle isn't one). */
export function tutorialStarted(part: TutorialId): void {
  const user = me();
  if (isPart(part) && user) void post("start", part, user).catch(() => undefined);
}

/** A part was played to its end. The answer waits only on the last of the five: until the server has it and the account is read again. */
export function tutorialFinished(part: TutorialId): Promise<void> {
  const user = me();
  // (Only what the server has is done with: one still kept here is sent again.)
  if (!isPart(part) || !user || account().profile?.tutorials?.includes(part)) return Promise.resolve();
  keep(user, [...new Set([...unsent(user), part])]);
  const sent = sendFinished();
  return finishedTutorials().length === TUTORIAL.parts.length ? sent : Promise.resolve();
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
