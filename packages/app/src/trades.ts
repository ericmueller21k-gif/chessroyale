import { TRADES, tradeWaiting, type TradeHolds, type TradeItem, type TradePulse, type TradeView, type TradeWhys, type TraderHold } from "@chessroyale/core";
import { account, api, onAccountChange, type EtchingView } from "./account.ts";
import { adminTools } from "./admin-tools.ts";
import { fromServer } from "./i18n/server-line.ts";
import { liveNow, onLive } from "./live.ts";

/**
 * Friend trades, app side (Dec 16; docs/decisions/2026-12-16-friend-trades.md; the server: server/src/trades.ts). Your open trades as the
 * server keeps them (GET /api/trades): read when your account is known, when the live line says something new reached you (`inbox`: the
 * other person changed a trade), and after each of your own changes. They feed the badges (Friends, and the friend's Trade button) and
 * the trade page's calls.
 */

let trades: TradeView[] = [];
let forAccount: string | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

/** Hears every change to your open trades (the badges). */
export function onTradesChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => void listeners.delete(fn);
}

/** Whether trading is open to you: the switch, or (while it's off) an admin. A signed-in account only. */
export function tradingOn(): boolean {
  const p = account().profile;
  return !!p?.user?.signedIn && (TRADES.enabled || adminTools());
}

/** Trades waiting for you (core tradeWaiting), all of them or with one friend. */
export const tradesWaiting = (withId?: string): number => trades.filter((t) => (!withId || t.with.id === withId) && tradeWaiting(t)).length;

/** Reads your open trades again (once at a time, and once more after it when asked meanwhile; nothing for an account that can't trade). */
let inFlight = false;
let again = false;
export async function loadTrades(): Promise<void> {
  if (!forAccount || !tradingOn()) return;
  // (A call while one runs isn't dropped: the running one reads once more when it ends, so a change it missed still reaches the badges.
  // The review of #1439, L3.)
  if (inFlight) {
    again = true;
    return;
  }
  inFlight = true;
  again = false;
  const asked = forAccount;
  try {
    const r = await api<{ trades: TradeView[] }>("/api/trades");
    if (asked === forAccount) {
      trades = r.trades;
      emit();
    }
  } catch {
    // Offline, or no server: the badges stay as they were.
  } finally {
    inFlight = false;
    if (again) void loadTrades();
  }
}

function syncAccount() {
  const p = account().profile;
  const key = p?.user?.signedIn ? p.user.id : null;
  if (key === forAccount) return;
  forAccount = key;
  trades = [];
  emit();
  void loadTrades();
}
onAccountChange(syncAccount);
syncAccount();

let lastInbox = 0;
onLive(() => {
  const n = liveNow()?.inbox;
  if (!n || n <= lastInbox) return;
  lastInbox = n;
  void loadTrades();
});

// ---------------- The trade page's calls (each answers the trade as it is after it, or throws the server's line) ----------------

/** One trade, whole: yours and theirs, your copies' holds and why (`whys`, missing from an older server), their tradeable copies, and whether trading is paused. */
export type TradeRead = { trade: TradeView; holds: TradeHolds; whys?: TradeWhys; theirs: TradeItem[]; paused?: boolean; /** The etchings on the trade's copies and theirs (Dec 17, scoresheets), by copy. */ etchings?: Record<string, EtchingView[]> };

const send = async (path: string, method: string, body?: unknown): Promise<{ trade: TradeView; done?: boolean }> => {
  try {
    const r = await api<{ trade: TradeView; done?: boolean }>(path, { method, ...(body === undefined ? {} : { body: JSON.stringify(body) }) });
    void loadTrades();
    return r;
  } catch (e) {
    void loadTrades();
    throw e;
  }
};

/** Opens a trade with a friend (or the open one the two have). */
export const openTradeWith = (friendId: string) => send("/api/trades", "POST", { with: friendId });
export const readTrade = (id: string) => api<TradeRead>(`/api/trades/${id}`);
export const tradePulse = (id: string) => api<TradePulse>(`/api/trades/${id}/pulse`);
export const changeOffer = (id: string, version: number, give: string[], get: string[]) => send(`/api/trades/${id}`, "PUT", { version, give, get });
export const setTradeReady = (id: string, version: number, ready: boolean) => send(`/api/trades/${id}/ready`, "POST", { version, ready });
export const confirmTrade = (id: string, version: number) => send(`/api/trades/${id}/confirm`, "POST", { version });
export const cancelTrade = (id: string) => send(`/api/trades/${id}/cancel`, "POST", {});
/** Your own hold, if any (GET /api/trades answers it): the page greys Ready and says why. */
export const myTradeHold = () => api<{ hold: TraderHold | null; off: boolean; paused?: boolean }>("/api/trades");
/** The emailed check (components/TradeCheck.tsx): emails the code for a trade that waits for one. `kept`: none was sent, as the newest still works. */
export async function sendTradeCode(id: string): Promise<{ long: boolean; kept: string | null }> {
  const r = await api<{ sent?: boolean; message?: string; long?: boolean }>(`/api/trades/${id}/code`, { method: "POST", body: "{}" });
  return { long: r.long === true, kept: r.sent === false ? (fromServer(r.message) ?? null) : null };
}
/** Checks the code: right, and the account can receive items again. */
export const confirmTradeCheck = (id: string, code: string): Promise<void> =>
  api<{ trade: TradeView }>(`/api/trades/${id}/check`, { method: "POST", body: JSON.stringify({ code }) }).then(() => void loadTrades());
