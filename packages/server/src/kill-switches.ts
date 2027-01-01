import { allPausable, bossesOff, pausedLine, pauseVariable, type Pausable } from "@chessroyale/core";

/**
 * The kill switches and the maintenance banner, read from the Worker's runtime variables (docs/areas/ops.md, "Kill
 * switches"; the parts and their lines: pauses.ts in core). Everything reads them through here.
 *   - `PAUSE_<NAME>` = "1" (or true, yes, on; a JSON true or 1) rests that part: PAUSE_CLASSIC, PAUSE_CROWD, PAUSE_RAID, PAUSE_SQUADS,
 *     PAUSE_SOLO, PAUSE_SHOP, PAUSE_FRIENDS, PAUSE_RANKED1V1, PAUSE_PAYMENTS (buying coins: purchases.ts, by its caller), PAUSE_BOSS_<ID>
 *     (the roster id: PAUSE_BOSS_PIG is Wrangler). Unset, "0" or anything else: on.
 *   - `MAINTENANCE_BANNER`: a short message at the top of every screen while it's set (at most 200 characters).
 * Read at most once a minute (CACHE_MS) for each Worker instance's environment object. Changing a variable in the
 * dashboard deploys a new version of the Worker, whose instances start with nothing cached, so in practice a change
 * applies within seconds of that deploy; the cache matters only if the switches ever move to storage (KV, D1).
 */
export interface KillSwitchEnv {
  MAINTENANCE_BANNER?: string;
  [key: `PAUSE_${string}`]: string | undefined;
}

export interface SwitchStatus {
  /** The parts resting now (pauses.ts: "squads", "boss:pig", …). */
  paused: Pausable[];
  /** The maintenance banner's message, or null. */
  banner: string | null;
}

export const CACHE_MS = 60_000;
const BANNER_MAX = 200;
const cache = new WeakMap<object, { at: number; status: SwitchStatus }>();

// (A dashboard "Text" variable is a string; a JSON one may be true or 1.)
export const on = (v: unknown) => v === true || v === 1 || (typeof v === "string" && /^(1|true|yes|on)$/i.test(v.trim()));

function read(env: object): SwitchStatus {
  const vars = env as Record<string, unknown>;
  const banner = typeof vars.MAINTENANCE_BANNER === "string" ? vars.MAINTENANCE_BANNER.trim().slice(0, BANNER_MAX) : "";
  return { paused: allPausable().filter((k) => on(vars[pauseVariable(k)])), banner: banner || null };
}

/** The switches as this Worker instance last read them (again once CACHE_MS has passed). */
export function switchStatus(env: object, now = Date.now()): SwitchStatus {
  const hit = cache.get(env);
  if (hit && now - hit.at < CACHE_MS) return hit.status;
  const status = read(env);
  cache.set(env, { at: now, status });
  return status;
}

/** Whether this part is resting. */
export const isPaused = (env: object, what: Pausable, now?: number): boolean => switchStatus(env, now).paused.includes(what);

/** The bosses resting, by id (a new lobby's `bossesOff`). */
export const pausedBosses = (env: object, now?: number): string[] => bossesOff(switchStatus(env, now).paused);

/** The server's answer to something new while its part is resting: 503, the friendly line, and which part. */
export const pausedResponse = (what: Pausable): Response =>
  new Response(JSON.stringify({ message: pausedLine(what), paused: what }), { status: 503, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/**
 * The residents' switch (residents.ts; docs/areas/ops.md, "Kill switches"): `PAUSE_RESIDENTS` = "1" (read as every PAUSE_ variable)
 * refuses every request of a resident's session (index.ts), every resident's `hello` and socket in every room (the lobby, 1 v 1,
 * Squads' lobby and party), and the residents route's POSTs. The server's own switch, not a part players see: never in /api/status.
 * Read straight from the variables each time (a dashboard change is a deploy, whose instances start afresh, as CACHE_MS says).
 */
export const residentsPaused = (env: object): boolean => on((env as Record<string, unknown>).PAUSE_RESIDENTS);

/**
 * Whether residents play (wrangler.jsonc `RESIDENTS_PLAY`; docs/areas/ops.md, "Residents, the host"). "0" (or false, no, off): none is
 * made or signed in and every resident is refused as while paused, but the host stays up and its check loops go on (residents.ts).
 * Unset or anything else: they play.
 */
export const residentsPlay = (env: object): boolean => {
  const v = (env as Record<string, unknown>).RESIDENTS_PLAY;
  return !(v === false || v === 0 || (typeof v === "string" && /^(0|false|no|off)$/i.test(v.trim())));
};

/** Whether a resident's sessions and sockets are refused: paused, or residents don't play. */
export const residentsRefused = (env: object): boolean => residentsPaused(env) || !residentsPlay(env);

/** The refusal's line while PAUSE_RESIDENTS is on or RESIDENTS_PLAY is "0" (a resident's requests and sockets, and the residents route's POSTs). */
export const RESIDENTS_PAUSED = "Residents are paused.";
