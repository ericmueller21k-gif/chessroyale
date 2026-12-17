import { ETCH_TIER_NAMES, ITEM_COLORS, etchingDef, itemName } from "@chessroyale/core";
import { DELETED_ID, DELETED_NAME, type Sql } from "./accounts.ts";
import { cond, firstLeg, ledgerAccount, moveCopiesStatements, newId, opOutcome, requestId, type LedgerAccount } from "./ledger.ts";
import { adminLogRow } from "./purchases.ts";
import { etchingsOn, type EtchingView } from "./scoresheets-store.ts";
import { takeOutOfOpenTrades } from "./trades.ts";

/**
 * Reversing a trade (Dec 17; docs/decisions/2026-12-17-trade-reversal.md). The Handbook and the terms promise that when someone got into an
 * account and traded its items away, "we can put the items back and ban the account that took them". This is the putting back: an admin's
 * action on the Payments tab's trade page (`/admin/payments/trade/<id>`, payments-admin.ts), reached from either account's page there.
 * Banning stays fair play's own button (its case page): the trade page links both sides' cases, and reversing bans nobody.
 *
 * The preview (reversalPlan) lists each copy in the trade, where it is now, and what Reverse does with it. **The rule:** a copy goes back
 * to the account that gave it when the account that got it in this trade still holds it. One that doesn't stays where it is, with why:
 * deleted since (gone for good), with its giver already, with someone else now (a later trade moved it on: reverse that one first, then
 * this one again), or its giver's account deleted. The rest still go back, so a stolen account's owner gets back everything that can
 * come back. Trades move only locker copies (never coins, crates or shop items), so a reversal moves only copies. Etchings go with their
 * copy, as they do in a trade.
 *
 * Reverse (reverseTrade) moves every copy that goes back in one ledger op, as the trade moved them (ledger.ts moveCopiesStatements):
 * `trade-reversal:<trade id>:<request id>`, for each copy a leg out of the account holding it and a leg into its giver's, so the daily
 * ledger check stays clean. Its first leg goes in only if the trade is still done and every copy is still with the account the preview
 * read. So the same form sent twice (a retry, a double press) moves once (the op's key), and a second press from another tab, or a press
 * after something moved, finds the copies moved and moves nothing more (the guard). In the same batch, only if the op applied: worn
 * copies taken off, each copy taken out of any open trade (trades.ts takeOutOfOpenTrades), and the admin's row (who, what moved, why) in
 * payments_log on each account still there. A copy that comes back waits TRADES.receivedDays before it can be traded again, as any
 * traded copy does (the move sets `items.got_at`).
 *
 * **Why is the admins' alone** (Dec 17, the outside review): the admin's typed reason goes in the row's `reason`, never in its `detail`.
 * "Download my data" gives each account what moved and when (`detail`) and never the reason, which may say what the other person told
 * support (the privacy policy: the reasons behind moderators' decisions come from a person, by email). A deleted account's kept row
 * loses it (purchases.ts refundsErase).
 *
 * **A one-sided reversal is said before it's made** (the same review): the page and its confirm count, for each side, the copies it gets
 * back of those it gave (sideTallies), and warn when one side can't get a copy back (deleted, or moved on) while the other still gets
 * its own (oneSided). In a stolen account's trade that is the taker's throwaway going back while the owner's item doesn't.
 */

/** The admin's lines (the trade page's). */
export const REVERSAL_LINES = {
  notFound: "No trade has that id.",
  notDone: (status: string) =>
    `Only a trade that went through can be reversed. ${status === "open" ? "This one is still open." : status === "expired" ? "This one ran out of time." : "This one was canceled."}`,
  nothing: "Nothing can go back: every copy is deleted, with its giver already, or with someone else now.",
  why: "Write why you're reversing it, in at least 5 characters.",
  stale: "Open the trade again and press Reverse there.",
  already: "This reversal went through already. The page shows the trade as it stands now.",
  changed: "Nothing moved, because something changed after the page was read. Look at the trade again.",
  done: (back: number, stayed: number) =>
    `Reversed the trade: ${back === 1 ? "1 copy went" : `${back} copies went`} back to ${back === 1 ? "its giver" : "their givers"}${
      stayed ? `, and ${stayed === 1 ? "1 stayed where it is" : `${stayed} stayed where they are`}` : ""
    }.`,
  /** One side's count: "Ann gets back 1 of 3; 1 is home already; 1 can't come back now." */
  tally: (t: SideTally) =>
    t.gave === 0 ? `${t.side.name} gave nothing.` : `${t.side.name} gets back ${t.back} of ${t.gave}${t.home ? `; ${t.home} is home already` : ""}${t.short ? `; ${t.short} can't come back now` : ""}.`,
  /** The warning before a one-sided reversal: `short` can't get `n` back, and `other` still gets `m`. */
  oneSided: (short: string, n: number, other: string, m: number) =>
    `Check before you reverse: ${short} can't get back ${copies(n)} ${short} gave (deleted, or with someone else now), but ${other} still gets ${copies(m)} back from ${short}.`,
} as const;
const copies = (n: number) => (n === 1 ? "1 copy" : `${n} copies`);

