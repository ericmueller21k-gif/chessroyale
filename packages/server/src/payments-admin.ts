/**
 * The admins' Payments tab (`/admin/payments`, Dec 2, payments PR 10; the design's section 5, docs/decisions/2026-11-17-payments-design.md;
 * docs/decisions/2026-12-02-payments-admin.md; docs/areas/payments.md): server-rendered, admins only (signed in with an email in
 * ADMIN_EMAILS: the same gate as /admin/fairplay, never the reviewer's token), beside Fair play in the admin pages' tab bar.
 *   - **Lists**, newest first, PAYMENTS.admin.pageRows a page each: refunds, chargebacks (1st, 2nd; the account open, closed or deleted),
 *     holds (the count, until when, Buy taps while held), closures; and the latest actions.
 *   - **Find** an account by its id (or profile link), its email, an order number, or a Stripe id (a checkout session, a payment intent,
 *     a refund or a dispute): its purchases, refunds, chargebacks, hold, closing and the actions taken on it. A deleted account's kept
 *     sale is found by its order number or a Stripe id, and shown alone.
 *   - **Actions**, each a POST from this page only (its origin checked, as fair play's; the session cookie is SameSite=Lax), asked first
 *     (the browser's confirm), then back to the account with what happened. Each is written to payments_log with the admin (who, what,
 *     when, the account) when it changed something, and does nothing a second time: Refund everything (purchases.ts refundEverything:
 *     every purchase in full, counted as one refund toward the hold), Refund in full (one purchase: support's email path), Lift hold,
 *     Reopen (a closed account within PAYMENTS.closed.keepDays days of its closing). A button that doesn't apply shows greyed with why.
 *   - **Undo chargeback** (Dec 25, docs/decisions/2026-12-25-dispute-won.md; purchases.ts undoChargeback): for each purchase marked
 *     disputed, what it would do, with a reason; greyed until Stripe says the bank closed the dispute in our favor (undoRefusal). And
 *     **Take coins**: coins given by mistake taken back, with a reason. Both reasons are the admins' alone (the log's `reason`).
 *   - **Download and Erase** for a closed or banned account (Dec 2, docs/decisions/2026-12-02-closed-accounts.md; beside Reopen, and on
 *     fair play's case page): it can't sign in to Settings, so it emails support for its data. Download gives the file "Download my
 *     data" gives (support emails it to the verified owner); Erase deletes it at once as "Delete account" does (account-data.ts
 *     deleteAccount, an EraseBy: refused if it's no longer closed or banned). Both logged with the admin.
 *   - **Trades** (Dec 17, docs/decisions/2026-12-17-trade-reversal.md): an account's page lists its kept trades, newest first, each with
 *     its page (`/admin/payments/trade/<id>`): both sides (each with their Fair play case, where Ban is), what each gave, where each copy is
 *     now, and Reverse (trade-reversal.ts: every copy its taker still holds goes back to its giver, in one ledger op, logged on both
 *     accounts with the admin and why; greyed with why when nothing can go back). Each side's count is shown and asked first, with a
 *     warning when the reversal is one-sided. Why is the admins' alone: the log's `reason`, shown here, never in a data download.
 *   - **Trade checks** (Dec 25, docs/decisions/2026-12-25-trade-check.md): the accounts that confirmed by an emailed code TRADES.checkListed
 *     times or more in TRADES.checkListDays days, with their trades. A list only.
 */
import { supportCodeDay } from "./support-code.ts";
import { PAYMENTS, PLAYER_AGE, TRADES, heldAt, itemColorName, itemDef } from "@chessroyale/core";
import { accountDownload, deleteAccount, type EraseBy } from "./account-data.ts";
import { DELETED_ID, DELETED_NAME, cleanEmail, d1Sql, ensureSchema, getUser, identityHashes, type Sql, type Stmt, type User } from "./accounts.ts";
import { liveHub } from "./live-hub.ts";
import { adminPage, adminSession, esc, staleAdmin, when, type AdminEnv } from "./admin.ts";
import { PAST_KEEP, keptDays } from "./closings.ts";
import { cond, firstLeg, keyFor, ledgerAccount, newId, opKeys, requestId } from "./ledger.ts";
import { nameOwner } from "./names.ts";
import { PAY_ADMIN_LINES, adminLogRow, applySpend, claimPurchase, claimable, cleanOrder, coinSplit, findOrder, orderNumber, refundEverything, standInRefund, undoChargeback, undoPlan, type Claim, type SendRefund, type UndoPlan } from "./purchases.ts";
import type { AskDisputes } from "./stripe.ts";
import { checkedAccounts } from "./trade-check.ts";
import { REVERSAL_LINES, REVERSE_ACTION, copyLabel, etchingLabel, oneSided, reversalPlan, reversalReason, reverseTrade, sideTallies, type ReversalCopy, type ReversalSide } from "./trade-reversal.ts";
import { isSignedIn } from "./signed-in.ts";

const DAY = 86_400_000;
const ROWS = PAYMENTS.admin.pageRows;
const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const notFound = () => new Response("Not found", { status: 404, headers: { "content-type": "text/plain", "cache-control": "no-store" } });
const usd = (cents: number) => `$${(cents / 100).toFixed(2)}`;
const num = (n: number) => n.toLocaleString("en-US");
const day = (t: number) => new Date(t).toISOString().slice(0, 10);
const plural = (n: number, one: string, many = `${one}s`) => `${num(n)} ${n === 1 ? one : many}`;
const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : (["th", "st", "nd", "rd"][n % 10] ?? "th")}`;

/** The tab's own lines (admins read them). */
export const PAY_LINES = {
  noMatch: (q: string) => `Nothing matches "${q}". Try an account id, an email, an order number or a Stripe id.`,
  noOrder: "No purchase has that order number.",
  nothing: PAY_ADMIN_LINES.nothing,
  notThis: "That order isn't this account's.",
  notHeld: "This account isn't held.",
  notClosed: "This account isn't closed.",
  pastKeep: (closedAt: number, days: number) => `Closed on ${day(closedAt)}: ${days} days have passed, so it can't be reopened.`,
  deleted: "A deleted account's kept sales are refunded one at a time with Refund in full. It has no hold and can't be reopened.",
  countedBefore: "It doesn't count toward the hold: an earlier Refund everything of the same purchases counted.",
  deletedMeanwhile: "The account was deleted while the refunds went through, so nothing counts toward a hold.",
  unknown: "Choose an action on this page.",
  dataOpen: "Only for a closed or banned account, which can't sign in. An open account downloads and deletes its own data in Settings.",
  dataGone: "The account was deleted: nothing of it is left to download or erase.",
  codeBanned: "A banned account shows no code. Its player writes with their username: ask something only they would know.",
  codeWrong: "That isn't this account's support code, or it's too old.",
  codeRight: (at: number) => `That's this account's support code, shown on ${day(at)}.`,
  codeMeans: "It only shows someone can sign in to it: ask something else only the player would know before sending data to a new address.",
  eraseChanged: "Nothing was erased: the account is no longer closed or banned.",
  why: "Write why, in at least 5 characters.",
  notDisputed: "This purchase isn't charged back now, so there's nothing to undo.",
  noAnswer: "Stripe didn't say how the dispute ended. Open the page again in a moment.",
  stillOpen: "The bank hasn't decided yet. This works once it closes the dispute in our favor.",
  lost: "The bank decided for the buyer and has the money, so the coins stay taken.",
  noneWon: "Stripe shows no dispute of this payment that closed in our favor.",
  undoChanged: "Nothing was undone, because something changed after the page was read. Look at it again.",
  badCoins: "Type how many coins to take, 1 or more.",
  stale: "Open the account's page again and press Take coins there.",
  tookAlready: "Those coins were taken already.",
  tooFew: (has: number, n: number) => `Nothing was taken. The account has ${num(has)} coins, so taking ${num(n)} would put it below zero.`,
  eraseFailed: "Nothing was erased: the erase failed twice. Try again; the error is in the Worker's logs.",
} as const;

// ---------------- The actions ----------------

/**
 * Refund in full (support's email path, by the order number a player emailed: the tab's button on each purchase, and POST
 * /api/admin/payments/refund): purchases.ts claimRefund's rule, logged. `account`: the page's account, which the order must be (the
 * shared deleted account for a kept sale); none from the JSON route. Answers the claim.
 */
export async function refundOrder(sql: Sql, by: string, typed: string, now: number, send: SendRefund = standInRefund, account?: string): Promise<Claim> {
  const found = await findOrder(sql, typed);
  if (!found) return { ok: false, message: PAY_LINES.noOrder };
  if (account !== undefined && found.userId !== account) return { ok: false, message: PAY_LINES.notThis };
  // (Its log row goes in the claim's own batch, as pending, so a request cut off while the money is sent still names the admin; then sent.)
  const opId = `full:${newId(9)}`;
  const detail = (c: { coins: number; cents: number }, sent: boolean) => `order ${cleanOrder(typed)}: ${plural(c.coins, "coin")} taken back, ${usd(c.cents)} before tax, ${sent ? "sent" : "pending"}`;
  // (One deleted between findOrder and the claim: the row is the deleted account's, with the day and no op_id, so it stays pending.)
  const r = await claimPurchase(sql, found.sessionId, now, send, (ours, c) => [adminLogRow(by, found.userId, "refund in full", detail(c, false), now, ours, cond("?", opId))]);
  if (r.ok && r.sent) await sql.run("UPDATE payments_log SET detail = ? WHERE op_id = ?", detail(r, true), opId);
  return r;
}

