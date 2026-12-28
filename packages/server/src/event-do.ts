import { DurableObject } from "cloudflare:workers";
import { TRACKERS, WEEKLY_CUP, WEEKLY_CUP_TEXT, roundStartAt, roundsFor, type ChampionWorn, type WornEtching } from "@chessroyale/core";
import type { Color, DuelPlayerView } from "@chessroyale/chess/duel";
import { d1Sql, ensureSchema, flagsOf, type Sql } from "./accounts.ts";
import { championsWornBy } from "./champions-schema.ts";
import { openLobbyCode } from "./codes.ts";
import { BOARD_STUCK, NO_ANSWER, STEP_FAILED, applyResult, boardOrder, entriesOf, eventRow, finishEvent, gamesOf, logEvent, openGames, pairable, planRound, playersOf, pointsOf, startRound, type EventRow, type GameReport } from "./events.ts";
import { isPaused } from "./kill-switches.ts";
import { serverError } from "./problems.ts";
import { countCall } from "./ops.ts";
import { wornEtchingsOf } from "./scoresheets-store.ts";
import type { Env } from "./index.ts";

/**
 * One week's Weekly Cup's clock (docs/areas/events.md): a Durable Object per event, named by its id, that wakes when something is due
 * (the start, a round's break, a game that's late reporting) and moves the event on (`eventStep`). The event itself is in D1 (events.ts),
 * so a deploy or an eviction loses nothing: the next wake reads where it is. Woken by the cron (from 30 minutes before the start), by a
 * game's result (duel-do.ts `gameOver`) and by an admin's change.
 */
export class EventRoom extends DurableObject<Env> {
  private id: string | null = null;
  /** A step is running (in memory: a wake after an eviction runs one again); `again`: a wake came while it ran, so another follows. */
  private stepping = false;
  private again = false;
  /** Steps failed in a row (in memory: an eviction starts counting again). The second writes a line the alerts post (alerts.ts). */
  private fails = 0;

  constructor(ctx: DurableObjectState, env: Env) {
    super(ctx, env);
    void ctx.blockConcurrencyWhile(async () => {
      this.id = (await ctx.storage.get<string>("id")) ?? null;
    });
  }

  private async remember(id: string) {
    if (this.id === id) return;
    this.id = id;
    await this.ctx.storage.put("id", id);
  }

  /** Wakes the event's clock (the cron, a sign-up, an admin): it runs a step now and sets its alarm for what's next. */
  async wake(id: string): Promise<void> {
    await this.remember(id);
    await this.step();
  }

  /** A game's result (its 1 v 1 object): written once, then the event moves on at once. Answers whether it was new. */
  async gameOver(eventId: string, r: GameReport): Promise<boolean> {
    await this.remember(eventId);
    if (!this.env.DB) return false;
    const sql = d1Sql(this.env.DB);
    await ensureSchema(sql, this.env.DB);
    const fresh = await applyResult(sql, eventId, r);
    await this.ctx.storage.setAlarm(Date.now() + 100);
    return fresh;
  }

  async alarm() {
    await this.step();
  }

  private async step() {
    if (!this.id || !this.env.DB) return;
    if (this.stepping) {
      this.again = true;
      return;
    }
    this.stepping = true;
    this.again = false;
    try {
      const sql = d1Sql(this.env.DB);
      await ensureSchema(sql, this.env.DB);
      const next = await eventStep(this.env, sql, this.id, Date.now());
      this.fails = 0;
      if (next !== null) await this.ctx.storage.setAlarm(next);
      else await this.ctx.storage.deleteAlarm();
    } catch (e) {
      serverError(this.env, { kind: "EventRoom.step", route: "EventRoom.step", code: this.id }, e, (p) => this.ctx.waitUntil(p));
      // (Twice in a row: a line in the event's log, which the next alerts check posts: players may be stuck between rounds.)
      if (++this.fails === 2) await logEvent(d1Sql(this.env.DB), this.id, "clock", STEP_FAILED, String(e).slice(0, 300), Date.now()).catch(() => undefined);
      await this.ctx.storage.setAlarm(Date.now() + 30_000);
    } finally {
      this.stepping = false;
      // (A result's wake that came mid-step isn't lost behind the step's own alarm a minute out: the next step comes at once.)
      if (this.again) await this.ctx.storage.setAlarm(Date.now() + 100);
    }
  }
}

