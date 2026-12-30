import { BATTLE_TOWER, CRYSTAL_BALL, bossDef, DICE_ITEM, TOWER_PARTY, TOWER_SHOP, stackHeightsOf, stackTickets, diceDraw, diceSeed, finishFloor, isDiceFace, isDiceMove, isTowerItem, floorBossCount, floorStrength, floorUnlocks, floorSettings, floorsWonBest, leaveFloor, livesLeft, newRun, pausedLine, sideRefusal, startFloor, towerPartySettings, towerPool, XP, type Settings, type TowerItemId, type TowerRun } from "@chessroyale/core";
import type { Sql, Stmt } from "./accounts.ts";
import { recordBossBattle, type BossRecord } from "./fairplay-bosses.ts";
import { bossMarks } from "./boss-marks.ts";
import { readTogether } from "./reads.ts";
import { ACCOUNT_THERE, applyOp, cond, ledgerAccount, leg, newId, zeroItemStatements, zeroStatements, type Cond } from "./ledger.ts";
import type { PartyFloorEnd } from "./lobby.ts";
import {
  buyTowerItem,
  carriedItems,
  carriedItemsOf,
  floorUnderWay,
  floorUnderWaySql,
  giveBackFree,
  guestOnFloor,
  guestsOn,
  itemsUsedOn,
  leaveFreeWithItems,
  refreshTowerShop,
  sellTowerItem,
  shopRoll,
  takeWithTickets,
  ticketsOf,
  ticketsPaidFor,
  ticketsPay,
  towerShopState,
  type TicketsPaid,
  useCrystalBall,
  useTowerItem,
} from "./tower-shop.ts";
import { ACCOUNT_SIGNED_IN } from "./signed-in.ts";

/**
 * The Battle Tower's saving (docs/decisions/2026-11-18-battle-tower-design.md, section 5; docs/areas/battle-tower.md, "Saving"): a
 * climb is stored on the server, a guest's too where sign-in isn't set up (a guest is a server account there: its cookie), so it's
 * stopped after any floor and continued later, on any device. A guest's stays with the guest when it signs in (nothing of a guest's
 * moves to an account since Dec 14).
 * The rules are core's (tower.ts: newRun, startFloor, finishFloor, leaveFloor): this file only keeps their run, notes when each
 * floor began by the server's own clock, and takes a floor's result once, for the floor it started.
 *
 *   - A solo floor is played on the device, so its result is the device's word, as Boss alone's (`finishSoloBattle`; the design
 *     pays solo no bonus): the server checks it's the floor it started, that a win didn't come sooner than any real one could
 *     (BATTLE_TOWER.soloWinMinSeconds), and never takes a second result for it.
 *   - The seed is the server's, never the device's; the bosses dealt come from the tower's pool with the kill switches applied.
 *   - A party's climb (kind 'party', Nov 20; docs/decisions/2026-11-20-tower-party.md) is one run with a copy for each member: one
 *     row each, the same seed and deal, `members` the run's key and who climbed it. The party's Durable Object starts each floor on
 *     every member's copy at once (preparePartyFloor, commitPartyFloor) and the floor's match room writes its result to each copy
 *     (partyFloorWrite), never a device. A member may play their copy on alone (the solo routes with `kind: "party"`): from then on
 *     it's the device's word, as a solo floor; the run's own members (two or more, nobody new) may climb it together again later.
 *     Lives (Nov 20): the room writes one result to every copy, so the party's copies spend their lives together; climbing on together
 *     again, the party holds the fewest lives any of its copies holds on that floor (preparePartyFloor).
 *
 * Tables (each an account's: account-data.ts, "tower"):
 *   - `tower_runs`: one row a climb. `floor`: the floor to fight (1-99; for a run that ended, the floor it ended on, 99 for the top);
 *     `met`: core's TowerRun deal (JSON: `floors` dealt so far, each one's bosses in turn order, the last the floor to fight; the
 *     `deck` still to deal; how many `decks` were shuffled from `seed`; since Nov 20, once a floor is lost, `lost`, the floors lost,
 *     and `won`, the highest floor won, for the best: metOf); `fight`: the floor under way, `{ id, startedAt }`, null
 *     between floors; `last`: the last result taken, `{ id, outcome, floor, status, lost? }` (its floor's id, the floor and the run's
 *     status and floors lost after), so a retry whose answer was lost is answered again; `status`: 'open' | 'top' (floor 99 played
 *     through) | 'out' (a loss with no life left) | 'abandoned' (the lower of two open runs a sign-in brought together). One open run an account and kind: the
 *     unique index. A run that ended stays until the account starts its next run of that kind, which deletes an open one it
 *     replaces too (so each account keeps at most a few rows).
 *   - `tower_best`: the best floor won, an account and kind (1-99; 99 is the top, BATTLE_TOWER.floors its cap); it only rises. A floor
 *     lost with a life spent counts for the run's floor, never for a best (Nov 20: core floorsWonBest).
 *   - `boss_unlocks` (Nov 27): the bosses an account has unlocked by beating them on a floor of their own (core floorUnlocks: the
 *     Stranger), and when; one row a boss, never removed but with the account. Written as a won floor's result is taken (solo, or alone on
 *     a party copy: the device's word, as the best; a party's floor: its match room's, for each member), never from a device's say-so.
 * (Only types come from accounts.ts: it imports this file's schema while it loads.)
 */
export const TOWER_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS tower_runs (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    seed INTEGER NOT NULL,
    floor INTEGER NOT NULL,
    met TEXT NOT NULL,
    members TEXT,
    fight TEXT,
    last TEXT,
    status TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  )`,
  // One open run each, solo and party.
  `CREATE UNIQUE INDEX IF NOT EXISTS tower_runs_open ON tower_runs (user_id, kind) WHERE status = 'open'`,
  `CREATE INDEX IF NOT EXISTS tower_runs_user ON tower_runs (user_id, kind)`,
  `CREATE TABLE IF NOT EXISTS tower_best (
    user_id TEXT NOT NULL,
    kind TEXT NOT NULL,
    floor INTEGER NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user_id, kind)
  )`,
  `CREATE TABLE IF NOT EXISTS boss_unlocks (
    user_id TEXT NOT NULL,
    boss TEXT NOT NULL,
    at INTEGER NOT NULL,
    PRIMARY KEY (user_id, boss)
  )`,
];

/**
 * The party copies from before Dec 4 that are squad climbs (the review of #1242, finding 1), marked once as `squad` is added: those whose
 * party began a floor after BATTLE_TOWER.soloFloors (S). Before Dec 4 only party copies were ever played with others, and a copy's
 * `members.party` (PartyMembers; a copy without it: its floor) is the floor its party last reached: the floor a START began, or the
 * floor after the one its room played (the same floor when the room left the climb on it: a free leave, or out). So a party floor past
 * S + 1 means a floor after S was begun together. On S + 1 it was when that floor's START is under way (`fight` names a room: a floor
 * played alone names none) or the room's result for it is the last one (`last.party`). Otherwise the party only reached S + 1 by winning
 * floor S. Floors played alone never move `members.party`, so a copy climbed alone past S stays solo, as it would now. (CASE guards each
 * json_extract: it fails on text that isn't JSON. A copy whose party went back below S + 1 can't be told: it keeps counting for the solo
 * best, its floors now all at or below S.)
 */
const SQUAD_BEFORE = (() => {
  const S = BATTLE_TOWER.soloFloors;
  const partyFloor = "COALESCE(json_extract(members, '$.party'), floor)";
  const roomUnderWay = "CASE WHEN json_valid(fight) THEN json_extract(fight, '$.lobby') IS NOT NULL ELSE 0 END";
  const roomPlayed = `CASE WHEN json_valid(last) THEN json_extract(last, '$.party') = 1 AND json_extract(last, '$.floor') = ${S + 1} ELSE 0 END`;
  return `UPDATE tower_runs SET squad = 1 WHERE kind = 'party' AND CASE WHEN json_valid(members) THEN ${partyFloor} > ${S + 1} OR (${partyFloor} = ${S + 1} AND (${roomUnderWay} OR ${roomPlayed})) ELSE 0 END`;
})();

/**
 * Solo and squad climbs (Eric, Dec 4; docs/decisions/2026-12-04-tower-squad-climbs.md): `tower_runs.squad`, 1 once a floor above
 * BATTLE_TOWER.soloFloors was begun with others (a party's START: friends or bots), for good; it decides which best the climb counts for
 * (towerBests). `tower_runs.peak`, the highest floor the climb ever won, kept when its floors are taken back (a party copy going back to
 * its party's floor, an admin's jump down), so "your best floors stay". `users.tower_notice_off`, 1 once the squad heads-up's "Don't
 * show this again" was ticked. Defaults for every row from before: solo, nothing kept beyond its floors, the heads-up on.
 *
 * Except the party copies from before (the review of #1242, finding 1): one whose party began a floor after BATTLE_TOWER.soloFloors is
 * marked squad as the column is added (SQUAD_BEFORE), so its floors keep counting for the squad best they were stored under.
 */
export const TOWER_COLUMNS: { table: string; column: string; type: string; then?: string[] }[] = [
  { table: "tower_runs", column: "squad", type: "INTEGER NOT NULL DEFAULT 0", then: [SQUAD_BEFORE] },
  { table: "tower_runs", column: "peak", type: "INTEGER NOT NULL DEFAULT 0" },
  { table: "users", column: "tower_notice_off", type: "INTEGER" },
  // (Dec 6: the run the seal last said "tap your king" for, after a Dice Block bought in it: tower-shop.ts buyTowerItem's `hint`.)
  { table: "tower_shop", column: "hinted_run", type: "TEXT" },
  // (Dec 7, the shop v2: the roll whose free refresh was used (that visit's counter shows its draw 1); null: none yet. tower-shop.ts refreshTowerShop.)
  { table: "tower_shop", column: "refreshed", type: "INTEGER" },
  // (Dec 7, the review of #1316, m1: the floor the counter's odds are weighed for, kept as the roll moves; null: none kept yet (floor 1).
  // tower-shop.ts shopRoll.)
  { table: "tower_shop", column: "floor", type: "INTEGER" },
  // (Dec 8, round 6: the spots bought at the counter, each dealt a new item (core shopShelf), as JSON {roll, draw, bought: [spots]}, for the
  // roll and draw it names; null, or another roll's or draw's: none. tower-shop.ts buyTowerItem.)
  { table: "tower_shop", column: "shelf", type: "TEXT" },
];

export type TowerKind = "solo" | "party";
export type RunStatus = "open" | "top" | "out" | "abandoned";

/** A tower_runs row as stored. */
interface RunRow {
  id: string;
  user_id: string;
  kind: TowerKind;
  seed: number;
  floor: number;
  met: string;
  members: string | null;
  fight: string | null;
  last: string | null;
  status: RunStatus;
  started_at: number;
  updated_at: number;
  /** A squad climb (TOWER_COLUMNS): 1, else 0. */
  squad: number;
  /** The highest floor it ever won, kept through floors taken back (TOWER_COLUMNS); 0: none beyond its floors. */
  peak: number;
}

/**
 * The floor under way: its id (the device sends it back with the result), when it began, by the server's clock, and (audit 2, finding 3)
 * the id the starting device sent with the start: answered back, so a retry whose first answer was lost knows the floor is its own.
 */
export interface Fight {
  id: string;
  startedAt: number;
  device?: string;
  /** A party's floor: its match room's code (the room writes its result; no device may). */
  lobby?: string;
  /**
   * The items carried into this solo floor (the seal's shop: read from `tower_items` as it begins, one of each held, v2: up to
   * TOWER_SHOP.carry; tower-shop.ts carriedItemsOf): its settings carry them to the runner (`towerItems`), and each is used (taken from
   * `tower_items`) once, as it lands or is used (useTowerItem). Unset: none. (A floor begun before v2 kept one, as `item`: read as this.)
   */
  items?: TowerItemId[];
  /**
   * Items held into this solo floor but off it (the review of #1318, m1): Queen's Return on a climb that has had one ("1 a climb"). Never in
   * `items`, so none can be used; the floor's settings list each `off` for the God King's menu. Unset: none.
   */
  off?: TowerItemId[];
  /**
   * A host's party floor (Dec 7, the review of #1316, M1 and m3): every other member's account in its room, as its START began it (the
   * host's climb is the only row it's written on). What each held went in with them, so nothing of theirs is sold and no floor of theirs
   * begins until it ends (tower-shop.ts guestOnFloor), and their counters move with its end (partyFloorWrite). Cleared with the fight.
   */
  with?: string[];
  /** Begun by an admin playing as one (admin.ts playsAsAdmin): the floor goes on so to its end, whatever the device says by then (beganAsAdmin). */
  asAdmin?: true;
}

/**
 * A party copy's `members` (Nov 20): the run it's a copy of (`run`, one key on every member's copy), who climbed it (`uids`: the party
 * that began it, fixed from its first floor: nobody new joins a run), and `alone` while its holder plays it on by themselves (from
 * their first floor alone until the run's members climb it together again).
 *
 * `party` (the review of #835, finding 1): the floor this copy last reached with its party, set only by the party's writes (a START's
 * commit: the floor begun; the match room's write: the floor after), never by the alone routes, so floors won alone (the device's word)
 * never carry a re-formed party up. While it's played alone, `partyMet` keeps the run's deal as it stood on that floor (copied as its
 * first floor alone begins, when the copy is still on its party floor), so the party climbs on from there. A copy from before has
 * neither: its floor stands for both (no party copies existed before this PR).
 */
export interface PartyMembers {
  run: string;
  uids: string[];
  alone?: true;
  party?: number;
  partyMet?: string;
}
/** A copy's `members`, or null (a solo run's, or one that doesn't parse). */
export function membersOf(text: string | null): PartyMembers | null {
  const m = parsed(text);
  if (!m || typeof m.run !== "string" || !Array.isArray(m.uids)) return null;
  const party = typeof m.party === "number" && Number.isInteger(m.party) && m.party >= 1 ? { party: m.party } : {};
  return { run: m.run, uids: strings(m.uids), ...(m.alone === true ? { alone: true as const } : {}), ...party, ...(typeof m.partyMet === "string" ? { partyMet: m.partyMet } : {}) };
}
const membersText = (m: PartyMembers) =>
  JSON.stringify({ run: m.run, uids: m.uids, ...(m.alone ? { alone: true } : {}), ...(m.party !== undefined ? { party: m.party } : {}), ...(m.partyMet !== undefined ? { partyMet: m.partyMet } : {}) });
/** The floor a copy's party reached (`party`; a copy from before: its floor), never above the copy's own. */
const partyFloorOf = (row: Pick<RunRow, "floor">, m: PartyMembers) => Math.min(row.floor, m.party ?? row.floor);
/** A device's id for its starts: what the app makes (tower.ts deviceId). */
const DEVICE_ID = /^[0-9a-f]{16,32}$/;

/** A run as the app sees it. */
export interface TowerRunView {
  id: string;
  kind: TowerKind;
  /** The floor to fight (1-99). */
  floor: number;
  /** Its bosses in the order they take turns: the floor under way's, or as its start would deal them now (the kill switches). */
  bosses: string[];
  /** The floors won so far, each one's bosses, floor 1 first (a floor lost with a life spent isn't one: Nov 20). */
  beaten: string[][];
  /** The floor under way, or null between floors. */
  fight: Fight | null;
  startedAt: number;
  /** The lives left (Nov 20: BATTLE_TOWER.lives a run), and the floors lost so far, in order (the run's recap). */
  lives: number;
  lost: number[];
  /** Lives bought for it (Extra Life, v2): the desk's "Start over" says one goes with it (the review of #1318, a nit). Unset: none. */
  extra?: number;
  /** A party copy's: the others who climbed it (their names now, in GET's answer only; an account deleted or closed since isn't listed), and whether it's played on alone. */
  mates?: { uid: string; name: string }[];
  alone?: boolean;
  /** A squad climb (Dec 4: TOWER_COLUMNS): it counts for the squad best. */
  squad: boolean;
}

/**
 * The bosses this account has unlocked (the Stranger: Eric, Nov 27, "you have to beat him to unlock him"), as stored (`boss_unlocks`:
 * a floor of his own won with him on it, solo or party; Santa, Dec 21: his refereed dungeon match won, santa-match.ts settleWin). What a
 * raid's and a party's pick are checked against, and GET /api/tower's.
 */
export async function towerUnlocks(sql: Sql, userId: string): Promise<string[]> {
  return (await unlockRows(sql, userId)).filter((b) => !b.startsWith(FAREWELL));
}

/**
 * A boss unlocked for this account outside the tower (Santa, Dec 21: by the settle that grants his Claus Crate, santa-match.ts; an admin's
 * test switch, santa-unlock.ts): one row, written once (a retry or a second win changes nothing), and none for a deleted account.
 */
export async function unlockBoss(sql: Sql, userId: string, boss: string, now: number): Promise<void> {
  // (Only for an account that still exists, the review's N1: a deletion between a settle's check and this write leaves no row behind.)
  const { sql: write, params } = unlockStmt(userId, boss, now);
  await sql.run(write, ...params);
}
/** An admin's test switch off (santa-unlock.ts): the boss locked again for this account. Never a win's path. */
export async function lockBoss(sql: Sql, userId: string, boss: string): Promise<void> {
  await sql.run("DELETE FROM boss_unlocks WHERE user_id = ? AND boss = ?", userId, boss);
}

/**
 * A boss's farewell seen (Eric, Nov 27: the first time you beat the Stranger, he's still in the floor room when you come back, says his two
 * lines and walks out; once): kept as a row of its own in `boss_unlocks` (`farewell:<boss>`, when it played to its end), so it needs no
 * new column, and it goes where the unlock goes (deleting the account). A boss unlocked with no such row: his farewell
 * is pending (GET /api/tower's `farewell`).
 */
const FAREWELL = "farewell:";
const unlockRows = async (sql: Sql, userId: string): Promise<string[]> =>
  (await sql.all<{ boss: string }>("SELECT boss FROM boss_unlocks WHERE user_id = ? ORDER BY boss", userId)).map((r) => r.boss);
/**
 * The bosses unlocked whose farewell hasn't played to its end yet, from the account's `boss_unlocks` rows. Only a tower boss has one (his
 * floor room's): Santa, unlocked in his dungeon, has none.
 */
export const pendingFarewells = (rows: readonly string[]): string[] =>
  rows.filter((b) => !b.startsWith(FAREWELL) && !rows.includes(FAREWELL + b) && bossDef(b)?.unlock === "tower");

/** POST /api/tower/farewell {boss}: his farewell played to its end: never again (a boss not unlocked: nothing written). The farewells still pending. */
export async function seenFarewell(sql: Sql, userId: string, boss: unknown, now: number): Promise<{ farewell: string[] }> {
  const rows = await unlockRows(sql, userId);
  if (typeof boss === "string" && pendingFarewells(rows).includes(boss)) {
    await sql.batch([unlockStmt(userId, FAREWELL + boss, now)]);
    return { farewell: pendingFarewells([...rows, FAREWELL + boss]) };
  }
  return { farewell: pendingFarewells(rows) };
}

/**
 * A won floor's unlocks (core floorUnlocks: the floor `floor`, its bosses as dealt `bosses`), for this account: written once, kept (a
 * retry or a second win of his floor changes nothing).
 */
const unlockStmts = (userId: string, floor: number, bosses: readonly string[], now: number): Stmt[] =>
  floorUnlocks(floor, bosses).map((boss) => unlockStmt(userId, boss, now));
const unlockStmt = (userId: string, boss: string, now: number): Stmt =>
  stmt(`INSERT INTO boss_unlocks (user_id, boss, at) SELECT ?, ?, ? WHERE ${ACCOUNT_THERE} ON CONFLICT (user_id, boss) DO NOTHING`, userId, boss, now, userId);

/** GET /api/tower: your open runs, your best floors (0: none won yet) and the bosses you've unlocked (towerUnlocks). */
export interface TowerState {
  runs: Record<TowerKind, TowerRunView | null>;
  best: Record<TowerKind, number>;
  unlocked: string[];
  /** The bosses unlocked whose farewell in the floor room is still to play (seenFarewell): the first unlock's, once. */
  farewell: string[];
  /** Whether the squad heads-up still shows (Dec 4): until its "Don't show this again" is ticked (towerNoticeOff). */
  notice: boolean;
}

/** An answer: its HTTP status and body. */
export interface TowerAnswer {
  status: number;
  body: Record<string, unknown>;
}

export const TOWER_LINES = {
  replace: (floor: number) => `You have a run on floor ${floor}. Starting a new one ends it.`,
  noRun: "No run to continue. Start a new one.",
  resting: "The tower's bosses are resting for a bit. Back soon.",
  notUnderWay: "That floor isn't under way.",
  tooSoon: "That floor only just began.",
  notFree: "That boss is back: leaving now counts as a loss.",
  partyStart: "Start a party's climb with Start together at the clerk.",
  partyFloor: "Your party is on this floor. Its result comes from the match.",
  busy: (name: string) => `${name} is on a floor of their climb right now.`,
  gone: (name: string) => `${name}'s account has been deleted. Kick them to climb on.`,
  saving: (name: string) => `${name}'s last floor is still being saved.`,
  changed: "Something changed. Check the plan and ready up again.",
  bad: "Bad request",
  /** An admin's jump (setTowerFloor) while a floor is under way. */
  floorUnderWay: (floor: number) => `Floor ${floor} is under way. Finish or leave it first.`,
  /** An admin's jump taken (the app's own line says it too). */
  floorNext: (floor: number) => `Floor ${floor} is next: talk to the clerk.`,
  /**
   * A floor begun, or a solo climb started over, while another floor of yours is under way (your other climb's, or a party's you're in):
   * what you hold is in that one.
   */
  elsewhere: "You're on another floor right now. Finish or leave it first.",
} as const;

