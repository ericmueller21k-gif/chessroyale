import type { ComponentType } from "preact";
import { useEffect, useReducer, useRef, useState } from "preact/hooks";
import { FRONT_DOOR } from "@chessroyale/core";
import { Sheet } from "./components/Sheet.tsx";
import { loadWords, wordsHere, type Area, t } from "./i18n/index.ts";
import { chunk, reloadForStaleChunk, reloadOnTap, serverBuild, styled } from "./stale.ts";

/**
 * What shows in a screen's place until it's here: its own loading view; null, for a piece inside a screen or a notice nobody asked for
 * (nothing, and it's asked for again the next time it's up); or `"over"`, for a sheet or a page that a tap opens over the screen: nothing
 * for the moment it takes, and if it won't load, a sheet that says so, with Try again. The piece's own `onClose` closes it (the type asks for
 * one). (Dec 24: the tap did nothing, nor did any tap after it.) `"over home"`: the same, for one no match goes on under: a Try again that
 * fails too loads the page again, as a screen's does (an older browser keeps a failed file until then).
 */
type Meanwhile<P = { onClose: () => void }> = preact.JSX.Element | null | (P extends { onClose: () => void } ? "over" | "over home" : never);
const isOver = (fallback: Meanwhile) => fallback === "over" || fallback === "over home";
const meanwhile = (fallback: Meanwhile, failed: boolean, props: object, load: () => Promise<unknown>, onLoad: () => void) => {
  if (failed && fallback !== null) return <LoadFailed load={load} onLoad={onLoad} onClose={isOver(fallback) ? (props as { onClose: () => void }).onClose : undefined} reloads={fallback !== "over"} />;
  return isOver(fallback) ? null : (fallback as preact.JSX.Element | null);
};

/** What a group's screens wait for besides their chunk. */
export interface Also {
  /** It's in, or no longer waited for. */
  here(): boolean;
  /** Settles once `here`, and never fails. */
  load(): Promise<void>;
}

/**
 * A group of screens that are their own chunk, off the first load (Nov 10, phone load: home starts fast), as the town
 * square's is. `preload()` fetches it (play is near: the queue, the boss menu, a match starting); `screen(name)` is that
 * screen, drawn at once once the chunk is here, else the plain screen background until it arrives (a moment). No module
 * (a chunk that won't load: stale.ts took it over, and loads the page again only for a deploy) or a failed load: asked again next time,
 * and a screen waiting for it says it didn't load, with Try again (Dec 3, the app audit: an empty screen, or the page reloaded to home).
 * While the page loads again for it, `preload()` never settles (stale.ts `chunk`), so nothing goes on as from a failure: a Resume's tap
 * then goes on in the page it loads, not lost to its own "Couldn't load" (Dec 11, xp.spec's Resume: it held only while the match's
 * screens took longer to load than the server took to answer). Its styles count as part of it (Dec 22, stale.ts `styled`): a screen never
 * opens without its look. `words`: the areas its texts are in (i18n/), part of it too. `also`: what else its screens wait for, asked at
 * each opening (the champion you wear: champion-load.ts).
 */
export function lazyGroup<M>(load: () => Promise<M | undefined>, words: readonly Area[] = [], also?: Also) {
  let mod: M | null = null;
  let loading: Promise<M | null> | null = null;
  const own = (): Promise<M | null> =>
    (loading ??= Promise.all([chunk(load()).then(styled), loadWords(words)]).then(
      ([m]) => (mod = m),
      () => ((loading = null), null),
    ));
  // (Looked at again once both are done: what it waits for may have changed meanwhile, as the account loaded.)
  const preload = !also ? own : () => Promise.all([own(), also.load()]).then(([m]) => (also.here() ? m : also.load().then(() => m)));
  const ready = (): M | null => (!also || also.here() ? mod : null);
  /** `fallback`: what shows until the chunk is here (the plain screen background; null for a piece inside a screen, its box kept by its own). */
  const screen = <K extends keyof M>(name: K, fallback: Meanwhile<M[K] extends (props: infer P) => unknown ? P : never> = <div class="screen" />): M[K] => {
    function Lazy(props: object) {
      const [, loaded] = useReducer((n: number) => n + 1, 0);
      const [failed, setFailed] = useState(false);
      // (`also` is waited for before the first drawing only: a screen up never gives way to its fallback.)
      const up = useRef(false);
      const Screen = (up.current ? mod : ready())?.[name] as ComponentType<object> | undefined;
      up.current ||= !!Screen;
      // (Drawn without it: drawn again once it's here, even if it came between that drawing and this effect, which runs after the paint.
      // Asking whether it's here yet only now left the fallback up for good: the ranked game found from a town table while the chunk was
      // still loading, an empty screen, #1027, Nov 27.)
      const drawnWithout = !Screen;
      useEffect(() => {
        let live = true;
        if (drawnWithout) void preload().then((m) => live && (m ? ((up.current = true), loaded(0)) : setFailed(true)));
        return () => void (live = false);
      }, []);
      if (Screen) return <Screen {...props} />;
      return meanwhile(fallback, failed, props, preload, () => ((up.current = true), loaded(0)));
    }
    return Lazy as M[K];
  };
  return { preload, screen, loaded: ready };
}

