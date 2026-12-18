/**
 * Chess Town's pictures as the build baked them, loaded (Nov 28, the town's structure, phase 1: DESIGN.md §2,
 * docs/decisions/2026-11-28-town-load-baked.md, 2026-11-28-town-no-device-painting.md). The build paints every picture the town draws
 * that is the same for every player (pictures.ts, scripts/bake-town.ts) into files: a PNG a district's page, and a manifest. Here the
 * loading screen fetches the manifest and the files this town draws its first frames from (baked-files.ts; the service worker keeps
 * them), has the browser decode them off the main thread, and hands them to the painter whole (`Painter.adopt`): nothing is painted on
 * the device. By district since phase 4 (Nov 29: district-load.ts says which files): the full pages of the districts within the
 * camera's reach and `common`'s, the other districts' far copies; a district's full page comes later, between frames (`load`).
 *
 * Each picture is a canvas standing in for it (keep-pictures.ts `PageIO.standIn`: empty until something asks for its pixels), asked for
 * by name (`pic`): render.ts's `plan` puts one in each picture's place. With them come each roof's and glow's pieces, each animation's
 * frame times (so no animation is built to count its frames), each box's solid top.
 *
 * Memory (phase 1c, the review of 1b, S6): once the painter has uploaded the files whole they're let go (`release`: 145 to 160 MB of
 * decoded pixels, held beside the GPU's copy until then). A picture's pixels, should a 2D context still ask for them, are read back
 * from the GPU. After a lost WebGL context the files that were on the GPU are fetched and decoded again (`load`: the service worker has
 * them) and handed to the painter again.
 *
 * The loading screen's files are all or nothing, and there's no other way to make them (phase 1c: the device no longer paints): the
 * manifest unread, a file that didn't come, didn't decode or isn't its size after its retries (`TOWN_PICTURES.retryMs`: asked for
 * again, twice), or a picture this town draws not in the manifest (`takeBaked` in render.ts), and the loading card says the town
 * didn't load, with Retry, the page saying why once (`TOWN_BAKED_FALLBACK`, problems.ts). (A district's full page that fails later is
 * no failure of the town: its far copy stays, and it's asked for again.) So does a load where nothing arrives for `TOWN_PICTURES.stallMs` (a connection that hangs):
 * the loading screen never waits on a request that will never answer. The town closing mid-load stops the fetching and decoding.
 */
import { TOWN_PICTURES, type TownBakedFallback } from "@chessroyale/core";
import type { PageIO, Page } from "./keep-pictures.ts";
import type { AtlasPage } from "./paint.ts";
import type { TownFile, TownKind, TownManifest } from "./manifest.ts";

/** The baked town, loaded: its manifest and the files of this town's it has fetched, decoded while they're open. */
export interface Baked {
  readonly manifest: TownManifest;
  readonly kind: TownKind;
  /** How many files it has fetched (each counted once), and their bytes. */
  readonly files: number;
  readonly bytes: number;
  /** Whether picture `name` is this town's: in the manifest, on a file a town of this kind draws from. */
  has(name: string): boolean;
  /** A canvas standing in for picture `name`: a new one each call (the device kept a canvas a painting), empty until its pixels are asked for. */
  pic(name: string): HTMLCanvasElement;
  /** Whether any decoded file is in memory now (until `release`, and again after `load`). */
  readonly open: boolean;
  /**
   * The decoded files in memory (`only`: those of these) and the pictures standing in on each so far, for the painter (`Painter.adopt`):
   * a far copy's pictures at their places on it, half size.
   */
  pages(only?: readonly number[]): AtlasPage[];
  /**
   * Fetches and decodes these files (their indexes in the manifest; those open already are left): a district's page between frames,
   * or what was on the GPU, again, after a lost context. "ok", else why not (as `loadBaked`), or null: stopped (`closed`). All or none.
   */
  load(files: readonly number[], net: BakedNet, o?: LoadBaked): Promise<"ok" | TownBakedFallback | null>;
  /**
   * Lets go of the decoded files (`only`: of these), the painter holding them whole: from here a picture's pixels, should something
   * still ask for them, are `read(c)` (the painter's: what the GPU holds for it, null if it can't say just now).
   */
  release(read: (c: HTMLCanvasElement) => ImageData | null, only?: readonly number[]): void;
  /** Lets go of the decoded files (the town closing: a picture still empty stays so). */
  close(): void;
}

