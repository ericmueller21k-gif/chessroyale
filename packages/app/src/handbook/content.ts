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
import {
  BOSS_CLOCK,
  BOSS_CRATE_PRICE,
  BOSS_DIFFICULTY,
  BOSS_PARTY,
  BOSS_ROSTER,
  CRATES,
  CRATE_BONUS,
  MYTHIC_CRATE,
  bonusOddsLine,
  fischerOdds,
  itemDef,
  CROWD_PARTY_MAX,
  CROWD_SETTINGS,
  CROWD_VOTES,
  DEFAULT_SETTINGS,
  ITEM_COLORS,
  LEAVES,
  LEAVING,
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
} from "@chessroyale/core";
import { clockLabel, defaultClock } from "@chessroyale/chess/squads";
import { anchorsOf, parse, plainText, type Block } from "./markdown.ts";
import { powersLine } from "../power-words.ts";

/** Everything the Handbook quotes. The defaults are the game's; tests pass changed ones. */
export interface HandbookSources {
  crowd: Settings;
  raid: Settings;
  crowdVotes: readonly PregameVote[];
  crowdPartyMax: number;
  ranked: typeof RANKED_1V1;
  leaves: typeof LEAVES;
  squads: SquadsSettings;
  roster: readonly BossDef[];
  bossClock: typeof BOSS_CLOCK;
  bossParty: { max: number };
  difficulty: readonly { label: string }[];
  crates: readonly CrateDef[];
  mythicCrate: CrateDef;
  /** An opening's chance of a bonus crate (CRATE_BONUS). */
  crateBonus: number;
  colors: readonly { name: string; weight: number }[];
  purity: readonly { low: number; high: number; weight: number }[];
  itemTiers: readonly { id: string; name: string }[];
  bossCratePrice: typeof BOSS_CRATE_PRICE;
  xp: typeof XP;
  playCoins: typeof PLAY_COINS;
  quests: typeof QUESTS;
  leaving: { awayMs: number };
}

export const HANDBOOK_DEFAULTS: HandbookSources = {
  crowd: { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS },
  raid: { ...DEFAULT_SETTINGS, ...RAID_SETTINGS },
  crowdVotes: CROWD_VOTES,
  crowdPartyMax: CROWD_PARTY_MAX,
  ranked: RANKED_1V1,
  leaves: LEAVES,
  squads: SQUADS,
  roster: BOSS_ROSTER,
  bossClock: BOSS_CLOCK,
  bossParty: BOSS_PARTY,
  difficulty: BOSS_DIFFICULTY,
  crates: CRATES,
  mythicCrate: MYTHIC_CRATE,
  crateBonus: CRATE_BONUS.chance,
  colors: ITEM_COLORS,
  purity: PURITY_BANDS,
  itemTiers: TIERS,
  bossCratePrice: BOSS_CRATE_PRICE,
  xp: XP,
  playCoins: PLAY_COINS,
  quests: QUESTS,
  leaving: LEAVING,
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
  return {
    id: "chess-first",
    title: "Chess first",
    body: `
Everything in HunChess is built around chess. Every mode, even the fun ones, has to feel like playing chess.

- **1 v 1 is just chess.** Real clocks, a real rating, nothing else. No power-ups, no bosses, no boosts.
- **Team modes are real chess, played together.** 50 v 50 and Squads are ranked too. Every move is a real chess move, and our scoring is our own, built so the strongest players rise to the top.
- **Bosses: fun, balanced on purpose.** Boss battles are where we play with the rules. Every power and every boss decision is tuned so good chess still wins.
- **Tested hard.** Before a mode or boss ships, bots play it through: hundreds of thousands of simulated moves across every mode, so difficulty, balance and scoring hold up.
- **Two engines, working together.** One plays the strongest chess. The other plays like a person. Bots and bosses feel human, never cheap.
- **Protected in layers.**
  - Every online move is checked by our servers. An illegal move never stands.
  - We know how real players at every level play, from millions of games. Play well outside that, in one game or many, is flagged automatically.
  - Play that doesn't look human is flagged automatically, and flagged games get a deep check by our engines.
  - A real person reviews the case before anyone is banned.
  - A banned player can't just come back with a new account.
  - Every ban can be appealed.
- **Never pay-to-win.** Everything you can earn or buy is cosmetic.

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
**Normal chess against one person, ranked.** Tap **1 v 1**, then PLAY. You're matched with someone near your strength.

- **The clock:** vote before move 1 for **${z("bullet")}**, **${z("blitz")}** or **${z("rapid")}**. No vote means ${controlLabel(def)}.
- **How it ends:** checkmate, resignation, time, or a draw.
- **Ranks:** ${tiers[0]} up to ${tiers.at(-1)}, ${n(R.divisions, "division")} each, then ${list(tops)} at the very top. Your first ${n(R.placements.games, "game")} place you.

!emblems ${[...R.tiers.map((t) => emblemId(t.name, R.divisions)), ...tops.map((t) => emblemId(t, null))].join(" ")}

- **Leaving early costs rank points.** Leaving before the game starts is a dodge: ${num(first)} RP, then ${num(again)} RP and a lockout of up to ${lockoutWords(Math.max(...locks))}. Quitting in the first moves costs ${n(L.leaveRp, "RP", "RP")} on top of the loss.
- **Dropped connection?** Reopen the app and you're straight back in.
`,
  };
}

