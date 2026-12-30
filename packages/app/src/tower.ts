import { BATTLE_TOWER, CRYSTAL_BALL, DICE_ITEM, MUSIC, TOWER_SHOP, bossDef, floorBossCount, floorStrength, type BossDifficultyId, type DiceRoll, type Settings, type ShopItemView, type TowerItemId } from "@chessroyale/core";
import type { RunnerSnapshot } from "@chessroyale/chess";
import type { MoveRecord } from "./game.ts";
import { busyWait, isBusy } from "./account.ts";
import { accountReady } from "./boss-tokens.ts";
import { squadWords } from "./tower-plan.ts";
import { loadWords, t } from "./i18n/index.ts";
import { listed } from "./i18n/list.ts";
import { fromServer } from "./i18n/server-line.ts";

/**
 * The Battle Tower's solo climb on this device (PR 10; docs/areas/battle-tower.md): the server's routes (`/api/tower`, PR 9: the run
 * and the floor under way are the server's), the floor's game kept on the device after every step (so a reload rejoins it where it
 * was), and the rules the screens follow: which floor to play, when leaving is free, what a result sends. No screen of its own (PR 11b,
 * Eric, Nov 19): Chess Town's skyscraper is the tower (its clerk, elevator and floor room: town/Town.tsx, town/TowerDesk.tsx), and the
 * battle a Boss alone battle with the floor's bosses (solo.ts).
 */

// ---------------- The server's answers (server/src/tower.ts) ----------------

/** The floor under way: its id (sent back with the result), when it began, by the server's clock, and the id of the device that started it. */
export interface Fight {
  id: string;
  startedAt: number;
  device?: string;
  /** A party's floor: its match room (its result is the room's; Nov 20). */
  lobby?: string;
}

/** A run, as the server shows it. */
export interface TowerRun {
  id: string;
  kind: "solo" | "party";
  /** The floor to fight (1-99). */
  floor: number;
  /** Its bosses in turn order (between floors: as its start would deal them now). */
  bosses: string[];
  /** The floors won so far, each one's bosses, floor 1 first (a floor lost with a life spent isn't one: Nov 20). */
  beaten: string[][];
  fight: Fight | null;
  startedAt: number;
  /** The lives left (Nov 20: BATTLE_TOWER.lives a run) and the floors lost so far, in order (the run's recap). */
  lives: number;
  lost: number[];
  /** Lives bought for it (Extra Life, v2). Missing: none. */
  extra?: number;
  /** A party copy's (Nov 20): the others who climbed it, and whether it's played on alone. */
  mates?: { uid: string; name: string }[];
  alone?: boolean;
  /** A squad climb (Dec 4): a floor after BATTLE_TOWER.soloFloors was played with others, so it counts for the squad best. */
  squad?: boolean;
}

/**
 * What the run's strip shows of a floor (the floor, its bosses, the floors beaten, the lives left going into it: Nov 20): a solo floor's
 * FloorPlay, or a party floor's (Nov 20). No lives known (a floor kept before lives): all of them.
 */
export interface TowerStripInfo {
  readonly floor: number;
  readonly bosses: readonly string[];
  readonly beaten: readonly string[][];
  readonly lives?: number;
  /**
   * A party floor (Dec 4): which of your climbs it's under way on, your party copy ("party") or your solo climb as its host ("solo"), or
   * "none": a friend's solo climb (`host`, their name), nothing of yours written.
   */
  readonly mine?: RunKind | "none";
  readonly host?: string;
}

/** Which of your runs: your solo run, or your party copy played on alone (Nov 20: solo from then on). */
export type RunKind = "solo" | "party";

/** GET /api/tower: your open runs, best floors (0: none won yet) and the bosses you've unlocked by beating them there (Nov 27). */
export interface TowerState {
  runs: { solo: TowerRun | null; party: TowerRun | null };
  best: { solo: number; party: number };
  unlocked?: string[];
  /** The bosses unlocked whose farewell in the floor room is still to play (Nov 29: the Stranger's, once; town/Town.tsx). */
  farewell?: string[];
  /** The bosses beaten, each with the hardest difficulty beaten alone where known (Dec 3; server boss-marks.ts): the boss tiles' marks. */
  beaten?: { boss: string; difficulty: BossDifficultyId | null }[];
  /** Whether the squad heads-up still shows (Dec 4): until its "Don't show this again" is ticked; missing from an older server. */
  notice?: boolean;
}

/** POST /api/tower/floor/start: the floor begun, or (`under`) the one already under way; `resting`: its bosses rest now (leaving is free). */
export interface FloorStart {
  fight: Fight;
  floor: number;
  bosses: string[];
  settings: Partial<Settings>;
  under?: boolean;
  resting?: boolean;
  run: TowerRun;
}

export type FloorOutcome = "won" | "lost" | "drawn";

/** An answer: the body, or the refusal's status and body (a 409 carries `run` and `best` to read again, or `confirm`). */
export type Answer<T> = { ok: true; body: T } | { ok: false; status: number; body: { message?: string; confirm?: boolean; run?: TowerRun | null; best?: number; squad?: boolean; fight?: Fight } };

/** What the screens say when the server can't be reached. */
export const TOWER_WORDS = {
  get offline() {
    return t("tower.offline");
  },
  /** (A counted leave: a life spent, or with none left (`lives`, the run's going in) the run's end: Nov 20.) */
  elsewhere: (lives: number) => t(lives > 0 ? "tower.elsewhereLife" : "tower.elsewhereEnds"),
  get resting() {
    return t("tower.resting");
  },
  get broken() {
    return t("tower.broken");
  },
  replace: (floor: number, extra = false) => `Your run on floor ${floor} ends, and a new one starts on floor 1.${extra ? " The Extra Life you bought for it ends with it." : ""}`,
  /**
   * The clerk's End run confirm (Eric, Dec 11: "We just want it to end your current run ... if you want to start another one, you click back
   * on the clerk's menu to start"): what goes with it (Dec 8: the run's tickets and items).
   */
  endAsk: (floor: number) => t("tower.endAsk", { floor }),
  end: (extra = false) => t(extra ? "tower.endExtra" : "tower.end"),
  /** The clerk's line with no climb under way (Nov 20, Eric: no floor count shown): "How high can you climb?" and what the lives mean (Dec 24), a whole text each so a language can say "once". */
  climb: (n: number = BATTLE_TOWER.lives) => (n < 1 ? t("tower.climbNone") : n === 1 ? t("tower.climbOne") : n === 2 ? t("tower.climbTwo") : t("tower.climb", { n, last: n + 1 })),
  /** The clerk's card's lives line with no solo climb: "Two lives a climb". */
  livesAClimb: (n: number = BATTLE_TOWER.lives) => (n === 2 ? t("tower.twoLivesAClimb") : t("tower.livesAClimb", { n })),
  /** The squad heads-up (Eric, Dec 4): before others first join a solo climb past floor 10 (squadHeadsUp). */
  get squadHeading() {
    return squadWords().heading;
  },
  get squadNote() {
    return squadWords().note;
  },
};

