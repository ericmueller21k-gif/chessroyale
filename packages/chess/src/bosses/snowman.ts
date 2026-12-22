/**
 * The Abominable Snowman (BOSS_ROSTER "abominable-snowman"), the Holiday Dungeon's mini boss behind his wall (Eric, Dec 19: "He gets
 * powers of his own, probably snowballs or freezing"; docs/decisions/2026-12-21-snowman-powers.md). Two powers, both freezes, built
 * from what Moo's and Ginger's rules already pick, so nothing here searches with an engine (his refereed match asks the engine server
 * for his moves and your turns' scores alone):
 *
 * His passive, Snowball:
 * - As your turn begins, every `snowman.snowballEvery` turns from BOSS_POWERS.firstPassive, he throws a snowball at one of your pieces:
 *   it's frozen for that turn (it can't move; it still attacks and defends). The piece: one with a move, never the king, at random from
 *   the battle's seed, and always one that leaves you a legal move (Moo's Moonbeam's "random" pick: moo.ts chooseBeams). None fits: no
 *   snowball, and he tries again next turn.
 * - The test switch (?power=snowball): a snowball every turn.
 *
 * His ultimate, Avalanche (the rage meter, `rageSpeed["abominable-snowman"]`):
 * - The usual warning as a turn begins (warnThenUnleash); as your next turn begins, snow slides down on your pieces: the one whose 3 x 3
 *   holds the most of yours (never the king), and every piece of yours in that 3 x 3, are frozen for that turn (Ginger's Super Freeze's
 *   pick: ginger.ts chooseSuperFreeze), less the ones let go, farthest first, until you have a legal move (superHeld).
 * - At most `snowman.avalancheMax` a battle (ultimateMax): the dispatcher keeps his meter spent after the last (boss-powers.ts prepareTurn).
 *
 * How your moves leave the frozen pieces out is the held pieces' one rule (heldBy, on the board layer: a frozen rook doesn't castle), as
 * Ginger's freeze's: the judge scores, the bots pick and the God King plays only the moves left. A turn with a frozen piece is a power
 * turn (powerTurn), left out of fair play only when the engine's best move was frozen or it left you one move (`heldOnly`: the review of
 * #1587, S1; on his 3-minute clock a third of your turns are frozen).
 */
import { BOSS_POWERS, type BossPowerState, type BossState, type PowerEvent } from "@chessroyale/core";
import { pieceAt, sideToMove } from "../rules.ts";
import { heldBy, turnOf, warnThenUnleash, type BossRules } from "./base.ts";
import { SUPER_FREEZE_BEATS, chooseSuperFreeze, superHeld } from "./ginger.ts";
import { chooseBeams } from "./moo.ts";

/** The boss's roster id. */
export const SNOWMAN_ID = "abominable-snowman";

/**
 * Each of his moments beat by beat (ms into it), so the server and every screen wait for the same. Both play as your turn begins, each
 * after its banner (nothing plays under a banner: boss-timing.ts POWER_BANNERS):
 * - **snowball**: his throw at `throwAt`, the snowball's flight onto the piece (`flyMs`: Ginger's ice bolt's), its ice at `iceAt`
 *   (Ginger's freeze's own beats and length, his throw in place of Ginger's cast).
 * - **avalanche**: his roar at `slideAt`, and the snow slides down over the 3 x 3 as Ginger's Super Freeze's block grows (`growMs`, its
 *   hold), settling into each frozen piece's own ice at `settleAt`.
 * - **timeUp** (his clock run out, Eric, Dec 21: "after 3 min he freezes all your pieces left at once in a blizzard and says an epic line
 *   about frozen forever or something, then they all crack and shatter and you lose"): the board held after the battle is lost on time,
 *   before the results. Ginger's blizzard sweeps the board from 0; every piece of yours ices over at once at `freezeAt` (the ice's
 *   forming); his line at `lineAt`; the ice cracks at `crackAt` (the ice's crack) and shatters at `shatterAt` (the Stranger's ice
 *   shattering), the pieces gone with it at `goneAt`; the results at `total`.
 */