const stmt = (sql: string, ...params: unknown[]): Stmt => ({ sql, params });
const randomHex = (bytes: number) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, "0")).join("");
/** A floor's id: 18 hex characters (as a solo battle's). */
const FIGHT_ID = /^[0-9a-f]{18}$/;
const RUN_COLUMNS = "id, user_id, kind, seed, floor, met, members, fight, last, status, started_at, updated_at";
/** A run as read: its columns, and since Dec 4 its squad mark and kept best (TOWER_COLUMNS; a new row takes their defaults). */
const READ_COLUMNS = `${RUN_COLUMNS}, squad, peak`;

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const parsed = (text: string | null): Record<string, unknown> | null => {
  if (!text) return null;
  try {
    const v: unknown = JSON.parse(text);
    return v && typeof v === "object" ? (v as Record<string, unknown>) : null;
  } catch {
    return null;
  }
};

/** The run core's rules work on, from its row (a run saved before lives, Nov 20: none lost). */
export function runOf(row: Pick<RunRow, "seed" | "met" | "status">): TowerRun {
  const met = parsed(row.met) ?? {};
  return {
    seed: row.seed >>> 0,
    floors: Array.isArray(met.floors) ? met.floors.map(strings) : [],
    deck: strings(met.deck),
    decks: typeof met.decks === "number" && Number.isInteger(met.decks) ? met.decks : 0,
    status: row.status === "open" ? "open" : row.status === "top" ? "top" : "out",
    lost: floorsOf(met.lost),
    // (Lives bought for it: Extra Life, v2.)
    ...(typeof met.extra === "number" && Number.isInteger(met.extra) && met.extra > 0 ? { extra: met.extra } : {}),
    // (Queen's Returns landed on it: "1 a climb", the review of #1318, m1.)
    ...(typeof met.queens === "number" && Number.isInteger(met.queens) && met.queens > 0 ? { queens: met.queens } : {}),
  };
}
/** A list of floor numbers as stored (whole, from 1). */
const floorsOf = (v: unknown): number[] => (Array.isArray(v) ? v.filter((f): f is number => typeof f === "number" && Number.isInteger(f) && f >= 1) : []);

/**
 * A run's deal as stored (`met`). Once a floor is lost (Nov 20), its `lost` floors and `won`, the highest floor won (core floorsWonBest),
 * which the best reads (RUN_BEST): a run with none lost is stored as before, its best its floor less one (or 99 at the top).
 */
const metOf = (run: TowerRun) =>
  JSON.stringify({ floors: run.floors, deck: run.deck, decks: run.decks, ...(run.lost.length ? { lost: run.lost, won: floorsWonBest(run) } : {}), ...(run.extra ? { extra: run.extra } : {}), ...(run.queens ? { queens: run.queens } : {}) });

/**
 * "1 a climb" (the design's for Queen's Return; the review of #1318, m1): whether anyone's Queen's Return was used on this floor (`fight`:
 * its id; the ledger's use op, `tower-use:<fight>:<ledger id>:queens-return`, solo or a party member's). A floor's counted end (a result, a
 * counted leave, a party copy's end) counts it on the climb (`queens`) in its own write, after every use of that floor is in; a free leave
 * gives the queen back and counts nothing. Read by the floor's id's range, so the ledger's key serves it.
 */
async function queenOn(sql: Sql, fight: string): Promise<boolean> {
  const from = `tower-use:${fight}:`;
  return !!(await sql.first("SELECT 1 AS x FROM ledger WHERE op_id >= ? AND op_id < ? AND op_id LIKE ? AND leg = 0 LIMIT 1", from, `tower-use:${fight};`, "%:queens-return"));
}
/** The run after a counted end, with the floor's Queen's Return counted (queenOn). */
const withQueen = async (sql: Sql, run: TowerRun, fight: string): Promise<TowerRun> => ((await queenOn(sql, fight)) ? { ...run, queens: (run.queens ?? 0) + 1 } : run);
/**
 * The items carried into a floor of `run` as listed for it: a held Queen's Return is off it once the climb has had one (`off`: it never lands,
 * and the God King's menu greys it with why).
 */
const offOnClimb = <T extends { item: TowerItemId }>(run: TowerRun, items: readonly T[]): (T & { off?: "climb" })[] =>
  items.map((i) => (i.item === "queens-return" && (run.queens ?? 0) >= 1 ? { ...i, off: "climb" as const } : i));

/** A row's floor under way, or null. */
export function fightOf(text: string | null): Fight | null {
  const f = parsed(text);
  return f && typeof f.id === "string" && typeof f.startedAt === "number"
    ? {
        id: f.id,
        startedAt: f.startedAt,
        ...(typeof f.device === "string" ? { device: f.device } : {}),
        ...(typeof f.lobby === "string" ? { lobby: f.lobby } : {}),
        ...itemsOf(f),
        ...(Array.isArray(f.off) ? { off: [...new Set(f.off.filter(isTowerItem))] } : {}),
        ...(Array.isArray(f.with) ? { with: strings(f.with) } : {}),
        ...(f.asAdmin === true ? { asAdmin: true as const } : {}),
      }
    : null;
}
/** A fight's items as stored (`items`; a floor begun before v2: its one `item`), only known ids, each once. */
function itemsOf(f: Record<string, unknown>): { items?: TowerItemId[] } {
  const items = [...new Set((Array.isArray(f.items) ? f.items : [f.item]).filter(isTowerItem))];
  return items.length ? { items } : {};
}
/**
 * The items a device says landed or were used on its floor (`used`: their ids, its word, as the result is), of those carried into it.
 * `true` (an app from before v2, one item a floor): the floor's one item.
 */
function usedOf(fight: Fight, used: unknown): TowerItemId[] {
  const carried = fight.items ?? [];
  if (used === true) return carried.length === 1 ? carried : [];
  return Array.isArray(used) ? carried.filter((i) => used.includes(i)) : [];
}

/** A solo floor still under way as read (`row`: its run, `row.fight` its floor): its result's tickets and an item's use apply only then. */
const underWay = (row: { id: unknown; fight: unknown }) => cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND fight = ?)", row.id, row.fight);

/**
 * A floor's end with no tickets (a loss, a draw, a counted leave, a win nobody is paid for): its statements (`take`: the counter's roll and
 * the end's write, each applying only while the floor is still under way) as one batch, then whether the run (`run`, its id) now reads as
 * this end left it (`done`). True: it was taken, this attempt or one alike (the same result from two tabs), whose follow-ups and answer are
 * the same; false: nothing was written.
 */
async function takeAll(sql: Sql, take: readonly Stmt[], done: Cond, run: string): Promise<boolean> {
  await sql.batch(take);
  return !!(await sql.first(`SELECT 1 AS x FROM tower_runs WHERE id = ? AND ${done.sql}`, run, ...done.params));
}

/** The app's view of an open run. Between floors, the floor's bosses are the ones its start would deal now (startFloor, `pool`). */
function viewOf(row: RunRow, pool: readonly string[], names?: ReadonlyMap<string, string>): TowerRunView {
  const run = runOf(row);
  const fight = fightOf(row.fight);
  const shown = fight ? run : (startFloor(run, pool)?.run ?? run);
  const floor = shown.floors.length;
  const m = row.kind === "party" ? membersOf(row.members) : null;
  // (Its mates by name only where their names were read (GET, `names`): a mate not found there is deleted or closed, and left out, as a
  // deleted one's id is gone from `members`. Elsewhere none are listed: an answer to a floor's start or stop never read them.)
  const mates = names && m ? m.uids.filter((u) => u !== row.user_id && names.has(u)).map((uid) => ({ uid, name: names.get(uid)! })) : null;
  const party = m ? { ...(mates ? { mates } : {}), alone: !!m.alone } : {};
  return {
    id: row.id,
    kind: row.kind,
    floor,
    bosses: [...(shown.floors[floor - 1] ?? [])],
    beaten: shown.floors.slice(0, Math.max(0, floor - 1)).flatMap((f, i) => (shown.lost.includes(i + 1) ? [] : [[...f]])),
    // (Without `with`, the others' accounts on a host's floor: the app never needs them (the delta review of #1316, a nit).)
    fight: fight && fight.with ? (({ with: _, ...f }) => f)(fight) : fight,
    startedAt: row.started_at,
    lives: livesLeft(shown),
    lost: [...shown.lost],
    ...(shown.extra ? { extra: shown.extra } : {}),
    ...party,
    squad: row.squad === 1,
  };
}