/**
 * Refund everything on an account (purchases.ts refundEverything, which writes its log row with the admin in its first refund's batch),
 * then what it did in that row: answers what happened, as the page says it.
 */
export async function refundAll(sql: Sql, by: string, userId: string, now: number, send: SendRefund = standInRefund): Promise<string> {
  if (userId === DELETED_ID) return PAY_LINES.deleted;
  const r = await refundEverything(sql, userId, by, now, send);
  if (!r.ok) return r.message;
  const missed = await Promise.all(r.missed.map(async (m) => `${await orderNumber(m.session)}: ${m.message}`));
  const missedLine = missed.length ? ` Not refunded: ${missed.join(" ")}` : "";
  if (!r.purchases) return `Nothing was refunded.${missedLine}`;
  const what = `${plural(r.purchases, "purchase")}: ${plural(r.coins, "coin")} taken back and ${usd(r.cents)} before tax (${num(r.sent)} sent, ${num(r.purchases - r.sent)} pending)`;
  // (Deleted meanwhile: its row is the deleted account's, without an op_id to find it by, so it says it started.)
  if (r.logId) await sql.run("UPDATE payments_log SET detail = ? WHERE op_id = ?", `${what}.${r.counted ? "" : ` ${PAY_LINES.countedBefore}`}${missedLine}`, r.logId);
  return `Refunded ${what}. ${r.gone ? PAY_LINES.deletedMeanwhile : r.counted ? "It counts as one refund toward the hold." : PAY_LINES.countedBefore}${missedLine}`;
}

/**
 * Lift hold: the account's hold ends now (`hold_until` = now, so the Holds list still shows it, as ended). The count stays (all time), so
 * the next refund or chargeback starts a new hold. Only while held, guarded on the hold as read, with its log row in the same batch.
 */
export async function liftHold(sql: Sql, by: string, userId: string, now: number): Promise<string> {
  const u = await sql.first<{ hold_until: number | null; refund_count: number; held_taps: number }>("SELECT hold_until, refund_count, held_taps FROM users WHERE id = ?", userId);
  if (!u || !heldAt(u.hold_until, now)) return PAY_LINES.notHeld;
  const guard = ["id = ? AND hold_until = ? AND hold_until > ?", userId, u.hold_until, now] as const;
  const detail = `held until ${day(u.hold_until!)}; ${plural(u.refund_count, "refund or chargeback", "refunds and chargebacks")} counted; ${plural(u.held_taps, "Buy tap")} while held`;
  await sql.batch([
    adminLogRow(by, userId, "lift hold", detail, now, cond(`EXISTS (SELECT 1 FROM users WHERE ${guard[0]})`, ...guard.slice(1))),
    stmt(`UPDATE users SET hold_until = ? WHERE ${guard[0]}`, now, ...guard.slice(1)),
  ]);
  const done = await sql.first("SELECT 1 AS ok FROM payments_log WHERE user_id = ? AND action = 'lift hold' AND at = ? AND by = ?", userId, now, by);
  return done
    ? `Hold lifted (it ran until ${when(u.hold_until)} UTC). The count stays at ${num(u.refund_count)}, so their next refund or chargeback starts a new hold.`
    : PAY_LINES.notHeld;
}

/**
 * Why a chargeback can't be undone now, by its payment's disputes as Stripe has them (null: Stripe didn't answer), or null: it can. Only
 * once one closed won and none is open or lost: until then the bank holds the money, so coins given back would be coins nobody paid for.
 * An inquiry (`warning_…`) or a prevented dispute took no coins here, so it doesn't stand in the way.
 */
export function undoRefusal(disputes: { status: string }[] | null): string | null {
  if (!disputes) return PAY_LINES.noAnswer;
  const real = disputes.map((d) => d.status).filter((s) => s !== "prevented" && !s.startsWith("warning_"));
  if (real.includes("lost")) return PAY_LINES.lost;
  if (real.some((s) => s !== "won")) return PAY_LINES.stillOpen;
  return real.length ? null : PAY_LINES.noneWon;
}

const chargebacksCounted = (n: number) => plural(n, "chargeback");
/** What Undo chargeback does, a sentence each: the page's preview and its confirm. */
function undoSays(p: UndoPlan, name: string, now: number): string[] {
  const { was, then } = p;
  const out: string[] = [];
  if (!was || !then) out.push(p.took ? `The account was deleted, so its ${num(p.took)} coins can't go back and nothing is taken off its count. Only the records change. If the buyer signed up again, the new account keeps the count and any debt this chargeback left.` : "It took no coins and counts for no account, so only the records change.");
  else {
    if (p.coins) out.push(`${name} gets back ${p.coins === p.took ? `the ${num(p.took)} coins it took` : `${num(p.coins)} of the ${num(p.took)} coins it took`}, so the balance goes from ${num(was.coins)} to ${num(then.coins)}.`);
    else if (!p.took) out.push("It took no coins, so none go back.");
    if (p.sinceCents) out.push(`${usd(p.sinceCents)} was sent back by hand since, so ${p.coins ? "the other" : "the"} ${num(p.took - p.coins)} coins stay taken.`);
    out.push(
      p.counted
        ? `It no longer counts: ${chargebacksCounted(was.chargebacks)} becomes ${num(then.chargebacks)}, and ${plural(was.refund_count, "refund or chargeback", "refunds and chargebacks")} becomes ${num(then.refund_count)}.`
        : "It didn't count, so the counts stay as they are.",
    );
    if (then.hold_until !== was.hold_until) out.push(then.hold_until! > now ? `The hold ends on ${day(then.hold_until!)} instead of ${day(was.hold_until!)}, as it did before this chargeback.` : "The hold ends now.");
    if (was.closed_at !== null) out.push(then.closed_at === null ? "The account is no longer closed." : p.tooLate ? "The account stays closed: its days to reopen have passed." : "The account stays closed.");
  }
  for (const o of p.owed) out.push(`The refund of ${usd(o.cents)} before tax that the dispute stopped is sent to the buyer now.`);
  out.push(`The purchase is marked ${p.status.replace("_", " ")} again.`);
  return out;
}
/** What it did, for the log: days only, never a time of day. */
function undoDetail(p: UndoPlan, order: string, now: number): string {
  const { was, then } = p;
  const parts = [was ? `${plural(p.coins, "coin")} given back${p.coins < p.took ? ` of ${num(p.took)}` : ""}` : "the account was deleted, so no coins went back"];
  if (p.counted && then) parts.push(`${chargebacksCounted(then.chargebacks)} and ${plural(then.refund_count, "refund or chargeback", "refunds and chargebacks")} counted now`);
  if (was && then && then.hold_until !== was.hold_until) parts.push(then.hold_until! > now ? `the hold ends ${day(then.hold_until!)}` : "the hold ended");
  if (was?.closed_at != null) parts.push(then!.closed_at === null ? "the account reopened" : "the account stays closed");
  if (p.owed.length) parts.push(`${plural(p.owed.length, "refund")} the dispute stopped, to be sent (${usd(p.owed.reduce((n, o) => n + o.cents, 0))} before tax)`);
  return `order ${order}: ${parts.join("; ")}`;
}

/**
 * Undo chargeback (the page's POST): the order must be this account's, Stripe must say now that its dispute closed in our favor
 * (undoRefusal), and a reason is required. Then purchases.ts undoChargeback, once. Answers what happened, as the page says it.
 */
export async function undoOrder(sql: Sql, by: string, account: string, typed: string, why: unknown, now: number, ask: AskDisputes, send: SendRefund = standInRefund): Promise<string> {
  const found = await findOrder(sql, typed);
  if (!found) return PAY_LINES.noOrder;
  if (found.userId !== account) return PAY_LINES.notThis;
  const reason = reversalReason(why);
  if (!reason) return PAY_LINES.why;
  if (!(await undoPlan(sql, found.sessionId, now))) return PAY_LINES.notDisputed;
  const refusal = undoRefusal(found.paymentIntent ? await ask(found.paymentIntent) : null);
  if (refusal) return refusal;
  const order = cleanOrder(typed)!;
  const done = await undoChargeback(sql, found.sessionId, by, (p) => undoDetail(p, order, now), reason, now, send);
  if (!done) return PAY_LINES.notDisputed;
  if (done === "changed") return PAY_LINES.undoChanged;
  const unsent = done.plan.owed.length - done.sent;
  return `Undid the chargeback of ${undoDetail(done.plan, order, now)}.${unsent ? ` ${plural(unsent, "refund")} didn't go: check it in Stripe.` : done.sent ? ` ${plural(done.sent, "refund")} sent.` : ""}`;
}

