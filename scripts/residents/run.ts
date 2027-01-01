/**
 * The residents (Eric, Nov 25: "literally have 200 bots made which just sit on the server and play ranked ... so like any time of day
 * I can login and see games played"; the design: notes/residents-design.md on claude/director-notes; docs/areas/ops.md "Residents";
 * docs/decisions/2026-11-25-residents-program.md). Real accounts (`users.resident`), made and signed in through the residents' admin
 * route, played by this program as people with browsers: home, the ranked 1 v 1 queue, games with moves drawn from Maia at each
 * resident's rating, on a daily schedule that keeps about --target-online of them online, in waves.
 *
 *   npx tsx scripts/residents/run.ts [--base https://hunchess.com] [--accounts 200] [--target-online 30] [--hours 0] [--modes 1v1]
 *     [--flat] [--follow-deploys] [--force]
 *
 * Options:
 *   --base URL           the site (default https://hunchess.com: Cloudflare Access's service token from CF_ACCESS_CLIENT_ID and
 *                        CF_ACCESS_CLIENT_SECRET, sent as headers, never printed). A local server (http://localhost:8787, wrangler dev)
 *                        takes the e2e's key for the admin route instead (E2E_SQL_KEY, the server's E2E_SQL).
 *   --accounts N         how many residents (the first N of the server's roster; default RESIDENTS.accounts)
 *   --target-online N    about how many online at once (default RESIDENTS.targetOnline; the schedule's waves move around it)
 *   --hours H            stop after H hours (default 0: run until stopped)
 *   --modes LIST         the modes they play (only "1v1" so far)
 *   --flat               no schedule: the first --target-online residents online all the time (a local test, a load check)
 *   --follow-deploys     the always-on host's way (scripts/residents/container): reads the site's /version.json every
 *                        RESIDENTS.host.versionCheckMinutes; once a new version is live it starts nothing new, lets games in
 *                        progress finish (at most RESIDENTS.host.drainMinutes, then resigns what's left) and exits with 75, so
 *                        the host starts it again on the new main
 *   --force              start even though another program sent a heartbeat moments ago (two at once sign each other's residents
 *                        out, so without it the program won't start: stop the other first; DEPLOY.md, "Residents")
 *
 * Residents play, or the host only checks (wrangler.jsonc `RESIDENTS_PLAY`): read from the server at the start (`play` in the residents'
 * route's answer). "0": no account is made or signed in, nobody queues, the residents' own Maia never loads, and only fair play's check
 * loops run (judge.ts, human.ts with the deep check, replay.ts), with the heartbeat (`play: false`). Switched to "0" while residents
 * play, the server refuses them all as in a pause: the program ends their games and exits, and the host's next start only checks. The
 * other way, the heartbeat's answer says they play again (at most RESIDENTS.beatSeconds later) and a program that only checks exits with
 * 75, so the host starts it over and it plays. (Not left to the new version alone: a program already on that commit, started while the
 * old server was still live, sees no new version.)
 *
 * Stopping: SIGTERM or Ctrl-C stops every resident cleanly (out of the queue, a game in progress resigned), sends a last heartbeat
 * and exits; a second one exits at once. The kill switch PAUSE_RESIDENTS is the server's: while it's on the program won't start, and
 * when it comes on (any answer "Residents are paused.", or a socket refused and the route saying so) every resident stops and the
 * program exits.
 *
 * Exit codes (lifecycle.ts; the host's start.sh acts on them): 0 stopped, 75 a new version is live and its games are done (or residents
 * play again, or their roster came), 78 Access turned the service token away (at the start or later), 1 anything else (another program playing, Maia, no answer, …).
 *
 * Logs: one line per event on stdout (never a cookie or token), and a summary every RESIDENTS.summaryMinutes.
 */
