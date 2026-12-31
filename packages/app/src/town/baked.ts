/**
 * Chess Town's pictures as the build baked them, loaded (Nov 28, the town's structure, phase 1: DESIGN.md §2,
 * docs/decisions/2026-11-28-town-load-baked.md, 2026-11-28-town-no-device-painting.md). The build paints every picture the town draws
 * that is the same for every player (pictures.ts, scripts/bake-town.ts) into files: a PNG a district's page, and a manifest. Here the
 * loading screen fetches the manifest and this town's files (baked-files.ts; the service worker keeps them) and has the browser decode
 * them off the main thread; the world engine puts them on the GPU (engine3d.ts `startTown3D`) and lets the decoded copies go.
 *
 * The loading screen's files are all or nothing, and there's no other way to make them (phase 1c: the device no longer paints): the
 * manifest unread, a file that didn't come, didn't decode or isn't its size after its retries (`TOWN_PICTURES.retryMs`: asked for
 * again, twice), or a picture this town draws not in the manifest (world-town.ts `listed`), and the loading card says the town
 * didn't load, with Retry, the page saying why once (`TOWN_BAKED_FALLBACK`, problems.ts). So does a load where nothing arrives for
 * `TOWN_PICTURES.stallMs` (a connection that hangs): the loading screen never waits on a request that will never answer. The town
 * closing mid-load stops the fetching and decoding.
 */
import { TOWN_PICTURES, type TownBakedFallback } from "@chessroyale/core";
import type { TownFile, TownKind, TownManifest } from "./manifest.ts";
import { townPics, type TownPics } from "./world-town.ts";
import type { Page } from "../world/types.ts";

/** The baked town, loaded: this town's pictures by name, and its files decoded, in their order; whoever takes them lets them go (`letGo`). */
export interface Baked {
  readonly pics: TownPics;
  readonly pages: readonly Page[];
  /** The files' bytes. */
  readonly bytes: number;
}

/** A decoded file (an ImageBitmap in the browser). */
export interface Decoded {
  readonly width: number;
  readonly height: number;
  close(): void;
}
/** Decodes a file in the browser, its pixels as they are (null: it can't). Tests pass their own. */
export const decodePage: ((b: Blob) => Promise<Decoded>) | null = typeof createImageBitmap === "function" ? (b) => createImageBitmap(b, { premultiplyAlpha: "none", colorSpaceConversion: "none" }) : null;
/** Lets decoded pages go: on the GPU, or not wanted any more. */
export const letGo = (ps: readonly { img: unknown }[]): void => ps.forEach((p) => (p.img as Decoded).close?.());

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
 * (`loadBaked`) One fetching of files under one stall watch: `run` is handed what each fetch needs and `again`, which asks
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

/** (`loadBaked`) The files `want` of `m`, fetched and decoded, each its size: all of them, or none (what had decoded let go). */
async function pagesOf(m: TownManifest, want: readonly number[], net: BakedNet, decode: (b: Blob) => Promise<Decoded>, o: LoadBaked, ask: NetAsk, again: <V>(why: () => TownBakedFallback, get: () => Promise<V>) => Promise<V>, stop: AbortSignal): Promise<Decoded[]> {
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
        const pg = await decode(b);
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
 * The baked town for a town of this `kind`: its manifest and every file of its own, fetched and decoded. Else why not
 * (`TOWN_BAKED_FALLBACK`: the loading card then says the town didn't load): the manifest unread, a file that didn't come, didn't decode
 * or isn't its size (each asked for three times in all), or nothing arriving for `stallMs`. Null: the town closed meanwhile.
 */
export async function loadBaked(kind: TownKind, net: BakedNet, decode: ((b: Blob) => Promise<Decoded>) | null, o: LoadBaked = {}): Promise<Baked | TownBakedFallback | null> {
  if (o.closed?.aborted) return null;
  if (!decode) return "decode";
  return fetching<Baked>(o, async (ask, again, stop) => {
    const m = await again(
      () => "manifest",
      async () => (await net.manifest(ask)) ?? Promise.reject(new Error("manifest")),
    );
    const pics = townPics(m, kind);
    const got = await pagesOf(m, pics.files, net, decode, o, ask, again, stop);
    if (stop.aborted) {
      for (const p of got) p.close();
      throw new Error("stopped");
    }
    return { pics, pages: got.map((p) => ({ img: p as unknown as TexImageSource, w: p.width, h: p.height })), bytes: pics.files.reduce((n, i) => n + m.files[i]!.bytes, 0) };
  });
}