/**
 * Take coins (Dec 25): `coins` given to an account by mistake taken back, with a reason, once per form (`request`). It spends as any spend
 * does, earned coins first, so it takes exactly that many or, when the account has fewer, none.
 */
export async function takeCoins(sql: Sql, by: string, userId: string, form: { request: unknown; coins: unknown; reason: unknown }, now: number): Promise<string> {
  const request = requestId(form.request);
  if (!request) return PAY_LINES.stale;
  const n = /^[0-9]{1,9}$/.test(String(form.coins ?? "").trim()) ? Number(form.coins) : 0;
  if (n < 1) return PAY_LINES.badCoins;
  const reason = reversalReason(form.reason);
  if (!reason) return PAY_LINES.why;
  const me = userId === DELETED_ID ? null : await ledgerAccount(sql, userId);
  if (!me) return PAY_LINES.dataGone;
  const id = keyFor(opKeys.request("admin-take", request), me);
  if (await firstLeg(sql, id)) return PAY_LINES.tookAlready;
  const done = await applySpend(sql, me, n, (spend) => ({
    id,
    reason: "admin-take",
    now,
    when: spend.when,
    legs: spend.legs,
    also: (ours) => [adminLogRow(by, userId, "take coins", `${plural(n, "coin")} taken`, now, ours, undefined, reason)],
  }));
  if (done === "short") return PAY_LINES.tooFew((await coinSplit(sql, userId)).coins, n);
  return done === "applied" ? `Took ${plural(n, "coin")}. The account has ${num((await coinSplit(sql, userId)).coins)} now.` : done === "replay" ? PAY_LINES.tookAlready : PAY_LINES.undoChanged;
}

/** Why a closed account can't be reopened now (not closed; or closed its days ago: closings.ts), or null: it can. */
export function reopenRefusal(closedAt: number | null, reason: string | null, now: number): string | null {
  if (closedAt === null) return PAY_LINES.notClosed;
  return now >= closedAt + keptDays(reason) * DAY ? PAY_LINES.pastKeep(closedAt, keptDays(reason)) : null;
}

const closedForAge = (reason: string | null) => keptDays(reason) === PLAYER_AGE.closedDays;
/** A closing as the log keeps it: its day and why. One for its player's age says only the day, as the log outlasts the closing. */
const closedNote = (at: number, reason: string | null) => `closed ${day(at)}${closedForAge(reason) ? "" : ` (${reason ?? "no reason recorded"})`}`;

/**
 * Reopen a closed account (the design's section 4 and call 5: within its days, closings.ts): `closed_at` and `closed_reason` cleared, so it signs in
 * again (closedSignIn and userFromToken read only an open account). Its chargebacks stay counted, so another one closes it again, and a
 * hold stays until lifted. The write alone decides, with its log row in the same batch: the closing as read, and less than
 * its days ago (no check of the window before it, so the tests of day 90 test the write's own guard; PR 10's review,
 * nit 6). One closed for its player's age (Dec 24) kept no answer (closeForAge), so the next Buy asks again. Refused: reopenRefusal says why.
 */
export async function reopen(sql: Sql, by: string, userId: string, now: number): Promise<string> {
  const u = await sql.first<{ closed_at: number | null; closed_reason: string | null; email: string | null; google_sub: string | null }>(
    "SELECT closed_at, closed_reason, email, google_sub FROM users WHERE id = ?",
    userId,
  );
  if (!u || u.closed_at === null) return PAY_LINES.notClosed;
  const guard = [`id = ? AND closed_at = ? AND NOT (${PAST_KEEP})`, userId, u.closed_at, now] as const;
  const reopening = cond(`EXISTS (SELECT 1 FROM users WHERE ${guard[0]})`, ...guard.slice(1));
  const forAge = closedForAge(u.closed_reason);
  await sql.batch([
    adminLogRow(by, userId, "reopen", closedNote(u.closed_at, u.closed_reason), now, reopening),
    // (Its email and Google id may buy again: the bar its closing wrote goes with it (purchases.ts closedIdentityRows). The same
    // mailbox's bar from another closed account goes too: Reopen says this person may buy.)
    ...(await identityHashes(u)).map(([kind, hash]) => stmt(`DELETE FROM closed_identities WHERE kind = ? AND hash = ? AND ${reopening.sql}`, kind, hash, ...reopening.params)),
    stmt(`UPDATE users SET closed_at = NULL, closed_reason = NULL WHERE ${guard[0]}`, ...guard.slice(1)),
  ]);
  const done = await sql.first("SELECT 1 AS ok FROM payments_log WHERE user_id = ? AND action = 'reopen' AND at = ? AND by = ?", userId, now, by);
  const then = forAge ? "Its player is asked their birth month and year again at the next Buy." : "Its chargebacks stay counted, so another one closes it again.";
  return done ? `Reopened: the account can sign in again. ${then}` : (reopenRefusal(u.closed_at, u.closed_reason, now) ?? PAY_LINES.notClosed);
}

// ---------------- A closed or banned account's data ----------------

/** What Download and Erase go by: the account (null: deleted), closed when and why, and whether fair play banned it. */
interface DataState {
  user: User | null;
  closedAt: number | null;
  closedReason: string | null;
  banned: boolean;
}

async function dataState(sql: Sql, userId: string): Promise<DataState> {
  const user = userId === DELETED_ID ? null : await getUser(sql, userId);
  if (!user) return { user: null, closedAt: null, closedReason: null, banned: false };
  const row = await sql.first<{ closed_at: number | null; closed_reason: string | null; banned: number }>(
    "SELECT closed_at, closed_reason, EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ?1 AND status = 'banned') AS banned FROM users WHERE id = ?1",
    userId,
  );
  return { user, closedAt: row?.closed_at ?? null, closedReason: row?.closed_reason ?? null, banned: row?.banned === 1 };
}

/** Why Download and Erase don't apply (shown greyed with it), or null: a closed or banned account. */
export function dataRefusal(s: Pick<DataState, "user" | "closedAt" | "banned">): string | null {
  if (!s.user) return PAY_LINES.dataGone;
  return s.closedAt === null && !s.banned ? PAY_LINES.dataOpen : null;
}

/**
 * Download for a closed or banned account: the file "Download my data" gives (account-data.ts accountDownload; `hub`: the live hub's
 * part, its global chat lines), for support to email to the account's verified owner. Logged with the admin (it changes nothing, but it
 * hands out everything kept about a person), so the owner's next download shows it too. Answers the file, or why not.
 */
export async function adminDownload(
  sql: Sql,
  by: string,
  userId: string,
  now: number,
  hub?: (id: string) => Promise<Record<string, unknown>>,
): Promise<{ file: Record<string, unknown> } | { message: string }> {
  const s = await dataState(sql, userId);
  const why = dataRefusal(s);
  if (why) return { message: why };
  const was = s.closedAt !== null ? `closed ${day(s.closedAt)}` : "banned";
  await sql.batch([adminLogRow(by, userId, "download", `the account's data (${was}), for its owner`, now, cond("1"))]);
  const extra = hub ? await hub(userId).catch((e: unknown) => void console.error(`download: the live hub's part is missing (${String(e)})`)) : undefined;
  return { file: await accountDownload(sql, s.user!, now, extra ?? {}) };
}

/**
 * Erase a closed or banned account now (the same path as "Delete account": account-data.ts deleteAccount, an EraseBy whose guard is
 * "still closed or banned", with its payments_log row in the same batch). A banned one keeps fair play's file while the ban stands, as
 * Delete account keeps it; sales records stay, naming nobody. `forget`: the live hub forgets it (chat lines, presence). Answers what
 * happened, and whether it was erased.
 */
export async function eraseAccount(sql: Sql, by: string, userId: string, now: number, forget?: (id: string) => Promise<unknown>): Promise<{ erased: boolean; keptFairPlay: boolean; message: string }> {
  const forgetIt = () => forget?.(userId)?.catch((e: unknown) => console.error(`account erased, but the live hub kept its chat lines and presence (${String(e)})`));
  // (Read, then the batch, whose guard refuses it if the account changed since: read again and tried once more, as a spend is.)
  for (let attempt = 0; ; attempt++) {
    const s = await dataState(sql, userId);
    const why = dataRefusal(s);
    // (Gone after a refused or lost batch: erased by it (its answer lost), another press or the schedule; the live hub forgets it anyway.)
    if (attempt && !s.user) await forgetIt();
    if (why) return { erased: false, keptFairPlay: false, message: attempt && s.user ? PAY_LINES.eraseChanged : why };
    const was = [s.closedAt !== null ? closedNote(s.closedAt, s.closedReason) : "", s.banned ? "banned" : ""].filter(Boolean).join(", ");
    const erasedBy: EraseBy = {
      by,
      why: "an admin erased the account",
      guard: cond("closed_at IS NOT NULL OR EXISTS (SELECT 1 FROM fairplay_cases WHERE user_id = ? AND status = 'banned')", userId),
      action: "erase",
      detail: `${was}: erased at once, as Delete account erases it`,
    };
    let kept: boolean;
    try {
      kept = (await deleteAccount(sql, s.user!, now, { erasedBy })).keptFairPlay;
    } catch (e) {
      // (Refused by its guard: reopened, the ban lifted, erased by another press or the schedule, or its case changed meanwhile. A
      // second refusal: why, if the account changed again; else it failed, and the error is logged.)
      if (!attempt) continue;
      const again = await dataState(sql, userId);
      if (!again.user) await forgetIt();
      if (dataRefusal(again)) return { erased: false, keptFairPlay: false, message: again.user ? PAY_LINES.eraseChanged : PAY_LINES.dataGone };
      console.error(`admin erase: refused twice, the account still closed or banned (${String(e)})`);
      return { erased: false, keptFairPlay: false, message: PAY_LINES.eraseFailed };
    }
    await forgetIt();
    const fair = kept ? " Fair play's file on it stays (its case, log, hashed identities and device markers)." : "";
    // (No name: the note goes into the page's address, so the browser's history and the Worker's request logs: the review of #1154, nit 2.)
    return { erased: true, keptFairPlay: kept, message: `Erased the account, as Delete account erases it. Its sales records stay, naming nobody.${fair}` };
  }
}

