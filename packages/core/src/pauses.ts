import { BOSS_ROSTER, bossDef, bossInText } from "./boss.ts";

/**
 * Kill switches (docs/areas/ops.md, "Kill switches"): parts of the game Eric can rest for a while from the Cloudflare
 * dashboard, each with a Worker runtime variable `PAUSE_<NAME>` (the server reads them: kill-switches.ts). While one is
 * resting, the app hides or disables its way in with its line below, and the server refuses new matches (or sales) for
 * it; matches already running finish normally.
 *   - "classic", "crowd", "raid", "squads": that mode online (its queue, new lobbies and parties);
 *   - "ranked1v1": 1 v 1 (PAUSE_RANKED1V1): its queue and new games (the bot game is reached only from the queue);
 *   - "autochess": casual Auto Chess between two people (PAUSE_AUTOCHESS): its queue and new games; the bot game goes on;
 *   - "solo": Solo and Boss alone (played in the browser: only the app can stop them);
 *   - "shop": the shop and crates (getting items, opening crates; your locker stays);
 *   - "friends": friends;
 *   - "town-chat": typing in the town square's chat (PAUSE_TOWN_CHAT): nobody sends, and nobody reads players' lines (the
 *     bosses' chatter goes on);
 *   - "rewards": XP and its rewards (PAUSE_REWARDS, Nov 9): games play and their results are kept, but no XP, daily reward or level
 *     reward is granted while it's on (the result's XP box says so). Levels reached are paid at the next counted game after it.
 *   - "leave-penalties": ranked's leave rules (PAUSE_LEAVE_PENALTIES, Nov 9; LEAVES): no dodge or leave is charged or marked, and no
 *     lockout or delayed queue applies while it's on (if they misfire). Games play as usual.
 *   - "mode-ranks": 50 v 50's and Squads' ranks (PAUSE_MODE_RANKS, Nov 30; MODE_RANKS_LIVE): matches play and their results are kept, but no mode rank
 *     is read, moved or shown while it's on (nobody's rank changes; a match ending meanwhile counts for nobody's rank).
 *   - "points-back": Rank Protection's points back (PAUSE_POINTS_BACK, Dec 2; server rank-protection.ts): a person's ban still lists
 *     what its opponents lost, but nothing is paid while it's on; it's all paid once it's off. Nothing in the app changes.
 *   - "signin": signing in (PAUSE_SIGNIN, Dec 3, the accounts audit): no code is emailed or checked and no Google sign-in starts or
 *     finishes while it's on; everyone already signed in stays signed in, and guests play as guests.
 *   - "payments": buying coins (PAUSE_PAYMENTS, Nov 26; the payments design's section 1): every Buy greyed with its line ("Buying is
 *     paused for a moment."), no new checkout or band answer; a checkout already paid is still credited, refunds still work.
 *   - "events": the Weekly Cup (PAUSE_EVENTS, Dec 3; docs/areas/events.md): sign-up closes and the Events card says so; an event already
 *     running finishes, and one due to start while it's on is cancelled for that week.
 *   - "trades": friend trades (PAUSE_TRADES, Dec 16; server trades-api.ts): no trade opens, changes, readies or moves copies while it's on;
 *     open trades stay as they were and can be looked at; the trade page says so.
 *   - "boss:<id>": one boss (PAUSE_BOSS_<ID>): never met, at random or picked.
 */
export const PAUSABLE = ["classic", "crowd", "raid", "squads", "ranked1v1", "autochess", "solo", "shop", "friends", "town-chat", "rewards", "leave-penalties", "mode-ranks", "points-back", "payments", "signin", "events", "trades"] as const;
export type Pausable = (typeof PAUSABLE)[number] | `boss:${string}`;

/** Every switch there is: the parts above, then one per boss in the roster. */
export const allPausable = (): Pausable[] => [...PAUSABLE, ...BOSS_ROSTER.map((b) => `boss:${b.id}` as const)];

/** Its Worker variable: PAUSE_SQUADS, PAUSE_BOSS_PIG, … (a boss's id in capitals, anything but letters and digits as _). */
export const pauseVariable = (what: Pausable): string =>
  `PAUSE_${what.startsWith("boss:") ? `BOSS_${what.slice(5)}` : what}`.toUpperCase().replace(/[^A-Z0-9_]/g, "_");

const NAMES: Record<(typeof PAUSABLE)[number], string> = {
  classic: "Classic is",
  crowd: "Crowd is",
  raid: "Online Boss Battles are",
  squads: "Squads is",
  ranked1v1: "1 v 1 is",
  autochess: "Auto Chess against people is",
  solo: "Solo and Boss alone are",
  shop: "The shop is",
  friends: "Friends are",
  "town-chat": "Town chat is",
  rewards: "Rewards are",
  "leave-penalties": "Leave penalties are",
  "mode-ranks": "Mode ranks are",
  "points-back": "Points back are",
  payments: "Buying coins is",
  signin: "Signing in is",
  events: "Events are",
  trades: "Trading is",
};

/** Parts whose line isn't "… resting for a bit": the town chat's field says this in its place (the director's line). */
const LINES: Partial<Record<(typeof PAUSABLE)[number], string>> = {
  "town-chat": "Chat is paused.",
  rewards: "Rewards are paused for a moment.",
  "leave-penalties": "Leave penalties are paused.",
  "mode-ranks": "Ranks for this mode are paused.",
  "points-back": "Points back are paused.",
  // (The payments design's line, section 1; core's BUY_LINES.paused.)
  payments: "Buying is paused for a moment.",
  signin: "Signing in is paused for a moment. You can keep playing as a guest.",
};

/** The short friendly line for a part that's resting: on its way in (the app), and in the server's refusal. */
export function pausedLine(what: Pausable): string {
  // (A boss as a sentence says him: "The Hidden Boss is …", "Wrangler is …"; bossInText.)
  const own = LINES[what as keyof typeof LINES];
  if (own) return own;
  const boss = what.startsWith("boss:") ? bossDef(what.slice(5)) : null;
  const who = what.startsWith("boss:") ? `${boss ? bossInText(boss.name, true) : "This boss"} is` : (NAMES[what as keyof typeof NAMES] ?? "This is");
  return `${who} resting for a bit. Back soon.`;
}

/** The bosses resting, from a list of switches that are off (their ids). */
export const bossesOff = (paused: readonly string[]): string[] => paused.filter((p) => p.startsWith("boss:")).map((p) => p.slice(5));
