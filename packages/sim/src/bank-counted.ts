import { skipReason } from "@chessroyale/anticheat";

/** Whether a fair-play bank position's picks can count (fair play's skipReason): as if the crowd missed its best move, so none is left out as obvious. */
export function bankCounted(p: { ply: number; fen: string; legal: number; top: [string, number][]; extra: Record<string, number> }): boolean {
  const exp = [...new Map<string, number>([...p.top, ...Object.entries(p.extra)]).values()].sort((a, b) => b - a);
  const best = p.top[0]![0];
  return skipReason({ ply: p.ply, fen: p.fen, move: best, best, loss: 0, bestExp: exp[0]!, gap: exp.length > 1 ? (exp[0]! - exp[1]!) * 100 : null, near: 1, crowd: 40, crowdFound: 0, thinkMs: 1, away: 0, legal: p.legal }) === null;
}
