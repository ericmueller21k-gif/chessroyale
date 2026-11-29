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
 * - **A lost context:** `held` is what was on the GPU, to load again under the card; whatever was on its way is dropped.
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
  private x = 0;
  private y = 0;
  /** Where the camera was when `tick` last looked for a district to bring in (nothing has changed since: it doesn't look again). */
  private looked: { x: number; y: number; at: number } | null = null;

  constructor(
    m: TownManifest,
    kind: TownKind,
    /** How far the camera can show something from where you stand (squares), at any heading and zoom: set again as the box changes shape. */
    public reach: number,
    private readonly port: DistrictPort,
    private readonly set: DistrictSet = TOWN_PICTURES,
    private readonly dist: (id: string, x: number, y: number) => number = districtDist,
  ) {
    this.ids = districtsOf(m, kind);
    this.common = districtFiles(m, kind, COMMON);
    for (const d of this.ids) {
      this.fullOf.set(d, districtFiles(m, kind, d));
      this.farOf.set(d, districtFiles(m, kind, d, true));
    }
  }

  /**
   * What the loading card waits for, for a camera at (x, y): `common`'s pages, the full pages of the districts within reach, the far
   * copies of the rest (one with no far copy: its full page). Call once, before anything is handed to the painter.
   */
  first(x: number, y: number): number[] {
    this.x = x;
    this.y = y;
    const out = [...this.common];
    for (const d of this.ids) {
      const far = this.farOf.get(d)!;
      if (this.dist(d, x, y) <= this.reach + this.set.fullAhead || !far.length) {
        this.full.add(d);
        out.push(...this.fullOf.get(d)!);
      } else {
        this.far.add(d);
        out.push(...far);
      }
    }
    return out;
  }

  /** Every file that is on the GPU (or was, before a lost context): what's loaded again under the card. */
  held(): number[] {
    return [...this.common, ...this.ids.flatMap((d) => [...(this.full.has(d) ? this.fullOf.get(d)! : []), ...(this.far.has(d) ? this.farOf.get(d)! : [])])];
  }

  /** The context was lost: what was on its way is dropped (its decoded copies let go as its job stops); `held` is loaded again. */
  lost(): void {
    this.gen++;
    this.busy = null;
    this.looked = null;
    const w = this.waiting;
    this.waiting = null;
    w?.go();
  }

  /**
   * Whether `tick` has work between frames, the camera at (x, y): a district on its way in, or one to look for. False once every
   * district is in full, or while none may come in (it looked from here already, and nothing has changed).
   */
  wants(x: number, y: number): boolean {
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

  /** (Tests, `__townDistricts`) The districts in full, those from afar only, and the one coming in. */
  state(): { full: string[]; far: string[]; busy: string | null } {
    return { full: this.ids.filter((d) => this.full.has(d)), far: this.ids.filter((d) => !this.full.has(d)), busy: this.busy };
  }

  /**
   * Between frames, the camera at (x, y): the upload waited for is checked, and with no job under way the nearest district not in
   * full is brought in (`bring`). Cheap when there's nothing to do: every district in, or nothing changed since it last looked.
   */
  tick(x: number, y: number): void {
    this.x = x;
    this.y = y;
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
    if (!this.wants(x, y)) return;
    const now = this.port.now();
    this.looked = { x, y, at: now };
    let next: string | null = null;
    let best = Infinity;
    for (const d of this.ids) {
      if (this.full.has(d)) continue;
      const p = this.put.get(d);
      if (p && (now < p.until || (p.room && Math.hypot(p.x - x, p.y - y) < this.set.swapGap))) continue;
      const far = this.dist(d, x, y);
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
    const later = (room: boolean, open: readonly number[]) => {
      port.close(open);
      // (No room for the nearest one: none for those farther either, until you've moved.)
      if (gen === this.gen) for (const q of room ? this.ids.filter((v) => !this.full.has(v)) : [d]) this.put.set(q, { until: room ? 0 : port.now() + this.set.againMs, x: this.x, y: this.y, room });
      return false;
    };
    if (!(await port.fetch(files))) return later(false, []);
    if (gen !== this.gen) return later(false, files);
    while (!port.adopt(files)) {
      // No room: the farthest district's full page goes, its far copy there first.
      const out = this.farthest(d);
      if (!out) return later(true, files);
      if (!this.far.has(out)) {
        const far = this.farOf.get(out)!;
        if (!(await port.fetch(far))) return later(false, files);
        if (gen !== this.gen) return later(false, [...files, ...far]);
        if (port.adopt(far)) {
          await this.up(far);
          port.close(far);
          if (gen !== this.gen) return later(false, files);
        } else {
          // (No room beside its full page, the atlas full: in that page's place, uploaded at once, so the district is never without
          // a copy for a frame. A far copy is a strip or two, a quarter of the page that left.)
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
    if (gen !== this.gen) return false;
    this.full.add(d);
    return true;
  }

  /** District `d`'s far copy onto the GPU (it has neither copy there): tried again at the next look if it doesn't come. */
  private async afar(d: string, gen: number): Promise<void> {
    const far = this.farOf.get(d)!;
    if (!(await this.port.fetch(far).catch(() => false)) || gen !== this.gen) return this.port.close(far);
    const ok = this.port.adopt(far, true);
    this.port.close(far);
    if (ok) this.far.add(d);
  }

  /** Resolves once `files` are all on the GPU (`tick` looks), or the context is lost. */
  private up(files: readonly number[]): Promise<void> {
    return new Promise((go) => (this.waiting = { files, go }));
  }

  /**
   * The district whose full page goes to make room for `d`'s: the farthest in full that is out of the camera's reach (and `fullAhead`)
   * and `swapGap` squares farther than `d` (so two districts as far as each other never swap back and forth). Null: none may go.
   */
  private farthest(d: string): string | null {
    const need = this.dist(d, this.x, this.y) + this.set.swapGap;
    let out: string | null = null;
    // (Out of reach as the loading card counts it, `fullAhead` more: a home's lot can cross its district's line by a few squares,
    // and a boss walks across one, so a district's pictures stand a little past its squares.)
    let most = Math.max(need, this.reach + this.set.fullAhead);
    for (const v of this.ids) {
      if (!this.full.has(v) || !this.farOf.get(v)!.length) continue;
      const far = this.dist(v, this.x, this.y);
      if (far > most) [out, most] = [v, far];
    }
    return out;
  }
}