/**
 * Download and Erase as the pages show them (the Payments tab's account page, beside Reopen, and fair play's case page): each asked
 * first, greyed with why when the account isn't closed or banned. `from`: the page, so Erase goes back to it.
 */
export async function dataActions(sql: Sql, userId: string, from: "payments" | "fairplay"): Promise<string> {
  const s = await dataState(sql, userId);
  const why = dataRefusal(s);
  const noCode = codeRefusal(s);
  const name = s.user?.name ?? DELETED_NAME;
  const back = `<input type="hidden" name="from" value="${from}">`;
  const keeps = s.banned ? " Fair play's file on it stays while the ban stands." : "";
  return `${action(
    userId,
    "download",
    "Download data",
    "",
    why,
    `Download everything kept about ${name}? It's the file Download my data gives. Support emails it only to the account's verified owner. The download is logged with your name.`,
    "The file Download my data gives, for support to email to the account's verified owner.",
    back,
  )}
${action(
  userId,
  "erase",
  "Erase",
  "ban",
  why,
  `Erase ${name}'s account now? Everything is erased as Delete account erases it${s.closedAt !== null ? ", and it can't be reopened" : ""}. Sales records stay, naming nobody.${keeps}`,
  `Erases it now, as Delete account does.${s.closedAt !== null ? " It can't be reopened after." : ""}${keeps}`,
  back,
)}
<form class="row" method="post" action="/admin/payments/account/${esc(userId)}" autocomplete="off"><input type="hidden" name="action" value="support-code">${back}<button disabled hidden></button><input type="text" name="code" placeholder="Support code" aria-label="Support code" required maxlength="20"${noCode ? " disabled" : ""}><button${noCode ? " disabled" : ""}>Check</button><span class="muted">${esc(noCode ?? PAY_LINES.codeMeans)}</span></form>`;
}

/** Why there's no support code to check for an account, or null: only a closed one shows its player a code. */
const codeRefusal = (s: Awaited<ReturnType<typeof dataState>>): string | null => dataRefusal(s) ?? (s.closedAt === null ? PAY_LINES.codeBanned : null);

/** Checks a support code for the account open on the page (support-code.ts): whether it's right, and the day it was shown. Never logged. */
export async function checkSupportCode(sql: Sql, env: Parameters<typeof supportCodeDay>[0], userId: string, typed: string, now: number): Promise<string> {
  const s = await dataState(sql, userId);
  const why = codeRefusal(s);
  if (why) return why;
  const shown = await supportCodeDay(env, s.user!, typed, now);
  return shown === null ? PAY_LINES.codeWrong : `${PAY_LINES.codeRight(shown)} ${PAY_LINES.codeMeans}`;
}

// ---------------- Find ----------------

/**
 * The account a search names, and the purchase when it named one (an order number, a checkout session, a payment intent, or a refund's
 * or dispute's Stripe id): first as an order number, then a Stripe id, then an email, then an account id (or the last part of a profile
 * link). Null: nothing matches.
 */
export async function findAccount(sql: Sql, typed: string): Promise<{ id: string; order: string | null } | null> {
  const q = typed.trim().slice(0, 300);
  if (!q) return null;
  if (cleanOrder(q)) {
    const o = await findOrder(sql, q);
    if (o) return { id: o.userId, order: cleanOrder(q) };
  }
  const sale =
    (await sql.first<{ user_id: string; session_id: string }>("SELECT user_id, session_id FROM purchases WHERE session_id = ?1 OR payment_intent = ?1 LIMIT 1", q)) ??
    (await sql.first<{ user_id: string; session_id: string }>("SELECT p.user_id, p.session_id FROM refunds r JOIN purchases p ON p.session_id = r.session_id WHERE r.stripe_ref = ? LIMIT 1", q));
  if (sale) return { id: sale.user_id, order: await orderNumber(sale.session_id) };
  const email = cleanEmail(q);
  if (email) {
    const u = await sql.first<{ id: string }>("SELECT id FROM users WHERE email = ?", email);
    return u ? { id: u.id, order: null } : null;
  }
  const id = q.split(/[/?#]/).filter(Boolean).at(-1) ?? "";
  // (A username, Dec 24: an account may have no email to be found by.)
  const named = async () => {
    const owner = await nameOwner(sql, q);
    return owner ? { id: owner, order: null } : null;
  };
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id) || id === DELETED_ID) return named();
  const known = await sql.first("SELECT 1 AS ok FROM users WHERE id = ?1 UNION ALL SELECT 1 FROM purchases WHERE user_id = ?1 LIMIT 1", id);
  return known ? { id, order: null } : named();
}

// ---------------- The lists ----------------

interface RefundRow {
  session_id: string;
  user_id: string;
  kind: string;
  cents: number;
  coins: number;
  status: string;
  comment: string | null;
  created_at: number;
  pack: string | null;
  name: string | null;
}
interface ChargebackRow {
  session_id: string;
  user_id: string;
  cents: number;
  coins: number;
  status: string;
  created_at: number;
  name: string | null;
  closed_at: number | null;
  nth: number | null;
}
interface HoldRow {
  id: string;
  name: string;
  refund_count: number;
  hold_until: number;
  held_taps: number;
}
interface ClosureRow {
  id: string;
  name: string;
  closed_at: number;
  closed_reason: string | null;
}
interface LogRow {
  at: number;
  by: string;
  user_id: string;
  action: string;
  detail: string | null;
  /** The admin's own words for why (a trade's reversal): shown to admins here, never in a data download. */
  reason: string | null;
  name: string | null;
}

/** A page of a list, newest first: `ROWS + 1` read, so the page knows whether there's an older one. */
const page = (n: number) => [ROWS + 1, (n - 1) * ROWS] as const;

const refundList = (sql: Sql, n: number) =>
  sql.all<RefundRow>(
    `SELECT r.session_id, r.user_id, r.kind, r.cents, r.coins, r.status, r.comment, r.created_at, p.pack, u.name FROM refunds r
     LEFT JOIN purchases p ON p.session_id = r.session_id LEFT JOIN users u ON u.id = r.user_id
     WHERE r.kind != 'chargeback' ORDER BY r.created_at DESC, r.op_id DESC LIMIT ? OFFSET ?`,
    ...page(n),
  );
/** SQL on a refunds row `r`: a chargeback that counts now (`counted`; a row from before it was kept: one that took coins), not undone. */
const COUNTS = (r: string) => `(${r}.status != 'won' AND COALESCE(${r}.counted, ${r}.coins > 0))`;
/**
 * Chargebacks, each with which of its account's it was (`nth`: 1st, 2nd; among those that count: not a dispute on a purchase refunded in
 * full or never credited, nor one undone), and the account's state now.
 */
const chargebackList = (sql: Sql, n: number) =>
  sql.all<ChargebackRow>(
    `SELECT r.session_id, r.user_id, r.cents, r.coins, r.status, r.created_at, u.name, u.closed_at,
       CASE WHEN ${COUNTS("r")} THEN (SELECT COUNT(*) FROM refunds c WHERE c.user_id = r.user_id AND c.kind = 'chargeback' AND ${COUNTS("c")}
         AND (c.created_at < r.created_at OR (c.created_at = r.created_at AND c.op_id <= r.op_id))) END AS nth
     FROM refunds r LEFT JOIN users u ON u.id = r.user_id WHERE r.kind = 'chargeback' ORDER BY r.created_at DESC, r.op_id DESC LIMIT ? OFFSET ?`,
    ...page(n),
  );
/** Accounts ever held (an ended or lifted hold too), the latest end first: the ones held now come first. */
const holdList = (sql: Sql, n: number) =>
  sql.all<HoldRow>("SELECT id, name, refund_count, hold_until, held_taps FROM users WHERE hold_until IS NOT NULL ORDER BY hold_until DESC, id LIMIT ? OFFSET ?", ...page(n));
const closureList = (sql: Sql, n: number) =>
  sql.all<ClosureRow>("SELECT id, name, closed_at, closed_reason FROM users WHERE closed_at IS NOT NULL ORDER BY closed_at DESC, id LIMIT ? OFFSET ?", ...page(n));
const recentActions = (sql: Sql) =>
  sql.all<LogRow>("SELECT l.at, l.by, l.user_id, l.action, l.detail, l.reason, u.name FROM payments_log l LEFT JOIN users u ON u.id = l.user_id ORDER BY l.at DESC, l.id DESC LIMIT 20");

const KINDS: Record<string, string> = { coins: "player's Refund", claim: "support", dashboard: "Stripe Dashboard" };
const accountLink = (id: string, name: string | null, order?: string) =>
  id === DELETED_ID || name === null
    ? `${esc(DELETED_NAME)}${order ? ` · <a href="/admin/payments/find?q=${esc(order)}">sale</a>` : ""}`
    : `<a href="/admin/payments/account/${esc(id)}">${esc(name)}</a>`;
const table = (head: string[], rows: string[], empty: string) =>
  `<div class="card scroll"><table><tr>${head.map((h) => `<th>${h}</th>`).join("")}</tr>${rows.length ? rows.join("") : `<tr><td colspan="${head.length}" class="muted">${esc(empty)}</td></tr>`}</table></div>`;

/** Newer and Older for one list, each greyed when there's none (nothing hidden); the other lists' pages kept. */
function pager(url: URL, key: string, n: number, more: boolean): string {
  const at = (p: number) => {
    const u = new URLSearchParams(url.searchParams);
    u.delete("note");
    if (p > 1) u.set(key, String(p));
    else u.delete(key);
    const s = u.toString();
    return `/admin/payments${s ? `?${s}` : ""}#${key}`;
  };
  const link = (ok: boolean, p: number, label: string) => (ok ? `<a href="${at(p)}">${label}</a>` : `<span class="muted">${label}</span>`);
  return `<p class="muted">${link(n > 1, n - 1, "← Newer")} · page ${n} · ${link(more, n + 1, "Older →")}</p>`;
}

