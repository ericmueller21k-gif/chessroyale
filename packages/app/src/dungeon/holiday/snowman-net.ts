import { isChroma, wallCost, type ChampionCopy } from "@chessroyale/core";
import { api, refreshProfile } from "../../account.ts";
import { isChampion } from "../../characters/champion-voices.ts";
import { t } from "../../i18n/index.ts";
import { testSwitchesAllowed } from "../../test-switches.ts";

/**
 * The Abominable Snowman's side quest, the app's side (the server's: server/src/snowman-quest.ts; docs/areas/snowman-quest.md). The
 * token maze's host (App.tsx) asks where the account's quest is as the maze opens (his wall, what it takes, the tokens held), breaks the
 * wall when the wall's card is tapped, and asks for his refereed match as his fight starts. A few requests a visit; nothing here runs in
 * a frame loop.
 */

/** The account's quest as the server says it (GET /api/dungeon/snowman). */
export interface SnowmanQuest {
  /** His wall of ice: broken for good, or standing. */
  wall: "broken" | "standing";
  /** How many boss tokens breaking it costs, and how many the account has. */
  cost: number;
  have: number;
  /** Once it's broken: the tokens it took (their bosses' ids, one per token). */
  taken?: string[];
  /** Where the golden present is: given, held for a person to look at the win, or not won yet. */
  prize: "granted" | "held" | "open";
  /** The champion it gave (him, in his color), until his opening has been watched. */
  champion?: ChampionCopy;
  signedIn: boolean;
}

/** Where the account's quest is now, or null when the server can't be asked. */
export async function snowmanQuestNow(): Promise<SnowmanQuest | null> {
  try {
    const r = await api<Partial<SnowmanQuest>>("/api/dungeon/snowman");
    if (r.wall !== "broken" && r.wall !== "standing") return null;
    // (One this page can't draw, left open over an update: he plays the next time the maze opens.)
    const c = r.champion;
    const champion = c && isChampion(c.champion) && isChroma(c.chroma) ? { champion: c.champion, chroma: c.chroma, noTrade: true as const } : null;
    // (He's yours: the locker and the Champions tab know it before he's shown.)
    if (champion) void refreshProfile().catch(() => undefined);
    const taken = Array.isArray(r.taken) ? r.taken.filter((x): x is string => typeof x === "string") : null;
    return {
      wall: r.wall,
      cost: typeof r.cost === "number" ? r.cost : wallCost(),
      have: typeof r.have === "number" ? r.have : 0,
      ...(taken ? { taken } : {}),
      prize: r.prize === "granted" || r.prize === "held" ? r.prize : "open",
      ...(champion ? { champion } : {}),
      signedIn: !!r.signedIn,
    };
  } catch {
    return null;
  }
}

/**
 * What the wall's card says for this quest (core wallLine: "Breaking it costs 5 boss tokens. You have 3."), or why it can't be broken
 * here. No quest (the server not reached): WALL_UNKNOWN, true before any try (the review of #1587, N1).
 */
export const wallSay = (q: SnowmanQuest | null): string => (!q ? t("dungeon.wallUnknown") : !q.signedIn ? t("dungeon.wallSignIn") : t("dungeon.wallCost", { n: wallCost(), have: q.have }));
/** You may break it now: signed in, standing, and holding as many boss tokens as it costs. */
export const wallCan = (q: SnowmanQuest | null): boolean => !!q && q.signedIn && q.wall === "standing" && q.have >= q.cost;

/**
 * What the golden present's card says (it sits behind him): where its boss crates are for the account. "open": not won yet, or won only
 * on the device (a fight our server didn't referee wins nothing). Null quest: what's inside alone.
 */
export const PRESENT_LINES = {
  granted: "dungeon.goldenGranted",
  held: "dungeon.goldenHeld",
  open: "dungeon.goldenOpen",
} as const;
export const presentLine = (q: SnowmanQuest | null): string => t(PRESENT_LINES[q?.prize ?? "open"]);

/**
 * What a win against him says after "You beat the Abominable Snowman.": the present's card's words. Nothing more when our server refereed it
 * and hasn't settled it yet (`q` still "open", or never answered): those words would say to win a match you just won.
 */