/** What a fetch is handed: `signal` stops it (the town closed, or the load stalled); `moved` is called as its bytes arrive. */
export interface NetAsk {
  signal: AbortSignal;
  moved: () => void;
}
/** Where the files come from (baked-files.ts in the browser; tests pass their own). */
export interface BakedNet {
  manifest(ask: NetAsk): Promise<TownManifest | null>;
  file(name: string, ask: NetAsk): Promise<Blob>;
}

export interface LoadBaked {
  /** (`loadBaked`) The files to fetch with the manifest, once it's read: what the first frames are drawn from (district-load.ts `first`). */
  first?: (m: TownManifest) => readonly number[];
  /** The share of its bytes in and decoded so far (0 to 1), as each file lands, and that file (the loading card names it: load-steps.ts). */
  onShare?: (share: number, file: TownFile) => void;
  /** Aborted as the town closes: nothing more is fetched or decoded, and null comes back (not a failure: nothing to report). */
  closed?: AbortSignal;
  /** The limit with nothing arriving (`TOWN_PICTURES.stallMs`). */
  stallMs?: number;
  /** The waits before a failed file is asked for again (`TOWN_PICTURES.retryMs`). */
  retryMs?: readonly number[];
}

/** (`stallWatch`) How often the stall is checked. */
const STALL_TICK_MS = 1000;
const pageHidden = () => typeof document !== "undefined" && document.visibilityState === "hidden";

/**
 * The loading screen's no-progress guard (the review of phase 1b, S2): `stalled()` runs once `ms` have passed with nothing moving
 * (`moved()` starts the count again). Time with the page hidden doesn't count: a phone holds a hidden page's requests. Only when
 * nothing moves, so a slow connection still coming in is never cut off. `stop()` ends it.
 */
export function stallWatch(ms: number, stalled: () => void): { moved(): void; stop(): void } {
  let quiet = 0;
  const watch = setInterval(() => {
    if (pageHidden()) return;
    if ((quiet += STALL_TICK_MS) < ms) return;
    clearInterval(watch);
    stalled();
  }, STALL_TICK_MS);
  return { moved: () => void (quiet = 0), stop: () => clearInterval(watch) };
}

/**
 * Waits for every one of `all` to settle (the loading screen's fonts, crate items and rides: no time cap, Eric's "load first, then
 * show"). True: all settled. False: nothing of them settled for `stallMs` (the page showing), or `closed` stopped the wait: what's
 * still on its way shows when it lands.
 */
export function settledOrStalled(all: readonly Promise<unknown>[], stallMs: number = TOWN_PICTURES.stallMs, closed?: AbortSignal): Promise<boolean> {
  if (!all.length) return Promise.resolve(true);
  if (closed?.aborted) return Promise.resolve(false);
  return new Promise((done) => {
    let left = all.length;
    const end = (ok: boolean) => {
      watch.stop();
      closed?.removeEventListener("abort", onClose);
      done(ok);
    };
    const onClose = () => end(false);
    const watch = stallWatch(stallMs, () => end(false));
    closed?.addEventListener("abort", onClose, { once: true });
    const one = () => {
      watch.moved();
      if (--left === 0) end(true);
    };
    for (const p of all) p.then(one, one);
  });
}

/** A wait of `ms` that `signal` cuts short (it rejects then). */
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((go, no) => {
    if (signal.aborted) return no(new Error("stopped"));
    const t = setTimeout(() => {
      signal.removeEventListener("abort", stop);
      go();
    }, ms);
    const stop = () => {
      clearTimeout(t);
      no(new Error("stopped"));
    };
    signal.addEventListener("abort", stop, { once: true });
  });

/**
 * (`loadBaked`, `reopen`) One fetching of files under one stall watch: `run` is handed what each fetch needs and `again`, which asks
 * for one thing up to three times in all (`retryMs` apart). What `run` gives; else why it ended (`stall`, or `run`'s own reason); null:
 * the town closed.
 */
