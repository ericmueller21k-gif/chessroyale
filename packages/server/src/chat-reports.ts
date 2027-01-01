/**
 * Chat reports waiting for a moderator (docs/decisions/2026-12-03-chat-report.md), for the alerts' quiet line (alerts.ts) and "Needs you"
 * (needs.ts). Counts and names only, never the words.
 *
 * Waiting: no person's decision on the reported player's case or chat since the report. Only those from the last
 * CHAT_MOD.keepDecisionsDays: pruneChatMod deletes a decision and the report's words that long after, so an older report would read as
 * waiting again with nothing left to act on (the delta review of #1220, Should 1). The bound also keeps the count to that range of the
 * reasons' index.
 */
import { CHAT_MOD, FAIRPLAY } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";

const CHAT_REASONS = [FAIRPLAY.reports.typedReason, FAIRPLAY.reports.chatReason] as const;
const WAITING = `r.reason IN (?, ?) AND r.at > ?
  AND NOT EXISTS (SELECT 1 FROM fairplay_log l WHERE l.user_id = r.target AND l.at >= r.at AND l.by LIKE 'admin:%')
  AND NOT EXISTS (SELECT 1 FROM chat_mod_log m WHERE m.user_id = r.target AND m.at >= r.at AND m.by LIKE 'admin:%')`;
const since = (now: number) => now - CHAT_MOD.keepDecisionsDays * 86_400_000;

/** When the newest chat report (a chat report, or a town line's) was made, or null for none (the index on reason and time). */
export async function newestChatReport(sql: Sql): Promise<number | null> {
  return (await sql.first<{ at: number | null }>("SELECT MAX(at) AS at FROM reports WHERE reason IN (?, ?)", ...CHAT_REASONS))?.at ?? null;
}

/** How many wait. One on a deleted account doesn't, as in the list below. */
export async function chatReportsWaiting(sql: Sql, now: number): Promise<number> {
  return (await sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM reports r JOIN users u ON u.id = r.target WHERE ${WAITING}`, ...CHAT_REASONS, since(now)))?.n ?? 0;
}

/** The players they're about, whoever has waited longest first: how many each, and when the oldest was made. */
export const chatReportedPlayers = (sql: Sql, now: number, max: number) =>
  sql.all<{ user_id: string; name: string; n: number; at: number }>(
    `SELECT r.target AS user_id, u.name, COUNT(*) AS n, MIN(r.at) AS at FROM reports r JOIN users u ON u.id = r.target WHERE ${WAITING} GROUP BY r.target ORDER BY at LIMIT ?`,
    ...CHAT_REASONS,
    since(now),
    max,
  );
