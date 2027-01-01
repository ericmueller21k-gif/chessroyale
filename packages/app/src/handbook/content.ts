/**
 * The HunChess Handbook (Eric, Dec 1: "combine the how each mode works and put it in the HunChess handbook. That should contain
 * everything... even the legal stuff"). Its words live here, one entry per section, in the small Markdown-like format of
 * `markdown.ts`; the screen (`screens/Handbook.tsx`) draws them, then the privacy policy and the terms (`screens/Legal.tsx`) as its
 * last two sections. docs/decisions/2026-12-01-handbook.md.
 *
 * Keeping it true, and short:
 * - **What a player needs, never how we do it** (Eric, Dec 1: "I don't want us to explain how we do things, because then people can
 *   steal"). No engine names but the credits, no depths, thresholds, sample sizes or formulas, and never which device checks what
 *   ("that gives people an edge if they were to cheat").
 * - **Numbers only where a player needs them to play** (a time control, a cost, a crate's odds), and each from the game's own
 *   settings, never typed in.
 * - **Only what's live for players.** Nothing shelved, for admins first or still being built (Mercenary, Auto chess, bosses for
 *   admins first, ranks not shown yet).
 * - **Never name the Hidden Boss.**
 */
import { CHESS_FIRST, type PledgePoint } from "./chess-first.ts";
import { CHAMPION_VOICES, isChampion } from "../characters/champion-voices.ts";
import {
  CHAMPION_LINES,
  SHOP,
  WELCOME_GIFT,
  championOdds,
  championPrice,
  TRADES,
  TUTORIAL,
  CHEST_SLOTS,
  chestChampions,
  chestSure,
  TRACKERS,
  ETCH_TIERS,
  ETCH_TIER_NAMES,
  FORGE_LINES,
  tierChance,
  TOWER_SHOP,
  WEEKLY_CUP,
  LADDER,
  SOLO_PAY,
  BOSS_CLOCK,
  BOSS_CRATE_PRICE,
  BOSS_DIFFICULTY,
  SOLO_PARTY,
  BOSS_ROSTER,
  CRATES,
  CRATE_BONUS,
  WELCOME_CRATE,
  forgeCrateItems,
  MYTHIC_CRATE,
  BUY_LINES,
  PAYMENTS,
  dollars,
  CLAUS_CRATE_ODDS,
  CLAW,
  keyPrice,
  offerLine,
  offerPrice,
  bonusOddsLine,
  tutorialPool,
  fischerOdds,
  isPrize,
  crateDef,
  itemDef,
  itemColor,
  BOSS_CRATES,
  adminFirst,
  BOSS_CRATE_RIDERS,
  CROWD_PARTY_MAX,
  CROWD_SETTINGS,
  CROWD_VOTES,
  DEFAULT_SETTINGS,
  TIMEOUT_MOVE,
  BOSS_POWERS,
  ITEM_COLORS,
  ownColorsLine,
  GUEST,
  LEAVES,
  LEAVING,
  MODE_RANKS,
  PLAY_COINS,
  PURITY_BANDS,
  QUESTS,
  RAID_SETTINGS,
  RANKED_1V1,
  SQUADS,
  SUPPORT_EMAIL,
  TIERS,
  XP,
  controlLabel,
  emblemId,
  everyLevel,
  isPlayable,
  liveStrip,
  purityOddsText,
  romanDivision,
  tierItems,
  unlockBosses,
  zoneControl,
  type BossDef,
  type CrateDef,
  type PregameVote,
  type Settings,
  type SquadsSettings,
  type UltQuietSettings,
} from "@chessroyale/core";
import { clockLabel, defaultClock } from "@chessroyale/chess/squads";
import { anchorsOf, parse, plainText, type Block } from "./markdown.ts";
import { powersLine } from "../power-words.ts";
import { COIN_WORDS, count, gamesOfPlay, price } from "../payments.ts";

/** Everything the Handbook quotes. The defaults are the game's; tests pass changed ones. */
export interface HandbookSources {
  crowd: Settings;
  raid: Settings;
  crowdVotes: readonly PregameVote[];
  crowdPartyMax: number;
  ranked: typeof RANKED_1V1;
  /** The season shown (LADDER.season: none is stored yet, Dec 3). */
  season: number;
  leaves: typeof LEAVES;
  /** 50 v 50's and Squads' own ranks (R2, Dec 5): their placement matches. */
  modeRanks: typeof MODE_RANKS;
  squads: SquadsSettings;
  roster: readonly BossDef[];
  /** The bosses unlocked by a win this reader has unlocked (unlocks.ts): the only ones of those the Handbook tells. None for a guest. */
  unlocked: readonly string[];
  bossClock: typeof BOSS_CLOCK;
  soloParty: { bots: number };
  difficulty: readonly { label: string }[];
  crates: readonly CrateDef[];
  /** Every boss crate's strip and riders (they share one template: core's bossCrate), and its boss ride's colors (Dec 5). */
  bossCrate: CrateDef;
  bossRideColors: readonly string[];
  /** Whether a boss players can meet has more than one ride in its crate. */
  severalRides: boolean;
  mythicCrate: CrateDef;
  /** An opening's chance of a bonus item (CRATE_BONUS). */
  crateBonus: number;
  colors: readonly { name: string; weight: number }[];
  purity: readonly { low: number; high: number; weight: number }[];
  itemTiers: readonly { id: string; name: string }[];
  bossCratePrice: typeof BOSS_CRATE_PRICE;
  /** Boingo's claw machine: one play's chance at its boss's crate (CLAW.winChance; the terms promise every crate's odds here, Dec 3). */
  clawWinChance: number;
  /** The crates won, never sold (Dec 24: the terms' promise again): what the Welcome and Forge Crates choose from, and the Claus Crate's Legendary share. */
  wonCrates: { welcome: number; forge: number; clausLegendary: number };
  xp: typeof XP;
  playCoins: typeof PLAY_COINS;
  quests: typeof QUESTS;
  leaving: { awayMs: number };
  /** Buying coins: the packs, who may buy, refunds and the pause (PAYMENTS). */
  payments: typeof PAYMENTS;
  /** A crate key's price in coins as the shop's card shows it and the server charges it (core's keyPrice; Dec 3, the Crate Key sells for coins). */
  keyPrice: number;
  /**
   * The crates and the bundle the Shop sells for coins (Dec 13): their prices as the cards show them and the server charges them (core's
   * offerPrice), and what the Boss Crate and the bundle give with their odds, in the words their buy pop-ups show (core's offerLine).
   */
  shopCrates: { winter: number; beta: number; spring: number; boss: number; bundle: number; bossLine: string; bundleLine: string };
  /** The random champion (Dec 21): its price, the champions in the roll and the ones in the Welcome Champion Capsule (none: not on sale, or no capsule, so not said). */
  champions: { price: number; roll: readonly string[]; capsule: readonly string[] };
  /** The timeout limit (TIMEOUT_MOVE.safeAllowed): how many timeouts in a game get the safe move before a random one. */
  timeout: { safeAllowed: number };
  /** The quiet around an ultimate (BOSS_POWERS.ultQuiet): no other power of a boss's the turn before, during, and after it. */
  ultQuiet: UltQuietSettings;
}

