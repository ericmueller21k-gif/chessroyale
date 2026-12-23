/**
 * The Squads tutorial's games, move by move (UCI), each a legal game to a real checkmate where it's played out. The rules play them
 * (server.ts); nothing here is worked out by an engine.
 *
 * You are seat 0 of squad 0 (side 0 in every match): White on boards 1 and 3 of Relay, on board 1 of Pairs, and in the final.
 */

/** Round 1, Relay: boards 1 to 3. The other squad mates on board 1 (turn 7), yours on board 2 (turn 8), and you on board 3 (turn 9). */
export const RELAY_GAMES: readonly (readonly string[])[] = [
  "e2e4 e7e5 g1f3 b8c6 f1c4 c6d4 f3e5 d8g5 e5f7 g5g2 h1f1 g2e4 c4e2 d4f3".split(" "),
  "d2d4 g8f6 c2c4 e7e5 d4e5 f6g4 c1f4 b8c6 g1f3 f8b4 b1d2 d8e7 a2a3 g4e5 a3b4 e5d3".split(" "),
  "e2e4 e7e5 g1f3 d7d6 f1c4 c8g4 h2h3 g4h5 b1c3 h7h6 d2d3 b8c6 f3e5 h5d1 c4f7 e8e7 c3d5".split(" "),
];

/**
 * Round 2, Pairs: each board's picks, ply by ply (the pair's two, in the order the rules list them). PAIRS_SEED's coins play the first
 * one named in PAIRS_PLAYED each time; the same move twice is a same-move token (your move on board 2).
 */
export const PAIRS_PICKS: readonly (readonly (readonly [string, string])[])[] = [
  [["d2d4", "e2e4"], ["e7e5", "c7c5"], ["g1f3", "b1c3"], ["b8c6", "g8f6"]],
  [["e2e4", "d2d4"], ["d7d5", "e7e5"], ["e4d5", "b1c3"], ["d8d5", "d8d5"]],
];

/** What each ply of PAIRS_PICKS comes to, once the coin has fallen (your partner's e4 over your d4 on board 1's first move). */
export const PAIRS_PLAYED: readonly (readonly string[])[] = [
  ["e2e4", "e7e5", "g1f3", "b8c6"],
  ["e2e4", "d7d5", "e4d5", "d8d5"],
];

/** The final, one board: your squad is White and mates on move 12. */
export const FINAL_GAME: readonly string[] =
  "d2d4 d7d5 g1f3 g8f6 e2e3 e7e6 f1d3 f8e7 e1g1 e8g8 b1d2 b7b6 f3e5 c8b7 f2f4 b8d7 d1f3 c7c5 f3h3 d7e5 f4e5 f6d7 h3h7".split(" ");

/** The one teammate (seat 2) who picks another move at the final's last vote, so the vote is 3 of 4. */
export const FINAL_ODD_PICK = "f1f7";

/** The demo lobby's seed: its coins fall as PAIRS_PLAYED says (tutorial-squads.test.ts checks them). */
export const DEMO_SEED = 32;
