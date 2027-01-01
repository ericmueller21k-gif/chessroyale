/**
 * The room record (Jan 1, 2027; docs/areas/fairplay.md, "The room record"): in a crowd match many people answer the same position at the
 * same moment. What they picked, and how strong they are, says how hard the position was; then a player's own picks are read two ways: as a
 * person's of some strength, and as an engine's on some share of the moves. Added over their newest matches, it reaches watch and nothing
 * further. Free: the round's own numbers, no search. Pure: no database, no clock.
 */
import { FAIRPLAY } from "@chessroyale/core";
import type { PlayerGames, Reader } from "./full-file.ts";
import { skipReason, type FairMove } from "./fairplay.ts";

const R = FAIRPLAY.room;
const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));
const round2 = (x: number) => Math.round(x * 100) / 100;
/** A rating as the model counts strength. */
const strength = (rating: number) => (rating - 1500) / 400;
const GRID = Array.from({ length: (R.to - R.from) / R.step + 1 }, (_, i) => strength(R.from + R.step * i));

/** Whose numbers a pick is read by: the round's judge, or its best beside the deep check's (a player's own engine may side with either). */
export type RoomRead = "judge" | "either";

/**
 * One counted pick, small enough to keep with the match's summary: its class (0 the best move, 1 its next two or near it, 2 good, 3 a
 * mistake), whether it came after the opening, and how hard the position was: for each class or better, a middle and its uncertainty.
 */
export type RoomPick = [c: number, late: 0 | 1, ...hard: number[]];

function classOf(m: FairMove, move: string, loss: number, read: RoomRead): number {
  const judge = m.top?.length ? m.top : [m.best];
  const top = read === "either" && m.deep ? (m.deep.top ?? [m.deep.best]) : judge;
  if (move === top[0] || move === judge[0]) return 0;
  return move === top[1] || move === top[2] || loss <= FAIRPLAY.signals.foundLoss ? 1 : loss <= FAIRPLAY.duel.goodLoss ? 2 : 3;
}

/** How hard it was to reach a class: where the position's shape puts it, moved by the room's answers (`found` of them by people of `rating`). */
function difficulty(mean: number, sd: number, slope: number, answers: readonly { n: number; d: number; found: boolean }[]): [number, number] {
  const w = 1 / (sd * sd);
  let [a, h] = [mean, w];
  for (let i = 0; i < 6; i++) {
    let g = -w * (a - mean);
    h = w;
    for (const x of answers) {
      const p = sigmoid(a + slope * x.d);
      g += x.n * ((x.found ? 1 : 0) - p);
      h += x.n * p * (1 - p);
    }
    const step = Math.max(-1.5, Math.min(1.5, g / h));
    a += step;
    if (Math.abs(step) < 1e-3) break;
  }
  return [round2(a), round2(1 / h)];
}

/** A match's counted picks with the room's answers (none from before they were kept, and none in Squads, which has no crowd). */
export function roomPicks(moves: readonly FairMove[], read: RoomRead = "judge"): RoomPick[] {
  return moves.flatMap((m): RoomPick[] => {
    if (!m.room || m.crowd < R.others || skipReason(m) !== null) return [];
    const shape = [1, m.gap !== null && m.gap >= FAIRPLAY.duel.hardGap ? 1 : 0, m.gap !== null && m.gap <= FAIRPLAY.signals.foundLoss ? 1 : 0];
    const model = R.model[read];
    // (Everybody but the player: their own pick taken out of its move.)
    const answers = Object.entries(m.room).flatMap(([move, [all, ratings, loss]]) => {
      const own = move === m.move && m.rated !== undefined;
      const n = own ? all - 1 : all;
      return n > 0 ? [{ n, d: strength((own ? ratings - m.rated! : ratings) / n), c: classOf(m, move, loss, read) }] : [];
    });
    const hard = model.prior.flatMap((p, k) => difficulty(p.reduce((t, x, i) => t + x * shape[i]!, 0), model.sd[k]!, model.slope[k]!, answers.map((x) => ({ n: x.n, d: x.d, found: x.c <= k }))));
    return [[classOf(m, m.move, m.loss, read), m.ply >= R.latePly ? 1 : 0, ...hard]];
  });
}

/** A person's chance of a class at strength `d`, over what's still unknown of the difficulty. */
function personChance(hard: readonly number[], slope: readonly number[], d: number): number[] {
  let last = 0;
  const out = slope.map((b, k) => {
    const p = Math.min(0.97 + 0.005 * k, Math.max(0.02, last + 0.01, sigmoid((hard[2 * k]! + b * d) / Math.sqrt(1 + (Math.PI / 8) * hard[2 * k + 1]!))));
    const chance = p - last;
    last = p;
    return chance;
  });
  return [...out, 1 - last];
}

/** The engine's shares tried: of moves on its best, and on its 2nd or 3rd choice. The first is a person alone; `BEST` of them use its best only. */
const SHARES: [best: number, second: number][] = [0, 0.25, 0.5, 0.75, 1].flatMap((q) =>
  [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1].filter((p) => p + q <= 1 && (q === 0 || Math.round(p * 20) % 5 === 0)).map((p): [number, number] => [p, q]),
);
const BEST = SHARES.filter(([, q]) => q === 0).length;