/**
 * The squad heads-up (Eric, Dec 4: a one-time heads-up, "Invite anyway" and "Cancel", and a "Don't show this again" box kept on the
 * account): due before you bring others into your solo climb past BATTLE_TOWER.soloFloors (Invite friends, Open your own party, Add a bot,
 * or your START onto such a floor) while it's still solo. Once you said yes for a climb, not again for it here; once the box was ticked,
 * never (the server's `notice`, read with GET /api/tower; until it's read, it shows). The server decides when a climb turns squad.
 */
let noticeOn = true;
const saidYes = new Set<string>();
export const squadHeadsUp = {
  /** Due for this solo climb (yours, or null)? */
  due: (run: Pick<TowerRun, "id" | "floor" | "squad"> | null | undefined): boolean => noticeOn && !!run && run.floor > BATTLE_TOWER.soloFloors && !run.squad && !saidYes.has(run.id),
  /** Whether it shows at all for this account (a START onto such a floor, where the run isn't at hand). */
  on: (): boolean => noticeOn,
  /** The server's word (GET /api/tower's `notice`). */
  read: (on: boolean | undefined) => {
    if (on !== undefined) noticeOn = on;
  },
  /** Its go button pressed: not again for this climb; `never` ticked, never again (kept on the account). */
  yes: (run: { id: string } | null | undefined, never: boolean) => {
    if (run) saidYes.add(run.id);
    if (never) {
      noticeOn = false;
      void ask("/api/tower/notice", {}, true);
    }
  },
  /** Its Cancel: only the box is kept (Eric: "Don't show this again" whatever the button). */
  no: (never: boolean) => {
    if (never) {
      noticeOn = false;
      void ask("/api/tower/notice", {}, true);
    }
  },
};

/** The lives a run has as the screens show them: none known (a floor or answer from before lives), all of them; never fewer than 0 or more than all. */
export const livesOf = (n: number | undefined): number => (n === undefined || !Number.isFinite(n) ? BATTLE_TOWER.lives : Math.max(0, Math.min(MOST_LIVES, Math.floor(n))));
/** The most lives a climb can have: BATTLE_TOWER.lives and the Extra Lives a climb may buy (v2, Dec 7). */
export const MOST_LIVES = BATTLE_TOWER.lives + (TOWER_SHOP.items["extra-life"].perClimb ?? 0);

/** "1 life left", "2 lives left", "no lives left". */
export const livesLeftWords = (n: number): string => (n <= 0 ? t("tower.noLives") : t("tower.livesLeft", { n }));

/** The run's recap of its floors lost (Eric, Nov 20: "in your recap, it would show like that you lost ... floor 8"): "Lost floor 8", "Lost floors 8 and 11", "Lost floors 3, 8 and 11"; none, "". */
export function lostWords(lost: readonly number[]): string {
  // (A floor lost again, "Lost floor 2 twice": a party gone back to a floor one of its members lost with it in the room keeps that life
  // spent, and can lose the floor again (the review of #839, finding 1).)
  const floors = [...new Set(lost)].map((f) => {
    const n = lost.filter((x) => x === f).length;
    return n === 1 ? `${f}` : t(n === 2 ? "tower.floorTwice" : "tower.floorTimes", { floor: f, n });
  });
  return floors.length ? t("tower.lostFloors", { n: floors.length, floors: listed(floors) }) : "";
}

/** A floor not won, in words: "You lost floor 8." (`who`: "Your party lost floor 8."), "Floor 8 was a draw.", "You left floor 8.". */
export const notWon = (outcome: FloorOutcome | "left", floor: number, who = "You"): string =>
  outcome === "drawn" ? `Floor ${floor} was a draw.` : outcome === "left" ? `You left floor ${floor}.` : `${who} lost floor ${floor}.`;

/**
 * The result line after a floor not won that the climb goes on from (Eric, Nov 20: "it just takes you on to the next match, and it just
 * counts"): "You lost floor 8. It still counts: 1 life left." (notWon's words first).
 */