async function listPage(sql: Sql, url: URL, by: string, now: number): Promise<string> {
  const pg = (k: string) => Math.max(1, Math.min(10_000, Number.parseInt(url.searchParams.get(k) ?? "1", 10) || 1));
  const [rp, cp, hp, xp, tp] = [pg("refunds"), pg("chargebacks"), pg("holds"), pg("closures"), pg("checks")];
  const [refunds, chargebacks, holds, closures, checks, log] = await Promise.all([
    refundList(sql, rp),
    chargebackList(sql, cp),
    holdList(sql, hp),
    closureList(sql, xp),
    checkedAccounts(sql, now, ...page(tp)),
    recentActions(sql),
  ]);
  const shown = <T>(rows: T[]) => rows.slice(0, ROWS);
  const orders = new Map<string, string>();
  for (const r of [...refunds, ...chargebacks]) if (!orders.has(r.session_id)) orders.set(r.session_id, await orderNumber(r.session_id));
  const note = url.searchParams.get("note");
  const refundRows = shown(refunds).map(
    (r) =>
      `<tr><td>${when(r.created_at)}</td><td>${accountLink(r.user_id, r.name, orders.get(r.session_id))}</td><td>${esc(orders.get(r.session_id))}</td><td>${esc(r.pack ?? "")}</td><td>${usd(r.cents)} · ${num(r.coins)} coins</td><td>${esc(KINDS[r.kind] ?? r.kind)}</td><td>${esc(r.status)}</td><td class="wrap">${esc(r.comment ?? "")}</td></tr>`,
  );
  const chargebackRows = shown(chargebacks).map((c) => {
    const gone = c.user_id === DELETED_ID || c.name === null;
    const which = c.status === "won" ? "undone" : gone ? "–" : c.nth ? ordinal(c.nth) : "not counted";
    const state = gone ? "deleted" : c.closed_at !== null ? `<b class="banned">closed</b>` : "open";
    return `<tr><td>${when(c.created_at)}</td><td>${accountLink(c.user_id, c.name, orders.get(c.session_id))}</td><td>${esc(orders.get(c.session_id))}</td><td>${usd(c.cents)}${c.coins ? ` · ${num(c.coins)} coins` : ""}</td><td>${which}</td><td>${state}</td></tr>`;
  });
  const holdRows = shown(holds).map(
    (h) =>
      `<tr><td>${accountLink(h.id, h.name)}</td><td>${num(h.refund_count)}</td><td>${heldAt(h.hold_until, now) ? `<b class="review">${when(h.hold_until)}</b>` : `<span class="muted">ended ${when(h.hold_until)}</span>`}</td><td>${num(h.held_taps)}</td></tr>`,
  );
  const closureRows = shown(closures).map((c) => {
    const refusal = reopenRefusal(c.closed_at, c.closed_reason, now);
    return `<tr><td>${accountLink(c.id, c.name)}</td><td>${when(c.closed_at)}</td><td>${esc(c.closed_reason ?? "")}</td><td>${refusal ? `<span class="muted">past (${when(c.closed_at + keptDays(c.closed_reason) * DAY)})</span>` : when(c.closed_at + keptDays(c.closed_reason) * DAY)}</td></tr>`;
  });
  // (The emailed checks on trades, Dec 25: each account's checks' trades, and all its trades on its page.)
  const checkRows = shown(checks).map(
    (c) =>
      `<tr><td>${accountLink(c.user_id, c.name)}</td><td>${num(c.checks)}</td><td>${when(c.latest)}</td><td class="wrap">${c.trades.map((t, i) => `<a href="/admin/payments/trade/${esc(t)}">${i + 1}</a>`).join(", ")} · <a href="/admin/payments/account/${esc(c.user_id)}#trades">All their trades</a></td></tr>`,
  );
  const logRows = log.map((l) => `<tr><td>${when(l.at)}</td><td>${accountLink(l.user_id, l.name)}</td><td>${esc(l.action)}</td><td>${esc(l.by)}</td><td class="wrap">${whatItDid(l)}</td></tr>`);
  return `<h1>Payments</h1>
<p class="muted">Signed in as ${esc(by.replace("admin:", ""))}. Times are UTC; money is before tax.</p>
${note ? `<div class="card">${esc(note)}</div>` : ""}
<form class="row" method="get" action="/admin/payments/find"><input type="text" name="q" placeholder="An account id, email, order number or Stripe id" aria-label="An account id, email, order number or Stripe id"><button>Find</button></form>
<h2 id="refunds">Refunds</h2>${table(["When", "Account", "Order", "Pack", "Money and coins", "By", "Money sent", "Comment"], refundRows, "No refunds yet.")}${pager(url, "refunds", rp, refunds.length > ROWS)}
<h2 id="chargebacks">Chargebacks</h2>${table(["When", "Account", "Order", "Money and coins", "Which", "Account now"], chargebackRows, "No chargebacks yet.")}${pager(url, "chargebacks", cp, chargebacks.length > ROWS)}
<p class="muted">The 2nd chargeback closes the account. A dispute on a purchase refunded in full already, or one never credited, is recorded but doesn't count. One the bank decided in our favor can be undone on the account's page.</p>
<h2 id="holds">Holds</h2>${table(["Account", "Refunds and chargebacks", "Held until", "Buy taps while held"], holdRows, "Nobody has been held.")}${pager(url, "holds", hp, holds.length > ROWS)}
<p class="muted">The ${ordinal(PAYMENTS.hold.after)} refund or chargeback starts a ${PAYMENTS.hold.days}-day hold on buying coins, and each one after it starts the ${PAYMENTS.hold.days} days again.</p>
<h2 id="closures">Closures</h2>${table(["Account", "Closed", "Why", "Can be reopened before"], closureRows, "No account is closed.")}${pager(url, "closures", xp, closures.length > ROWS)}
<h2 id="checks">Trade checks</h2>${table(["Account", `Checks in ${TRADES.checkListDays} days`, "Newest", "Trades that waited for one"], checkRows, `No account confirmed by email ${TRADES.checkListed} times in ${TRADES.checkListDays} days.`)}${pager(url, "checks", tp, checks.length > ROWS)}
<p class="muted">After ${TRADES.checkEvery} items received in trades and gifts in ${TRADES.checkDays} days, an account confirms with an emailed code before it receives more. This is a list only: it stops nobody.</p>
<h2>Recent actions</h2>${table(["When", "Account", "Action", "By", "What it did"], logRows, "No actions yet.")}`;
}

// ---------------- One account ----------------

interface Purchase {
  session_id: string;
  pack: string;
  coins: number;
  remaining: number;
  cents: number;
  tax_cents: number;
  payment_intent: string | null;
  card_country: string | null;
  status: string;
  refunded_cents: number;
  created_at: number;
  paid_at: number | null;
}

/** Why support can't refund this purchase in full (greyed Refund in full), or null: it can (paid, or part refunded by the player). */
function claimLine(status: string): string | null {
  if (status === "paid" || status === "part_refunded") return null;
  if (status === "refunded") return "Refunded in full.";
  if (status === "disputed") return "Charged back.";
  if (status === "unclaimed") return "Paid but never credited: refund it in Stripe.";
  return "Not paid.";
}

