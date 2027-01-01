/**
 * Alerts to Discord (docs/ideas/live-ops.md, sections 1 and 5; docs/areas/ops.md, "Alerts"). The 15-minute cron's step: it reads
 * what's already stored (the server's error counts in `ops_errors`, the health view) and posts to the Discord webhook in the
 * Worker secret ALERT_WEBHOOK. Unset (or PAUSE_ALERTS set), it does nothing.
 *   - **PAGE** (players can't play), pinging at once: the Worker's errors on the match, lobby and queue routes, or the Durable
 *     Objects' errors, at least ALERTS.page.minErrors in 15 minutes and timesNormal × that hour's normal, two checks in a row;
 *     or D1 not answering twice, ALERTS.d1RetryMs apart. One page per problem: "still happening" at most once an hour while it
 *     lasts, "recovered" (no ping) once it's under the line two checks in a row.
 *   - **DIGEST** (no ping): once a day in the Central morning, the last 24 hours from the health view, new kinds of error, the
 *     pages, and fair play's line (admin.ts fairPlayDigest: boss results flagged, pooled players who look human now).
 *   - **Chat reports** (Dec 3): a quiet line when new ones came in ("3 chat reports waiting for a moderator." and the review page's
 *     link; never the words), and the digest's line while any wait.
 *   - **The Weekly Cup** (docs/areas/events.md): a PAGE when an event's clock fails its step twice in a row (players may be stuck
 *     between rounds: event-do.ts writes the line), or a board's game hasn't answered by its check (its round waits); a quiet note once when an event waits for a person's sign-off (nothing is paid
 *     before it), and the digest's line every day it still waits.
 *   - **The judges' replays** (Dec 5, judge-replays.ts): a PAGE when the oldest check has waited JUDGE_REPLAY.alertHours (the residents'
 *     host is off, down, paused or full), "recovered" (no ping) once it's under; a PAGE when checks expired unreplayed (at most hourly
 *     while they keep expiring); and the digest's line every day: how many wait, the oldest, how many were dropped.
 * Its state (each signal's last count, streaks, what's paging, the day's digest) is one JSON row in D1's `meta` ("alerts"). D1's
 * own page can't keep state in D1, so its repeat is held in this instance's memory only.
 * Text players can write (error messages, report notes) goes only inside a code block, and no post can ping anyone but the page's.
 */
import { ALERTS, CHAT_MOD, FAIRPLAY, JUDGE_REPLAY, PAYMENTS, TOWN_GL_FALLBACK } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { health } from "./health.ts";
import { fairPlayDigest, noEmails } from "./admin.ts";
import { ERASE_FAILED_OP } from "./account-data.ts";
import { BOARD_STUCK, STEP_FAILED, awaitingSignOff } from "./events.ts";
import { replayDrops, replayQueue } from "./judge-replays.ts";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const hourOf = (t: number) => Math.floor(t / HOUR) * HOUR;

export interface AlertEnv {
  /** The Discord webhook's URL (a Worker secret, set in Cloudflare; never in the repository). */
  ALERT_WEBHOOK?: string;
  /** Optional: the Discord user id a PAGE pings (else @everyone: the channel is private). */
  ALERT_PING?: string;
  /** "1": alerts off for now (a kill switch). */
  PAUSE_ALERTS?: string;
}

/** A Discord webhook message: its text and who it may ping. */
export interface DiscordPost {
  content: string;
  allowed_mentions: { parse: ("everyone" | "users")[]; users?: string[] };
}
export type Post = (body: DiscordPost) => Promise<void>;

export const SIGNALS = {
  play: "errors on the match, lobby and queue routes",
  durable: "Durable Object errors",
} as const;
export type Signal = keyof typeof SIGNALS;

interface SignalState {
  /** The count of the clock hour `hour` at the last check (each check's window is the difference). */
  seen: { hour: number; n: number } | null;
  /** Checks in a row over the line, and under it. */
  high: number;
  low: number;
  /** When it paged (0: not paging) and when it last paged or said "still happening". */
  pagedAt: number;
  lastSent: number;
  /** The last two windows' counts, for the message. */
  last: number[];
}