export const SNOWMAN_BEATS = (() => {
  const throwAt = 1300;
  const flyMs = SUPER_FREEZE_BEATS.flyMs;
  const slideAt = 1500;
  const settleAt = slideAt + SUPER_FREEZE_BEATS.growMs + SUPER_FREEZE_BEATS.holdMs;
  return {
    snowball: { throwAt, flyMs, iceAt: throwAt + flyMs, total: 2300 },
    avalanche: { slideAt, growMs: SUPER_FREEZE_BEATS.growMs, settleAt, total: settleAt + SUPER_FREEZE_BEATS.settleMs },
    timeUp: { freezeAt: 900, lineAt: 1400, crackAt: 4000, shatterAt: 4450, goneAt: 4520, total: 5500 },
  } as const;
})();
export const SNOWMAN_FX = { snowball: SNOWMAN_BEATS.snowball.total, avalanche: SNOWMAN_BEATS.avalanche.total } as const;

/** The pieces his powers hold on crowd turn `turn` (none: empty). */
export function snowmanHeldOn(p: Pick<BossPowerState, "snowman"> | null | undefined, turn: number): string[] {
  const held = p?.snowman?.held;
  return held && held.turn === turn ? [...held.squares] : [];
}

/** A snowball as this turn begins (the test switch: every turn). */
const snowballDue = (next: BossPowerState, turn: number, test: string): boolean => test === "snowball" || turn >= next.nextPassive;

export const SNOWMAN: BossRules = {
  id: SNOWMAN_ID,
  // (What his powers held last turn is let go as this one begins.)
  wearOff(next, t) {
    if (next.snowman?.held && next.snowman.held.turn !== t.turn) next.snowman = { held: null };
  },
  // The Avalanche: warned as a turn begins (the meter full, or the test switch); as the next begins, the 3 x 3 round your most crowded
  // piece is frozen for that turn. The admins' trigger: now, with no warning.
  ultimate(next, t) {
    const now = warnThenUnleash(next, t);
    if (!now) return false;
    const pick = chooseSuperFreeze(t.fen, t.crowd, t.seed, next.ults ?? 0);
    const squares = pick ? superHeld(t.fen, t.crowd, pick.target, pick.squares, t.seed, t.turn) : [];
    next.snowman = { held: squares.length ? { turn: t.turn, squares, target: pick!.target } : null };
    const e: PowerEvent = { kind: "avalanche", turn: t.turn, ...(pick && squares.length ? { square: pick.target, squares } : {}) };
    t.events.push(e);
    return true;
  },
  ultimateMax: BOSS_POWERS.snowman.avalancheMax,
  // (After his last, his meter stays on the bar, empty and dimmed: nothing hidden.)
  spentMeterShown: true,
  // His clock run out: his blizzard's scene before the results.
  timeUpMs: SNOWMAN_BEATS.timeUp.total,
  // The Snowball: every few turns, one of your pieces frozen for this turn.
  passive(next, t) {
    if (!snowballDue(next, t.turn, t.test)) return;
    const [square] = chooseBeams(t.fen, t.crowd, null, 1, t.seed, t.turn, "random");
    if (!square) {
      next.nextPassive = t.turn + 1;
      return;
    }
    next.snowman = { held: { turn: t.turn, squares: [square] } };
    t.events.push({ kind: "snowball", turn: t.turn, square });
    next.nextPassive = t.turn + Math.max(1, Math.round(t.s.snowman.snowballEvery));
  },
  // Frozen pieces can't move this turn, nor castle with a frozen rook (held on the board layer).
  layer: (boss) => heldBy(boss, "frozen", snowmanHeldOn(boss.powers, turnOf(boss))),
  powerTurn: (boss) => snowmanHeldOn(boss.powers, turnOf(boss)).length > 0,
  // (A frozen turn still counts for fair play when the engine's best move wasn't frozen: the runner's heldTurnCounts.)
  heldOnly: true,
  // The ice shows on your pieces it holds, through your turn (gone as his starts).
  iced(boss: BossState, fen: string) {
    const p = boss.powers!;
    if (sideToMove(fen) !== boss.crowdSide) return [];
    return snowmanHeldOn(p, p.turn)
      .filter((sq) => pieceAt(fen, sq)?.color === boss.crowdSide)
      .sort();
  },
};

/** His events for a turn (the sims and tests read them). */
export const snowmanEvents = (events: readonly PowerEvent[]) => events.filter((e) => e.kind === "snowball" || e.kind === "avalanche");
