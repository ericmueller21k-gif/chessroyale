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
import { ITEM_STEP, answerItem } from "../tower-items.ts";
import { DICE_STEP, answerDice } from "../tower-dice.ts";

/** Every boss with powers, by its BOSS_ROSTER id. */
const BOSS_RULES: ReadonlyMap<string, BossRules> = new Map([GINGER, BOINGO, GREX, HOLLOW, BIGBOY, SAWYER, PIG, RECLUSE, ALFIL, HOPPER, SMUDGY, MOO, GARDENER, TIGER, FOLIO, TIMBER, DASH, ZEBRA, CHANDY, BIRDIE, STRANGER].map((r) => [r.id, r]));

/** Every boss's rules, in the roster's order (each boss's own form: his child's rules are his). */
export const everyBossRules = (): Iterable<BossRules> => BOSS_RULES.values();

/** A boss's rules (null: a boss without powers); in a form of its own, that form's (the Hidden Boss's child: RECLUSE_CHILD_RULES). */
export const bossRules = (boss: (Pick<BossState, "id"> & { form?: BossState["form"] }) | null | undefined): BossRules | null =>
  boss?.form === "child" && boss.id === RECLUSE.id ? RECLUSE_CHILD_RULES : boss?.id ? (BOSS_RULES.get(boss.id) ?? null) : null;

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
  const answer = sheetStep(step.boss, step.kind)?.answer;
  return answer ? answer(engines, fen, step.ask, step.kind) : "";
}