import { randomBytes } from "node:crypto";
import { availableParallelism } from "node:os";
import { RESIDENTS, mulberry32 } from "@chessroyale/core";
import { AccessRefused, Api, CookieJar, isPausedAnswer, targetFrom, type Answer, type Target } from "./client.ts";
import { deepStats, humanLoop, humanStats } from "./human.ts";
import { judgeLoop, judgeLoops, judgeStats } from "./judge.ts";
import { replayLoop, replayStats } from "./replay.ts";
import { MoveSource } from "./engine.ts";
import { ACCESS_REFUSED_EXIT, NEW_VERSION_EXIT, drainOver, firstVersion, otherProgram, versionCall } from "./lifecycle.ts";
import { profilesFor, type Profile, type RosterEntry } from "./profiles.ts";
import { QueueGate } from "./gate.ts";
import { Resident, Stats, type State, type World } from "./resident.ts";
import { Scheduler } from "./schedule.ts";

// ---------------- Options ----------------

const args = process.argv.slice(2);
const arg = (k: string, d?: string) => {
  const i = args.indexOf(`--${k}`);
  if (i < 0) return d;
  const v = args[i + 1];
  return v && !v.startsWith("--") ? v : "1";
};
const fail = (message: string, code = 1): never => {
  console.error(`residents: ${message}`);
  process.exit(code);
};
const num = (k: string, d: number) => {
  const v = Number(arg(k, String(d)));
  return Number.isFinite(v) && v >= 0 ? v : fail(`--${k} must be a number.`);
};

let target: Target;
try {
  target = targetFrom(arg("base", "https://hunchess.com")!, process.env);
} catch (e) {
  fail((e as Error).message);
}
// (The token's secret now lives in `target` alone: out of the environment, so nothing started from here (Maia) inherits it.)
delete process.env.CF_ACCESS_CLIENT_SECRET;
const accounts = Math.floor(num("accounts", RESIDENTS.accounts));
const targetOnline = Math.floor(num("target-online", RESIDENTS.targetOnline));
const hours = num("hours", 0);
const flat = !!arg("flat");
const follow = !!arg("follow-deploys");
const force = !!arg("force");
const modes = (arg("modes", "1v1") ?? "").split(",").map((m) => m.trim());
if (modes.some((m) => m !== "1v1")) fail('only "--modes 1v1" so far (50 v 50 comes in a later PR).');
if (accounts < 1) fail("--accounts must be at least 1.");

// ---------------- The log ----------------

const t0 = Date.now();
/** This run's own id, in every heartbeat: another program's beat names a different one. */
const instance = randomBytes(4).toString("hex");
/** The commit this program runs (the host's checkout of main, RESIDENTS_COMMIT), as /version.json names a version; null off the host. */
const own = process.env.RESIDENTS_COMMIT?.slice(0, 12) || null;
const log = (line: string) => console.log(`${new Date().toISOString().slice(0, 19)}Z  ${line}`);

// ---------------- Stopping ----------------

let stopping = false;
let pausedSeen = false;
/** A new version went live (--follow-deploys): since when, and the versions. */
let draining: { since: number; from: string; to: string } | null = null;
const drainingNow = () => draining;
const sleepers = new Set<() => void>();
const nap = (ms: number) =>
  stopping
    ? Promise.resolve()
    : new Promise<void>((resolve) => {
        const done = () => {
          clearTimeout(t);
          sleepers.delete(done);
          resolve();
        };
        const t = setTimeout(done, Math.max(0, ms));
        sleepers.add(done);
      });

const admin = new Api(target!, new CookieJar());

/** Whether the residents' route's answer says residents are paused (null: no answer). */
const pausedIn = (r: Answer): boolean | null => (isPausedAnswer(r) ? true : r.status === 200 && typeof r.body?.paused === "boolean" ? r.body.paused : null);
/** The residents' route: whether residents are refused now, paused or no longer playing (RESIDENTS_PLAY "0"). */
async function refusedNow(): Promise<boolean> {
  const r = await admin.request("GET", "/api/admin/residents", { admin: true });
  return pausedIn(r) === true || (play && r.status === 200 && r.body?.play === false);
}

/** Residents play (the server's RESIDENTS_PLAY, read at the start); false: only the check loops run. */
let play = true;

