import { TRADE_LINES, SERVER_LINES } from "@chessroyale/core";
import { CODE_LINES, codeState, d1Sql, ensureSchema, sha256, verifyEmailCode } from "./accounts.ts";
import { SENDS_FROM_HERE, SESSION_COOKIE, accountOf, callerMaySend, isSignedIn, longCodeRefused, readCookie, type AccountEnv, type WaitUntil } from "./api.ts";
import { isAdmin, playsAsAdmin, seenAsPlayer, type AdminEnv } from "./admin.ts";
import { isPaused } from "./kill-switches.ts";
import { liveHub } from "./live-hub.ts";
import { pausedLine } from "@chessroyale/core";
import { checkMail, codeKey, mailCode } from "./code-mail.ts";
import { checkCodeRow, checkPassed, hasPassword, receivedThisWeek } from "./trade-check.ts";
import { cancelTrade, checkWaiting, confirmTrade, myTrades, oneTrade, openTrade, setOffer, setReady, tradePulse, type TradeAnswer, type TradeCtx } from "./trades.ts";

/**
 * Friend trades' routes (Dec 16; trades.ts has the rules and the storage). Signed-in accounts only (the guest gate refuses a guest
 * first, where sign-in is set up). Changes have their own burst limit per account (limits.ts, CAPACITY.rateLimits.trades); reads don't.
 *
 *   GET  /api/trades                          → { trades: TradeView[], off, hold }: your open trades, and your own hold if any
 *   GET  /api/trades/ID                       → { trade, holds, theirs }: one of yours, your copies' holds, their tradeable copies
 *   GET  /api/trades/ID/pulse                 → TradePulse: an open window's cheap check (one row): read the trade only when it moved
 *   POST /api/trades {with}                   → { trade }: opens a trade with a friend (or answers the open one)
 *   PUT  /api/trades/ID {version, give, get}  → { trade }: the offer, whole (a new version: both Ready clear)
 *   POST /api/trades/ID/ready {version, ready} → { trade }
 *   POST /api/trades/ID/confirm {version}     → { trade, done? }: the second confirmation moves the copies
 *   POST /api/trades/ID/code                  → { ok, sent?, long?, message? }: emails the code your check wants, as sign-in's does
 *   POST /api/trades/ID/check {code}          → { trade }: the code; right, and the trade goes on (trade-check.ts, Dec 25)
 *   POST /api/trades/ID/cancel                → { trade }
 * A refusal: { message, trade? } with its status (409: the trade changed or a copy moved; the trade as it is now comes with it).
 */
