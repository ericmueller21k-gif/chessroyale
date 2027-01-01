/**
 * The bench (/bench, admins only; docs/areas/fairplay.md): what it keeps of a volunteer's two short games against a practice bot, one on
 * their own and one passing every move through a second board by hand, and how the two are read side by side. Pure: no page, no clock, no
 * storage. scripts/bench-read.ts reads the copied numbers with the same code.
 */
export type RunKind = "own" | "copy";

/** One of the volunteer's moves. Times are in ms on their device, from the moment their turn began. */
export interface MoveTime {
  /** How many moves the game had before it (0: White's first). */
  ply: number;
  /** How long it took, as the game's clock counted it. */
  ms: number;
  /** Their clock as the turn began. */
  clock: number;
  /** Their first touch of the board in this turn (null: none, so it was set up before the turn began). */
  touch: number | null;
  /** How often they touched the board in this turn. */
  touches: number;
  /** Played as a premove: no touch in this turn, and at once. */
  pre: boolean;
  /** How long the page was hidden or another window had the focus in this turn, and how many times that began. */
  away: number;
  aways: number;
  /** The piece was dragged to its square (false: tapped there). */
  drag: boolean;
  /**
   * There and back to our server as the move was made (ms; null: no answer). A live game is timed by the server, so the same move there reads
   * as `ms` and about this on top.
   */
  line: number | null;
}

/** Anything else worth a line in the file (a check inside the game, say): what, when in the game, and its own numbers. */
export interface BenchEvent {
  kind: string;
  ply: number;
  at: number;
  data: Record<string, number | string | boolean>;
}

export interface Run {
  kind: RunKind;
  you: "w" | "b";
  control: string;
  /** The bot's rating. */
  bot: number;
  /** The whole game: every move (UCI and SAN), and how long each took (ms). */
  moves: string[];
  sans: string[];
  times: number[];
  mine: MoveTime[];
  events: BenchEvent[];
}

/** What the button copies. No name, no account, no date: a number drawn at random, and the play. */
export interface BenchFile {
  v: 1;
  /** Six digits drawn on the device, so that two files never get mixed up. */
  id: string;
  /** Which game came first. */
  first: RunKind;
  device: "touch" | "mouse";
  /** Where the second board was. */
  second: "device" | "window";
  /** The volunteer's own word for their level. */
  level: string;
  /** About how many moves of the second kind of game weren't passed along (their word, after it). */
  missed: string;
  /** Each kind's games, oldest first. */
  runs: Record<RunKind, Run[]>;
}

/** Further than a finger slips in a tap, and less than a square of the smallest board. */
const DRAG_PX = 14;

/** Listens through one game: touches of the board, and the page left and come back to. */
export class Recorder {
  readonly mine: MoveTime[] = [];
  readonly events: BenchEvent[] = [];
  private touched: number[] = [];
  private press: { x: number; y: number; drag: boolean } | null = null;
  private gone: { from: number; to: number | null }[] = [];

  touch(now: number, x = 0, y = 0): void {
    this.touched.push(now);
    this.press = { x, y, drag: false };
  }

  /** The finger or the button let go, over `DRAG_PX` from where it went down: a drag. */
  lift(x: number, y: number): void {
    if (this.press) this.press.drag = Math.hypot(x - this.press.x, y - this.press.y) > DRAG_PX;
  }

  leave(now: number): void {
    if (this.gone.at(-1)?.to !== null) this.gone.push({ from: now, to: null });
  }

  back(now: number): void {
    const last = this.gone.at(-1);
    if (last && last.to === null) last.to = now;
  }

  event(kind: string, ply: number, at: number, data: BenchEvent["data"] = {}): void {
    this.events.push({ kind, ply, at, data });
  }

  /** A move of theirs was played: `turnAt` is when the turn began, `ms` how long the game counted. */
  move(m: { ply: number; turnAt: number; ms: number; clock: number }, preMs: number): MoveTime {
    const end = m.turnAt + m.ms;
    const touches = this.touched.filter((t) => t >= m.turnAt && t <= end);
    const away = this.gone.map((g) => ({ began: g.from >= m.turnAt && g.from <= end, ms: Math.min(g.to ?? end, end) - Math.max(g.from, m.turnAt) })).filter((g) => g.ms > 0);
    const kept: MoveTime = {
      ply: m.ply,
      ms: m.ms,
      clock: m.clock,
      touch: touches.length ? touches[0]! - m.turnAt : null,
      touches: touches.length,
      pre: !touches.length && m.ms <= preMs,
      away: away.reduce((a, g) => a + g.ms, 0),
      aways: away.filter((g) => g.began).length,
      drag: !!this.press?.drag,
      line: null,
    };
    this.mine.push(kept);
    this.touched = [];
    this.press = null;
    this.gone = this.gone.filter((g) => g.to === null);
    return kept;
  }
}

