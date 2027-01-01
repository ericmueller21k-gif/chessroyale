/**
 * Residents (Eric, Nov 25: "literally have 200 bots made which just sit on the server and play ranked, play 50v50 ... we need to
 * simulate a small soft launch"; the design: `notes/residents-design.md` on claude/director-notes; docs/decisions/2026-11-25-residents-server.md):
 * real accounts (`users.resident` = 1) a program outside the game's servers plays as people do, through the same routes and sockets.
 * Unlike test accounts they count everywhere a player counts (the "Top N%", 1 v 1's top places, name search), because Eric wants to
 * see them there. Fair play records their signals but never opens a case for one (fairplay.ts); the engine server is never woken for
 * a lobby of residents alone (lobby.ts residentsOnly); a lobby's host is a real person whenever one is connected (lobby.ts pickHost).
 *
 *   POST /api/admin/residents {name, look?}  → makes the resident (or finds it) and signs the program in as it (the session cookie);
 *                                               an admin is answered without being signed in (their own browser stays theirs)
 *   POST /api/admin/residents/roster {count} → who the residents are: each one's name and its own random seed, made here once and kept
 *                                               (residentRoster); accounts no longer on it are retired (retireResidents). The program's alone
 *   GET  /api/admin/residents                → every resident, today's numbers, fair play's "would have" counts, the last heartbeat
 *   POST /api/admin/residents/beat {…}       → the program's heartbeat (its own numbers), kept in D1 `meta` (the latest only)
 *   GET  /api/admin/residents/judge?limit=N[&slot=K&slots=N] → fair play's 1 v 1: games whose people's plies the program must score (a
 *                                               game against a resident; between two people, the plies their devices didn't agree on), one
 *                                               judge loop's share of them: slot K of N
 *   POST /api/admin/residents/judge {game, reports, version} → the program's numbers for those plies (fairplay-duel.ts
 *                                               residentsJudgeList, residentJudging)
 *   GET  /api/admin/residents/human?limit=N[&slot=K&slots=N] → fair play's 1 v 1 human-move check: ranked games' sides whose moves the
 *                                               program hasn't priced with Maia yet (residentsHumanList)
 *   POST /api/admin/residents/human {game, side, level, prices} → Maia's chances for those moves (residentHuman); `failed: true`
 *                                               in place of the prices when it couldn't price them (the side is listed last); `quick`
 *                                               and `low` beside them: her chances of the quick moves at the lower level (logged only)
 *   GET  /api/admin/residents/deep?limit=N[&slot=K&slots=N] → fair play's 1 v 1 deep check: the sides waiting, in its order
 *                                               (residentsDeepList)
 *   POST /api/admin/residents/deep {game, side, level, scores, prices} → the full network's scores of each ply's group and Maia's chances
 *                                               over them (residentDeep); `failed: true` when it couldn't read the side
 *
 * Callers: an admin's session (from the site itself), the e2e's local key, or a script through Cloudflare Access with the service token
 * `RESIDENTS_CLIENT_ID` names (the residents' own: the always-on host, residents-host.ts), or the one `TEST_ACCOUNTS_CLIENT_ID` names
 * (the director's own runs, kept on purpose). Anyone else: "Not found". The POSTs are refused while the kill switch `PAUSE_RESIDENTS`
 * is on (503, `RESIDENTS_PAUSED`). While `RESIDENTS_PLAY` is "0" (the host only checks games) the POST that makes a resident or signs one
 * in is refused the same way, whoever asks; the check routes and the heartbeat work as ever.
 */

import { BOT_LOOKS, CRATES, JUDGE_REPLAY, RANKED_1V1, RESIDENTS as RESIDENT_SETTINGS, championAsset, residentCountry, rollChampion, rollCrate, tierItems, type CrateDef, type Rng } from "@chessroyale/core";
import { cleanName, createSession, d1Sql, ensureSchema, getUser, randomToken, sessionEnded, sha256, stmt, updateProfile, type Sql, type User } from "./accounts.ts";
import { viaAccess, type AccessEnv } from "./access.ts";
import { adminSession, type AdminEnv } from "./admin.ts";
import { SESSION_COOKIE, readCookie, sessionCookie } from "./api.ts";
import { banAnswer, endSession, sessionResident } from "./ban-gate.ts";
import { caseOf } from "./fairplay.ts";
import { JUDGE_BODY_MAX, residentDeep, residentHuman, residentJudging, residentsDeepList, residentsHumanList, residentsJudgeList } from "./fairplay-duel.ts";
import { e2eSqlAllowed, type E2eSqlEnv } from "./e2e-sql.ts";
import { RESIDENTS_PAUSED, residentsPaused, residentsPlay, residentsRefused } from "./kill-switches.ts";
import { hostPlan, type HostPlan, type ResidentsHostEnv } from "./residents-host-plan.ts";
import { applyOp, cond, keyFor, leg, ledgerAccount } from "./ledger.ts";
import { openingRng } from "./locker.ts";
import { replayList, replayQueue, replayVerdict } from "./judge-replays.ts";
import { claimIfFree, fillNameKeys, nameKeyOf } from "./names.ts";
import { NOT_THESE, residentName } from "./resident-names.ts";

export { RESIDENTS_PAUSED };

/** POST /api/admin/residents: make the resident named `name` (or find it), and sign in as it. */
export interface ResidentRequest {
  /** Its name (through cleanName and the name filter, at most 16 characters); its email is `<slug>@resident.hunchess`. */
  name: string;
  /** Only when it's made (ignored for one that exists): its default pawn color and its icon (one of the free emoji icons, or a drawn one). */
  look?: { pawn?: "white" | "black"; icon?: string };
  /**
   * The rating it plays at (its label, RESIDENTS.ratings). A label unlike the last one kept sets its ranked 1 v 1 rating to it, once
   * (residentLabel).
   */
  label?: number;
}

