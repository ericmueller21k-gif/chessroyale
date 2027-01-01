/**
 * "Needs you": everything that waits for a person, in one list (docs/decisions/2026-12-31-contact-form.md). The page is needs-admin.ts, and
 * the Control Room's home reads the same function.
 *
 * To add a kind: write a NeedSource and put it in NEED_SOURCES. It answers what waits now, read from its own tables: nothing is written
 * here, so an item leaves the list when the thing itself is done.
 */
import { CONTACT_FORM, FAIRPLAY, NEEDS } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { longPooled } from "./admin.ts";
import { chatReportedPlayers } from "./chat-reports.ts";
import { contactDue, topicOf, type ContactMessage } from "./contact.ts";
import { awaitingSignOff } from "./events.ts";
import { STILL_POOLED } from "./fairplay-pool.ts";

const DAY = 86_400_000;
const MAX = NEEDS.perKind;

/** One thing waiting. `title` and `who` are plain text (`who` may be a name a player chose): whoever shows them escapes them. */
export interface NeedItem {
  /** Its source's name in NEED_SOURCES. */
  kind: string;
  /** What it is, in a few words: "Message 145: fair play". */
  title: string;
  /** Whose it is: a player's name, or a few words. */
  who: string | null;
  /** Since when it waits. */
  at: number;
  /** When it should be done by; null: no hurry. */
  due: number | null;
  /** Where it opens, on this site. */
  href: string;
  /** Goes before everything else. */
  first?: true;
}
/** What waits of one kind, the oldest first, at most NEEDS.perKind. */
export type NeedSource = (sql: Sql, now: number) => Promise<NeedItem[]>;

const casePage = (userId: string) => `/admin/fairplay/case/${encodeURIComponent(userId)}`;

/** Every kind, by its name in plain words (the page says it when one can't be read). */
export const NEED_SOURCES: Record<string, NeedSource> = {
  messages: async (sql) => {
    // (What goes first is read first, however many others wait.)
    const first = CONTACT_FORM.topics.filter((t) => "first" in t).map((t) => t.id);
    const rows = await sql.all<Pick<ContactMessage, "id" | "at" | "topic"> & { user_id: string | null; name: string | null }>(
      "SELECT m.id, m.at, m.topic, m.user_id, u.name FROM contact_messages m LEFT JOIN users u ON u.id = m.user_id WHERE m.status = 'open' ORDER BY m.topic IN (SELECT value FROM json_each(?)) DESC, m.at LIMIT ?",
      JSON.stringify(first),
      MAX,
    );
    return rows.map((m) => {
      const t = topicOf(m.topic);
      return { kind: "messages", title: `Message ${m.id}: ${t?.label ?? m.topic}`, who: m.user_id ? m.name : "not signed in", at: m.at, due: contactDue(m), href: `/admin/needs/message/${m.id}`, ...(t && "first" in t ? { first: true as const } : {}) };
    });
  },
  appeals: async (sql) =>
    (await sql.all<{ user_id: string; at: number; name: string }>("SELECT a.user_id, a.at, u.name FROM fairplay_appeals a JOIN users u ON u.id = a.user_id WHERE a.status = 'open' ORDER BY a.at LIMIT ?", MAX)).map((a) => ({
      kind: "appeals",
      title: "Ban appeal",
      who: a.name,
      at: a.at,
      due: a.at + NEEDS.dueDays.appeal * DAY,
      href: casePage(a.user_id),
    })),
  // (One a player, however many reports. A decision on their case or chat takes them off.)
  "chat reports": async (sql, now) =>
    (await chatReportedPlayers(sql, now, MAX)).map((r) => ({
      kind: "chat reports",
      title: r.n === 1 ? "1 chat report" : `${r.n} chat reports`,
      who: r.name,
      at: r.at,
      due: r.at + NEEDS.dueDays.chat * DAY,
      href: casePage(r.user_id),
    })),
  // (Reviews close by themselves once their games read clean; one still open after a while is a person's to read.)
  reviews: async (sql, now) =>
    (
      await sql.all<{ user_id: string; opened_at: number; name: string }>(
        "SELECT c.user_id, c.opened_at, u.name FROM fairplay_cases c JOIN users u ON u.id = c.user_id WHERE c.status = 'review' AND c.opened_at <= ? ORDER BY c.opened_at LIMIT ?",
        now - NEEDS.reviewAfterDays * DAY,
        MAX,
      )
    ).map((c) => {
      const at = c.opened_at + NEEDS.reviewAfterDays * DAY;
      return { kind: "reviews", title: `Fair play review still open after ${NEEDS.reviewAfterDays} days`, who: c.name, at, due: at + NEEDS.dueDays.review * DAY, href: casePage(c.user_id) };
    }),
  "pooled players": async (sql, now) => {
    const list = (await longPooled(sql, now)).slice(0, MAX);
    // (One here for their games waits since the line that said so, never since a day 14 still to come: the version 1 proof, Jan 1, 2027.)
    const since = new Map(
      (await sql.all<{ user_id: string; at: number }>("SELECT user_id, MAX(at) AS at FROM fairplay_log WHERE user_id IN (SELECT value FROM json_each(?)) AND reason LIKE ? GROUP BY user_id", JSON.stringify(list.filter((p) => p.games).map((p) => p.userId)), `${STILL_POOLED}%`)).map((r) => [r.user_id, r.at]),
    );
    return list.map((p) => {
      const at = since.get(p.userId) ?? now - (p.days - FAIRPLAY.anticheat.personAfterDays) * DAY;
      return { kind: "pooled players", title: `In the engine pool ${p.games ? `${p.games} games` : `${p.days} days`}: decide`, who: p.name, at, due: at + NEEDS.dueDays.pooled * DAY, href: casePage(p.userId) };
    });
  },
  "held prizes": async (sql) =>
    (
      await sql.all<{ user_id: string; held_at: number; prize: string; name: string }>(
        `SELECT h.user_id, h.held_at, h.prize, u.name FROM (
           SELECT user_id, held_at, 'Claus Crate' AS prize FROM claus_crate_holds WHERE status = 'held'
           UNION ALL SELECT user_id, held_at, 'golden present' FROM snowman_prize_holds WHERE status = 'held') h JOIN users u ON u.id = h.user_id ORDER BY h.held_at LIMIT ?`,
        MAX,
      )
    ).map((h) => ({ kind: "held prizes", title: `Held prize: ${h.prize}`, who: h.name, at: h.held_at, due: h.held_at + NEEDS.dueDays.prize * DAY, href: casePage(h.user_id) })),
  "the Weekly Cup": async (sql) =>
    (await awaitingSignOff(sql)).map((e) => {
      const at = e.ended_at ?? e.starts_at;
      // (Nothing to sign off, so never late, while every prize left waits for its winner's case or games.)
      const waits = e.left > 0 && e.waiting === e.left;
      return { kind: "the Weekly Cup", title: waits ? "Weekly Cup: prizes waiting for fair play" : "Weekly Cup: sign off the prizes", who: e.id, at, due: waits ? null : at + NEEDS.dueDays.cup * DAY, href: "/admin/events" };
    }),
};

