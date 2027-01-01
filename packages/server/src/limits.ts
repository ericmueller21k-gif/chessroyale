import { CAPACITY, CONTACT_FORM, OPS } from "@chessroyale/core";

/**
 * Rate limits on the API (CAPACITY.rateLimits): requests per window per address, per account (its session) and, for
 * PLAY and new lobbies, and for friends' actions, per account again. Counted in each Worker instance's memory, so they stop a runaway client or
 * script, not a person playing; past a limit the answer is a friendly 429 with when to try again.
 */
export class RateLimiter {
  private windows = new Map<string, { start: number; n: number }>();

  constructor(
    readonly limit: number,
    readonly windowMs: number,
  ) {}

  /** Counts a request; `retryMs` > 0 when it's over the limit (wait that long). */
  hit(key: string, now: number): { ok: boolean; retryMs: number } {
    let w = this.windows.get(key);
    if (!w || now - w.start >= this.windowMs) {
      if (this.windows.size > 100_000) this.prune(now);
      w = { start: now, n: 0 };
      this.windows.set(key, w);
    }
    w.n++;
    return w.n > this.limit ? { ok: false, retryMs: w.start + this.windowMs - now } : { ok: true, retryMs: 0 };
  }

  private prune(now: number) {
    for (const [k, w] of this.windows) if (now - w.start >= this.windowMs) this.windows.delete(k);
  }
}

/**
 * What a caller's address is counted by, or null without one: an IPv4 address whole (also one written inside IPv6), and an IPv6 address by its
 * network, its first four groups.
 */
export function networkOf(ip: string | null): string | null {
  if (!ip?.includes(":")) return ip || null;
  const dotted = /(\d+)\.(\d+)\.(\d+)\.(\d+)$/.exec(ip);
  const bare = ip.replace(/%.*$/, "");
  const text = dotted ? bare.slice(0, -dotted[0].length) + [0, 2].map((i) => (Number(dotted[i + 1]) * 256 + Number(dotted[i + 2])).toString(16)).join(":") : bare;
  const [head, tail] = text.split("::").map((half) => (half ? half.split(":") : []));
  const groups = (tail ? [...head!, ...Array<string>(Math.max(0, 8 - head!.length - tail.length)).fill("0"), ...tail] : head!).map((g) => parseInt(g, 16));
  if (groups.length !== 8 || groups.some((g) => !(g >= 0 && g <= 0xffff))) return ip;
  if (groups.slice(0, 5).every((g) => g === 0) && groups[5] === 0xffff) return [groups[6]! >> 8, groups[6]! & 255, groups[7]! >> 8, groups[7]! & 255].join(".");
  return `${groups.slice(0, 4).map((g) => g.toString(16)).join(":")}::/64`;
}
/** The network a request came from, by the address Cloudflare gives it: every limit's key for a caller. */
export const callerNetwork = (request: Request): string | null => networkOf(request.headers.get("cf-connecting-ip"));

const L = CAPACITY.rateLimits;
const perIp = new RateLimiter(L.perIp.limit, L.perIp.windowMs);
const perUser = new RateLimiter(L.perUser.limit, L.perUser.windowMs);
const play = new RateLimiter(L.play.limit, L.play.windowMs);
const friends = new RateLimiter(L.friends.limit, L.friends.windowMs);
const search = new RateLimiter(L.search.limit, L.search.windowMs);
const trades = new RateLimiter(L.trades.limit, L.trades.windowMs);
const dungeonSaves = new RateLimiter(L.dungeonSaves.limit, L.dungeonSaves.windowMs);
const tracks = new RateLimiter(L.tracks.limit, L.tracks.windowMs);
const tracksPerIp = new RateLimiter(L.tracksPerIp.limit, L.tracksPerIp.windowMs);

export const TOO_MANY = "Too many requests. Wait a few seconds and try again.";

