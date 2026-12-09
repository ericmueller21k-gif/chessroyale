/**
 * The town's loading card: its bar and the lines under it (Eric, Dec 8: "the bar loading should move from 0-100 and [show] way more text
 * underneath and keep moving as it loads … add more lines of what's actually being loaded as it loads ... like even 20 lines, quickly in
 * succession"; docs/decisions/2026-12-08-town-load-bar.md).
 *
 * A load is a list of pieces in order, each a real step of `loadTown` (Town.tsx), `startTown3D` (engine3d.ts) or the world engine's
 * `load` and `warmUp` (world/engine.ts). Each piece has its line on the card and its weight on the bar, its measured share of a load
 * (`TOWN_FEEL.loadWeights`), so the bar moves at about an even speed. A piece that reports how far it is (the files' bytes, the pages
 * one by one, each shader) moves the bar inside its own share. The bar never goes back, and reaches 1 only when the town is drawn.
 */
import { TOWN_FEEL } from "./feel.ts";
import { COMMON, type TownFile } from "./manifest.ts";
import { PLAN } from "./plan.ts";

/** A piece of the load (its weight: `TOWN_FEEL.loadWeights`). */
export type LoadPiece = keyof typeof TOWN_FEEL.loadWeights;

/** Each piece's line on the card, as it starts. A piece may say more lines as it goes (a district's pictures, a shader). */
export const LOAD_LINES: Record<LoadPiece, string> = {
  files: "Loading the town's pictures…",
  fonts: "Loading the fonts…",
  place: "Putting each picture in its place…",
  make: "Writing the name tags…",
  items: "Dressing the pawns…",
  rides: "Getting the rides ready…",
  looks: "Waking up the pawns…",
  gpu: "Building the town…",
  engine: "Loading the 3D engine…",
  pages: "Unpacking the pictures for 3D…",
  world: "Laying out the streets…",
  start: "Starting the 3D engine…",
  upload: "Sending the pictures to the graphics card…",
  soft: "Finding the soft shadows…",
  meshes: "Building the houses…",
  pools: "Lighting the lamps…",
  scene: "Putting the town together…",
  signs: "Painting the signs…",
  tables: "Setting up the tables…",
  shaders: "Compiling the shaders…",
  frame: "Drawing the first view…",
  result: "Saving your floor…",
  room: "Opening the room…",
  roomFrame: "Drawing the room…",
};

/** The card's line as it comes back after a lost WebGL context (Town.tsx `restoreTown`, `restoreTown3D`): the pictures put back on the GPU. */
export const AGAIN_LINE = "Loading the town's pictures again…";

/** The 3D town's load, in order (the world engine: `loadTown` with `ENGINE_3D`). */
export const LOAD_3D: readonly LoadPiece[] = ["files", "fonts", "place", "make", "items", "rides", "looks", "engine", "pages", "world", "start", "upload", "soft", "meshes", "pools", "scene", "signs", "tables", "shaders", "frame"];
/** The old renderer's load (`?engine=old`): the same first pieces, then its pictures on the GPU and its warm-up frames (`onGpu`). */
export const LOAD_OLD: readonly LoadPiece[] = ["files", "fonts", "place", "make", "items", "rides", "looks", "gpu"];

/**
 * (Dec 9, Eric: "make sure that loading bar for the town is still happening when you hit ... back to battle tower") A building the
 * town opens straight into, its street not loaded (back from a tower floor, or the last town spot: Town.tsx `direct`): the same card,
 * up until the room's first frames have settled.
 */
export const LOAD_ROOM: readonly LoadPiece[] = ["result", "room", "roomFrame"];

/** A baked file's line as it lands: its district's name (street-plan.json), the shared pictures, or the sidekicks. */
export function fileLine(f: Pick<TownFile, "group" | "district">): string {
  if (f.district === COMMON) return f.group === "shared" ? "Loading the roofs and window lights…" : "Loading the sidekicks…";
  const name = PLAN.districts.find((d) => d.id === f.district)?.name;
  return name ? `Loading ${name.replace(/^The /, "the ")}…` : LOAD_LINES.files;
}

/** (Tests, `__townLoadSteps`) Each line the card said, and how long until the next one (ms). */
export interface LoadTime {
  piece: LoadPiece;
  line: string;
  /** When it was said (ms since the load began), and how long until the next one. */
  at: number;
  ms: number;
}

/**
 * One load's bar: `say` as a piece starts, `part` as it goes (with a new line of it, if any). Each calls `report` with the bar's share
 * (0 to 1, never less than the last) and the line said, if a new one: a line is said once a load (the files of one district come in
 * twos, the sidekicks' in many).
 */
export class LoadBar {
  private readonly from = new Map<LoadPiece, number>();
  private readonly total: number;
  private shown = 0;
  private now: LoadPiece | null = null;
  private readonly said = new Set<string>();
  private at = performance.now();
  private readonly t0 = this.at;
  /** Each line said, when, and how long until the next (the last one's time is set by `done`). */
  readonly times: LoadTime[] = [];
  constructor(
    order: readonly LoadPiece[],
    private readonly report: (share: number, line: string | null) => void,
    private readonly weights: Readonly<Record<LoadPiece, number>> = TOWN_FEEL.loadWeights,
  ) {
    let sum = 0;
    for (const p of order) {
      this.from.set(p, sum);
      sum += weights[p];
    }
    this.total = sum || 1;
  }
  /** Piece `piece` starts (its pieces before it done), with its own line or `line`. A piece not in this load's order is ignored. */
  say(piece: LoadPiece, line?: string): void {
    this.part(piece, 0, line);
  }
  /** Piece `piece` is `within` (0 to 1) of the way through, and says `line` if given (and its own line as it starts). */
  part(piece: LoadPiece, within: number, line?: string): void {
    const from = this.from.get(piece);
    if (from === undefined) return;
    if (this.now !== piece) {
      this.now = piece;
      line ??= LOAD_LINES[piece];
    }
    const share = (from + this.weights[piece] * Math.max(0, Math.min(1, within))) / this.total;
    // (Never back, and never full before `done`: full is the town drawn.)
    this.shown = Math.max(this.shown, Math.min(share, 0.995));
    const say = line && !this.said.has(line) ? line : null;
    if (say) {
      this.said.add(say);
      this.close();
      this.times.push({ piece, line: say, at: Math.round(this.at - this.t0), ms: -1 });
    }
    this.report(this.shown, say);
  }
  /** The town is drawn: the bar full. */
  done(): void {
    this.close();
    this.shown = 1;
    this.report(1, null);
  }
  /** The line before this one: its time set. */
  private close(): void {
    const t = performance.now();
    const prev = this.times.at(-1);
    if (prev && prev.ms < 0) prev.ms = Math.round(t - this.at);
    this.at = t;
  }
}
