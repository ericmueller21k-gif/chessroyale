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
  MYTHIC_CRATE,
  BUY_LINES,
  PAYMENTS,
  dollars,
  CLAW,
  keyPrice,
  offerLine,
  offerPrice,
  bonusOddsLine,
  fischerOdds,
  isPrize,
  itemDef,
  itemColor,
  BOSS_CRATES,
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
  PURITY_LOOK,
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
  bossClock: typeof BOSS_CLOCK;
  soloParty: { bots: number };
  difficulty: readonly { label: string }[];
  crates: readonly CrateDef[];
  /** Every boss crate's strip and riders (they share one template: core's bossCrate), and its boss ride's colors (Dec 5). */
  bossCrate: CrateDef;
  bossRideColors: readonly string[];
  mythicCrate: CrateDef;
  /** An opening's chance of a bonus item (CRATE_BONUS). */
  crateBonus: number;
  colors: readonly { name: string; weight: number }[];
  purity: readonly { low: number; high: number; weight: number }[];
  itemTiers: readonly { id: string; name: string }[];
  bossCratePrice: typeof BOSS_CRATE_PRICE;
  /** Boingo's claw machine: one play's chance at its boss's crate (CLAW.winChance; the terms promise every crate's odds here, Dec 3). */
  clawWinChance: number;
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
  bossClock: BOSS_CLOCK,
  soloParty: SOLO_PARTY,
  difficulty: BOSS_DIFFICULTY,
  crates: CRATES,
  bossCrate: BOSS_CRATES[0]!,
  bossRideColors: BOSS_CRATE_RIDERS.exclusiveColors,
  mythicCrate: MYTHIC_CRATE,
  crateBonus: CRATE_BONUS.chance,
  colors: ITEM_COLORS,
  purity: PURITY_BANDS,
  itemTiers: TIERS,
  bossCratePrice: BOSS_CRATE_PRICE,
  clawWinChance: CLAW.winChance,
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

See something that doesn't look right? Report the player by tapping their name, or email ${SUPPORT_EMAIL}. More in [Fair play](#fair-play).
`,
  };
}

/** A vote's options in the game's own words: "**Strong**: the best of your team's top 3 picks is played. …". */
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

- **You vote on the clock before move 1:** **${z("bullet")}**, **${z("blitz")}** or **${z("rapid")}**. No vote means ${controlLabel(def)}. A ${num(R.countdownMs / 1000)}-second countdown follows, and while it counts you can send your opponent one of your quick lines from your pawn.
- **Ranks go from ${tiers[0]} up to ${tiers.at(-1)}**, with ${n(R.divisions, "division")} each, and ${list(tops)} above them. Your first ${n(R.placements.games, "game")} place you.
- **This is Season ${src.season}.** It has no end date yet, and your rank stays where it is while you're away.

!emblems ${[...R.tiers.map((t) => emblemId(t.name, R.divisions)), ...tops.map((t) => emblemId(t, null))].join(" ")}

- **Rank you can win from one person is limited.** Only your first ${n(R.pair.gamesPerDay, "game")} a day against the same person are ranked, and together they can't earn you more than ${num(R.pair.pointsPerDay)} RP.
- **New accounts move your rank less.** Once you've played ${n(R.newAccounts.games, "ranked game")}, a game against an account with fewer moves your rank half as much, win or lose. Games against such accounts can earn you at most ${num(R.newAccounts.pointsPerDay)} RP a day, counting what you lose to them.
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
    ? `- **Two more votes come during the game, and only the players still in vote.** After the first cut you choose to play on, start over from a random opening, or start over from the beginning. Starting over makes the game longer, and everyone keeps their score.
- **When ${num(timeKeep ?? 4)} are left on each side, you vote on the time:** keep it the same, double it, or give each player ${num(mid.extraTimes)} extra ${num(mid.extraSeconds)}-second periods, which start by themselves when their time runs out.
`
    : "";
  return {
    id: "crowd",
    title: "50 v 50 · Crowd chess",
    body: `