export const spentLine = (outcome: FloorOutcome | "left", floor: number, lives: number, who = "You"): string => `${notWon(outcome, floor, who)} It still counts: ${livesLeftWords(lives)}.`;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * One ask; asked once more after a moment when it fails on the way or on the server (a refusal, a 4xx, isn't asked again). A 503 is the
 * tower resting, not asked again either, unless it's a read that busy servers turned away (Dec 21). `keepalive`: it outlives a page that goes.
 */
async function ask<T>(path: string, body?: object, keepalive = false): Promise<Answer<T>> {
  // (Your account first: a guest's is made as the app opens, and the tower opened straight from its address asked before it was.)
  await accountReady();
  const init: RequestInit = body ? { method: "POST", body: JSON.stringify(body), keepalive, credentials: "same-origin", headers: { "content-type": "application/json" } } : { credentials: "same-origin" };
  for (let tries = 0; ; tries++) {
    let status = 0;
    let read: unknown = null;
    try {
      const res = await fetch(path, init);
      status = res.status;
      read = await res.json().catch(() => null);
    } catch {
      // (No answer: as a server error.)
    }
    const plain = read && typeof read === "object" ? (read as Record<string, unknown>) : null;
    if (typeof plain?.message === "string") plain.message = fromServer(plain.message);
    if (status >= 200 && status < 300 && plain) return { ok: true, body: plain as T };
    const busy = !body && isBusy(plain);
    if ((status === 0 || busy || (status >= 500 && status !== 503)) && tries === 0) {
      await (busy ? busyWait(0) : sleep(900));
      continue;
    }
    // (Asked from outside the tower's screens too: its words first.)
    const words = status === 0 && (await loadWords(["tower"]).then(() => true, () => false));
    return { ok: false, status, body: { message: words ? TOWER_WORDS.offline : undefined, ...(plain ?? {}) } };
  }
}

/** The body's `kind` for a party copy played alone (none for the solo run, as before). */
const kindOf = (kind: RunKind = "solo") => (kind === "party" ? { kind } : {});

export const towerApi = {
  state: () =>
    ask<TowerState>("/api/tower").then((a) => {
      if (a.ok) squadHeadsUp.read(a.body.notice);
      return a;
    }),
  newRun: (confirm: boolean) => ask<{ run: TowerRun }>("/api/tower/run", confirm ? { confirm: true } : {}),
  /** The clerk's End run (Dec 11): the solo run ends and none starts (server tower.ts endTowerRun). */
  endRun: () => ask<{ run: null }>("/api/tower/end", {}),
  start: (kind?: RunKind) => ask<FloorStart>("/api/tower/floor/start", { device: deviceId(), ...kindOf(kind) }),
  finish: (fight: string, outcome: FloorOutcome, kind?: RunKind, moves?: number, used: readonly string[] = [], bestMoves = 0, stack: readonly (readonly number[])[] = []) =>
    ask<{ outcome: FloorOutcome; floor: number; status: string; lives?: number; lost?: number[]; run: TowerRun | null; best: number; squad?: boolean; tickets?: TicketsPaid }>("/api/tower/floor/finish", {
      fight,
      outcome,
      ...kindOf(kind),
      ...(moves !== undefined ? { moves } : {}),
      ...(used.length ? { used } : {}),
      ...(bestMoves > 0 ? { bestMoves } : {}),
      // (Boingo's towers on it, Dec 14: your taps for each, the server works each height out again and pays its tickets on any end.)
      ...(stack.length ? { stack } : {}),
    }),
  stop: (fight: string, moves: number | undefined, free = false, kind?: RunKind, used: readonly string[] = []) =>
    ask<{ stopped: "between" | "free" | "lost"; floor?: number; status?: string; lives?: number; lost?: number[]; run: TowerRun | null; squad?: boolean }>("/api/tower/stop", { fight, ...(moves !== undefined ? { moves } : {}), ...(free ? { free: true } : {}), ...kindOf(kind), ...(used.length ? { used } : {}) }),
  /**
   * An item of the floor's landed or was used (Dec 5, the seal's shop, step 2): the server uses it from what you hold, once by the floor's id.
   * The Crystal Ball (v2, Dec 7, phase C) is asked before it shows, with the board's `ply`: `used` is the server's yes.
   */
  useItem: (fight: string, item: string, kind?: RunKind, dice?: DiceRoll, ply?: number) =>
    ask<{ used: boolean }>("/api/tower/item/use", { fight, item, ...kindOf(kind), ...(dice ? { dice: { at: dice.at, can: dice.can, face: dice.face, ...(dice.move ? { move: dice.move } : {}) } } : {}), ...(ply !== undefined ? { ply } : {}) }),
  /** An admin's jump (Settings, "For testers"): their solo run's next floor set to `floor`, lives full (server tower.ts setTowerFloor). */
  adminFloor: (floor: number) => ask<{ message: string; floor: number; run: TowerRun | null }>("/api/tower/admin/floor", { floor }),
  /** His farewell played to its end (server tower.ts seenFarewell): the server's pending ones after. */
  farewell: (boss: string) => ask<{ farewell: string[] }>("/api/tower/farewell", { boss }),
  /** The seal's card (Dec 5; server tower-shop.ts towerShopState): your tickets, the items you carry, the counter. */
  shop: () => ask<TowerShop>("/api/tower/shop"),
  /**
   * His page opening (Dec 8; server tower.ts payStartTickets): a climb's start tickets paid if they're due (`start`), then the card with them
   * in it.
   */
  visit: () => ask<TowerShop & { start?: TicketsPaid }>("/api/tower/shop/visit", {}),
  /**
   * A buy at the seal's counter (`request`: this tap's id, sent again by a retry, so it buys once). Refused: its words and the card now.
   * `party`: you're in a tower party (a host's guest holds no climb of their own; outside a climb and a party the server refuses one, Dec 8).
   */
  buy: (item: string, roll: number, draw: 0 | 1, request: string, party = false) =>
    ask<{ bought: string; message?: string; shop: TowerShop }>("/api/tower/shop/buy", { item, roll, draw, request, ...(party ? { party: true } : {}) }),
  /** This visit's free refresh (v2, Dec 7; server tower-shop.ts refreshTowerShop): the card with three new items. */
  refresh: (roll: number, party = false) => ask<{ shop: TowerShop }>("/api/tower/shop/refresh", { roll, ...(party ? { party: true } : {}) }),
  /** The seal buys back an item you hold, for half its price (v2; server tower-shop.ts sellTowerItem). `party`: as a buy's (Dec 8). */
  sell: (item: string, request: string, party = false) => ask<{ sold: string; message?: string; shop: TowerShop }>("/api/tower/shop/sell", { item, request, ...(party ? { party: true } : {}) }),
};

/**
 * What a floor won paid (Dec 5; server tower-shop.ts payTickets): its tickets, your tickets now, and how many of them were for best moves
 * (v2, Dec 7, phase C; missing from a server before it: none).
 */
export interface TicketsPaid {
  earned: number;
  total: number;
  best?: number;
}

/** The seal's card as the server answers it (server tower-shop.ts TowerShopState). */
export interface TowerShop {
  /** The crate your last party floor paid you, and the floor (server tower.ts towerCrateWon); none when it paid none. */
  crate?: { floor: number; id: string };
  tickets: number;
  held: Partial<Record<TowerItemId, number>>;
  roll: number;
  /** The counter's draw this visit: 0, or 1 once the free refresh is used. */
  draw: 0 | 1;
  /** This visit's free refresh: there, used, or `none` while it can't show anything new (the review of #1316, m2). */
  refresh: "free" | "used" | "none";
  items: ShopItemView[];
  /** A floor of yours is under way: nothing can be sold until it ends. */
  busy: boolean;
  /** Some item still unlocks deeper than your best floor. */
  more: boolean;
  /** A climb of yours is open, solo or your party copy (Dec 8: outside one, and outside a tower party, the page shows no shelves). */
  climbing?: boolean;
  /** The shop resting (PAUSE_SHOP): every Buy greyed with why (the review of #1276, m4). */
  paused?: true;
}

/** A boss as the screens draw it: his own, or a safe stand-in for an id this app doesn't know (a boss renamed or removed since). */
export function towerBoss(id: string): { id: string; name: string; icon: string; known: boolean } {
  const d = bossDef(id);
  return d ? { id: d.id, name: d.name, icon: d.icon, known: true } : { id, name: t("tower.aBoss"), icon: "?", known: false };
}

/** A floor's rating as shown: Maia's or Stockfish's number, or "Full strength" from the floor Stockfish plays its best. */
export function floorRating(floor: number, bosses = floorBossCount(floor)): string {
  const s = floorStrength(floor, bosses);
  return s.full ? t("tower.fullStrength") : String(s.rating);
}

// ---------------- The floor kept on this device ----------------

/** The floor's game as it stood at its last step (solo.ts `keep`): the match (the runner's snapshot), your moves so far. */
export interface KeptGame {
  snapshot: RunnerSnapshot;
  moves: MoveRecord[];
  /** The bosses' entrance has played. */
  intro: boolean;
  /** The game's own id (solo.ts gameId). Unset: kept before Dec 30. */
  id?: string;
  /**
   * The time you've used on this turn of yours (ms), kept as you go away (the page hidden or closed): a rejoin gives it back as used,
   * and no time passes while you're away (the director's call on audit 2's finding 2). Unset: none used, or not your turn.
   */
  turnMs?: number;
  /**
   * This turn's power-up used (its hints seen), kept as it's used: a rejoin's turn starts with it spent and its hints fetched again (they're
   * paid for), never with it back (the delta review of #885, D4). Unset: none used this turn, or not your turn.
   */
  powerUp?: true;
  /**
   * A timed moment on (Chandy's Dodge, Dash's Scramble Rush, Hollow's Lights out: solo.ts `moment`): the time into it (ms from its start)
   * and your inputs in it (`mine`: the Dodge's vote, the Rush's placements, Lights out's rounds over and taps), as kept at every update
   * and each of its reveals (keep before show: the third review of #885) and as the page goes: a rejoin carries it on from there, never
   * replaying what's been shown (the director's call on the delta review's D2). Unset: none on, or not shown yet.
   */
  moment?: { ms: number; mine?: unknown };
  /**
   * Your move as it was accepted, kept before it's scored (the judge's await), so a reload while it's scored can't take it back: a rejoin
   * plays it as that turn's move (the review of #885, I2). Its time (`thinkMs`), a power-up used on it, Hollow's dark ending the turn,
   * the God King called to play it (`king`: the delta review, D5); in a Solo raid the bots' picks planned by then, shown from your pick
   * on, and those made with a power-up (`picks`, `botPowerUps`: runner.plannedPicks; D1).
   */
  pending?: { move: string | null; thinkMs: number; powerUp?: true; darkOut?: true; king?: true; picks?: [string, string][]; botPowerUps?: string[] };
  /**
   * Beside your own party's bots (solo's party): their picks planned this turn, on screen before you pick, so a rejoin on your turn plays
   * them, never a fresh draw (as `pending`'s from your pick on; D1). Unset: no party, none planned yet, or not your turn.
   */
  planned?: { picks: [string, string][]; botPowerUps?: string[] };
}

/**
 * This device's floor: the fight the server started for it, its bosses and settings, the game as it stood, and once it's over, the
 * result to send (`done`; `left`: you left, after `moves` of your moves). Kept until the server has taken the result.
 */
export interface KeptFloor {
  v: 1;
  fight: string;
  floor: number;
  bosses: string[];
  settings: Partial<Settings>;
  beaten: string[][];
  game?: KeptGame;
  done?: FloorOutcome | "left";
  moves?: number;
  /** The floor's XP game on the server (xp.ts noteSoloGame), so a rejoin goes on with it rather than starting another (audit 2, finding 6). */
  xp?: string;
  /** The theme its battle plays (pickFloorTheme), picked as it first plays and kept, so a reload plays the same (Nov 19). */
  music?: string;
  /** Your party copy played on alone (Nov 20): its start, result and leave say so. Unset: your solo run. */
  kind?: "party";
  /** The run's lives going into this floor (Nov 20; the strip's hearts). Unset (kept before lives): all of them. */
  lives?: number;
  /**
   * The items carried into this floor that have landed or been used (Dec 5, the seal's shop, step 2; v2: each by its id): each one's use
   * is sent as it lands (towerApi.useItem) and its result says them (`used`), so the server takes each from what you hold once, whatever
   * the floor's end. (`true`, kept before v2: the floor's one item.)
   */
  used?: string[] | true;
  /** The best moves found on it (v2, Dec 7, phase C; the runner's MatchState.bestMoves), kept as it's done: a win's result sends them. */
  bestMoves?: number;
  /** Boingo's towers on it (Dec 14): your taps for each (his powers' `stacks`), kept as it's done: any end's result sends them. */
  stack?: number[][];
}

const KEY = "brc.tower.solo";
/** The themes of the last floors' battles on this device, oldest first (MUSIC.towerRecent of them). */
const MUSIC_KEY = "brc.tower.music";

/**
 * A floor's battle's theme (Eric, Nov 19: "It picks a random track between all the bosses, and then it just sticks with it the whole
 * time ... it doesn't reuse the same one for, 5 or 6 rounds. If the same boss shows up again, it would pick the other one"): one of its
 * bosses' themes (`has`: themes.json lists it), at random among those not in `recent` (oldest first); all of them in it: the least
 * recently played. None with a theme: null (no music).
 */
export function pickFloorTheme(bosses: readonly string[], recent: readonly string[], has: (id: string) => boolean, rand = Math.random): string | null {
  const ok = bosses.filter(has);
  if (!ok.length) return null;
  const fresh = ok.filter((b) => !recent.includes(b));
  if (fresh.length) return fresh[Math.min(fresh.length - 1, Math.floor(rand() * fresh.length))]!;
  return ok.reduce((a, b) => (recent.lastIndexOf(b) < recent.lastIndexOf(a) ? b : a));
}
/** The themes the last floors' battles played here, oldest first. */
export function recentFloorThemes(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(MUSIC_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string").slice(-MUSIC.towerRecent) : [];
  } catch {
    return [];
  }
}
const PARTY_MUSIC_KEY = "brc.tower.partyMusic";
/**
 * A party floor's first theme (Dec 20): picked as a solo floor's is (pickFloorTheme, noted with the device's recent ones) and kept for
 * its match (`code`) in this tab, so a reload rejoins with the same. `has`: null while themes.json isn't read yet (none yet).
 */
export function partyFloorTheme(code: string, bosses: readonly string[], has: ((id: string) => boolean) | null): string | null {
  try {
    const v = JSON.parse(sessionStorage.getItem(PARTY_MUSIC_KEY) ?? "null") as { code?: unknown; theme?: unknown } | null;
    if (v?.code === code && typeof v.theme === "string") return v.theme;
  } catch {
    // (None kept: picked again.)
  }
  if (!has) return null;
  const pick = pickFloorTheme(bosses, recentFloorThemes(), has);
  if (!pick) return null;
  try {
    sessionStorage.setItem(PARTY_MUSIC_KEY, JSON.stringify({ code, theme: pick }));
  } catch {
    // (No storage: a reload may pick another.)
  }
  noteFloorTheme(pick);
  return pick;
}
function noteFloorTheme(theme: string): void {
  try {
    localStorage.setItem(MUSIC_KEY, JSON.stringify([...recentFloorThemes().filter((t) => t !== theme), theme].slice(-MUSIC.towerRecent)));
  } catch {
    // (No storage: the next floor may repeat it.)
  }
}
const DEVICE_KEY = "brc.tower.device";
let device: string | null = null;
/**
 * This device's id for its floors' starts (audit 2, finding 3): random, kept on the device, sent with every start; the server keeps it in
 * the fight and answers it back, so a retry whose first answer was lost knows the floor is this device's own (floorPlan). No storage: one
 * for as long as the page is open.
 */
export function deviceId(): string {
  if (device) return device;
  try {
    const had = localStorage.getItem(DEVICE_KEY);
    if (had && /^[0-9a-f]{20}$/.test(had)) return (device = had);
  } catch {
    // (No storage: a new one for this page.)
  }
  const bytes = new Uint8Array(10);
  crypto.getRandomValues(bytes);
  device = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("");
  try {
    localStorage.setItem(DEVICE_KEY, device);
  } catch {
    // (No storage.)
  }
  return device;
}

/** A kept game (a floor's, a solo battle's: solo-kept.ts) read back, or null when it isn't one. */
export function readKeptGame(v: unknown): KeptGame | null {
  const g = v as Partial<KeptGame> | null | undefined;
  if (!g || typeof g !== "object" || !g.snapshot || typeof g.snapshot !== "object" || !(g.snapshot as Partial<RunnerSnapshot>).state || !Array.isArray((g.snapshot as Partial<RunnerSnapshot>).boards) || !Array.isArray(g.moves)) return null;
  const p = g.pending;
  const planOf = (x: Partial<NonNullable<KeptGame["pending"]>> | undefined) => {
    const picks = Array.isArray(x?.picks) ? x.picks.filter((y): y is [string, string] => Array.isArray(y) && typeof y[0] === "string" && typeof y[1] === "string").map(([id, move]): [string, string] => [id, move]) : [];
    const botPowerUps = Array.isArray(x?.botPowerUps) ? x.botPowerUps.filter((id): id is string => typeof id === "string") : [];
    return { ...(picks.length ? { picks } : {}), ...(botPowerUps.length ? { botPowerUps } : {}) };
  };
  const planned = planOf(g.planned);
  const m = g.moment;
  const moment = m && typeof m === "object" && typeof m.ms === "number" && Number.isFinite(m.ms) && m.ms >= 0 ? { ms: m.ms, ...(m.mine !== undefined ? { mine: m.mine } : {}) } : null;
  const pending = p && typeof p === "object" && (p.move === null || typeof p.move === "string") && typeof p.thinkMs === "number" && Number.isFinite(p.thinkMs) ? { move: p.move, thinkMs: Math.max(0, p.thinkMs), ...(p.powerUp ? { powerUp: true as const } : {}), ...(p.darkOut ? { darkOut: true as const } : {}), ...(p.king === true && p.move === null ? { king: true as const } : {}), ...planOf(p) } : null;
  return { snapshot: g.snapshot, moves: g.moves, intro: !!g.intro, ...(typeof g.id === "string" ? { id: g.id } : {}), ...(typeof g.turnMs === "number" && Number.isFinite(g.turnMs) && g.turnMs > 0 ? { turnMs: g.turnMs } : {}), ...(g.powerUp === true ? { powerUp: true as const } : {}), ...(moment ? { moment } : {}), ...(pending ? { pending } : {}), ...(planned.picks ? { planned: { ...planned, picks: planned.picks } } : {}) };
}

/** A kept floor read back, or null when there's none or it isn't one (another version, a damaged entry). */
export function readKept(text: string | null): KeptFloor | null {
  if (!text) return null;
  let v: unknown;
  try {
    v = JSON.parse(text);
  } catch {
    return null;
  }
  const k = v as Partial<KeptFloor> | null;
  if (!k || typeof k !== "object" || k.v !== 1 || typeof k.fight !== "string" || !Number.isInteger(k.floor) || !Array.isArray(k.bosses) || !k.bosses.every((b) => typeof b === "string")) return null;
  if (!k.settings || typeof k.settings !== "object" || !Array.isArray(k.beaten)) return null;
  if (k.done !== undefined && !["won", "lost", "drawn", "left"].includes(k.done)) return null;
  const game = readKeptGame(k.game);
  return {
    v: 1,
    fight: k.fight,
    floor: k.floor!,
    bosses: k.bosses,
    settings: k.settings,
    beaten: k.beaten,
    ...(game ? { game } : {}),
    ...(k.done ? { done: k.done } : {}),
    ...(Number.isInteger(k.moves) ? { moves: k.moves } : {}),
    ...(typeof k.xp === "string" ? { xp: k.xp } : {}),
    ...(typeof k.music === "string" ? { music: k.music } : {}),
    ...(k.kind === "party" ? { kind: "party" as const } : {}),
    ...(Number.isInteger(k.lives) ? { lives: livesOf(k.lives) } : {}),
    ...(k.used === true ? { used: true as const } : Array.isArray(k.used) ? { used: k.used.filter((u): u is string => typeof u === "string") } : {}),
  };
}

export function loadKept(): KeptFloor | null {
  try {
    return readKept(localStorage.getItem(KEY));
  } catch {
    return null;
  }
}

export function saveKept(k: KeptFloor): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(k));
  } catch {
    // (No storage, or full: a reload then can't rejoin, and the floor counts as left: the area page's "nothing to restore".)
  }
}

