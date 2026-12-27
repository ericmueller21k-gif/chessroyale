/**
 * Every boss with powers, by its BOSS_ROSTER id: the one place a new boss is registered (after its file,
 * bosses/<boss>.ts, fills in the base boss: bosses/base.ts). See docs/areas/bosses.md, "Adding a boss".
 */
import type { BossState } from "@chessroyale/core";
import type { BossRules, BossStep } from "./base.ts";
import type { EngineLike } from "../runner.ts";
import { GINGER } from "./ginger.ts";
import { BOINGO } from "./boingo.ts";
import { GREX } from "./grex.ts";
import { HOLLOW } from "./hollow.ts";
import { BIGBOY } from "./bigboy.ts";
import { SANTA } from "./santa.ts";
import { SAWYER } from "./sawyer.ts";
import { PIG } from "./pig.ts";
import { RECLUSE, RECLUSE_CHILD_RULES } from "./recluse.ts";
import { ALFIL } from "./alfil.ts";
import { HOPPER } from "./hopper.ts";
import { SMUDGY } from "./smudgy.ts";
import { MOO } from "./moo.ts";
import { GARDENER } from "./gardener.ts";
import { TIGER } from "./tiger.ts";
import { FOLIO } from "./folio.ts";
import { TIMBER } from "./timber.ts";
import { DASH } from "./dash.ts";
import { ZEBRA } from "./zebra.ts";
import { CHANDY } from "./chandy.ts";
import { BIRDIE } from "./birdie.ts";
import { STRANGER } from "./stranger.ts";
import { SNOWMAN } from "./snowman.ts";
import { BRAMBLE } from "./bramble.ts";
import { ITEM_STEP, answerItem } from "../tower-items.ts";
import { DICE_STEP, answerDice } from "../tower-dice.ts";
import { USE_STEP, answerUse } from "../tower-uses.ts";

/** Every boss with powers, by its BOSS_ROSTER id. */
const BOSS_RULES: ReadonlyMap<string, BossRules> = new Map([GINGER, BOINGO, GREX, HOLLOW, BIGBOY, SAWYER, PIG, RECLUSE, ALFIL, HOPPER, SMUDGY, MOO, GARDENER, TIGER, FOLIO, TIMBER, DASH, ZEBRA, CHANDY, BIRDIE, STRANGER, SANTA, SNOWMAN, BRAMBLE].map((r) => [r.id, r]));

/** Every boss's rules, in the roster's order (each boss's own form: his child's rules are his). */
export const everyBossRules = (): Iterable<BossRules> => BOSS_RULES.values();

/** A boss's rules (null: a boss without powers); in a form of its own, that form's (the Hidden Boss's child: RECLUSE_CHILD_RULES). */
export const bossRules = (boss: (Pick<BossState, "id"> & { form?: BossState["form"] }) | null | undefined): BossRules | null =>
  boss?.form === "child" && boss.id === RECLUSE.id ? RECLUSE_CHILD_RULES : boss?.id ? (BOSS_RULES.get(boss.id) ?? null) : null;

/**
 * The pieces of the bosses' side a boss tracks by square now, each named: Smudgy's hidden rook, Sawyer's split halves, Alfil's Tusks pawns
 * and elephants, Don Dough's gold pieces, Santa's two hatted pawns. One list for everything that must leave them be: the boss kit's invariant 8 (sideTracked) and the
 * Battle Tower's rolls and items (the runner's ItemEnv.hidden: a roll never catches, moves or eats one).
 */
export function trackedPieces(b: BossState): [string, string][] {
  const p = b.powers;
  if (!p) return [];
  return [
    ...(p.camo?.square ? [["hidden rook", p.camo.square] as [string, string]] : []),
    ...(p.split?.halves ?? []).map((h): [string, string] => ["split half", h.square]),
    ...(p.tusks?.pawns ?? []).map((sq): [string, string] => ["Tusks pawn", sq]),
    ...(p.elephants ?? []).map((sq): [string, string] => ["elephant", sq]),
    ...(p.zebra?.gold ?? []).map((sq): [string, string] => ["gold piece", sq]),
    ...(p.santa?.naughty ? [["naughty pawn", p.santa.naughty] as [string, string]] : []),
    ...(p.santa?.nice ? [["nice pawn", p.santa.nice] as [string, string]] : []),
  ];
}

/** A boss's step by the kind due (a step of several kinds, by its `kinds`), or null: what a boss request's `step` asks (answerStep). */
export const sheetStep = (boss: string, kind: string): BossStep | null => bossRules({ id: boss })?.steps?.find((s) => s.kind === kind || !!s.kinds?.includes(kind)) ?? null;

/**
 * The host's answer to a step of his battle (the boss request's `step`: his id, the kind due, the sheet's ask), on its engines: the
 * sheet's own `answer` (a position, a move, PASS_WAIT); "" when it has none (nothing to ask: its fallback with no engine).
 */
export async function answerStep(step: { boss: string; kind: string; ask: unknown }, engines: readonly EngineLike[], fen: string): Promise<string> {
  // (The Battle Tower's piece items: the runner's own step, on no boss's sheet; chess tower-items.ts.)
  if (step.kind === ITEM_STEP) return answerItem(engines, fen, step.ask);
  // (The Dice Block's roll: the runner's own step too; chess tower-dice.ts.)
  if (step.kind === DICE_STEP) return answerDice(engines, fen, step.ask);
  // (Freeze's and Roadblock's holds (v2, Dec 7): his best move's piece or square.)
  if (step.kind === USE_STEP) return answerUse(engines, fen, step.ask);
  const answer = sheetStep(step.boss, step.kind)?.answer;
  return answer ? answer(engines, fen, step.ask, step.kind) : "";
}