/** A label the route takes: a whole number in Maia's and Stockfish's reach. */
const LABEL_MIN = 100;
const LABEL_MAX = 3500;
const isLabel = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= LABEL_MIN && n <= LABEL_MAX;

/**
 * A resident's label (the rating it plays at) as its ranked 1 v 1 rating (docs/decisions/2026-12-02-residents-spread.md, the director's
 * follow-up): when the label differs from the last one kept (D1 `meta`, `resident-label:<id>`; a new resident has none), its 1 v 1 rating
 * becomes the label with a placement's deviation (RANKED_1V1.rating.startRd), once; its games, results and ladder stay. So a resident moved up the spread is paired and rated where it now plays, and never takes honest players'
 * rank points at its old rating while it climbs. True when it set the rating.
 */
export async function residentLabel(sql: Sql, userId: string, label: unknown, now: number): Promise<boolean> {
  if (!isLabel(label)) return false;
  const key = `resident-label:${userId}`;
  const kept = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", key);
  const last = kept ? Number(kept.value) : null;
  const reset = last !== label;
  await sql.batch([
    ...(reset
      ? [
          stmt(
            `INSERT INTO ranked_1v1 (user_id, rating, rd, games, wins, losses, draws, ladder, last_game, last_at, peak, streak)
             VALUES (?, ?, ?, 0, 0, 0, 0, NULL, NULL, NULL, NULL, 0)
             ON CONFLICT (user_id) DO UPDATE SET rating = excluded.rating, rd = excluded.rd`,
            userId,
            label,
            RANKED_1V1.rating.startRd,
          ),
        ]
      : []),
    stmt("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value", key, String(label)),
  ]);
  if (reset) console.log(`resident ${userId}: 1 v 1 rating set to its label ${label} (was ${last ?? "none"}) at ${now}`);
  return reset;
}

/**
 * The answer to POST /api/admin/residents. For the token's and the e2e key's callers it carries the session cookie (`hc_session`) in
 * `Set-Cookie`, unless the request already carried a live session of this resident (`reused`: kept, no new cookie). Every new session
 * ends the resident's others, so restarts never pile up session rows.
 */
export interface ResidentAnswer {
  id: string;
  name: string;
  email: string;
  /** Made by this call (false: it existed). */
  created: boolean;
  /** The common locker items it was given when it was made (their defs; [] for one that existed, or none drawn). */
  seeded: string[];
  /** The request's own session of this resident was live and is kept (no Set-Cookie). Absent for an admin. */
  reused?: boolean;
}

/** POST /api/admin/residents/beat: the program's heartbeat, any JSON object of its own numbers (at most BEAT_MAX_BYTES). */
export type ResidentBeat = Record<string, unknown>;

/** The answer to POST /api/admin/residents/beat. */
export interface ResidentBeatAnswer {
  ok: true;
  at: number;
  /** Residents play (RESIDENTS_PLAY): a program that only checks starts over once they do. */
  play: boolean;
}

/** What detection would have done about a resident's match, had it been anyone's (fairplay.ts): stored as `fairplay_matches.would`. */
export type WouldHave = "watch" | "review" | "pool" | "ban";

/** One resident in GET /api/admin/residents. */
export interface ResidentRow {
  id: string;
  name: string;
  createdAt: number;
  lastSeen: number | null;
  /** Its ranking rating (users.rating), and its 1 v 1 rating (ranked_1v1), or null. */
  rating: number | null;
  duelRating: number | null;
  /** Online results today (UTC), every mode. */
  gamesToday: number;
}

/** The answer to GET /api/admin/residents. */
export interface ResidentsReport {
  /** PAUSE_RESIDENTS is on. */
  paused: boolean;
  /** Residents play (RESIDENTS_PLAY isn't "0"). False: the program signs none in and runs its check loops alone (it asks here as it starts). */
  play: boolean;
  /** What the 15-minute cron does about the always-on host (residents-host-plan.ts hostPlan), from the Worker's variables. */
  host: HostPlan;
  /** The program's last heartbeat: when it came, who sent it ("access:residents", "access:test", "e2e", "admin:<email>"), and what it said. */
  beat: { at: number; by: string; beat: ResidentBeat } | null;
  today: {
    /** Midnight UTC, today. */
    since: number;
    /** Online results of residents today, by mode ("crowd", "1v1", …). */
    results: Record<string, number>;
    /** Residents with a result today. */
    players: number;
    /** Ranked 1 v 1 games ended today with a resident in them, and of those, games against a real person. */
    duels: number;
    duelsWithPeople: number;
  };
  /** Fair play over residents' kept matches: how many were recorded, and what detection would have done (never done for a resident). */
  fairPlay: { matches: number; would: Record<WouldHave, number> };
  /** The judges' checks waiting for the host to replay them (judge-replays.ts): how many, and the oldest's age (ms). */
  replays: { waiting: number; oldestMs: number | null };
  residents: ResidentRow[];
}


/** The heartbeat's largest body: the program's counts, errors by kind and judge times fit in a few kilobytes. */
export const BEAT_MAX_BYTES = 16_384;
/** Where the latest heartbeat is kept (D1 `meta`). */
export const BEAT_KEY = "residents:beat";
/** The residents' email domain: not a real one, so nothing is ever sent and no code sign-in can reach them. */
export const RESIDENT_DOMAIN = "resident.hunchess";
/** How many common locker items a new resident is given, at most (0 to this many, evenly). */
export const SEED_MAX = 3;