export function clearKept(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // No storage.
  }
}

// ---------------- The rules the screens follow ----------------

/**
 * What a floor's start answer means for this device: `fresh`, a floor to play from its start (begun now, or begun here with no move
 * kept yet); `rejoin`, the floor under way kept here, played on from where it was; `resting`, its bosses rest (leaving is free, the
 * only choice); `elsewhere`, under way with nothing kept here (another device, or storage cleared): ask before the counted stop. Under
 * way, started by this device (`device`: the fight carries its id) with nothing kept for it yet: its start's answer was lost (audit 2,
 * finding 3), so it's this device's own, from its start.
 */
export function floorPlan(start: Pick<FloorStart, "fight" | "under" | "resting">, kept: KeptFloor | null, device?: string): "fresh" | "rejoin" | "resting" | "elsewhere" {
  if (start.resting) return "resting";
  const mine = kept?.fight === start.fight.id && !kept.done;
  if (!start.under) return "fresh";
  if (mine && kept!.game) return "rejoin";
  if (mine) return "fresh";
  return !!device && start.fight.device === device && kept?.fight !== start.fight.id ? "fresh" : "elsewhere";
}

/** Leaving the floor under way after `crowdMoves` of your moves is free (core's leaveFloor): before your 2nd move. */
export const leaveIsFree = (crowdMoves: number): boolean => crowdMoves < BATTLE_TOWER.leaveFreeBefore;

