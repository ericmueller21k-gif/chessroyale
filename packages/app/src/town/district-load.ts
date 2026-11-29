/**
 * Chess Town loaded by district (Nov 29, the town's structure, phase 4, job C: docs/decisions/2026-11-29-town-loads-by-district.md,
 * docs/areas/town-square.md "By district"). The build files each picture under the district that draws it, a full page and a
 * half-size far copy each, and what several draw under `common` (job B: manifest.ts). Here is which of those files are on the GPU:
 *
 * - **Under the loading card** (`first`): `common`'s pages, the full page of every district within the camera's reach of where you
 *   stand (and `fullAhead` squares more: what a frame can draw, whichever way you turn and at any zoom, and the few squares a
 *   district's pictures stand past its own: a lot across its line, a boss on a walk), and the far copy of every other district. So no district is ever drawn with nothing: its far copy at least is there before the card lifts.
 * - **Between frames** (`tick`, one district at a time, nearest first): a district's full page is fetched, decoded off the main thread
 *   and uploaded a strip of rows a slice (the painter's `kept`, in the picture service's slice), and its pictures are drawn from it
 *   once all of it is up. With no room left for it on the atlas, the farthest district's full page goes (its far copy put there first
 *   if it isn't yet), but only one out of the camera's reach and `swapGap` squares farther than the one coming in; if there's none,
 *   it waits until you've moved.
 * - **A lost context:** nothing is brought in while it's lost; once it's back, whatever was on its way is dropped, and the card loads
 *   `first` for where the camera is (the reach in full again) with whatever else was held.
 * - **Where the camera is going** (a chip's or the large map's glide): `tick` brings in what's nearest there first, and lets go only
 *   what is out of reach of both there and the camera. A box grown (a phone turned) looks again at once for what's now in reach.
 *
 * A place is a list of districts, and the town is one such list. A boss dungeon (Eric's idea: a district you teleport into) would be a
 * district no other shows from afar: going in is its full page fetched and handed over under the same card (`first` for the place you
 * arrive in), then the camera moves; coming out, the town's districts are still held. No loading code of its own.
 *
 * No DOM and no painter here: `DistrictPort` is what it drives (Town.tsx: the baked files and the painter), so tests pass their own.
 */
import { TOWN_PICTURES } from "@chessroyale/core";
import { districtDist } from "./districts.ts";
import { COMMON, districtFiles, districtsOf, type TownKind, type TownManifest } from "./manifest.ts";

/** What the loader drives: the baked files (baked.ts) and the painter (paint.ts). Files are their indexes in the manifest. */
export interface DistrictPort {
  /** Fetches and decodes these files: true once they're in memory, false if they didn't come. */
  fetch(files: readonly number[]): Promise<boolean>;
  /**
   * Hands them to the painter, to upload between frames, a strip a slice: false if it has no room for them (none is placed).
   * `now`: uploaded at once (a far copy, into the place its district's full page has just left).
   */
  adopt(files: readonly number[], now?: boolean): boolean;
  /** Whether all of them are on the GPU. */
  placed(files: readonly number[]): boolean;
  /** Lets them go from the GPU. */
  drop(files: readonly number[]): void;
  /** Lets their decoded copies go. */
  close(files: readonly number[]): void;
  /** Whether the painter's context is lost: nothing can be placed, and a refusal says nothing about room. */
  lost(): boolean;
  now(): number;
}

export interface DistrictSet {
  fullAhead: number;
  swapGap: number;
  againMs: number;
}

export class Districts {
  /** The districts this town draws in. */
  readonly ids: readonly string[];
  private readonly common: number[];
  private readonly fullOf = new Map<string, number[]>();
  private readonly farOf = new Map<string, number[]>();
  /** The districts whose full page, and whose far copy, is on the GPU (or on its way there under the loading card). */
  private readonly full = new Set<string>();
  private readonly far = new Set<string>();
  /** A district that didn't come in: not tried again before `until`, nor, if it found no room, until you've moved `swapGap` from (x, y). */
  private readonly put = new Map<string, { until: number; x: number; y: number; room: boolean }>();
  /** The job under way (one at a time): its district, and the upload it waits for. */
  private busy: string | null = null;
  private waiting: { files: readonly number[]; go: () => void } | null = null;
  /** Bumped when the context is lost: a job from before it stops at its next step. */
  private gen = 0;
  /** Where the camera is, and where it's going (the same unless it glides): what's let go must be out of reach of both. */
  private x = 0;
  private y = 0;
  private ax = 0;
  private ay = 0;
  private r: number;
  /** Where the camera was when `tick` last looked for a district to bring in (nothing has changed since: it doesn't look again). */
  private looked: { x: number; y: number; at: number } | null = null;