/**
 * A cookie shaped like a session token as accounts.ts makes them (randomToken: 32 bytes, base64url). The shape alone,
 * not checked against D1: a made-up one of that shape passes, and the per-address limit is what bounds those.
 */
export const isSessionToken = (v: string | null): v is string => v !== null && /^[\w-]{43}$/.test(v);

/**
 * Whether this request may go ahead: null if so, else how long to wait. `ip` is skipped when `ipExempt` (a load test
 * from one machine; the LOAD_TEST variable on staging, never production). The account is a key only for a cookie shaped
 * like a session token (isSessionToken), and the limits are counted in order, the address first, stopping at the first
 * that refuses: a refused request uses up nothing further.
 */
export function rateLimited(req: { ip: string | null; session: string | null; play: boolean; friends?: boolean; search?: boolean; trades?: boolean; dungeonSaves?: boolean; tracks?: boolean }, now: number, ipExempt = false): number | null {
  const session = isSessionToken(req.session) ? req.session : null;
  const checks: [RateLimiter, string][] = [];
  // (The soundtrack counts by itself, never toward what the game's own requests may use.)
  if (req.ip && !ipExempt) checks.push([req.tracks ? tracksPerIp : perIp, req.ip]);
  if (session) checks.push([req.tracks ? tracks : perUser, session]);
  if (req.play) checks.push([play, session ?? `ip:${req.ip}`]);
  // (Friends' actions: a burst limit here; the daily and hourly caps are counted in D1, friends.ts.)
  if (req.friends) checks.push([friends, session ?? `ip:${req.ip}`]);
  // (The friends page's player search: its own limit, so typing never uses up friends' actions.)
  if (req.search) checks.push([search, session ?? `ip:${req.ip}`]);
  // (Friend trades' changes, Dec 16: an offer, Ready, Confirm, Cancel. An open window's reads count only toward the account's own limit.)
  if (req.trades) checks.push([trades, session ?? `ip:${req.ip}`]);
  // (The Holiday Dungeon's saves, Dec 21: each one a D1 write and a read.)
  if (req.dungeonSaves) checks.push([dungeonSaves, session ?? `ip:${req.ip}`]);
  for (const [l, k] of checks) {
    const r = l.hit(k, now);
    if (!r.ok) return r.retryMs;
  }
  return null;
}

const P = OPS.endpoint;
const problemLimits = {
  errors: [new RateLimiter(P.errors.perIp.limit, P.errors.perIp.windowMs), new RateLimiter(P.errors.perUser.limit, P.errors.perUser.windowMs)],
  report: [new RateLimiter(P.reports.perIp.limit, P.reports.perIp.windowMs), new RateLimiter(P.reports.perUser.limit, P.reports.perUser.windowMs)],
  contact: [new RateLimiter(CONTACT_FORM.perIp.limit, CONTACT_FORM.perIp.windowMs), new RateLimiter(CONTACT_FORM.perUser.limit, CONTACT_FORM.perUser.windowMs)],
} as const;

/**
 * POST /api/problems (problems.ts) and /api/contact (contact.ts): error reports, player reports and messages to us, each with their own limits per address and per
 * account (OPS.endpoint, CONTACT_FORM), on top of the API's. Null if this one may go ahead, else how long to wait. The address is
 * only a key in this instance's memory, never stored. The account is counted only for a cookie shaped like a session
 * token (isSessionToken) and only once the address is let through (a refused request uses up nothing).
 */
export function problemLimited(kind: "errors" | "report" | "contact", req: { ip: string | null; session: string | null }, now: number): number | null {
  const [perIp, perUser] = problemLimits[kind];
  if (req.ip) {
    const r = perIp.hit(req.ip, now);
    if (!r.ok) return r.retryMs;
  }
  if (isSessionToken(req.session)) {
    const r = perUser.hit(req.session, now);
    if (!r.ok) return r.retryMs;
  }
  return null;
}
