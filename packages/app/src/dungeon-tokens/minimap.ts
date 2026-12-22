/**
 * The token maze's minimap with its fog of war (Eric, Dec 18: "Mini map has fog of war style. Make fucking sure it's coded in a way
 * that's smart and not slowing down frames or redrawing bullshit, even if that means the fog of war is literal square pixels"). One
 * canvas pixel a tile, shown bigger by CSS with nearest filtering (`image-rendering: pixelated`). It's painted only after a move, and only
 * the tiles that changed: the ones newly seen, your old and new tile, a minion beaten, a present opened. Never in the frame loop.
 * It's framed on you (`frame`): the whole maze's canvas sits in a window `MAP_SPAN` tiles across, moved by a CSS transform after a move,
 * so nothing is painted again for the window to follow you.
 */
import { Kind, kindAt, isGoal, same, type Place, type Tile } from "./rules.ts";
import { keyOf, type Run } from "./state.ts";

/** Unseen tiles: dark. Seen ones: light paths on dark woods, so the way reads at a glance; you a bright dot. */
export const FOG = "#1b2230";
export const YOU = "#22e0ff";
export const COLOR: Record<Kind, string> = { [Kind.Wall]: "#2c5236", [Kind.Path]: "#f3e6cc", [Kind.Snowbank]: "#ffffff", [Kind.Fence]: "#a5743f", [Kind.Ice]: "#a9dcf7", [Kind.Building]: "#a33a2e" };

/** Tiles across the minimap's window, centered on you. */
export const MAP_SPAN = 9;
/** A piece to pick up (Dec 19), on the minimap and the big map. */
export const PICKUP = "#b56cff";

export class Minimap {
  private seen = "";
  private you: Tile | null = null;
  private beaten = "";
  private opened = "";
  /** (Tests) How many times it painted, and how many tiles in all. */
  paints = 0;
  tiles = 0;
  /** The place it was made for (the screen makes a new one when the place changes). */
  readonly place: Place;
  private readonly g: CanvasRenderingContext2D;

  constructor(
    readonly canvas: HTMLCanvasElement,
    private readonly p: Place,
  ) {
    this.place = p;
    canvas.width = p.w;
    canvas.height = p.d;
    this.g = canvas.getContext("2d")!;
  }

  /** What tile (c, r) shows for this run. */
  private colorOf(run: Run, c: number, r: number): string {
    if (run.seen[r * this.p.w + c] !== "1") return FOG;
    if (run.at.c === c && run.at.r === r) return YOU;
    const t = { c, r };
    const m = this.p.minions.find((x) => x.c === c && x.r === r);
    // (The boss isn't on the map until he's beaten: he's hidden in the blizzard.)
    if (m && !run.beaten.includes(m.id) && !m.boss) return m.side ? "#ff9f1c" : "#b03030";
    if (this.p.golden && same(this.p.golden, t) && !run.opened.includes(keyOf(t))) return "#ffd84a";
    if (this.p.presents.some((x) => same(x, t)) && !run.opened.includes(keyOf(t))) return "#e0483c";
    if (this.p.pickups.some((x) => same(x, t)) && !run.grabbed.includes(keyOf(t))) return PICKUP;
    if (isGoal(this.p, t)) return "#f3d36b";
    return COLOR[kindAt(this.p, c, r)];
  }
  private dot(run: Run, c: number, r: number): void {
    this.g.fillStyle = this.colorOf(run, c, r);
    this.g.fillRect(c, this.p.d - 1 - r, 1, 1);
    this.tiles++;
  }

  /**
   * The CSS transform that puts tile `t` in the window's middle, at the stylesheet's `--dt-map-px` a tile (so a box that changes size
   * keeps you in the middle); near the maze's edge the window stops at it
   * (you off the middle), so it never shows past the maze.
   */
  frame(t: Tile): string {
    const half = (MAP_SPAN - 1) / 2;
    const fit = (v: number, n: number) => (n <= MAP_SPAN ? (n - 1) / 2 : Math.min(n - 1 - half, Math.max(half, v)));
    const x = fit(t.c, this.p.w);
    const y = fit(this.p.d - 1 - t.r, this.p.d);
    return `translate(calc(var(--dt-map-px) * ${half - x}), calc(var(--dt-map-px) * ${half - y}))`;
  }

  /** Brings the map up to `run`, painting only what changed since the last time (all of it the first time, or after a new run). */
  paint(run: Run): void {
    const { w, d } = this.p;
    const fresh = !this.seen || [...this.seen].some((ch, i) => ch === "1" && run.seen[i] !== "1");
    // (A piece picked up counts with the presents opened: its tile is painted again.)
    const done = [...run.opened, ...run.grabbed];
    if (!fresh && run.seen === this.seen && this.you && same(this.you, run.at) && run.beaten.join() === this.beaten && done.join(";") === this.opened) return;
    this.paints++;
    if (fresh) {
      this.g.fillStyle = FOG;
      this.g.fillRect(0, 0, w, d);
      for (let i = 0; i < run.seen.length; i++) if (run.seen[i] === "1") this.dot(run, i % w, Math.floor(i / w));
    } else {
      for (let i = 0; i < run.seen.length; i++) if (run.seen[i] === "1" && this.seen[i] !== "1") this.dot(run, i % w, Math.floor(i / w));
      if (this.you) this.dot(run, this.you.c, this.you.r);
      this.dot(run, run.at.c, run.at.r);
      for (const m of this.p.minions) if (run.beaten.includes(m.id) && !this.beaten.split(",").includes(m.id)) this.dot(run, m.c, m.r);
      for (const k of done) if (!this.opened.split(";").includes(k)) {
        const [c, r] = k.split(",").map(Number);
        this.dot(run, c!, r!);
      }
    }
    this.seen = run.seen;
    this.you = { ...run.at };
    this.beaten = run.beaten.join();
    this.opened = done.join(";");
  }
}