export type ResidentsEnv = AdminEnv &
  AccessEnv &
  E2eSqlEnv & {
    /**
     * The residents program's service token: its client ID (its JWT's `common_name`). Unset or empty, no token gets in through it
     * (wrangler.jsonc `vars`: an identifier, not a secret). It stays at launch for the checks: RESIDENTS_PLAY "0" keeps it from making or
     * signing in a resident (test/launch-flags.test.ts).
     */
    RESIDENTS_CLIENT_ID?: string;
    /** The test accounts' token (test-accounts.ts), taken here too: the director's own runs of the program, from its sessions. */
    TEST_ACCOUNTS_CLIENT_ID?: string;
    /** The kill switch (kill-switches.ts residentsPaused): "1" refuses the POSTs here, and every resident everywhere. */
    PAUSE_RESIDENTS?: string;
    /** "0": residents don't play and the host only checks games (kill-switches.ts residentsPlay). */
    RESIDENTS_PLAY?: string;
  };

/** Checks Access's token for the route, with `env.OPS_ACCESS_CLIENT_ID` set to the one client ID it may carry (viaAccess). */
type AccessCheck = (request: Request, env: AccessEnv) => Promise<boolean>;

/** A resident's email from its name: "Mossy Bishop" → mossy-bishop@resident.hunchess (null: no letters or digits in it). */
export function residentEmail(name: string): string | null {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug ? `${slug}@${RESIDENT_DOMAIN}` : null;
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store", ...headers } });
const notFound = () => json({ message: "Not found" }, 404);
/** The refusal while PAUSE_RESIDENTS is on: 503, as a resting part's (kill-switches.ts pausedResponse), naming "residents". */
export const residentsPausedResponse = () => json({ message: RESIDENTS_PAUSED, paused: "residents" }, 503);

/**
 * Who's asking, if they may: "access:residents" (through Access with the service token `RESIDENTS_CLIENT_ID` names: the host),
 * "access:test" (the one `TEST_ACCOUNTS_CLIENT_ID` names, while set: the director's own runs), "e2e" (the local e2e's key),
 * "admin:<email>" (an admin's session; a change only from the site itself: the origin is checked); null for anyone else.
 */
async function caller(request: Request, env: ResidentsEnv, sql: Sql, now: number, access: AccessCheck): Promise<string | null> {
  // (Each token by its own client ID: a token Access issued for another path carries a valid signature and audience too. test-accounts.ts.
  // Which one it was goes into the heartbeat, so two programs at once show.)
  const tokens: [string | undefined, string][] = [
    [env.RESIDENTS_CLIENT_ID?.trim(), "access:residents"],
    [env.TEST_ACCOUNTS_CLIENT_ID?.trim(), "access:test"],
  ];
  const tried = new Set<string>();
  for (const [client, who] of tokens) {
    if (!client || tried.has(client)) continue;
    tried.add(client);
    if (await access(request, { ...env, OPS_ACCESS_CLIENT_ID: client })) return who;
  }
  if (e2eSqlAllowed(env.E2E_SQL, request.headers.get("x-e2e-sql"))) return "e2e";
  // (An admin's session from the last ADMIN.sessionHours only: admin.ts adminSession, Dec 3. An older one: as anyone else's.)
  const session = await adminSession(sql, env, request, now);
  if (!session || "stale" in session) return null;
  const user = session.user;
  return `admin:${user!.email!.toLowerCase()}`;
}

/** The crates with common items, and those items' own crate (a seeded item says which crate it's from, as an opened one does). */
const SEED_CRATES: readonly CrateDef[] = CRATES.filter((c) => tierItems(c, "common").length > 0);

/**
 * 0 to SEED_MAX common locker items for a new resident, rolled as a crate's common box rolls them (its item evenly, its color by the
 * usual odds, its purity on the usual curve): one ledger op, `resident-seed:<ledger id>`, so it applies once however often it's tried.
 * The items' defs (none: []).
 */
export async function seedLocker(sql: Sql, userId: string, now: number, rng: Rng = openingRng()): Promise<string[]> {
  const n = Math.min(SEED_MAX, Math.floor(rng() * (SEED_MAX + 1)));
  if (!n || !SEED_CRATES.length) return [];
  const me = await ledgerAccount(sql, userId);
  if (!me) return [];
  const rolls = Array.from({ length: n }, () => {
    const crate = SEED_CRATES[Math.min(SEED_CRATES.length - 1, Math.floor(rng() * SEED_CRATES.length))]!;
    // (The crate's common box alone: rollCrate's own draw of an item, color and purity, never Fischer Random.)
    const roll = rollCrate(rng, { ...crate, strip: [{ tier: "common", weight: 1 }], fischer: [] });
    const id = [...crypto.getRandomValues(new Uint8Array(9))].map((b) => b.toString(16).padStart(2, "0")).join("");
    return { crate: crate.id, item: { ...roll, id } };
  });
  const done = await applyOp(sql, me, {
    id: keyFor((a) => `resident-seed:${a}`, me),
    reason: "resident seed",
    now,
    legs: rolls.map((r) => leg.item(userId, r.item, r.crate, now)),
  });
  return done === "applied" ? rolls.map((r) => r.item.def) : [];
}

/**
 * A practice player's champion, picked once and stored with its account, like its items (Dec 28): the God King or one rolled as the shop rolls,
 * at BOT_LOOKS.champion's shares. Owned and worn as anyone's (`champions`, `champion_on`), through one ledger op, `resident-champion:<ledger id>`,
 * its copy never tradeable; read as anyone's. Asked at every sign-in, so an account made before this gets its own at its next one: D1 `meta`,
 * `resident-champion:<id>`, says it's been picked (the God King leaves no other row), written in the same batch.
 */
export async function seedChampion(sql: Sql, userId: string, now: number, rng: Rng = openingRng()): Promise<void> {
  const key = `resident-champion:${userId}`;
  if (await sql.first("SELECT value FROM meta WHERE key = ?", key)) return;
  const odds = BOT_LOOKS.champion;
  const got = rng() < odds.godKing ? null : rollChampion(rng, []);
  if (!got) return void (await sql.run("INSERT INTO meta (key, value) VALUES (?, 'god-king') ON CONFLICT (key) DO NOTHING", key));
  const chroma = rng() < odds.ownLook ? null : got.chroma;
  const colors = rng() < odds.secondary ? "secondary" : "primary";
  const me = await ledgerAccount(sql, userId);
  if (!me) return;
  await applyOp(sql, me, {
    id: keyFor((a) => `resident-champion:${a}`, me),
    reason: "resident champion",
    now,
    // (Two sign-ins at once: the first pick stands, the God King too.)
    when: cond("NOT EXISTS (SELECT 1 FROM meta WHERE key = ?)", key),
    legs: [leg.champion(userId, { ...got, noTrade: true }, now)],
    also: (ours) => [
      stmt(`INSERT INTO champion_on (user_id, champion, chroma, colors) SELECT ?, ?, ?, ? WHERE ${ours.sql} ON CONFLICT (user_id) DO NOTHING`, userId, got.champion, chroma, colors, ...ours.params),
      stmt(`INSERT INTO meta (key, value) SELECT ?, ? WHERE ${ours.sql} ON CONFLICT (key) DO NOTHING`, key, championAsset(got), ...ours.params),
    ],
  });
}

/**
 * Makes the named resident, or finds it. Refused for a name with no usable address, one the name filter refuses, or an address a
 * non-resident account has. A new one gets `look` (its pawn color and icon, as PATCH /api/me checks them) and its seeded items.
 */
export async function residentAccount(
  sql: Sql,
  name: unknown,
  look: unknown,
  now: number,
  rng?: Rng,
): Promise<{ user: User; created: boolean; seeded: string[] } | { error: string; status: number }> {
  const clean = cleanName(name);
  const email = clean ? residentEmail(clean) : null;
  if (!clean || !email) return { error: "a name is required (letters or digits, at most 16 characters, and one the name filter allows)", status: 400 };
  const found = await sql.first<{ id: string; resident: number | null; closed_at: number | null }>("SELECT id, resident, closed_at FROM users WHERE email = ?", email);
  if (found && found.resident !== 1) return { error: "that address belongs to an account that isn't a resident", status: 409 };
  if (found && found.closed_at !== null) return { error: "that resident is retired", status: 410 };
  if (found) return { user: (await getUser(sql, found.id))!, created: false, seeded: [] };
  // (An id as every account's: `users.resident` alone says what it is.)
  const id = randomToken(12);
  // (One statement: two calls making the same name at once make one account; the second finds it.)
  await sql.run("INSERT INTO users (id, name, email, created_at, last_seen, resident) VALUES (?, ?, ?, ?, ?, 1) ON CONFLICT (email) DO NOTHING", id, clean, email, now, now);
  const made = await sql.first<{ id: string; resident: number | null }>("SELECT id, resident FROM users WHERE email = ?", email);
  if (!made || made.resident !== 1) return { error: "that address belongs to an account that isn't a resident", status: 409 };
  if (made.id !== id) return { user: (await getUser(sql, made.id))!, created: false, seeded: [] };
  await claimIfFree(sql, clean, id, now);
  const l = look && typeof look === "object" ? (look as { pawn?: unknown; icon?: unknown }) : {};
  const user = l.pawn !== undefined || l.icon !== undefined ? await updateProfile(sql, id, { pawn: l.pawn, icon: l.icon }) : (await getUser(sql, id))!;
  const seeded = await seedLocker(sql, id, now, rng);
  return { user, created: true, seeded };
}

/** One resident on the roster: its name, and the random seed everything about it is drawn from (core residentSeed; the program's profiles.ts). */
export interface RosterEntry {
  name: string;
  seed: string;
}

/** Where the roster is kept (D1 `meta`), and the most it holds. */
export const ROSTER_KEY = "residents:roster";
export const ROSTER_MAX = 1000;
const ROSTER_NUMBER = RESIDENT_SETTINGS.roster;

/** The names a roster is made from first, when the database has any (D1 `meta`: a JSON array). The list is never in an answer or a log. */
export const NAMES_KEY = "residents:names";

/** The roster as kept: its number (RESIDENTS.roster as it was made), and each resident with the address its account has. */
interface KeptRoster {
  number: number;
  residents: (RosterEntry & { email: string })[];
}

/** A kept list's text read. One that won't read throws (another roster in its place would retire every resident), quoting none of it. */
function readKept<T>(text: string, what: string, right: (x: unknown) => x is T): T {
  let x: unknown;
  try {
    x = JSON.parse(text);
  } catch {
    // (JSON.parse's own message quotes the text.)
  }
  if (!right(x)) throw new Error(`the residents' ${what} can't be read`);
  return x;
}
const isRoster = (x: unknown): x is KeptRoster => !!x && typeof x === "object" && Number.isInteger((x as KeptRoster).number) && Array.isArray((x as KeptRoster).residents);
const isNames = (x: unknown): x is unknown[] => Array.isArray(x);
const keptText = async (sql: Sql, key: string) => (await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", key))?.value ?? null;

/** The roster as kept, or null for none yet. */
async function keptRoster(sql: Sql): Promise<KeptRoster | null> {
  const text = await keptText(sql, ROSTER_KEY);
  return text === null ? null : readKept(text, "roster", isRoster);
}

/**
 * Who the residents are, at least `count` of them: names nobody has that the name filter and NOT_THESE allow, from the database's own list at random
 * (NAMES_KEY), then, with none there or none left, made (resident-names.ts); each with a random seed. Made once and kept; asked for more,
 * the rest are added. Two asks at once keep one roster, the first written. `number` (RESIDENTS.roster) above the kept one's: another roster
 * is made in its place, with none of its names; lower: the kept one stays.
 */
export async function residentRoster(sql: Sql, count: number, now: number, rng: Rng = randomRng, number: number = ROSTER_NUMBER): Promise<RosterEntry[]> {
  await fillNameKeys(sql, now);
  for (let tries = 0; tries < 20; tries++) {
    const text = await keptText(sql, ROSTER_KEY);
    const old = text === null ? null : readKept(text, "roster", isRoster);
    const kept: KeptRoster = old && old.number >= number ? old : { number, residents: [] };
    const need = count - kept.residents.length;
    if (need <= 0) return kept.residents.map(({ name, seed }) => ({ name, seed }));
    // (Those before it included: another roster takes none of their names.)
    const used = [...(old?.residents ?? []), ...kept.residents];
    const keys = new Set(used.map((x) => nameKeyOf(x.name)));
    const emails = new Set(used.map((x) => x.email));
    const fresh: { name: string; key: string; email: string; listed: boolean }[] = [];
    const add = (name: unknown, listed: boolean): boolean => {
      const key = typeof name === "string" && cleanName(name) === name && !NOT_THESE.test(name) ? nameKeyOf(name) : null;
      const email = key ? residentEmail(name as string) : null;
      if (!key || !email || keys.has(key) || emails.has(email)) return false;
      keys.add(key);
      emails.add(email);
      return !!fresh.push({ name: name as string, key, email, listed });
    };
    const names = await keptText(sql, NAMES_KEY);
    for (const name of names === null ? [] : shuffled(readKept(names, "names", isNames), rng)) add(name, true);
    // (Made ones after them, no two beginning alike while there are such to find.)
    const starts = new Set(kept.residents.map((x) => startOf(x.name)));
    for (let made = 0, alike = 0; made < need; ) {
      const name = residentName(rng);
      if (starts.has(startOf(name)) && alike++ < 5000) continue;
      if (!add(name, false)) continue;
      starts.add(startOf(name));
      made++;
    }
    // (Those an account has already are left out; still too few, the next turn finds others.)
    const taken = new Set(
      (
        await sql.all<{ x: string }>(
          "SELECT key AS x FROM name_keys WHERE key IN (SELECT value FROM json_each(?1)) UNION ALL SELECT email AS x FROM users WHERE email IN (SELECT value FROM json_each(?2))",
          JSON.stringify(fresh.map((f) => f.key)),
          JSON.stringify(fresh.map((f) => f.email)),
        )
      ).map((r) => r.x),
    );
    const free = fresh.filter((f) => !taken.has(f.key) && !taken.has(f.email)).slice(0, need);
    const next = JSON.stringify({ number: kept.number, residents: [...kept.residents, ...free.map(({ name, email }) => ({ name, seed: randomToken(18), email }))] } satisfies KeptRoster);
    const written =
      text !== null
        ? await sql.all("UPDATE meta SET value = ? WHERE key = ? AND value = ? RETURNING key", next, ROSTER_KEY, text)
        : await sql.all("INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO NOTHING RETURNING key", ROSTER_KEY, next);
    const listed = free.filter((f) => f.listed).length;
    if (written.length) console.log(`roster ${kept.number}: ${listed} names from the list, ${free.length - listed} made`);
  }
  throw new Error("the residents' roster couldn't be made");
}

/** How a name begins, its first five letters: no two made names on the roster begin alike. */
const startOf = (name: string): string => name.toLowerCase().replace(/[^a-z]/g, "").slice(0, 5);

/** Every draw from the server's own randomness. */
const randomRng: Rng = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;
function shuffled<T>(list: readonly T[], rng: Rng): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const k = Math.floor(rng() * (i + 1));
    [out[i], out[k]] = [out[k]!, out[i]!];
  }
  return out;
}