/** A battle's result as the tower takes it. */
export const floorOutcome = (r: "crowd" | "boss" | "draw"): FloorOutcome => (r === "crowd" ? "won" : r === "boss" ? "lost" : "drawn");

/**
 * A party floor over, as your climb's copy says it (`copy`: the open one, once its floor is written; none: the climb is over): `on` past
 * the floor, `cleared` (won, maybe while you were away), or still at it (`again`: you left before it counted).
 */
export const floorAfter = (copy: Pick<TowerRun, "floor" | "lost"> | null | undefined, floor: number): { on: boolean; cleared: boolean; again: boolean } => {
  const on = !!copy && copy.floor > floor;
  return { on, cleared: on && !copy!.lost.includes(floor), again: !!copy && copy.floor === floor };
};

/** Whether that floor cost you a life (`lives`: those left as it began): with none left, not cleared, it ended the climb instead. */
export const floorTookLife = (after: ReturnType<typeof floorAfter>, lives: number | undefined): boolean => !after.cleared && !after.again && livesOf(lives) > 0;

/**
 * The floor's end, as the result screen shows it: the server's word on the run (`status` "open": climbing on, after a win or a life spent;
 * "top": floor 99 played through; "out"), the lives left after it and the run's floors lost (Nov 20).
 */
export interface TowerEnd {
  outcome: FloorOutcome | "left";
  floor: number;
  status: "open" | "top" | "out";
  run: TowerRun | null;
  /**
   * The best the climb counts for: the squad best for a squad climb (`squad`, Dec 4), else the solo best. `squad` comes with every
   * answer that carries a best, so nothing reads a squad best as the solo one (the lobby's SOLO sign: the review of #1242, finding 2).
   */
  best: number;
  squad: boolean;
  lives: number;
  lost: number[];
  /** A leave before your 2nd move: free, the same floor waiting (back to the lobby, no result). */
  free?: boolean;
  /** Couldn't be sent (no connection, or refused): the result is still kept here, sent again by the clerk's card. */
  error?: string;
  /** A floor won's tickets, as the server paid them (Dec 5): none for a floor not won, or not paid (a guest where signing in is set up). */
  tickets?: TicketsPaid;
}