/** What Reverse does with a copy: `back` to its giver; the rest stay where they are (with its giver already, deleted, moved on, no giver). */
export type CopyFate = "back" | "home" | "gone" | "moved" | "noGiver";

export interface ReversalCopy {
  item: string;
  def: string;
  color: string;
  /** Its item's name as the locker shows it (a Smiley Face's expression too), and its color's. */
  name: string;
  colorName: string;
  /** Who gave it in the trade (it goes back to them) and who got it. */
  from: string;
  to: string;
  /** Who holds it now, and their name (null: it's deleted). */
  holder: string | null;
  holderName: string | null;
  fate: CopyFate;
  /** For a copy moved on: the trades that went through after this one with it in them, newest first. */
  later: string[];
  /** Its etchings, as they are now (they go with it). */
  etchings: EtchingView[];
}

export interface ReversalSide {
  id: string;
  name: string;
  /** Deleted (its trades' records name the shared deleted account), closed or banned now. */
  gone: boolean;
  closed: boolean;
  banned: boolean;
}

export interface ReversalPlan {
  trade: { id: string; status: string; version: number; createdAt: number; endedAt: number | null };
  a: ReversalSide;
  b: ReversalSide;
  copies: ReversalCopy[];
  /** Why Reverse is greyed (not done, or nothing can go back), or null. */
  refusal: string | null;
  /** The reversals already made of it: when, by whom, what they did and why (payments_log; one row a reversal). */
  past: { at: number; by: string; detail: string | null; reason: string | null }[];
}

/** One side's count in a reversal: of the copies it gave, how many go back to it now, how many it has already, and how many can't come back now. */
export interface SideTally {
  side: ReversalSide;
  gave: number;
  back: number;
  home: number;
  /** Deleted, with someone else now, or the side's own account deleted. */
  short: number;
}

/** Each side's count (the trade's starter first). */
export function sideTallies(p: Pick<ReversalPlan, "a" | "b" | "copies">): [SideTally, SideTally] {
  const of = (side: ReversalSide): SideTally => {
    const gave = p.copies.filter((c) => c.from === side.id);
    const n = (...fates: CopyFate[]) => gave.filter((c) => fates.includes(c.fate)).length;
    return { side, gave: gave.length, back: n("back"), home: n("home"), short: n("gone", "moved", "noGiver") };
  };
  return [of(p.a), of(p.b)];
}

/**
 * The warnings before a one-sided reversal: a side that can't get back a copy it gave while the other side still gets its own back. In a
 * stolen account's trade that is the owner left short and the taker made whole, so the admin is told before pressing. None: [].
 */
export function oneSided(p: Pick<ReversalPlan, "a" | "b" | "copies">): string[] {
  const [a, b] = sideTallies(p);
  return [
    [a, b],
    [b, a],
  ].flatMap(([short, other]) => (short!.short > 0 && other!.back > 0 ? [REVERSAL_LINES.oneSided(short!.side.name, short!.short, other!.side.name, other!.back)] : []));
}

/** The log row's action, and the start of its detail (how a trade's page finds its reversals). */
export const REVERSE_ACTION = "reverse trade";
const detailStart = (tradeId: string) => `trade ${tradeId}:`;

