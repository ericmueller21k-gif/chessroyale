/**
 * A scripted battle on the device, for the tutorials (docs/decisions/2026-12-22-solo-demo.md): the game's own SoloMatch with every move
 * known ahead. Its engine is this file (no Stockfish, no Maia, no server), its powers come from `seed`, and your clock stands still.
 */
import type { MoveScore, Opening, UciEngine } from "@chessroyale/chess";
import { applyMove, legalMoves, sanLineToUci, START_FEN } from "@chessroyale/chess";

/** What the battle does next, as `SoloDemo.wait` is told: a step of his is its kind ("lightsout", "extra", ...). */
export type DemoNext = "intro" | "yours" | "his" | "end" | (string & {});

export interface SoloDemo {
  /** Every move of the battle from the starting position, yours (White) and his in turn, in SAN. */
  moves: readonly string[];
  /** The seed his powers draw from: the same seed and moves always play the same battle. */
  seed: number;
  /** White's chances (0 to 1) once `ply` half moves are played: what the judge and the evaluation bar read. 0.6 when left out. */
  expected?: (ply: number) => number;
  /** The move played (UCI) in a position that isn't on `moves`, such as his extra move, by the position's first two FEN fields. */
  also?: Readonly<Record<string, string>>;
  /** Moves (UCI) you may try into Hollow's dark besides the scripted one. */
  tries?: readonly string[];
  /** A try into the dark made on the turn that begins this many half moves in, so a skip past it (`skipTo`) has its bulb out too. */
  tried?: Readonly<Record<number, string>>;
  /** Your champion plays the move ("Play move") on the turn that begins this many half moves in, on the way past it (`skipTo`). */
  king?: number;
  /**
   * A bad move you may play on the turn that begins `ply` half moves in, for the champion's save: White's chances after it, and his best answer.
   * The game's own rule makes the save (never while a square is dark: SoloMatch.demoLight).
   */
  blunder?: { ply: number; move: string; expected: number; reply: string };
  /** Nobody is watching now (the screen is dark): your champion's move shows for no time at all. */
  unseen?: () => boolean;
  /** Asked before everything the battle does: it goes on once this settles, the screen holding what it shows meanwhile. */
  wait?: (next: DemoNext) => Promise<void> | void;
}

/** A position's pieces and side to move (what `also` is keyed by). */
export const demoKey = (fen: string): string => fen.split(" ").slice(0, 2).join(" ");

/** The scripted move in each position, and the engine that answers with it. */
export function demoScript(demo: SoloDemo): { best: (fen: string) => string | undefined; engine: UciEngine } {
  const line = sanLineToUci([...demo.moves]);
  const at = new Map<string, string>();
  let fen = START_FEN;
  for (const move of line) {
    at.set(demoKey(fen), move);
    fen = applyMove(fen, move);
  }
  const plyOf = (f: string) => 2 * (Number(f.split(" ")[5]) - 1) + (f.split(" ")[1] === "b" ? 1 : 0);
  const best = (f: string): string | undefined => {
    const legal = legalMoves(f);
    const known = demo.also?.[demoKey(f)] ?? at.get(demoKey(f));
    if (known && legal.includes(known)) return known;
    // (Off the line, as after an extra move of his: the side's next scripted move that can be played.)
    const ply = plyOf(f);
    return line.find((m, i) => i >= ply && i % 2 === ply % 2 && legal.includes(m)) ?? legal[0];
  };
  /** The scripted move first, the rest a hair behind it, each by the side to move. */
  const scores = (f: string, moves: readonly string[]): MoveScore[] => {
    const ply = plyOf(f);
    const white = demo.expected?.(ply + 1) ?? 0.6;
    const mine = ply % 2 ? 1 - white : white;
    const first = best(f);
    const bad = demo.blunder?.ply === ply ? demo.blunder : undefined;
    return [...new Set(moves)].map((move) => (move === bad?.move ? { move, expected: bad.expected, reply: bad.reply } : { move, expected: move === first ? mine : Math.max(0, mine - 0.001) }));
  };
  const top = async (f: string, n: number, only?: readonly string[]) => {
    const first = best(f);
    const moves = only ?? legalMoves(f);
    return scores(f, [...moves.filter((m) => m === first), ...moves.filter((m) => m !== first)].slice(0, n));
  };
  const engine = {
    topMoves: (f: string, n: number) => top(f, n),
    topMovesAt: (f: string, n: number, _nodes: number, only?: readonly string[]) => top(f, n, only),
    scoreMoves: async (f: string, moves: readonly string[]) => scores(f, moves),
    scoreMovesAt: async (f: string, moves: readonly string[]) => scores(f, moves),
    playAtElo: async (f: string) => best(f) ?? "",
  };
  return { best, engine: engine as unknown as UciEngine };
}

const RUY = ["e2e4", "e7e5", "g1f3", "b8c6", "f1b5", "a7a6", "b5a4", "g8f6", "e1g1", "f8e7"];
/** The one opening the runner is given: a boss battle starts from the starting position, and never waits for the real library. */
export const DEMO_LIBRARY: readonly Opening[] = [
  { id: "demo", eco: "C95", name: "Ruy Lopez", family: "Ruy Lopez", unusual: false, moves: RUY, namedPlies: RUY.length, expected: Object.fromEntries([...RUY, ""].map((_, i) => [i, 0.5])) },
];
/** How long a demo's still clock is frozen for, from each turn's start (ms): a day, so nobody sees it run. */
export const DEMO_STILL_MS = 86_400_000;
