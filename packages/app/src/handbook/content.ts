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
**Everything in HunChess is built in the spirit of chess.** The integrity of the game comes first, and we take that very seriously.

- **1 v 1 is just chess.** Ranked 1 v 1 is the game as it's meant to be played: real clocks, checkmate wins, and nothing else. No power-ups, no bosses, no boosts.
- **The fun stays apart.** Bosses, 50 v 50, Squads and Chess Town are where we play with the rules. None of it touches your 1 v 1 rank.
- **Never pay-to-win.** Everything you can earn or buy is cosmetic. Nothing you own changes how a game is played or scored.
- **Protected in layers.** Online moves are checked by our servers, and an illegal move never stands. We look for engine help in more than one way, suspicious games are flagged, and a person reviews the close calls before anyone is banned. Every ban can be appealed.
- **Always improving.** Fair play isn't an add-on: it's part of how every mode is built, and we keep working on it.

Saw something that didn't look right? Report the player (tap their name), or email ${SUPPORT_EMAIL}. More in [Fair play](#fair-play).
`,
  };
}

/** A vote's options in the game's own words: "**Strong** (the best of your team's top 3 picks is played), …". */
const voteWords = (v: PregameVote | undefined) => list((v?.options ?? []).map((o) => `**${o.label}**${o.blurb ? ` (${o.blurb.charAt(0).toLowerCase()}${o.blurb.slice(1)})` : ""}`), "or");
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
**Normal chess against one other person, ranked.** Tap **1 v 1**, then PLAY: you're matched with someone near your strength. If nobody turns up for a while, you can keep waiting or play an unranked bot.

- **The clock** is voted on the board before move 1: drag your pawn into **${z("bullet")}**, **${z("blitz")}** or **${z("rapid")}**. Different picks meet in between; nobody voting means ${controlLabel(def)}. Colors alternate as evenly as they can.
- **How it ends:** checkmate, resigning, running out of time, or a draw (stalemate, repetition, the 50-move rule, too little material, or an offered draw accepted).
- **Ranks:** ${list(tiers)}, each with divisions ${romanDivision(R.divisions)} to ${romanDivision(1)}, then ${list(tops)} for the very top. Win to gain rank points, lose and you drop some; your first ${n(R.placements.games, "game")} place you. **Ladder** shows the season's best.

!emblems ${[...R.tiers.map((t) => emblemId(t.name, R.divisions)), ...tops.map((t) => emblemId(t, null))].join(" ")}

- **Leaving early costs you.** Leaving before the game starts is a dodge: ${num(first)} RP, then ${num(again)} RP and a lockout (${list(locks.map(lockoutWords))}) for repeat dodges. Resigning in the first moves, or vanishing and letting your clock run out, is a leave: a loss and ${n(L.leaveRp, "RP", "RP")} more. Lost your connection? Reopen the app and you're straight back in.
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
**${num(C.lobbySize)} players, one game.** Two teams of ${num(team)}: your team plays White or Black all game. Each turn, everyone on the side to move picks a move before the clock runs out, and your team's move is chosen from its picks.

**Three votes before move 1:**
${["pick", "start", "speed"].map((id) => `- **${vote(id)?.title ?? id}** ${voteWords(vote(id))}. Nobody voting means ${voteDefault(vote(id))}.`).join("\n")}

- **You're scored on your picks,** against the rest of your team: the closer to the best move, the better. Pick nothing and you're scored as a miss.
- **The cuts:** as the game goes on, the lowest scorers on each side go out, until one player a side is left. From there it's a **1 v 1**, each side's last player picking alone, to the end of the game.
- **Power-ups:** ${n(C.powerUpsAtStart, "power-up")} each. One shows the engine's best moves for that turn.
- **Cut?** Watch the rest, or leave: your place stands either way.
- **How to play:** pick **50 v 50**, then **Solo queue** (bots fill empty seats after a short wait), **Party** (bring up to ${n(src.crowdPartyMax - 1, "friend")} onto your team) or **Bots** (you and ${num(C.lobbySize - 1)} bots, at the level you pick).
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
**${num(Q.squadCount)} squads of ${num(Q.squadSize)}, a knockout bracket.** Come alone or with a party of up to ${num(Q.partyMax)}; bots fill any empty seats. Every game is plain chess, played to the end: a win is 1 point, a draw half.

- **Round 1, Relay:** ${n(Q.boards.relay, "board")}, your squad taking turns in a fixed order, one board along each time. Best ${num(Math.ceil((Q.boards.relay + 1) / 2))} of ${num(Q.boards.relay)} boards wins.
- **Round 2, Pairs:** ${n(Q.boards.pairs, "board")}, played in pairs that change partners. You both pick a move and a coin decides which is played. Pick the same move and it's played for sure, using one of your squad's ${n(Q.tokens.perMatch, "same-move token")}.
- **The final, the team vote:** one board. Everyone on your squad picks, you see your teammates' picks, and the most picked move is played.
- **One clock per squad for the whole tournament,** voted before round 1: ${clocks}. Nobody voting means ${clockLabel(defaultClock(Q))}. The first seconds of each move are free, quick moves save time for later, and what's left carries into the next round.
`,
  };
}