export const wonLine = (refereed: boolean, q: SnowmanQuest | null): string => (refereed && (q?.prize ?? "open") === "open" ? "" : presentLine(q));

/** How often, and how far apart (ms), the maze asks for a win whose save hasn't finished as you come back to it. */
const WON_ASKS = { tries: 5, everyMs: 1000 } as const;
/**
 * The quest just after his fight was won: asked until the server has settled that win (given, or held for a person), a few times at most.
 * `refereed`: the server's match (a win on the device settles nothing, so it's asked once).
 */
export async function questAfterWin(refereed: boolean, ask = snowmanQuestNow, wait = (ms: number) => new Promise<void>((ok) => setTimeout(ok, ms))): Promise<SnowmanQuest | null> {
  for (let i = 1; ; i++) {
    const q = await ask();
    if (!refereed || (q && q.prize !== "open") || i >= WON_ASKS.tries) return q;
    await wait(WON_ASKS.everyMs);
  }
}
/** His opening was watched to its end: the server keeps that it was, so it doesn't play again. (One that isn't kept plays again next time.) */
export const championSeen = (): Promise<unknown> => api("/api/dungeon/snowman/shown", { method: "POST", body: "{}", keepalive: true }).catch(() => undefined);

/** Breaks the wall (POST /api/dungeon/snowman/wall): once it's broken, the tokens it took (their bosses' ids); else the line saying why not. */
export async function breakWallNow(): Promise<{ taken: string[] } | string> {
  try {
    const r = await api<{ wall?: string; taken?: unknown }>("/api/dungeon/snowman/wall", { method: "POST" });
    return r.wall === "broken" ? { taken: Array.isArray(r.taken) ? r.taken.filter((x): x is string => typeof x === "string") : [] } : t("dungeon.wallNotBroken");
  } catch (e) {
    // (By the answer's status: 409, fewer tokens than it costs; 401, no account.)
    const status = (e as { status?: unknown } | null)?.status;
    return status === 409 ? t("dungeon.wallShort", { n: wallCost() }) : status === 401 ? t("dungeon.wallSignIn") : t("dungeon.wallNotBroken");
  }
}

/** A seat in his refereed match: a one-seat lobby only this account can sit in, as Santa's. */
export interface SnowmanSeat {
  lobby: string;
  pass: string;
  seat: number;
}

/** What the maze says when the server won't start his match (two rows of its line at a phone's width at the most). */
export const SNOWMAN_REFUSED_LINES = {
  get on() {
    return t("dungeon.snowmanOn");
  },
  get day() {
    return t("dungeon.snowmanDay");
  },
};

/**
 * Testing, `?snowclock=N` as the page opened (the maze's address; the fight's start leaves it): his clock N seconds long, online (the
 * server checks the test switches again) and on the device. Null: his own 3 minutes.
 */
const CLOCK_ASKED = (() => {
  try {
    const v = new URLSearchParams(globalThis.location?.search ?? "").get("snowclock");
    return v && Number.isFinite(Number(v)) ? Number(v) : null;
  } catch {
    return null;
  }
})();
export const snowClockAsked = (): number | null => (CLOCK_ASKED !== null && testSwitchesAllowed() ? CLOCK_ASKED : null);

/**
 * Asks the server for his match (POST /api/dungeon/snowman). A limit's refusal: the caller calls the fight off and says why. Null: it
 * can't be had now (no answer, him or boss battles resting, the wall standing): the caller plays him on the device instead, which wins
 * no golden present.
 */
export async function askSnowmanMatch(): Promise<SnowmanSeat | { limit: "on" | "day" } | null> {
  try {
    const clock = snowClockAsked();
    const r = await api<Partial<SnowmanSeat>>(`/api/dungeon/snowman${clock !== null ? `?snowclock=${clock}` : ""}`, { method: "POST" });
    return typeof r.lobby === "string" && !!r.lobby && typeof r.pass === "string" && typeof r.seat === "number" ? { lobby: r.lobby, pass: r.pass, seat: r.seat } : null;
  } catch (e) {
    const limit = (e as { limit?: unknown } | null)?.limit;
    return limit === "on" || limit === "day" ? { limit } : null;
  }
}