/** The log-likelihood of some picks at every strength and every share. */
function likelihoods(picks: readonly (readonly [RoomPick, RoomRead])[]): Float64Array[] {
  const t = GRID.map(() => new Float64Array(SHARES.length));
  // (Multiplied up and logged every 40 picks: a log a pick is most of the work, and 40 chances of 0.0001 are still a number.)
  const part = GRID.map(() => new Float64Array(SHARES.length).fill(1));
  picks.forEach(([[c, , ...hard], read], n) => {
    const { slope, engine, second } = R.model[read];
    const log = n % 40 === 39 || n === picks.length - 1;
    for (let i = 0; i < GRID.length; i++) {
      const person = personChance(hard, slope, GRID[i]!);
      // (An engine user finds the best at least as often as the person would; its other chances keep their shape.)
      const best = Math.max(engine[0]!, person[0]!);
      const e = c === 0 ? best : (engine[c]! * (1 - best)) / (1 - engine[0]!);
      const [row, sum] = [part[i]!, t[i]!];
      for (let j = 0; j < SHARES.length; j++) {
        const [p, q] = SHARES[j]!;
        row[j]! *= (1 - p - q) * person[c]! + p * e + q * second[c]! + 1e-4;
        if (!log) continue;
        sum[j]! += Math.log(row[j]!);
        row[j] = 1;
      }
    }
  });
  return t;
}
const most = (t: readonly Float64Array[], from: number, to: number) => Math.max(...t.map((row) => Math.max(...row.subarray(from, to))));

/** What a record says: how much better an engine's share explains the picks than a person of any strength, on its best move (`best`) or its 2nd and 3rd too (`both`). */
export interface RoomRecord {
  best: number;
  both: number;
  matches: number;
  moves: number;
}

/** Knowing one's openings isn't an engine: the whole record counts for at most `R.late` times what the picks after the opening say alone. */
const held = (all: number, late: number) => round2(Math.min(all, R.late * late));

/** The record over some matches' picks, newest first (the newest `R.matches` of those that have any). */
export function roomRecord(matches: readonly (readonly RoomPick[] | undefined)[]): RoomRecord {
  const read = matches.filter((m): m is readonly RoomPick[] => !!m?.length).slice(0, R.matches);
  const picks = read.flat();
  const over = (xs: readonly RoomPick[]) => {
    const t = likelihoods(xs.map((x) => [x, "judge"] as const));
    const person = most(t, 0, 1);
    return [Math.max(0, most(t, 1, BEST) - person), Math.max(0, most(t, 1, SHARES.length) - person)] as const;
  };
  if (!picks.length) return { best: 0, both: 0, matches: 0, moves: 0 };
  // (Nothing said after the opening: nothing counts.)
  const late = over(picks.filter((p) => p[1]));
  const all = late[1] > 0 ? over(picks) : late;
  return { best: held(all[0], late[0]), both: held(all[1], late[1]), matches: read.length, moves: picks.length };
}

/** Whether a record is at the watch bar. */
export const atRoomWatch = (r: RoomRecord): boolean => r.best >= R.watch.best || r.both >= R.watch.both;

/** How a watch's reason from the record starts: one that starts so asks for no deep check (the server's setCase). */
export const ROOM_LINE = "the room record";
/** A watch's reason, and the case page's words for it. */
export const roomLine = (r: RoomRecord): string =>
  `${ROOM_LINE}: ${r.moves} moves of ${r.matches} ${r.matches === 1 ? "match" : "matches"} read ${r.best} on an engine's best move, ${r.both} with its 2nd and 3rd`;

/**
 * The full file's Reader: every stored crowd match, by the deep check's numbers where it read a move and the judge's where it didn't. Its
 * evidence is averaged over the shares an engine may have been used on, so it goes below 0 for a person.
 */
export const roomReader: Reader = ({ crowd }: PlayerGames) => {
  const xs = crowd
    .map((g) => ({
      at: g.at,
      picks: g.moves
        ? [...roomPicks(g.moves.filter((m) => m.deep), "either").map((p) => [p, "either"] as const), ...roomPicks(g.moves.filter((m) => !m.deep)).map((p) => [p, "judge"] as const)]
        : (g.summary.room ?? []).map((p) => [p, "judge"] as const),
    }))
    .filter((x) => x.picks.length);
  const picks = xs.flatMap((x) => x.picks);
  if (xs.length < 2 || picks.length < R.readerMoves) return null;
  const over = (ps: typeof picks) => {
    const t = likelihoods(ps);
    const person = most(t, 0, 1);
    const shares = SHARES.slice(1).map((_, j) => most(t, j + 1, j + 2) - person);
    const top = Math.max(...shares);
    return top + Math.log(shares.reduce((a, x) => a + Math.exp(x - top), 0) / shares.length);
  };
  const [all, late] = [over(picks), over(picks.filter(([p]) => p[1]))];
  const evidence = all > 0 ? Math.max(0, held(all, late)) : round2(all);
  return {
    name: "Crowd, against the room",
    evidence,
    games: xs.length,
    moves: picks.length,
    from: Math.min(...xs.map((x) => x.at)),
    to: Math.max(...xs.map((x) => x.at)),
    said: `In ${xs.length} crowd matches, ${picks.length} moves were measured against what everybody else in the room played in the same positions.`,
  };
};