const openRow = (sql: Sql, userId: string, kind: TowerKind) => sql.first<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE user_id = ? AND kind = ? AND status = 'open'`, userId, kind);

/**
 * A climb's best floor won, in SQL over a tower_runs row (Nov 20: a floor lost with a life spent never counts): `met.won` once a floor is
 * lost, else its floor less one, or its floor at the top; and since Dec 4 never below `peak`, what it won before floors were taken back.
 * Never above BATTLE_TOWER.floors, should a run be saved above it.
 */
const RUN_BEST = `MIN(MAX(peak, COALESCE(CASE WHEN json_valid(met) THEN json_extract(met, '$.won') END, CASE WHEN status = 'top' THEN floor ELSE floor - 1 END)), ${BATTLE_TOWER.floors})`;
/**
 * A climb's start tickets (Eric, Dec 7: "the first time you go to the shop ... he says like, oh, it's your first time. Here's an extra 100
 * tickets to get you started"; docs/decisions/2026-12-08-tower-start-tickets.md): on a visit to the seal's shop (POST /api/tower/shop/visit,
 * as his page opens), every open climb of yours (your solo climb, your own party copy) that has won a floor (RUN_BEST: `peak` keeps a copy
 * taken back counting) and hasn't had them is paid TOWER_SHOP.startTickets, once: op `tower-start:<run id>`, its guard the same facts in its
 * own statement. A run is one account's and keeps its id (a guest's merged in before Dec 14 too), so a guest's climb is never paid again as the account's;
 * a party's members are each paid once, for their own copies. A host's guests hold no climb of theirs: nothing. Where signing in is set up,
 * only a signed-in account, as a floor's tickets. Null: nothing paid on this visit. With startTickets 0 (turned off) or anything but a
 * whole number above 0, nothing is ever paid or read: the ledger refuses a leg of 0 or a fraction, and his page must still open (the review
 * of #1335, finding 1).
 */
export async function payStartTickets(sql: Sql, userId: string, now: number, opts: { signedInOnly?: boolean } = {}): Promise<TicketsPaid | null> {
  const n: number = TOWER_SHOP.startTickets;
  if (!Number.isInteger(n) || n <= 0) return null;
  const due = await sql.all<{ id: string }>(
    `SELECT id FROM tower_runs WHERE user_id = ? AND status = 'open' AND ${RUN_BEST} >= 1
       AND NOT EXISTS (SELECT 1 FROM ledger WHERE op_id = 'tower-start:' || tower_runs.id AND leg = 0) ORDER BY id`,
    userId,
  );
  if (!due.length) return null;
  if (opts.signedInOnly && !(await sql.first(`SELECT 1 AS x WHERE ${ACCOUNT_SIGNED_IN}`, userId))) return null;
  const a = await ledgerAccount(sql, userId);
  if (!a) return null;
  let earned = 0;
  for (const { id } of due) {
    const out = await applyOp(sql, a, {
      id: `tower-start:${id}`,
      reason: "tower-start",
      now,
      when: cond(`EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND user_id = ? AND status = 'open' AND ${RUN_BEST} >= 1)`, id, userId),
      legs: [leg.tickets(userId, n, `tower-start:${id}`)],
    });
    if (out === "applied") earned += n;
  }
  return earned ? { earned, total: await ticketsOf(sql, userId) } : null;
}

/**
 * A climb's end takes its tickets and items (Eric, Dec 8: "The tickets are based on the run. When your run ends, your tickets go to 0.";
 * round 6: "ticket, everything resets to 0. The tickets, the items, it's a fresh run is a fresh run"; docs/decisions/
 * 2026-12-08-tickets-last-one-climb.md, 2026-12-08-items-last-one-climb.md): the account's tickets to 0, op `tower-end:<run id>`, and each
 * tower item it holds to 0, op `tower-end:<run id>:<item>` (reason `tower-end`; nothing written for what it holds none of), for the batch
 * that ends the climb, before that batch's write and guarded by the same facts (`when`: the climb as read, still open), so they go in
 * together or not at all and a retry of the end takes nothing. Every way a climb ends: out or at the top (finishTowerFloor, stopTower, a
 * party's room: partyFloorWrite), or replaced by a new one (newTowerRun; a party's new run: commitPartyFloor). A floor's pay, a buy, a sale
 * or a start-ticket visit just before it is taken with the rest; one just after finds the climb ended, 0 tickets and no items (ledger.ts
 * zeroStatements, zeroItemStatements), so a sale can't pay after it. The next climb's start tickets key on its own id, so starting over gains
 * nothing. A solo climb and a party copy open together share one purse: either one's end takes it all.
 */
async function endHoldings(sql: Sql, userId: string, run: string, now: number, when: Cond): Promise<Stmt[]> {
  // (No ledger id: the account has never held a ticket or an item, which only the ledger moves.)
  const a = await sql.first<{ account: string }>("SELECT account FROM ledger_accounts WHERE user_id = ?", userId);
  if (!a) return [];
  const op = { id: `tower-end:${run}`, reason: "tower-end", now, when, source: `tower-end:${run}` };
  const nonce = newId(9);
  return [...zeroStatements({ user: userId, account: a.account }, "tickets", op, nonce), ...zeroItemStatements({ user: userId, account: a.account }, op, nonce)];
}

/** The best a climb counts for, in SQL (Dec 4): a squad climb's the squad best (stored kind 'party'), any other the solo best. */
const RUN_BEST_KIND = "CASE WHEN squad = 1 THEN 'party' ELSE 'solo' END";

/**
 * The account's best floors (Dec 4; docs/decisions/2026-12-04-tower-squad-climbs.md), worked out as they're read: for each kind, the
 * higher of `tower_best` (the climbs no longer kept: towerFold, as their rows go; and every best from before) and the account's kept
 * climbs of that kind now (RUN_BEST, by RUN_BEST_KIND). So a climb that turns squad stops counting for the solo best at once, its earlier
 * floors too (Eric: "it still counts as a squad"). `party` is the squad best. 0: none.
 */
export const towerBests = async (sql: Sql, userId: string): Promise<Record<TowerKind, number>> => bestsOf(await sql.all<BestRow>(BESTS, userId));
type BestRow = { kind: string; floor: number | null };
const BESTS = `SELECT kind, MAX(floor) AS floor FROM (
       SELECT kind, floor FROM tower_best WHERE user_id = ?1
       UNION ALL SELECT ${RUN_BEST_KIND} AS kind, ${RUN_BEST} AS floor FROM tower_runs WHERE user_id = ?1
     ) GROUP BY kind`;
function bestsOf(found: readonly BestRow[]): Record<TowerKind, number> {
  const best = (kind: TowerKind) => Math.max(0, found.find((b) => b.kind === kind)?.floor ?? 0);
  return { solo: best("solo"), party: best("party") };
}

/**
 * The climbs a statement is about to delete (`where`, over tower_runs, with its `params`) folded into `tower_best` first, each into the
 * best its kind counts for (RUN_BEST_KIND): only ever raised. In the same batch as the delete, before it.
 */
const towerFold = (where: string, ...params: unknown[]): Stmt =>
  stmt(
    `INSERT INTO tower_best (user_id, kind, floor, at)
     SELECT user_id, k, f, at FROM (
       SELECT user_id, ${RUN_BEST_KIND} AS k, MAX(${RUN_BEST}) AS f, MAX(updated_at) AS at FROM tower_runs WHERE ${where} GROUP BY user_id, k
     ) WHERE f > 0
     ON CONFLICT (user_id, kind) DO UPDATE SET floor = excluded.floor, at = excluded.at WHERE excluded.floor > tower_best.floor`,
    ...params,
  );

/**
 * The open run's view (solo, or the party copy played alone) and the best it counts for (Dec 4: the squad best for a squad climb, else the
 * solo best): what an answer that refuses a result carries, for the app to read the run again.
 */
async function soloNow(sql: Sql, userId: string, pool: readonly string[], kind: TowerKind = "solo", was?: boolean): Promise<{ run: TowerRunView | null; best: number; squad: boolean }> {
  const state = await towerState(sql, userId, pool);
  // (`was`: the climb's own mark as it was read, for one that has just ended and isn't open any more.)
  const squad = state.runs[kind] ? !!state.runs[kind]!.squad : !!was;
  return { run: state.runs[kind], best: squad ? state.best.party : state.best.solo, squad };
}

/**
 * The names of these accounts now (a party copy's mates), by id: open accounts only. A closed one is seen as a deleted one (Dec 2,
 * docs/decisions/2026-12-02-closed-accounts.md), so it isn't found; its id stays in `members`, so a Reopen brings it back.
 */
async function namesOf(sql: Sql, ids: readonly string[]): Promise<Map<string, string>> {
  const unique = [...new Set(ids)];
  if (!unique.length) return new Map();
  const found = await sql.all<{ id: string; name: string }>(`SELECT id, name FROM users WHERE id IN (${unique.map(() => "?").join(", ")}) AND closed_at IS NULL`, ...unique);
  return new Map(found.map((u) => [u.id, u.name]));
}

/** A run whose deal (`met`) doesn't parse (only this file writes it): no floor to play, so the app offers a new run (`confirm`). */
const BROKEN: TowerAnswer = { status: 409, body: { message: TOWER_LINES.noRun, confirm: true } };

/**
 * Whether the floor under way's bosses no longer pass the tower's pool now (sideRefusal: a kill switch on since it began, a boss gone
 * from the roster, a pair `apart` keeps apart since): our pause, not the player's leave, so leaving it is free (stopTower).
 */
const floorResting = (run: TowerRun, pool: readonly string[]) => sideRefusal(run.floors[run.floors.length - 1] ?? [], pool) !== null;

/** GET /api/tower: your open runs (between floors, the next floor's bosses as dealt now) and your bests. */
export async function towerState(sql: Sql, userId: string, pool: readonly string[]): Promise<TowerState> {
  const [rows, kept] = await Promise.all([
    sql.all<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE user_id = ? AND status = 'open'`, userId),
    // (The bests, the bosses unlocked and the notice in one read, Dec 23: home asks for this on every load.)
    sql.all<{ what: "best" | "boss" | "notice"; id: string; n: number | null }>(
      `SELECT 'best' AS what, kind AS id, floor AS n FROM (${BESTS})
       UNION ALL SELECT 'boss', boss, NULL FROM boss_unlocks WHERE user_id = ?1
       UNION ALL SELECT 'notice', '', tower_notice_off FROM users WHERE id = ?1`,
      userId,
    ),
  ]);
  const of = (what: string) => kept.filter((k) => k.what === what);
  const best = bestsOf(of("best").map((k) => ({ kind: k.id, floor: k.n })));
  const marks = of("boss").map((k) => k.id).sort();
  const unlocked = marks.filter((b) => !b.startsWith(FAREWELL));
  const names = await namesOf(sql, rows.flatMap((r) => (r.kind === "party" ? (membersOf(r.members)?.uids ?? []) : [])));
  const run = (kind: TowerKind) => {
    const row = rows.find((r) => r.kind === kind);
    return row ? viewOf(row, pool, names) : null;
  };
  return { runs: { solo: run("solo"), party: run("party") }, best, unlocked, farewell: pendingFarewells(marks), notice: of("notice")[0]?.n !== 1 };
}

/** POST /api/tower/notice: the squad heads-up's "Don't show this again", ticked (Dec 4): never shown to this account again. */
export async function towerNoticeOff(sql: Sql, userId: string): Promise<void> {
  await sql.run("UPDATE users SET tower_notice_off = 1 WHERE id = ?", userId);
}

/** A climb's row (tower_runs, unprefixed) with no party floor under way in a match room: its fight none, or one this device plays. */
const NO_ROOM_FLOOR = "(CASE WHEN json_valid(fight) THEN json_extract(fight, '$.lobby') END) IS NULL";

/**
 * POST /api/tower/run: a new solo run from the server's seed, floor 1 dealt from the pool now. An open run is replaced only with
 * `confirm` (it's deleted, in the same batch, once its floors count to the best): without, the answer is 409 with that run, for
 * the app to ask. The account's runs of this kind that ended go as the new one begins (its best stays). The unique index keeps it
 * to one open run even when two starts race: the one that loses is answered as if it had asked without `confirm`.
 */