/** How many accounts are retired in one step. */
const RETIRE_STEP = 25;
/** The roster's addresses, read where they're kept (?: ROSTER_KEY). */
const ON_ROSTER = "SELECT r.value ->> 'email' FROM meta m, json_each(m.value, '$.residents') r WHERE m.key = ?";

/**
 * Retires every resident not on the kept roster: signed out and closed as any account is closed (closings.ts: off the ladder, the search
 * and profiles; its games and records stay). A few at a time, each step whole in itself, so one that stops halfway is finished by the next
 * ask. Each write reads the roster and `resident = 1` itself: no account on the roster as it is then, and no person's, is ever closed
 * here; with no roster, none is. How many it retired.
 */
export async function retireResidents(sql: Sql, now: number): Promise<number> {
  const OLD = `resident = 1 AND closed_at IS NULL AND EXISTS (${ON_ROSTER}) AND email NOT IN (${ON_ROSTER})`;
  let retired = 0;
  for (;;) {
    const old = await sql.all<{ id: string }>(`SELECT id FROM users WHERE ${OLD} ORDER BY id LIMIT ?`, ROSTER_KEY, ROSTER_KEY, RETIRE_STEP);
    if (!old.length) return retired;
    const ids = JSON.stringify(old.map((r) => r.id));
    await sql.batch([
      stmt(`DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE id IN (SELECT value FROM json_each(?)) AND ${OLD})`, ids, ROSTER_KEY, ROSTER_KEY),
      stmt(`UPDATE users SET closed_at = ?, closed_reason = 'retired' WHERE id IN (SELECT value FROM json_each(?)) AND ${OLD}`, now, ids, ROSTER_KEY, ROSTER_KEY),
    ]);
    sessionEnded();
    retired += (await sql.first<{ n: number }>("SELECT COUNT(*) AS n FROM users WHERE closed_at = ? AND id IN (SELECT value FROM json_each(?))", now, ids))!.n;
  }
}