export interface AlertState {
  signals: Record<Signal, SignalState>;
  /** The Central day of the last digest ("2026-11-10"). */
  digestDay: string | null;
  /** What was posted in the last 48 hours, for the digest. */
  log: { at: number; signal: string; what: "page" | "still" | "recovered" }[];
  /** The Weekly Cup: events whose wait for sign-off has been posted, and the newest clock failure posted (its log line's time). */
  cup?: { waiting: string[]; stepAt: number };
  /** Chat reports: the newest one a post has counted (its time), so each check posts only when new ones came in. */
  chatReportAt?: number;
  /** The judges' replays: when the late page went (0: not paging), the newest drop a page counted, and when that page went. */
  replays?: { late: number; dropSeen: number; dropSent: number };
}

const fresh = (): SignalState => ({ seen: null, high: 0, low: 0, pagedAt: 0, lastSent: 0, last: [] });
const freshState = (): AlertState => ({ signals: { play: fresh(), durable: fresh() }, digestDay: null, log: [] });

const on = (v: unknown) => typeof v === "string" && /^(1|true|yes|on)$/i.test(v.trim());

/** Whether alerts are on, and if not why (the ops page's line). */
export function alertsStatus(env: AlertEnv): { on: boolean; why: string } {
  if (on(env.PAUSE_ALERTS)) return { on: false, why: "paused (PAUSE_ALERTS)" };
  if (!webhook(env)) return { on: false, why: env.ALERT_WEBHOOK ? "ALERT_WEBHOOK isn't a Discord webhook" : "no ALERT_WEBHOOK" };
  return { on: true, why: "posting to Discord" };
}

function webhook(env: AlertEnv): string | null {
  const w = typeof env.ALERT_WEBHOOK === "string" ? env.ALERT_WEBHOOK.trim() : "";
  return /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/[\w-]+$/.test(w) ? w : null;
}

/** The webhook, by fetch (Discord answers 204; anything else is an error for the cron to count). */
const discord =
  (url: string): Post =>
  async (body) => {
    const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error(`Discord webhook answered ${r.status}`);
  };

/** One quiet line posted now (the Control Room's: a gift, a new device): what kind of thing, never whose. Nothing where alerts are off. */
export async function postLine(env: AlertEnv, line: string): Promise<void> {
  const url = on(env.PAUSE_ALERTS) ? null : webhook(env);
  if (url) await discord(url)({ content: noEmails(line).slice(0, 300), allowed_mentions: { parse: [] } });
}

/** The state as stored (a fresh one when there's none or it doesn't read). */
export async function alertState(sql: Sql): Promise<AlertState> {
  const row = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = 'alerts'").catch(() => null);
  try {
    const s = row ? (JSON.parse(row.value) as AlertState) : null;
    if (s?.signals?.play && s.signals.durable && Array.isArray(s.log)) return s;
  } catch {
    // (A row that doesn't read starts over.)
  }
  return freshState();
}

const saveState = (sql: Sql, s: AlertState) =>
  sql.run("INSERT INTO meta (key, value) VALUES ('alerts', ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", JSON.stringify(s));

// ---------------- Counting ----------------

const ROUTE = "json_extract(sample, '$.route')";
const playWhere = () => `kind = 'fetch' AND (${ALERTS.playRoutes.map(() => `${ROUTE} LIKE ?`).join(" OR ")})`;
const playParams = () => ALERTS.playRoutes.map((r) => `% ${r}%`);
const durableWhere = "kind LIKE '%.%'";