export async function newTowerRun(sql: Sql, userId: string, now: number, opts: { confirm: boolean; pool: readonly string[]; seed?: number; lobbyGone?: LobbyGone }): Promise<TowerAnswer> {
  const run = newRun(opts.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!, opts.pool);
  if (!run.floors[0]?.length) return { status: 503, body: { message: TOWER_LINES.resting } };
  const id = randomHex(12);
  // (A climb replaced (`confirm`): only the one read here, its tickets and items going first in the same batch (endHoldings). One begun since stays, so
  // the unique index refuses this start, which is asked again as below.)
  const open = opts.confirm ? await openRow(sql, userId, "solo") : null;
  // (Not while another floor of yours is under way (your party copy's, or a host's you're in; the delta review of #1335, m1), nor while the
  // climb it ends hosts a party floor (its room writes that floor's end later; the delta re-review, m1'): what you hold is in it, so the end
  // would take items that floor still has, and a free leave of it would give one back after the end. Looked at here, and again in the batch:
  // the new run's account is NULL while a floor of yours is under way, and the climb it ends is let go only while it hosts none, else it stays
  // open and the unique index refuses the new one. Either way the table refuses it.)
  const busy = open ? await busyElsewhere(sql, userId, open.id, now, opts.lobbyGone) : null;
  if (busy) return busy;
  const gone = `user_id = ? AND kind = 'solo' AND (status <> 'open' OR (id = ? AND ${NO_ROOM_FLOOR}))`;
  const statements = [
    ...(open ? await endHoldings(sql, userId, open.id, now, cond(`EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND ${NO_ROOM_FLOOR})`, open.id)) : []),
    towerFold(gone, userId, open?.id ?? null),
    stmt(`DELETE FROM tower_runs WHERE ${gone}`, userId, open?.id ?? null),
    stmt(
      `INSERT INTO tower_runs (${RUN_COLUMNS}) SELECT ?, ${open ? `(SELECT ? WHERE NOT ${floorUnderWaySql("?")})` : "?"}, 'solo', ?, 1, ?, NULL, NULL, NULL, 'open', ?, ? WHERE ${ACCOUNT_THERE}`,
      id,
      userId,
      ...(open ? [userId, userId] : []),
      run.seed,
      metOf(run),
      now,
      now,
      userId,
    ),
  ];
  const held = async (): Promise<TowerAnswer | null> => {
    const open = await openRow(sql, userId, "solo");
    return open ? { status: 409, body: { message: TOWER_LINES.replace(open.floor), confirm: true, run: viewOf(open, opts.pool) } } : null;
  };
  if (!opts.confirm) {
    const first = await held();
    if (first) return first;
  }
  try {
    await sql.batch(statements);
  } catch (e) {
    // (Another start made an open run since: the unique index refused this one, and the batch wrote nothing. Or a floor of yours elsewhere
    // began since the look above, or a party floor on the climb it ends: refused the same way, and told so.)
    const raced = (open ? await busyElsewhere(sql, userId, open.id, now, opts.lobbyGone) : null) ?? (await held());
    if (raced) return raced;
    // (The run that refused this one went with your account, deleted meanwhile.)
    if (!(await sql.first(`SELECT 1 AS ok WHERE ${ACCOUNT_THERE}`, userId))) return { status: 404, body: { message: TOWER_LINES.noRun } };
    throw e;
  }
  const row = await sql.first<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE id = ?`, id);
  // (Replaced already by another start of yours, a double tap's or another device's: that run stands, asked about as above. Or your account
  // was deleted meanwhile: no run was made.)
  if (!row) return (await held()) ?? { status: 404, body: { message: TOWER_LINES.noRun } };
  return { status: 200, body: { run: viewOf(row, opts.pool) } };
}

/**
 * POST /api/tower/end: the open solo run ends, and no new one starts (Eric, Dec 11: "We don't want it to actually like start a run for you. We
 * just want it to end your current run ... if you want to start another one, you click back on the clerk's menu to start"). The same end as
 * newTowerRun's with `confirm`, without its INSERT: its tickets and items go (endHoldings), its floors count to the best (towerFold), its
 * row goes, all in one batch. Refused as a replace is: while another floor of yours is under way, or while it hosts a party floor in a room
 * (busyElsewhere, looked at here and again in the batch: each statement ends only a run that is still open with neither, so the batch takes
 * all or nothing). A solo floor of its own on this or another device doesn't stop it, as a replace's doesn't. Answers {run: null}; 404 with
 * no open solo run (ended already: a retry, or another device).
 */
export async function endTowerRun(sql: Sql, userId: string, now: number, opts: { lobbyGone?: LobbyGone } = {}): Promise<TowerAnswer> {
  const open = await openRow(sql, userId, "solo");
  if (!open) return { status: 404, body: { message: TOWER_LINES.noRun } };
  const busy = await busyElsewhere(sql, userId, open.id, now, opts.lobbyGone);
  if (busy) return busy;
  // (The run as read, still open, with no party floor in a room, and no floor of yours under way on another climb or a host's.)
  const ends = `id = ? AND user_id = ? AND kind = 'solo' AND status = 'open' AND ${NO_ROOM_FLOOR}
    AND NOT EXISTS (SELECT 1 FROM tower_runs u WHERE u.user_id = ? AND u.status = 'open' AND u.fight IS NOT NULL AND u.id <> ?)
    AND NOT ${guestOnFloor(userId).sql}`;
  const params = [open.id, userId, userId, open.id, ...guestOnFloor(userId).params];
  await sql.batch([
    ...(await endHoldings(sql, userId, open.id, now, cond(`EXISTS (SELECT 1 FROM tower_runs WHERE ${ends})`, ...params))),
    towerFold(ends, ...params),
    stmt(`DELETE FROM tower_runs WHERE ${ends}`, ...params),
  ]);
  // (Still there: a floor of yours began elsewhere, or a party floor in a room, since the look above. Told so, as a replace is.)
  const still = await sql.first<{ id: string }>("SELECT id FROM tower_runs WHERE id = ?", open.id);
  if (still) return (await busyElsewhere(sql, userId, open.id, now, opts.lobbyGone)) ?? { status: 409, body: { message: TOWER_LINES.elsewhere } };
  console.log(`tower: ${open.id}: ended at the desk on floor ${open.floor}`);
  return { status: 200, body: { run: null } };
}

/**
 * POST /api/tower/floor/start: the open solo run's floor begins. Its bosses from the run's deal (startFloor: dealt again if the pool
 * no longer allows them, and saved so), its start noted by the server's clock (`fight`). A floor already under way is answered as
 * it is (`under`: a retry, or a reload rejoining it), never begun again: the same id, the same start; that, even while solo rests
 * (`paused`, which refuses only a new floor); `resting` when its bosses no longer pass the pool (floorResting: leaving it is free).
 * Answers the floor's settings for the match runner.
 */
export async function startTowerFloor(sql: Sql, userId: string, now: number, opts: { pool: readonly string[]; paused?: boolean; device?: unknown; kind?: TowerKind; lobbyGone?: LobbyGone; asAdmin?: boolean }): Promise<TowerAnswer> {
  const device = typeof opts.device === "string" && DEVICE_ID.test(opts.device) ? opts.device : undefined;
  const kind = opts.kind ?? "solo";
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await openRow(sql, userId, kind);
    if (!row) return { status: 404, body: { message: TOWER_LINES.noRun } };
    const run = runOf(row);
    if (!run.floors.length) return BROKEN;
    const under = fightOf(row.fight);
    // (A party copy's floor under way with its party: the match room's, never this device's; one whose room has gone without a result
    // is let go first, free: settleStale.)
    if (under?.lobby) {
      if (await settleStale(sql, row, under, now, opts.lobbyGone)) continue;
      return { status: 409, body: { message: TOWER_LINES.partyFloor, party: true, run: viewOf(row, opts.pool) } };
    }
    if (under) return { status: 200, body: floorAnswer(row, run, under, opts.pool, true) };
    if (opts.paused) return SOLO_RESTING;
    // (Another floor of yours under way (the review of #1316, M1's older sibling): what you hold went into it, so this one waits, or the same
    // items would go into both. A party's whose room has gone without a result is let go first: settleStale.)
    const other = await floorElsewhere(sql, userId, row.id);
    const busy = other ? fightOf(other.fight) : null;
    if (other && busy) {
      if (await settleStale(sql, other, busy, now, opts.lobbyGone)) continue;
      return { status: 409, body: { message: TOWER_LINES.elsewhere, run: viewOf(row, opts.pool) } };
    }
    const started = startFloor(run, opts.pool);
    const floor = run.floors.length;
    if (!started || !started.run.floors[floor - 1]?.length) return { status: 503, body: { message: TOWER_LINES.resting } };
    // (The items you hold go into the floor (Dec 5, the seal's shop, step 2; v2: one of each, up to 3): read now, kept with the floor;
    // each used only once it lands or is used.)
    // (A held Queen's Return is off a floor of a climb that has had one: kept out of `items`, listed `off`; the review of #1318, m1.)
    const carried = offOnClimb(started.run, (await carriedItemsOf(sql, userId)).map((item) => ({ item })));
    const items = carried.filter((c) => !c.off).map((c) => c.item);
    const off = carried.filter((c) => c.off).map((c) => c.item);
    const fight: Fight = { id: randomHex(9), startedAt: now, ...(device ? { device } : {}), ...(items.length ? { items } : {}), ...(off.length ? { off } : {}), ...(opts.asAdmin ? { asAdmin: true as const } : {}) };
    // (A party copy played on alone is marked so (PartyMembers.alone) as its first floor alone begins; its party floor and the deal
    // there are kept as they stand then (`party`, `partyMet`): the party's to climb on from, never moved by a floor alone.)
    const m = kind === "party" ? membersOf(row.members) : null;
    const members = !m || m.alone ? row.members : membersText({ ...m, alone: true, party: partyFloorOf(row, m), partyMet: row.met });
    // (Only over the run as it was read: a result or another start in between, and this one reads it again. And only while no other floor
    // of yours is under way, in the same statement (the delta review of #1316, n2): a party's START committing meanwhile can't slip past the
    // look above.)
    const busyNow = floorUnderWay(userId);
    const done = await sql.first(
      `UPDATE tower_runs SET met = ?, members = ?, fight = ?, updated_at = ? WHERE id = ? AND status = 'open' AND fight IS NULL AND met = ? AND members IS ? AND NOT ${busyNow.sql} RETURNING id`,
      metOf(started.run),
      members,
      JSON.stringify(fight),
      now,
      row.id,
      row.met,
      row.members,
      ...busyNow.params,
    );
    if (done) return { status: 200, body: floorAnswer({ ...row, met: metOf(started.run), members, fight: JSON.stringify(fight) }, started.run, fight, opts.pool, false) };
  }
  return { status: 409, body: { message: TOWER_LINES.notUnderWay } };
}

/**
 * Another floor of yours under way (the review of #1316): your other climb's (a floor of it played alone, or its party's in a room), or a
 * host's party floor you're in (its fight's `with`: the partial index tower_runs_guests keeps that look-up to such floors). `except`: the
 * climb asking. Null: none.
 */
const floorElsewhere = (sql: Sql, userId: string, except: string) =>
  sql.first<RunRow>(
    `SELECT ${READ_COLUMNS} FROM tower_runs WHERE user_id = ? AND status = 'open' AND fight IS NOT NULL AND id <> ?
     UNION ALL SELECT ${READ_COLUMNS} FROM tower_runs r
       WHERE ${guestsOn("r.")} AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(r.fight) THEN r.fight ELSE '{}' END, '$.with') w WHERE w.value = ?)
     LIMIT 1`,
    userId,
    except,
    userId,
  );

/**
 * A start that would end a climb (newTowerRun's `confirm`; `except`: the climb it ends), refused while another floor of yours is under way
 * (floorElsewhere), or while the climb it ends hosts a party floor in a room (the delta re-review of #1335, m1': the room writes that floor's
 * end after, and a free leave there would give its items back into the new climb), after letting go a party floor whose room has gone without
 * a result (settleStale). Null: none under way.
 */
async function busyElsewhere(sql: Sql, userId: string, except: string, now: number, lobbyGone: LobbyGone | undefined): Promise<TowerAnswer | null> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const own = await sql.first<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE id = ? AND status = 'open' AND fight IS NOT NULL AND NOT ${NO_ROOM_FLOOR}`, except);
    const other = own ?? (await floorElsewhere(sql, userId, except));
    const f = other ? fightOf(other.fight) : null;
    if (!other || !f) return null;
    if (!(await settleStale(sql, other, f, now, lobbyGone))) break;
  }
  return { status: 409, body: { message: TOWER_LINES.elsewhere } };
}

/**
 * Whether a party floor's match room has gone (closed, or its code another room's now: it no longer holds that floor, `fight`): its
 * answer, or null when it couldn't be asked.
 */
export type LobbyGone = (fight: Fight) => Promise<boolean | null>;

/**
 * A party copy's floor whose match room has gone without writing its result (the room always writes it, its closing waiting for it:
 * only a failure of ours gets here): let go, free (the same floor and bosses fought again), never a loss the room didn't see. True: it
 * was (or another write changed the copy meanwhile): read it again. Not when the room is still there, or couldn't be asked.
 */
async function settleStale(sql: Sql, row: RunRow, fight: Fight, now: number, gone: LobbyGone | undefined): Promise<boolean> {
  if (!fight.lobby || !gone || (await gone(fight).catch(() => null)) !== true) return false;
  console.log(`tower: ${row.id}: the party floor's room ${fight.lobby} has gone without a result; the floor is let go (free)`);
  await sql.run("UPDATE tower_runs SET fight = NULL, updated_at = ? WHERE id = ? AND fight = ?", now, row.id, row.fight);
  return true;
}

function floorAnswer(row: RunRow, run: TowerRun, fight: Fight, pool: readonly string[], under: boolean): Record<string, unknown> {
  // (The items carried into it, for the runner: chess tower-items.ts lands them, `holder` solo's "you". A Dice Block with the floor's dice
  // seed, from the run's own seed and the floor's id: the device draws its roll from it, and useFloorItem draws it again to check.)
  const towerItems = [
    ...(fight.items ?? []).map((item) => ({ item, holder: "you", ...(item === DICE_ITEM ? { seed: diceSeed(row.seed, fight.id, "you") } : {}) })),
    // (Held into it but off it: Queen's Return on a climb that has had one. The menu greys it "One a climb.")
    ...(fight.off ?? []).map((item) => ({ item, holder: "you", off: "climb" as const })),
  ];
  const settings: Partial<Settings> = { ...floorSettings(run), ...(towerItems.length ? { towerItems } : {}) };
  const marks = under ? { under: true, ...(floorResting(run, pool) ? { resting: true } : {}) } : {};
  return { fight, floor: run.floors.length, bosses: [...(run.floors[run.floors.length - 1] ?? [])], settings, ...marks, run: viewOf(row, pool) };
}

/** A floor's end, as the device reports it. */
export type FloorOutcome = "won" | "lost" | "drawn";
const isOutcome = (v: unknown): v is FloorOutcome => v === "won" || v === "lost" || v === "drawn";

/**
 * POST /api/tower/floor/finish {fight, outcome}: the solo floor under way ends. Only the floor the server started (`fight`, its id),
 * once: the run's floor, deal and status change, its `fight` clears and `last` notes the result, in one statement that applies only
 * while that floor is still under way. So a second result (two tabs) finds none: the same result as the last one taken (a retry
 * whose answer was lost) is answered again, any other refused (409); either way with the run and best as they are now. Won: the
 * next floor dealt (finishFloor, the pool now), or the top on floor 99, and its tickets paid in the same batch as the result (Dec 5);
 * refused while sooner than `minWinMs` after the start (the floor stays under way). Lost or drawn (Nov 20): a life spent and the climb on, the next floor dealt as after a win; with none left,
 * the run is out. The answer carries the lives left and the floors lost (the result screen's words). The best is worked out again
 * as it's read (towerBests).
 */
export async function finishTowerFloor(sql: Sql, userId: string, now: number, body: { fight?: unknown; outcome?: unknown; moves?: unknown; used?: unknown; bestMoves?: unknown; stack?: unknown }, opts: { pool: readonly string[]; minWinMs: number; stackGapMs?: readonly [number, number]; kind?: TowerKind; signedInOnly?: boolean }): Promise<TowerAnswer> {
  if (typeof body.fight !== "string" || !FIGHT_ID.test(body.fight) || !isOutcome(body.outcome)) return { status: 400, body: { message: TOWER_LINES.bad } };
  const outcome = body.outcome;
  const kind = opts.kind ?? "solo";
  const row = await openRow(sql, userId, kind);
  const fight = row ? fightOf(row.fight) : null;
  if (!row || !fight || fight.id !== body.fight) return resultAgain(sql, userId, body.fight, outcome, opts.pool, kind);
  // (A party's floor: its match room writes the result, never a device.)
  if (fight.lobby) return { status: 409, body: { message: TOWER_LINES.partyFloor, ...(await soloNow(sql, userId, opts.pool, kind)) } };
  const before = runOf(row);
  if (!before.floors.length) return BROKEN;
  if (outcome === "won" && now - fight.startedAt < opts.minWinMs) return { status: 409, body: { message: TOWER_LINES.tooSoon, fight, ...(await soloNow(sql, userId, opts.pool, kind)) } };
  // (Its items that landed or were used (`used`, the device's word, as the result is): used before the result is taken, once each by the
  // floor's id, in case their own calls (POST /api/tower/item/use) were lost. Dec 5, the seal's shop, step 2.)
  for (const item of usedOf(fight, body.used)) await useTowerItem(sql, userId, fight.id, item, now, underWay(row));
  // (A Queen's Return that landed on it counts on the climb in the result's own write: "1 a climb".)
  const after = await withQueen(sql, finishFloor(before, outcome, opts.pool), fight.id);
  const floor = before.floors.length;
  // (Boingo's tower on it (Dec 14): each run's tickets by its height, worked out here from the taps the device sent (stackHeightsOf: its word,
  // as its result is; a run the rules can't have, a miss on row 1), won, lost or drawn. Only on a floor he's on; at most runsMax runs; only the
  // runs that fit the server's clock since the floor began (the review of #1413, H1: BOSS_POWERS.boingoStack.minGapMs, lifted with minWinMs
  // where test switches are on), and none sooner than minWinMs.)
  const won = outcome === "won";
  const elapsed = now - fight.startedAt;
  const stack = (before.floors[floor - 1] ?? []).includes("clown") && elapsed >= opts.minWinMs ? stackHeightsOf(body.stack, elapsed, opts.stackGapMs) : [];
  const stackPaid = stackTickets(stack);
  // (The result, only while the floor is still under way as read. A win raises the climb's kept best to its floor (`peak`, Dec 4): a floor
  // won after it was lost once (a party gone back below it) counts, though core's `won` skips floors on `lost`.)
  const last = JSON.stringify({ id: body.fight, outcome, floor, status: after.status, ...(after.lost.length ? { lost: after.lost } : {}), ...(stackPaid ? { stack: stackPaid } : {}) });
  const take = stmt(
    "UPDATE tower_runs SET floor = ?, met = ?, status = ?, fight = NULL, last = ?, updated_at = ?, peak = MAX(peak, ?) WHERE id = ? AND status = 'open' AND fight = ?",
    after.floors.length,
    metOf(after),
    after.status,
    last,
    now,
    outcome === "won" ? Math.min(floor, BATTLE_TOWER.floors) : 0,
    row.id,
    row.fight,
  );
  // (A floor won pays its tickets in the result's own batch (Dec 5; tower-shop.ts takeWithTickets): the result and its tickets go in
  // together or not at all, so a floor taken is always a floor paid, whatever is written over the row's `last` later (the review of
  // #1276, M1), and only a floor really won pays. Once, by the floor's id: the same result sent again (resultAgain) only answers it.)
  // (Its best moves (v2, Dec 7, phase C: `bestMoves`, the device's count, as its result is its word) pay with them, at most 3: ticketsOp.)
  const pay = won || stackPaid ? await ticketsPay(sql, userId, { fight: body.fight, floor, now, best: body.bestMoves, stack, won, ...(opts.signedInOnly ? { signedInOnly: true } : {}) }) : null;
  // (The floor has ended: the seal's counter moves on (v2: won, lost or drawn), in the result's own batch, before its write and only while
  // the floor is still under way as read, so it moves once, with the result (the review of #1316, call 3), its odds kept for the floor you
  // play next (shopRoll's `next`).)
  const moved = shopRoll(userId, now, underWay(row), { run: row.id, floor: after.status === "open" ? after.floors.length : 0 });
  // (A floor that ends the climb (out, or the top) takes its tickets and items in the same batch, after the floor's own pay (Dec 8: endHoldings).)
  const close = after.status === "open" ? [] : await endHoldings(sql, userId, row.id, now, underWay(row));
  const applied = pay ? await takeWithTickets(sql, pay, underWay(row), [moved, ...close, take]) : await takeAll(sql, [moved, ...close, take], cond("last = ?", last), row.id);
  if (!applied) return resultAgain(sql, userId, body.fight, outcome, opts.pool, kind);
  await bestAfter(sql, userId, outcome, floor, before.floors[floor - 1] ?? [], now);
  await recordBossBattle(sql, userId, floorBattle(fight, floor, before.floors[floor - 1] ?? [], outcome, body.moves, now, await helpedBy(sql, userId, fight)), now);
  const tickets = pay ? await ticketsPaidFor(sql, userId, body.fight, floor, stackPaid, won) : null;
  return { status: 200, body: { outcome, floor, status: after.status, ...livesNow(after.status, after.lost, after.extra), ...(tickets ? { tickets } : {}), ...(await soloNow(sql, userId, opts.pool, kind, row.squad === 1)) } };
}