  constructor(
    m: TownManifest,
    kind: TownKind,
    /** How far the camera can show something from where you stand (squares), at any heading and zoom: set again as the box changes shape. */
    reach: number,
    private readonly port: DistrictPort,
    private readonly set: DistrictSet = TOWN_PICTURES,
    private readonly dist: (id: string, x: number, y: number) => number = districtDist,
  ) {
    this.r = reach;
    this.ids = districtsOf(m, kind);
    this.common = districtFiles(m, kind, COMMON);
    for (const d of this.ids) {
      this.fullOf.set(d, districtFiles(m, kind, d));
      this.farOf.set(d, districtFiles(m, kind, d, true));
    }
  }

  /** How far the camera reaches (squares). Raised (the box grown: a phone turned, a window enlarged), it looks again at once. */
  get reach(): number {
    return this.r;
  }
  set reach(r: number) {
    if (r > this.r) {
      this.looked = null;
      for (const [d, p] of this.put) if (p.room) this.put.delete(d);
    }
    this.r = r;
  }

  /**
   * What the loading card waits for, for a camera at (x, y): `common`'s pages, the full pages of the districts within reach, the far
   * copies of the rest (one with no far copy: its full page). Before anything is handed to the painter, and again under a lost
   * context's card (after `lost`): then with whatever else was held, so the card again waits for the reach in full.
   */
  first(x: number, y: number): number[] {
    this.x = this.ax = x;
    this.y = this.ay = y;
    for (const d of this.ids) {
      if (this.dist(d, x, y) <= this.r + this.set.fullAhead || !this.farOf.get(d)!.length) this.full.add(d);
      else if (!this.full.has(d)) this.far.add(d);
    }
    return this.held();
  }

  /** Every file that is on the GPU (or was, before a lost context): what's loaded again under the card. */
  held(): number[] {
    return [...this.common, ...this.ids.flatMap((d) => [...(this.full.has(d) ? this.fullOf.get(d)! : []), ...(this.far.has(d) ? this.farOf.get(d)! : [])])];
  }

  /**
   * The context is back after a loss: what was on its way is dropped (its decoded copies let go as its job stops), and what waited
   * for room or a file is tried afresh. `first` then says what the card loads again.
   */
  lost(): void {
    this.gen++;
    this.busy = null;
    this.looked = null;
    this.put.clear();
    const w = this.waiting;
    this.waiting = null;
    w?.go();
  }

  /**
   * Whether `tick` has work between frames, the camera at (x, y): a district on its way in, or one to look for. False once every
   * district is in full, or while none may come in (it looked from here already, and nothing has changed).
   */
  wants(x: number, y: number): boolean {
    if (this.port.lost()) return false;
    if (this.busy || this.waiting) return true;
    if (this.full.size === this.ids.length) return false;
    if (this.ids.some((d) => !this.full.has(d) && !this.far.has(d))) return true;
    const l = this.looked;
    return !l || Math.abs(l.x - x) >= 1 || Math.abs(l.y - y) >= 1 || this.port.now() - l.at >= this.set.againMs;
  }

  /** Whether a page is going up between frames now (the painter's `kept` has strips to upload). */
  get uploading(): boolean {
    return !!this.waiting;
  }

  /** (Tests, `__townPaint().districts`) The districts in full, those from their far copy only, those with neither, and the one coming in. */
  state(): { full: string[]; far: string[]; bare: string[]; busy: string | null } {
    const { full, far } = this;
    return { full: this.ids.filter((d) => full.has(d)), far: this.ids.filter((d) => !full.has(d) && far.has(d)), bare: this.ids.filter((d) => !full.has(d) && !far.has(d)), busy: this.busy };
  }

  /**
   * Between frames, the camera at (x, y) and going to (ax, ay) (a glide's end; else where it is): the upload waited for is checked,
   * and with no job under way the district not in full nearest to where it's going is brought in (`bring`). Cheap when there's
   * nothing to do: every district in, or nothing changed since it last looked. Nothing while the context is lost.
   */
  tick(x: number, y: number, ax = x, ay = y): void {
    if (this.port.lost()) return;
    this.x = x;
    this.y = y;
    this.ax = ax;
    this.ay = ay;
    const w = this.waiting;
    if (w && this.port.placed(w.files)) {
      this.waiting = null;
      w.go();
    }
    if (this.busy) return;
    // (A district with neither copy, which only a far copy refused its own page's room could leave: its far copy first.)
    const bare = this.ids.find((d) => !this.full.has(d) && !this.far.has(d));
    if (bare) {
      this.busy = bare;
      const gen = this.gen;
      void this.afar(bare, gen).then(() => gen === this.gen && (this.busy = null));
      return;
    }
    if (!this.wants(ax, ay)) return;
    const now = this.port.now();
    this.looked = { x: ax, y: ay, at: now };
    let next: string | null = null;
    let best = Infinity;
    for (const d of this.ids) {
      if (this.full.has(d)) continue;
      const p = this.put.get(d);
      if (p && (now < p.until || (p.room && Math.hypot(p.x - ax, p.y - ay) < this.set.swapGap))) continue;
      const far = this.dist(d, ax, ay);
      if (far < best) [next, best] = [d, far];
    }
    if (!next) return;
    this.busy = next;
    const gen = this.gen;
    const d = next;
    void this.bring(d, gen)
      .catch(() => false)
      .then((ok) => {
        if (gen !== this.gen) return;
        this.busy = null;
        this.looked = null;
        if (ok) this.put.delete(d);
      });
  }