interface SideRow {
  id: string;
  name: string;
  closed_at: number | null;
  banned: number;
}
const sideOf = (id: string, rows: readonly SideRow[]): ReversalSide => {
  const u = id === DELETED_ID ? undefined : rows.find((r) => r.id === id);
  return u ? { id, name: u.name, gone: false, closed: u.closed_at !== null, banned: u.banned === 1 } : { id, name: DELETED_NAME, gone: true, closed: false, banned: false };
};
const colorName = (id: string) => ITEM_COLORS.find((c) => c.id === id)?.name ?? id;
/** "Santa Hat (Sage)". */
export const copyLabel = (c: Pick<ReversalCopy, "name" | "colorName">) => `${c.name} (${c.colorName})`;
/** "Pawns taken, Silver" for an etching. */
export const etchingLabel = (e: EtchingView) => `${etchingDef(e.etching)?.name ?? e.etching}, ${ETCH_TIER_NAMES[e.tier]}`;

/** The preview of reversing trade `id`: both sides, each copy and what Reverse does with it, and why Reverse is greyed if it is. Null: no such trade. */
export async function reversalPlan(sql: Sql, id: string): Promise<ReversalPlan | null> {
  const t = await sql.first<{ id: string; a: string; b: string; status: string; version: number; created_at: number; ended_at: number | null }>(
    "SELECT id, a, b, status, version, created_at, ended_at FROM trades WHERE id = ?",
    id,
  );
  if (!t) return null;
  const rows = await sql.all<{ item_id: string; from_user: string; def: string; color: string }>("SELECT item_id, from_user, def, color FROM trade_items WHERE trade_id = ? ORDER BY rowid", t.id);
  const ids = JSON.stringify(rows.map((r) => r.item_id));
  const now = await sql.all<{ id: string; user_id: string; seed: number }>("SELECT id, user_id, seed FROM items WHERE id IN (SELECT value FROM json_each(?))", ids);
  const held = new Map(now.map((r) => [r.id, r]));
  const people = [...new Set([t.a, t.b, ...now.map((r) => r.user_id)])];
  const users = await sql.all<SideRow>(
    `SELECT u.id, u.name, u.closed_at, EXISTS (SELECT 1 FROM fairplay_cases c WHERE c.user_id = u.id AND c.status = 'banned') AS banned
     FROM users u WHERE u.id IN (SELECT value FROM json_each(?))`,
    JSON.stringify(people),
  );
  const a = sideOf(t.a, users);
  const b = sideOf(t.b, users);
  const later = await sql.all<{ item_id: string; id: string }>(
    `SELECT ti.item_id, x.id FROM trade_items ti JOIN trades x ON x.id = ti.trade_id
     WHERE ti.item_id IN (SELECT value FROM json_each(?)) AND x.id <> ? AND x.status = 'done' AND x.ended_at >= ? ORDER BY x.ended_at DESC, x.id`,
    ids,
    t.id,
    t.ended_at ?? t.created_at,
  );
  const etchings = await etchingsOn(sql, now.map((r) => r.id));
  const copies = rows.map((r): ReversalCopy => {
    const to = r.from_user === t.a ? t.b : t.a;
    const giver = r.from_user === t.a ? a : b;
    const h = held.get(r.item_id);
    const fate: CopyFate = giver.gone ? "noGiver" : !h ? "gone" : h.user_id === r.from_user ? "home" : h.user_id === to ? "back" : "moved";
    return {
      item: r.item_id,
      def: r.def,
      color: r.color,
      name: itemName({ def: r.def, seed: h?.seed ?? 0 }),
      colorName: colorName(r.color),
      from: r.from_user,
      to,
      holder: h?.user_id ?? null,
      holderName: h ? (users.find((u) => u.id === h.user_id)?.name ?? DELETED_NAME) : null,
      fate,
      later: fate === "moved" ? later.filter((l) => l.item_id === r.item_id).map((l) => l.id) : [],
      etchings: etchings[r.item_id] ?? [],
    };
  });
  const refusal = t.status !== "done" ? REVERSAL_LINES.notDone(t.status) : copies.some((c) => c.fate === "back") ? null : REVERSAL_LINES.nothing;
  // (One reversal writes the same row on both accounts: listed once, by its admin, what it did and its day. Not DISTINCT over the time: a
  // deleted account's kept row keeps only its day and loses its reason (purchases.ts refundsErase), so the two rows would no longer match
  // (the outside review, Dec 17). The time and the reason are the live account's row's. Both accounts' rows are read by `user_id`, the
  // log's index; the shared deleted account's rows too once a side is deleted.)
  const past = await sql.all<{ latest: number; by: string; detail: string | null; why: string | null }>(
    `SELECT MAX(l.at) AS latest, l.by, l.detail, MAX(l.reason) AS why FROM payments_log l
     WHERE l.user_id IN (?, ?) AND l.action = ? AND l.detail LIKE ? ESCAPE '\\'
     GROUP BY l.by, l.detail, l.at - l.at % 86400000 ORDER BY latest DESC`,
    t.a,
    t.b,
    REVERSE_ACTION,
    `${detailStart(t.id).replace(/[\\%_]/g, (c) => `\\${c}`)}%`,
  );
  return {
    trade: { id: t.id, status: t.status, version: t.version, createdAt: t.created_at, endedAt: t.ended_at },
    a,
    b,
    copies,
    refusal,
    past: past.map((r) => ({ at: r.latest, by: r.by, detail: r.detail, reason: r.why })),
  };
}

