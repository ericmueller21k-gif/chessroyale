import { RUSH } from "@chessroyale/core";
import { baseDef, newBattle, step, type Battle, type Command, type PieceId, type RushEvent, type Side } from "../src/rush/index.ts";

export const priceOf = (piece: PieceId): number => baseDef(piece).cost;

export interface Sent { piece: PieceId; file?: number; at?: number; /** Steps of wind, for one that's run down (left out: all of its own). */ wind?: number }
export interface Outcome { points: [number, number]; crossed: [string[], string[]]; b: Battle; events: RushEvent[] }

/** A battle with nothing on the board but what's listed, each piece going out at its step whatever the bar holds (one a side a step). */
export function play(up: readonly Sent[], down: readonly Sent[], opts: { seed?: number; steps?: number } = {}): Outcome {
  const b = newBattle(opts.seed ?? 1, [[], []]);
  const events: RushEvent[] = [];
  const crossed: [string[], string[]] = [[], []];
  const steps = opts.steps ?? 500;
  for (const list of [up, down]) if (new Set(list.map((s) => s.at ?? 1)).size < list.length) throw new Error("two pieces of one side at the same step");
  for (let t = 1; t <= steps && !b.over; t++) {
    const out: Command[] = [];
    for (const side of [0, 1] as const)
      for (const s of side ? down : up)
        if ((s.at ?? 1) === t) {
          b.sides[side].aim = s.file ?? 3;
          b.sides[side].bar = RUSH.bar.max;
          out.push({ side, do: "send", piece: s.piece });
        }
    for (const e of step(b, out)) {
      if (e.e === "sent") {
        const wind = (e.side ? down : up).find((s) => (s.at ?? 1) === t && s.piece === e.kind)?.wind;
        if (wind !== undefined) b.units.find((u) => u.id === e.unit)!.wind = wind;
      }
      events.push(e);
      if (e.e === "crossed") crossed[e.side].push(e.kind);
    }
  }
  return { points: [b.sides[0].points, b.sides[1].points], crossed, b, events };
}

/** The same bar spent on both sides, on one file: the cheaper piece goes out as many times as it buys (up to 4), one after another. */
export function duel(up: PieceId, down: PieceId, seed = 1, file = 3): [number, number] {
  const most = Math.max(priceOf(up), priceOf(down));
  const line = (piece: PieceId): Sent[] => {
    const gap = Math.ceil((2 * baseDef(piece).radius) / baseDef(piece).speed) + 2;
    return Array.from({ length: Math.max(1, Math.min(4, Math.round(most / priceOf(piece)))) }, (_, i) => ({ piece, file, at: 1 + i * gap }));
  };
  return play(line(up), line(down), { seed }).points;
}

/** Nothing but one piece, as often as the bar has it, on the file with the fewest of the other side's pieces. */
export const spammer = (piece: PieceId) => (b: Battle, side: Side): Command[] => {
  const s = b.sides[side];
  if (s.bar < priceOf(piece)) return [];
  const n = (f: number): number => b.units.filter((u) => u.side !== side && Math.abs(u.x - f * 1000 - 500) < 700).length * 10 + ((f * 5 + b.tick) % 8);
  const file = [0, 1, 2, 3, 4, 5, 6, 7].sort((p, q) => n(p) - n(q))[0]!;
  return [{ side, do: "aim", file }, { side, do: "send", piece }];
};