let checkingPause = false;
const world: World = {
  target: target!,
  engine: new MoveSource(),
  gate: new QueueGate(mulberry32(Date.now() >>> 0)),
  stats: new Stats(),
  log,
  residentIds: new Set(),
  stopping: () => stopping,
  draining: () => draining !== null,
  nap,
  paused: (how) => {
    if (stopping || checkingPause) return;
    checkingPause = true;
    // (Any answer "Residents are paused." is the switch; a refused socket is checked with the route first.)
    void refusedNow()
      .then((p) => {
        if (p || /^(GET|POST|PATCH|DELETE) /.test(how)) {
          pausedSeen = true;
          log(`the server refuses the residents, paused or no longer playing (seen on ${how}): stopping everyone`);
          void shutdown("paused", 0);
        }
      })
      .finally(() => {
        checkingPause = false;
      });
  },
};
world.engine.onNote = (l) => log(l);

/** Every resident, and who each is (none when they don't play). */
let residents: Resident[] = [];
let profiles: Profile[] = [];

let shuttingDown: Promise<void> | null = null;
function shutdown(why: string, code: number): Promise<void> {
  if (shuttingDown) return shuttingDown;
  stopping = true;
  for (const w of [...sleepers]) w();
  world.gate.close();
  shuttingDown = (async () => {
    log(`stopping (${why})`);
    if (pausedSeen) for (const r of residents) r.pausedNow();
    await Promise.race([Promise.all(residents.map((r) => r.stopNow())), new Promise((r) => setTimeout(r, 15_000))]);
    // (Paused, the server refuses it. No longer playing, it says this program is gone, so the next one starts at once and checks.)
    await beat(true).catch(() => undefined);
    log(summary());
    world.engine.close();
    process.exit(code);
  })();
  return shuttingDown;
}
let signals = 0;
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  process.on(sig, () => {
    if (++signals > 1) process.exit(1);
    void shutdown(sig, 0);
  });
}

// ---------------- Following deploys ----------------

/** The version live on the site (/version.json's `version`: the build's commit, 12 characters), or null (no answer, or none built). */
async function liveVersion(): Promise<string | null> {
  const r = await admin.request("GET", "/version.json");
  const v = r.status === 200 ? r.body?.version : null;
  return typeof v === "string" && /^[0-9a-f]{7,40}$/.test(v) ? v : null;
}

/** The version live when this program started (its own commit if that read failed; lifecycle.ts versionCall): another later is a deploy. */
let startVersion: string | null = null;

/** Reads the live version; a new one starts the drain: nothing new from now, games in progress finish. */
async function checkVersion(now: number): Promise<void> {
  const v = await liveVersion().catch(() => null);
  if (draining || stopping) return;
  const call = versionCall(startVersion, own, v);
  startVersion = call.start;
  if (!call.drainTo) return;
  draining = { since: now, from: startVersion ?? "unknown", to: call.drainTo };
  // (Everyone waiting at the queue's gate goes in at once and sees the drain: nobody waits out the gate's spacing.)
  world.gate.close();
  const playing = residents.filter((r) => r.state === "game").length;
  log(`a new version is live (${draining.from} → ${draining.to}): starting nothing new, ${playing} game${playing === 1 ? "" : "s"} to finish (at most ${RESIDENTS.host.drainMinutes} min)`);
}

// ---------------- The heartbeat and the summary ----------------

function counts(): Record<State, number> {
  const c: Record<State, number> = { offline: 0, home: 0, queue: 0, game: 0 };
  for (const r of residents) c[r.state]++;
  return c;
}

let lastBeatOk = 0;
/** The heartbeat on its way, if any. */
let beatSent: Promise<unknown> = Promise.resolve();
/**
 * The heartbeat; `last` on a clean stop (it says `stopped`, so the next program to start knows this one is gone). The last one lands last:
 * none starts once stopping, and it waits (5 s at most) for the one on its way, which would say this program still runs.
 */
