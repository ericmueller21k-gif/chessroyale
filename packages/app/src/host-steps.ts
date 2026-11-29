/**
 * The host's answers to the boss request's steps (net.ts), as the request names each one today: moved here unchanged from net.ts's
 * handler so a test can run them against each sheet's `answer` (packages/server/test/boss-step-answers.test.ts), before the host
 * answers any step with the sheet's own (the boss architecture's phase 1, job B).
 */
import {
  bounceFrom,
  castAnswer,
  dashExtraMoveFrom,
  doubleHopFrom,
  extraMoveFrom,
  funhouseMoveFrom,
  fuseFrom,
  hopFrom,
  landingAhead,
  passAnswer,
  repaintFrom,
  sideToMove,
  slamFrom,
  waterAnswer,
  type EngineLike,
  type ServerMessage,
} from "@chessroyale/chess";

type BossRequest = Extract<ServerMessage, { t: "bossRequest" }>;

/**
 * The host's pick for a boss request that's a step of his battle (not his move), on its engines: the position, move or PASS_WAIT it
 * answers (null: none, sent as ""); null when the request is his own move. `boss`: the boss of the last view this device was sent
 * (net.ts's `this.boss`): his extra move is picked as his.
 */
export function legacyStepAnswer(m: BossRequest, boss: string | undefined): ((engines: readonly EngineLike[]) => Promise<string | null>) | null {
  // (Hollow's extra move (a failed Lights out); Dash's (a failed Scramble Rush): dashExtraMoveFrom; Chub & Chirp's Double hop: doubleHopFrom.)
  if (m.extra) return async ([engine]) => (await (boss === "dash" ? dashExtraMoveFrom : boss === "hopper" ? doubleHopFrom : extraMoveFrom)(engine!, m.fen)) ?? "";
  if (m.bounce) return async (engines) => (await bounceFrom(engines, m.fen, m.bounce!))?.fen ?? "";
  // (Alfil's fusion with the Slam's pieces landing right after it: its squares weighed with them down, and the position before it
  // too. The fusion spends his whole turn, `pass`: the pass guard may have it wait.)
  if (m.fuse)
    return async (engines) => {
      const pick = await fuseFrom(engines, m.fen, m.fuse!, undefined, m.land?.length ? landingAhead(m.land, sideToMove(m.fen) === "w" ? "b" : "w") : null);
      return m.pass ? passAnswer(pick) : (pick?.fen ?? null);
    };
  if (m.slam) return async (engines) => (await slamFrom(engines, m.fen, m.slam!))?.fen ?? null;
  if (m.hop) return async (engines) => (await hopFrom(engines, m.fen, m.hop!))?.fen ?? null;
  // (Smudgy's Repaint: the pair within the band, nearest its target; none: "", and he moves.)
  if (m.repaint) return async (engines) => (await repaintFrom(engines, m.fen, m.repaint!, !!m.repaintAny))?.fen ?? null;
  // (The hippo gardener's watering: what the seeds rolled, placed by this device's engines within the band; the pass guard's PASS_WAIT
  // unless it's the test switch's or the trigger's; "" with no answer: it waits, and he moves.)
  if (m.water) return async (engines) => (await waterAnswer(engines, m.fen, m.water!, !!m.waterAny)).answer;
  // (Chub & Chirp's Carrot Patch cast and Chandy's queen lock spend his whole turn: only the pass guard to ask.)
  if (m.pass) return (engines) => castAnswer(engines, m.fen);
  // (Boingo's funhouse: the crowd's move, played for it (a weak but recoverable one).)
  if (m.funhouse) return async ([engine]) => funhouseMoveFrom(engine!, m.fen, m.allowed ?? null);
  return null;
}