/**
 * After a result taken alone (and again for its retry): a won floor's unlocks (unlockStmts: `bosses`, that floor's as dealt). One batch.
 * (The bests are worked out as they're read, Dec 4: towerBests.)
 */
async function bestAfter(sql: Sql, userId: string, outcome: FloorOutcome, floor: number, bosses: readonly string[], now: number): Promise<void> {
  const writes = outcome === "won" ? unlockStmts(userId, floor, bosses, now) : [];
  if (writes.length) await sql.batch(writes);
}

/**
 * A floor played on the device, for fair play's boss results guard (fairplay-bosses.ts): the server's floor, bosses, level (the floor's
 * strength as dealt: floorStrength) and clock (from the floor's start); your moves on it are the device's word; `item`, the piece item
 * that landed on it (helpedBy), which the review page shows and the guard's strongest boss and highest floor leave out (the review of #1283):
 * the device's word too, so its wins still count everywhere else in the guard (anticheat boss-guard.ts, BossBattle.item).
 */
function floorBattle(fight: Fight, floor: number, bosses: readonly string[], outcome: FloorOutcome, moves: unknown, now: number, used: readonly TowerItemId[] = []): BossRecord {
  return {
    kind: "tower",
    battle: `tower:${fight.id}`,
    boss: bosses.join(",") || null,
    level: floorStrength(floor, bosses.length || floorBossCount(floor)).rating,
    floor,
    outcome: outcome === "drawn" ? "drew" : outcome,
    moves: typeof moves === "number" && Number.isInteger(moves) && moves >= 0 ? moves : null,
    ms: Math.max(0, now - fight.startedAt),
    ...(used.length ? { item: used[0]!, items: used } : {}),
    ...(used.includes(CRYSTAL_BALL) ? { helps: 1 } : {}),
  };
}

/**
 * The items that helped on a solo floor: those carried in (`fight.items`) whose use the ledger has for the floor. Each use is the device's
 * report of the landing (useFloorItem, or its result's `used`), paid for with the item: the delta review of #1283. Any item marks the
 * floor helped (BossRecord's `item`, the first); a Crystal Ball spent on it is one helped move (one a floor: tower-shop.ts useCrystalBall).
 */
const helpedBy = (sql: Sql, userId: string, fight: Fight): Promise<TowerItemId[]> => itemsUsedOn(sql, userId, fight.id, fight.items ?? []);

/** The lives left after a result and the run's floors lost (Nov 20), for its answer: none left for a run that's out. */
const livesNow = (status: unknown, lost: readonly number[], extra?: number) => ({ lives: status === "out" ? 0 : livesLeft({ lost, extra }), lost: [...lost] });

/**
 * A result for a floor not under way. The same one as the last result taken (`last`: the same id and outcome; a retry whose answer
 * was lost, or the same result from two tabs) is answered as it was, changing nothing but the best, worked out again in case its
 * own write was missed; any other is refused (409). Both with the run and best as they are now: a 409 means "read the run again".
 */
async function resultAgain(sql: Sql, userId: string, id: string, outcome: FloorOutcome, pool: readonly string[], kind: TowerKind = "solo"): Promise<TowerAnswer> {
  const lasts = await sql.all<{ last: string; seed: number; met: string; status: RunStatus; squad: number }>("SELECT last, seed, met, status, squad FROM tower_runs WHERE user_id = ? AND kind = ? AND last IS NOT NULL", userId, kind);
  // (A party's floor's result, which its room wrote, is never a device's to send again: `party` marks it.)
  const row = lasts.find((r) => {
    const l = parsed(r.last);
    return l?.id === id && l.outcome === outcome && !l.party;
  });
  const taken = row ? parsed(row.last)! : null;
  if (!row || !taken) return { status: 409, body: { message: TOWER_LINES.notUnderWay, ...(await soloNow(sql, userId, pool, kind)) } };
  // (Its unlocks written again, in case their own write was missed: the floor's bosses from the run's deal, still on its row.)
  if (typeof taken.floor === "number") await bestAfter(sql, userId, outcome, taken.floor, runOf(row).floors[taken.floor - 1] ?? [], Date.now());
  // (A won floor's tickets, answered as the first did: they went in with the result, in its own batch (finishTowerFloor), so only read.)
  // (Boingo's tower's, any end: as its result recorded them, `stack`.)
  const stackPaid = typeof taken.stack === "number" ? taken.stack : 0;
  const tickets = (outcome === "won" || stackPaid) && typeof taken.floor === "number" ? await ticketsPaidFor(sql, userId, id, taken.floor, stackPaid, outcome === "won") : null;
  // (Its climb's own mark, for one that has just ended: a squad climb's answer says the squad best, as its first did. The review of #1242, finding 11.)
  return { status: 200, body: { outcome, floor: taken.floor, status: taken.status, ...livesNow(taken.status, floorsOf(taken.lost), runOf(row).extra), ...(tickets ? { tickets } : {}), ...(await soloNow(sql, userId, pool, kind, row.squad === 1)) } };
}

/**
 * POST /api/tower/stop {fight?, moves?}: Stop here. Between floors there's nothing to do: the run is saved as it is (`stopped`
 * "between"). Mid-floor, only for the floor under way (`fight`, its id: never a floor started since), by core's leaveFloor: before
 * your 2nd move (`moves`, your moves on it, the device's word; none said, a counted leave) it's free, the same floor and bosses
 * later ("free"); after, a loss ("lost"): a life spent and the climb on (Nov 20), or with none left the run out (`status`, `lives`,
 * `lost` say which). Free at any move when the floor's bosses no longer pass the pool
 * (floorResting: our pause, not your leave; its next start deals it again). Once, as a result is: the run changes only while that
 * floor is still under way, so a repeat finds nothing under way and answers "between", changing nothing; a floor started since is
 * refused (409). `free: true` (the app offered a free leave): a leave that would count now (the boss back since the app was told
 * `resting`) is refused (409, the run as it is), never taken as a loss, so the app can ask again on the real terms (the delta review).
 */
export async function stopTower(sql: Sql, userId: string, now: number, body: { fight?: unknown; moves?: unknown; free?: unknown; used?: unknown }, opts: { pool: readonly string[]; kind?: TowerKind }): Promise<TowerAnswer> {
  const row = await openRow(sql, userId, opts.kind ?? "solo");
  const fight = row ? fightOf(row.fight) : null;
  // (Nothing under way: a stop between floors, or a repeat of one that already ended its floor: nothing to do, the run as it is.)
  if (!row || !fight) return { status: 200, body: { stopped: "between", run: row ? viewOf(row, opts.pool) : null } };
  // (A party's floor: you leave it in its match, which writes it; never from here.)
  if (body.fight !== fight.id || fight.lobby) return { status: 409, body: { message: fight.lobby ? TOWER_LINES.partyFloor : TOWER_LINES.notUnderWay, fight, run: viewOf(row, opts.pool) } };
  const moves = typeof body.moves === "number" && Number.isInteger(body.moves) && body.moves >= 0 ? body.moves : Number.POSITIVE_INFINITY;
  const before = runOf(row);
  // (A deal that doesn't parse: as start and finish answer it, never a floor 0 written over the run's.)
  if (!before.floors.length) return BROKEN;
  const after = leaveFloor(before, floorResting(before, opts.pool) ? 0 : moves, opts.pool);
  // (A counted leave always puts the floor on `lost`, whether the climb goes on or not; a free one leaves the run as it was.)
  const free = after.lost.length === before.lost.length;
  if (body.free === true && !free) return { status: 409, body: { message: TOWER_LINES.notFree, fight, run: viewOf(row, opts.pool) } };
  // (A counted leave after its item landed still uses it (Dec 5): as the finish does. A free one never does (below), but for a Dice Block
  // rolled (Dec 6, the review of #1305, M1): a rolled one is never given back, so a free leave uses it too when its own use never
  // arrived (offline, its retries stopped by a reload), or the next floor would carry it and roll again.)
  for (const item of usedOf(fight, body.used)) if (!free || item === DICE_ITEM) await useTowerItem(sql, userId, fight.id, item, now, underWay(row));
  // (A counted leave counts a Queen's Return that landed ("1 a climb"); a free one gives it back, as if the floor never began.)
  const ended = free ? after : await withQueen(sql, after, fight.id);
  const take = stmt(
    "UPDATE tower_runs SET floor = ?, met = ?, status = ?, fight = NULL, updated_at = ? WHERE id = ? AND status = 'open' AND fight = ?",
    after.floors.length,
    metOf(ended),
    after.status,
    now,
    row.id,
    row.fight,
  );
  // (A free leave is as if the floor never began (the review of #1283, finding 5): each item its landing used already (the device's call
  // as it landed) is given back, once, to land again on the replay, in the leave's own batch (leaveFreeWithItems: all or none, the
  // delta review's finding 3). No use can follow the leave: useTowerItem's `underWay`.)
  // (A Dice Block rolled is never given back by a free leave (Dec 6): its roll was seen, and a free leave and a new floor would roll it
  // again. One not rolled was never used, so it stays carried either way.)
  const giveBack = free ? (fight.items ?? []).filter((i) => i !== DICE_ITEM) : [];
  // (A counted leave ends the floor: the seal's counter moves on, in the leave's own batch, as after a result (finishTowerFloor). A free one
  // is as if it never began.)
  // (A counted leave that ends the climb (no life left) takes its tickets and items in the same batch (Dec 8: endHoldings); a free one never ends it.)
  const close = free || after.status === "open" ? [] : await endHoldings(sql, userId, row.id, now, underWay(row));
  const counted = () => [shopRoll(userId, now, underWay(row), { run: row.id, floor: after.status === "open" ? after.floors.length : 0 }), ...close, take];
  const applied = giveBack.length
    ? await leaveFreeWithItems(sql, userId, fight.id, giveBack, now, underWay(row), take)
    : free
      ? !!(await sql.first(`${take.sql} RETURNING id`, ...take.params))
      : await takeAll(sql, counted(), cond("fight IS NULL AND updated_at = ? AND met = ?", now, metOf(ended)), row.id);
  if (!applied) return { status: 409, body: { message: TOWER_LINES.notUnderWay } };
  // (A counted leave is a floor lost: fair play's boss results guard records it as one.)
  if (!free) await recordBossBattle(sql, userId, floorBattle(fight, before.floors.length, before.floors[before.floors.length - 1] ?? [], "lost", body.moves, now, await helpedBy(sql, userId, fight)), now);
  const open = after.status === "open" ? viewOf({ ...row, floor: after.floors.length, met: metOf(ended), fight: null, updated_at: now }, opts.pool) : null;
  return { status: 200, body: { stopped: free ? "free" : "lost", floor: before.floors.length, status: after.status, ...livesNow(after.status, after.lost, after.extra), run: open, squad: row.squad === 1 } };
}

/**
 * POST /api/tower/item/use {fight, item}: an item carried into the floor under way (`fight`, its id) has landed or been used (Dec 5, the
 * seal's shop, step 2; the device's word, as its result is): taken from `tower_items` once (tower-shop.ts useTowerItem, by the floor's id
 * and the item). A floor no longer under way: 409, nothing used here (its result's `used` used it). An item not carried into it: nothing
 * to use. (No `item`, an app from before v2: the floor's one item.)
 */
export async function useFloorItem(sql: Sql, userId: string, now: number, body: { fight?: unknown; item?: unknown; dice?: unknown; ply?: unknown }, opts: { kind?: TowerKind }): Promise<TowerAnswer> {
  if (typeof body.fight !== "string" || !FIGHT_ID.test(body.fight)) return { status: 400, body: { message: TOWER_LINES.bad } };
  const row = await openRow(sql, userId, opts.kind ?? "solo");
  const fight = row ? fightOf(row.fight) : null;
  if (!row || !fight || fight.id !== body.fight || fight.lobby) return { status: 409, body: { message: TOWER_LINES.notUnderWay } };
  const item = usedOf(fight, body.item === undefined ? true : [body.item])[0] ?? null;
  // (The Crystal Ball (v2, Dec 7, phase C): asked before its lines show, with the board's ply they're for. Spent once a floor, kept with that
  // ply; asked again for the same ply (a retry), the same answer; for any other, nothing: tower-shop.ts useCrystalBall.)
  if (item === CRYSTAL_BALL && body.ply !== undefined) {
    if (typeof body.ply !== "number" || !Number.isInteger(body.ply) || body.ply < 0 || body.ply > 10_000) return { status: 400, body: { message: TOWER_LINES.bad } };
    return { status: 200, body: { used: await useCrystalBall(sql, userId, fight.id, body.ply, now, underWay(row)) } };
  }
  const used = item ? await useTowerItem(sql, userId, fight.id, item, now, underWay(row)) : false;
  // (A Dice Block's roll (Dec 6): drawn again here from the floor's dice seed over what the device says could land, and a roll that
  // doesn't match is logged (the item is used either way: the device has played it; a solo floor is the device's word, as its result).)
  const dice = item === DICE_ITEM && body.dice !== undefined ? (diceMatches(diceSeed(row.seed, fight.id, "you"), body.dice) ? "ok" : "mismatch") : undefined;
  if (dice === "mismatch") console.warn(`tower: ${row.id}: floor ${fight.id}'s Dice Block roll doesn't match its seed: ${JSON.stringify(body.dice).slice(0, 300)}`);
  return { status: 200, body: { used, ...(dice ? { dice } : {}) } };
}

/**
 * A solo floor's Dice Block roll as the device sends it (`{at, can: {faces, moves}, face, move?}`) is the one its seed draws (core
 * diceDraw) on that turn over what it says could land: a device can't pick its roll (it could only hide a face, as any solo result is its
 * word).
 */
export function diceMatches(seed: number, v: unknown): boolean {
  const d = v as { at?: unknown; can?: { faces?: unknown; moves?: unknown }; face?: unknown; move?: unknown } | null;
  if (!d || typeof d !== "object" || typeof d.at !== "number" || !Number.isInteger(d.at) || d.at < 0 || d.at > 10_000) return false;
  const faces = Array.isArray(d.can?.faces) ? d.can!.faces.filter(isDiceFace) : null;
  const moves = Array.isArray(d.can?.moves) ? d.can!.moves.filter(isDiceMove) : null;
  if (!faces || !moves) return false;
  const draw = diceDraw(seed, d.at, { faces, moves });
  return !!draw && draw.face === d.face && (draw.move ?? null) === (d.move ?? null);
}

/**
 * A run dealt from `seed` up to `floor` (1 to BATTLE_TOWER.floors) as a climb winning every floor below it would be: core's newRun, then
 * finishFloor "won" floor by floor, so the deck and deal are a real climb's. No floors lost (lives full). Null if the deal stops short
 * (the pool too thin to deal a floor).
 */