async function fetching<T>(o: LoadBaked, run: (ask: NetAsk, again: <V>(why: () => TownBakedFallback, get: () => Promise<V>) => Promise<V>, stop: AbortSignal) => Promise<T | TownBakedFallback>): Promise<T | TownBakedFallback | null> {
  const { closed, stallMs = TOWN_PICTURES.stallMs, retryMs = TOWN_PICTURES.retryMs } = o;
  if (closed?.aborted) return null;
  // One switch stops every fetch and the wait for them: the town closing, or the stall.
  const stop = new AbortController();
  const stopped = new Promise<never>((_, no) => stop.signal.addEventListener("abort", () => no(new Error("stopped")), { once: true }));
  stopped.catch(() => undefined);
  const onClose = () => stop.abort();
  closed?.addEventListener("abort", onClose, { once: true });
  let stalled = false;
  const watch = stallWatch(stallMs, () => {
    stalled = true;
    stop.abort();
  });
  /** The first thing that went wrong for good (its retries spent). */
  let failed: TownBakedFallback | null = null;
  const again = async <V>(why: () => TownBakedFallback, get: () => Promise<V>): Promise<V> => {
    for (let tries = 0; ; tries++) {
      try {
        return await get();
      } catch (e) {
        if (stop.signal.aborted || tries >= retryMs.length) {
          failed ??= why();
          throw e;
        }
        await pause(retryMs[tries]!, stop.signal);
      }
    }
  };
  try {
    const got = await Promise.race([run({ signal: stop.signal, moved: watch.moved }, again, stop.signal), stopped]).catch(() => null);
    if (closed?.aborted) return null;
    if (stalled) return "stall";
    return got ?? failed ?? "file";
  } finally {
    // (Whatever ended it, the other files stop: after one failed for good, none keeps downloading or decoding under the card; the
    // review of phase 1c. Safe after a success: `pagesOf` took its listener off.)
    stop.abort();
    watch.stop();
    closed?.removeEventListener("abort", onClose);
  }
}

/** (`loadBaked`, `reopen`) The files `want` of `m`, fetched and decoded, each its size: all of them, or none (what had decoded let go). */
async function pagesOf(m: TownManifest, want: readonly number[], net: BakedNet, io: PageIO, o: LoadBaked, ask: NetAsk, again: <V>(why: () => TownBakedFallback, get: () => Promise<V>) => Promise<V>, stop: AbortSignal): Promise<Page[]> {
  const { onShare = () => {} } = o;
  const total = want.reduce((s, i) => s + m.files[i]!.bytes, 0) || 1;
  let got = 0;
  const decoded = want.map((i) => {
    const f = m.files[i]!;
    /** Why this file's last try failed. */
    let why: TownBakedFallback = "file";
    return again(
      () => why,
      async () => {
        why = "file";
        const b = await net.file(f.name, ask);
        // (Stopped meanwhile: not decoded.)
        if (stop.aborted) throw new Error("stopped");
        why = "decode";
        const pg = await io.decode(b);
        if (pg.width !== f.w || pg.height !== f.h || stop.aborted) {
          pg.close();
          why = "size";
          throw new Error("size");
        }
        ask.moved();
        onShare((got += f.bytes) / total, f);
        return pg;
      },
    );
  });
  // (Stopped, the stall or the town closing: what has decoded is let go, and what decodes after. A request that never answers
  // would otherwise keep the rest in memory for good.)
  const letGo = () => {
    for (const d of decoded) d.then((p) => p.close(), () => undefined);
  };
  stop.addEventListener("abort", letGo, { once: true });
  try {
    const pages = await Promise.all(decoded);
    stop.removeEventListener("abort", letGo);
    return pages;
  } catch (e) {
    letGo();
    throw e;
  }
}

/**
 * The baked town for a town of this `kind`, with the files `o.first` names fetched and decoded. Else why not (`TOWN_BAKED_FALLBACK`:
 * the loading card then says the town didn't load): the manifest unread, a file that didn't come, didn't decode or isn't its size
 * (each asked for three times in all), or nothing arriving for `stallMs`. Null: the town closed meanwhile.
 */