export const HANDBOOK_DEFAULTS: HandbookSources = {
  crowd: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS },
  raid: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS },
  crowdVotes: CROWD_VOTES,
  crowdPartyMax: CROWD_PARTY_MAX,
  ranked: RANKED_1V1,
  season: LADDER.season,
  leaves: LEAVES,
  modeRanks: MODE_RANKS,
  squads: SQUADS,
  timeout: TIMEOUT_MOVE,
  ultQuiet: BOSS_POWERS.ultQuiet,
  roster: BOSS_ROSTER,
  unlocked: [],
  bossClock: BOSS_CLOCK,
  soloParty: SOLO_PARTY,
  difficulty: BOSS_DIFFICULTY,
  crates: CRATES,
  bossCrate: BOSS_CRATES[0]!,
  bossRideColors: BOSS_CRATE_RIDERS.exclusiveColors,
  // (Never for a boss in the game for admins first: the Handbook hints at no boss a player can't meet.)
  severalRides: BOSS_CRATES.some((c) => c.rides.length > 1 && !adminFirst({ id: c.boss })),
  mythicCrate: MYTHIC_CRATE,
  crateBonus: CRATE_BONUS.chance,
  colors: ITEM_COLORS,
  purity: PURITY_BANDS,
  itemTiers: TIERS,
  bossCratePrice: BOSS_CRATE_PRICE,
  clawWinChance: CLAW.winChance,
  wonCrates: {
    welcome: WELCOME_CRATE.items.length,
    forge: forgeCrateItems().length,
    clausLegendary: CLAUS_CRATE_ODDS.legendary / Object.values(CLAUS_CRATE_ODDS).reduce((sum, w) => sum + w, 0),
  },
  xp: XP,
  playCoins: PLAY_COINS,
  quests: QUESTS,
  leaving: LEAVING,
  payments: PAYMENTS,
  keyPrice: keyPrice(),
  shopCrates: {
    winter: offerPrice("gift"),
    beta: offerPrice("beta"),
    spring: offerPrice("spring"),
    boss: offerPrice("boss"),
    bundle: offerPrice("bundle"),
    bossLine: offerLine("boss"),
    bundleLine: offerLine("bundle"),
  },
  champions: { price: championPrice(), roll: SHOP.champions.roll, capsule: WELCOME_GIFT.championCapsule },
};

// ---------------- Numbers as words ----------------

/** A number as players read it: thousands separated, at most `dp` decimals, no trailing zeros. */
export const num = (x: number, dp = 2) => {
  const r = Math.round(x * 10 ** dp) / 10 ** dp;
  return r.toLocaleString("en-US", { maximumFractionDigits: dp });
};
const pct = (x: number, dp = 1) => `${num(x * 100, dp)}%`;
const n = (x: number, word: string, plural = `${word}s`) => `${num(x)} ${x === 1 ? word : plural}`;
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0);
/** "a", "a and b", "a, b and c" ("or" with `word`). */
const list = (xs: readonly string[], word = "and") => (xs.length < 2 ? (xs[0] ?? "") : `${xs.slice(0, -1).join(", ")} ${word} ${xs.at(-1)}`);
/** The crates whose items never trade, with the ones that do all the same (TRADES.lockedCrates, lockedCratesExcept): " the Claus Crate's items other than Santa's Board,". */
const lockedCrateWords = () =>
  TRADES.lockedCrates
    .map((id) => {
      const but = (crateDef(id)?.items ?? []).filter((def) => TRADES.lockedCratesExcept.includes(def)).map((def) => itemDef(def)?.name ?? def);
      return ` the ${crateDef(id)?.name ?? id}'s items${but.length ? ` other than ${list(but)}` : ""},`;
    })
    .join("");
const lockoutWords = (min: number) => (min >= 60 && min % 60 === 0 ? n(min / 60, "hour") : n(min, "minute"));

// ---------------- The sections ----------------

export interface HandbookSection {
  id: string;
  title: string;
  body: string;
}

/** Chess first (Eric, Dec 1): our commitment, the Handbook's first page and where the wordmark's "Chess first ⓘ" opens. */
function chessFirst(): HandbookSection {
  const C = CHESS_FIRST;
  const A = C.antiCheat;
  const R = C.rankProtection;
  const point = (p: PledgePoint) => `- **${p.lead}** ${p.text}`;
  return {
    id: "chess-first",
    title: "Chess first",
    body: `
${C.intro}

${C.points.map(point).join("\n")}

### ${A.title} {#${A.anchor}}

${A.lead}

${A.points.map((p) => `- ${p}`).join("\n")}

### ${R.title} {#${R.anchor}}

${R.lead}

${R.points.map((p) => `- ${p}`).join("\n")}
`,
  };
}

/** A vote's options in the game's own words: "**Strong**: the best of your team's top 3 picks is played. …". */
const voteLabels = (v: PregameVote | undefined) => `${list((v?.options ?? []).map((o) => `**${o.label}**`), "or")}.`;
const voteWords = (v: PregameVote | undefined) => (v?.options ?? []).map((o) => `**${o.label}**${o.blurb ? `: ${o.blurb.charAt(0).toLowerCase()}${o.blurb.slice(1)}` : ""}.`).join(" ");
const voteDefault = (v: PregameVote | undefined) => v?.options[v.defaultOption]?.label ?? "";

