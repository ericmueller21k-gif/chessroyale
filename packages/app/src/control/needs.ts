/**
 * GET /api/control/needs: what waits for a person in messages, fair play, prizes and events, in the order to do it (the server's needs.ts,
 * `needsYou`). Claude's prepared gifts aren't in it: they're the player tools' own (ControlWaitingList).
 */
export interface NeedItem {
  /** Its source: "messages", "appeals", "held prizes". */
  kind: string;
  title: string;
  who: string | null;
  /** Since when it waits, and when it should be done by (null: no hurry). */
  at: number;
  due: number | null;
  /** Where it opens. */
  href: string;
  /** Goes before everything else. */
  first?: true;
}
export interface NeedsAnswer {
  items: NeedItem[];
  /** The kinds that couldn't be read, and those with more waiting than the list holds. */
  unread: string[];
  cut: string[];
}

const DAY = 86_400_000;
export const isLate = (n: NeedItem, now = Date.now()) => n.due !== null && n.due < now;
/** When it should be done by, in a few words. */
export function dueOf(n: NeedItem, now = Date.now()): { words: string; tone: "late" | "soon" | "plain" } {
  const days = (ms: number) => `${Math.max(1, Math.round(ms / DAY))} ${Math.round(ms / DAY) > 1 ? "days" : "day"}`;
  if (isLate(n, now)) return { words: `${days(now - n.due!)} late`, tone: "late" };
  if (n.first) return { words: "Answer first", tone: "soon" };
  if (n.due === null) return { words: "No hurry", tone: "plain" };
  return n.due - now < DAY ? { words: "Due today", tone: "soon" } : { words: `Due in ${days(n.due - now)}`, tone: "plain" };
}