/** The value a share `q` of the way up the sorted list (0.5: the middle). NaN for an empty one. */
export function quantile(list: readonly number[], q: number): number {
  const s = [...list].sort((a, b) => a - b);
  if (!s.length) return NaN;
  const at = (s.length - 1) * q;
  const lo = Math.floor(at);
  return s[lo]! + (s[Math.min(lo + 1, s.length - 1)]! - s[lo]!) * (at - lo);
}

/** One kind's games in a few numbers (seconds; NaN where there's nothing to read). */
export interface Summary {
  /** Moves read: from `fromPly` on, premoves left out. */
  n: number;
  premoves: number;
  middle: number;
  low: number;
  high: number;
  /** The share of moves made in under 2 seconds. */
  quick: number;
  /** How uneven the times are: the distance from low to high, over the middle. */
  spread: number;
  /** The first touch of the board, and from there to the move. */
  touch: number;
  hand: number;
  /** Taking back on the square just taken on: how many, and their middle time. */
  takebacks: number;
  takeback: number;
  takebackLow: number;
  /** The share of moves during which the page was left. */
  left: number;
}

/** Taking back: a capture on the square the other side has just captured on. */
export const isTakeback = (run: Pick<Run, "moves" | "sans">, ply: number): boolean =>
  ply > 0 && !!run.sans[ply]?.includes("x") && !!run.sans[ply - 1]?.includes("x") && run.moves[ply]!.slice(2, 4) === run.moves[ply - 1]!.slice(2, 4);

export function summarize(games: readonly Run[], fromPly: number): Summary {
  const late = games.flatMap((g) => g.mine.filter((m) => m.ply >= fromPly).map((m) => ({ ...m, back: isTakeback(g, m.ply) })));
  const read = late.filter((m) => !m.pre);
  const s = read.map((m) => m.ms / 1000);
  const touched = read.filter((m) => m.touch !== null);
  const back = read.filter((m) => m.back).map((m) => m.ms / 1000);
  const share = (k: number) => (read.length ? k / read.length : NaN);
  const [low, middle, high] = [quantile(s, 0.1), quantile(s, 0.5), quantile(s, 0.9)];
  return {
    n: read.length,
    premoves: late.length - read.length,
    middle,
    low,
    high,
    quick: share(s.filter((x) => x < 2).length),
    spread: middle > 0 ? (high - low) / middle : NaN,
    touch: quantile(touched.map((m) => m.touch! / 1000), 0.5),
    hand: quantile(touched.map((m) => (m.ms - m.touch!) / 1000), 0.5),
    takebacks: back.length,
    takeback: quantile(back, 0.5),
    takebackLow: quantile(back, 0.1),
    left: share(read.filter((m) => m.away > 0).length),
  };
}

/** How often a move of the first list took longer than one of the second, ties half: 0.5 is no difference, 1 is always. NaN for an empty list. */
export function longer(a: readonly number[], b: readonly number[]): number {
  if (!a.length || !b.length) return NaN;
  let won = 0;
  for (const x of a) for (const y of b) won += x > y ? 1 : x === y ? 0.5 : 0;
  return won / (a.length * b.length);
}

/** A file somebody sent back, or null if it isn't one of ours. */
export function readFile(text: string): BenchFile | null {
  try {
    const f = JSON.parse(text) as BenchFile;
    const games = (list: Run[]) => Array.isArray(list) && list.every((r) => Array.isArray(r.moves) && Array.isArray(r.sans) && Array.isArray(r.mine) && r.mine.every((m) => Number.isFinite(m.ms) && Number.isFinite(m.ply)));
    return f?.v === 1 && !!f.runs && games(f.runs.own) && games(f.runs.copy) ? f : null;
  } catch {
    return null;
  }
}
