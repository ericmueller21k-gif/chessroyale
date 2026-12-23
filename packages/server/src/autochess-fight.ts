import { mulberry32, type AutoChessSettings } from "@chessroyale/core";
import { HunchessEngine } from "@chessroyale/chess/hunchess";
import { playFight, rulesFor, type FightResult } from "@chessroyale/chess/autochess";

/** How many moves are worked out between two looks at the outside world (about 40 ms each): messages are read, and the moves so far go out. */
const MOVES_AT_ONCE = 4;

/**
 * An online game's whole fight, worked out by the server with the bot game's own fight and engine (so it is the same for both players):
 * the result, and how long it takes to watch (`ms`). `onMoves` hears the moves so far every few moves, and `pause` lets other work in.
 * Null: `cancelled`. The same start always gives the same fight.
 */
export async function workOutFight(
  fen: string,
  cfg: AutoChessSettings,
  opts: { onMoves?: (moves: readonly string[]) => void; pause?: () => Promise<void>; cancelled?: () => boolean } = {},
): Promise<{ result: FightResult; ms: number } | null> {
  const engine = new HunchessEngine({ nodes: cfg.fightNodes, cashInValue: cfg.cashInValue });
  const moves: string[] = [];
  let ms = 0;
  const result = await playFight(fen, {
    cfg,
    pick: async (game) => {
      const best = engine.best({ ...game, rules: rulesFor(cfg) }, cfg.fightNodes);
      return best.move ? { move: best.move, score: best.score } : null;
    },
    // (Nobody waits here: the moves' times are only added up.)
    wait: async (t) => void (ms += t),
    onStep: async (step) => {
      moves.push(step.move);
      if (step.cashIn) ms += cfg.cashInMs;
      if (moves.length % MOVES_AT_ONCE) return;
      opts.onMoves?.(moves);
      await opts.pause?.();
    },
    cancelled: opts.cancelled,
    rng: mulberry32(1),
  });
  return result && { result, ms };
}