/** Bosses: Boss Battle, powers and the rage meter, the God King, each boss's powers in the boss menu's own words, Chess Town. */
function bosses(src: HandbookSources): HandbookSection {
  const meet = src.roster.filter(isPlayable);
  const won = unlockBosses(src.roster);
  const line = (b: BossDef) => `- **${b.name}**: ${powersLine(b)}.`;
  const clock = `${num(src.bossClock.bankSeconds / 60)} + ${num(src.bossClock.incrementSeconds)}`;
  const levels = src.difficulty.map((d) => d.label);
  return {
    id: "bosses",
    title: "Bosses",
    body: `
**Boss Battle:** pick a boss and a difficulty (${levels[0]} to ${levels.at(-1)}), then START. You pick every move on a ${clock} clock; the boss has none. Invite up to ${n(src.bossParty.max - 1, "friend")} into the spots behind you to fight it together: everyone picks; a move two of you agree on is played, otherwise the strongest pick.

Every boss plays in its own human style, stronger at each difficulty, and every boss bends the rules.

### Powers and the rage meter {#powers}
- **A passive power** comes every few turns, and **an ultimate** comes each time the boss's rage meter fills. The meter fills as the battle goes on, faster when the boss loses pieces or is struck.
- **Powers never leave you without a legal move,** and never stop you getting out of check. A move a power stops stays put, and the line under the board says why.
- **The clock stands still** while a power plays out.

### The God King {#god-king}
Your champion, by the board in every Boss Battle. He has up to ${n(src.raid.kingChargesMax, "charge")}; tap him to spend one:
- **Play this move:** he plays a strong move for you.
- **Strike the boss:** bolts on the boss's king, and its next move is a weak one. It fills the boss's rage meter too.
- **The Last Stand,** once a battle: when your side's move would be a disaster, he dives in, takes the blow and falls, and you pick again.

### The bosses {#boss-list}
${meet.map(line).join("\n")}
${won.map((b) => `${line(b)} Beat him in the Battle Tower to unlock him.`).join("\n")}

**Chess Town** is where players walk around together, chat, visit each boss's home and shop, and take on challenges. A hidden boss waits somewhere in town.
`,
  };
}

/** Fair play: what we do and what's asked of you, never how cheating is found. Conduct, chat and leaving a match. */
function fairPlay(src: HandbookSources): HandbookSection {
  return {
    id: "fair-play",
    title: "Fair play",
    body: `
- **Online moves are checked by our servers.** Illegal moves are refused, and the clocks, scores and results are kept there.
- **Engine help is cheating.** Using an engine, another device or anyone else's help to pick your moves is against the rules. We look for it in several ways, and we don't explain how, so it stays hard to dodge.
- **Our bots and bosses** are built to play like people, and they have fallbacks so a game never stalls.
- **What happens:** an account under review has its online results held off the rankings. A confirmed cheater is banned and can't sign in or play. Close calls go to a person, never straight to a ban, and a ban can be appealed by email to ${SUPPORT_EMAIL}.
- **Reporting:** tap a player's name to report them. A report never bans anyone by itself: it puts their games in front of a reviewer sooner.
- **Chat** is off until you turn it on, and typing needs a free account. Slurs, swearing, links and contact details are refused. Tap a name to mute or report a player.
- **Leaving a match:** resign from the gear at the top right. Online, a bot takes your seat and it counts as a loss; back within ${n(Math.round(src.leaving.awayMs / 60_000), "minute")}, you're still in your seat. Leaving before the first move costs nothing, except a dodge in 1 v 1.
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
**Everything here is cosmetic.** Items dress your pawn (head, face, skin and weapon); the shop also sells God King effects and quick-chat packs. Nothing is sold for real money.

- **Crates and keys:** a crate opens with one crate key. You earn crates and keys from leveling up (${n(X.levelCrates, "crate")} and ${n(X.levelKeys, "key")} ${everyLevel(X.levelRewardEvery)}), the daily reward, quests and Squads placements.
- **Boss crates:** a counted boss battle can give you a boss's token. A boss's shop in Chess Town sells its crate for ${n(bp.tokens, "token")} of that boss, or ${n(bp.withKey.tokens, "token")} and ${n(bp.withKey.keys, "crate key")}.
- **Each item rolls three things:** its tier (which decides the item), its color and its purity (how free of blemishes it is; ${num(90)}% and up is shiny). Crates are opened by our server, never your device.

| Box | ${src.crates.map((c) => c.name).join(" | ")} |
|${src.crates.map(() => "---|").join("")}---|
${stripRows}

**Transcendent** is a second spin for the rarest items: ${second}.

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
- **XP:** every game you finish from your ${num(X.minMoves)}th move earns XP, more for a longer game, plus ${num(X.win)} for a win. Each level takes ${num(X.perLevel)} XP. Sign in to earn it.
- **The daily reward:** your first counted game each day gives +${num(X.dailyBonus)} XP and a crate.
- **Level-up rewards:** ${n(X.levelCrates, "crate")} and ${n(X.levelKeys, "crate key")} ${everyLevel(X.levelRewardEvery)}, and every ${num(X.bossCrateEvery)}th level a boss crate you choose.
- **Quests:** ${n(Q.dailyPerDay, "daily quest")} and a weekly one, in the **Quests** window, each paying XP (and sometimes a crate). One free reroll a day for each daily.
- **Coins:** games that earn XP earn coins too, up to ${num(P.perDay)} a day, plus a bonus for winning. Spend them in the shop.
- **A day** starts at ${String(X.dayStartUtcHour).padStart(2, "0")}:00 UTC (midnight Pacific), the same for everyone.
`,
  };
}