**${num(C.lobbySize)} players play one game as two teams of ${num(team)}.** On your team's turn, everyone on it picks a move.

Three votes come before move 1:
${["pick", "start", "speed"].map((id) => `- **${vote(id)?.title ?? id}** ${voteWords(vote(id))} No vote means ${voteDefault(vote(id))}.`).join("\n")}

- **The closer your pick is to the best move, the more you score.** Not picking counts as a miss, and a miss scores the same as your team's worst pick.${C.crowdMisses ? ` If you miss more than ${n(C.crowdMisses.allowed, "move")} in a game, you're removed for being away, and it counts as a loss.` : ""}
- **If nobody on your team picks in time, a move is played for the team.** The first ${n(src.timeout.safeAllowed, "time")} in a game it's a weaker move that won't give a piece away, and after that it's a random move, so it always pays to pick.
- **The lowest scorers on each side are cut** as the game goes on, and the last player on each side finishes it 1 v 1.
${midLines}- **You start with ${n(C.powerUpsAtStart, "power-up")}.** Each one shows you the best moves for that turn.
- **You can play** in the solo queue, in a party with up to ${n(src.crowdPartyMax - 1, "friend")}, or against bots.
- **Online 50 v 50 has a rank of its own,** on the same tiers as 1 v 1. Where you finish and how well you pick, compared with the other people in the match outside your party, move it. Bots don't count, and your first ${n(src.modeRanks.crowd.placements, "match", "matches")} place you.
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

- **Round 1 is Relay, on ${n(Q.boards.relay, "board")}.** Your squad takes turns in a fixed order, and you need to win ${num(Math.ceil((Q.boards.relay + 1) / 2))} of the ${num(Q.boards.relay)} boards.
- **Round 2 is Pairs, on ${n(Q.boards.pairs, "board")}.** You and a partner both pick, and a coin decides whose move is played. To play a move for sure, both pick it and spend one of your squad's ${n(Q.tokens.perMatch, "same-move token")}.
- **The final is a team vote on one board.** Your whole squad picks, and the most-picked move is played.
- **Each squad has one clock for the whole tournament,** voted before round 1: ${clocks}.
- **If you don't move in time, a move is played for you.** The first ${n(src.timeout.safeAllowed, "time")} in a match it's a weak move that won't give a piece away, and after that it's a random move, so it always pays to play your own.
- **Squads has a rank of its own,** on the same tiers as 1 v 1. Only your squad's place counts, compared with the other squads that have people in them, so your rank moves once the squads around you are placed. Your first ${n(src.modeRanks.squads.placements, "match", "matches")} place you.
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
  // (The break, then the wait to a whole minute at least roundStartSeconds on: about 3 minutes.)
  const nextRoundMinutes = Math.max(1, Math.round((C.breakMs + C.roundStartSeconds * 1000 + 30_000) / 60_000));
  return {
    id: "weekly-cup",
    title: C.name,
    body: `
**The ${C.name} is a free tournament every Saturday at 2:00 PM New York time.** The Events card on home shows it in your own time.

