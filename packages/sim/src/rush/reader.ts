import { FILES, step, unitDef, type Battle, type Command, type PieceId, type Side, type SideState, type Unit } from "@chessroyale/chess/rush";
import { dice, type Player } from "./players.ts";
import { ALL_PIECES } from "./ways.ts";

/**
 * A player with no habits: it tries a handful of moves on a copy of the battle, plays each about 8 seconds ahead, and sends the one that
 * comes out best, or waits. No cards. It shows what the pieces are really worth, whatever anybody believes about them.
 */
const AHEAD = 170;
const TRIES = 13;

const copySide = (s: SideState): SideState => ({ ...s, waiting: s.waiting.map((w) => ({ ...w })), hand: [], deck: [], discard: [] });
const copy = (b: Battle): Battle => ({
  ...b, sides: [copySide(b.sides[0]), copySide(b.sides[1])], walls: b.walls.map((w) => ({ ...w })), over: null,
  units: b.units.map((u) => ({ ...u, on: u.on.map((s) => ({ ...s })), ...(u.wound ? { wound: [...u.wound] } : {}) })),
});

/** What's still on the board, in points: a piece that will get there counts most of its own, a stopped one a little. */
function promise(b: Battle, u: Unit): number {
  const way = u.side === 0 ? 1 : -1;
  const d = unitDef(b, u.side, u.kind);
  const left = u.dir === 1 ? 8000 - u.y : u.y;
  const gets = Math.min(1, (u.wind * d.speed) / Math.max(1, left));
  const share = (gets * (1 - left / 9000) + 0.05) * (u.against !== undefined ? 0.35 : 0.8);
  return d.points * share * (u.dir === way ? 1 : -1);
}

export function reader(seed: number, never?: PieceId): Player {
  const roll = dice(seed);
  let think = 5 + roll(10);
  let next: { piece: PieceId; file: number } | null = null;
  let ready = 0;

  const value = (b: Battle, side: Side): number => {
    let v = (b.sides[side].points - b.sides[1 - side]!.points) + ((b.sides[side].bar - b.sides[1 - side]!.bar) / 1000) * 0.75;
    for (const u of b.units) v += promise(b, u) * (u.side === side ? 1 : -1);
    return v;
  };

  return (b, side) => {
    const s = b.sides[side];
    if (next) {
      if (b.tick < ready) return [];
      const { piece, file } = next;
      next = null;
      return [{ side, do: "aim", file }, { side, do: "send", piece }];
    }
    if (b.tick < think || s.bar < 700) return [];
    think = b.tick + 14 + roll(8);
    // The files with something on them come up more often than the empty ones.
    const busy = b.units.filter((u) => u.side !== side).map((u) => Math.max(0, Math.min(FILES - 1, Math.floor(u.x / 1000))));
    const moves: { piece: PieceId; file: number }[] = [];
    for (let i = 0; i < TRIES * 3 && moves.length < TRIES; i++) {
      const piece = ALL_PIECES[roll(ALL_PIECES.length)]!;
      if (piece === never || unitDef(b, side, piece).cost > s.bar) continue;
      moves.push({ piece, file: busy.length && roll(10) < 6 ? busy[roll(busy.length)]! : roll(FILES) });
    }
    let best: { move: (typeof moves)[number] | null; v: number } = { move: null, v: play(copy(b), side, null) + 0.15 };
    for (const move of moves) {
      const v = play(copy(b), side, move);
      if (v > best.v) best = { move, v };
    }
    next = best.move;
    ready = b.tick + 3;
    return [];
  };

  function play(b: Battle, side: Side, move: { piece: PieceId; file: number } | null): number {
    for (let t = 0; t < AHEAD; t++) {
      const out: Command[] = move && t === 3 ? [{ side, do: "aim", file: move.file }, { side, do: "send", piece: move.piece }] : [];
      step(b, out);
      b.over = null;
    }
    return value(b, side);
  }
}