export function runToFloor(seed: number, floor: number, pool: readonly string[]): TowerRun | null {
  let run = newRun(seed, pool);
  while (run.status === "open" && run.floors.length < floor && run.floors[run.floors.length - 1]?.length) run = finishFloor(run, "won", pool);
  return run.status === "open" && run.floors.length === floor && run.floors[floor - 1]?.length ? run : null;
}

/**
 * POST /api/tower/admin/floor {floor}: an admin's jump (Eric, Nov 28: "punch in a number, and whatever number is there, it goes to that
 * level"; docs/decisions/2026-11-28-tower-admin-floor.md). The admin's own open SOLO run is set to fight `floor` next, its deal that of a
 * climb from its own seed winning every floor below (runToFloor), its lives full and no floor under way; with no open solo run, one is
 * made (as newTowerRun writes one, leaving any ended run for the next new run to clear). A floor under way: refused (409), nothing set.
 * Only this row: never an unlock, a crate, XP, a party copy or anyone else's run. Its floors do show as the admin's best at once, as
 * any kept climb's do (towerBests reads the row; a jump down keeps the best it had in `peak`): admins only, pre-launch (the review of
 * #1242, finding 8). The route checks the server's admin list (towerResponse: `admin`); this function trusts its caller.
 */
export async function setTowerFloor(sql: Sql, userId: string, now: number, body: { floor?: unknown }, opts: { pool: readonly string[] }): Promise<TowerAnswer> {
  const floor = body.floor;
  if (typeof floor !== "number" || !Number.isInteger(floor) || floor < 1 || floor > BATTLE_TOWER.floors) return { status: 400, body: { message: TOWER_LINES.bad } };
  for (let attempt = 0; attempt < 3; attempt++) {
    const row = await openRow(sql, userId, "solo");
    const under = row ? fightOf(row.fight) : null;
    if (row && under) return { status: 409, body: { message: TOWER_LINES.floorUnderWay(row.floor), fight: under, run: viewOf(row, opts.pool) } };
    const seed = row ? row.seed >>> 0 : crypto.getRandomValues(new Uint32Array(1))[0]!;
    const run = runToFloor(seed, floor, opts.pool);
    if (!run) return { status: 503, body: { message: TOWER_LINES.resting } };
    const id = row?.id ?? randomHex(12);
    // (Over the run as it was read only: a start in between, and this one reads it again. A new run: the unique index keeps it one.)
    const done = row
      ? await sql.first(`UPDATE tower_runs SET floor = ?, met = ?, updated_at = ?, peak = MAX(peak, ${RUN_BEST}) WHERE id = ? AND status = 'open' AND fight IS NULL AND met = ? RETURNING id`, floor, metOf(run), now, row.id, row.met)
      : await sql
          .first(`INSERT INTO tower_runs (${RUN_COLUMNS}) VALUES (?, ?, 'solo', ?, ?, ?, NULL, NULL, NULL, 'open', ?, ?) RETURNING id`, id, userId, run.seed, floor, metOf(run), now, now)
          .catch(() => null);
    if (!done) continue;
    const saved = await sql.first<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE id = ?`, id);
    return { status: 200, body: { message: TOWER_LINES.floorNext(floor), floor, run: saved ? viewOf(saved, opts.pool) : null } };
  }
  return { status: 409, body: { message: TOWER_LINES.notUnderWay } };
}

/** Solo resting (PAUSE_SOLO): kill-switches.ts's pausedResponse, as an answer. */
const SOLO_RESTING: TowerAnswer = { status: 503, body: { message: pausedLine("solo"), paused: "solo" } };

/** What the routes need from the Worker: the kill switches, and whether test switches are on here. */
export interface TowerEnv {
  /** The bosses resting (kill switches): never dealt. */
  off: readonly string[];
  /** Solo resting (PAUSE_SOLO): no new run or floor; a floor under way still answers, finishes and stops (a match running finishes). */
  soloPaused: boolean;
  /**
   * TEST_SWITCHES is "1" here (local, e2e, staging): a win isn't held to BATTLE_TOWER.soloWinMinSeconds, nor Boingo's towers to the gaps
   * between them (BOSS_POWERS.boingoStack.minGapMs: ?power=stack brings one tower after another), only to their own time.
   */
  testSwitches: boolean;
  /**
   * Played as an admin (admin.ts playsAsAdmin): neither is their win (the 🏆 "Win this match" ends a floor on their next move:
   * Eric, Nov 20, docs/decisions/2026-11-20-admin-win-match.md). Everyone else's still is.
   */
  admin?: boolean;
  /** An admin's account (ADMIN_EMAILS), however they play: may jump to a floor (ADMIN_FLOOR). */
  staff?: boolean;
  /** Whether a party floor's match room has gone (a party copy's floor whose room never wrote its result: settleStale). */
  lobbyGone?: LobbyGone;
  /** Sign-in is set up here: only a signed-in account earns tickets (Dec 5), as XP and boss tokens. */
  signedInOnly?: boolean;
  /** The shop resting (PAUSE_SHOP): the seal's shop sells nothing (Dec 5); its card still shows. */
  shopPaused?: boolean;
}

/**
 * Whether an admin's floor under way on a device of theirs was begun as an admin (its fight's `asAdmin`); null: none under way (a party's
 * floor, its room's, isn't one). One look, asked for an admin's account only. "See the game as a player", turned on or off mid-floor, waits
 * for the next floor (docs/decisions/2026-12-30-admin-as-player.md).
 */
async function beganAsAdmin(sql: Sql, userId: string): Promise<boolean | null> {
  const rows = await sql.all<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE user_id = ? AND status = 'open' AND fight IS NOT NULL", userId);
  const fight = rows.map((r) => fightOf(r.fight)).find((f) => f && !f.lobby);
  return fight ? !!fight.asAdmin : null;
}

/** An admin's jump to a floor (setTowerFloor): admins only, by the server's own list (ADMIN_EMAILS); anyone else is answered 404. */
const ADMIN_FLOOR = "/api/tower/admin/floor";
/** The routes under /api/tower whose body is JSON (POST). */
const POSTS = new Set([
  "/api/tower/run",
  "/api/tower/end",
  "/api/tower/floor/start",
  "/api/tower/floor/finish",
  "/api/tower/stop",
  "/api/tower/farewell",
  "/api/tower/notice",
  "/api/tower/shop/visit",
  "/api/tower/shop/buy",
  "/api/tower/shop/refresh",
  "/api/tower/shop/sell",
  "/api/tower/item/use",
  ADMIN_FLOOR,
]);
/** The seal's shop's card (GET; Dec 5: tower-shop.ts). */
const SHOP = "/api/tower/shop";

/**
 * The tower's routes, for the account behind the request (api.ts, after its session: a guest's cookie as anyone's; the API's rate
 * limits and ban gate before it, index.ts). Null: not one of them.
 *   GET /api/tower → TowerState and `beaten` (the bosses beaten: boss-marks.ts)
 *   POST /api/tower/run {kind?: "solo", confirm?: true} → {run} | 409 {message, confirm, run} | 409 {message} (another floor of yours
 *     under way: TOWER_LINES.elsewhere) (a party's climb: its START, never here)
 *   POST /api/tower/end → {run: null} | 404 {message} (no open solo run) | 409 {message} (another floor of yours under way): the clerk's
 *     End run (Dec 11), the solo run ended and none started (endTowerRun)
 *   (floor/start, floor/finish and stop take `kind: "party"`: your party copy, played on alone; Nov 20.)
 *   POST /api/tower/floor/start {device?} → {fight (with the starting device's id), floor, bosses, settings, under?, resting?, run} | 404 | 409 {message, confirm} (a run that
 *     can't be played: start a new one) | 503 (the bosses resting)
 *   POST /api/tower/floor/finish {fight, outcome: "won" | "lost" | "drawn"} → {outcome, floor, status, lives, lost, run, best} (the same
 *     answer for the last result taken, sent again) | 409 {message, run, best, fight?} (read the run again) | 409 {message, confirm}
 *   POST /api/tower/stop {fight?, moves?} → {stopped: "between" | "free" | "lost", run, status?, lives?, lost?, …} | 409
 *   POST /api/tower/admin/floor {floor} → {message, floor, run} | 400 | 404 (not an admin) | 409 {message, fight, run} (a floor under way)
 *   POST /api/tower/farewell {boss} → {farewell} (seenFarewell)
 *   POST /api/tower/notice → {notice: false} (the squad heads-up's "Don't show this again": towerNoticeOff)
 *   GET /api/tower/shop → the seal's card (Dec 5; tower-shop.ts towerShopState: your tickets, the items you carry, the counter)
 *   POST /api/tower/shop/visit → the card, and `start: {earned, total}` when this visit paid a climb's start tickets (Dec 8: payStartTickets)
 *   POST /api/tower/shop/buy {item, roll, draw, request, party?} → {bought, message, shop} (its spot dealt a new item) | 400 | 409 {message, shop} | 503 (PAUSE_SHOP)
 *   POST /api/tower/shop/refresh {roll, party?} → {shop} | 400 | 409 {message, shop} | 503 (v2, Dec 7: the visit's free refresh)
 *   POST /api/tower/shop/sell {item, request, party?} → {sold, message, shop} | 400 | 409 {message, shop} | 503 (v2: the seal pays half; Dec 8: in a climb)
 *   POST /api/tower/item/use {fight, item, kind?} → {used: true} | 409 {message} (the floor isn't under way: its result's `used` covers it)
 *   (floor/finish and stop take `used: [item ids]`: the floor's items that landed or were used. Dec 5, the seal's shop, step 2; v2.)
 */
export async function towerResponse(request: Request, sql: Sql, userId: string, env: TowerEnv, now: number): Promise<Response | null> {
  const path = new URL(request.url).pathname;
  if (path !== "/api/tower" && path !== SHOP && !POSTS.has(path)) return null;
  // (A boss of his own floors (the Stranger) while he's admins first: an admin's climb meets him (`admin`); where TEST_SWITCHES is on,
  // anyone's (core towerPool's `unfinished`).)
  // (A floor of an admin's under way keeps the way it began: beganAsAdmin.)
  const admin = env.staff || env.admin ? ((await beganAsAdmin(sql, userId)) ?? !!env.admin) : false;
  const pool = towerPool(env.off, undefined, { unfinished: env.testSwitches, admin });
  const answer = (a: TowerAnswer) => json(a.body, a.status);
  // (With the bosses beaten, for the boss tiles' marks: boss-marks.ts, Dec 3.)
  if (path === "/api/tower") {
    if (request.method !== "GET") return null;
    const reads = readTogether(sql);
    const [state, beaten] = await Promise.all([towerState(reads, userId, pool), bossMarks(reads, userId)]);
    return json({ ...state, beaten });
  }
  // (The seal's shop, Dec 5: an item's `unlockAfter` reads your best floor, solo or squad, the higher.)
  const best = async () => Math.max(...Object.values(await towerBests(sql, userId)));
  // (While the shop rests (PAUSE_SHOP) its card still shows, every Buy greyed with why: `paused`. The review of #1276, m4.)
  if (path === SHOP) {
    if (request.method !== "GET") return null;
    const crate = await towerCrateWon(sql, userId);
    return json({ ...(await towerShopState(sql, userId, await best())), ...(env.shopPaused ? { paused: true } : {}), ...(crate ? { crate } : {}) });
  }
  if (request.method !== "POST") return null;
  if (path === ADMIN_FLOOR) {
    if (!env.staff) return json({ message: "Not found" }, 404);
    const body = ((await request.json().catch(() => null)) ?? {}) as { floor?: unknown };
    return answer(await setTowerFloor(sql, userId, now, body, { pool }));
  }
  const b = ((await request.json().catch(() => null)) ?? {}) as { kind?: unknown; confirm?: unknown; fight?: unknown; outcome?: unknown; moves?: unknown; free?: unknown; device?: unknown; boss?: unknown; item?: unknown; roll?: unknown; draw?: unknown; request?: unknown; ply?: unknown; bestMoves?: unknown; party?: unknown };
  if (path === "/api/tower/farewell") return json(await seenFarewell(sql, userId, b.boss, now));
  if (path === "/api/tower/notice") return (await towerNoticeOff(sql, userId), json({ notice: false }));
  const shopOpts = async () => ({ best: await best(), ...(env.shopPaused ? { paused: true } : {}) });
  // (His page opening: a climb's start tickets first (paid while the shop rests too, as a floor's are), then the card with them in it.)
  if (path === "/api/tower/shop/visit") {
    const start = await payStartTickets(sql, userId, now, env.signedInOnly ? { signedInOnly: true } : {});
    return json({ ...(await towerShopState(sql, userId, await best())), ...(env.shopPaused ? { paused: true } : {}), ...(start ? { start } : {}) });
  }
  if (path === "/api/tower/shop/buy") return answer(await buyTowerItem(sql, userId, now, b, await shopOpts()));
  if (path === "/api/tower/shop/refresh") return answer(await refreshTowerShop(sql, userId, now, b, await shopOpts()));
  if (path === "/api/tower/shop/sell") return answer(await sellTowerItem(sql, userId, now, b, await shopOpts()));
  if (b.kind !== undefined && b.kind !== "solo" && b.kind !== "party") return json({ message: TOWER_LINES.bad }, 400);
  const kind: TowerKind = b.kind === "party" ? "party" : "solo";
  if (path === "/api/tower/run") return kind === "party" ? json({ message: TOWER_LINES.partyStart }, 400) : answer(env.soloPaused ? SOLO_RESTING : await newTowerRun(sql, userId, now, { confirm: b.confirm === true, pool, ...(env.lobbyGone ? { lobbyGone: env.lobbyGone } : {}) }));
  // (The clerk's End run, Dec 11: the solo run ends and nothing starts; even while solo rests, as ending frees what it holds.)
  if (path === "/api/tower/end") return kind === "party" ? json({ message: TOWER_LINES.bad }, 400) : answer(await endTowerRun(sql, userId, now, env.lobbyGone ? { lobbyGone: env.lobbyGone } : {}));
  if (path === "/api/tower/item/use") return answer(await useFloorItem(sql, userId, now, b, { kind }));
  if (path === "/api/tower/floor/start") return answer(await startTowerFloor(sql, userId, now, { pool, paused: env.soloPaused, device: b.device, kind, asAdmin: admin, ...(env.lobbyGone ? { lobbyGone: env.lobbyGone } : {}) }));
  if (path === "/api/tower/floor/finish")
    return answer(await finishTowerFloor(sql, userId, now, b, { pool, ...(env.testSwitches || admin ? { minWinMs: 0, stackGapMs: [0, 0] as const } : { minWinMs: BATTLE_TOWER.soloWinMinSeconds * 1000 }), kind, ...(env.signedInOnly ? { signedInOnly: true } : {}) }));
  return answer(await stopTower(sql, userId, now, b, { pool, kind }));
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

/** The last result taken, for the download: its outcome and floor (not the floor's id, the game's own). */
function lastResult(text: string | null) {
  const l = parsed(text);
  return l ? { outcome: l.outcome, floor: l.floor } : null;
}

/** The account's part of "Download my data": its climbs (each one's floors met, never the seed or the deck still to deal), bests and unlocks. */
export async function towerDownload(sql: Sql, userId: string): Promise<{ runs: unknown[]; best: unknown[]; bests: unknown; unlocked: unknown[]; farewellSeen: unknown[] }> {
  const rows = await sql.all<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE user_id = ? ORDER BY started_at, id`, userId);
  // (`boss_unlocks` keeps both: the bosses unlocked, and each farewell seen as its `farewell:<boss>` row (seenFarewell), listed apart.)
  const marks = await sql.all<{ boss: string; at: number }>("SELECT boss, at FROM boss_unlocks WHERE user_id = ? ORDER BY boss", userId);
  return {
    runs: rows.map((r) => ({
      kind: r.kind,
      floor: r.floor,
      status: r.status,
      floors: runOf(r).floors,
      // (The floors lost, Nov 20: each one cost a life.)
      lost: runOf(r).lost,
      // (The lives bought for it (Extra Life, v2) and the Queen's Returns that landed on it: the review of #1318, m6 and m1.)
      extra: runOf(r).extra ?? 0,
      queens: runOf(r).queens ?? 0,
      // (A party copy: how many climbed it, never who: the others' accounts are theirs.)
      ...(r.kind === "party" ? { climbers: membersOf(r.members)?.uids.length ?? null, alone: !!membersOf(r.members)?.alone } : {}),
      // (Dec 4: a squad climb, and the highest floor it won before floors were taken back.)
      squad: r.squad === 1,
      peak: r.peak,
      last_result: lastResult(r.last),
      fight_at: fightOf(r.fight)?.startedAt ?? null,
      started_at: r.started_at,
      updated_at: r.updated_at,
    })),
    best: await sql.all("SELECT kind, floor, at FROM tower_best WHERE user_id = ? ORDER BY kind", userId),
    // (The bests as shown, Dec 4: the stored ones and the climbs kept, by solo and squad: towerBests.)
    bests: await towerBests(sql, userId).then((b) => ({ solo: b.solo, squad: b.party })),
    unlocked: marks.filter((m) => !m.boss.startsWith(FAREWELL)),
    farewellSeen: marks.filter((m) => m.boss.startsWith(FAREWELL)).map((m) => ({ boss: m.boss.slice(FAREWELL.length), at: m.at })),
  };
}