/** How often a running round looks again while games are on (ms): late results, a paused event. */
const LOOK_MS = 60_000;
/** A test server's (TEST_SWITCHES) wait from a round's pairing to its start, instead of core's roundStartAt: the e2e plays at once. */
const TEST_ROUND_START_MS = 2_000;

/**
 * One step of an event at `now`, and when the next is due (null: nothing more, the event is over or gone):
 *   - scheduled, at its start: called off with fewer than WEEKLY_CUP.minEntrants checked in (or while Events are paused: cancelled), else
 *     running with its rounds (core's roundsFor) and round 1 paired;
 *   - running: a round with games on waits (asking a game that's late, WEEKLY_CUP.gameCheckMs, for its result); a finished round pairs the
 *     next WEEKLY_CUP.breakMs after its last game ended, or, after the last round, finishes the event (events.ts finishEvent);
 *   - anything else: nothing.
 */
export async function eventStep(env: Env, sql: Sql, id: string, now: number): Promise<number | null> {
  let ev = await eventRow(sql, id);
  if (!ev) return null;
  if (ev.status === "scheduled") {
    if (now < ev.starts_at) return ev.starts_at;
    const entries = await entriesOf(sql, id);
    const checked = entries.filter((e) => e.checked_in_at !== null && e.withdrawn_at === null).length;
    if (isPaused(env, "events")) {
      await sql.run("UPDATE events SET status = 'cancelled', note = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", WEEKLY_CUP_TEXT.paused, now, id);
      return null;
    }
    if (checked < WEEKLY_CUP.minEntrants) {
      await sql.run("UPDATE events SET status = 'called_off', note = ?, checked_in = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", WEEKLY_CUP_TEXT.calledOff, checked, now, id);
      countCall("events.calledOff");
      return null;
    }
    await sql.run("UPDATE events SET status = 'running', rounds = ?, checked_in = ?, updated_at = ? WHERE id = ? AND status = 'scheduled'", roundsFor(checked), checked, now, id);
    countCall("events.started");
    ev = (await eventRow(sql, id))!;
  }
  if (ev.status !== "running") return null;
  if (ev.paused) return now + LOOK_MS;
  const games = await gamesOf(sql, id);
  if (ev.round > 0) {
    const open = openGames(games, ev.round);
    if (open.length) {
      for (const g of open) if (now - g.started_at >= WEEKLY_CUP.gameCheckMs) await askGame(env, sql, ev, g.code!, g.round, g.board, g.started_at, now);
      return now + LOOK_MS;
    }
    // (Never before the round's own start: a round whose games a person decided early still waits for it.)
    const lastEnd = Math.max(ev.round_starts_at ?? ev.round_at ?? 0, ...games.filter((g) => g.round === ev!.round).map((g) => g.ended_at ?? 0));
    if (now < lastEnd + WEEKLY_CUP.breakMs) return lastEnd + WEEKLY_CUP.breakMs;
    if (ev.round >= (ev.rounds ?? WEEKLY_CUP.rounds)) {
      // (A disqualification or its undo landing while it finishes: nothing written, finished again on the next step.)
      if (!(await finishEvent(sql, ev, now))) return now + LOOK_MS;
      countCall("events.finished");
      return null;
    }
  }
  return pairNext(env, sql, ev, games, now);
}

/**
 * Pairs the next round and opens its games (each a 1 v 1 game object in the event's mode: duel-do.ts), then writes them, claiming the
 * round (a step that loses the claim leaves its games unused: nobody is sent to them, and they end by forfeit). Its games start at the
 * round's start (core's roundStartAt: the first whole minute at least WEEKLY_CUP.roundStartSeconds on), shown on the page until then, so
 * a player away from the screen has time to come back. With fewer than two players left to pair, or no pairing without a rematch, the
 * event finishes.
 */
