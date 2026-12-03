/**
 * Chess first, our commitment (Eric, Dec 1), in one place: the Handbook's first page (`content.ts`, `chessFirst`) and the landing page's
 * three sections (Eric, Dec 3: the pledge, HunChess AntiCheat and Rank Protection; `screens/Landing.tsx`) both read it, so the two never
 * drift. Each point is a bold lead and the sentences after it.
 *
 * Fair play's points say what HunChess AntiCheat catches, never how (no thresholds or numbers a cheater could tune against): each is true
 * in today's code (docs/areas/fairplay.md).
 */
import { RANK_PROTECTION_TEXT } from "@chessroyale/core";

export interface PledgePoint {
  lead: string;
  text: string;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const CHESS_FIRST = {
  intro: "Everything in HunChess is built around chess. Every mode, even the fun ones, has to feel like playing chess.",
  /** The pledge's own points, in the Handbook's order (fair play and Rank Protection follow them there). */
  points: [
    { lead: "1 v 1 is just chess.", text: "You play on a real clock for a real rating, with no power-ups, bosses or boosts." },
    {
      lead: "Team modes are real chess too.",
      text: "Every move in 50 v 50 and Squads is a real chess move. Both are ranked, and our scoring is built so the strongest players rise to the top.",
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
  ] as PledgePoint[],
  /** After Rank Protection in the Handbook; the pledge's last point on the landing. */
  last: { lead: "Nothing is pay-to-win.", text: "Everything you can earn or buy is cosmetic." } as PledgePoint,
  fairPlay: {
    lead: "Fair play is protected in layers.",
    points: [
      "Our servers check every online move, so an illegal move can never stand.",
      "We know how real players at every level play, from millions of games. Play that falls far outside that, in one game or over many, is flagged for review automatically.",
      "A real person reviews the case before anyone is banned.",
      "A banned player can't come back with a new account.",
      "Every ban can be appealed.",
    ],
    /**
     * The landing's HunChess AntiCheat section (Eric, Dec 3: "our own proprietary model ... how it even captures intermittent cheating and
     * cheaters who intentionally play 2nd/3rd best moves"): its name and two more points, after the second above. Landing only for now: the
     * Handbook's Chess first keeps to its 350 words (handbook.test.ts). The 2nd/3rd check reads ranked 1 v 1 (anticheat `duelSecond`).
     */
    landing: {
      lead: "HunChess AntiCheat is our own system, built in-house.",
      text: "It protects fair play in layers.",
      extra: [
        "It reads your games together, so getting help only now and then still adds up.",
        "In 1 v 1 it also watches for an engine's second and third choices, so a player who avoids the engine's top move still stands out.",
      ],
    },
  },
  rankProtection: {
    lead: "Rank Protection.",
    text: RANK_PROTECTION_TEXT.promise,
    points: [RANK_PROTECTION_TEXT.cheaters, `${RANK_PROTECTION_TEXT.newPairs}.`, `${cap(RANK_PROTECTION_TEXT.newLosses)}.`],
  },
};