/**
 * Deleting the account: its climbs, bests and unlocks go, and its id goes from the others' party copies (`members`: a run it climbed with them
 * no longer names it; Nov 20).
 */
export const towerDeletes = (userId: string): Stmt[] => [
  ...["tower_runs", "tower_best", "boss_unlocks"].map((t) => stmt(`DELETE FROM ${t} WHERE user_id = ?`, userId)),
  stmt(
    `UPDATE tower_runs SET members = json_set(members, '$.uids', json((SELECT json_group_array(value) FROM json_each(tower_runs.members, '$.uids') WHERE value <> ?)))
     WHERE kind = 'party' AND instr(members, ?) > 0 AND json_valid(members)`,
    userId,
    JSON.stringify(userId),
  ),
];

// ---------------- A party's climb (Nov 20; docs/decisions/2026-11-20-tower-party.md) ----------------

/**
 * What a party's START does, from its people's copies now: their run on together from the party's floor (`back`: each copy above it,
 * played on alone, and its floor now: it goes back), or a new one (`ends`: the open copies it replaces).
 */
export type PartyPlan =
  | { kind: "continue"; run: string; floor: number; back: { uid: string; floor: number }[] }
  | { kind: "new"; ends: { uid: string; floor: number }[] }
  | { kind: "host"; uid: string; floor: number; turns: boolean };

/**
 * What a party's START does (Eric, Nov 20: "how can they all team up again later from the same starting spot?"): when its people (two
 * or more) each hold an open copy of one run, and every one of them climbed it (each copy's `members`: nobody new joins a run already
 * climbed), they go on with it together, from the lowest floor any of them reached with the party (each copy's `party`: the director's
 * call, nobody is carried up a floor they didn't win with the party; floors won alone never count: the review of #835, finding 1), the
 * copies above it going back to it (`back`, each asked first). Anything else is a new run from floor 1, for everyone: `ends` names each open party copy it would
 * replace (each asked first: Eric, "starting a new party run with another party asks first").
 */
export function partyPlan(uids: readonly string[], copies: ReadonlyMap<string, Pick<RunRow, "floor" | "members">>): PartyPlan {
  const held = uids.map((u) => ({ uid: u, row: copies.get(u), m: membersOf(copies.get(u)?.members ?? null) }));
  const ends = held.flatMap((h) => (h.row ? [{ uid: h.uid, floor: h.row.floor }] : []));
  // (One person and their bots climb on as a party too: Dec 4. Bots hold no copy, so they're never in `uids`.)
  if (!uids.length || held.some((h) => !h.m)) return { kind: "new", ends };
  const run = held[0]!.m!.run;
  const same = held.every((h) => h.m!.run === run && uids.every((u) => h.m!.uids.includes(u)));
  if (!same) return { kind: "new", ends };
  const floor = Math.min(...held.map((h) => partyFloorOf(h.row!, h.m!)));
  return { kind: "continue", run, floor, back: held.flatMap((h) => (h.row!.floor > floor ? [{ uid: h.uid, floor: h.row!.floor }] : [])) };
}

/** A party floor ready to begin: the plan, its run as the floor starts (its deal; the floor to fight its last), and what the commit checks. */
export interface PartyFloorPrep {
  plan: PartyPlan;
  uids: string[];
  run: TowerRun;
  /** The party copies' `members` (null for a host's solo climb: Dec 4). */
  members: PartyMembers | null;
  /** The copies as read (by account): the commit writes over them only while they're still so (a host's plan: their solo climb). */
  copies: Map<string, RunRow>;
  /** The floor's match room's settings (towerPartySettings), its number and its bosses in turn order. */
  settings: Partial<Settings>;
  floor: number;
  bosses: string[];
}

/**
 * Why a party floor can't begin now: `busy`, the account whose copy has a floor under way (`party`: a party floor its room hasn't
 * written yet; else one they play alone); `gone`, a member whose account has been deleted (no copy for it: the review of #835, finding
 * 5); `resting`, the tower's bosses resting; else a run that can't be played.
 */
export type PartyRefusal = { busy: string; party: boolean } | { gone: string } | { resting: true } | { broken: true };

/** The open party copies of these accounts, by account. */
async function partyCopies(sql: Sql, uids: readonly string[]): Promise<Map<string, RunRow>> {
  if (!uids.length) return new Map();
  const found = await sql.all<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE kind = 'party' AND status = 'open' AND user_id IN (${uids.map(() => "?").join(", ")})`, ...uids);
  return new Map(found.map((r) => [r.user_id, r]));
}

/**
 * A party's START, its first half (the party's Durable Object, squads-do.ts): reads its people's copies (`uids`: each a member's account,
 * in seat order), lets go any whose party floor's room has gone without a result (settleStale), and works out the plan (partyPlan) and
 * the floor: the lowest copy's run on, or a new run from the server's seed. Refused while a copy's floor is under way.
 */
export async function preparePartyFloor(sql: Sql, uids: readonly string[], now: number, opts: { pool: readonly string[]; lobbyGone?: LobbyGone; seed?: number; host?: string | null }): Promise<{ ok: true; prep: PartyFloorPrep } | ({ ok: false } & PartyRefusal)> {
  const read = await partyFloorRead(sql, uids, now, opts);
  if (!read.ok) return read;
  // (Each member's carried item goes into the room (Dec 5, the seal's shop, step 2: "a party member's item is their own"), in seat order;
  // the room uses each one as it lands: LobbyCore.takeItemUses, tower-shop.ts useTowerItem.)
  // (A Dice Block with its dice seed, from the run's seed, a draw of this START's own and its holder: the room draws each roll from it,
  // chess tower-dice.ts. Never from the floor's number alone (the review of #1305, m2): a floor left free and dealt again would roll the
  // same on the same turn, so a member would learn which turn gives which face.)
  const deal = randomHex(9);
  // (A member with a floor under way elsewhere carries nothing in (`idle`; the delta review of #1316, n2): their items are in that floor.)
  // (A new run's members whose copies it ends carry nothing in either (the delta review of #1335, I1): the commit's batch that begins this
  // floor takes their tickets and items (endHoldings), so none of what they hold now reaches the new climb.)
  // (A held Queen's Return is off a floor of a climb that has had one ("1 a climb"; the review of #1318, m1): in the room, never landing.)
  const plan = read.prep.plan;
  const carriers = plan.kind === "new" ? read.prep.uids.filter((u) => !plan.ends.some((e) => e.uid === u)) : read.prep.uids;
  const items = offOnClimb(read.prep.run, await carriedItems(sql, carriers, { idle: true })).map((i) => (i.item === DICE_ITEM ? { ...i, seed: diceSeed(read.prep.run.seed, `party-${read.prep.floor}-${deal}`, i.holder) } : i));
  return items.length ? { ok: true, prep: { ...read.prep, settings: { ...read.prep.settings, towerItems: items } } } : read;
}

/** preparePartyFloor's plan and floor, before the members' items. */
async function partyFloorRead(sql: Sql, uids: readonly string[], now: number, opts: { pool: readonly string[]; lobbyGone?: LobbyGone; seed?: number; host?: string | null }): Promise<{ ok: true; prep: PartyFloorPrep } | ({ ok: false } & PartyRefusal)> {
  // (A seat whose account has been deleted since (its socket still open): no copy is made for it, nor its id written into the others'.)
  const known = uids.length ? await sql.all<{ id: string }>(`SELECT id FROM users WHERE id IN (${uids.map(() => "?").join(", ")})`, ...uids) : [];
  const gone = uids.find((u) => !known.some((k) => k.id === u));
  if (gone) return { ok: false, gone };
  let copies = await partyCopies(sql, uids);
  // (In seat order: the first member whose floor is under way is the one named.)
  for (const uid of uids) {
    const row = copies.get(uid);
    const f = row ? fightOf(row.fight) : null;
    if (!row || !f) continue;
    if (await settleStale(sql, row, f, now, opts.lobbyGone)) {
      copies = await partyCopies(sql, uids);
      if (!fightOf(copies.get(uid)?.fight ?? null)) continue;
    }
    return { ok: false, busy: uid, party: !!f.lobby };
  }
  const plan = partyPlan(uids, copies);
  // (Not a run's own members climbing on: the party plays its leader's solo climb, when they have one open (Dec 4: hostFloor).)
  if (plan.kind !== "continue" && opts.host && uids.includes(opts.host)) {
    const hosted = await hostFloor(sql, opts.host, uids, now, opts);
    if (hosted) return hosted;
  }
  let run: TowerRun;
  let members: PartyMembers;
  if (plan.kind === "continue") {
    // (The run's deal on the party's floor: from a copy on that floor, or from one played alone past it, its deal there as kept.)
    const base = uids
      .map((u) => copies.get(u)!)
      .map((r) => {
        const m = membersOf(r.members)!;
        return r.floor === plan.floor ? { r, met: r.met } : m.party === plan.floor && m.partyMet ? { r, met: m.partyMet } : null;
      })
      .find((x) => x !== null);
    const dealt = base ? runOf({ ...base.r, met: base.met }) : null;
    if (!base || !dealt || dealt.floors.length !== plan.floor) return { ok: false, broken: true };
    // (One life count for the party (Nov 20): the fewest any of its copies holds, each copy's floors lost below its OWN party floor (a
    // member who left a floor of it after the party's 2nd move spent one their party didn't), so nobody is given back a life they spent,
    // as nobody is carried up a floor. That's the floors lost with the party, in its rooms, kept even when the plan goes back below them
    // (one member's free leave kept their copy on a floor another lost in the room: the review of #839, finding 1); the floors lost alone,
    // all at or above the copy's party floor (a floor alone never moves `party`), go with the floors won there.)
    const lost = uids
      .map((u) => {
        const c = copies.get(u)!;
        return runOf(c).lost.filter((f) => f < partyFloorOf(c, membersOf(c.members)!));
      })
      .reduce((most, l) => (l.length > most.length ? l : most), dealt.lost);
    const before: TowerRun = { ...dealt, lost };
    const started = startFloor(before, opts.pool);
    if (!started || !started.run.floors[before.floors.length - 1]?.length) return { ok: false, resting: true };
    run = started.run;
    members = { run: plan.run, uids: membersOf(base.r.members)!.uids };
  } else {
    const fresh = newRun(opts.seed ?? crypto.getRandomValues(new Uint32Array(1))[0]!, opts.pool);
    if (!fresh.floors[0]?.length) return { ok: false, resting: true };
    run = startFloor(fresh, opts.pool)?.run ?? fresh;
    members = { run: randomHex(9), uids: [...uids] };
  }
  const floor = run.floors.length;
  // (The floor the party begins: its own, on every copy.)
  members.party = floor;
  return { ok: true, prep: { plan, uids: [...uids], run, members, copies, settings: partyFloorSettings(run), floor, bosses: [...(run.floors[floor - 1] ?? [])] } };
}

/**
 * A party floor's match room's settings (towerPartySettings: the party rule, ties to the engine's best, the floor's bosses at its
 * strength), and its bots' level the floor's (Dec 4: an admin's bots play about as strong as the floor's bosses; botStrength).
 */
const partyFloorSettings = (run: TowerRun): Partial<Settings> => {
  const floor = run.floors.length;
  return { ...towerPartySettings(floorSettings(run)), botLevel: floorStrength(floor, run.floors[floor - 1]?.length || floorBossCount(floor)).rating };
};

/**
 * A party playing its leader's solo climb (Eric, Dec 4: "You could play 20 levels by yourself and then invite a friend for one game and then
 * do 10 more by yourself"; docs/decisions/2026-12-04-tower-squad-climbs.md): the host's open solo run, its floor dealt as its start would
 * deal it now. The host's save is the climb: nobody else's copy or run is touched, and bots hold none. `turns`: the floor is after
 * BATTLE_TOWER.soloFloors and the climb still solo, so this START makes it a squad climb (commitPartyFloor). Null: no open solo climb
 * (the plan is as before). Refused while one of its floors is under way (one whose room has gone without a result let go first).
 */
async function hostFloor(sql: Sql, host: string, uids: readonly string[], now: number, opts: { pool: readonly string[]; lobbyGone?: LobbyGone }): Promise<{ ok: true; prep: PartyFloorPrep } | ({ ok: false } & PartyRefusal) | null> {
  let row = await openRow(sql, host, "solo");
  const f = row ? fightOf(row.fight) : null;
  if (row && f && (await settleStale(sql, row, f, now, opts.lobbyGone))) row = await openRow(sql, host, "solo");
  if (!row) return null;
  const under = fightOf(row.fight);
  if (under) return { ok: false, busy: host, party: !!under.lobby };
  const before = runOf(row);
  if (!before.floors.length) return { ok: false, broken: true };
  const started = startFloor(before, opts.pool);
  const floor = before.floors.length;
  if (!started || !started.run.floors[floor - 1]?.length) return { ok: false, resting: true };
  const turns = floor > BATTLE_TOWER.soloFloors && row.squad !== 1;
  return {
    ok: true,
    prep: { plan: { kind: "host", uid: host, floor, turns }, uids: [...uids], run: started.run, members: null, copies: new Map([[host, row]]), settings: partyFloorSettings(started.run), floor, bosses: [...(started.run.floors[floor - 1] ?? [])] },
  };
}

/**
 * A party's START, its second half: the floor begins on every member's copy at once (`fight`: its id and match room), in one batch, all
 * or nothing. A new run: each member's party copies go (an open one only if they agreed to end it, `ended`: the plan's `ends`) and a
 * copy each comes in (the unique index refuses a copy beside an open one nobody agreed to end). Their run on: every copy set to the
 * floor's run (the lowest copy's), but only while every copy is still as read (the first statement checks them all; the others follow
 * it). False: something changed since the plan (read it again).
 */
export async function commitPartyFloor(sql: Sql, prep: PartyFloorPrep, fight: Fight, now: number, ended: ReadonlySet<string>): Promise<boolean> {
  const fightText = JSON.stringify(fight);
  const met = metOf(prep.run);
  const floor = prep.run.floors.length;
  // (Dec 4: a floor after BATTLE_TOWER.soloFloors begun with others (a party is always two or more seats, bots counted) makes the climb
  // a squad climb, for good, on every copy it begins on.)
  const squad = floor > BATTLE_TOWER.soloFloors ? 1 : 0;
  // (Every member whose items went in still has no floor under way elsewhere (the delta review of #1316, n2): one begun since the plan
  // was read holds the same items, so the START is read again. Checked in the first statement, before any copy is written.)
  // (And each item listed for the room still held by its holder (the delta re-review of #1335, nit 2): a carrier's start-over while the room
  // was made took theirs (endHoldings), so the room would list what they no longer hold.)
  const listed = prep.settings.towerItems ?? [];
  const holders = [...new Set(listed.map((i) => i.holder))];
  const idle = cond(
    [...holders.map(() => `NOT ${floorUnderWaySql("?")}`), ...listed.map(() => "EXISTS (SELECT 1 FROM tower_items WHERE user_id = ? AND item = ? AND n > 0)")].join(" AND ") || "1",
    ...holders.flatMap((h) => [h, h]),
    ...listed.flatMap((i) => [i.holder, i.item]),
  );
  if (prep.plan.kind === "host") {
    // (The host's solo climb, only while it's still as read: its floor, deal and nothing under way. Everyone else in the room on its fight
    // (`with`: the review of #1316, M1 and m3), as the one row the floor is written on.)
    const row = prep.copies.get(prep.plan.uid);
    if (!row) return false;
    const host = prep.plan.uid;
    const guests = prep.uids.filter((u) => u !== host);
    return !!(await sql.first(
      `UPDATE tower_runs SET met = ?, fight = ?, squad = MAX(squad, ?), updated_at = ? WHERE id = ? AND kind = 'solo' AND status = 'open' AND fight IS NULL AND met = ? AND floor = ? AND ${idle.sql} RETURNING id`,
      met,
      guests.length ? JSON.stringify({ ...fight, with: guests }) : fightText,
      squad,
      now,
      row.id,
      row.met,
      row.floor,
      ...idle.params,
    ));
  }
  const members = membersText(prep.members!);
  if (prep.plan.kind === "new") {
    // (Only the open copy read for each member who agreed to end it (`ended`): one begun since stays, so the unique index refuses the batch
    // and the START is read again. Each copy it ends takes its member's tickets and items first, in the same batch (Dec 8: endHoldings).)
    const ends = (u: string) => (ended.has(u) ? (prep.copies.get(u)?.id ?? null) : null);
    const closes = await Promise.all(
      prep.uids.map((u) => {
        const id = ends(u);
        return id ? endHoldings(sql, u, id, now, cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND status = 'open' AND fight IS NULL)", id)) : [];
      }),
    );
    const gone = (u: string): [string, unknown[]] => ["user_id = ? AND kind = 'party' AND (status <> 'open' OR (fight IS NULL AND id = ?))", [u, ends(u)]];
    const statements = [
      ...closes.flat(),
      // (Each copy that goes counts for its best first: towerFold.)
      ...prep.uids.flatMap((u) => {
        const [where, params] = gone(u);
        return [towerFold(where, ...params), stmt(`DELETE FROM tower_runs WHERE ${where}`, ...params)];
      }),
      // (Each copy only for an account still there: one deleted since the plan was read makes its user_id NULL, which the table
      // refuses, so the whole batch is refused and nobody's copy changes: the review of #835, finding 5.)
      // (The first also only while the members whose items went in are idle (`idle`, before any copy of this floor is in): else NULL too.)
      ...prep.uids.map((u, k) =>
        stmt(
          `INSERT INTO tower_runs (${RUN_COLUMNS}) VALUES (?, (SELECT id FROM users WHERE id = ?${k ? "" : ` AND ${idle.sql}`}), 'party', ?, ?, ?, ?, ?, NULL, 'open', ?, ?)`,
          randomHex(12),
          u,
          ...(k ? [] : idle.params),
          prep.run.seed,
          floor,
          met,
          members,
          fightText,
          now,
          now,
        ),
      ),
    ];
    try {
      await sql.batch(statements);
      return true;
    } catch (e) {
      console.log(`tower: a party's new run refused (${String(e)})`);
      return false;
    }
  }
  const rows = prep.uids.map((u) => prep.copies.get(u)).filter((r): r is RunRow => !!r);
  if (rows.length !== prep.uids.length) return false;
  const [first, ...rest] = rows;
  const asRead = rows.map(() => "(id = ? AND met = ? AND floor = ? AND members IS ?)").join(" OR ");
  // (A copy going back keeps what it won above the party's floor (`peak`: "your best floors stay"); the squad mark only ever set. SQLite
  // reads the row's old values on the right of SET, so `peak` takes the best before the floors go back.)
  const set = `floor = ?, met = ?, members = ?, fight = ?, updated_at = ?, peak = MAX(peak, ${RUN_BEST}), squad = MAX(squad, ?)`;
  await sql.batch([
    stmt(
      `UPDATE tower_runs SET ${set} WHERE id = ? AND (SELECT COUNT(*) FROM tower_runs WHERE kind = 'party' AND status = 'open' AND fight IS NULL AND (${asRead})) = ? AND ${idle.sql}`,
      floor,
      met,
      members,
      fightText,
      now,
      squad,
      first!.id,
      ...rows.flatMap((r) => [r.id, r.met, r.floor, r.members]),
      rows.length,
      ...idle.params,
    ),
    ...rest.map((r) => stmt(`UPDATE tower_runs SET ${set} WHERE id = ? AND EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND fight = ?)`, floor, met, members, fightText, now, squad, r.id, first!.id, fightText)),
  ]);
  return (await sql.first<{ fight: string | null }>("SELECT fight FROM tower_runs WHERE id = ?", first!.id))?.fight === fightText;
}