export async function loadBaked(kind: TownKind, net: BakedNet, io: PageIO | null, o: LoadBaked = {}): Promise<Baked | TownBakedFallback | null> {
  if (o.closed?.aborted) return null;
  if (!io) return "decode";
  return fetching<Baked>(o, async (ask, again, stop) => {
    const m = await again(
      () => "manifest",
      async () => (await net.manifest(ask)) ?? Promise.reject(new Error("manifest")),
    );
    const want = [...(o.first?.(m) ?? m.files.flatMap((f, i) => (f.towns.includes(kind) && !f.far ? [i] : [])))];
    const pages = await pagesOf(m, want, net, io, o, ask, again, stop);
    if (stop.aborted) {
      for (const p of pages) p.close();
      throw new Error("stopped");
    }
    return baked(m, kind, want, pages, io);
  });
}

/** (`loadBaked`) The loaded town over its decoded files. */
function baked(m: TownManifest, kind: TownKind, first: number[], pages: Page[], io: PageIO): Baked {
  /** Each fetched file's page while it's open, by its index in the manifest. */
  const open = new Map<number, Page>(first.map((i, k) => [i, pages[k]!]));
  /** The pictures standing in on each of this town's files: on a far copy too, at their places there. */
  const on = new Map<number, { src: HTMLCanvasElement; x: number; y: number }[]>(m.files.flatMap((f, i) => (f.towns.includes(kind) ? [[i, []]] : [])));
  const got = new Set(first);
  let closed = false;
  let read: ((c: HTMLCanvasElement) => ImageData | null) | null = null;
  const close = (only?: readonly number[]) => {
    for (const [i, p] of [...open])
      if (!only || only.includes(i)) {
        p.close();
        open.delete(i);
      }
  };
  return {
    manifest: m,
    kind,
    get files() {
      return got.size;
    },
    get bytes() {
      return [...got].reduce((s, i) => s + m.files[i]!.bytes, 0);
    },
    has: (name) => {
      const at = m.pictures[name];
      return !!at && on.has(at[0]);
    },
    pic: (name) => {
      const at = m.pictures[name];
      if (!at || !on.has(at[0])) throw new Error(`baked town: no picture "${name}"`);
      const [f, x, y, w, h, ff, fx, fy] = at;
      // (Its pixels: from its file while that's in memory, else from its far copy's, each pixel four; with neither open (`release`),
      // what the GPU holds for it.)
      const src: HTMLCanvasElement = io.standIn(w, h, () => {
        const page = open.get(f);
        if (page) return { page, x, y };
        const far = ff === undefined ? undefined : open.get(ff);
        if (far) return { page: far, x: fx!, y: fy!, half: true };
        const pixels = read?.(src);
        return pixels ? { pixels } : null;
      });
      on.get(f)!.push({ src, x, y });
      if (ff !== undefined) on.get(ff)?.push({ src, x: fx!, y: fy! });
      return src;
    },
    get open() {
      return open.size > 0;
    },
    pages: (only) =>
      [...open].flatMap(([i, page]) => (only && !only.includes(i) ? [] : [{ id: i, img: page as unknown as TexImageSource, width: m.files[i]!.w, height: m.files[i]!.h, far: !!m.files[i]!.far, pics: on.get(i)! }])),
    load: async (files, net, o = {}) => {
      const want = files.filter((i) => !open.has(i) && on.has(i));
      if (!want.length) return o.closed?.aborted ? null : "ok";
      const more = await fetching<Page[]>(o, (ask, again, stop) => pagesOf(m, want, net, io, o, ask, again, stop));
      if (!Array.isArray(more)) return more;
      if (o.closed?.aborted || closed) {
        for (const p of more) p.close();
        return null;
      }
      want.forEach((i, k) => {
        // (Fetched twice at once: the first one stays.)
        if (open.has(i)) more[k]!.close();
        else open.set(i, more[k]!);
        got.add(i);
      });
      return "ok";
    },
    release: (from, only) => {
      read = from;
      // (A picture cut from its far copy before its full page came, a park thing's tap mask, phase 4: cut again from the full page while
      // it's still open, so nothing keeps its far copy's half-size pixels for the visit.)
      for (const [i] of open) if (!m.files[i]!.far && (!only || only.includes(i))) for (const p of on.get(i) ?? []) io.again?.(p.src);
      close(only);
    },
    close: () => {
      closed = true;
      close();
    },
  };
}