/** A greyed or live action: its form (asked first) and, beside it, why it's greyed or what it does. */
function action(id: string, name: string, label: string, cls: string, refusal: string | null, ask: string, about: string, extra = ""): string {
  return `<form class="row" method="post" action="/admin/payments/account/${esc(id)}" data-confirm="${esc(ask)}"><input type="hidden" name="action" value="${name}">${extra}<button class="${cls}"${refusal ? " disabled" : ""}>${esc(label)}</button><span class="muted">${esc(refusal ?? about)}</span></form>`;
}

/** A required reason, for admins alone (the log's `reason`). */
const whyInput = (label: string, off: boolean) => `<input type="text" name="reason" placeholder="${label}" aria-label="${label}" required minlength="5" maxlength="300"${off ? " disabled" : ""}>`;

/** One disputed purchase's Undo chargeback: what it would do, then its reason and button, greyed with why until Stripe says we won. */
async function undoForm(sql: Sql, id: string, p: Purchase, order: string, name: string, now: number, ask: AskDisputes): Promise<string> {
  const plan = await undoPlan(sql, p.session_id, now);
  const refusal = !plan ? PAY_LINES.notDisputed : undoRefusal(p.payment_intent ? await ask(p.payment_intent) : null);
  const says = plan ? undoSays(plan, name, now) : [];
  return `<div class="card"><p>Order <b>${esc(order)}</b>, ${usd(p.cents)}</p>${says.length ? `<ul>${says.map((s) => `<li>${esc(s)}</li>`).join("")}</ul>` : ""}
<form class="row" method="post" action="/admin/payments/account/${esc(id)}" data-confirm="${esc(`Undo the chargeback of order ${order}? ${says.join(" ")}`)}"><input type="hidden" name="action" value="undo-chargeback"><input type="hidden" name="order" value="${esc(order)}">${whyInput("Why (only admins see this)", !!refusal)}<button class="clear"${refusal ? " disabled" : ""}>Undo chargeback</button></form>
<p class="muted">${esc(refusal ?? "Stripe says the dispute closed in our favor.")}</p></div>`;
}

/** Take coins' row among the actions (`has`: the account's coins; null: deleted). */
function takeForm(id: string, name: string, has: number | null): string {
  const off = has === null || has < 1;
  const about = has === null ? PAY_LINES.dataGone : off ? "The account has no coins to take." : `For coins given by mistake. It takes exactly that many, or none if the account has fewer than that (it has ${num(has)}).`;
  return `<form class="row" method="post" action="/admin/payments/account/${esc(id)}" autocomplete="off" data-confirm="${esc(`Take the coins typed here from ${name}? They have ${num(has ?? 0)}. Earned coins go first, then bought ones.`)}"><input type="hidden" name="action" value="take-coins"><input type="hidden" name="request" value="${newId(12)}"><input type="text" inputmode="numeric" name="coins" placeholder="Coins" aria-label="Coins to take" required pattern="[0-9]{1,9}" maxlength="9"${off ? " disabled" : ""}>${whyInput("Why (only admins see this)", off)}<button class="ban"${off ? " disabled" : ""}>Take coins</button><span class="muted">${esc(about)}</span></form>`;
}