- **It's ${n(C.rounds, "round")} of Blitz 3+2.** Each round pairs you with someone on the same score, and a win is 1 point and a draw ½. More players add a round or two.
- **Sign up any time in the week before.** Check in during the last ${n(C.checkInMinutes, "minute")}, or join late until round ${num(C.lateJoinThrough)} begins.
- **Each round starts at a set time,** about ${n(nextRoundMinutes, "minute")} after the last game of the round before ends. The event's page shows it.
- **If you don't move in your first ${n(C.firstMoveSeconds, "second")}, you lose that game** and sit out until you tap I'm back.
- **You can offer a draw from move ${num(C.drawFromMove)}.** A game can still end in a draw sooner by repetition, stalemate or too little material to mate.
- **Your games earn XP and coins as usual,** and they don't change your rank.
- **The top ${num(C.prizes.length)} win coins:** ${prizes}. With fewer players fewer places are paid, one for every ${num(C.paidPer)} who check in. 1st also wins a secret chest, once per account.
- **Prizes are paid once we've checked the results for fair play.** A player found cheating is disqualified and the places move up.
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
- **A player found cheating is disqualified,** and the places move up. Until the prizes are paid they follow the new places; once paid, they stay as they were paid.
- **Coins and items have no cash value** and can't be exchanged for money.
- **We may cancel or move a week's event before it starts,** and we say so on the Events card. If something goes wrong while one runs, we may cancel it, and a canceled event pays no prizes.
- **Your name, look and results show publicly** on the event's standings and in Past winners.
`,
  };
}

/** Bosses: Boss Battle, powers and the rage meter, the God King, each boss's powers in the boss menu's own words, Chess Town. */
/** The quiet around a boss's ultimate, in a player's words (BOSS_POWERS.ultQuiet): a line of the Powers list, or none when it's off. */
function quietLine(q: UltQuietSettings): string {
  if (!q.on) return "";
  const when = [...(q.before > 0 ? ["on the turn it warns you its ultimate is coming"] : []), "while the ultimate lasts", ...(q.after > 0 ? [q.after === 1 ? "on the turn after it ends" : `for ${n(q.after, "turn")} after it ends`] : [])];
  const list = when.length > 1 ? `${when.slice(0, -1).join(", ")} or ${when.at(-1)}` : when[0]!;
  return `- A boss uses none of its other powers ${list}.${q.floorWide ? " When several bosses share a Battle Tower floor, the others wait at those times too." : ""}\n`;
}

function bosses(src: HandbookSources): HandbookSection {
  const meet = src.roster.filter(isPlayable);
  const won = unlockBosses(src.roster);
  const line = (b: BossDef) => `- **${b.name}**: ${powersLine(b)}.`;
  const clock = `${num(src.bossClock.bankSeconds / 60)} + ${num(src.bossClock.incrementSeconds)}`;
  return {
    id: "bosses",
    title: "Bosses",
    body: `
**Pick a boss and a difficulty, then tap START.** You play every move on a ${clock} clock. You can bring up to ${n(src.soloParty.bots, "bot")} to fight with you and set how strong each one is. To play with friends, use the Battle Tower in Chess Town.

### Powers {#powers}
- Each boss uses a passive power every few turns, and its ultimate when its rage meter fills. The meter fills faster when the boss loses pieces.
${quietLine(src.ultQuiet)}- Powers never leave you without a legal move, and the clock stops while they play out.

### The God King {#god-king}
He fights on your side in every boss battle and has ${n(src.raid.kingChargesMax, "charge")}:
- **Play this move:** he plays a strong move for you.
- **Strike:** he hits the boss, and its next move is a weak one.
- **Last Stand:** once a battle, he takes back a disastrous move.

### The bosses {#boss-list}
${meet.map(line).join("\n")}
${won.map((b) => `${line(b)} Beat him in ${b.unlock === "dungeon" ? "the Holiday Dungeon" : "the Battle Tower"} to unlock him.${b.id === "stranger" ? " From floor 20 his Cyclone replaces Frostfire: one of his pieces becomes three, and only one is real.\n  - From floor 20 he also brings two ultimates each battle, one after the other. On floor 20 it's Gravity Well, which pulls pieces toward the middle, and then Soul Blade, which takes one of his bishops or knights and one of your rooks off the board.\n  - From floor 30 Soul Blade comes first, and then his storm or Gravity Well.\n  - In Boss Battle he brings an ultimate for each of his floors you've won: his storm for floor 10, Gravity Well for floor 20 and Soul Blade for floor 30. He uses each one once a battle, in a random order." : ""}`).join("\n")}

### The Battle Tower's shop {#tower-shop}
Every floor you win in the Battle Tower pays tickets, which you spend at the seal's shop in the tower's lobby. Tickets and items last for one climb. When it ends, they're gone. The first time you visit him in a climb that has won a floor, he gives you ${n(TOWER_SHOP.startTickets, "ticket")} to get you started. He buys and sells only while you're on a climb. His counter shows three items, and new ones come in after every floor. When you buy one, he puts a new item in its place. Once a visit you can see three more for free. Rarer items show up more often the higher you climb, and more kinds unlock as your best floor rises.