/** Each signal's count per clock hour, for these hours. */
async function hourly(sql: Sql, hours: number[]): Promise<Map<number, Record<Signal, number>>> {
  const rows = await sql.all<{ hour: number; play: number | null; durable: number | null }>(
    `SELECT hour, SUM(CASE WHEN ${playWhere()} THEN count ELSE 0 END) AS play, SUM(CASE WHEN ${durableWhere} THEN count ELSE 0 END) AS durable
     FROM ops_errors WHERE source = 'server' AND hour IN (${hours.map(() => "?").join(", ")}) GROUP BY hour`,
    ...playParams(),
    ...hours,
  );
  return new Map(rows.map((r) => [r.hour, { play: r.play ?? 0, durable: r.durable ?? 0 }]));
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
};

/** Over the line: a real count, and well above normal (the same clock hour's median over the days before, per window). */
export function overLine(n: number, normalPerHour: number): boolean {
  return n >= ALERTS.page.minErrors && n >= ALERTS.page.timesNormal * normalPerHour * (ALERTS.checkMinutes / 60);
}

/** The window since the last check: this hour's count less what was seen (across one hour's turn too). */
function windowCount(seen: SignalState["seen"], hour: number, thisHour: number, lastHour: number): number | null {
  if (!seen) return null;
  if (seen.hour === hour) return Math.max(0, thisHour - seen.n);
  if (seen.hour === hour - HOUR) return Math.max(0, lastHour - seen.n) + thisHour;
  return thisHour;
}

/** The top kinds of a signal in the last two hours (for a page: the server's own kinds; messages may carry players' text). */
async function topKinds(sql: Sql, signal: Signal, now: number): Promise<{ kind: string; message: string; n: number }[]> {
  const where = signal === "play" ? playWhere() : durableWhere;
  return sql
    .all<{ kind: string; message: string; n: number }>(
      `SELECT kind, message, SUM(count) AS n FROM ops_errors WHERE source = 'server' AND hour >= ? AND ${where} GROUP BY fingerprint ORDER BY n DESC LIMIT 3`,
      hourOf(now) - HOUR,
      ...(signal === "play" ? playParams() : []),
    )
    .catch(() => []);
}

// ---------------- Words ----------------

/** One line of text someone could have written, safe inside a code block: no backticks, control or invisible characters. */
export const plain = (s: string, max = 120) =>
  s
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/gu, " ")
    .replace(/`/g, "'")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

const block = (lines: string[]) => (lines.length ? `\n\`\`\`\n${lines.join("\n")}\n\`\`\`` : "");