/** The Handbook's own sections, in order (the privacy policy and the terms follow them on the screen). */
export function handbookSections(src: HandbookSources = HANDBOOK_DEFAULTS): HandbookSection[] {
  return [chessFirst(), ranked(src), crowd(src), squads(src), bosses(src), fairPlay(src), crates(src), xp(src)];
}

/**
 * Credits and licenses (in the terms): what the licenses ask of us, and no more (Eric, Dec 1: never how the engines are used).
 * The Stockfish and Maia lines stay because their licenses need them, with their source; the rest credit art and sound.
 */
export const CREDITS = `
- **Stockfish:** free software under the GPL-3.0 ([stockfishchess.org](https://stockfishchess.org), [source](https://github.com/official-stockfish/Stockfish); this build: [stockfish.js](https://github.com/nmrugg/stockfish.js) 19, [its source](/engine/stockfish-source.tar.gz), [license](/engine/COPYING.txt)). It runs as a separate program in your browser.
- **Maia-3:** by the CSSLab, University of Toronto, under the AGPL-3.0 ([Maia-3](https://github.com/CSSLab/maia3)). It runs as its own separate program in your browser; its [source code](/engine/maia/maia-box-source.tar.gz) is free to download ([notice](/engine/maia/NOTICE.txt), [license](/engine/maia/LICENSE.txt)).
- **The chess pieces**: drawn by Colin M.L. Burnett, from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces), under the BSD license ([license](/licenses/pieces.txt)).
- **Classic piece sounds** and their variations: [PyChess](https://github.com/pychess/pychess/tree/master/sounds) (GPL-3.0). The variations are made from PyChess's sounds by our own script ([license](/engine/COPYING.txt), [how each was made](/sounds/SOURCES.md), [their source](/sounds/pychess-sounds-source.tar.gz)), separate files the game plays.
- **The Colosseum's crowd cheer**: [Free Crowd Cheering Sounds](https://opengameart.org/content/free-crowd-cheering-sounds) by Gregor Quendel, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), trimmed, layered and leveled by HunChess ([credits](/sounds/colosseum/CREDITS.md)).
- **The Stranger's music**: played through the FluidR3_GM sound bank by Frank Wen, under the MIT license ([licenses](/licenses/third-party.txt)).
- **The app** is built with Preact (MIT) and chess.js (BSD), in the Archivo, Archivo Black and Press Start 2P fonts (SIL Open Font License) ([licenses](/licenses/third-party.txt)). Its other sounds are free of rights (CC0), royalty free or the game's own.
`;

/** The two legal sections, drawn from `screens/Legal.tsx` after the Handbook's own (their ids are /privacy's and /terms'). */
export const LEGAL_SECTIONS = [
  { id: "privacy", title: "Privacy policy" },
  { id: "terms", title: "Terms of service" },
] as const;

/** The line under the title. */
export const HANDBOOK_INTRO = "How HunChess works, what we stand for, and the rules. Tap a heading to jump to it.";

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
