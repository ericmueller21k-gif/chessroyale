import { RUSH } from "@chessroyale/core";
import { FILES, whyNot, type Command } from "@chessroyale/chess/rush";
import { dice, type Player } from "./players.ts";
import type { Taps } from "./ways.ts";

/** The rules' steps in a second as it's played. */
export const STEPS = (20 * RUSH.pace) / 100;

/** Someone who only taps: a champion whose card is lit, or else the next piece in the list, whether or not the bar can pay for it. */
export function tapper({ every, list, where, empty }: Taps, seed: number): Player {
  const roll = dice(seed);
  const beat = Math.round(every * STEPS);
  let n = 0;
  return (b, side) => {
    if (b.tick % beat !== seed % beat) return [];
    const cmds: Command[] = [];
    if (roll(100) < empty) {
      const theirs = (file: number): number => b.units.filter((u) => u.side !== side && Math.abs(u.x - file * 1000 - 500) < 700).length;
      const files = Array.from({ length: FILES }, (_, f) => ({ f, n: theirs(f) * 8 + roll(8) })).sort((p, q) => p.n - q.n);
      cmds.push({ side, do: "aim", file: files[0]!.f });
    } else if (where === "spread" || (where === "moves" && n % 4 === 0)) cmds.push({ side, do: "aim", file: (n * 7 + seed) % FILES });
    const slot = b.sides[side].champs.cards.findIndex((c) => c !== null && whyNot(b, side, c) === null);
    if (slot >= 0) return [...cmds, { side, do: "champ", slot, champ: b.sides[side].champs.cards[slot]! }];
    return [...cmds, { side, do: "send", piece: list[n++ % list.length]! }];
  };
}