/**
 * Sends a kept floor's result (a finish, or a leave's stop with your moves: the server's leaveFloor decides) and forgets the floor
 * once the server has taken it. A 409 means "read the run again" (the result already taken, or the floor ended elsewhere): its
 * `run` and `best` are the truth, and the floor is forgotten too.
 */
export async function settleKept(k: KeptFloor): Promise<TowerEnd> {
  const done = k.done ?? "left";
  const base = { outcome: done, floor: k.floor };
  // (The lives and floors lost: the server's answer's, else the run's as it is now; a run that's over has none left.)
  const lives = (status: TowerEnd["status"], run: TowerRun | null, said?: { lives?: number; lost?: number[] }) => ({
    lives: status === "out" ? 0 : livesOf(said?.lives ?? run?.lives),
    lost: Array.isArray(said?.lost) ? said.lost : (run?.lost ?? []),
  });
  if (done === "left") {
    const a = await towerApi.stop(k.fight, k.moves, false, k.kind, usedOf(k));
    if (!a.ok && a.status !== 409) return { ...base, status: "open", run: null, best: 0, squad: false, ...lives("open", null), error: a.body.message ?? TOWER_WORDS.offline };
    clearKept();
    const s = await towerApi.state();
    const run = s.ok ? s.body.runs[k.kind ?? "solo"] : null;
    // (The best the climb counts for: a squad climb's the squad best, Dec 4.)
    const squad = run ? !!run.squad : a.ok && !!a.body.squad;
    const best = s.ok ? (squad ? s.body.best.party : s.body.best.solo) : 0;
    // (The stop's own word on the run, else (refused: the floor ended elsewhere) the run now: open, or over.)
    const said = a.ok ? a.body.status : undefined;
    const status = said === "open" || said === "top" || said === "out" ? said : run ? "open" : "out";
    // (Free: the stop's own word; or "between", a stop sent again after its first answer was lost (ask's retry, or the clerk's re-send
    // after a reload), with the run still on this floor: a counted leave always moves the floor on or ends the run (the review of #839,
    // finding 3).)
    const free = a.ok && (a.body.stopped === "free" || (a.body.stopped === "between" && run?.floor === k.floor));
    return { ...base, status, run, best, squad, ...lives(status, run, a.ok ? a.body : undefined), ...(free ? { free } : {}) };
  }
  // (Your moves on it: fair play's boss results guard records them with the floor, the device's word: server fairplay-bosses.ts.)
  const a = await towerApi.finish(k.fight, done, k.kind, k.moves, usedOf(k), done === "won" ? (k.bestMoves ?? 0) : 0, Array.isArray(k.stack) ? k.stack : []);
  // (A 409 carrying the fight: the floor still under way (a win too soon): the result stays kept, sent again later; audit 2, finding 5.)
  if (!a.ok && a.status === 409 && a.body.fight) return { ...base, status: "open", run: a.body.run ?? null, best: a.body.best ?? 0, squad: !!a.body.squad, ...lives("open", a.body.run ?? null), error: a.body.message ?? TOWER_WORDS.offline };
  if (a.ok) {
    clearKept();
    const status = a.body.status === "top" ? "top" : a.body.status === "open" ? "open" : "out";
    return { ...base, status, run: a.body.run, best: a.body.best, squad: !!a.body.squad, ...lives(status, a.body.run, a.body), ...(a.body.tickets ? { tickets: a.body.tickets } : {}) };
  }
  if (a.status === 409 && !a.body.confirm && "run" in a.body) {
    clearKept();
    const run = a.body.run ?? null;
    // (The floor counted lost on another device while this one played it out (that device's counted leave): the server's loss stands,
    // never this device's win (the review of #839, finding 2).)
    const outcome = done === "won" && run?.lost?.includes(k.floor) ? "lost" : done;
    return { ...base, outcome, status: run ? "open" : "out", run, best: a.body.best ?? 0, squad: !!a.body.squad, ...lives(run ? "open" : "out", run) };
  }
  if (a.status === 409 && a.body.confirm) clearKept();
  return { ...base, status: "out", run: null, best: 0, squad: false, ...lives("out", null), error: a.body.message ?? TOWER_WORDS.offline };
}