/** 50 v 50: two teams of 50, the votes, picks and cuts, down to a 1 v 1. */
function crowd(src: HandbookSources): HandbookSection {
  const C = src.crowd;
  const team = C.lobbySize / 2;
  const vote = (id: string) => src.crowdVotes.find((v) => v.id === id);
  return {
    id: "crowd",
    title: "50 v 50 · Crowd chess",
    body: `
**${num(C.lobbySize)} players, one game, two teams of ${num(team)}.** Each turn, everyone on the side to move picks a move. Your team's move comes from its picks.

**Three votes before move 1:**
${["pick", "start", "speed"].map((id) => `- **${vote(id)?.title ?? id}** ${voteWords(vote(id))} No vote means ${voteDefault(vote(id))}.`).join("\n")}

- **Scoring:** the closer your pick is to the best move, the better. No pick counts as a miss.
- **Cuts:** the lowest scorers on each side go out as the game goes on. The last player on each side finishes it 1 v 1.
- **Power-ups:** ${num(C.powerUpsAtStart)} each. One shows the best moves for that turn.
- **Ways to play:** Solo queue, a Party with up to ${n(src.crowdPartyMax - 1, "friend")}, or Bots.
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
**${num(Q.squadCount)} squads of ${num(Q.squadSize)} in a knockout.** Come alone or with up to ${n(Q.partyMax - 1, "friend")}. Bots fill empty seats. Every game is plain chess.

- **Round 1, Relay:** ${n(Q.boards.relay, "board")}. Your squad takes turns in a fixed order. Win ${num(Math.ceil((Q.boards.relay + 1) / 2))} of ${num(Q.boards.relay)} boards.
- **Round 2, Pairs:** ${n(Q.boards.pairs, "board")}. You and a partner both pick, and a coin decides. Pick the same move to play it for sure, using one of your squad's ${n(Q.tokens.perMatch, "same-move token")}.
- **The final, the team vote:** one board. Your whole squad picks, and the most picked move is played.
- **The clock:** one per squad for the whole tournament, voted before round 1: ${clocks}. Quick moves save time for later.
`,
  };
}

/** Bosses: Boss Battle, powers and the rage meter, the God King, each boss's powers in the boss menu's own words, Chess Town. */
function bosses(src: HandbookSources): HandbookSection {
  const meet = src.roster.filter(isPlayable);
  const won = unlockBosses(src.roster);
  const line = (b: BossDef) => `- **${b.name}**: ${powersLine(b)}.`;
  const clock = `${num(src.bossClock.bankSeconds / 60)} + ${num(src.bossClock.incrementSeconds)}`;
  return {
    id: "bosses",
    title: "Bosses",
    body: `
**Pick a boss and a difficulty, then START.** You play every move on a ${clock} clock. Bring up to ${n(src.bossParty.max - 1, "friend")} to fight it together.

Every boss plays like a person, and every boss bends the rules.

### Powers {#powers}
- Each boss has a passive power that comes every few turns, and an ultimate that comes when its rage meter fills.
- The meter fills faster when the boss loses pieces.
- Powers never leave you without a legal move. The clock stops while they play out.

### The God King {#god-king}
Your champion in every boss battle. He has ${n(src.raid.kingChargesMax, "charge")}:
- **Play this move:** he plays a strong move for you.
- **Strike:** he hits the boss, and its next move is a weak one.
- **Last Stand:** once a battle, he takes back a disastrous move.

### The bosses {#boss-list}
${meet.map(line).join("\n")}
${won.map((b) => `${line(b)} Beat him in the Battle Tower to unlock him.`).join("\n")}

**Chess Town** is where players meet, chat, and visit the bosses' homes and shops. A hidden boss waits somewhere in town.
`,
  };
}