/**
 * Signs the program in as `user`: the request's own session when it's this resident's and live (kept: null), else a new one (its
 * token), every other session of the resident ended, so a restart that lost its cookies never piles up session rows. Sessions are
 * stored only as hashes, so the program's cookie is the only way to reuse one.
 */
export async function residentSession(sql: Sql, request: Request, userId: string, now: number): Promise<string | null> {
  const token = readCookie(request, SESSION_COOKIE);
  const hash = token ? await sha256(token) : null;
  const s = hash ? await sql.first<{ user_id: string; expires_at: number }>("SELECT user_id, expires_at FROM sessions WHERE token_hash = ?", hash) : null;
  if (s && s.user_id === userId && s.expires_at >= now) return null;
  const fresh = await createSession(sql, userId, now);
  await sql.run("DELETE FROM sessions WHERE user_id = ? AND token_hash != ?", userId, await sha256(fresh));
  sessionEnded();
  return fresh;
}

const DAY = 86_400_000;
const RESIDENTS = "SELECT id FROM users WHERE resident = 1";

/** GET's answer: every resident, today's numbers, fair play's "would have" counts and the program's last heartbeat. */
export async function residentsReport(sql: Sql, env: object, now: number): Promise<ResidentsReport> {
  const since = Math.floor(now / DAY) * DAY;
  const [users, perUser, byMode, duels, fairCount, would, beat, replays] = await Promise.all([
    sql.all<{ id: string; name: string; created_at: number; last_seen: number | null; rating: number | null; duel: number | null }>(
      "SELECT u.id, u.name, u.created_at, u.last_seen, u.rating, r.rating AS duel FROM users u LEFT JOIN ranked_1v1 r ON r.user_id = u.id WHERE u.resident = 1 AND u.closed_at IS NULL ORDER BY u.name COLLATE NOCASE, u.id",
    ),
    sql.all<{ user_id: string; n: number }>(`SELECT user_id, COUNT(*) AS n FROM results WHERE online = 1 AND played_at >= ? AND user_id IN (${RESIDENTS}) GROUP BY user_id`, since),
    sql.all<{ mode: string; n: number }>(`SELECT mode, COUNT(*) AS n FROM results WHERE online = 1 AND played_at >= ? AND user_id IN (${RESIDENTS}) GROUP BY mode`, since),
    sql.first<{ n: number; people: number | null }>(
      `SELECT COUNT(*) AS n, SUM(CASE WHEN w.resident IS 1 AND b.resident IS 1 THEN 0 ELSE 1 END) AS people
       FROM ranked_1v1_games g LEFT JOIN users w ON w.id = g.white_id LEFT JOIN users b ON b.id = g.black_id
       WHERE g.ended_at >= ? AND (w.resident = 1 OR b.resident = 1)`,
      since,
    ),
    sql.first<{ n: number }>(`SELECT COUNT(*) AS n FROM fairplay_matches WHERE user_id IN (${RESIDENTS})`),
    sql.all<{ would: string; n: number }>(`SELECT would, COUNT(*) AS n FROM fairplay_matches WHERE would IS NOT NULL AND user_id IN (${RESIDENTS}) GROUP BY would`),
    sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", BEAT_KEY),
    replayQueue(sql, now),
  ]);
  const games = new Map(perUser.map((r) => [r.user_id, r.n]));
  const wouldHave: Record<WouldHave, number> = { watch: 0, review: 0, pool: 0, ban: 0 };
  for (const w of would) if (Object.hasOwn(wouldHave, w.would)) wouldHave[w.would as WouldHave] = w.n;
  let last: ResidentsReport["beat"] = null;
  try {
    last = beat ? (JSON.parse(beat.value) as ResidentsReport["beat"]) : null;
  } catch {
    // (A kept beat that won't read: none.)
  }
  return {
    paused: residentsPaused(env),
    play: residentsPlay(env),
    host: hostPlan(env as ResidentsHostEnv),
    beat: last,
    today: {
      since,
      results: Object.fromEntries(byMode.map((r) => [r.mode, r.n])),
      players: perUser.length,
      duels: duels?.n ?? 0,
      duelsWithPeople: duels?.people ?? 0,
    },
    fairPlay: { matches: fairCount?.n ?? 0, would: wouldHave },
    replays,
    residents: users.map((u) => ({ id: u.id, name: u.name, createdAt: u.created_at, lastSeen: u.last_seen, rating: u.rating, duelRating: u.duel, gamesToday: games.get(u.id) ?? 0 })),
  };
}