async function accountPage(sql: Sql, id: string, order: string | null, note: string | null, now: number, ask: AskDisputes): Promise<string | null> {
  const deleted = id === DELETED_ID;
  const u = deleted
    ? null
    : await sql.first<{
        id: string;
        name: string;
        email: string | null;
        google_sub: string | null;
        pass_at: number | null;
        created_at: number;
        refund_count: number;
        hold_until: number | null;
        held_taps: number;
        chargebacks: number;
        closed_at: number | null;
        closed_reason: string | null;
      }>("SELECT id, name, email, google_sub, pass_at, created_at, refund_count, hold_until, held_taps, chargebacks, closed_at, closed_reason FROM users WHERE id = ?", id);
  // (A deleted account's kept sales are everyone's who deleted theirs: only the one searched for is shown.)
  const sale = deleted ? (order ? await findOrder(sql, order) : null) : null;
  const only = deleted ? [sale?.sessionId ?? ""] : null;
  const purchases = await sql.all<Purchase>(
    `SELECT session_id, pack, coins, remaining, cents, tax_cents, payment_intent, card_country, status, refunded_cents, created_at, paid_at FROM purchases
     WHERE user_id = ? ${only ? "AND session_id = ?" : ""} ORDER BY created_at DESC, session_id`,
    id,
    ...(only ?? []),
  );
  if (!u && !purchases.length && !deleted) return null;
  const refunds = await sql.all<{ session_id: string; kind: string; cents: number; coins: number; stripe_ref: string | null; status: string; comment: string | null; created_at: number }>(
    `SELECT session_id, kind, cents, coins, stripe_ref, status, comment, created_at FROM refunds WHERE user_id = ? ${only ? "AND session_id = ?" : ""} ORDER BY created_at DESC, op_id DESC`,
    id,
    ...(only ?? []),
  );
  const log = await sql.all<{ at: number; by: string; action: string; detail: string | null; reason: string | null }>(
    `SELECT at, by, action, detail, reason FROM payments_log WHERE user_id = ? ${only ? "AND detail LIKE ?" : ""} ORDER BY at DESC, id DESC LIMIT 200`,
    id,
    ...(only ? [`order ${order ?? ""}:%`] : []),
  );
  const orders = new Map<string, string>();
  for (const p of [...purchases, ...refunds]) if (!orders.has(p.session_id)) orders.set(p.session_id, await orderNumber(p.session_id));
  const name = u?.name ?? DELETED_NAME;

  // The account's state and its actions.
  const coins = u ? await coinSplit(sql, id) : null;
  const left = u ? await claimable(sql, id) : [];
  const leftCents = left.reduce((s, p) => s + p.cents - p.refunded_cents, 0);
  const held = u ? heldAt(u.hold_until, now) : false;
  const hold = !u ? "" : held ? `<b class="review">held until ${when(u.hold_until)}</b>` : u.hold_until !== null ? `not held (ended ${when(u.hold_until)})` : "never held";
  const closed = !u ? "" : u.closed_at !== null ? `<b class="banned">closed ${when(u.closed_at)}</b> (${esc(u.closed_reason ?? "no reason recorded")})` : "open";
  const state = u
    ? `<div class="card">Coins <b>${num(coins!.coins)}</b> (bought ${num(coins!.bought)}, earned ${num(coins!.earned)}) · refunds and chargebacks counted <b>${num(u.refund_count)}</b> · chargebacks <b>${num(u.chargebacks)}</b><br>Hold: ${hold} · Buy taps while held <b>${num(u.held_taps)}</b><br>Account: ${closed}</div>`
    : `<div class="card">${esc(PAY_LINES.deleted)}${order ? "" : " Find a kept sale by its order number or a Stripe id."}</div>`;
  const reopenWhy = u ? reopenRefusal(u.closed_at, u.closed_reason, now) : PAY_LINES.deleted;
  const actions = `<h2>Actions</h2><div class="card">
${action(
  id,
  "refund-all",
  "Refund everything",
  "ban",
  !u ? PAY_LINES.deleted : left.length ? null : PAY_LINES.nothing,
  `Refund everything for ${name}? ${plural(left.length, "purchase")}, ${usd(leftCents)} before tax. Every coin they gave is taken back, spent ones too, so the balance can go below zero. Items stay. It counts as one refund toward the hold.`,
  `${plural(left.length, "purchase")} to refund, ${usd(leftCents)} before tax, at any age. Spent coins are taken back too, and it counts as one refund toward the hold.`,
)}
${action(id, "lift-hold", "Lift hold", "clear", !u ? PAY_LINES.deleted : held ? null : PAY_LINES.notHeld, `Lift ${name}'s hold now? The count stays at ${num(u?.refund_count ?? 0)}, so their next refund or chargeback starts a new hold.`, "The hold ends now. The count stays, so their next refund or chargeback starts a new one.")}
${action(id, "reopen", "Reopen", "clear", reopenWhy, `Reopen ${name}'s account? They can sign in again.`, u?.closed_at ? `They can sign in again. It can be reopened before ${when(u.closed_at + keptDays(u.closed_reason) * DAY)} UTC.` : "")}
${await dataActions(sql, id, "payments")}
${takeForm(id, name, coins?.coins ?? null)}
</div>`;

  const purchaseRows = purchases.map((p) => {
    const o = orders.get(p.session_id)!;
    const why = claimLine(p.status);
    const owed = p.cents - p.refunded_cents;
    const undo = p.status === "disputed" ? ` <a href="#undo">Undo chargeback</a>` : "";
    const refund = `<form method="post" action="/admin/payments/account/${esc(id)}" data-confirm="${esc(`Refund order ${o} in full? ${usd(owed)} before tax goes back${u ? ", and every coin of it not taken back yet, spent ones too. It counts as one refund toward the hold" : ""}.`)}"><input type="hidden" name="action" value="refund-order"><input type="hidden" name="order" value="${esc(o)}"><button${why ? " disabled" : ""}>Refund in full</button>${why ? ` <span class="muted">${esc(why)}</span>${undo}` : ""}</form>`;
    return `<tr${o === order ? ' class="hard"' : ""}><td>${esc(o)}</td><td>${esc(p.pack)}</td><td>${usd(p.cents)}${p.tax_cents ? ` + ${usd(p.tax_cents)} tax` : ""}</td><td>${num(p.coins)} (${num(p.remaining)} unspent)</td><td>${esc(p.status)}</td><td>${p.refunded_cents ? usd(p.refunded_cents) : ""}</td><td>${when(p.paid_at ?? p.created_at)}${p.paid_at ? "" : " (checkout)"}</td><td class="wrap">${esc(p.session_id)}<br>${esc(p.payment_intent ?? "")}${p.card_country ? ` · ${esc(p.card_country)}` : ""}</td><td>${refund}</td></tr>`;
  });
  const disputed = await Promise.all(purchases.filter((p) => p.status === "disputed").map((p) => undoForm(sql, id, p, orders.get(p.session_id)!, name, now, ask)));
  const refundRows = refunds.map(
    (r) =>
      `<tr><td>${when(r.created_at)}</td><td>${esc(orders.get(r.session_id))}</td><td>${esc(r.kind === "chargeback" ? "chargeback" : (KINDS[r.kind] ?? r.kind))}</td><td>${usd(r.cents)}</td><td>${num(r.coins)}</td><td>${esc(r.kind === "chargeback" && r.status === "won" ? "undone" : r.status)}</td><td>${esc(r.stripe_ref ?? "")}</td><td class="wrap">${esc(r.comment ?? "")}</td></tr>`,
  );
  const logRows = log.map((l) => `<tr><td>${when(l.at)}</td><td>${esc(l.action)}</td><td>${esc(l.by)}</td><td class="wrap">${whatItDid(l)}</td></tr>`);
  const trades = u ? await tradeRows(sql, id, now) : [];
  const who = u ? `${esc(u.id)} · ${u.email ? esc(u.email) : u.google_sub ? "signed in (Google)" : isSignedIn(u) ? "signed in (username)" : "guest"} · joined ${when(u.created_at)} · <a href="/admin/fairplay/case/${esc(u.id)}">Fair play</a>` : "the account was deleted; its sales are kept for tax";
  return `<p><a href="/admin/payments">← Payments</a></p><h1>${esc(name)}</h1>
${note ? `<div class="card">${esc(note)}</div>` : ""}
<p class="muted">${who}</p>
${state}${actions}
<h2>Purchases (${purchases.length})</h2>${table(["Order", "Pack", "Price", "Coins", "Status", "Refunded", "Paid", "Stripe", ""], purchaseRows, "No purchases.")}
<p class="muted">Refund in full is support's email path: the purchase's money not refunded yet, at any age, and its coins not taken back yet, spent ones too.</p>
${disputed.length ? `<h2 id="undo">Undo a chargeback</h2>${disputed.join("")}` : ""}
<h2>Refunds and chargebacks (${refunds.length})</h2>${table(["When", "Order", "Kind", "Money", "Coins", "Status", "Stripe", "Comment"], refundRows, "None.")}
${u ? `<h2 id="trades">Trades (${trades.length}${trades.length >= TRADE_ROWS ? ", the newest" : ""})</h2>${table(["When", "With", "Gave", "Got", "Status", ""], trades, "No trades.")}` : ""}
<h2>Log</h2>${table(["When", "Action", "By", "What it did"], logRows, "No actions yet.")}`;
}

// ---------------- Trades (Dec 17) ----------------

/** How many of an account's trades its page lists (the newest). */
const TRADE_ROWS = 50;
const HOUR = 3_600_000;
/** A trade's copy as its record keeps it: "Santa Hat (Sage)". */
const recordLabel = (def: string, color: string) => copyLabel({ name: itemDef(def)?.name ?? def, colorName: colorName(color) });
const colorName = itemColorName;

/** A log row's "What it did": its detail, then the admin's own words for why where it has them (admins only). */
const whatItDid = (l: { detail: string | null; reason: string | null }) => `${esc(l.detail ?? "")}${l.reason ? ` <span class="muted">Why: ${esc(l.reason)}</span>` : ""}`;

/**
 * An account's kept trades for its page, newest first (TRADE_ROWS): when, with whom (their page), what each gave, where it stands (a reversed
 * one says so, from the account's own reversal rows in the log: one read for the page, every one of them, whatever the Log table's cap), and
 * the trade's own page.
 */
async function tradeRows(sql: Sql, userId: string, now: number): Promise<string[]> {
  const rows = await sql.all<{ id: string; status: string; created_at: number; ended_at: number | null; updated_at: number; with_id: string; with_name: string | null }>(
    `SELECT t.id, t.status, t.created_at, t.ended_at, t.updated_at, CASE WHEN t.a = ?1 THEN t.b ELSE t.a END AS with_id, u.name AS with_name
     FROM trades t LEFT JOIN users u ON u.id = CASE WHEN t.a = ?1 THEN t.b ELSE t.a END
     WHERE t.a = ?1 OR t.b = ?1 ORDER BY COALESCE(t.ended_at, t.updated_at) DESC, t.id LIMIT ?2`,
    userId,
    TRADE_ROWS,
  );
  if (!rows.length) return [];
  const items = await sql.all<{ trade_id: string; from_user: string; def: string; color: string }>(
    "SELECT trade_id, from_user, def, color FROM trade_items WHERE trade_id IN (SELECT value FROM json_each(?)) ORDER BY rowid",
    JSON.stringify(rows.map((r) => r.id)),
  );
  const log = await sql.all<{ detail: string | null }>("SELECT detail FROM payments_log WHERE user_id = ? AND action = ?", userId, REVERSE_ACTION);
  const reversed = new Set(log.map((l) => /^trade ([^:]+):/.exec(l.detail ?? "")?.[1]));
  return rows.map((r) => {
    const mine = items.filter((i) => i.trade_id === r.id);
    const list = (gave: boolean) => esc(mine.filter((i) => (i.from_user === userId) === gave).map((i) => recordLabel(i.def, i.color)).join(", "));
    const status = r.status === "open" && now - r.updated_at >= TRADES.openHours * HOUR ? "expired" : r.status;
    const state = reversed.has(r.id) ? `${esc(status)} · <b class="review">reversed</b>` : esc(status);
    return `<tr><td>${when(r.ended_at ?? r.created_at)}</td><td>${accountLink(r.with_id, r.with_name)}</td><td class="wrap">${list(true)}</td><td class="wrap">${list(false)}</td><td>${state}</td><td><a href="/admin/payments/trade/${esc(r.id)}">Open</a></td></tr>`;
  });
}

/** The reason box's words, and who reads what's typed there (the log's `reason`: purchases.ts adminLogRow). */
const WHY_LABEL = "Why you're reversing it (only admins see this)";
const WHY_ABOUT = "Only admins see the reason. Each account's data download says what moved and when, without it.";

/** One side of a trade on its page: their Payments page and their Fair play case (where Ban is), and whether they're banned or closed now. */
const sideCell = (s: ReversalSide) =>
  s.gone
    ? esc(DELETED_NAME)
    : `<a href="/admin/payments/account/${esc(s.id)}">${esc(s.name)}</a> (<a href="/admin/fairplay/case/${esc(s.id)}">Fair play</a>)${s.banned ? ' <b class="banned">banned</b>' : ""}${s.closed ? ' <b class="banned">closed</b>' : ""}`;

/**
 * A trade's page (`/admin/payments/trade/<id>`): both sides, each copy (its etchings, who gave it, who got it, who holds it now, what
 * Reverse does with it), Reverse with its reason (greyed with why when nothing can go back), and the reversals already made. Null: no
 * such trade.
 */
async function tradePage(sql: Sql, id: string, note: string | null): Promise<string | null> {
  const p = await reversalPlan(sql, id);
  if (!p) return null;
  const nameOf = (uid: string) => (uid === p.a.id ? p.a.name : p.b.name);
  const does = (c: ReversalCopy) => {
    if (c.fate === "back") return `<b>Goes back to ${esc(nameOf(c.from))}</b>`;
    if (c.fate === "home") return `Stays: it's with ${esc(nameOf(c.from))} already`;
    if (c.fate === "gone") return "Stays: it was deleted, so it can't come back";
    if (c.fate === "noGiver") return "Stays: its giver's account was deleted";
    // (Moved on: the newest later trade with it is the one to reverse first. After that this page says what's next: another later trade
    // if it moved more than once, or that it goes back.)
    const [next, ...older] = c.later;
    const link = (t: string, words: string) => `<a href="/admin/payments/trade/${esc(t)}">${words}</a>`;
    const chain = older.length ? ` It was in ${c.later.length} later trades (${c.later.map((t, i) => link(t, `${i + 1}`)).join(", ")}, newest first): after each one you reverse, look here again.` : "";
    return `Stays: it's with ${esc(c.holderName ?? DELETED_NAME)} now${next ? `. Reverse ${link(next, older.length ? "the newest later trade" : "the later trade")} first, then this one again.${chain}` : "."}`;
  };
  const rows = p.copies.map(
    (c) =>
      `<tr><td>${esc(copyLabel(c))}</td><td class="wrap">${esc(c.etchings.map(etchingLabel).join("; ")) || '<span class="muted">none</span>'}</td><td>${esc(nameOf(c.from))}</td><td>${esc(nameOf(c.to))}</td><td>${esc(c.holderName ?? "deleted")}</td><td class="wrap">${does(c)}</td></tr>`,
  );
  // Each side's count, and the warning when one side is left short while the other gets its own back (trade-reversal.ts oneSided): on the
  // page and in the confirm, so a one-sided reversal is never made unseen.
  const tallies = sideTallies(p).map(REVERSAL_LINES.tally).join(" ");
  const warnings = p.refusal ? [] : oneSided(p);
  const ask = `Reverse this trade? ${tallies}${warnings.map((w) => ` ${w}`).join("")} This can't be undone here.`;
  const t = p.trade;
  const past = p.past.map((r) => `<tr><td>${when(r.at)}</td><td>${esc(r.by)}</td><td class="wrap">${esc(r.detail ?? "")}</td><td class="wrap">${esc(r.reason ?? "")}</td></tr>`);
  return `<p><a href="/admin/payments">← Payments</a></p><h1>Trade ${esc(t.id)}</h1>
${note ? `<div class="card">${esc(note)}</div>` : ""}
<p class="muted">Started ${when(t.createdAt)} · ${esc(t.status)}${t.endedAt ? ` ${when(t.endedAt)}` : ""} · version ${t.version}</p>
<div class="card">${sideCell(p.a)} started it, with ${sideCell(p.b)}.</div>
<h2>What Reverse does</h2>${table(["Copy", "Etchings", "Gave it", "Got it", "Has it now", "Reverse"], rows, "No copies in this trade.")}
<p>${esc(tallies)}</p>${warnings.map((w) => `<div class="card"><b class="banned">${esc(w)}</b></div>`).join("")}
<p class="muted">Trades move only locker copies, so no coins or crates come back. A copy goes back when the account that got it still has it, with its etchings. Worn copies are taken off, and a copy that comes back is taken out of any open trade and waits ${TRADES.receivedDays} days before it can be traded again.</p>
<h2>Reverse</h2><div class="card">
<form class="row" method="post" action="/admin/payments/trade/${esc(t.id)}" data-confirm="${esc(ask)}"><input type="hidden" name="action" value="reverse"><input type="hidden" name="request" value="${newId(12)}"><input type="text" name="reason" placeholder="${WHY_LABEL}" aria-label="${WHY_LABEL}" required minlength="5" maxlength="300"${p.refusal ? " disabled" : ""}><button class="ban"${p.refusal ? " disabled" : ""}>Reverse trade</button></form>
<p class="muted">${esc(p.refusal ?? WHY_ABOUT)}</p>
<p class="muted">Reversing bans nobody. To ban an account, use Ban on its Fair play page, linked above.</p></div>
<h2>Reversals</h2>${table(["When", "By", "What it did", "Why"], past, "Not reversed.")}`;
}