/** Fair play: what we do and what's asked of you, never how cheating is found. Conduct, chat and leaving a match. */
function fairPlay(src: HandbookSources): HandbookSection {
  return {
    id: "fair-play",
    title: "Fair play",
    body: `
- **Our servers check online moves.** Illegal moves are refused, and clocks and results are kept there.
- **Engine help is cheating.** So is help from another device or another person. We look for it in several ways and don't say how.
- **Our bots and bosses** play like people, with fallbacks so a game never stalls.
- **Reviews and bans:** an account under review is held off the rankings. A person decides the close calls. You can appeal a ban at ${SUPPORT_EMAIL}.
- **Report a player** by tapping their name. A report alone never bans anyone.
- **Chat** is off until you turn it on. Slurs, swearing, links and contact details are blocked.
- **Leaving a match:** resign from the gear. Online, a bot takes your seat and it counts as a loss. Back within ${n(Math.round(src.leaving.awayMs / 60_000), "minute")}, your seat is still yours.
`,
  };
}

/** Crates and items: cosmetic only, how a crate opens, and every chance (the terms promise the odds here). */
function crates(src: HandbookSources): HandbookSection {
  const name = (id: string) => (id === "fischer" ? "Transcendent" : (src.itemTiers.find((t) => t.id === id)?.name ?? id));
  const strips = src.crates.map((c) => {
    const live = liveStrip(c);
    const total = sum(live.map((x) => x.weight)) || 1;
    return new Map(live.map((x) => [x.tier as string, x.weight / total]));
  });
  const tiers = [...new Set(src.crates.flatMap((c) => c.strip.map((x) => x.tier as string)))];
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
  const pTotal = sum(src.purity.map((b) => b.weight)) || 1;
  const purity = src.purity.map((b) => `| ${b.low === b.high ? `exactly ${num(b.low, 1)}%` : `${num(b.low, 1)}% to ${num(b.high, 1)}%`} | ${purityOddsText(b.weight, pTotal)} |`).join("\n");
  const X = src.xp;
  const bp = src.bossCratePrice;
  // (The Mythic Crate: each item's share of its one spin, by tier, and its own prize's.)
  const my = src.mythicCrate;
  const myOdds = fischerOdds(my);
  const myTier = (t: string) => {
    const items = myOdds.filter((x) => x.item !== my.prize?.item && itemDef(x.item)?.tier === t);
    return items.length ? `${n(items.length, `${name(t)} item`)}, ${pct(items[0]!.weight / 100, 1)} each` : "";
  };
  const prize = my.prize ? (myOdds.find((x) => x.item === my.prize!.item)?.weight ?? 0) / 100 : 0;
  const mythic = [myTier("legendary"), myTier("mythic"), prize ? `its own Mythic prize, ${pct(prize, 1)}` : ""].filter(Boolean).join("; ");
  return {
    id: "crates",
    title: "Crates and items",
    body: `
**Everything here is cosmetic.** Items dress your pawn. Nothing is sold for real money.

- **Crates and keys:** each crate opens with one key. You earn both by leveling up, from the daily reward, quests and Squads.
- **Boss crates:** boss battles can give you boss tokens. A boss's shop in Chess Town sells its crate for ${n(bp.tokens, "token")}, or ${n(bp.withKey.tokens, "token")} and ${n(bp.withKey.keys, "key")}.
- **Each item rolls** a tier, a color and a purity. ${num(90)}% purity and up is shiny. Our server opens crates, never your device.

| Box | ${src.crates.map((c) => c.name).join(" | ")} |
|${src.crates.map(() => "---|").join("")}---|
${stripRows}

**Transcendent** is a second spin: ${second}.

**The Mythic Crate** is all Transcendent spins: ${mythic}.

**Bonus crates:** ${bonusOddsLine(src.crateBonus)}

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
- **XP:** finish a game of ${num(X.minMoves)} moves or more to earn XP. Longer games earn more, and a win adds ${num(X.win)}. Each level takes ${num(X.perLevel)} XP. Guests don't earn XP.
- **Daily reward:** your first game each day gives +${num(X.dailyBonus)} XP and a crate.
- **Level-ups:** ${n(X.levelCrates, "crate")} and ${n(X.levelKeys, "key")} ${everyLevel(X.levelRewardEvery)}, and a boss crate of your choice every ${num(X.bossCrateEvery)}th level.
- **Quests:** ${num(Q.dailyPerDay)} daily and 1 weekly, in the **Quests** window. Each daily has one free reroll a day.
- **Coins:** games that earn XP also earn coins, up to ${num(P.perDay)} a day, plus a bonus for wins.
- **A new day** starts at ${String(X.dayStartUtcHour).padStart(2, "0")}:00 UTC, midnight Pacific.
`,
  };
}

