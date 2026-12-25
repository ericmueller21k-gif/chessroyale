import { divisionShown, rankShown } from "./rank-words.ts";
import { t, lang, locale } from "./i18n/index.ts";
import { DEFAULT_ICON } from "./glyph-art.ts";
import { HIDDEN_ROOM, RECLUSE_FORMS, SLOT_NAMES, recluseFormsAt, bossDef, bossInfo, itemColor, itemDef, itemName, secondColor, shownLook, tierInfo, type ItemLook, type WornSlot, type ModeSummary, type RankedRecentGame, type RankView } from "@chessroyale/core";
import type { PublicProfile } from "./account.ts";

/**
 * The public profile's words and numbers (docs/decisions/2026-10-28-public-profile.md), pure so a test can read each one:
 * the "Online now · Joined Oct 2026" line, the level, the Ranked Standing card's tier, RP, peak and stats, the Recent
 * Matches rows (the ranked 1 v 1 games and the profile's other games, merged by time), and the Equipped Cosmetics tiles.
 * Nothing here draws; screens/PublicProfile.tsx does.
 */

// ---------------- Who they are ----------------

const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 86_400_000;
/** The local calendar day of a time (the profile's "yesterday" is the viewer's). */
const dayOf = (t: number) => Math.floor((t - new Date(t).getTimezoneOffset() * MIN) / DAY);
const shortDate = (t: number) => new Date(t).toLocaleDateString(locale(), { month: "short", day: "numeric" });

/** "Oct 2026". */
export const joinedText = (joinedAt: number) => new Date(joinedAt).toLocaleDateString(locale(), { month: "short", year: "numeric" });

/**
 * How long ago: "just now", "5m ago", "2h ago" (inside a day), then "Yesterday", then the date ("Oct 25"). The same words
 * in the Recent Matches rows ("Ranked · 2h ago") and in "Last seen 2h ago" (`inLine`: inside a sentence, "yesterday").
 */
export function ago(at: number, now: number, inLine = false): string {
  const elapsed = now - at;
  if (elapsed < DAY) {
    if (elapsed < MIN) return t("common.justNow");
    return elapsed < HOUR ? t("common.minutesAgo", { n: Math.floor(elapsed / MIN) }) : t("common.hoursAgo", { n: Math.floor(elapsed / HOUR) });
  }
  return dayOf(now) - dayOf(at) === 1 ? t(inLine ? "common.yesterdayInLine" : "common.yesterday") : shortDate(at);
}

/** The line under the name: a green dot and "Online now · Joined Oct 2026", "Last seen 2h ago · Joined Oct 2026", or just "Joined Oct 2026" for one who hides when they're online. */
export function seenLine(p: Pick<PublicProfile, "online" | "hidden" | "lastSeen" | "joinedAt">, now: number): { dot: boolean; text: string } {
  const joined = t("profile.joined", { date: joinedText(p.joinedAt) });
  if (p.hidden) return { dot: false, text: joined };
  if (p.online) return { dot: true, text: t("profile.onlineJoined", { joined }) };
  if (!p.lastSeen) return { dot: false, text: t("profile.offlineJoined", { joined }) };
  return { dot: false, text: t("profile.lastSeenJoined", { when: ago(p.lastSeen, now, true), joined }) };
}

/**
 * Their longest day streak (Dec 3), or nothing for none: "Longest streak: 9 days". The level line shows it as a flame and the number
 * (PublicProfile.tsx), with these words read aloud and on hover.
 */
export const streakLine = (best: number | null | undefined): string => (typeof best === "number" && best >= 1 ? t("profile.streak", { n: best }) : "");

/** The level line (Nov 9: real, from their XP): "Level 7"; empty from an older server (the line keeps its height either way). */
export const levelLine = (level: number | undefined): string => (typeof level !== "number" || level < 1 ? "" : t("common.level", { n: level }));

/**
 * Their best Battle Tower floors (Eric, Nov 28: "on your actual profile we want to add your best climb in solo and your best climb in
 * squad"; docs/decisions/2026-12-04-tower-squad-climbs.md): "Battle Tower: best solo floor 12 · best squad floor —", a dash for none (or
 * hidden: banned or boss-flagged). On their profile and yours, its own line under the level, there while the page loads too.
 */