async function pairNext(env: Env, sql: Sql, ev: EventRow, games: Awaited<ReturnType<typeof gamesOf>>, now: number): Promise<number | null> {
  const entries = await entriesOf(sql, ev.id);
  const plan = planRound(entries, games, (ev.rounds ?? WEEKLY_CUP.rounds) - ev.round);
  const round = ev.round + 1;
  if (!plan || !plan.pairs.length) {
    if (ev.round === 0 && !plan) {
      await sql.run("UPDATE events SET status = 'called_off', note = ?, updated_at = ? WHERE id = ? AND status = 'running'", WEEKLY_CUP_TEXT.calledOff, now, ev.id);
      return null;
    }
    return (await finishEvent(sql, { ...ev, round: ev.round }, now)) ? null : now + LOOK_MS;
  }
  const startsAt = env.TEST_SWITCHES === "1" ? now + TEST_ROUND_START_MS : roundStartAt(now);
  const people = await playersOf(sql, entries.filter(pairable), now);
  // (The 1 v 1 flag, Dec 6: each player's unless "Show my flag" is off. A read that fails: no flags.)
  const flags = await flagsOf(sql, [...people.keys()]).catch(() => new Map<string, string>());
  // (Scoresheets, part 3, Dec 17: each player's worn crate etchings, for the pop and the tap view; only once the switch is on (an admin's
  // while it's off is left out here: the Cup reads no one's admin rights). A read that fails: none.)
  const worn = TRACKERS.enabled ? await wornEtchingsOf(sql, [...people.keys()]).catch(() => new Map<string, WornEtching[]>()) : new Map<string, WornEtching[]>();
  // (The champion each wears, for the final board, Dec 28. A read that fails: the God King.)
  const champions = await championsWornBy(sql, [...people.keys()]).catch(() => new Map<string, ChampionWorn>());
  const view = (uid: string): DuelPlayerView => {
    const p = people.get(uid);
    const flag = flags.get(uid);
    const etchings = worn.get(uid);
    const champion = champions.get(uid);
    return { uid, name: p?.name ?? "Player", look: p?.look ?? null, rank: p!.rank, ...(flag ? { flag } : {}), ...(etchings?.length ? { etchings } : {}), ...(champion ? { champion } : {}) };
  };
  const boards: { board: number; white: string; black: string; code: string }[] = [];
  // (By points, at random within the same points: board numbers never show the hidden ratings.)
  const ordered = boardOrder(plan.pairs, (uid) => pointsOf(games, uid), () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32);
  const BATCH = 16;
  for (let i = 0; i < ordered.length; i += BATCH) {
    const chunk = ordered.slice(i, i + BATCH);
    const made = await Promise.all(
      chunk.map(async (pr, k) => {
        const board = i + k + 1;
        const players: Record<Color, DuelPlayerView> = { w: view(pr.white), b: view(pr.black) };
        const code = await openLobbyCode((c) => env.DUELS.get(env.DUELS.idFromName(c)).create(c, players, { event: { id: ev.id, round, rounds: ev.rounds, board, startsAt } }));
        if (!code) throw new Error(`event ${ev.id}: no game code for board ${board}`);
        return { board, white: pr.white, black: pr.black, code };
      }),
    );
    boards.push(...made);
  }
  const mine = await startRound(sql, ev.id, round, boards, plan.bye, now, startsAt);
  if (mine) countCall("events.round");
  return now + LOOK_MS;
}

/**
 * A game that's late reporting (its object reports as it ends; this is the fallback): its end as its object has it. A game whose object
 * has closed with nothing reported, or that answers only with an error (a stuck object, the Weekly Cup audit's issue 6), gets one line in
 * the event's log, which the alerts post (the review's N6), and is lost by both 2 hours on, with neither paused (NO_ANSWER), so the
 * event isn't held up forever; a person can set the board's result sooner (/admin/events).
 */
async function askGame(env: Env, sql: Sql, ev: EventRow, code: string, round: number, board: number, startedAt: number, now: number): Promise<void> {
  const end = await env.DUELS.get(env.DUELS.idFromName(code))
    .eventEnd(ev.id, round, board)
    .catch(() => null);
  if (end === "playing") return;
  if (end) {
    await applyResult(sql, ev.id, end);
    return;
  }
  if (end !== null) return;
  const detail = `Round ${round}, board ${board}`;
  await sql
    .run(
      "INSERT INTO event_log (at, event_id, by, action, detail) SELECT ?, ?, 'clock', ?, ? WHERE NOT EXISTS (SELECT 1 FROM event_log WHERE event_id = ? AND action = ? AND detail = ?)",
      now,
      ev.id,
      BOARD_STUCK,
      detail,
      ev.id,
      BOARD_STUCK,
      detail,
    )
    .catch(() => undefined);
  if (now - startedAt >= 2 * 3_600_000) await applyResult(sql, ev.id, { round, board, code, result: "1-0", reason: NO_ANSWER, gameId: null, endedAt: now, seen: { w: false, b: false } });
}
