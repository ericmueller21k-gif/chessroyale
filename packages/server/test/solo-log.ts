import { START_FEN, applyMove, type SoloLog } from "@chessroyale/chess";

/**
 * A solo game's record as the app sends it (SoloMatch.soloLog; chess's checkSoloLog, SOLO_CHECK, Dec 3), for tests that post a
 * solo result or finish a solo boss battle: `turns` of yours as White, the knights stepping out and back (a legal game that never
 * ends by itself), Black answering each. A 50 v 50 or a boss battle carries its board; with `mate`, it ends in White's mate (a
 * win the board shows: the Scholar's mate, its 4 turns among the `turns`).
 */
export function soloLog(turns: number, mode: "classic" | "crowd" | "boss" = "boss", mate = false): SoloLog {
  const steps = [
    ["g1f3", "g8f6"],
    ["f3g1", "f6g8"],
  ] as const;
  const history: string[] = [];
  const mine: [string, string][] = [];
  let fen = START_FEN;
  const play = (m: string) => {
    history.push(m);
    fen = applyMove(fen, m);
  };
  // (Mate from the knights at home: an odd count first plays a3 a6, which leaves the mate as it is.)
  const shuffles = mate ? Math.max(0, turns - 4) : turns;
  if (mate && shuffles % 2) {
    mine.push([fen, "a2a3"]);
    play("a2a3");
    play("a7a6");
  }
  for (let i = 0; i < (mate ? shuffles & ~1 : shuffles); i++) {
    const [w, b] = steps[i % 2]!;
    mine.push([fen, w]);
    play(w);
    play(b);
  }
  if (mate) {
    // (From the knights at home: e4 e5, Bc4 Nc6, Qh5 Nf6, Qxf7#.)
    for (const [w, b] of [["e2e4", "e7e5"], ["f1c4", "b8c6"], ["d1h5", "g8f6"], ["h5f7", null]] as const) {
      mine.push([fen, w]);
      play(w);
      if (b) play(b);
    }
  }
  return mode === "classic" ? { turns: mine } : { turns: mine, boards: [{ history }], side: "w" };
}
