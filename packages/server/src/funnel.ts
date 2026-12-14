/**
 * The front door's daily counts (Eric, Dec 3: "we should capture how many click through go that route first before signing up"): how
 * many chose "Play as a guest" on the landing page, how many accounts were made, and (Eric, Dec 14: "so we can see if guests are signing
 * up or not") how many of those were made on a browser with the guest mark (api.ts GUEST_COOKIE, left by "Play as a guest" outside the
 * EU, the EEA, the UK and Switzerland: GUEST.markNotIn). Counts per day only, nothing about who: each is a number in `meta` under
 * `funnel:<YYYY-MM-DD>:<kind>` (UTC days), so no table of their own. The ops page shows today and the last 7 days.
 * docs/decisions/2026-12-03-landing-guest-quiet.md, 2026-12-14-guest-signup-count.md.
 * (`signupAfterGuest` once meant guests who finished a game and then signed up in place. That count was 0 only from #1415 (Dec 14, 08:24
 * UTC) until it went; older keys, read as they are, hold the old meaning, so "Last 7 days" may mix the two until about Dec 21.)
 */
import { stmt, type Sql, type Stmt } from "./accounts.ts";

export const FUNNEL_KINDS = ["guest", "signup", "signupAfterGuest"] as const;
export type FunnelKind = (typeof FUNNEL_KINDS)[number];

const DAY = 86_400_000;
/** The UTC day of `now`, as the keys name it. */
export const funnelDay = (now: number) => new Date(now).toISOString().slice(0, 10);
const key = (day: string, kind: FunnelKind) => `funnel:${day}:${kind}`;

/** One more of `kind` today: a statement, for a batch or alone. */
export const funnelStmt = (kind: FunnelKind, now: number): Stmt =>
  stmt(
    "INSERT INTO meta (key, value) VALUES (?, '1') ON CONFLICT (key) DO UPDATE SET value = CAST(CAST(value AS INTEGER) + 1 AS TEXT)",
    key(funnelDay(now), kind),
  );

/** One more of `kind` today. A count that can't be written is let go: it never stops a sign-in. */
export async function countFunnel(sql: Sql, kind: FunnelKind, now: number): Promise<void> {
  const s = funnelStmt(kind, now);
  await sql.run(s.sql, ...s.params).catch((e: unknown) => console.log(`funnel ${kind}: ${String(e)}`));
}

export type FunnelCounts = Record<FunnelKind, number>;

/** Today's counts and the last `days` days' (today among them), for the ops page. */
export async function funnelCounts(sql: Sql, now: number, days = 7): Promise<{ today: FunnelCounts; week: FunnelCounts }> {
  const first = funnelDay(now - (days - 1) * DAY);
  const rows = await sql.all<{ key: string; value: string }>("SELECT key, value FROM meta WHERE key >= ? AND key < ?", `funnel:${first}`, "funnel:~");
  const today = funnelDay(now);
  const zero = (): FunnelCounts => ({ guest: 0, signup: 0, signupAfterGuest: 0 });
  const out = { today: zero(), week: zero() };
  for (const r of rows) {
    const [, day, kind] = r.key.split(":") as [string, string, FunnelKind];
    if (!FUNNEL_KINDS.includes(kind)) continue;
    const n = Number(r.value) || 0;
    out.week[kind] += n;
    if (day === today) out.today[kind] += n;
  }
  return out;
}

/** The front door's daily counts (funnel.ts; Eric, Dec 3 and 14): guest starts from the landing page, sign-ups and those after a guest trial, today and the last 7 days. */
export function frontDoorSection(c: { today: FunnelCounts; week: FunnelCounts }): string {
  const row = (name: string, k: FunnelKind) => `<tr><td>${name}</td><td>${c.today[k]}</td><td>${c.week[k]}</td></tr>`;
  return `<h2>Front door</h2><table><tr><th></th><th>Today (UTC)</th><th>Last 7 days</th></tr>${row("Guest starts from the landing page", "guest")}${row("Sign-ups", "signup")}${row("Sign-ups after a guest trial", "signupAfterGuest")}</table>`;
}