/** Why a copy stays, short (the log row's detail). */
const STAY_WORDS: Record<Exclude<CopyFate, "back">, string> = { home: "with its giver already", gone: "deleted", moved: "with someone else now", noGiver: "its giver's account deleted" };

/** The admin's reason, as typed: spaces folded, at most 300 characters. Null: shorter than 5. */
export function reversalReason(x: unknown): string | null {
  const r = typeof x === "string" ? x.replace(/\s+/g, " ").trim().slice(0, 300) : "";
  return r.length >= 5 ? r : null;
}

/** A reversal's ledger op: the trade and the form's request id (the page makes a new one each time it's opened). */
export const reversalOpId = (tradeId: string, request: string) => `trade-reversal:${tradeId}:${request}`;

/**
 * Reverse (the trade page's POST, `by` the admin as "admin:<email>"): every copy the preview says goes back, in one op (see the top of this
 * file), with the admin's row on both accounts. `form`: the page's `request` (its request id) and `reason` (why; required, and only
 * admins ever read it: the row's `reason`, not its `detail`). Answers the line the page shows: what moved, or why nothing did.
 */
export async function reverseTrade(sql: Sql, by: string, tradeId: string, form: { request: unknown; reason: unknown }, now: number): Promise<string> {
  const request = requestId(form.request);
  if (!request) return REVERSAL_LINES.stale;
  const reason = reversalReason(form.reason);
  if (!reason) return REVERSAL_LINES.why;
  const opId = reversalOpId(tradeId, request);
  if (await firstLeg(sql, opId)) return REVERSAL_LINES.already;
  const plan = await reversalPlan(sql, tradeId);
  if (!plan) return REVERSAL_LINES.notFound;
  if (plan.refusal) return plan.refusal;
  const back = plan.copies.filter((c) => c.fate === "back");
  const stayed = plan.copies.filter((c) => c.fate !== "back");
  const accounts: LedgerAccount[] = [];
  for (const user of new Set(back.flatMap((c) => [c.from, c.to]))) {
    const la = await ledgerAccount(sql, user);
    if (!la) return REVERSAL_LINES.changed;
    accounts.push(la);
  }
  const detail = `${detailStart(tradeId)} ${back.length} back (${back.map(copyLabel).join(", ")})${
    stayed.length ? `; ${stayed.length} stayed (${stayed.map((c) => `${copyLabel(c)}: ${STAY_WORDS[c.fate as Exclude<CopyFate, "back">]}`).join(", ")})` : ""
  }`;
  const nonce = newId(9);
  const moved = JSON.stringify(back.map((c) => c.item));
  const sides = [plan.a, plan.b].filter((s) => !s.gone);
  await sql.batch(
    moveCopiesStatements(
      {
        id: opId,
        reason: "trade-reversal",
        source: tradeId,
        now,
        when: cond("EXISTS (SELECT 1 FROM trades WHERE id = ? AND status = 'done')", tradeId),
        also: (ours) => [...takeOutOfOpenTrades(moved, tradeId, now, nonce, ours), ...sides.map((s) => adminLogRow(by, s.id, REVERSE_ACTION, detail, now, ours, undefined, reason))],
      },
      accounts,
      back.map((c) => ({ item: c.item, from: c.to, to: c.from })),
      nonce,
    ),
  );
  const outcome = await opOutcome(sql, opId, nonce);
  return outcome === "applied" ? REVERSAL_LINES.done(back.length, stayed.length) : outcome === "replay" ? REVERSAL_LINES.already : REVERSAL_LINES.changed;
}