/**
 * Everything waiting for a person: what goes first, then by when it's due. `unread`: the kinds that couldn't be read (the others are still
 * listed); `cut`: those with more than the list holds.
 */
export async function needsYou(sql: Sql, now: number, sources: Record<string, NeedSource> = NEED_SOURCES): Promise<{ items: NeedItem[]; unread: string[]; cut: string[] }> {
  const unread: string[] = [];
  const cut: string[] = [];
  const lists = await Promise.all(
    Object.entries(sources).map(async ([kind, read]) => {
      try {
        const list = await read(sql, now);
        if (list.length >= MAX) cut.push(kind);
        return list;
      } catch (e) {
        console.error(`needs you: ${kind} couldn't be read: ${String(e)}`);
        unread.push(kind);
        return [];
      }
    }),
  );
  const items = lists.flat().sort((a, b) => Number(!!b.first) - Number(!!a.first) || (a.due ?? Infinity) - (b.due ?? Infinity) || a.at - b.at);
  return { items, unread, cut };
}

/** "7", or "104 or more" when a kind has more than the list holds. */
export const howMany = (n: number, cut: readonly string[]): string => `${n}${cut.length ? " or more" : ""}`;

/** The morning digest's line (alerts.ts): counts only, never a name or a word a player wrote. Null when nothing waits. */
export async function needsDigest(sql: Sql, now: number): Promise<string | null> {
  const { items, unread, cut } = await needsYou(sql, now);
  if (!items.length && !unread.length) return null;
  const late = items.filter((i) => i.due !== null && i.due < now).length;
  const oldest = items.length ? Math.floor((now - Math.min(...items.map((i) => i.at))) / DAY) : 0;
  return `**Needs you:** ${howMany(items.length, cut)} waiting${late ? `, ${late} late` : ""}${oldest ? `, the oldest for ${oldest} ${oldest === 1 ? "day" : "days"}` : ""}${unread.length ? `; couldn't read ${unread.join(", ")}` : ""}.`;
}
