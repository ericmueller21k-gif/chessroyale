import { AUTOCHESS, type AutoChessSettings } from "@chessroyale/core";
import { t, type Key } from "../i18n/index.ts";
import type { AcEnd, Color, FightEnd, GoldBreakdown, RoundResult } from "@chessroyale/chess/autochess";

/** What the result of a round says, in the words players read. */

/** How a fight ended ("both_checked": both kings were attacked as it began, so there was no fight). */
export type EndKind = FightEnd | "both_checked";

/**
 * A fight's end in detail: who won, what White gained during the fight by the judge (centipawns, Black's gain the negative: a
 * stall's or "too far ahead"'s), and the player's color (the sides are named "you" and "your opponent", as the rest of the screen
 * names them; without it, White and Black).
 */
export interface EndDetail {
  winner?: Color | null;
  gain?: number;
  you?: Color;
}

/** Whose gain a line tells of: "you", "your opponent" (or "White" when the player's color isn't given). */
type Who = "you" | "them" | Color;
const who = (side: Color, you: Color | undefined): Who => (!you ? side : side === you ? "you" : "them");

/**
 * A side's gain as players read it: whole pawns from 1 up ("2 pawns", "1 pawn"), "the edge" under a pawn (a stall can be won by half
 * a pawn: never "0 pawns"), "a winning edge" for a mate the judge saw.
 */
function gainWords(gain: number): string {
  const g = Math.abs(gain);
  if (g >= 10000) return t("autochess.winningEdge");
  if (g < 100) return t("autochess.theEdge");
  return t("autochess.pawns", { n: Math.round(g / 100) });
}

const STALLED: Record<Who, Key> = { you: "autochess.stalledYou", them: "autochess.stalledThem", w: "autochess.stalledWhite", b: "autochess.stalledBlack" };
const DECIDED: Record<Who, Key> = { you: "autochess.decidedYou", them: "autochess.decidedThem", w: "autochess.decidedWhite", b: "autochess.decidedBlack" };

export function endWords(end: EndKind, draw: boolean, cfg: AutoChessSettings = AUTOCHESS, detail: EndDetail = {}): string {
  /** A stall: why it stalled, then who gained since the start and how much (Eric, Oct 21: gains count, not army size), or that nobody gained enough. */
  const stall = (why: string) => {
    if (draw || detail.gain === undefined) return t("autochess.stalledDraw", { why });
    const winner = detail.winner ?? (detail.gain > 0 ? "w" : "b");
    return t(STALLED[who(winner, detail.you)], { why, gain: gainWords(detail.gain) });
  };
  switch (end) {
    case "checkmate":
      return t("autochess.checkmate");
    case "decided":
      return detail.winner ? t(DECIDED[who(detail.winner, detail.you)], { pawns: cfg.decisiveMargin / 100, n: cfg.decisiveMoves }) : t("autochess.decided");
    case "stalemate":
      return t("autochess.stalemate");
    case "repetition":
      return stall(t("autochess.whyRepeated"));
    case "fifty_moves":
      return t("autochess.fifty");
    case "insufficient_material":
      return t("autochess.material");
    case "cap":
      return stall(t("autochess.whyCap", { n: cfg.moveCap }));
    case "quiet":
      return stall(t("autochess.whyQuiet", { n: cfg.quietCap }));
    case "king_alone":
      return t(draw ? "autochess.kingsAlone" : "autochess.kingAlone");
    case "both_checked":
      return t("autochess.bothChecked");
  }
}

/**
 * The fight's rules, in the box while it plays (short: it must fit a 320 px phone; the speed-up shows in the move counter, "twice as
 * fast", so it isn't repeated here).
 */
export const fightRulesWords = (cfg: AutoChessSettings = AUTOCHESS) =>
  t("autochess.fightRules", { pawns: cfg.decisiveMargin / 100, moves: cfg.decisiveMoves, quiet: cfg.quietCap, cap: cfg.moveCap, gold: cfg.cashInGold });

/** The fight's move counter: "Move 12 of 60", and "twice as fast" once the moves speed up (after 30 moves each, or once the fight has thinned out: `thin`, thinFight). */
export const moveWords = (plies: number, cfg: AutoChessSettings = AUTOCHESS, thin = false) =>
  t(thin || plies >= 2 * cfg.fightFastAfter ? "autochess.moveFast" : "autochess.moveOf", { n: Math.max(1, Math.ceil((plies + 1) / 2)), of: cfg.moveCap });