/** Ranked 1 v 1: the mode, the time-control vote, how a game ends, ranks, and the cost of leaving early (every number from settings). */
function ranked(src: HandbookSources): HandbookSection {
  const R = src.ranked;
  const L = src.leaves;
  const z = (id: "bullet" | "blitz" | "rapid") => controlLabel(zoneControl(id, R));
  const def = R.controls.find((c) => c.id === R.defaultControl) ?? R.controls[0]!;
  const tiers = R.tiers.map((t) => t.name);
  const tops = [...R.topTiers].sort((a, b) => b.top - a.top).map((t) => t.name);
  const [first, again] = [L.dodgeRp[0]!, L.dodgeRp[L.dodgeRp.length - 1]!];
  const locks = L.dodgeLockoutMin.filter((m) => m > 0);
  return {
    id: "ranked",
    title: "1 v 1 · Ranked chess",
    body: `
**1 v 1 is normal chess against one opponent, for rank.** You're matched with someone near your strength. The queue also includes computer practice players we run. They can move your rank like any opponent, and they appear on the ladder.

- **You vote on the clock before move 1:** **${z("bullet")}**, **${z("blitz")}** or **${z("rapid")}**. No vote means ${controlLabel(def)}.
- **Your first ${n(R.placements.games, "game")} place you.** Each rank up to ${tiers.at(-1)} has ${n(R.divisions, "division")}.
- **This is Season ${src.season}.** It has no end date yet, and your rank stays where it is while you're away.

!emblems ${[...R.tiers.map((t) => emblemId(t.name, R.divisions)), ...tops.map((t) => emblemId(t, null))].join(" ")}

- **Only your first ${n(R.pair.gamesPerDay, "game")} a day against the same person are ranked,** and together they can't earn you more than ${num(R.pair.pointsPerDay)} RP.
- **Once you've played ${n(R.newAccounts.games, "ranked game")}, a game against an account with fewer moves your rank half as much,** win or lose. Games against such accounts can earn you at most ${num(R.newAccounts.pointsPerDay)} RP a day, counting what you lose to them.
- **Leaving early costs rank points.** Leaving before the game starts is a dodge: ${num(first)} RP, then ${num(again)} RP and a lockout of up to ${lockoutWords(Math.max(...locks))}. Quitting in the first moves costs ${n(L.leaveRp, "RP", "RP")} on top of the loss.
- **If your connection drops,** reopen the app to get back in.
`,
  };
}