// ---------------- Routes ----------------

/**
 * /admin/payments (the lists and Find), /admin/payments/find?q=, /admin/payments/account/<id>[?order=] (one account; POST: its actions),
 * /admin/payments/trade/<id> (one trade; POST: Reverse); null for other paths. `send`: the refunds' money (index.ts passes stripe.ts refundSender(env): Stripe's where a key is set); `ask`: a payment's disputes (disputeAsker(env); without a key, nobody to ask).
 */
export async function handlePaymentsAdmin(request: Request, env: AdminEnv, send: SendRefund = standInRefund, ask: AskDisputes = async () => null): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== "/admin/payments" && !url.pathname.startsWith("/admin/payments/")) return null;
  if (!env.DB) return notFound();
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = Date.now();
  // (An admin's session from the last ADMIN.sessionHours only: admin.ts adminSession, Dec 3.)
  const session = await adminSession(sql, env, request, now);
  if (!session) return notFound();
  if ("stale" in session) return staleAdmin(request);
  const user = session.user;
  const by = `admin:${user.email!.toLowerCase()}`;
  const acct = url.pathname.match(/^\/admin\/payments\/account\/([A-Za-z0-9_-]{1,64})$/);
  const trade = url.pathname.match(/^\/admin\/payments\/trade\/([A-Za-z0-9_-]{1,64})$/);
  if (request.method === "POST" && trade) {
    // Reverse (trade-reversal.ts reverseTrade), then back to the trade's page with what happened.
    const form = await request.formData();
    const note = form.get("action") === "reverse" ? await reverseTrade(sql, by, trade[1]!, { request: form.get("request"), reason: form.get("reason") }, now) : PAY_LINES.unknown;
    return Response.redirect(`${url.origin}/admin/payments/trade/${trade[1]}?${new URLSearchParams({ note })}`, 303);
  }
  if (request.method === "POST") {
    // From this page only (the session cookie is SameSite=Lax; the origin is checked too, as fair play's forms are).
    if (!acct) return notFound();
    const id = acct[1]!;
    const form = await request.formData();
    const act = String(form.get("action") ?? "");
    const typed = String(form.get("order") ?? "");
    const fromFairPlay = form.get("from") === "fairplay";
    // Download and Erase (a closed or banned account): the file itself, or back to the page it came from with what happened; once the
    // account is gone, its Payments page is too, so the list (fair play's case page stays while its file is kept).
    if (act === "download" || act === "erase" || act === "support-code") {
      let note: string;
      if (act === "support-code") note = await checkSupportCode(sql, env, id, String(form.get("code") ?? ""), now);
      else if (act === "download") {
        const hub = env.LIVE ? async (uid: string) => ({ globalChat: (await liveHub(env as Required<Pick<AdminEnv, "LIVE">>).accountData(uid)).globalChat }) : undefined;
        const r = await adminDownload(sql, by, id, now, hub);
        if ("file" in r)
          return new Response(JSON.stringify(r.file, null, 2), {
            headers: { "content-type": "application/json", "cache-control": "no-store", "content-disposition": `attachment; filename="hunchess-data-${id}-${day(now)}.json"` },
          });
        note = r.message;
      } else note = (await eraseAccount(sql, by, id, now, env.LIVE ? (uid) => liveHub(env as Required<Pick<AdminEnv, "LIVE">>).forgetAccount(uid) : undefined)).message;
      const q = new URLSearchParams({ note });
      const there = fromFairPlay
        ? await sql.first("SELECT 1 AS ok FROM users WHERE id = ?1 UNION ALL SELECT 1 FROM fairplay_cases WHERE user_id = ?1 LIMIT 1", id)
        : await sql.first("SELECT 1 AS ok FROM users WHERE id = ?", id);
      const page = !there ? "/admin/payments" : fromFairPlay ? `/admin/fairplay/case/${id}` : `/admin/payments/account/${id}`;
      return Response.redirect(`${url.origin}${page}?${q}`, 303);
    }
    let note: string;
    if (act === "refund-all") note = await refundAll(sql, by, id, now, send);
    else if (act === "refund-order") {
      const r = await refundOrder(sql, by, typed, now, send, id);
      note = r.ok ? `Refunded order ${cleanOrder(typed)} in full: ${plural(r.coins, "coin")} taken back and ${usd(r.cents)} before tax (${r.sent ? "sent" : "pending"}).` : r.message;
    } else if (act === "lift-hold") note = await liftHold(sql, by, id, now);
    else if (act === "reopen") note = await reopen(sql, by, id, now);
    else if (act === "undo-chargeback") note = await undoOrder(sql, by, id, typed, form.get("reason"), now, ask, send);
    else if (act === "take-coins") note = await takeCoins(sql, by, id, { request: form.get("request"), coins: form.get("coins"), reason: form.get("reason") }, now);
    else note = PAY_LINES.unknown;
    const back = new URLSearchParams({ note });
    const order = cleanOrder(typed);
    if (order) back.set("order", order);
    return Response.redirect(`${url.origin}/admin/payments/account/${id}?${back}`, 303);
  }
  if (request.method !== "GET") return notFound();
  if (url.pathname === "/admin/payments/find") {
    const q = url.searchParams.get("q") ?? "";
    const found = await findAccount(sql, q);
    if (!found) return Response.redirect(`${url.origin}/admin/payments?${new URLSearchParams({ note: PAY_LINES.noMatch(q.trim().slice(0, 100)) })}`, 303);
    return Response.redirect(`${url.origin}/admin/payments/account/${found.id}${found.order ? `?order=${found.order}` : ""}`, 303);
  }
  if (acct) {
    const body = await accountPage(sql, acct[1]!, cleanOrder(url.searchParams.get("order") ?? ""), url.searchParams.get("note"), now, ask);
    return body === null ? notFound() : adminPage("Payments", body, "payments");
  }
  if (trade) {
    const body = await tradePage(sql, trade[1]!, url.searchParams.get("note"));
    return body === null ? notFound() : adminPage("Payments", body, "payments");
  }
  if (url.pathname === "/admin/payments") return adminPage("Payments", await listPage(sql, url, by, now), "payments");
  return notFound();
}