async function beat(last = false): Promise<void> {
  if (stopping && !last) return;
  if (last) await Promise.race([beatSent, new Promise((r) => setTimeout(r, 5_000))]);
  const c = counts();
  const s = world.stats;
  const body = {
    v: 1,
    instance,
    stopped: last,
    at: Date.now(),
    startedAt: t0,
    // (Residents play, or this program only checks games: the health view says which.)
    play,
    accounts: residents.length,
    signedIn: world.residentIds.size,
    targetOnline: play ? targetOnline : 0,
    flat,
    modes,
    online: residents.length - c.offline,
    states: c,
    games: s.games,
    moves: s.moves,
    fallbackMoves: s.fallbackMoves,
    // (Fair play's 1 v 1 check of games against people: judge.ts.)
    judged: { games: judgeStats.games, plies: judgeStats.plies, msPerPly: judgeStats.plies ? Math.round(judgeStats.ms / judgeStats.plies) : null },
    // (The human-move check's pricing: human.ts.)
    priced: { sides: humanStats.sides, plies: humanStats.plies, msPerPly: humanStats.plies ? Math.round(humanStats.ms / humanStats.plies) : null, quickLost: humanStats.quickLost },
    // (The deep check: deep-check.ts.)
    deepRead: { sides: deepStats.sides, plies: deepStats.plies, msPerPly: deepStats.plies ? Math.round(deepStats.ms / deepStats.plies) : null },
    // (The judges' checks replayed after the day's were spent: replay.ts.)
    replayed: { jobs: replayStats.jobs, searches: replayStats.searches, msPerJob: replayStats.jobs ? Math.round(replayStats.ms / replayStats.jobs) : null },
    sessions: s.sessions,
    errors: s.errors,
    // (The residents' own Maia; the checks' is human.ts's, started on its first job.)
    maia: play ? world.engine.ready() : null,
    queueGate: { waiting: world.gate.waiting, inLine: world.gate.queued },
    // (Where it runs from: the host's commit of main, the live version it follows, and whether it's winding down for a new one.)
    commit: own,
    follow: follow ? { version: startVersion, draining: draining ? { since: draining.since, to: draining.to } : null } : null,
  };
  const sending = admin.request("POST", "/api/admin/residents/beat", { admin: true, body });
  beatSent = sending.catch(() => undefined);
  const r = await sending;
  if (isPausedAnswer(r)) return world.paused("POST /api/admin/residents/beat");
  if (r.status === 200) lastBeatOk = Date.now();
  // (Turned back on while this program only checks: start over, as it reads the switch only at its start.)
  if (r.status === 200 && !play && !last && r.body?.play === true) return void shutdown("residents play again (RESIDENTS_PLAY)", NEW_VERSION_EXIT);
  if (r.status !== 200) world.stats.error(`beat-${r.status}`);
}

function summary(): string {
  const c = counts();
  const s = world.stats;
  const g = s.games;
  const waits = s.takeWaits();
  const errs = Object.entries(s.errors)
    .map(([k, n]) => `${k} ${n}`)
    .join(", ");
  const checks = `  checks: ${judgeStats.games} games judged, ${humanStats.sides} sides priced, ${deepStats.sides} read deep, ${replayStats.jobs} replayed`;
  const beatAgo = lastBeatOk ? `${Math.round((Date.now() - lastBeatOk) / 1000)} s ago` : "never";
  if (!play) return [`summary after ${Math.round((Date.now() - t0) / 60_000)} min: only checking games, last heartbeat ${beatAgo}`, checks, `  errors: ${errs || "none"}`].join("\n");
  return [
    `summary after ${Math.round((Date.now() - t0) / 60_000)} min: ${residents.length - c.offline} online (home ${c.home}, queue ${c.queue}, game ${c.game}), target ${targetOnline}${flat ? " flat" : ""}`,
    `  games: ${g.started} started, ${g.over} over (${g.wins} won, ${g.losses} lost, ${g.draws} drawn, ${g.aborted} aborted), ${g.vsPeople} against people, ${g.left} walked away, ${g.gone} gone, ${g.failed} failed`,
    `  moves ${s.moves} (${s.fallbackMoves} not Maia's), queue waits ${waits.n ? `median ${Math.round(waits.medianMs! / 1000)} s, max ${Math.round(waits.maxMs! / 1000)} s over ${waits.n}` : "none"}, maia ${world.engine.ready() ? "ready" : "DOWN"}, last heartbeat ${beatAgo}`,
    checks,
    `  errors: ${errs || "none"}`,
  ].join("\n");
}

/** Who the residents are, from the server (it also retires those no longer on it), or null: no answer. Never logged. */
async function askRoster(): Promise<RosterEntry[] | null> {
  const r = await admin.request("POST", "/api/admin/residents/roster", { admin: true, body: { count: accounts } });
  if (r.status !== 200 || !Array.isArray(r.body?.residents)) {
    log(`the residents' roster didn't come (${r.status} ${r.body?.message ?? ""})`);
    return null;
  }
  if (r.body.retired) log(`${r.body.retired} earlier residents retired`);
  return r.body.residents as RosterEntry[];
}