/** 50 v 50: two teams of 50, the votes, picks and cuts, down to a 1 v 1. */
function crowd(src: HandbookSources): HandbookSection {
  const C = src.crowd;
  const team = C.lobbySize / 2;
  const vote = (id: string) => src.crowdVotes.find((v) => v.id === id);
  // (The two votes during the game: CROWD_MIDGAME, and the cut the time vote follows.)
  const mid = C.crowdMidgame;
  const timeKeep = mid ? C.crowdCuts?.[mid.timeAfterCut - 1]?.keep : undefined;
  const midLines = mid
    ? `- **Two more votes come during the game, and only the players still in vote.** After the first cut you choose to play on, start over from a random opening, or start over from the beginning. The choice doesn't change anyone's score.
- **When ${num(timeKeep ?? 4)} are left on each side, you vote on the time:** keep it the same, double it, or give each player ${num(mid.extraTimes)} extra ${num(mid.extraSeconds)}-second periods for when their time runs out.
`
    : "";
  // (What a cut leaves of a score: `crowdCarry`.)
  const kept = C.crowdCarry === undefined || C.crowdCarry === 1 ? "" : ` After each cut, everyone still in keeps ${C.crowdCarry === 0.5 ? "half" : `${num(Math.round(C.crowdCarry * 100))}%`} of their score.`;
  return {
    id: "crowd",
    title: "50 v 50 · Crowd chess",
    body: `
**${num(C.lobbySize)} players play one game as two teams of ${num(team)}.** On your team's turn, everyone on it picks a move.

Three votes come before move 1:
${["pick", "start", "speed"].map((id) => `- **${vote(id)?.title ?? id}** ${id === "speed" ? voteLabels(vote(id)) : voteWords(vote(id))} No vote means ${voteDefault(vote(id))}.`).join("\n")}

- **The closer your pick is to the best move, the more you score.** Not picking scores the same as your team's worst pick.${C.crowdMisses ? ` If you miss more than ${n(C.crowdMisses.allowed, "move")} in a game, you're removed, and it counts as a loss.` : ""}
- **If nobody on your team picks in time, a move is played for the team.** The first ${n(src.timeout.safeAllowed, "time")} in a game it's a weaker move that won't give a piece away, and after that it's a random move.
- **The lowest scorers on each side are cut** as the game goes on, and the last player on each side finishes it 1 v 1.${kept}
${midLines}- **You start with ${n(C.powerUpsAtStart, "power-up")}.** Each one shows you the best moves for that turn.
- **You can bring up to ${n(src.crowdPartyMax - 1, "friend")},** or play against bots.
- **Online 50 v 50 has a rank of its own,** on the same tiers as 1 v 1. Where you finish and how well you pick, compared with the other people in the match outside your party, move it. Your first ${n(src.modeRanks.crowd.placements, "match", "matches")} place you. Small matches have a daily limit on rank points.
- **Leaving a match early** puts you in the lowest place still open and costs ${n(src.leaves.leaveRp, "RP", "RP")} more. Leave ${num(src.leaves.lockAt)} of your last ${num(src.leaves.window)} ranked matches and 50 v 50 is locked for ${n(src.leaves.lockHours, "hour")}.
`,
  };
}

/** Squads: 8 squads of 4, a knockout bracket of Relay, Pairs and the team vote, one clock for the tournament. */
function squads(src: HandbookSources): HandbookSection {
  const Q = src.squads;
  const clocks = list(Q.clocks.map((c) => `**${clockLabel(c)}**`), "or");
  return {
    id: "squads",
    title: "Squads",
    body: `
**${num(Q.squadCount)} squads of ${num(Q.squadSize)} play a knockout.** Come alone or with up to ${n(Q.partyMax - 1, "friend")}, and bots fill any empty seats.

- **Round 1 is Relay, on ${n(Q.boards.relay, "board")}.** Your squad takes turns in a fixed order, and you need to win ${num(Math.ceil((Q.boards.relay + 1) / 2))}.
- **Round 2 is Pairs, on ${n(Q.boards.pairs, "board")}.** You and a partner both pick, and a coin decides whose move is played. To play a move for sure, both pick it and spend one of your squad's ${n(Q.tokens.perMatch, "same-move token")}.
- **The final is a team vote on one board.** Your whole squad picks, and the most-picked move is played.
- **Each squad has one clock for the whole tournament,** voted before round 1: ${clocks}.
- **If you don't move in time, a move is played for you.** The first ${n(src.timeout.safeAllowed, "time")} in a match it's a weak move that won't give a piece away, and after that it's a random move.
- **Squads has a rank of its own,** on the same tiers as 1 v 1. Only your squad's place counts, compared with the other squads that have people in them. Your first ${n(src.modeRanks.squads.placements, "match", "matches")} place you.
- **Leaving after the bracket starts** counts as the lowest place your squad could still finish and costs ${n(src.leaves.leaveRp, "RP", "RP")} more. Leave ${num(src.leaves.lockAt)} of your last ${num(src.leaves.window)} ranked matches and Squads is locked for ${n(src.leaves.lockHours, "hour")}.
`,
  };
}

/**
 * The Weekly Cup (Dec 3; docs/areas/events.md): when, the format, who may enter, the prizes and the secret chest, fair play before payouts,
 * and its official rules (`#weekly-cup-rules`, linked from the event's page: docs/decisions/2026-12-03-weekly-cup-legal.md). Every number
 * from WEEKLY_CUP.
 */
function weeklyCup(): HandbookSection {
  const C = WEEKLY_CUP;
  const place = (i: number) => `${i}${i % 10 === 1 && i % 100 !== 11 ? "st" : i % 10 === 2 && i % 100 !== 12 ? "nd" : i % 10 === 3 && i % 100 !== 13 ? "rd" : "th"}`;
  const prizes = C.prizes.map((c, i) => `${place(i + 1)} ${num(c)}`).join(", ");
  return {
    id: "weekly-cup",
    title: C.name,
    body: `
**The ${C.name} is a free tournament every Saturday at 2:00 PM New York time.**

- **It's ${n(C.rounds, "round")} of Blitz 3+2.** Each round pairs you with someone on the same score, and a win is 1 point and a draw ½. More players add a round or two.
- **Sign up any time in the week before.** Check in during the last ${n(C.checkInMinutes, "minute")}, or join late until round ${num(C.lateJoinThrough)} begins.
- **If you don't move in your first ${n(C.firstMoveSeconds, "second")}, you lose that game** and sit out until you tap I'm back.
- **You can offer a draw from move ${num(C.drawFromMove)}.** A game can still end in a draw sooner by repetition, stalemate or too little material to mate.
- **Your games earn XP and coins as usual,** and they don't change your rank.
- **The top ${num(C.prizes.length)} win coins:** ${prizes}. With fewer players fewer places are paid, one for every ${num(C.paidPer)} who check in. 1st also wins a secret chest, once per account.
- **To enter you need an account in the US or Canada** that's at least ${n(C.minAccountDays, "day")} old with ${n(C.minRatedGames, "ranked 1 v 1 game")}. Each person plays on one account.

### Weekly Cup rules {#weekly-cup-rules}
This section is the ${C.name}'s official rules. Along with everything above:
- **HunChess LLC runs the ${C.name}.**
- **At least ${n(C.minEntrants, "player")} must check in,** or that week's event is called off.
- **An event ends early when no pairing without a rematch is left.** The rounds played are its rounds, and its prizes are paid as usual.
- **Winners are decided by points.** Players on the same points are placed by Buchholz Cut 1, then Buchholz, then Sonneborn-Berger, then the most games won, and then, if they have all played each other, the points they scored in those games.
- **Players level on all of these share the place.** They split the coins of the places they cover evenly, rounded up to a whole coin.
- **To win a prize you must finish at least one game played over the board and score more than 0 points.** A paid place whose player doesn't meet this isn't paid, and nobody moves up into it.
- **The prizes never go down once sign-up opens.**
- **Prizes are paid once the fair-play checks are done and a person at HunChess has reviewed the results.** The checks take up to ${n(C.holdHours, "hour")}.
- **A player found cheating is disqualified,** and the places move up. If the prizes are already paid, a player who moves up gets the difference, and the other players keep what they were paid.
- **Coins and items have no cash value** and can't be exchanged for money.
- **We may cancel or move a week's event before it starts,** and we say so on the Events card. If something goes wrong while one runs, we may cancel it, and a canceled event pays no prizes.
- **Your name, look and results show publicly** on the event's standings and in Past winners.
`,
  };
}

/** Bosses: Boss Battle, powers and the rage meter, your champion, each boss's powers in the boss menu's own words, Chess Town. */
/** The quiet around a boss's ultimate, in a player's words (BOSS_POWERS.ultQuiet): a line of the Powers list, or none when it's off. */
function quietLine(q: UltQuietSettings): string {
  if (!q.on) return "";
  const from = q.before > 0 ? "its ultimate's warning" : "the start of its ultimate";
  const to = q.after > 0 ? (q.after === 1 ? "the turn after it ends" : `${n(q.after, "turn")} after it ends`) : "its end";
  return `- A boss uses no other power from ${from} through ${to}.${q.floorWide ? " On a Battle Tower floor, the other bosses wait too." : ""}\n`;
}

function bosses(src: HandbookSources): HandbookSection {
  const meet = src.roster.filter(isPlayable);
  // (A boss unlocked by a win is told only to an account that has unlocked him: Eric, Dec 26, "it's, like, giving away things".)
  const won = unlockBosses(src.roster).filter((b) => src.unlocked.includes(b.id));
  const line = (b: BossDef) => `- **${b.name}**: ${powersLine(b)}.`;
  const clock = `${num(src.bossClock.bankSeconds / 60)} + ${num(src.bossClock.incrementSeconds)}`;
  return {
    id: "bosses",
    title: "Bosses",
    body: `
**You fight a boss on a ${clock} clock.** You can bring up to ${n(src.soloParty.bots, "bot")}. To play with friends, use the Battle Tower in Chess Town.

**Chess Town** is where players meet and chat, and where the bosses have their homes and shops.

### Powers {#powers}
- Each boss uses a passive power every few turns, and its ultimate when its rage meter fills. The meter fills faster when the boss loses pieces.
${quietLine(src.ultQuiet)}- Powers never leave you without a legal move, and the clock stops while they play out.

### Your champion {#god-king}
Your champion fights on your side in every boss battle and has ${n(src.raid.kingChargesMax, "charge")}:
- **Play this move:** your champion plays a strong move for you.
- **Strike:** your champion hits the boss, and its next move is a weak one.
- **Last Stand:** once a battle, your champion takes back a disastrous move.

### The bosses {#boss-list}
${meet.map(line).join("\n")}
${won.map((b) => `${line(b)}${b.id === "stranger" ? "\n  - From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real. He also brings two ultimates each battle, from his storm, Gravity Well, which pulls pieces toward the middle, and Soul Blade, which takes one of his bishops or knights and one of your rooks off the board.\n  - In Boss Battle he brings his storm once you've won floor 10, Gravity Well after floor 20 and Soul Blade after floor 30." : ""}`).join("\n")}

### The Battle Tower's shop {#tower-shop}
- Every floor you win in the Battle Tower pays tickets, which you spend at the seal's shop in the tower's lobby. Tickets and items last for one climb, and he gives you ${n(TOWER_SHOP.startTickets, "ticket")} to get you started.
- On a floor you win, each best move you find pays one more ticket, up to ${TOWER_SHOP.bestMove.perFloor}.
- His counter shows three items. Rarer items show up more often the higher you climb, and more kinds unlock as your best floor rises.
- You can hold three items. Between floors, the seal will buy back anything you hold for half of what you paid.
- The piece items, from the Extra Pawn to Queen's Return, each add a piece to your side when their moment comes, and the game picks the square. An item whose moment never comes stays with you for the next floor.
- You use other items from your champion's menu on your turn, and using one doesn't use your move. No move made on a Crystal Ball's turn earns a best-move ticket. You can roll the Dice Block once a floor.
`,
  };
}

/** Fair play: what we do and what's asked of you, never how cheating is found. Conduct, chat and leaving a match. */
function fairPlay(src: HandbookSources): HandbookSection {
  return {
    id: "fair-play",
    title: "Fair play",
    body: `
- **Help from an engine, another device or another person is cheating.** We look for it in several ways and don't say how.
- **An account under review is held off the rankings.** You can appeal a ban at ${SUPPORT_EMAIL}.
- **To report a player, tap their name.** A report alone never bans anyone.
- **Chat is off until you turn it on.** Slurs, swearing, links and contact details are blocked.
- **If you stream, turn on Do Not Disturb (Streamer mode) in Settings.** It stops invites and friend requests, and hides your lobby and party codes.
- **To leave a match, resign from the gear.** Online, a bot takes your seat and it counts as a loss. If your connection drops in a team match, you have ${n(Math.round(src.leaving.awayMs / 60_000), "minute")} to come back to your seat.
`,
  };
}

/** Crates and items: cosmetic only, how a crate opens, and every chance (the terms promise the odds here). */
function crates(src: HandbookSources): HandbookSection {
  const name = (id: string) => (id === "fischer" ? "Transcendent" : id === "rider" ? "Rider" : (src.itemTiers.find((t) => t.id === id)?.name ?? id));
  // (The series crates' columns, then the boss crates', Dec 5: they have the rider tile.)
  const columns = [...src.crates, src.bossCrate];
  const strips = columns.map((c) => {
    const live = liveStrip(c);
    const total = sum(live.map((x) => x.weight)) || 1;
    return new Map(live.map((x) => [x.tier as string, x.weight / total]));
  });
  const tiers = [...new Set(columns.flatMap((c) => c.strip.map((x) => x.tier as string)))];
  const stripRows = tiers.map((t) => `| ${name(t)} | ${strips.map((m) => (m.has(t) ? pct(m.get(t)!) : "–")).join(" | ")} |`).join("\n");
  // (Transcendent's second spin, crate by crate: its tiers with items.)
  const second = [
    ...new Set(
      src.crates.map((c) => {
        const f = c.fischer.filter((x) => tierItems(c, x.tier).length > 0);
        const total = sum(f.map((x) => x.weight)) || 1;
        return f.map((x) => `${name(x.tier)} ${pct(x.weight / total, 0)}`).join(", ");
      }),
    ),
  ].join("; ");
  const cTotal = sum(src.colors.map((c) => c.weight)) || 1;
  const colors = src.colors.map((c) => `| ${c.name} | ${pct(c.weight / cTotal)} |`).join("\n");
  // (The boss crates' rider tile and their boss ride's colors, Dec 5.)
  const riders = (src.bossCrate.riders ?? []).map((id) => itemDef(id)?.name ?? id);
  const rideColors = src.bossRideColors.map((id) => itemColor(id).name);
  const onlyHere = src.bossRideColors.filter((id) => !src.colors.some((c) => c.name === itemColor(id).name)).map((id) => itemColor(id).name);
  const pTotal = sum(src.purity.map((b) => b.weight)) || 1;
  const purity = src.purity.map((b) => `| ${b.low === b.high ? `exactly ${num(b.low, 1)}%` : `${num(b.low, 1)}% to ${num(b.high, 1)}%`} | ${purityOddsText(b.weight, pTotal)} |`).join("\n");
  const X = src.xp;
  const bp = src.bossCratePrice;
  // (The Shop's crates for coins, Dec 13: each price, and the Boss Crate's and the bundle's odds as their pop-ups say them.)
  const S = src.shopCrates;
  const series =
    S.winter === S.beta && S.beta === S.spring
      ? `A Winter Crate, a Beta Crate or a Spring Crate costs ${n(S.winter, "coin")}`
      : `A Winter Crate costs ${n(S.winter, "coin")}, a Beta Crate ${n(S.beta, "coin")} and a Spring Crate ${n(S.spring, "coin")}`;
  // (Crates whose items are their own, Dec 17: the Spring Crate; and its Carrot Sword's own color odds.)
  const only = src.crates.filter((c) => c.only).map((c) => `**The ${c.name.split(" · ")[0]}'s items** come from no other crate.${ownColorsLine(c) ? ` ${ownColorsLine(c)}` : ""}`);
  // (The Mythic Crate: each item's share of its one spin, by tier, and its own prize's.)
  const my = src.mythicCrate;
  const myOdds = fischerOdds(my);
  const myTier = (t: string) => {
    const items = myOdds.filter((x) => !isPrize(my, x.item) && itemDef(x.item)?.tier === t);
    return items.length ? `${n(items.length, `${name(t)} item`)}, ${pct(items[0]!.weight / 100, 1)} each` : "";
  };
  const prize = (myOdds.find((x) => isPrize(my, x.item))?.weight ?? 0) / 100;
  const mythic = [myTier("legendary"), myTier("mythic"), prize ? `its own Mythic prize, ${pct(prize, 1)}` : ""].filter(Boolean).join("; ");
  // (The random champion, Dec 21, and the free one in the Welcome Champion Capsule, with the odds their "Show odds" have.)
  const C = src.champions;
  const rolls = (roll: readonly string[], who: string, whose: string) => {
    const odds = championOdds([], roll);
    const names = odds.champions.map((c) => (isChampion(c.id) ? CHAMPION_VOICES[c.id].title : c.id));
    return `
- **${who} ${names.length === 1 ? names[0] : `one of ${n(names.length, "champion")}, each equally likely`}${names.length === 1 ? ".**" : `:** ${list(names, "or")}.`} ${CHAMPION_LINES.again}
- **${whose} color is random:** ${list(odds.chromas.map((c) => `${c.name} (${pct(c.chance, 2)})`), "or")}.`;
  };
  const fights = "Your champion fights in the God King's place in your boss battles. When you win a 1 v 1, your opponent sees it on the final board too.";
  const sold = C.roll.length ? `
- **A random champion costs ${n(C.price, "coin")}.** ${fights} You can't trade champions. In Belgium, the Shop doesn't sell them.${rolls(C.roll, "You get", "The champion's")}` : "";
  // (Its own odds only where they aren't the Shop's, said just above.)
  const same = C.capsule.join() === C.roll.join();
  const champion = sold + (C.capsule.length ? `
- **Every account gets one free Welcome Champion Capsule.** It holds a random champion${same ? " with the same odds" : ""}.${sold ? "" : ` ${fights}`} You can open it from level ${WELCOME_GIFT.openLevel}, in Belgium too${sold ? "" : ", and you can never trade the champion"}.${same ? "" : rolls(C.capsule, "The capsule holds", "Its champion's")}` : "");
  // (The tutorials' free crates and the Welcome Chest, once the tutorials are out for players.)
  const pool = TUTORIAL.crates ? tutorialPool().length : 0;
  const chest = TUTORIAL.live ? `${pool ? `
- **You get a free crate the first time you finish each tutorial.** It's one of ${n(pool, "crate")}, each equally likely, at that crate's own odds. Its item can never be traded or etched.` : ""}
- **The Welcome Chest** is your prize for finishing every tutorial. It gives ${n(CHEST_SLOTS.length, "item")}${chestSure() ? ", and one of them is always Legendary or Mythic" : ""}.${C.capsule.length && chestChampions().length ? " It also gives a random champion." : ""} None of it can be traded. The chest's page shows every chance.` : "";
  return {
    id: "crates",
    title: "Crates and items",
    body: `
**Everything here is cosmetic.** Items dress your pawn.

- **Each crate opens with one key.** A boss's crate and the Welcome, Forge and Claus Crates need none. You earn crates and keys as you play (see [XP, quests and coins](#xp)).
- **The Shop sells crates for coins.** ${series}. A Boss Crate costs ${n(S.boss, "coin")}. ${S.bossLine} In Belgium, the Shop doesn't sell crates or crate keys for coins.
- **The Crate + Key Bundle costs ${n(S.bundle, "coin")}.** ${S.bundleLine}${champion}
- **Boss battles that earn full coins can also give you boss tokens.** A boss's shop in Chess Town sells its crate for ${n(bp.tokens, "token")}, or for ${n(bp.withKey.tokens, "token")} and ${n(bp.withKey.keys, "key")}.
- **Boingo's claw machine** takes one boss token a play and wins that boss's crate ${pct(src.clawWinChance, 0)} of the time.
- **The Welcome Crate** gives one of ${n(src.wonCrates.welcome, "ride")} and **the Forge Crate** one of ${src.wonCrates.forge} Legendary and Mythic items, each equally likely. **The Claus Crate** gives a Legendary item ${pct(src.wonCrates.clausLegendary, 0)} of the time and a Mythic one ${pct(1 - src.wonCrates.clausLegendary, 0)}.${chest}
- **Each item rolls a tier, a color and a purity.** Our server opens every crate.

| Box | ${src.crates.map((c) => c.name).join(" | ")} | Boss crates |
|${columns.map(() => "---|").join("")}---|
${stripRows}

**Transcendent** is a second spin: ${second}.

**Boss crates** hold the Beta Crate's hats, shades and gear in their boxes, and their Transcendent spin gives only their boss's own rides.${src.severalRides ? " When a boss has more than one ride, the crate's page shows the chance of each." : ""} Landing on Rider gives one of ${n(riders.length, "ride")}, each equally likely: ${list(riders)}. A boss's ride from its own crate always comes in ${list(rideColors, "or")}, each equally likely, and ${list(onlyHere)} ${onlyHere.length > 1 ? "come" : "comes"} from no other crate.

**The Mythic Crate** is all Transcendent spins: ${mythic}.
${only.map((line) => `\n${line}\n`).join("")}
**Bonus items:** ${bonusOddsLine(src.crateBonus)}

| Color | Chance |
|---|---|
${colors}

| Purity | Chance |
|---|---|
${purity}
`,
  };
}

/** XP, levels, quests and coins: what earns them, in a few lines. */
function xp(src: HandbookSources): HandbookSection {
  const X = src.xp;
  const P = src.playCoins;
  const Q = src.quests;
  return {
    id: "xp",
    title: "XP, quests and coins",
    body: `
- **Every game of ${num(X.minMoves)} moves or more that you finish earns XP.** A 50 v 50 that cuts you sooner earns it too. Longer games earn more, a win adds up to ${num(X.win)}, and each level takes ${num(X.perLevel)} XP.
- **Guests can try the first ${num(GUEST.bosses)} bosses for ${num(GUEST.trialMinutes)} minutes.** Signing up is free and opens everything else, including XP.
- **Your first game each day with ${num(X.dailyMinMoves)} or more moves of your own** gives +${num(X.dailyBonus)} XP and a crate.${X.firstDailyKeys ? ` Your very first one also gives ${X.firstDailyKeys === 1 ? "a crate key" : n(X.firstDailyKeys, "crate key")}.` : ""}
- **Play one of those every day to build a day streak.** Day 3 of each week of your streak adds a crate key, and day 7 adds a boss crate of your choice. You can miss one day in any 7 and keep your streak.
- **Leveling up** gives ${n(X.levelCrates, "crate")} and ${n(X.levelKeys, "key")} ${everyLevel(X.levelRewardEvery)}, and a boss crate of your choice every ${num(X.bossCrateEvery)}th level.
- **You get ${num(Q.dailyPerDay)} daily quests and 1 weekly quest**, and can reroll each daily once a day for free.
- **Most games that earn XP also earn coins,** up to ${num(P.perDay)} a day, with a bonus for wins.
- **Games against bots, boss battles you fight alone or with bots and Battle Tower floors earn XP, your daily crate and up to ${num(SOLO_PAY.coinsPerDay)} coins a day, but no boss tokens.** The same goes for boss raids nobody else joins.
- **A level you reach in one of these games** gives its rewards in a later game that earns full coins, like a 50 v 50 or a 1 v 1.
- **A new day starts at ${String(X.dayStartUtcHour).padStart(2, "0")}:00 UTC,** which is midnight Pacific in winter and 1 AM in summer.
`,
  };
}

/** A country's name as the terms say it, from its code (PAYMENTS.buyers.countries). */
const COUNTRY_NAMES: Readonly<Record<string, string>> = { US: "the United States", CA: "Canada" };
const REGION_NAMES: Readonly<Record<string, string>> = { "CA-SK": "Saskatchewan", "CA-MB": "Manitoba" };
/** Where in those countries packs aren't sold, as the terms add it (PAYMENTS.buyers.notIn): ", except in Saskatchewan or Manitoba", or nothing. */
export const exceptRegions = (codes: readonly string[], countries: readonly string[]) => {
  const names = codes.filter((c) => countries.includes(c.slice(0, 2))).map((c) => REGION_NAMES[c] ?? c);
  return names.length ? `, except in ${list(names, "or")}` : "";
};
export const countryNames = (codes: readonly string[]) => list(codes.map((c) => COUNTRY_NAMES[c] ?? c), "or");

/**
 * Coins and prices (payments PR 11): the coin packs as the coin screen sells them, what a key costs, and, while `PAYMENTS.live` is off,
 * that they aren't on sale yet. Who may buy is the terms' (`#buying`), said once there.
 */
function prices(src: HandbookSources): HandbookSection {
  const P = src.payments;
  const rows = P.packs.map((p) => `| ${count(p.coins)} | ${price(p.cents)} | about ${n(gamesOfPlay(p.coins), "game")} of play |`).join("\n");
  return {
    id: "prices",
    title: "Coins and prices",
    body: `
${P.live ? "" : "**Coin packs aren't on sale yet.** These are their prices when purchases open.\n"}
| Coins | Price | Or earn them in |
|---|---|---|
${rows}

- **Prices are in US dollars, before tax.** Sales tax is added at checkout where we collect it. Outside the United States, your bank may charge a fee to pay in US dollars.
- **A crate key costs ${n(src.keyPrice, "coin")}** in the Shop, about ${dollars(src.keyPrice)}. Crate prices are in [Crates and items](#crates). Coin packs are the only thing sold for real money.
- **${COIN_WORDS.headsUp}** Please don't spend money you can't afford to lose.
- **Who can buy coins** is in the [terms](#buying).
`,
  };
}

/**
 * The refund policy (payments PR 11; the design's section 3, PR 9's rules: core's refundOffer and REFUND_LINES, the coin screen's
 * words). Part of the terms. Every number from PAYMENTS.
 */
function refunds(src: HandbookSources): HandbookSection {
  const P = src.payments;
  const H = P.hold;
  const nth = (k: number) => `${k}${k % 10 === 1 && k !== 11 ? "st" : k % 10 === 2 && k !== 12 ? "nd" : k % 10 === 3 && k !== 13 ? "rd" : "th"}`;
  return {
    id: "refunds",
    title: "Refunds",
    body: `
**You can refund coins you bought and haven't spent for ${n(P.refundDays, "day")} after you buy them, with no questions asked.** Open **Purchases** from the coin line on your profile or from Settings, and tap **Refund** on the purchase.

- **You get back the price of the coins you haven't spent, and the tax on it,** the way you paid. Those coins come off your balance. Refunds can take 5 to 10 days to reach your account.
- **Coins you earn by playing are spent before coins you buy,** so the coins you bought stay refundable for as long as they can.
- **Anything you've already spent coins on stays yours** as a thanks for trying HunChess, including every crate you've opened.
- **Over the life of your account, you can return up to ${n(P.itemReturns, "item")} you bought with coins in the shop,** and get those coins back. ${src.champions.roll.length ? "Crates, crate keys and random champions" : "Crates and crate keys"} can't be returned.
- **Deleting your account** offers your refundable coins back first.
- **For anything else, email ${SUPPORT_EMAIL} with your order number,** which is in Purchases. That includes a refund after ${n(P.refundDays, "day")}, and a purchase someone made on your account without your permission, such as your child. We refund that purchase in full and take its coins back, even ones already spent.
- **After a ${nth(H.after)} refund or chargeback on an account, buying coins and refunds in Purchases are paused for ${n(H.days, "day")},** and each one after that starts the ${n(H.days, "day")} again. The game gives no reason, and Buy just says "${BUY_LINES.held}" You can still earn and spend coins, and we still refund by email.
- **Chargebacks, and what they mean for your account,** are in the [terms](#buying).
`,
  };
}

/**
 * Friend trades (Dec 16; docs/decisions/2026-12-16-friend-trades.md): how a trade goes, that it's final, that a deal made outside the game
 * is the players' own, and what waits or never trades. Shown once trading is open to players (TRADES.enabled): only what's live.
 */
function trades(src: HandbookSources): HandbookSection {
  const T = TRADES;
  return {
    id: "trades",
    title: "Trades",
    body: `
**You can trade items with your friends, or give them as gifts.** Open a friend's profile and tap Trade. Each of you puts in up to ${n(T.maxItems, "item")} from your own inventory and presses Ready, and if either of you changes anything, you both press Ready again. Then you both see exactly what each of you gets, and the items move once you both confirm. To give a gift, leave your friend's side empty. Your friend still has to accept it.

- **Trades are final.** We can't undo a trade.
- **Selling items for real money isn't allowed.** Anything you agree to outside HunChess is between you and the other player. We can't see it, and we can't refund or reverse it, even if they don't keep their side. Only trade with people you trust.
- **A new account can trade ${n(T.newAccountDays, "day")} after it's made.**
- **Some items wait before they can be traded.** An item you got after buying coins can be traded ${n(T.boughtDays, "day")} after that purchase, and an item you got in a trade can be traded again after ${n(T.receivedDays, "day")}. Each item that's waiting shows its day in the trade, and tapping it says why it waits.
- **To trade, you need a confirmed email on your account.** A device can trade ${n(T.sessionHours / 24, "day")} after you sign in on it, and trading pauses for ${n(T.wayInDays, "day")} after an email address, a Google account or a new password is added to yours.
- **You can receive ${n(T.checkEvery, "item")} in ${n(T.checkDays, "day")} before we check that it's you.** If a trade or a gift would take you past that, we email you a code to enter first. After that you can receive ${T.checkEvery} more. You never need a code to give items.
- **Some items never trade:** the Welcome Crate's ride,${TUTORIAL.live ? `${TUTORIAL.crates ? " the items from the tutorials' free crates," : ""} the Welcome Chest's items${src.champions.capsule.length && chestChampions().length ? " and champion" : ""},` : ""}${src.champions.capsule.length ? " the Welcome Champion Capsule's champion," : ""} HunChess rides, the Weekly Cup's prize,${lockedCrateWords()} and what you buy in the Shop other than crates. Coins, crates, keys and tokens don't trade either.
- **If someone got into your account and traded your items away,** email ${SUPPORT_EMAIL}. We look into it, and we can put the items back and ban the account that took them.
`,
  };
}

/**
 * Scoresheets and the Forge (Dec 17; docs/areas/scoresheets.md): what an etching counts, the walrus's Forge and its odds, which items can be
 * forged, the slots and what counts. Every number from TRACKERS. Shown once scoresheets are open to players (TRACKERS.enabled), as the
 * Trades section is: only what's live.
 */
export function scoresheets(): HandbookSection {
  const T = TRACKERS;
  const odds = ETCH_TIERS.map((t) => `${ETCH_TIER_NAMES[t]} ${pct(tierChance(t), 2)}`).join(", ");
  return {
    id: "scoresheets",
    title: "Etchings",
    body: `
**An etching on an item keeps count of something you do while you wear it,** like the pawns you take or the rooks you take with a knight. You can see an item's etchings on its card. The counts stay with the item, even when you trade it.

- **The blacksmith in the town shop etches an item for ${n(T.forgePrice, "coin")}.** You pick the item, and the etching's tier is random: ${odds}. Within a tier, every etching is equally likely. In Belgium, etchings can't be bought with coins.
- **${FORGE_LINES.block.tier}** Welcome items, HunChess rides and the Weekly Cup's prize can't be etched.
- **An item has ${n(T.slots, "slot")}.** A Silver, Gold or Platinum etching takes one, and a Transcendent etching takes all ${num(T.slots)} and counts one piece's captures, moves and checks. Etching a full item replaces an etching you pick, and that etching's count is gone for good.
- **When you open one of these items from a crate, it has a ${pct(T.crateChance, 0)} chance of coming with its own etching.** That one is never replaced.
- **In a 1 v 1, both players see an etching's count pop up by your clock the first time it goes up in the game,** and again when it passes a round number like ${num(T.roundCounts[0]!)} or ${num(T.roundEvery)}. Either player can tap your pawn to see every etching you wear. A player in Focus mode sees neither.
- **Only online games against other people count,** and games in private lobbies don't.
- **You can't trade an item for ${n(T.forgedTradeDays, "day")} after the blacksmith etches it.**
- **The Item Forger quest gives you an etching and the Forge Crate for playing ${n(QUESTS.forger.target, "game")}.** You can etch the item in that crate, but you can never trade it.
`,
  };
}

/** The Handbook's own sections, in order (the privacy policy, the terms and Contact follow them on the screen). */
export function handbookSections(src: HandbookSources = HANDBOOK_DEFAULTS): HandbookSection[] {
  return [chessFirst(), ranked(src), crowd(src), squads(src), weeklyCup(), bosses(src), fairPlay(src), crates(src), ...(TRACKERS.enabled ? [scoresheets()] : []), ...(TRADES.enabled ? [trades(src)] : []), xp(src), prices(src), refunds(src)];
}

/**
 * Credits and licenses (in the terms): three lines (Eric, Dec 1: "I'm so tired of all these giant paragraphs"). Every other required
 * notice (the fonts, Preact and chess.js) is in
 * /licenses/third-party.txt, the file the last line opens.
 */
export const CREDITS = `
- **Stockfish**, the chess engine (GPL-3.0): [source](/engine/stockfish-source.tar.gz) · [license](/engine/COPYING.txt)
- **Maia-3** by the CSSLab, University of Toronto (AGPL-3.0): [source](/engine/maia/maia-box-source.tar.gz)
- **Everything else** (fonts, libraries, and the puzzles on the 1 v 1 search, from the Lichess puzzle database): [licenses](/licenses/third-party.txt)
- **Music and sounds:** Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves.
`;

/** The legal sections, drawn from `screens/Legal.tsx` after the Handbook's own (their ids are /privacy's, /terms' and /contact's). */
export const LEGAL_SECTIONS = [
  { id: "privacy", title: "Privacy policy" },
  { id: "terms", title: "Terms of service" },
  { id: "contact", title: "Contact" },
] as const;

/** The line under the title. */
export const HANDBOOK_INTRO = "Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves.";

export interface HandbookPage {
  sections: (HandbookSection & { blocks: Block[] })[];
  /** The contents: every section, the Handbook's own and the legal ones. */
  toc: { id: string; title: string }[];
  credits: Block[];
}

export function handbookPage(src: HandbookSources = HANDBOOK_DEFAULTS): HandbookPage {
  const sections = handbookSections(src).map((s) => ({ ...s, blocks: parse(s.body) }));
  return { sections, toc: [...sections.map(({ id, title }) => ({ id, title })), ...LEGAL_SECTIONS], credits: parse(CREDITS) };
}

/** Every anchor the page's own sections have (theirs and their headings'), the legal sections' (and the terms' own), and the credits'. */
export const handbookAnchors = (page: HandbookPage) => [...page.sections.flatMap((s) => [s.id, ...anchorsOf(s.blocks)]), ...LEGAL_SECTIONS.map((s) => s.id), "copyright", "buying", "credits"];

/** The Handbook's own sections as plain text (for review, and the word count). */
export function handbookPlainText(src: HandbookSources = HANDBOOK_DEFAULTS): string {
  const page = handbookPage(src);
  return page.sections.map((s) => `${s.title.toUpperCase()}\n\n${plainText(s.blocks)}`).join("\n\n\n") + `\n\n\nCREDITS AND LICENSES\n\n${plainText(page.credits)}\n`;
}