export const towerBestsLine = (bests: TowerBests | null | undefined): string => {
  const { solo, squad } = towerBestsParts(bests);
  return `${solo} · ${squad}`;
};
/** Its two halves ("Battle Tower: best solo floor 12", "best squad floor —"): a phone shows them on two lines, the second capitalized. */
export const towerBestsParts = (bests: TowerBests | null | undefined): { solo: string; squad: string } => {
  const floor = (n: number | null | undefined) => (typeof n === "number" && n >= 1 ? n : "—");
  return { solo: t("profile.bestSolo", { n: floor(bests?.solo) }), squad: t("profile.bestSquad", { n: floor(bests?.squad) }) };
};
type TowerBests = { solo: number | null; squad: number | null };

/** An icon of their own (a drawing, or an older account's emoji), as opposed to the default pawn: it goes behind their pawn; the default gets the theme's light yellow. */
export const hasOwnIcon = (icon: string | undefined): icon is string => !!icon && icon !== DEFAULT_ICON;

// ---------------- Ranked Standing ----------------

/** What the card's menu offers, in its order: 1 v 1 first (the default), then 50 v 50's and Squads' own ranks (R2, Dec 5). */
export const RANKED_MODES = [
  { id: "1v1", label: () => "1v1" },
  { id: "50v50", label: () => t("common.crowd") },
  { id: "squads", label: () => t("common.squads") },
] as const;
export type RankedModeId = (typeof RANKED_MODES)[number]["id"];

/** The tier as the card names it: "Gold III" (the division in Roman numerals, as the pill, Nov 25), "Pearlescent" (no division up there), "Placement 2/5". */
export function tierTitle(rank: RankView): string {
  return rank.placement ? rankShown(rank) : divisionShown(rank);
}

/** A worn item's tile's share of the row: the mockup's tiles are 115 : 110 : 121 across, not equal, the longer color line with more room ("Weapon · Cobalt & Sage" fits whole). */
export const tileWeight = (line: string): number => line.length + 110;

/** "Peak rank: Gold III", or "Peak rank: —" when there's none yet (a player who hasn't finished their placements). */
export const peakLine = (peak: RankView | null | undefined): string => t("profile.peak", { rank: peak && !peak.placement ? tierTitle(peak) : "—" });

/** Wins over games, whole percent ("58%"); "—" before a first game. */
export const winRate = (wins: number, games: number): string => (games > 0 ? `${Math.round((100 * wins) / games)}%` : "—");

/**
 * A 50 v 50's or Squads' three stats on the card (R2): counted matches, 1st places and their share ("—" before a first match), labeled
 * "1st %" as the ladder's column (in 50 v 50 a "win" can also be your team's: the review of #1258, N4).
 */
export const modeStats = (m: Pick<ModeSummary, "games" | "wins">): readonly (readonly [string, string])[] => [
  [String(m.games), t("profile.matches")],
  [String(m.wins), t("profile.firsts")],
  [winRate(m.wins, m.games), t("profile.firstShare")],
];

/** "34 – 25". */
export const recordText = (wins: number, losses: number): string => `${wins} – ${losses}`;

/** The win streak: wins in a row now (0: their last game wasn't a win). */
export const streakText = (streak: number): string => String(streak);

/**
 * Which of the card's states their 1 v 1 is in: banned (nothing but that), never played, still in placements, or ranked. From
 * their rank alone: a record with no games is "Placement 0/5", so an admin's `?rank=` shown in its place (your own page)
 * reads as ranked.
 */
export type RankedState = "banned" | "unranked" | "placement" | "ranked";
export function rankedState(rank: RankView | null | undefined, banned: boolean): RankedState {
  if (banned) return "banned";
  if (!rank || (rank.placement && rank.placement.played === 0)) return "unranked";
  return rank.placement ? "placement" : "ranked";
}

// ---------------- Recent Matches ----------------

export type PillTone = "win" | "loss" | "draw" | "place";
export type RpTone = "gain" | "loss" | "none";