// ---------------- Start ----------------

try {
  const r = await admin.request("GET", "/api/admin/residents", { admin: true });
  const p = pausedIn(r);
  if (p === null) fail("the residents' route didn't answer (not deployed there yet, or this caller isn't let in: the Access token / E2E_SQL_KEY).");
  if (p) fail("residents are paused on the server (PAUSE_RESIDENTS): not starting.");
  // (A server from before RESIDENTS_PLAY says nothing: they play.)
  play = r.body?.play !== false;
  // (Two programs at once sign each other's residents out, every sign-in ending the account's other sessions: one at a time.)
  const other = otherProgram(r.body?.beat, Date.now(), RESIDENTS.beatSeconds);
  if (other && !force) fail(`another residents program is playing (${other}; if it's this host's own last run, stopped without its last beat, this passes in about 2 minutes): stop it first (the host: RESIDENTS_HOST_ON "0", or PAUSE_RESIDENTS; DEPLOY.md, "Residents"), or start with --force.`);
  if (other) log(`--force: starting beside another program (${other})`);
  // (Who they are: the server's roster, made there once. Asked only by the one program that plays: it also retires those no longer on it.)
  if (play) {
    const roster = await askRoster();
    if (roster) profiles = profilesFor(roster, accounts);
    // (On the host fair play's checks go on without them, and the roster is asked for again: a server not on this version yet, say.)
    else if (follow) log("no residents until their roster comes: only checking games meanwhile");
    else fail("the residents' roster didn't come.");
  }
} catch (e) {
  if (e instanceof AccessRefused) fail(e.message, ACCESS_REFUSED_EXIT);
  fail(`couldn't reach ${target!.origin}: ${String(e)}`);
}
if (play) residents = profiles.map((p) => new Resident(p, world));
// (A first heartbeat at once, so a program starting from now on sees this one, during Maia's load and the sign-ins too.)
await beat().catch(() => undefined);
if (!play) log(`only checking games (RESIDENTS_PLAY is 0 on the server): no resident signs in, ${hours ? `for ${hours} h` : "until stopped"}, at ${target!.origin}, instance ${instance}`);
else log(`residents: ${residents.length} accounts, about ${targetOnline} online${flat ? " (flat)" : ""}, ${hours ? `for ${hours} h` : "until stopped"}, modes ${modes.join(",")}, at ${target!.origin}, instance ${instance}`);
if (follow) {
  const live = await liveVersion().catch(() => null);
  startVersion = firstVersion(live, own);
  log(`following deploys: the live version is ${live ?? `unknown${own ? ` (counted as this program's own, ${own})` : " (read again in a moment)"}`}${own ? `, this program is ${own}` : ""}`);
}

if (residents.length && !(await world.engine.start())) fail("Maia didn't load: residents play Maia's moves, so not starting (packages/maia-worker: npm run build -w maia-worker?).");

// Fair play's 1 v 1 check: the people's moves in games against residents, scored here (judge.ts), in the background until the stop,
// begun before the sign-ins so the checks never wait for them: one loop per core but one, each its own share of the games.
{
  const loops = judgeLoops(availableParallelism());
  const jw = { stopping: () => stopping, error: (e: string) => world.stats.error(e), log, paused: (w: string) => world.paused(w) };
  for (let k = 0; k < loops; k++) void judgeLoop(admin, jw, k, loops).catch((e: unknown) => log(`judge ${k} stopped: ${String(e)}`));
  // The human-move check: every ranked game's moves priced with Maia (human.ts), one loop on its own Maia process.
  void humanLoop(admin, jw).catch((e: unknown) => log(`human stopped: ${String(e)}`));
  // The judges' checks the day's budget couldn't make live, replayed on the engine server's own Stockfish (replay.ts), at low priority.
  void replayLoop(admin, jw).catch((e: unknown) => log(`replay stopped: ${String(e)}`));
}