/** The host in the health view (health.ts): whether residents play, what the cron does about it, its last heartbeat, and it all in words. */
export interface HostHealth {
  play: boolean;
  host: HostPlan;
  /** When the last heartbeat came, and whether that program had residents playing (null: a program from before it said). */
  beat: { at: number; play: boolean | null } | null;
  says: string;
}

/** The host's part of the health view. One read. */
export async function hostHealth(sql: Sql, env: object): Promise<HostHealth> {
  const play = residentsPlay(env);
  const host = hostPlan(env as ResidentsHostEnv);
  let beat: HostHealth["beat"] = null;
  let noRoster = false;
  try {
    const row = await sql.first<{ value: string }>("SELECT value FROM meta WHERE key = ?", BEAT_KEY);
    const b = row ? (JSON.parse(row.value) as { at?: unknown; beat?: { play?: unknown; accounts?: unknown } }) : null;
    if (typeof b?.at === "number") beat = { at: b.at, play: typeof b.beat?.play === "boolean" ? b.beat.play : null };
    noRoster = b?.beat?.play === true && b.beat.accounts === 0;
  } catch {
    // (No answer, or a beat that won't read: none.)
  }
  const says =
    host.action === "none" ? "There is no host here." : host.action === "stop" ? `The host is stopped, so no games are checked: ${host.why}.` : play && noRoster ? "Residents have no roster yet, so none play. The host checks games." : play ? "Residents play, and the host checks games." : "Residents don't play. The host only checks games.";
  return { play, host, beat, says };
}