export interface RecentRow {
  key: string;
  at: number;
  /** What's drawn in the circle: their dressed pawn (a 1 v 1's opponent), the boss's face, or a small mode icon. */
  face: { kind: "pawn"; look?: ItemLook } | { kind: "boss"; id: string | null; name: string; icon: string } | { kind: "mode"; mode: "crowd" | "squads" | "classic" };
  pill: { text: string; tone: PillTone };
  title: string;
  /** "Ranked · 2h ago", "Casual · Oct 25". */
  sub: string;
  rp: { text: string; tone: RpTone };
  /** A fight against the Hidden Boss: how many of his three forms it beat (recluseFormsShown), drawn in the RP change's place. */
  forms?: number;
  /** A 1 v 1 game: its id for Download PGN (your own page only), and whether its moves are still kept (else the button is greyed). */
  pgn?: { game: string; kept: boolean };
}

/** "1st", "2nd", "3rd", "11th"; in another language, as its words write a place. */
export function nth(n: number): string {
  if (lang() !== "en") return n === 1 ? t("common.first") : t("common.nth", { n });
  const v = n % 100;
  return `${n}${["th", "st", "nd", "rd"][(v - 20) % 10] || ["th", "st", "nd", "rd"][v] || "th"}`;
}

/** "+18", "−14" (a real minus sign, as the design has it), "0", and "—" where it's not known or doesn't apply. */
export function rpChange(rp: number | null | undefined): { text: string; tone: RpTone } {
  if (typeof rp !== "number" || !Number.isFinite(rp)) return { text: "—", tone: "none" };
  if (rp > 0) return { text: `+${rp}`, tone: "gain" };
  if (rp < 0) return { text: `−${-rp}`, tone: "loss" };
  return { text: "0", tone: "none" };
}

const resultPill = (tone: RankedRecentGame["result"]): RecentRow["pill"] => ({ text: t(`profile.${tone}`), tone });

/**
 * A fight against the Hidden Boss (a boss battle against him): how many of his forms (RECLUSE_FORMS) to gray in its row (Eric, Nov 13:
 * "show like all three of his forms... gray out the ones you beat"). The stored count (results.forms_beaten); a row from before it was
 * kept: a won fight beat all three, anything else none known (none grayed). Null for every other row.
 */
export function recluseFormsShown(r: Pick<PublicProfile["recent"][number], "mode" | "bossId" | "won" | "formsBeaten">): number | null {
  if (r.mode !== "boss" || r.bossId !== HIDDEN_ROOM.boss) return null;
  const all = RECLUSE_FORMS.length;
  if (typeof r.formsBeaten === "number" && Number.isFinite(r.formsBeaten)) return Math.max(0, Math.min(all, Math.round(r.formsBeaten)));
  return r.won === true ? all : 0;
}

/**
 * The count a solo fight against him stores (App.tsx soloResult; core's recluseFormsAt, as online): Boss alone only (`mode` "boss"); his
 * four boards once phase 2 began (`simul` on the result); else the runner's boss, its form counted once it fell. Null for any other.
 */
export const soloFormsBeaten = (mode: string, boss: Parameters<typeof recluseFormsAt>[1], teamWon: boolean | null, simul?: unknown): number | null =>
  recluseFormsAt(mode === "boss", boss, teamWon === true, !!simul);

/**
 * One of the profile's other games (crowd, a raid, Squads, Classic) as a row. "Ranked" when it counted toward their rating (the
 * game's own flag: online, enough real players; the director's review, Oct 29: a 50 v 50 that moved your rating isn't casual),
 * else "Casual". A ranked 1 v 1, 50 v 50 or Squads match has its RP.
 */