// Every account made (or found) and signed in, four at a time.
if (residents.length) {
  let next = 0;
  let made = 0;
  const failures: string[] = [];
  await Promise.all(
    Array.from({ length: 4 }, async () => {
      while (next < residents.length && !stopping) {
        const r = residents[next++]!;
        let res: Awaited<ReturnType<Resident["signIn"]>>;
        try {
          res = await r.signIn();
        } catch (e) {
          if (e instanceof AccessRefused) fail(e.message, ACCESS_REFUSED_EXIT);
          res = { ok: false, status: 0, message: String(e) };
        }
        if (res.ok && res.created) made++;
        if (!res.ok) {
          failures.push(`${r.profile.name} (${res.status} ${res.message})`);
          if (res.status === 503) world.paused("POST /api/admin/residents");
        }
      }
    }),
  );
  log(`signed in ${world.residentIds.size} of ${residents.length} residents (${made} new)${failures.length ? `; failed: ${failures.slice(0, 5).join(", ")}${failures.length > 5 ? ` and ${failures.length - 5} more` : ""}` : ""}`);
  if (!world.residentIds.size) fail("no resident could sign in.");
  if (failures.length) world.stats.errors["sign-in"] = failures.length;
}

const scheduler = new Scheduler(profiles, targetOnline);
/** Sessions already begun (resident:start), so one that ended early (a rage-quit, a lockout) isn't begun again. */
const begun = new Set<string>();
const endAt = hours > 0 ? t0 + hours * 3_600_000 : Infinity;
let nextBeat = Date.now();
let nextSummary = Date.now() + RESIDENTS.summaryMinutes * 60_000;
let nextRoster = Date.now() + RESIDENTS.host.versionCheckMinutes * 60_000;
let nextVersion = Date.now() + RESIDENTS.host.versionCheckMinutes * 60_000;

while (!stopping) {
  const now = Date.now();
  if (now >= endAt) {
    await shutdown(`${hours} h are up`, 0);
    break;
  }
  if (follow && now >= nextVersion) {
    nextVersion = now + RESIDENTS.host.versionCheckMinutes * 60_000;
    await checkVersion(now);
  }
  // (Read through a call: TypeScript can't see checkVersion set it.)
  const drain = drainingNow();
  if (drain) {
    // (Winding down: nothing new starts; done once every game has finished, or drainMinutes are up.)
    const over = drainOver(drain.since, now, residents.some((r) => r.busy), RESIDENTS.host.drainMinutes);
    if (over) {
      await shutdown(`a new version is live (${drain.to}), ${over === "finished" ? "every game finished" : `${RESIDENTS.host.drainMinutes} min are up`}`, NEW_VERSION_EXIT);
      break;
    }
  } else if (!play) {
    // (The check loops run by themselves.)
  } else if (!residents.length) {
    // (No roster at the start: once it comes the program starts over and they play.)
    if (now >= nextRoster) {
      nextRoster = now + RESIDENTS.host.versionCheckMinutes * 60_000;
      if (await askRoster()) {
        await shutdown("the residents' roster came", NEW_VERSION_EXIT);
        break;
      }
    }
  } else if (flat) {
    for (const r of residents.slice(0, targetOnline)) if (r.id && !r.busy && r.lockedUntil <= now) r.startSession(endAt === Infinity ? now + 365 * 86_400_000 : endAt);
  } else {
    const running = scheduler.runningAt(now);
    for (const [i, session] of running) {
      const r = residents[i]!;
      const key = `${i}:${session.start}`;
      if (!r.id || r.busy || begun.has(key) || r.lockedUntil > now) continue;
      begun.add(key);
      r.startSession(session.end);
    }
  }
  if (now >= nextBeat) {
    nextBeat = now + RESIDENTS.beatSeconds * 1000;
    // (Access turning the token away mid-run means it was revoked or changed: stop, as at the start. On the host the container ends
    // on this exit, and the cron's next start brings the Worker's current secret.)
    void beat().catch((e: unknown) => (e instanceof AccessRefused ? void shutdown("Access turned the service token away", ACCESS_REFUSED_EXIT) : world.stats.error("beat")));
  }
  if (now >= nextSummary) {
    nextSummary = now + RESIDENTS.summaryMinutes * 60_000;
    log(summary());
  }
  await nap(5000);
}