/** The areas of the screens below, loaded once home is up (`warmWords`), so opening one draws it at once. */
const later = new Set<Area>();
export const warmWords = (): void => void loadWords([...later]).catch(() => undefined);

/**
 * A screen on the first load whose words aren't (i18n/): drawn at once when they're here, else `fallback` until they are.
 * `export const LadderScreen = worded(Ladder, ["ladder"], …)`.
 */
export function worded<P extends object>(Screen: ComponentType<P>, areas: readonly Area[], fallback: Meanwhile<P> = <div class="screen" />) {
  for (const a of areas) later.add(a);
  return function Worded(props: P) {
    const [, look] = useReducer((n: number) => n + 1, 0);
    const [failed, setFailed] = useState(false);
    const drawn = wordsHere(areas);
    useEffect(() => {
      let live = true;
      if (!drawn) void loadWords(areas).then(() => live && look(0), () => live && setFailed(true));
      return () => void (live = false);
    }, []);
    if (wordsHere(areas)) return <Screen {...props} />;
    return meanwhile(fallback, failed, props, () => loadWords(areas).then(() => true, () => null), () => look(0));
  };
}

/**
 * A screen whose part of the game didn't load: says so, with Try again (greyed while it tries). Drawn as the app's error screen is. `load`:
 * its group's `preload`; `onLoad`: it's here. With `onClose` it's a sheet over the screen, which never loads the page again, except as stale.ts does: a match may be
 * going on under it. (TownPage.tsx shows it too: the town's load is its own.)
 */
export function LoadFailed({ load, onLoad, onClose, reloads = !onClose }: { load: () => Promise<unknown>; onLoad: () => void; onClose?: () => void; reloads?: boolean }) {
  const [trying, setTrying] = useState(false);
  const gone = useRef(false);
  useEffect(() => () => void (gone.current = true), []);
  // Try again: the load again; still failing, the page loads again (an older browser keeps a failed file until it does: stale.ts),
  // unless the device says it's offline, or this is a sheet over a screen (Dec 24: a live 1 v 1), when the page stays (except as stale.ts does) and says so again.
  const retry = (tap = true) => {
    setTrying(true);
    void load().then((m) => {
      // (Left meanwhile, by the town's side menu say: the page isn't loaded again under another screen.)
      if (gone.current) return;
      if (m) return onLoad();
      const stay = () => setTrying(false);
      if (!reloads || (typeof navigator !== "undefined" && navigator.onLine === false)) return stay();
      if (tap) return reloadOnTap();
      // (By itself: only at an address of its own, which the page comes back to; once the server answers; and once a minute at most.)
      if (location.pathname === "/") return stay();
      void serverBuild().then((b) => (b && !gone.current && reloadForStaleChunk()) || stay());
    });
  };
  // (Back online: tried again by itself, as a tap is. A match goes on meanwhile, and its votes and moves were missed until the tap: Dec 22.)
  // (One listener for as long as it's up, so none comes back unheard as a try ends: Dec 24.)
  const online = useRef(retry);
  online.current = (tap) => void (trying || retry(tap));
  useEffect(() => {
    const back = () => online.current();
    window.addEventListener("online", back);
    // (And a screen's file once more by itself after a few seconds: for a moment after a deploy the server can answer a file's name with
    // the app's page. Dec 24.)
    const once = onClose ? undefined : setTimeout(() => online.current(false), FRONT_DOOR.loadAgainMs);
    return () => {
      window.removeEventListener("online", back);
      clearTimeout(once);
    };
  }, []);
  const again = (
    <>
      <p class="muted">{t("common.screenFailedAbout")}</p>
      <button type="button" class="btn btn-primary" disabled={trying} onClick={() => retry()}>
        {t("common.tryAgainButton")}
      </button>
    </>
  );
  if (onClose)
    return (
      <Sheet id="load-failed-title" title={t("common.screenFailed")} onClose={onClose} class="crash load-failed">
        {again}
      </Sheet>
    );
  return (
    <div class="screen center crash load-failed" role="alert">
      <h1>{t("common.screenFailed")}</h1>
      {again}
    </div>
  );
}