export async function handleTradesApi(request: Request, env: AccountEnv & AdminEnv, waitUntil: WaitUntil, fetcher: typeof fetch = fetch): Promise<Response | null> {
  const url = new URL(request.url);
  const path = url.pathname;
  if (path !== "/api/trades" && !path.startsWith("/api/trades/")) return null;
  if (!env.DB) return json({ message: SERVER_LINES.accountsOff }, 503);
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const me = await accountOf(request, env, waitUntil);
  if (!me) return json({ message: SERVER_LINES.noAccount }, 401);
  if (!isSignedIn(me)) return json({ message: TRADE_LINES.signIn }, 401);
  const now = Date.now();
  const parts = path.split("/").slice(3);
  const [id, action] = parts as [string | undefined, string | undefined];
  // (An open window's pulse: the account's session read once (accountOf, above), then its one trade row; nothing else. The delta review's
  // nit 2.)
  if (request.method === "GET" && id && action === "pulse" && parts.length === 2 && /^[a-f0-9]{24}$/.test(id)) {
    const p = await tradePulse(sql, me.id, id, now);
    // (A pause that starts while a window is open shows on its page: the review of #1439, L4.)
    return p ? json({ ...p, ...(isPaused(env, "trades") ? { paused: true } : {}) }) : json({ message: TRADE_LINES.gone }, 404);
  }
  const token = readCookie(request, SESSION_COOKIE);
  const session = token ? await sql.first<{ created_at: number }>("SELECT created_at FROM sessions WHERE token_hash = ?", await sha256(token)) : null;
  const ctx: TradeCtx = { now, sessionAt: session?.created_at ?? null, isAdmin: (u) => isAdmin(env, u), asPlayer: seenAsPlayer(request) };
  const body = request.method === "GET" ? null : ((await request.json().catch(() => null)) as Record<string, unknown> | null);
  // (A change reaches the other person's app at once: their live line's inbox grows, and their app reads its trades again (the badge).)
  const hub = env.LIVE ? liveHub(env as Required<Pick<AccountEnv, "LIVE">>) : null;
  const tell = (r: TradeAnswer) => {
    if (r.ok && hub) waitUntil(hub.notify([r.trade.with.id], now).catch(() => undefined));
  };
  const answer = (r: TradeAnswer) => {
    tell(r);
    return r.ok ? json({ trade: r.trade, ...(r.done ? { done: true } : {}) }) : json({ message: r.message, ...(r.trade ? { trade: r.trade } : {}) }, r.status);
  };
  // (PAUSE_TRADES: reads go on, so an open window still shows where it stood; every change waits with the part's line.)
  const paused = isPaused(env, "trades");
  if (paused && request.method !== "GET") return json({ message: pausedLine("trades") }, 503);

  if (!id) {
    if (request.method === "GET") return json({ ...(await myTrades(sql, me.id, ctx)), ...(paused ? { paused: true } : {}) });
    if (request.method === "POST") return typeof body?.with === "string" ? answer(await openTrade(sql, me.id, body.with, ctx)) : json({ message: "Bad request" }, 400);
    return json({ message: "Not found" }, 404);
  }
  if (parts.length > 2 || !/^[a-f0-9]{24}$/.test(id)) return json({ message: "Not found" }, 404);
  if (!action) {
    if (request.method === "GET") {
      const one = await oneTrade(sql, me.id, id, now, playsAsAdmin(env, me, request));
      return one ? json({ ...one, ...(paused ? { paused: true } : {}) }) : json({ message: TRADE_LINES.gone }, 404);
    }
    if (request.method === "PUT") return answer(await setOffer(sql, me.id, id, body, ctx));
    return json({ message: "Not found" }, 404);
  }
  if (request.method !== "POST") return json({ message: "Not found" }, 404);
  if (action === "ready") return answer(await setReady(sql, me.id, id, body, ctx));
  if (action === "confirm") return answer(await confirmTrade(sql, me.id, id, body, ctx));
  if (action === "code" || action === "check") {
    const waiting = await checkWaiting(sql, me.id, id, ctx);
    if (!waiting.ok) return answer(waiting);
    const key = codeKey(env);
    const row = checkCodeRow(waiting.email);
    if (action === "code") {
      if (!key || !env.RESEND_API_KEY) return json({ message: SERVER_LINES.emailOff }, 503);
      if (!(await callerMaySend(env, request))) return json({ message: SENDS_FROM_HERE }, 429);
      const sent = await mailCode(sql, env, fetcher, { to: waiting.email, row, now, words: checkMail(await receivedThisWeek(sql, me.id, now), await hasPassword(sql, me.id)) });
      return json(sent.body, sent.status);
    }
    if (!key) return json({ message: SERVER_LINES.emailOff }, 503);
    if (typeof body?.code !== "string") return json({ message: SERVER_LINES.enterCode }, 400);
    if (!(await verifyEmailCode(sql, row, body.code, now, key))) {
      const state = await codeState(sql, row, now);
      if (state.long) longCodeRefused();
      return json({ message: state.ended ? CODE_LINES.wrongDay : SERVER_LINES.wrongCode, ...(state.long ? { long: true } : {}) }, 400);
    }
    await checkPassed(sql, me.id, id, now);
    return json({ trade: (await oneTrade(sql, me.id, id, now, playsAsAdmin(env, me, request)))!.trade });
  }
  if (action === "cancel") return answer(await cancelTrade(sql, me.id, id, now));
  return json({ message: "Not found" }, 404);
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