/** The items a kept floor has used, by id (`true`, kept before v2: its one item, from its settings). */
function usedOf(k: KeptFloor): string[] {
  if (k.used !== true) return k.used ?? [];
  const one = k.settings.towerItems?.filter((i) => i.holder === "you") ?? [];
  return one.length === 1 ? [one[0]!.item] : [];
}

/**
 * An item of the floor's landed or was used: its use sent to the server (towerApi.useItem: ask tries once more itself), a few times more a
 * while apart if the server can't be reached. Its result says `used` too (settleKept), so a use never reached is still made, once.
 */
function sendUse(fight: string, item: string, kind?: RunKind, dice?: DiceRoll, tries = 3): void {
  void towerApi.useItem(fight, item, kind, dice).then((a) => {
    if (!a.ok && (a.status === 0 || a.status >= 500) && tries > 1) setTimeout(() => sendUse(fight, item, kind, dice, tries - 1), 5000);
  });
}

/** Results being sent, by the floor's fight id: the result screen and the tower's screen never send one twice at once. */
const settling = new Map<string, Promise<TowerEnd>>();
/** Sends a kept floor's result once at a time (settleKept); a failed send may be asked for again. */
export function settle(k: KeptFloor): Promise<TowerEnd> {
  let p = settling.get(k.fight);
  if (!p) {
    p = settleKept(k).then((end) => {
      if (end.error) settling.delete(k.fight);
      return end;
    });
    settling.set(k.fight, p);
  }
  return p;
}

/**
 * A floor being played on this device (the battle's `tower`): what the screens show of the run (the floor, its bosses, the bosses
 * beaten, your best), and the floor kept on the device as the battle goes (`keep` after every step, `done` at its end).
 */
export class FloorPlay {
  constructor(
    public kept: KeptFloor,
    /** Your best floor (solo) as the run's screen last read it. */
    readonly best: number,
  ) {}
  /** The floor as it's kept now. */
  get floorKept(): KeptFloor {
    return this.kept;
  }
  get floor(): number {
    return this.kept.floor;
  }
  get bosses(): readonly string[] {
    return this.kept.bosses;
  }
  get beaten(): readonly string[][] {
    return this.kept.beaten;
  }
  /** The run's lives going into this floor (Nov 20). */
  get lives(): number {
    return livesOf(this.kept.lives);
  }
  /** The floor kept as it begins (or is rejoined): a reload before its first step still knows this device holds it. */
  begin(): void {
    saveKept(this.kept);
  }
  /**
   * The game as it stands, kept (nothing once it's over). An item of its landed (Dec 5), or its Dice Block rolled (Dec 6): kept in `used`,
   * and its use sent once (a roll with what it drew, for the server to draw again from the floor's dice seed).
   */
  keep(game: KeptGame): void {
    if (this.kept.done) return;
    const plays = game.snapshot.state.towerItems ?? [];
    const listed = this.kept.settings.towerItems ?? [];
    const had = usedOf(this.kept);
    // (Each item by its place in the floor's list: its id, once it has landed or rolled.)
    // (v2, Dec 7: an item used from the God King's menu or as the floor began, as it's used.)
    // (The refilling test switch, Eric's preview: a Dice Block's roll is never reported, so the server keeps it for the next floor.)
    const keepDice = !!this.kept.settings.towerUnlimitedTest;
    const fresh = listed.flatMap((c, i) => (plays[i] && (plays[i]!.landed || plays[i]!.roll || plays[i]!.used) && !had.includes(c.item) && !(keepDice && c.item === DICE_ITEM) ? [{ item: c.item, roll: plays[i]!.roll }] : []));
    this.kept = { ...this.kept, game, ...(fresh.length ? { used: [...had, ...fresh.map((f) => f.item)] } : {}) };
    saveKept(this.kept);
    // (A Crystal Ball is kept used only once the server has spent it, by its ask with the ply (askBall): nothing more to send.)
    for (const f of fresh) if (f.item !== CRYSTAL_BALL) sendUse(this.kept.fight, f.item, this.kept.kind, f.roll);
  }
  /**
   * The theme this floor's battle plays (KeptFloor.music): picked once, as it first asks (`has`: null while themes.json isn't read yet:
   * none yet), then the same for the whole match whoever is to move, and after a reload.
   */
  music(has: ((id: string) => boolean) | null): string | null {
    if (this.kept.music) return this.kept.music;
    if (!has || this.kept.done) return null;
    const pick = pickFloorTheme(this.kept.bosses, recentFloorThemes(), has);
    if (!pick) return null;
    this.kept = { ...this.kept, music: pick };
    saveKept(this.kept);
    noteFloorTheme(pick);
    return pick;
  }
  /** The floor's XP game on the server, kept for a rejoin (KeptFloor.xp). */
  noteXp(id: string): void {
    if (this.kept.done || this.kept.xp === id) return;
    this.kept = { ...this.kept, xp: id };
    saveKept(this.kept);
  }
  /**
   * The floor's over (a result, or you left after `moves` of your moves; `bestMoves`, the best moves found on it): the result to send, kept
   * until the server takes it.
   */
  done(outcome: FloorOutcome | "left", moves: number, bestMoves = 0, stack: readonly (readonly number[])[] = []): void {
    if (this.kept.done) return;
    const { game: _game, ...rest } = this.kept;
    this.kept = { ...rest, done: outcome, moves, ...(bestMoves > 0 ? { bestMoves } : {}), ...(stack.length ? { stack: stack.map((t) => [...t]) } : {}) };
    saveKept(this.kept);
  }
  /**
   * The Crystal Ball (v2, Dec 7, phase C): asked of the server before its lines show, for the board's ply `ply` (server tower-shop.ts
   * useCrystalBall: spent once a floor). True only on its yes; no answer, a refusal or a floor that's over: false, nothing shown.
   */
  async askBall(ply: number): Promise<boolean> {
    if (this.kept.done) return false;
    const a = await towerApi.useItem(this.kept.fight, CRYSTAL_BALL, this.kept.kind, undefined, ply);
    return a.ok && a.body.used === true;
  }
  /** The result sent (once): the run as the server has it now. */
  settle(): Promise<TowerEnd> {
    return settle(this.kept);
  }
}

