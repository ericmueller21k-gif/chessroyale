/**
 * Chess first, our commitment (Eric, Dec 1), in one place: the Handbook's first page (`content.ts`, `chessFirst`) and the landing page's
 * three sections (`screens/Landing.tsx`) both read it, so the two never drift. The Handbook has the detail: the pledge's points, then
 * HunChess AntiCheat and Rank Protection under their own headings. The landing shows three short points each and a Read more link to its
 * place in the Handbook (Eric, Dec 3).
 *
 * AntiCheat's points say what it catches, never how (no thresholds or numbers a cheater could tune against): each is true in today's code
 * (docs/areas/fairplay.md). The 2nd/3rd check reads ranked 1 v 1 only, so its point says "In 1 v 1".
 */
import { RANK_PROTECTION_TEXT } from "@chessroyale/core";

export interface PledgePoint {
  lead: string;
  text: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const CHESS_FIRST = {
  /** The Handbook's anchor (`/handbook#hb-chess-first`) and the landing card's three points (Eric, Dec 3: "3 bullet points, just not as
   *  many as it had before"), each one line on a computer. */
  anchor: "chess-first",
  // (The third says what the shop does: Squads' Mercenary has coins a squad earns in a match and spends on items for the next one, so
  // "nothing you can earn changes a game" was wider than the code. The review of #1225, S6.)
  bullets: ["1 v 1 is plain chess on a real clock for a real rating.", "Every move in 50 v 50 and Squads is a real chess move.", "Everything you can buy is cosmetic."],
  intro: "Everything in HunChess is built around chess. Every mode, even the fun ones, has to feel like playing chess.",
  /** The pledge's own points, in the Handbook's order. */
  points: [
    { lead: "1 v 1 is just chess.", text: "You play on a real clock for a real rating, with no power-ups, bosses or boosts." },
    {
      lead: "Team modes are real chess too.",
      text: "Every move in 50 v 50 and Squads is a real chess move. Neither mode is ranked yet.",
    },
    { lead: "Bosses are fun and balanced on purpose.", text: "Boss battles are where we play with the rules, and we tune every power so good chess still wins." },
    {
      lead: "We test everything before it ships.",
      text: "Bots play each new mode and boss through hundreds of thousands of simulated moves, so its difficulty, balance and scoring hold up.",
    },
    {
      lead: "Two engines work together.",
      text: "One plays the strongest chess it can and the other plays the way a person would, so our bots and bosses feel like real opponents.",
    },
    { lead: "Nothing is pay-to-win.", text: "Everything you can buy is cosmetic." },
  ] as PledgePoint[],
  /** HunChess AntiCheat (Eric, Dec 3: "how it even captures intermittent cheating and cheaters who intentionally play 2nd/3rd best moves"). */
  antiCheat: {
    anchor: "anticheat",
    title: "HunChess AntiCheat",
    // (Each true of the code, Dec 3: the slow total and playerLevel read games together; the 2nd/3rd check is 1 v 1's (duel-fairplay.ts);
    // the automated reviewer can never ban (409), a person bans, and only evasion bans by itself, a banned person's new account. The
    // third is the Handbook's sentence: AntiCheat's silent pool and the lock act with no person, so it promises the review before a
    // ban and nothing wider. The review of #1225, S6.)
    bullets: ["Help used only now and then still adds up across your games.", "In 1 v 1 it also looks for the engine's 2nd and 3rd choices.", "A real person reviews the case before anyone is banned."],
    lead: "Fair play is protected in layers by HunChess AntiCheat, a system we built ourselves.",
    points: [
      "Our servers check every online move, so an illegal move can never stand.",
      "We know how real players at every level play, from millions of games. Play that falls far outside that, in one game or over many, is flagged for review automatically.",
      "It reads your games together, so getting help only now and then still adds up.",
      "In 1 v 1 it also watches for an engine's second and third choices, so a player who avoids the engine's top move still stands out.",
      "A real person reviews the case before anyone is banned.",
      "A ban covers the player's email or Google account too, so a new account made with it can't play.",
      "Every ban can be appealed.",
    ],
  },
  /** Rank Protection (Eric: "our ranked guarantee"): RANK_PROTECTION_TEXT. */
  rankProtection: {
    anchor: "rank-protection",
    title: "Rank Protection",
    // (Each true of the code, Dec 3: points come back once a person bans (rank-protection.ts), and 1 v 1 is the only mode players are ranked in yet (Dec 3); new
    // accounts meet each other first and cost a proven player less in 1 v 1 only (RANKED_1V1.newAccounts, core pairUp and lossToNew).)
    bullets: ["In 1 v 1, rank points lost to a cheater come back.", "In 1 v 1, new accounts are matched with each other first.", "Losing to a new account in 1 v 1 costs a proven player less."],
    lead: RANK_PROTECTION_TEXT.promise,
    points: [RANK_PROTECTION_TEXT.cheaters, `${RANK_PROTECTION_TEXT.newPairs}.`, `${cap(RANK_PROTECTION_TEXT.newLosses)}.`],
  },
};
