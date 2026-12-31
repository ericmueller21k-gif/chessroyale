import { FILES, type Command } from "@chessroyale/chess/rush";
import { dice, type Player } from "./players.ts";
import type { Taps } from "./ways.ts";

/** A tap every 1.2 seconds. */
const BEAT = 24;

/** Someone who only taps: the next piece in the list on every beat, whether or not the bar can pay for it. */
export function tapper({ list, where, empty }: Taps, seed: number): Player {
  const roll = dice(seed);
  let n = 0;
  return (b, side) => {
    if (b.tick % BEAT !== seed % BEAT) return [];
    const cmds: Command[] = [];
    if (roll(100) < empty) {
      const theirs = (file: number): number => b.units.filter((u) => u.side !== side && Math.abs(u.x - file * 1000 - 500) < 700).length;
      const files = Array.from({ length: FILES }, (_, f) => ({ f, n: theirs(f) * 8 + roll(8) })).sort((p, q) => p.n - q.n);
      cmds.push({ side, do: "aim", file: files[0]!.f });
    } else if (where === "spread" || (where === "moves" && n % 4 === 0)) cmds.push({ side, do: "aim", file: (n * 7 + seed) % FILES });
    cmds.push({ side, do: "send", piece: list[n++ % list.length]! });
    return cmds;
  };
}