function resultRow(r: PublicProfile["recent"][number], i: number, now: number): RecentRow {
  const sub = t(r.ranked === true ? "profile.rankedAgo" : "profile.casualAgo", { when: ago(r.playedAt, now) });
  // (A 50 v 50's or Squads' rank points since R2, Dec 5: "—" where none moved.)
  const base = { key: `r${r.playedAt}-${i}`, at: r.playedAt, sub, rp: rpChange(r.mode === "crowd" || r.mode === "squads" ? r.rp : null) };
  if (r.mode === "boss") {
    const def = bossDef(r.bossId);
    const known = !!(r.bossId || r.bossElo);
    const info = known ? bossInfo(r.bossElo ?? 0, r.bossId) : null;
    const forms = recluseFormsShown(r);
    // (Beaten: the boss fell. Anything else, including a result nobody recorded, is a loss.)
    return {
      ...base,
      ...(forms !== null ? { forms } : {}),
      face: { kind: "boss", id: def?.id ?? null, name: info?.name ?? t("profile.boss"), icon: info?.icon ?? "" },
      pill: resultPill(r.won === true ? "win" : "loss"),
      // (His row: his name alone, so his three forms fit whole beside it at every width, a 1280 laptop's narrow card too.)
      title: info ? (forms !== null ? info.name : t("profile.vs", { name: info.name })) : t("profile.bossBattle"),
    };
  }
  if (r.mode === "crowd") {
    // (A match with no team recorded: older ones, "everyone moves": the winner took 1st.)
    // (With teams, no winner is a draw: Dec 24. Someone who left has their loss.)
    const tone = r.won === null && r.team ? "draw" : (r.won ?? r.placement === 1) ? "win" : "loss";
    return { ...base, face: { kind: "mode", mode: "crowd" }, pill: resultPill(tone), title: t("common.crowd") };
  }
  const squads = r.mode === "squads";
  return {
    ...base,
    face: { kind: "mode", mode: squads ? "squads" : "classic" },
    pill: { text: nth(r.placement), tone: r.placement === 1 ? "win" : "place" },
    title: t(squads ? "common.squads" : "profile.classic"),
  };
}

/** A ranked 1 v 1 game as a row. */
function duelRow(g: RankedRecentGame, i: number, now: number): RecentRow {
  return {
    key: `d${g.at}-${i}`,
    at: g.at,
    // (An account since deleted has no look: the default pawn.)
    face: { kind: "pawn", look: g.opponent.look ?? undefined },
    pill: resultPill(g.result),
    title: t("profile.vs", { name: g.opponent.name || t("common.player") }),
    sub: t("profile.rankedAgo", { when: ago(g.at, now) }),
    // (Points: null in placements, for a game fair play held, and for games from before Oct 28, 2026: "—".)
    rp: rpChange(g.points),
    ...(g.game ? { pgn: { game: g.game, kept: g.pgn !== false } } : {}),
  };
}

/** How many games the card lists. */
export const RECENT_SHOWN = 5;

/**
 * The card's rows: the last `RECENT_SHOWN` games in any mode, newest first. The ranked 1 v 1 games (`RankedSummary.recent`, the
 * last five) and the profile's `recent` (crowd, raids, Squads, Classic) merged by time; a tie keeps the 1 v 1 game first.
 */
export function recentRows(ranked: RankedRecentGame[], recent: PublicProfile["recent"], now: number, limit = RECENT_SHOWN): RecentRow[] {
  return [...ranked.map((g, i) => duelRow(g, i, now)), ...recent.map((r, i) => resultRow(r, i, now))].sort((a, b) => b.at - a.at).slice(0, limit);
}

// ---------------- Equipped Cosmetics ----------------

/**
 * The order worn items are listed in (FrontDoor's WORN_ORDER: this file stays free of components). Not a ride (Oct 31): the
 * card's one row holds four tiles at most; its "View all" lists the ride.
 */
const WORN: readonly WornSlot[] = ["outfit", "skin", "head", "face", "weapon"];

export interface WornTile {
  slot: WornSlot;
  def: string;
  /** The item as it looks on them (colors, blotches), for ItemArt. */
  finish: NonNullable<ItemLook[WornSlot]>;
  name: string;
  /** "Skin · Opal & Opal", "Head · Opal": the slot, then the color's name (a second color too, if the item has one). */
  line: string;
  /** The rarity pill, colored as the shop colors it. */
  tier: { name: string; color: string };
}

export function wornTiles(look: ItemLook): WornTile[] {
  // (An outfit on, Nov 10: only it and eyewear show, so only they are listed.)
  const shown = shownLook(look);
  return WORN.flatMap((slot) => {
    const it = shown[slot];
    const d = it && itemDef(it.def);
    if (!it || !d) return [];
    const first = itemColor(it.color).name;
    const second = secondColor(it);
    const tier = tierInfo(d.tier);
    return [{ slot, def: it.def, finish: it, name: itemName(it), line: `${SLOT_NAMES[slot]} · ${second ? `${first} & ${itemColor(second).name}` : first}`, tier: { name: tier.name, color: tier.color } }];
  });
}