/** POST /beat: the program's numbers, kept as the latest (one row in `meta`). Refused: not a JSON object, or over BEAT_MAX_BYTES. */
export async function keepBeat(sql: Sql, text: string, by: string, now: number): Promise<{ ok: true; at: number } | { error: string; status: number }> {
  if (new TextEncoder().encode(text).length > BEAT_MAX_BYTES) return { error: `a heartbeat is at most ${BEAT_MAX_BYTES} bytes`, status: 413 };
  let beat: unknown;
  try {
    beat = JSON.parse(text);
  } catch {
    beat = null;
  }
  if (!beat || typeof beat !== "object" || Array.isArray(beat)) return { error: "a heartbeat is a JSON object", status: 400 };
  await sql.run(
    "INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT (key) DO UPDATE SET value = excluded.value",
    BEAT_KEY,
    JSON.stringify({ at: now, by, beat }),
  );
  return { ok: true, at: now };
}

/**
 * Every path this file answers, each served by its branch below. One list, read by the router and by the test that every path the
 * residents' program calls is one of them (residents.test.ts): the deep check's was left out of a hand-kept list beside the branches, so
 * its GET and POST were 404 and no 1 v 1 deep check ran (the outside audit of Dec 4, pass 2a, finding 1).
 */
export const RESIDENT_ROUTES = ["/api/admin/residents", "/api/admin/residents/roster", "/api/admin/residents/beat", "/api/admin/residents/judge", "/api/admin/residents/human", "/api/admin/residents/deep", "/api/admin/residents/replay"] as const;

