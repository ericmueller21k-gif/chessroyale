import { roll } from "./acts.ts";
import { FILES, type Battle, type Command, type PieceId, type Side } from "./types.ts";
import { PIECES, unitDef } from "./units.ts";

export type BotSkill = "easy" | "normal" | "hard";

/** What the computer keeps between steps. Start it with `newBotMemory(seed)`, one for each battle and side. */
export interface BotMemory {
  rng: number;
  /** The step it may do its next thing at. */
  wait: number;
  plan: { piece: PieceId; file: number; notches: number } | null;
}

export const newBotMemory = (seed: number): BotMemory => ({ rng: seed >>> 0, wait: 20, plan: null });

/** (Rough for now: it sends something at random, so the screen has someone to play.) */
export function botCommands(b: Battle, side: Side, skill: BotSkill, memory: BotMemory): Command[] {
  if (b.over || b.tick < memory.wait) return [];
  const dice = { rng: memory.rng } as Battle;
  const pick = (n: number): number => {
    const at = roll(dice, n);
    memory.rng = dice.rng;
    return at;
  };
  const s = b.sides[side];
  if (!memory.plan) {
    const piece = PIECES[pick(PIECES.length)]!;
    memory.plan = { piece, file: pick(FILES), notches: Math.min(unitDef(b, side, piece).notches, 5 + pick(3)) };
  }
  const { piece, file, notches } = memory.plan;
  if (s.aim !== file) {
    memory.wait = b.tick + 3;
    return [{ side, do: "aim", file: s.aim + Math.sign(file - s.aim) }];
  }
  if (!s.winding) {
    if (s.bar < unitDef(b, side, piece).notchCost * notches) return [];
    return [{ side, do: "wind", piece }];
  }
  if (s.winding.notches < notches) return [];
  memory.plan = null;
  memory.wait = b.tick + { easy: 60, normal: 30, hard: 12 }[skill];
  return [{ side, do: "send" }];
}