  /** District `d`'s full page onto the GPU: true once it's there. False: it didn't come or found no room (`put`: tried again later). */
  private async bring(d: string, gen: number): Promise<boolean> {
    const { port } = this;
    const files = this.fullOf.get(d)!;
    // (The context lost meanwhile, or back since: the job stops as it is, nothing let go, nothing put off. A refusal while it's lost
    // isn't "no room": taken as one, every district out of reach lost its page and was put off until you'd walked on, Nov 29's review.)
    const stopped = () => gen !== this.gen || port.lost();
    const later = (room: boolean, open: readonly number[]) => {
      port.close(open);
      // (No room for the nearest one: none for those farther either, until you've moved.)
      if (!stopped()) for (const q of room ? this.ids.filter((v) => !this.full.has(v)) : [d]) this.put.set(q, { until: room ? 0 : port.now() + this.set.againMs, x: this.ax, y: this.ay, room });
      return false;
    };
    if (!(await port.fetch(files))) return later(false, []);
    if (stopped()) return later(false, files);
    while (!port.adopt(files)) {
      if (stopped()) return later(false, files);
      // No room: the farthest district's full page goes, its far copy there first.
      const out = this.farthest(d);
      if (!out) return later(true, files);
      if (!this.far.has(out)) {
        const far = this.farOf.get(out)!;
        if (!(await port.fetch(far))) return later(false, files);
        if (stopped()) return later(false, [...files, ...far]);
        if (port.adopt(far)) {
          await this.up(far);
          port.close(far);
          if (stopped()) return later(false, files);
        } else {
          // (No room beside its full page, the atlas full: in that page's place, uploaded at once, so the district is never without
          // a copy for a frame. A far copy is a quarter of the page that left: up to 2048 x 221 today, about 3.5 strips, in one go
          // outside the slice's budget.)
          port.drop(this.fullOf.get(out)!);
          this.full.delete(out);
          const ok = port.adopt(far, true);
          port.close(far);
          // (It can't be refused the room its own page left; if it were, `tick` puts its far copy up before anything else.)
          if (!ok) return later(true, files);
        }
        this.far.add(out);
      }
      if (this.full.delete(out)) port.drop(this.fullOf.get(out)!);
    }
    await this.up(files);
    port.close(files);
    if (stopped()) return false;
    this.full.add(d);
    return true;
  }

  /** District `d`'s far copy onto the GPU (it has neither copy there): tried again at the next look if it doesn't come. */
  private async afar(d: string, gen: number): Promise<void> {
    const far = this.farOf.get(d)!;
    if (!(await this.port.fetch(far).catch(() => false)) || gen !== this.gen || this.port.lost()) return this.port.close(far);
    const ok = this.port.adopt(far, true);
    this.port.close(far);
    if (ok) this.far.add(d);
  }

  /** Resolves once `files` are all on the GPU (`tick` looks), or the context is lost. */
  private up(files: readonly number[]): Promise<void> {
    return new Promise((go) => (this.waiting = { files, go }));
  }

  /**
   * The district whose full page goes to make room for `d`'s: the farthest in full that is out of the camera's reach (and `fullAhead`),
   * both from where it is and from where it's going, and `swapGap` squares farther than `d` (so two districts as far as each other
   * never swap back and forth). Null: none may go.
   */
  private farthest(d: string): string | null {
    const need = this.dist(d, this.ax, this.ay) + this.set.swapGap;
    let out: string | null = null;
    // (Out of reach as the loading card counts it, `fullAhead` more: a home's lot can cross its district's line by a few squares,
    // and a boss walks across one, so a district's pictures stand a little past its squares.)
    let most = Math.max(need, this.r + this.set.fullAhead);
    for (const v of this.ids) {
      if (!this.full.has(v) || !this.farOf.get(v)!.length) continue;
      const far = Math.min(this.dist(v, this.x, this.y), this.dist(v, this.ax, this.ay));
      if (far > most) [out, most] = [v, far];
    }
    return out;
  }
}