// ---------------- Into a floor ----------------

/** A floor to go into: the server's start, the floor kept on this device (new, or the one rejoined), the game to rejoin (null: from its start). */
export interface FloorEntry {
  start: FloorStart;
  kept: KeptFloor;
  game: KeptGame | null;
  best: number;
}

/** What asking for the floor gave: a floor to go into, a question first (`resting`, `elsewhere`, `broken`: start a new run), or why not. */
export type FloorAsk = { kind: "entry"; entry: FloorEntry } | { kind: "resting" | "elsewhere"; start: FloorStart } | { kind: "broken" } | { kind: "error"; message: string };

/** The run's floor started (or the one under way answered) and what it means here (floorPlan): as the floor room's board comes up. */
export async function askFloor(best: number, kind: RunKind = "solo"): Promise<FloorAsk> {
  const a = await towerApi.start(kind);
  if (!a.ok) return a.status === 409 && a.body.confirm ? { kind: "broken" } : { kind: "error", message: a.body.message ?? TOWER_WORDS.offline };
  const start = a.body;
  const kept = loadKept();
  const plan = floorPlan(start, kept, deviceId());
  if (plan === "resting" || plan === "elsewhere") return { kind: plan, start };
  if (plan === "rejoin") return { kind: "entry", entry: { start, kept: kept!, game: kept!.game!, best } };
  return {
    kind: "entry",
    entry: { start, kept: { v: 1, fight: start.fight.id, floor: start.floor, bosses: start.bosses, settings: start.settings, beaten: start.run.beaten, lives: livesOf(start.run.lives), ...(kind === "party" ? { kind } : {}) }, game: null, best },
  };
}

/**
 * "Run can't be played", New run (the town's tower lobby): a new climb, or the server's words for why not (a floor of yours under way:
 * "You're on another floor right now."), as the tower's page shows them (Tower.tsx newRun). Null: begun.
 */
export async function startOver(): Promise<string | null> {
  const a = await towerApi.newRun(true);
  return a.ok ? null : (a.body.message ?? TOWER_WORDS.offline);
}

let floorHandler: ((e: FloorEntry) => Promise<boolean>) | null = null;
/** The app's way into a floor's battle (App.tsx registers it). */
export function onEnterFloor(fn: (e: FloorEntry) => Promise<boolean>): () => void {
  floorHandler = fn;
  return () => {
    if (floorHandler === fn) floorHandler = null;
  };
}

/**
 * Into a floor's battle: the only way one starts (the floor room's walk-in done, town/Town.tsx; or one rejoined after a reload, App.tsx).
 * False: it didn't start (the game's code wouldn't load). The floor is still under way on the server, nothing spent.
 */
export async function enterTowerFloor(e: FloorEntry): Promise<boolean> {
  return (await floorHandler?.(e).catch(() => false)) ?? false;
}

// ---------------- A party's floor on this device (Nov 20) ----------------

/** A party floor's match room on this device: its code, and the run's strip (so a reload in its match is still the tower's). */
export interface KeptPartyFloor extends TowerStripInfo {
  lobby: string;
}
const PARTY_KEY = "brc.tower.partyFloor";

/** The party floor being played here, as its match starts. */
export function keepPartyFloor(f: KeptPartyFloor): void {
  try {
    localStorage.setItem(PARTY_KEY, JSON.stringify(f));
  } catch {
    // (No storage: a reload in its match plays on without the strip, and goes home after it.)
  }
}

/** The party floor kept here for this match room's code, or null. */
export function partyFloorOf(code: string): KeptPartyFloor | null {
  try {
    const v = JSON.parse(localStorage.getItem(PARTY_KEY) ?? "null") as Partial<KeptPartyFloor> | null;
    if (!v || typeof v.lobby !== "string" || v.lobby.toUpperCase() !== code.toUpperCase() || !Number.isInteger(v.floor) || !Array.isArray(v.bosses) || !Array.isArray(v.beaten)) return null;
    const mine = v.mine === "party" || v.mine === "solo" || v.mine === "none" ? { mine: v.mine } : {};
    return {
      lobby: v.lobby,
      floor: v.floor!,
      bosses: v.bosses.filter((b): b is string => typeof b === "string"),
      beaten: v.beaten.filter(Array.isArray) as string[][],
      ...(Number.isInteger(v.lives) ? { lives: livesOf(v.lives) } : {}),
      ...mine,
      ...(typeof v.host === "string" ? { host: v.host } : {}),
    };
  } catch {
    return null;
  }
}

/** The party floor's match is over here. */
export function forgetPartyFloor(): void {
  try {
    localStorage.removeItem(PARTY_KEY);
  } catch {
    // No storage.
  }
}