/** The Handbook's own sections, in order (the privacy policy and the terms follow them on the screen). */
export function handbookSections(src: HandbookSources = HANDBOOK_DEFAULTS): HandbookSection[] {
  return [chessFirst(), ranked(src), crowd(src), squads(src), bosses(src), fairPlay(src), crates(src), xp(src)];
}

/**
 * Credits and licenses (in the terms): three lines (Eric, Dec 1: "I'm so tired of all these giant paragraphs"). Every other required
 * notice (FluidR3, the fonts, Preact and chess.js) is in
 * /licenses/third-party.txt, the file the last line opens.
 */
export const CREDITS = `
- **Stockfish**, the chess engine (GPL-3.0): [source](/engine/stockfish-source.tar.gz) · [license](/engine/COPYING.txt)
- **Maia-3** by the CSSLab, University of Toronto (AGPL-3.0): [source](/engine/maia/maia-box-source.tar.gz)
- **Everything else** (sounds, fonts, libraries): [licenses](/licenses/third-party.txt)
- **Music and chess sounds:** all original, made for HunChess. Every theme is written note by note, and every chess sound is built from scratch in code. No AI music generators, and nothing copied from anyone else's music.
`;

/** The two legal sections, drawn from `screens/Legal.tsx` after the Handbook's own (their ids are /privacy's and /terms'). */
export const LEGAL_SECTIONS = [
  { id: "privacy", title: "Privacy policy" },
  { id: "terms", title: "Terms of service" },
] as const;

/** The line under the title. */
export const HANDBOOK_INTRO = "How HunChess works, what we stand for, and the rules.";

export interface HandbookPage {
  sections: (HandbookSection & { blocks: Block[] })[];
  /** The contents: every section, the Handbook's own and the two legal ones. */
  toc: { id: string; title: string }[];
  credits: Block[];
}

export function handbookPage(src: HandbookSources = HANDBOOK_DEFAULTS): HandbookPage {
  const sections = handbookSections(src).map((s) => ({ ...s, blocks: parse(s.body) }));
  return { sections, toc: [...sections.map(({ id, title }) => ({ id, title })), ...LEGAL_SECTIONS], credits: parse(CREDITS) };
}

/** Every anchor the page's own sections have (theirs and their headings'), the legal sections', and the credits'. */
export const handbookAnchors = (page: HandbookPage) => [...page.sections.flatMap((s) => [s.id, ...anchorsOf(s.blocks)]), ...LEGAL_SECTIONS.map((s) => s.id), "copyright", "credits"];

/** The Handbook's own sections as plain text (for review, and the word count). */
export function handbookPlainText(src: HandbookSources = HANDBOOK_DEFAULTS): string {
  const page = handbookPage(src);
  return page.sections.map((s) => `${s.title.toUpperCase()}\n\n${plainText(s.blocks)}`).join("\n\n\n") + `\n\n\nCREDITS AND LICENSES\n\n${plainText(page.credits)}\n`;
}