/** The same counter, short, for the clock in the gold row: "12/60". */
export const moveCount = (plies: number, cfg: AutoChessSettings = AUTOCHESS) => `${Math.max(1, Math.ceil((plies + 1) / 2))}/${cfg.moveCap}`;

/** The headline of a round. */
export const headline = (r: RoundResult) => t(r.outcome === "you" ? "autochess.winRound" : r.outcome === "bot" ? "autochess.loseRound" : "autochess.drawRound");

/** Who lost how much. */
export function damageWords(r: RoundResult): string {
  if (r.outcome === "you") return t("autochess.theyLoseHp", { n: r.damage });
  if (r.outcome === "bot") return t("autochess.youLoseHp", { n: r.damage });
  return t("autochess.nobodyLosesHp");
}

/** The next round's gold, line by line (the zero ones left out, but the savings and the income stay); "from cash-ins": the gold of pawns that reached the far end. */
export function goldWords(g: GoldBreakdown): string {
  const parts = [t("autochess.partSaved", { n: g.saved }), t("autochess.partIncome", { n: g.income })];
  if (g.interest) parts.push(t("autochess.partInterest", { n: g.interest }));
  if (g.streak) parts.push(t("autochess.partStreak", { n: g.streak }));
  if (g.survivors) parts.push(t("autochess.partSurvivors", { n: g.survivors }));
  if (g.cashIns) parts.push(t("autochess.partCashIns", { n: g.cashIns }));
  return t("autochess.nextGold", { parts: parts.join(" + "), n: g.total });
}

/**
 * This round's income, line by line (the Income breakdown in the action box, Nov 8): the base income, the round bonus (what the
 * income has grown since round 1), interest on what was banked, the win or loss streak, and the last fight's refund when there is
 * one. `total` is everything but the gold saved: the "Income +N" the box shows. `wins` and `losses` are the streaks the round began with.
 */
export function incomeLines(g: GoldBreakdown, wins: number, losses: number, cfg: AutoChessSettings = AUTOCHESS): { lines: { label: string; gold: number }[]; total: number } {
  const base = Math.min(g.income, cfg.income.first);
  const banked = g.saved + g.survivors + g.cashIns;
  const lines = [
    { label: t("autochess.base"), gold: base },
    { label: t("autochess.interestOn", { n: banked }), gold: g.interest },
    { label: wins > 0 || losses === 0 ? t("autochess.winStreak", { n: wins }) : t("autochess.lossStreak", { n: losses }), gold: g.streak },
    { label: t("autochess.roundBonus"), gold: g.income - base },
  ];
  if (g.survivors + g.cashIns > 0) lines.push({ label: t("autochess.refund"), gold: g.survivors + g.cashIns });
  return { lines, total: g.total - g.saved };
}

export const matchWords = (won: boolean) => (won ? { head: t("autochess.winMatch"), sub: t("autochess.theyOut") } : { head: t("autochess.loseMatch"), sub: t("autochess.youOut") });

/** An online game that ended without a side running out of HP: the last round was played, or someone left or stayed away. `name`: the other player's. */
export function endedWords(end: AcEnd, name: string): { head: string; sub: string } {
  if (end.why === "rounds" && end.winner === null) return { head: t("autochess.tieMatch"), sub: t("autochess.lastSame") };
  const head = end.winner === null ? t("autochess.nobodyWins") : matchWords(end.winner === "you").head;
  if (end.why === "rounds") return { head, sub: end.winner === "you" ? t("autochess.lastYou") : t("autochess.lastThem", { name }) };
  if (end.why === "both_gone") return { head, sub: t("autochess.bothAway") };
  if (end.why === "left") return { head, sub: end.winner === "you" ? t("autochess.nameLeft", { name }) : t("autochess.youLeft") };
  return { head, sub: end.winner === "you" ? t("autochess.nameAway", { name }) : t("autochess.youAway") };
}

/** A clock: minutes and seconds, rounded up (a countdown never shows 0:00 before it ends). */
export function clockWords(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