export const central = (t: number, opts: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", { timeZone: ALERTS.digest.timeZone, ...opts }).format(t);
const clock = (t: number) => `${central(t, { hour: "numeric", minute: "2-digit" })} Central`;
const centralDay = (t: number) => central(t, { year: "numeric", month: "2-digit", day: "2-digit" }); // "11/10/2026"
const centralHour = (t: number) => Number(central(t, { hour: "numeric", hourCycle: "h23" }));

const quiet = (content: string): DiscordPost => ({ content: content.slice(0, 1990), allowed_mentions: { parse: [] } });
function loud(env: AlertEnv, content: string): DiscordPost {
  const id = typeof env.ALERT_PING === "string" && /^\d{5,25}$/.test(env.ALERT_PING.trim()) ? env.ALERT_PING.trim() : null;
  const text = `${id ? `<@${id}>` : "@everyone"} ${content}`.slice(0, 1990);
  return { content: text, allowed_mentions: id ? { parse: [], users: [id] } : { parse: ["everyone"] } };
}

// ---------------- The check ----------------

/** D1's page held in this instance's memory (D1 can't keep its own): when it paged, 0 when not. */
let d1PagedAt = 0;
/** Forgets it (tests). */
export const forgetAlerts = () => void (d1PagedAt = 0);

export interface CheckOptions {
  /** Instead of the webhook (tests). */
  post?: Post;
  /** Instead of waiting ALERTS.d1RetryMs (tests). */
  sleep?: (ms: number) => Promise<void>;
}

export type AlertEnvFull = AlertEnv & Parameters<typeof health>[0];

/**
 * One check (the 15-minute cron). Returns what it posted, by kind ("page:play", "still:durable", "recovered:d1", "digest"),
 * or null when alerts are off. A post that fails is thrown on after the state is saved, and tried again next check.
 */
export async function checkAlerts(env: AlertEnvFull, sql: Sql, now: number, opts: CheckOptions = {}): Promise<string[] | null> {
  const url = webhook(env);
  if (!url || on(env.PAUSE_ALERTS)) return null;
  const post = opts.post ?? discord(url);
  const sent: string[] = [];
  let failure: unknown = null;
  const send = async (what: string, body: DiscordPost) => {
    try {
      await post(body);
      sent.push(what);
      return true;
    } catch (e) {
      failure ??= e;
      return false;
    }
  };

  // D1 first: it holds everything else.
  const d1 = () => sql.first<{ ok: number }>("SELECT 1 AS ok").then((r) => r?.ok === 1, () => false);
  if (!(await d1())) {
    await (opts.sleep ?? ((ms) => new Promise<void>((r) => setTimeout(r, ms))))(ALERTS.d1RetryMs);
    if (!(await d1())) {
      if (now - d1PagedAt >= ALERTS.page.repeatMs) {
        const first = !d1PagedAt;
        const text = first ? `**PAGE: D1 isn't answering** (two reads ${ALERTS.d1RetryMs / 1000} s apart). Players can't sign in, play online or save results.` : `**Still happening: D1 isn't answering** (since ${clock(d1PagedAt)}).`;
        if (await send(first ? "page:d1" : "still:d1", loud(env, `${text} <${ALERTS.opsPage}>`)) && first) d1PagedAt = now;
      }
      if (failure) throw failure;
      return sent;
    }
  }
  if (d1PagedAt) {
    if (await send("recovered:d1", quiet(`✅ **Recovered: D1 is answering again** (paged ${clock(d1PagedAt)}).`))) d1PagedAt = 0;
  }

  const state = await alertState(sql);
  const hour = hourOf(now);
  const normalHours = Array.from({ length: ALERTS.page.normalDays }, (_, i) => hour - (i + 1) * DAY);
  const counts = await hourly(sql, [hour, hour - HOUR, ...normalHours]);
  const zero = { play: 0, durable: 0 };
  for (const signal of Object.keys(SIGNALS) as Signal[]) {
    const s = state.signals[signal];
    const thisHour = (counts.get(hour) ?? zero)[signal];
    const n = windowCount(s.seen, hour, thisHour, (counts.get(hour - HOUR) ?? zero)[signal]);
    s.seen = { hour, n: thisHour };
    if (n === null) continue; // (The first check only sets where counting starts.)
    s.last = [n, ...s.last].slice(0, 2);
    const normal = median(normalHours.map((h) => (counts.get(h) ?? zero)[signal]));
    if (overLine(n, normal)) {
      s.high++;
      s.low = 0;
    } else {
      s.low++;
      s.high = 0;
    }
    const counted = `${[...s.last].reverse().join(", then ")} in the last ${s.last.length === 1 ? "" : "two "}${ALERTS.checkMinutes}-minute window${s.last.length === 1 ? "" : "s"} (normal about ${Math.round(normal * (ALERTS.checkMinutes / 60))})`;
    if (!s.pagedAt && s.high >= ALERTS.page.inARow) {
      // A new problem: a page, unless the same one paged within the hour (then a quiet note).
      const repeat = now - s.lastSent < ALERTS.page.repeatMs;
      const top = (await topKinds(sql, signal, now)).map((k) => `${k.n}× ${plain(k.kind, 40)}: ${plain(k.message)}`);
      const text = `**${repeat ? "Again" : "PAGE"}: players may not be able to play.** ${SIGNALS[signal]}: ${counted}. <${ALERTS.opsPage}>${block(top)}`;
      if (await send(`${repeat ? "again" : "page"}:${signal}`, repeat ? quiet(`🚨 ${text}`) : loud(env, `🚨 ${text}`))) {
        s.pagedAt = now;
        if (!repeat) s.lastSent = now;
        state.log.push({ at: now, signal, what: "page" });
      }
    } else if (s.pagedAt && s.high && now - s.lastSent >= ALERTS.page.repeatMs) {
      if (await send(`still:${signal}`, loud(env, `🚨 **Still happening** (paged ${clock(s.pagedAt)}): ${SIGNALS[signal]}: ${counted}. <${ALERTS.opsPage}>`))) {
        s.lastSent = now;
        state.log.push({ at: now, signal, what: "still" });
      }
    } else if (s.pagedAt && s.low >= ALERTS.page.inARow) {
      if (await send(`recovered:${signal}`, quiet(`✅ **Recovered:** ${SIGNALS[signal]} back under the line for ${ALERTS.page.inARow * ALERTS.checkMinutes} minutes (paged ${clock(s.pagedAt)}).`))) {
        s.pagedAt = 0;
        state.log.push({ at: now, signal, what: "recovered" });
      }
    }
  }

  // The Weekly Cup: a clock failing or a board not answering (a page), and an event waiting for its sign-off (a note, once).
  const cup = (state.cup ??= { waiting: [], stepAt: now - ALERTS.checkMinutes * 60_000 });
  const fails = await sql
    .all<{ at: number; event_id: string; action: string; detail: string | null }>(
      "SELECT at, event_id, action, detail FROM event_log WHERE action IN (?, ?) AND at > ? ORDER BY at LIMIT 5",
      STEP_FAILED,
      BOARD_STUCK,
      cup.stepAt,
    )
    .catch(() => []);
  if (fails.length) {
    const ids = (action: string) => plain([...new Set(fails.filter((f) => f.action === action).map((f) => f.event_id))].join(", "), 60);
    const lines = [
      fails.some((f) => f.action === STEP_FAILED) ? `🚨 **PAGE: the Weekly Cup's clock is failing** (${ids(STEP_FAILED)}): its step failed twice in a row, so players may be stuck between rounds.` : "",
      fails.some((f) => f.action === BOARD_STUCK)
        ? `🚨 **PAGE: a Weekly Cup board isn't answering** (${ids(BOARD_STUCK)}): its game hasn't reported, so its round waits. Set the board's result, or both players lose it 2 hours after it started.`
        : "",
    ].filter(Boolean);
    const text = `${lines.join("\n")} <${new URL(ALERTS.opsPage).origin}/admin/events>${block(fails.map((f) => plain(f.detail ?? "", 160)))}`;
    if (await send("page:events", loud(env, text))) {
      cup.stepAt = fails[fails.length - 1]!.at;
      state.log.push({ at: now, signal: "events", what: "page" });
    }
  }
  const waiting = await awaitingSignOff(sql).catch(() => null);
  if (waiting) {
    for (const ev of waiting.filter((w) => !cup.waiting.includes(w.id))) {
      const prizes = await sql.first<{ n: number; coins: number | null }>("SELECT COUNT(*) AS n, SUM(coins) AS coins FROM event_payouts WHERE event_id = ? AND status = 'checked'", ev.id).catch(() => null);
      const text = `🏆 **The Weekly Cup ${ev.id} is waiting for sign-off:** ${prizes?.n ?? 0} prizes, ${(prizes?.coins ?? 0).toLocaleString("en-US")} coins. Nothing is paid until a person signs it off. <${new URL(ALERTS.opsPage).origin}/admin/events>`;
      if (await send(`signoff:${ev.id}`, quiet(text))) cup.waiting.push(ev.id);
    }
    cup.waiting = cup.waiting.filter((id) => waiting.some((w) => w.id === id));
  }

  // Chat reports (Dec 3, docs/decisions/2026-12-03-chat-report.md): when new ones came in since the last post, one quiet line with how
  // many wait for a moderator, and the link. Never the words: they're players' and stay on the review page.
  const newest = await newestChatReport(sql).catch(() => null);
  if (newest !== null && newest > (state.chatReportAt ?? 0)) {
    const n = await chatReportsWaiting(sql, now).catch(() => null);
    if (n === 0) state.chatReportAt = newest;
    else if (n !== null && (await send("chat-reports", quiet(`💬 ${chatReportsLine(n)} <${new URL(ALERTS.opsPage).origin}/admin/fairplay>`)))) state.chatReportAt = newest;
  }

  // The judges' replays (Dec 5, the review of #1249, V1): nothing else tells anyone when they stop, and every check waiting then expires
  // after a day striking no one.
  const rs = (state.replays ??= { late: 0, dropSeen: now, dropSent: 0 });
  const queue = await replayQueue(sql, now).catch(() => null);
  if (queue) {
    const late = (queue.oldestMs ?? 0) >= JUDGE_REPLAY.alertHours * HOUR;
    if (late && !rs.late) {
      if (await send("page:replays", loud(env, `🚨 **PAGE: ${replayStall(queue)}** <${ALERTS.opsPage}>`))) {
        rs.late = now;
        state.log.push({ at: now, signal: "replays", what: "page" });
      }
    } else if (!late && rs.late) {
      if (await send("recovered:replays", quiet(`✅ **Recovered:** the judges' replays are under ${JUDGE_REPLAY.alertHours} hours behind again (paged ${clock(rs.late)}).`))) {
        rs.late = 0;
        state.log.push({ at: now, signal: "replays", what: "recovered" });
      }
    }
  }
  const drops = await replayDrops(sql, rs.dropSeen + 1).catch(() => []);
  if (drops.length && now - rs.dropSent >= ALERTS.page.repeatMs) {
    const n = drops.reduce((t, d) => t + d.n, 0);
    const text = `🚨 **PAGE: ${n} judges' check${n === 1 ? "" : "s"} expired unreplayed** (since ${clock(drops[0]!.at)}): past ${JUDGE_REPLAY.keepHours} hours a check strikes no one, so any lies in them stand. Is the residents' host up, and PAUSE_RESIDENTS off? <${ALERTS.opsPage}>`;
    if (await send("page:replays-dropped", loud(env, text))) {
      rs.dropSeen = drops[drops.length - 1]!.at;
      rs.dropSent = now;
      state.log.push({ at: now, signal: "replays dropped", what: "page" });
    }
  }

  // The morning digest: the first check at or after the hour, once a Central day.
  const today = centralDay(now);
  if (state.digestDay !== today && centralHour(now) >= ALERTS.digest.hour) {
    if (await send("digest", quiet(await digest(env, sql, now, state)))) state.digestDay = today;
  }
  state.log = state.log.filter((l) => now - l.at < 2 * DAY);
  await saveState(sql, state);
  if (failure) throw failure;
  return sent;
}

// ---------------- Chat reports ----------------

const CHAT_REASONS = [FAIRPLAY.reports.typedReason, FAIRPLAY.reports.chatReason] as const;

/** When the newest chat report (a chat report, or a town line's) was made, or null for none (the index on reason and time). */
async function newestChatReport(sql: Sql): Promise<number | null> {
  return (await sql.first<{ at: number | null }>("SELECT MAX(at) AS at FROM reports WHERE reason IN (?, ?)", ...CHAT_REASONS))?.at ?? null;
}

/**
 * Chat reports waiting for a moderator: no person's decision on the reported player's case or chat since the report. Only those from
 * the last CHAT_MOD.keepDecisionsDays: pruneChatMod deletes a decision and the report's words that long after, so an older report
 * would read as waiting again with nothing left to act on (the delta review of #1220, Should 1). The bound also keeps the count to
 * that range of the reasons' index.
 */
export async function chatReportsWaiting(sql: Sql, now: number): Promise<number> {
  return (
    (
      await sql.first<{ n: number }>(
        `SELECT COUNT(*) AS n FROM reports r WHERE r.reason IN (?, ?) AND r.at > ?
         AND NOT EXISTS (SELECT 1 FROM fairplay_log l WHERE l.user_id = r.target AND l.at >= r.at AND l.by LIKE 'admin:%')
         AND NOT EXISTS (SELECT 1 FROM chat_mod_log m WHERE m.user_id = r.target AND m.at >= r.at AND m.by LIKE 'admin:%')`,
        ...CHAT_REASONS,
        now - CHAT_MOD.keepDecisionsDays * DAY,
      )
    )?.n ?? 0
  );
}

const hours = (ms: number) => `${Math.round(ms / HOUR)} h`;

/** The late page's words. */
const replayStall = (q: { waiting: number; oldestMs: number | null }) =>
  `the judges' replays are behind: ${q.waiting} check${q.waiting === 1 ? "" : "s"} waiting, the oldest ${hours(q.oldestMs ?? 0)}.` +
  ` At ${JUDGE_REPLAY.keepHours} hours a check expires unreplayed and strikes no one. Is the residents' host up, and PAUSE_RESIDENTS off?`;

/** The digest's line for the judges' replays (judge-replays.ts). */
export const replaysLine = (q: { waiting: number; oldestMs: number | null } | null, dropped: number) =>
  `**Judges' replays:** ${q ? `${q.waiting} waiting${q.oldestMs !== null ? `, the oldest ${hours(q.oldestMs)}` : ""}` : "the queue didn't read"}, ${dropped} dropped unreplayed in 24 h.`;

export const chatReportsLine = (n: number) => `**${n} chat report${n === 1 ? "" : "s"} waiting** for a moderator.`;

// ---------------- The digest ----------------

/** The morning digest's text: the last 24 hours, from the health view, new kinds of error and the pages. */
export async function digest(env: AlertEnvFull, sql: Sql, now: number, state: AlertState): Promise<string> {
  const h = await health(env, sql, now);
  const since = hourOf(now - DAY);
  const fallback = TOWN_GL_FALLBACK.kind;
  const safe = <T>(p: Promise<T>, none: T) => p.catch(() => none);
  const [before, newKinds, fair, stuck, cupWaiting, chatWaiting, replays, dropped] = await Promise.all([
    safe(sql.first<{ n: number | null }>("SELECT SUM(count) AS n FROM ops_errors WHERE hour >= ? AND hour < ? AND kind != ?", since - DAY, since, fallback), null),
    // (New: not seen in the week before the last 24 hours.)
    safe(
      sql.all<{ source: string; kind: string; message: string; n: number }>(
        `SELECT source, kind, message, SUM(count) AS n FROM ops_errors WHERE hour >= ? AND kind != ?
         AND fingerprint NOT IN (SELECT fingerprint FROM ops_errors WHERE hour >= ? AND hour < ?)
         GROUP BY fingerprint ORDER BY n DESC LIMIT 5`,
        since,
        fallback,
        since - 7 * DAY,
        since,
      ),
      [],
    ),
    // (Fair play's: the boss results guard's flags and the pooled players who look human now, admin.ts.)
    safe(fairPlayDigest(sql, now), null),
    // (Closed accounts past their keeping whose scheduled erase failed and is still waiting: each one's mark, account-data.ts eraseClosed.
    // The marks' range of op_id: the prefix ends in ":", and ";" is the character after it.)
    safe(sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM payments_log WHERE op_id >= ? AND op_id < ?", ERASE_FAILED_OP, ERASE_FAILED_OP.replace(/:$/, ";")), null),
    // (The Weekly Cup's events waiting for a person's sign-off: nothing is paid before it.)
    safe(awaitingSignOff(sql), []),
    // (Chat reports no person has acted on yet.)
    safe(chatReportsWaiting(sql, now), 0),
    // (The judges' checks waiting for the residents' host, and those dropped unreplayed.)
    safe(replayQueue(sql, now), null),
    safe(replayDrops(sql, now - DAY), []),
  ]);
  const pages = state.log.filter((l) => now - l.at < DAY);
  const counts = (o: Record<string, number>) => Object.entries(o).map(([k, n]) => `${k} ${n}`).join(", ") || "none";
  const r = h.reports.day;
  const untrusted = [
    ...newKinds.map((e) => `[new ${e.source} error, ${e.n}×] ${plain(e.kind, 40)}: ${plain(e.message)}`),
    ...h.reports.latest.map((x) => `[${plain(x.kind, 10)} ${plain(x.id, 8)}] ${plain(x.note)}`),
  ];
  const lines = [
    `☀️ **HunChess digest, ${central(now, { weekday: "short", month: "short", day: "numeric" })}** (the last 24 hours)`,
    `**Pages:** ${pages.length ? pages.map((p) => `${p.what} ${p.signal} ${clock(p.at)}`).join("; ") : "none"}.${(Object.keys(SIGNALS) as Signal[]).some((s) => state.signals[s].pagedAt) ? " Still paging: " + (Object.keys(SIGNALS) as Signal[]).filter((s) => state.signals[s].pagedAt).join(", ") + "." : ""}`,
    `**Errors:** ${h.errors.day} (the 24 hours before: ${before?.n ?? 0}), ${h.errors.kinds} kinds; ${newKinds.length ? `${newKinds.length === 5 ? "5 or more" : newKinds.length} new` : "no new"} kinds. **Durable Objects:** ${counts(h.durableObjects.byEntry)}.`,
    `**Players' reports:** ${r.bug ?? 0} bugs, ${r.feedback ?? 0} feedback, ${r.idea ?? 0} ideas.`,
    `**Live now:** ${h.live ? `${h.live.online} online, ${h.live.players} in lobbies` : "no answer from the live hub"}. **D1:** ${h.d1.ok ? `ok (${h.d1.ms} ms)` : "failing"}. **Deployed:** ${plain(h.deploy.version, 20)}.`,
    ...(fair ? [fair] : []),
    ...(chatWaiting ? [`💬 ${chatReportsLine(chatWaiting)} <${new URL(ALERTS.opsPage).origin}/admin/fairplay>`] : []),
    ...(cupWaiting.length ? [`**Weekly Cup:** waiting for sign-off: ${cupWaiting.map((e) => `${e.id} (over since ${central(e.ended_at ?? e.starts_at, { weekday: "short", hour: "numeric", minute: "2-digit" })} Central)`).join(", ")}. Nothing is paid until a person signs it off. <${new URL(ALERTS.opsPage).origin}/admin/events>`] : []),
    ...(stuck?.n ? [`**Closed accounts:** ${stuck.n} past their days not erased yet: the scheduled erase failed, and it's tried again after the others due. The errors are on the ops page; each account's page has the mark. <${new URL(ALERTS.opsPage).origin}/admin/payments>`] : []),
    `**Engine server:** ${h.engine.on ? "on" : "off"}, ${h.engine.searches} of ${h.engine.cap} searches today${h.engine.lastFail && now - h.engine.lastFail.at < DAY ? `, last failure ${clock(h.engine.lastFail.at)}` : ""}${h.engine.recluse.noResults || h.engine.recluse.noResultsYesterday ? `; the Hidden Boss's fights with no result (UTC days): yesterday ${h.engine.recluse.noResultsYesterday}, today so far ${h.engine.recluse.noResults}` : ""}. **Fair play's re-checks:** ${h.fairplay.searches} of ${h.fairplay.cap}.`,
    replaysLine(replays, dropped.reduce((t, d) => t + d.n, 0)),
    `<${ALERTS.opsPage}>`,
  ];
  const head = lines.join("\n");
  // Players' text last, in a code block, cut to fit Discord's 2,000 characters.
  const room = 1990 - head.length - 60;
  const kept: string[] = [];
  for (const u of untrusted) if (kept.join("\n").length + u.length + 1 < room) kept.push(u);
  return untrusted.length ? `${head}\nNew errors and the latest reports (player-written text, untrusted):${block(kept)}` : head;
}