On a floor you win, each best move you find pays one more ticket, up to ${TOWER_SHOP.bestMove.perFloor}. From your ninth move on, a best move is a move that's clearly better than every other one.

You can hold three items, and everything you hold comes with you into every floor. The piece items, from the Extra Pawn to Queen's Return, each add a piece to your side when their moment comes, and the game picks the square, so the piece helps you back into the game without winning it for you. An item whose moment never comes stays with you for the next floor. Between floors, the seal will buy back anything you hold for half of what you paid.

You use other items, like Freeze, Hush or Extra Time, from your God King's menu on your turn. Using one doesn't use your move. The Crystal Ball shows you the three best moves for that turn, and no move made on that turn earns a best-move ticket. A few, like Slow Start, work from the moment the floor begins. An Extra Life is used as you buy it and gives your climb one more life.

You roll the Dice Block once a floor: on your turn, tap your God King and pick Roll. It comes up as a piece for your side or as one of the bosses' powers working against them, and the game picks every square and target. Rolling doesn't use your move.

**Chess Town** is where players meet and chat, and where the bosses have their homes and shops. A hidden boss waits somewhere in town.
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
- **An account under review is held off the rankings.** A person decides the close calls, and you can appeal a ban at ${SUPPORT_EMAIL}.
- **To report a player, tap their name.** A report alone never bans anyone.
- **Chat is off until you turn it on.** Slurs, swearing, links and contact details are blocked.
- **If you stream, turn on Do Not Disturb (Streamer mode) in Settings.** Invites and friend requests stop reaching you, and the code of your lobby or party shows as dots until you tap it.
- **To leave a match, resign from the gear.** Online, a bot takes your seat and it counts as a loss. If you come back within ${n(Math.round(src.leaving.awayMs / 60_000), "minute")}, your seat is still yours.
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
  const fights = "Your champion fights in the God King's place in your boss battles, and only you see it.";
  const sold = C.roll.length ? `
- **A random champion costs ${n(C.price, "coin")}.** ${fights} You can't trade champions. In Belgium, the Shop doesn't sell them.${rolls(C.roll, "You get", "The champion's")}` : "";
  // (Its own odds only where they aren't the Shop's, said just above.)
  const same = C.capsule.join() === C.roll.join();
  const champion = sold + (C.capsule.length ? `
- **Every account gets one free Welcome Champion Capsule.** It holds a random champion${same ? " with the same odds" : ""}.${sold ? "" : ` ${fights}`} You can open it from level ${WELCOME_GIFT.openLevel}, in Belgium too, and you can never trade the champion.${same ? "" : rolls(C.capsule, "The capsule holds", "Its champion's")}` : "");
  return {
    id: "crates",
    title: "Crates and items",
    body: `
**Everything here is cosmetic.** Items dress your pawn. Only coins can be bought with real money (see [Coins and prices](#prices)).

- **Each crate opens with one key, except a boss's crate, which needs none.** You earn crates and keys as you play (see [XP, quests and coins](#xp)) and in Squads, and the Shop sells both for coins.
- **The Shop sells crates for coins.** ${series}, and each opens with a key. A Boss Crate costs ${n(S.boss, "coin")}. ${S.bossLine} In Belgium, the Shop doesn't sell crates or crate keys for coins.
- **The Crate + Key Bundle costs ${n(S.bundle, "coin")}.** ${S.bundleLine}${champion}
- **Boss battles that earn full coins can also give you boss tokens.** A boss's shop in Chess Town sells its crate for ${n(bp.tokens, "token")}, or for ${n(bp.withKey.tokens, "token")} and ${n(bp.withKey.keys, "key")}.
- **Boingo's claw machine** takes one boss token a play and wins that boss's crate ${pct(src.clawWinChance, 0)} of the time.
- **Each item rolls a tier, a color and a purity.** ${purityLookWords()} Our server opens every crate.

| Box | ${src.crates.map((c) => c.name).join(" | ")} | Boss crates |
|${columns.map(() => "---|").join("")}---|
${stripRows}

**Transcendent** is a second spin: ${second}.

**Boss crates** hold the Beta Crate's hats, shades and gear in their boxes, and their boss's ride is the only item in their Transcendent spin. Landing on Rider gives one of ${n(riders.length, "ride")}, each equally likely: ${list(riders)}. A boss's ride from its own crate always comes in ${list(rideColors, "or")}, each equally likely, and ${list(onlyHere)} ${onlyHere.length > 1 ? "come" : "comes"} from no other crate.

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
- **Every game of ${num(X.minMoves)} moves or more that you finish earns XP.** Longer games earn more, a win adds up to ${num(X.win)}, and each level takes ${num(X.perLevel)} XP.
- **Guests can try the first ${num(GUEST.bosses)} bosses for ${num(GUEST.trialMinutes)} minutes.** Signing up is free, any email address works, and it opens everything else, including XP.
- **Your first game each day** gives +${num(X.dailyBonus)} XP and a crate.${X.firstDailyKeys ? ` Your very first one also gives ${X.firstDailyKeys === 1 ? "a crate key" : n(X.firstDailyKeys, "crate key")}, so that crate opens.` : ""}
- **Play a game every day to build a day streak.** It counts when you make at least ${num(X.dailyMinMoves)} moves of your own, and a game against bots or a boss on your own must also last a little while.
- **Day 3 of each week of your streak adds a crate key,** and day 7 adds a boss crate of your choice. You can miss one day in any 7 and keep your streak. Missing a second day within 7 days, or two days in a row, starts it again.
- **Leveling up** gives ${n(X.levelCrates, "crate")} and ${n(X.levelKeys, "key")} ${everyLevel(X.levelRewardEvery)}, and a boss crate of your choice every ${num(X.bossCrateEvery)}th level.
- **You get ${num(Q.dailyPerDay)} daily quests and 1 weekly quest** in the **Quests** window, and can reroll each daily once a day for free.
- **Most games that earn XP also earn coins,** up to ${num(P.perDay)} a day, with a bonus for wins.
- **Games against bots, boss battles you fight alone or with bots and Battle Tower floors earn XP, your daily crate and up to ${num(SOLO_PAY.coinsPerDay)} coins a day, but no boss tokens.** The same goes for boss raids nobody else joins, and all of these games share those ${num(SOLO_PAY.coinsPerDay)} coins.
- **A level you reach in one of these games** gives its rewards in a later game that earns full coins, like a 50 v 50 or a 1 v 1. Each of those games gives the rewards of up to ${num(SOLO_PAY.waitingPerGame)} of these levels. A streak day's key or boss crate waits the same way.
- **A new day starts at ${String(X.dayStartUtcHour).padStart(2, "0")}:00 UTC,** which is midnight Pacific.
`,
  };
}