/** The routes (null: not one of them). */
export async function handleResidents(
  request: Request,
  env: ResidentsEnv,
  opts: { now?: number; fetcher?: typeof fetch; access?: AccessCheck; rng?: Rng } = {},
): Promise<Response | null> {
  const url = new URL(request.url);
  if (!(RESIDENT_ROUTES as readonly string[]).includes(url.pathname)) return null;
  if (!env.DB) return notFound();
  const sql = d1Sql(env.DB);
  await ensureSchema(sql, env.DB);
  const now = opts.now ?? Date.now();
  const who = await caller(request, env, sql, now, opts.access ?? ((r, e) => viaAccess(r, e, now, opts.fetcher)));
  if (!who) return notFound();
  // (The program's loop `slot` of `slots`, one per core: the delta review of #1120, N-a.)
  const n = Math.floor(Number(url.searchParams.get("slots") ?? 1));
  const k = Math.floor(Number(url.searchParams.get("slot") ?? 0));
  const slot = n > 1 && n <= 64 && k >= 0 && k < n ? { k, n } : null;
  // (Fair play's 1 v 1 human-move check: the program prices every ranked game's moves with Maia; fairplay-duel.ts.)
  if (url.pathname.endsWith("/human")) {
    if (request.method === "GET") return json(await residentsHumanList(sql, Number(url.searchParams.get("limit") ?? 3) || 3, slot));
    if (request.method !== "POST" || who.startsWith("admin:")) return json({ message: "GET, or POST from the program" }, 405);
    if (residentsPaused(env)) return residentsPausedResponse();
    if (Number(request.headers.get("content-length") ?? 0) > JUDGE_BODY_MAX) return json({ message: "Too large" }, 413);
    const r = await residentHuman(sql, await request.json().catch(() => null), now);
    return r.ok ? json(r) : json({ message: r.message }, r.status);
  }
  // (Fair play's 1 v 1 deep check: the program reads suspicious and reported sides with the full network; fairplay-duel.ts.)
  if (url.pathname.endsWith("/deep")) {
    if (request.method === "GET") return json(await residentsDeepList(sql, Number(url.searchParams.get("limit") ?? 1) || 1, now, slot));
    if (request.method !== "POST" || who.startsWith("admin:")) return json({ message: "GET, or POST from the program" }, 405);
    if (residentsPaused(env)) return residentsPausedResponse();
    if (Number(request.headers.get("content-length") ?? 0) > JUDGE_BODY_MAX) return json({ message: "Too large" }, 413);
    const r = await residentDeep(sql, await request.json().catch(() => null), now);
    return r.ok ? json(r) : json({ message: r.message }, r.status);
  }
  // (The judges' checks the day's budget couldn't make live: the program replays them on the engine server's own Stockfish; judge-replays.ts.)
  if (url.pathname.endsWith("/replay")) {
    // (An admin looking marks nothing taken: only the program's list holds its checks back for retryMinutes; the review of #1249, V5.)
    if (request.method === "GET") return json(await replayList(sql, Number(url.searchParams.get("limit") ?? JUDGE_REPLAY.listMax), now, !who.startsWith("admin:")));
    if (request.method !== "POST" || who.startsWith("admin:")) return json({ message: "GET, or POST from the program" }, 405);
    if (residentsPaused(env)) return residentsPausedResponse();
    if (Number(request.headers.get("content-length") ?? 0) > JUDGE_BODY_MAX) return json({ message: "Too large" }, 413);
    const r = await replayVerdict(sql, await request.json().catch(() => null), now);
    return r.ok ? json(r) : json({ message: r.message }, r.status);
  }
  // (Fair play's 1 v 1 check: the program scores what the devices didn't agree on, and the person's moves against a resident; fairplay-duel.ts.)
  if (url.pathname.endsWith("/judge")) {
    if (request.method === "GET") return json(await residentsJudgeList(sql, Number(url.searchParams.get("limit") ?? 5) || 5, now, slot));
    if (request.method !== "POST" || who.startsWith("admin:")) return json({ message: "GET, or POST from the program" }, 405);
    if (residentsPaused(env)) return residentsPausedResponse();
    if (Number(request.headers.get("content-length") ?? 0) > JUDGE_BODY_MAX) return json({ message: "Too large" }, 413);
    const r = await residentJudging(sql, await request.json().catch(() => null), now);
    return r.ok ? json(r) : json({ message: r.message }, r.status);
  }
  const beat = url.pathname.endsWith("/beat");
  const postOnly = beat || url.pathname.endsWith("/roster");
  if (request.method === "GET" && !postOnly) return json(await residentsReport(sql, env, now));
  if (request.method !== "POST") return json({ message: postOnly ? "POST" : "GET or POST" }, 405);
  // (The kill switch: nothing new while it's on. The report still answers, so the dashboard shows the switch.)
  if (residentsPaused(env)) return residentsPausedResponse();
  if (beat) {
    // (Too big by its own word: refused before the body is read.)
    if (Number(request.headers.get("content-length") ?? 0) > BEAT_MAX_BYTES) return json({ message: `a heartbeat is at most ${BEAT_MAX_BYTES} bytes` }, 413);
    const r = await keepBeat(sql, await request.text(), who, now);
    return "error" in r ? json({ message: r.error }, r.status) : json({ ...r, play: residentsPlay(env) } satisfies ResidentBeatAnswer);
  }
  // (Residents don't play: none is made and none is signed in, for any caller.)
  if (!residentsPlay(env)) return residentsPausedResponse();
  const body = (await request.json().catch(() => null)) as { name?: unknown; look?: unknown; label?: unknown; count?: unknown } | null;
  if (url.pathname.endsWith("/roster")) {
    // (The program's alone, as its numbers are: never shown in an admin's browser.)
    if (who.startsWith("admin:")) return json({ message: "POST from the program" }, 405);
    const count = Number(body?.count);
    if (!Number.isInteger(count) || count < 1 || count > ROSTER_MAX) return json({ message: `count: 1 to ${ROSTER_MAX}` }, 400);
    const roster = await residentRoster(sql, count, now, opts.rng);
    const retired = await retireResidents(sql, now);
    if (retired) console.log(`residents: ${retired} retired, asked by ${who}`);
    return json({ residents: roster.slice(0, count), retired });
  }
  const r = await residentAccount(sql, body?.name, body?.look, now, opts.rng);
  if ("error" in r) return json({ message: r.error }, r.status);
  await residentLabel(sql, r.user.id, body?.label, now);
  await seedChampion(sql, r.user.id, now, opts.rng);
  // (Its 1 v 1 flag's country, once: its own (core's residentCountry, from its seed, as the program's profile is), saved before the
  // program's first GET /api/me, so the first-seen guess never gives every resident the residents' host's country. The review of #1290, M1.)
  const seed = (await keptRoster(sql))?.residents.find((x) => x.name === cleanName(body?.name))?.seed ?? randomToken(18);
  await sql.run("UPDATE users SET country = ? WHERE id = ? AND country IS NULL", residentCountry(seed), r.user.id);
  if (r.created) console.log(`resident ${r.user.id} made by ${who}, ${r.seeded.length} items`);
  const answer: ResidentAnswer = { id: r.user.id, name: r.user.name, email: r.user.email!, created: r.created, seeded: r.seeded };
  // (An admin on the site isn't signed in as it: that would sign them out of their own account in that browser.)
  if (who.startsWith("admin:")) return json(answer);
  // (A ban means you can't sign in, here too (Eric, Nov 13): a banned resident gets the ban answer, no session. ban-gate.ts.)
  if ((await caseOf(sql, r.user.id))?.status === "banned") return banAnswer(sql, readCookie(request, SESSION_COOKIE), r.user.id);
  const token = await residentSession(sql, request, r.user.id, now);
  if (!token) return json({ ...answer, reused: true });
  return json({ ...answer, reused: false }, 200, { "set-cookie": sessionCookie(token) });
}

/**
 * The residents' gate (index.ts, beside the ban gate, before every `/api/*` route, the rooms' WebSockets included): while
 * PAUSE_RESIDENTS is on or RESIDENTS_PLAY is "0", a request with a resident's session gets 503 "Residents are paused." and nothing else;
 * with RESIDENTS_PLAY "0" that session ends too. Whose session it is comes from the ban gate's own kept read, so it costs players
 * nothing while RESIDENTS_PLAY stays "0" for good. A read that fails: let through (its route fails or works as before).
 */
export async function residentGate(env: object & { DB?: D1Database }, request: Request, now: number): Promise<Response | null> {
  if (!residentsRefused(env) || !env.DB) return null;
  const token = readCookie(request, SESSION_COOKIE);
  if (!token) return null;
  const sql = d1Sql(env.DB);
  if (!(await sessionResident(sql, env.DB, request, token, now).catch(() => false))) return null;
  if (!residentsPlay(env)) await endSession(sql, token);
  return residentsPausedResponse();
}