/** A party floor's end for one member's copy, as its match room counted it (lobby.ts's type). */
export type { PartyFloorEnd };

/**
 * A party floor's result, written to one member's copy by its match room (lobby-do.ts; never a device): only while that copy's floor
 * under way is this one (`fight`, its id), so writing it again (the room's retry) changes nothing. The party's win, loss or draw
 * (finishFloor: a win deals the next floor, the party best rising and a floor of a boss's own unlocking him (unlockStmts); a loss or
 * draw spends a life and deals it too, or with none left
 * ends the run: Nov 20), or their leave mid-floor (leaveFloor: free before the party's 2nd move, else a loss: Boss Battle's party
 * rule, and solo's). A win on a crate floor (TOWER_PARTY.crateFloors) pays its crate first
 * (`crate`: once an account, the ledger's key), so a retry after a failure pays it at most once and never loses it; every win pays its
 * tickets first the same way (`tickets`: tower-shop.ts payTickets, once by the floor's id and account; Dec 5).
 */
export async function partyFloorWrite(
  sql: Sql,
  now: number,
  fightId: string,
  end: PartyFloorEnd,
  opts: { pool: readonly string[]; crate?: (uid: string, floor: number) => Promise<unknown>; tickets?: (uid: string, fight: string, floor: number, best?: number, stack?: number[], won?: boolean) => Promise<unknown> },
): Promise<void> {
  // (The member's climb this floor is under way on: their party copy, or (Dec 4) the host's solo climb the party plays. Someone in a host's
  // party holds nothing of it: nothing is written for them.)
  const open = await sql.all<RunRow>(`SELECT ${READ_COLUMNS} FROM tower_runs WHERE user_id = ? AND status = 'open'`, end.uid);
  const row = open.find((r) => fightOf(r.fight)?.id === fightId) ?? null;
  const fight = row ? fightOf(row.fight) : null;
  if (!row || !fight || fight.id !== fightId) return guestEnd(sql, now, fightId, end);
  const before = runOf(row);
  const floor = before.floors.length;
  if (!floor) {
    await sql.run("UPDATE tower_runs SET fight = NULL, updated_at = ? WHERE id = ? AND fight = ?", now, row.id, row.fight);
    return;
  }
  const left = end.outcome === "left" ? leaveFloor(before, end.moves, opts.pool) : finishFloor(before, end.outcome, opts.pool);
  // (The floor has ended for this member, unless they left it free (as if it never began). Ended: a Queen's Return that landed on it,
  // anyone's, counts on the climb ("1 a climb"; the review of #1318, m1).)
  const ended = end.outcome !== "left" || left.lost.length > before.lost.length;
  const after = ended ? await withQueen(sql, left, fightId) : left;
  const won = end.outcome === "won";
  // (A crate only on a party copy, whose floors were all climbed in its rooms: a host's solo climb got there on its device's word, Dec 4.)
  // (Paid now, not on an earlier climb: noted in `last`, so the end screen names it; towerCrateWon.)
  const crate = won && row.kind === "party" && TOWER_PARTY.crateFloors.includes(floor) && opts.crate ? (await opts.crate(end.uid, floor)) === "applied" : false;
  // (And the floor's tickets (Dec 5: "a party member earns their own"), first too, for the same reason: once, by the floor's id. Only to whose
  // climb this floor is on: each copy's holder, or a host's climb's host; someone in a host's party holds no climb of it, as no crate or best.)
  // (With their best moves on it, by the room's count: v2, Dec 7, phase C.)
  // (Boingo's towers on it (Dec 14): their tickets on any end but a leave, in the same op, so they pay once with the floor's.)
  const stack = "stack" in end && (before.floors[floor - 1] ?? []).includes("clown") ? (end.stack ?? []) : [];
  if ((won || stackTickets(stack) > 0) && opts.tickets) await opts.tickets(end.uid, fightId, floor, "best" in end ? end.best : undefined, stack, won);
  const m = membersOf(row.members);
  // (Ended: the seal's counter moves on (v2, Dec 7), in the write's own batch, only while the copy's floor is still this one, so the room's
  // retry never moves it twice. A host's climb: everyone else in its room (`with`) too, by the host's end, each only while their account is
  // there (the review of #1316, m3). Left free: the items of theirs it used are given back, first in the same batch (giveBackFree; the review
  // of #1318, m2), as a solo free leave's are.)
  const still = cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND fight = ?)", row.id, row.fight);
  const guests = row.kind === "solo" ? (fight.with ?? []).filter((u) => u !== end.uid) : [];
  // (The climb ends here (out, or the top): its holder's tickets and items go, after the floor's pay above and before the write, in its
  // batch (Dec 8: endHoldings). A host's guests hold no climb of it, so theirs stay.)
  const close = after.status === "open" ? [] : await endHoldings(sql, end.uid, row.id, now, still);
  await sql.batch([
    ...(ended ? [] : await giveBackFree(sql, end.uid, fightId, now, still)),
    ...(ended
      ? [
          shopRoll(end.uid, now, still, { run: row.id, floor: after.status === "open" ? after.floors.length : 0 }),
          ...guests.map((u) => shopRoll(u, now, cond(`${still.sql} AND EXISTS (SELECT 1 FROM users WHERE id = ?)`, ...still.params, u))),
        ]
      : []),
    ...close,
    stmt(
      // (A floor after BATTLE_TOWER.soloFloors played in the room is a floor played with others: the climb is squad, as its START made it.)
      "UPDATE tower_runs SET floor = ?, met = ?, members = ?, status = ?, fight = NULL, last = ?, updated_at = ?, squad = MAX(squad, ?), peak = MAX(peak, ?) WHERE id = ? AND fight = ?",
      after.floors.length,
      metOf(after),
      // (The party's floor now: the floor after, the party's own (PartyMembers.party); played alone no more.)
      m ? membersText({ run: m.run, uids: m.uids, party: after.floors.length }) : row.members,
      after.status,
      JSON.stringify({ id: fightId, outcome: end.outcome, floor, status: after.status, ...(after.lost.length ? { lost: after.lost } : {}), party: true, ...(crate ? { crate: XP.rewardCrate } : {}) }),
      now,
      floor > BATTLE_TOWER.soloFloors ? 1 : 0,
      // (A win: the climb's kept best at least this floor, Dec 4; finishTowerFloor says why.)
      won ? Math.min(floor, BATTLE_TOWER.floors) : 0,
      row.id,
      row.fight,
    ),
    // (And a won floor's unlocks, for this member: the floor's bosses as the party met them. Nov 27. Its best is worked out as it's read: towerBests.)
    ...(won ? unlockStmts(end.uid, floor, before.floors[floor - 1] ?? [], now) : []),
  ]);
}

/**
 * A guest's end on a host's party floor (the delta review of #1316, n1): they hold no climb of it, so nothing of theirs is written, but
 * they come off the host's fight's `with` now, so their sale and their own floors wait no longer for the host's end. Their counter moves
 * here if the floor counts for them (an end with the party, or a leave from the party's 2nd move: core leaveFloor's rule), never at the
 * host's end (they're off `with` by then); a free leave moves it never. Guarded by the fight as read, so the room's retry changes
 * nothing. Not on the host's fight (its end written first, or a floor of someone else's): nothing, except that a free leave still gives
 * back the items of theirs the floor used (the delta review of #1318, m-a: an admit who never came, whose start item was used as the floor
 * began, or a guest who left free after the host did, is written after the host's end has cleared the fight).
 */
async function guestEnd(sql: Sql, now: number, fightId: string, end: PartyFloorEnd): Promise<void> {
  const host = await sql.first<{ id: string; fight: string }>(
    `SELECT r.id, r.fight FROM tower_runs r WHERE ${guestsOn("r.")} AND (CASE WHEN json_valid(r.fight) THEN json_extract(r.fight, '$.id') END) = ?
       AND EXISTS (SELECT 1 FROM json_each(CASE WHEN json_valid(r.fight) THEN r.fight ELSE '{}' END, '$.with') w WHERE w.value = ?)`,
    fightId,
    end.uid,
  );
  const counts = end.outcome !== "left" || end.moves >= BATTLE_TOWER.leaveFreeBefore;
  if (!host) {
    // (No give-back yet is all that must hold, and each one's op id (`tower-back:<fight>:<ledger id>:<item>`) keeps it so: a retry, or an
    // end already written on a party copy (partyFloorWrite), gives nothing twice. Every use of theirs on the floor is written before their
    // end (writeTowerEnds' usesOwed).)
    if (!counts) await sql.batch(await giveBackFree(sql, end.uid, fightId, now, cond("1")));
    return;
  }
  const raw = JSON.parse(host.fight) as Record<string, unknown>;
  const rest = (Array.isArray(raw.with) ? raw.with : []).filter((u) => u !== end.uid);
  const { with: _, ...bare } = raw;
  const still = cond("EXISTS (SELECT 1 FROM tower_runs WHERE id = ? AND fight = ?)", host.id, host.fight);
  await sql.batch([
    // (A free leave gives back the items of theirs the floor used, first in the same batch (the review of #1318, m2).)
    ...(counts ? [] : await giveBackFree(sql, end.uid, fightId, now, still)),
    ...(counts ? [shopRoll(end.uid, now, cond(`${still.sql} AND EXISTS (SELECT 1 FROM users WHERE id = ?)`, ...still.params, end.uid))] : []),
    stmt("UPDATE tower_runs SET fight = ? WHERE id = ? AND fight = ?", JSON.stringify(rest.length ? { ...bare, with: rest } : bare), host.id, host.fight),
  ]);
}

/** The crate your last party floor paid you, and the floor (partyFloorWrite's `last`), for its end screen; null: it paid none. */
export async function towerCrateWon(sql: Sql, userId: string): Promise<{ floor: number; id: string } | null> {
  const l = parsed((await sql.first<{ last: string | null }>("SELECT last FROM tower_runs WHERE user_id = ? AND kind = 'party' ORDER BY updated_at DESC LIMIT 1", userId))?.last ?? null);
  return typeof l?.crate === "string" && typeof l.floor === "number" ? { floor: l.floor, id: l.crate } : null;
}

/** A party floor's crate's ledger key (TOWER_PARTY.crateFloors): once an account and floor, ever (the design's section 5). */
export const towerCrateKey = (floor: number) => (account: string) => `tower:${floor}:${account}`;