/** A country's name as the terms say it, from its code (PAYMENTS.buyers.countries). */
const COUNTRY_NAMES: Readonly<Record<string, string>> = { US: "the United States", CA: "Canada" };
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
- **A crate key costs ${n(src.keyPrice, "coin")}** in the Shop, about ${dollars(src.keyPrice)}. Crates cost ${count(Math.min(src.shopCrates.winter, src.shopCrates.beta, src.shopCrates.boss))} to ${n(Math.max(src.shopCrates.winter, src.shopCrates.beta, src.shopCrates.boss), "coin")}, and the Crate + Key Bundle ${n(src.shopCrates.bundle, "coin")} (see [Crates and items](#crates)). Coin packs are the only thing sold for real money.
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
- **After a refund, you can tell us what we could do better** in an optional box.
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
**You can trade items with your friends, or give them as gifts.** Open a friend's profile and tap Trade. Each of you puts in up to ${n(T.maxItems, "item")} from your own locker and presses Ready, and if either of you changes anything, you both press Ready again. Then you both see exactly what each of you gets, and the items move once you both confirm. To give a gift, leave your friend's side empty. Your friend still has to accept it.

- **Trades are final.** We can't undo a trade.
- **Anything you agree to outside HunChess, such as money, is between you and the other player.** We can't see it, and we can't refund or reverse it, even if they don't keep their side. Only trade with people you trust.
- **Some items wait before they can be traded.** An item you got after buying coins can be traded ${n(T.boughtDays, "day")} after that purchase, and an item you got in a trade can be traded again after ${n(T.receivedDays, "day")}. Your locker shows the day on each item that's waiting.
- **To trade, you need an email address on your account.** A device can trade ${n(T.sessionHours / 24, "day")} after you sign in on it, and trading pauses for ${n(T.wayInDays, "day")} after an email address, a Google account or a new password is added to yours.
- **Some items never trade:** the Welcome Crate's ride,${TUTORIAL.live ? " the Welcome Chest's items," : ""}${src.champions.capsule.length ? " the Welcome Champion Capsule's champion," : ""} HunChess rides, the Weekly Cup's prize, and what you buy in the Shop other than crates. Coins, crates, keys and tokens don't trade either.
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
    title: "Scoresheets and the Forge",
    body: `
**An etching on an item keeps count of something you do while you wear it,** like the pawns you take or the rooks you take with a knight. Each item's etchings are on its scoresheet, which you can see on the item's card. The counts stay with the item, even when you trade it.

- **The blacksmith in the town shop sells forges for ${n(T.forgePrice, "coin")}.** A forge etches one etching onto an item you pick, and its tier is random: ${odds}. Within a tier, every etching is equally likely. In Belgium, forges can't be bought with coins.
- **${FORGE_LINES.block.tier}** Welcome items, HunChess rides and the Weekly Cup's prize can't be forged.
- **An item has ${n(T.slots, "slot")}.** A Silver, Gold or Platinum etching takes one, and a Transcendent etching takes all ${num(T.slots)} and counts one piece's captures, moves and checks. Forging onto a full item replaces an etching you pick, and that etching's count is gone for good.
- **When you open one of these items from a crate, it has a ${pct(T.crateChance, 0)} chance of coming with its own etching.** That one is shown in your games and is never replaced. In a 1 v 1, when a move adds to it, both players see its new count pop up by your clock, and either player can tap your pawn to see it. Focus mode in Settings turns the pop-ups off.
- **Only online games against other people count,** and games in private lobbies don't.
- **An item you forge can be traded again ${n(T.forgedTradeDays, "day")} after.**
- **The Item Forger quest gives you a forge and the Forge Crate for playing ${n(QUESTS.forger.target, "game")}, and the item in that crate can be forged but never traded.**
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
- **Music and sounds:** Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves. None of it was made with AI.
`;

/** The legal sections, drawn from `screens/Legal.tsx` after the Handbook's own (their ids are /privacy's, /terms' and /contact's). */
export const LEGAL_SECTIONS = [
  { id: "privacy", title: "Privacy policy" },
  { id: "terms", title: "Terms of service" },
  { id: "contact", title: "Contact" },
] as const;

/** The line under the title. */
export const HANDBOOK_INTRO = "How HunChess works, what we stand for, and the rules. Every sound and every note of music in HunChess was made for the game by us, built in code or recorded ourselves. None of it was made with AI.";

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

/** What each purity looks like, in the players' words (core's `purityLook`, PURITY_LOOK in settings.ts). */
export function purityLookWords(look: { blemishes: boolean } = PURITY_LOOK): string {
  const top = `An item with ${num(90)}% purity or more shines, and one from ${num(PURITY_LOOK.sparkleFrom)}% sparkles.`;
  return look.blemishes
    ? `${top} Below ${num(PURITY_LOOK.cleanFrom)}% an item has a few dark blotches, more the lower it goes, and an item at exactly 0% is a shade darker all over.`
    : `${top} An item at exactly 0% is covered in polka dots.`;
}
