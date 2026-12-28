/**
 * Boss battle music (Eric, Nov 11: "Wire boss battle music into the game"; docs/decisions/2026-11-11-boss-music.md).
 *
 * Each boss with a theme in `public/music/themes.json` has an intro played once and a loop played until the battle's
 * result; a boss without one plays nothing. A boss's theme is fetched as you challenge him or head for his door (Eric, Nov 29; the town
 * fetches only its own, `preloadMusic`), into the service worker's music cache; a theme is decoded when its battle is picked (its loading step and intro) or its room
 * is walked into, never at app start, and let go after (`forgetTheme`). It starts as the battle starts (the intro's end: `bossMusic`'s `live`),
 * or as soon as it arrives if it's late (from its intro), never holding the battle. It plays on its own gain into the game's
 * master (sound.ts's `musicBus`), at MUSIC.volume, under the effects; Settings → Sound's "Music" and "Sound" switches and
 * the page hiding fade it to nothing (the loop keeps its place) and back; the result fades it out and stops it.
 *
 * The handoff's rules (branch stills/trailer-v2, boss-music/README.md): play the intro at t0; start the loop at
 * t0 + introSeconds from offset `pad`, looping between `pad` and `pad + loopSeconds` (the intro's tails ring over the
 * loop's start; the pads hide a decoder's silence at the file's ends). Lengths come from themes.json, never from here.
 *
 * Its room too (Nov 11, docs/decisions/2026-11-11-area-banner-room-music.md): walked into through the door on your own, the boss's
 * theme plays there (`roomMusic`), until you leave. A challenge from the town starts the theme as its splash starts (`splashMusic`;
 * a room's already playing carries straight through), and the battle carries it on.
 *
 * Switching mid-fight (the Hidden Boss, Nov 13: docs/decisions/2026-11-13-hidden-boss-music.md): a battle names the theme it wants
 * now (`MusicBattle.theme`, a key in themes.json; its boss's by default), and a new one takes over by MUSIC_SWITCH's fades
 * (`switchPlan`); one whose loop must start at a given moment (`dropAt`: his boards' split) starts its intro that long before it.
 *
 * The town's own (Eric, Nov 14-15; docs/decisions/2026-11-15-town-music.md): `townMusic`. Its theme (themes.json's `town`) loops in the
 * street town and in buildings with no theme of their own; now and then (TOWN_MUSIC: the first within 3 min of its start, a third of the
 * time within about a minute; then every 1 or 2 passes) a piano solo plays instead of the next pass, and the theme comes back from its top `seconds` after the solo started, the solo ringing out over it. Every join is on
 * the audio clock. A room's theme, a challenge's splash or a battle takes over; leaving a room hands back to the theme, from its top.
 * In memory: the theme while the town is open, and at most one solo, decoded as its turn nears and let go once it has rung out.
 */
import { MUSIC, MUSIC_SWITCH, RECLUSE_MUSIC, RECLUSE_PHASE2, TOWN_MUSIC } from "@chessroyale/core";
import type { Phase } from "./game.ts";
import { forgetAudioFile, isMuted, isPageHidden, loadAudioFile, musicBus, onAudioRebuilt, onMuteChange } from "./sound.ts";

/** One boss's theme as themes.json lists it (other fields, `bpm`, `lufs`…, are notes). */
export interface MusicTheme {
  intro: string | null;
  loop: string;
  introSeconds: number;
  loopSeconds: number;
}
export interface MusicThemes {
  pad: number;
  themes: Record<string, MusicTheme | undefined>;
  /** The town's theme and its solos (Nov 15). */
  town?: TownTheme;
}
/** A piano solo for the town's theme: its file, and how long after it starts the theme comes back (s; the file rings out past it). */
export interface TownSolo {
  id: string;
  file: string;
  seconds: number;
}
/** The town's theme as themes.json lists it: its loop (`pad` as every theme's), and its solos. */
export interface TownTheme {
  loop: string;
  loopSeconds: number;
  solos?: TownSolo[];
}

/** What starts when, on the audio clock (s). */
export interface MusicPlan {
  /** `offset`: how far into its file it starts (a device late for it starts it where it is: s; none, its start). */
  intro: { name: string; at: number; offset?: number } | null;
  loop: { name: string; at: number; offset: number; loopStart: number; loopEnd: number };
}

/**
 * The plan for `boss`'s theme starting at `t0`: its intro at t0, its loop at t0 + introSeconds from `pad`, looping between
 * `pad` and `pad + loopSeconds`. A theme with no intro (or `loopOnly`: the loop picked up again on a new audio context) is
 * the loop alone, from t0. No theme (or one that can't loop): null.
 */
export function musicPlan(themes: MusicThemes | null, boss: string, t0: number, loopOnly = false): MusicPlan | null {
  const th = themes?.themes[boss];
  if (!themes || !th || !th.loop || !(th.loopSeconds > 0)) return null;
  const pad = Math.max(0, themes.pad || 0);
  const intro = th.intro && !loopOnly ? { name: th.intro, at: t0 } : null;
  const at = intro ? t0 + Math.max(0, th.introSeconds || 0) : t0;
  return { intro, loop: { name: th.loop, at, offset: pad, loopStart: pad, loopEnd: pad + th.loopSeconds } };
}

/** How a theme takes over from what's playing, on the audio clock (s): its plan, and when what was playing fades out (over `outMs`). */
export interface SwitchPlan {
  plan: MusicPlan;
  outAt: number;
  outMs: number;
}

/**
 * `theme` taking over at `now` (MUSIC_SWITCH: what's playing fades over its `fadeMs`; `after`, the theme waits for that fade when
 * something is `playing`, else it starts at once, at full level). With `dropAt`, its loop must start exactly then (the Hidden Boss's
 * boards split on it): its intro starts at dropAt − introSeconds, and what's playing fades from there. Late for that (a device that
 * loaded it late, or joined the phase change late; #707's review, m2): its intro now, from where it would be (now − its start), the
 * loop still on the drop. Past the drop (or `loopOnly`): its loop alone, from dropAt (or now, if that's past too). No theme: null.
 */
export function switchPlan(themes: MusicThemes | null, theme: string, now: number, playing: boolean, dropAt: number | null = null, loopOnly = false): SwitchPlan | null {
  const th = themes?.themes[theme];
  if (!th) return null;
  const outMs = MUSIC_SWITCH[theme]?.fadeMs ?? MUSIC.fadeMs;
  if (dropAt !== null) {
    const t0 = dropAt - Math.max(0, th.introSeconds || 0);
    if (!loopOnly && now < dropAt) {
      const plan = musicPlan(themes, theme, t0);
      if (plan?.intro && t0 >= now) return { plan, outAt: t0, outMs };
      if (plan?.intro) return { plan: { ...plan, intro: { ...plan.intro, at: now, offset: now - t0 } }, outAt: now, outMs };
    }
    const at = Math.max(now, dropAt);
    const plan = musicPlan(themes, theme, at, true);
    return plan && { plan, outAt: at, outMs };
  }
  const at = playing && MUSIC_SWITCH[theme]?.after ? now + outMs / 1000 : now;
  const plan = musicPlan(themes, theme, at, loopOnly);
  return plan && { plan, outAt: now, outMs };
}

/**
 * A playlist's themes (a Battle Tower floor's, Eric Dec 20: "take whatever bosses, 2 bosses, 3 bosses, and it should create a loop of
 * those 3 songs"): those in `list` that themes.json has and can loop, in its order, each once. A theme whose loop is one already in it
 * (bosses sharing a theme) is left out, so a floor whose bosses share one plays it on repeat.
 */
export function playlistOf(themes: MusicThemes | null, list: readonly string[]): string[] {
  const out: string[] = [];
  const loops = new Set<string>();
  for (const k of list) {
    const th = themes?.themes[k];
    if (!th || loops.has(th.loop) || !musicPlan(themes, k, 0)) continue;
    loops.add(th.loop);
    out.push(k);
  }
  return out;
}

/**
 * When a theme's pass ends (Date.now()'s clock, ms; `place`: its loop's timing): its first pass's end (its intro, then its loop once
 * through), or the first later one at least `leadMs` after `nowMs`.
 */
export function passEnd(place: LoopPlace, nowMs: number, leadMs = 0): number {
  const len = (place.loopEnd - place.loopStart) * 1000;
  const first = place.wallAt + (place.loopEnd - place.offset) * 1000;
  if (!(len > 0) || first >= nowMs + leadMs) return first;
  return first + Math.ceil((nowMs + leadMs - first) / len) * len;
}

/**
 * A playlist's next theme taking over at `at` (the audio clock; `now` if that's past: a decode that came in late): from its top (or its
 * loop alone, `loopOnly`), fading in over MUSIC.crossfadeMs while what's playing fades out over the same from then.
 */
export function crossfadePlan(themes: MusicThemes | null, theme: string, now: number, at: number, loopOnly = false): SwitchPlan | null {
  const t = Math.max(now, at);
  const plan = musicPlan(themes, theme, t, loopOnly);
  return plan && { plan, outAt: t, outMs: MUSIC.crossfadeMs };
}

/** What a context has to say about when its sound is heard (AudioContext's; optional, as a fake's or an old browser's). */
export type HeardClock = Pick<BaseAudioContext, "currentTime"> & { outputLatency?: number; getOutputTimestamp?: () => AudioTimestamp };
/**
 * The audio clock's time being heard at `perfNow` (performance.now()): the output's own timestamp where the browser gives one,
 * else the clock less its output latency. A moment on screen is matched to the sound by this, not by currentTime (which runs
 * ahead of what's heard by the output's buffering).
 */
export function heardNow(ctx: HeardClock, perfNow: number): number {
  let ts: AudioTimestamp | undefined;
  try {
    ts = ctx.getOutputTimestamp?.();
  } catch {
    // (None: the fallback.)
  }
  if (ts?.contextTime && ts.performanceTime) {
    const t = ts.contextTime + (perfNow - ts.performanceTime) / 1000;
    // (A stale stamp, e.g. just after a resume: not trusted.)
    if (t <= ctx.currentTime && t > ctx.currentTime - 1) return t;
  }
  return ctx.currentTime - (ctx.outputLatency || 0);
}

/** Where a piece is served (MP3 only: it decodes everywhere, iOS Safari included). */
export const musicUrl = (name: string) => `/music/${name}.mp3`;

/** The music's gain for the switches and the page: MUSIC.volume, or nothing. */
export const musicLevel = (on: boolean, muted: boolean, hidden: boolean) => (on && !muted && !hidden ? MUSIC.volume : 0);

/** Moves a gain from where it is now to `to` over `ms`, replacing any fade under way. */
export function fadeTo(param: AudioParam, to: number, now: number, ms: number) {
  const from = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(from, now);
  param.linearRampToValueAtTime(to, now + Math.max(0, ms) / 1000);
}

/** The minimum of the audio graph the player needs (an AudioContext; a fake in the unit tests). */
export type MusicContext = Pick<BaseAudioContext, "currentTime" | "createGain" | "createBufferSource"> & HeardClock & { state?: AudioContextState };

export interface Playing {
  ctx: MusicContext;
  gain: GainNode;
  sources: AudioBufferSourceNode[];
  /** Where its loop is, on the wall clock: to pick it up there on a new audio context (`loopPlace`). */
  place?: LoopPlace;
  /** What it plays (its plan on `ctx`'s clock, and its buffers): to carry it onto a new audio context (`handOver`). */
  plan?: MusicPlan;
  intro?: AudioBuffer | null;
  loop?: AudioBuffer;
  /** A source already set to stop by then (the town's theme at a solo): never let ring past it by a later stop (`stopPlaying`). */
  ends?: Map<AudioBufferSourceNode, number>;
}

/** A loop's timing on Date.now()'s clock: when it starts (from `offset`), and its loop points (s into its file). */
export interface LoopPlace {
  wallAt: number;
  offset: number;
  loopStart: number;
  loopEnd: number;
}

/**
 * Where a loop is at `nowMs` (s into its file), or null while it hasn't started yet (its intro still playing). A new audio context
 * (sound.ts rebuilds one after the window was away, or the sound device changed) picks the music up here, not from its start
 * (Eric, Nov 14: "a hiccup... it sounds like it's restarting").
 */
export function loopPlace(l: LoopPlace, nowMs: number): number | null {
  const t = (nowMs - l.wallAt) / 1000;
  return t >= 0 ? loopAfter(l, t) : null;
}

/** Where a loop started from `offset` is `t` s after it started (s into its file), or null for a loop that can't loop. */
function loopAfter(l: Pick<LoopPlace, "offset" | "loopStart" | "loopEnd">, t: number): number | null {
  const len = l.loopEnd - l.loopStart;
  const first = l.loopEnd - l.offset;
  if (!(len > 0)) return null;
  return t < first ? l.offset + t : l.loopStart + ((t - first) % len);
}

/** When each piece starts (s, its context's clock) and how far into its file: the intro's (null: none, or it's over) and the loop's. */
export interface Starts {
  intro: [at: number, offset: number] | null;
  loop: [at: number, offset: number];
}
const planStarts = (plan: MusicPlan): Starts => ({ intro: plan.intro && [plan.intro.at, plan.intro.offset ?? 0], loop: [plan.loop.at, plan.loop.offset] });

/**
 * A plan carried onto a new audio context (Nov 14, `handOver`): every time on it moved by `d` (the new clock less the old, for the
 * same moment heard), nothing starting before `from` (the new clock): a piece already under way starts at `from`, as far into its
 * file as it has got (the loop by its loop points; the intro, `introLength` s long, if it hasn't ended).
 */
export function carriedStarts(plan: MusicPlan, d: number, from: number, introLength: number): Starts {
  let intro: Starts["intro"] = null;
  if (plan.intro) {
    const at = plan.intro.at + d;
    const o = plan.intro.offset ?? 0;
    if (at >= from) intro = [at, o];
    else if (o + from - at < introLength) intro = [from, o + from - at];
  }
  const at = plan.loop.at + d;
  const loop: Starts["loop"] = at >= from ? [at, plan.loop.offset] : [from, loopAfter(plan.loop, from - at) ?? plan.loop.offset];
  return { intro, loop };
}

/**
 * Starts a plan on `ctx` into `out`, at gain `level`: the intro once (if it has one and its buffer), the loop looping (at `starts`:
 * the plan's own times, or where a carried plan picks up). Returns what's playing, to fade and stop.
 */
export function startPlan(ctx: MusicContext, out: AudioNode, plan: MusicPlan, intro: AudioBuffer | null, loop: AudioBuffer, level: number, starts: Starts = planStarts(plan)): Playing {
  const gain = ctx.createGain();
  gain.gain.value = level;
  gain.connect(out);
  const sources: AudioBufferSourceNode[] = [];
  if (starts.intro && intro) {
    const a = ctx.createBufferSource();
    a.buffer = intro;
    a.connect(gain);
    const [at, into] = starts.intro;
    if (into > 0) a.start(at, into);
    else a.start(at);
    sources.push(a);
  }
  const b = ctx.createBufferSource();
  b.buffer = loop;
  b.loop = true;
  b.loopStart = plan.loop.loopStart;
  b.loopEnd = plan.loop.loopEnd;
  b.connect(gain);
  b.start(starts.loop[0], starts.loop[1]);
  sources.push(b);
  const place = { wallAt: Date.now() + (plan.loop.at - ctx.currentTime) * 1000, offset: plan.loop.offset, loopStart: plan.loop.loopStart, loopEnd: plan.loop.loopEnd };
  return { ctx, gain, sources, place, plan, intro, loop };
}

/** Fades what's playing out over `ms` and stops it there: from now, or from `at` (the audio clock, s) if that's later. */
export function stopPlaying(p: Playing, ms: number, at?: number) {
  const now = p.ctx.currentTime;
  const from = Math.max(now, at ?? now);
  try {
    if (from > now) {
      // (Held at its level until then.)
      const g = p.gain.gain;
      g.cancelScheduledValues(from);
      g.setValueAtTime(g.value, from);
      g.linearRampToValueAtTime(0, from + ms / 1000);
    } else fadeTo(p.gain.gain, 0, now, ms);
  } catch {
    // (A closed context: nothing is playing anyway.)
  }
  for (const s of p.sources) {
    try {
      s.stop(Math.min(from + ms / 1000, p.ends?.get(s) ?? Infinity));
    } catch {
      // Already stopped, or its context closed.
    }
  }
  setTimeout(
    () => {
      try {
        p.gain.disconnect();
      } catch {
        // Already gone.
      }
    },
    (from - now) * 1000 + ms + 200,
  );
}

// ---- The Music switch (Settings → Sound, and the match's Options): on unless switched off, remembered on the device. ----
/**
 * What is fading out at its end (a battle's result, a room left, a splash gone: MUSIC.endFadeMs), by its theme, and when that fade
 * ends (its context's clock). A new copy of the same theme starting meanwhile (a room walked back into, a rematch, the Hidden Boss's
 * room into his fight) cuts it short to MUSIC.handoffMs: never two copies of one theme sounding past that (Nov 14).
 */
let ending: { theme: string; p: Playing; until: number }[] = [];
/** `p` (playing `theme`) fades out over MUSIC.endFadeMs and stops. */
function endPlaying(p: Playing, theme: string) {
  stopPlaying(p, MUSIC.endFadeMs);
  ending = ending.filter((e) => e.p !== p && e.p.ctx.currentTime < e.until);
  ending.push({ theme, p, until: p.ctx.currentTime + MUSIC.endFadeMs / 1000 });
}
/** A new copy of `theme` is starting: one still fading out at its end stops within MUSIC.handoffMs instead. */
function cutEnding(theme: string) {
  for (const e of ending) if (e.theme === theme && e.p.ctx.currentTime + MUSIC.handoffMs / 1000 < e.until) stopPlaying(e.p, MUSIC.handoffMs);
  ending = ending.filter((e) => e.theme !== theme && e.p.ctx.currentTime < e.until);
}

const MUSIC_KEY = "brc.music";
const switchListeners = new Set<() => void>();
let on = (() => {
  try {
    return globalThis.localStorage?.getItem(MUSIC_KEY) !== "0";
  } catch {
    return true;
  }
})();
export const musicOn = () => on;
export function setMusicOn(v: boolean) {
  on = v;
  try {
    globalThis.localStorage?.setItem(MUSIC_KEY, v ? "1" : "0");
  } catch {
    // Not important: it lasts until a reload.
  }
  switchListeners.forEach((l) => l());
}
export function onMusicChange(fn: () => void): () => void {
  switchListeners.add(fn);
  return () => switchListeners.delete(fn);
}

// ---- The player: one battle at a time. ----
const log = (line: string) => (globalThis as { __soundLog?: string[] }).__soundLog?.push(line);

/**
 * The song list, asked for by its contents' hash (vite.config.ts's `__THEMES_HASH__`), so a page never gets another version's. Right after a
 * deploy the page is the new one while the old service worker still answers its files: asked for by its plain name, it gave the list it had
 * kept, without a new boss, and his battle was silent until a reload (Eric, Dec 28: Bramble).
 */
declare const __THEMES_HASH__: string | undefined;
export const THEMES_URL = typeof __THEMES_HASH__ === "string" ? `/music/themes.json?v=${__THEMES_HASH__}` : "/music/themes.json";

let themesFile: Promise<MusicThemes | null> | null = null;
/** themes.json once it's in. */
let themesNow: MusicThemes | null = null;
function loadThemes(): Promise<MusicThemes | null> {
  if (!themesFile) {
    const p = fetch(THEMES_URL)
      .then((r) => (r.ok ? (r.json() as Promise<MusicThemes>) : null))
      .catch(() => null)
      // (A failure is asked again next time.)
      .then((t) => (t ? (themesNow = t) : ((themesFile = null), null)));
    themesFile = p;
  }
  return themesFile;
}

/** Every theme's pieces, as served (each once), but those of the themes in `skip`. */
export function musicFiles(themes: MusicThemes, skip: readonly string[] = []): string[] {
  const urls = new Set<string>();
  for (const [key, th] of Object.entries(themes.themes)) {
    if (!th || skip.includes(key)) continue;
    if (th.intro) urls.add(musicUrl(th.intro));
    if (th.loop) urls.add(musicUrl(th.loop));
  }
  return [...urls];
}

/** The town's pieces, as served: its theme, then its solos in TOWN_MUSIC.order. */
export function townFiles(themes: MusicThemes): string[] {
  const t = themes.town;
  if (!t?.loop) return [];
  return [t.loop, ...TOWN_MUSIC.order.map((id) => t.solos?.find((s) => s.id === id)?.file)].filter((f): f is string => !!f).map(musicUrl);
}

/** The pieces the town's loading (or a fight's `ahead`) has fetched, or is fetching, this visit. */
const preloaded = new Set<string>();
/**
 * The town's own music fetched ahead: its theme, then its solos (fetched, never decoded; each decoded as its turn nears). The bosses'
 * themes are not (Eric, Nov 29: "the moment you hit like challenge on a boss... it should start the download"; it replaces Nov 12's
 * every theme at the town's start, about 44 MB): a boss's theme is fetched as you set off through his door (`roomMusicLoad`), as his
 * challenge's splash starts (`splashMusic`), or as his battle is picked from the boss menu (`bossMusic`), then kept on the device
 * (the service worker's music cache, across versions). The town calls it after its first frame; it must never hold the town up. Music
 * or Sound off: nothing. Each piece once a visit. `onShare` hears the share of the pieces in (0 to 1) as each lands; resolves once all
 * have landed or failed (a failure is fetched again next time).
 */
export async function preloadMusic(onShare: (share: number) => void = () => {}): Promise<void> {
  if (!wanted()) return;
  const themes = await loadThemes();
  if (!themes || !wanted()) return;
  // (The theme first, decoded by its player to play now (townMusic), then its solos' bytes.)
  if (townLoading) await townLoading;
  await fetchPieces(townFiles(themes), onShare);
}

/**
 * Fetches (never decodes) each of these pieces not fetched yet this visit, one at a time (Nov 14: all at once, the bosses' 44 MB then took the
 * whole link from whatever else the page asked for); `onShare` as preloadMusic's.
 */
async function fetchPieces(all: readonly string[], onShare: (share: number) => void = () => {}): Promise<void> {
  const urls = all.filter((u) => !preloaded.has(u));
  urls.forEach((u) => preloaded.add(u));
  let done = 0;
  for (const url of urls) {
    // (Low priority: anything else the page asks for first. Read to the end, as a blob, not into the page's memory: the service worker
    // copies it into its cache as it passes.)
    await fetch(url, { priority: "low" } as RequestInit)
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .catch(() => void preloaded.delete(url));
    onShare(++done / urls.length);
  }
}

interface Theme {
  themes: MusicThemes;
  intro: AudioBuffer | null;
  loop: AudioBuffer;
}
const asked = new Set<string>();
/** How many times each theme has been let go (`forgetTheme`): a load that sees it change on its way stops. */
const forgets = new Map<string, number>();
/** Fetches and decodes `boss`'s theme (kept for the visit: sound.ts's file cache). Null: no theme, or it didn't load. */
async function loadTheme(boss: string): Promise<Theme | null> {
  const gen = forgets.get(boss) ?? 0;
  const themes = await loadThemes();
  const th = themes?.themes[boss];
  if (!themes || !th || !musicPlan(themes, boss, 0)) return null;
  if (!asked.has(boss)) {
    asked.add(boss);
    log(`music:load:${boss}`);
  }
  // (The intro first, short and quick to decode, then the loop: Nov 11.)
  const intro = th.intro ? await loadAudioFile(musicUrl(th.intro)) : null;
  // (Let go while its intro decoded, its battle over or its room left: its loop isn't decoded for nothing. Dec 6, audit pass 3 item 45.)
  if ((forgets.get(boss) ?? 0) !== gen) return null;
  const loop = await loadAudioFile(musicUrl(th.loop));
  return loop ? { themes, intro, loop } : null;
}

/**
 * The battle the app is in: `key` names it (its match), `live` once it has started (past its intro). `theme`: the theme it wants
 * now (a key in themes.json; its boss's if none), switched to by MUSIC_SWITCH's fades as it changes; `dropAt` (Date.now()'s clock,
 * ms): that theme's loop starts exactly then (`switchPlan`). `ahead`: themes it may switch to, fetched (not decoded) as it begins;
 * `next`: the one due next, decoded now so it's ready. `then`: the theme it switches to at a moment already known (its loop's drop,
 * `dropAt`), taken over MUSIC.switchAheadMs before its intro starts once its own theme has started (`wantNow`): scheduled ahead on
 * the audio clock, so a busy moment as it's due never starts it late (Dec 11). `playlist`: themes played in turn, round and round, from
 * the first (its `theme`): each one pass to its end, then the next crossfades in (a Battle Tower floor's bosses' themes, Eric Dec 20;
 * `playlistOf`, `listSchedule`). One theme in it (or none): that theme on repeat, as ever.
 */
export interface MusicBattle {
  key: unknown;
  boss: string;
  live: boolean;
  theme?: string;
  dropAt?: number;
  ahead?: readonly string[];
  next?: string;
  then?: { theme: string; dropAt: number };
  playlist?: readonly string[];
}
/** A battle's playlist as themes.json allows it (empty before it's read, or with none). */
const listOf = (b: MusicBattle) => (b.playlist && themesNow ? playlistOf(themesNow, b.playlist) : []);
/** The theme a battle plays now: its playlist's whose turn it is (`listTurn`), else its own. */
const themeOf = (b: MusicBattle) => {
  const l = listOf(b);
  return l.length > 1 ? l[listTurn % l.length]! : (b.theme ?? b.boss);
};
/**
 * Which themes themes.json lists, for a Battle Tower floor's pick (tower.ts FloorPlay.music); null while it isn't read yet (then
 * fetched, if music is wanted: the battle asks again as it renders).
 */
export function themeKnown(): ((id: string) => boolean) | null {
  const t = themesNow;
  if (!t) {
    if (wanted()) void loadThemes();
    return null;
  }
  return (id) => !!t.themes[id];
}
let battle: MusicBattle | null = null;
/** `room`: carried from the room playing its theme (the token maze's, into a minion's fight): handed back to it at the battle's end. */
let playing: (Playing & { key: unknown; boss: string; theme: string; room?: boolean }) | null = null;
/** What a switch left playing until its fade is done (stopped at once by the result, Music off or the page hiding). */
let leaving: Playing[] = [];
/** The theme a battle said is due next, decoded as it said so (`next`). */
let nextLoaded: string | undefined;
/** The battle and theme whose start is waiting for it to load. */
let starting: { b: MusicBattle; theme: string } | null = null;
/** When a battle's `then` is due to take over (Date.now()'s clock), and the timer that looks then (`wantNow`). */
let thenDue: number | null = null;
let thenTimer: ReturnType<typeof setTimeout> | null = null;
/**
 * A playlist's state: whose turn it is (an index, round and round), the theme decoded ahead for the next turn, when the next takes over
 * (Date.now()'s clock: the end of the pass playing), how many themes in a row didn't load (skipped, once round the list at most) and
 * the timers for the next turn's decode and its switch.
 */
let listTurn = 0;
let listNext: string | null = null;
let listDue: number | null = null;
let listSkips = 0;
let listTimers: ReturnType<typeof setTimeout>[] = [];
function clearList() {
  for (const t of listTimers) clearTimeout(t);
  listTimers = [];
  listDue = null;
  const n = listNext;
  listNext = null;
  if (n) setTimeout(() => forgetTheme(n), MUSIC.endFadeMs + 250);
}
function clearThen() {
  if (thenTimer) clearTimeout(thenTimer);
  thenTimer = null;
  thenDue = null;
}

/**
 * The theme a battle wants now, and its drop: its own; or its `then`, once its own has started (or `then` has) and `then`'s intro
 * starts within MUSIC.switchAheadMs (its intro's length before its drop, themes.json's introSeconds). Until then a timer looks again
 * when it's due.
 */
function wantNow(b: MusicBattle): { theme: string; dropAt?: number } {
  const own = { theme: themeOf(b), dropAt: b.dropAt };
  const t = b.then;
  const th = t && themesNow?.themes[t.theme];
  if (!t || !th || t.theme === own.theme || (playing?.theme !== own.theme && playing?.theme !== t.theme)) return own;
  const due = t.dropAt - Math.max(0, th.introSeconds || 0) * 1000 - MUSIC.switchAheadMs;
  if (Date.now() >= due) return t;
  if (thenDue !== due) {
    clearThen();
    thenDue = due;
    thenTimer = setTimeout(() => {
      thenTimer = null;
      thenDue = null;
      maybeStart();
    }, due - Date.now());
  }
  return own;
}

const wanted = () => on && !isMuted();
/** Music is wanted (its switch and Sound's on): `preloadMusic` fetches then. */
export const musicWanted = () => wanted();
const level = () => musicLevel(on, isMuted(), isPageHidden());

/**
 * The music's own gain (`musicOut`, sound.ts) dipped for a moment that needs to be heard over it (Eric, Dec 13: Gravity Well, "we want it
 * to be heard more"): to `level` times its normal level over `ms`, and back by `undipMusic`. A second dip while dipped keeps it dipped,
 * and it comes back as the last of them ends (Gravity Well's in a tutorial, itself dipped).
 * The normal level is read once from each gain: a dip begun while the last one was still coming back would take a low one for normal.
 */
let dips = 0;
let normal: { out: GainNode; level: number } | null = null;
const normalOf = (out: GainNode) => (normal?.out === out ? normal : (normal = { out, level: out.gain.value })).level;
export function dipMusic(level: number, ms = 300) {
  const bus = musicBus();
  if (dips++ || !bus) return;
  fadeTo(bus.out.gain, normalOf(bus.out) * level, bus.ctx.currentTime, ms);
}
export function undipMusic(ms = 600) {
  const bus = musicBus();
  if (dips === 1 && bus && normal?.out === bus.out) fadeTo(bus.out.gain, normal.level, bus.ctx.currentTime, ms);
  dips = Math.max(0, dips - 1);
}

/**
 * A tutorial's scripted battle, played as a real one's (`bossMusic`), and null as it goes. Its key stays the same through the script's jumps back
 * and ahead, so its music plays on. A real battle that starts meanwhile takes over, and this one's end leaves that alone.
 */
let demoKey: unknown = null;
export function demoMusic(b: MusicBattle | null) {
  const own = demoKey !== null && battle?.key === demoKey;
  demoKey = b?.key ?? null;
  if (b || own) bossMusic(b);
}

/**
 * Called by the app on every render with the boss battle it shows (App.tsx): null when there's none, or at its result. A
 * new battle fetches its theme (if music is wanted); `live` starts it; null (or another battle) ends the last one.
 */
export function bossMusic(b: MusicBattle | null) {
  // (The app shows no battle of its own under a tutorial's: that one plays on.)
  if (!b && demoKey !== null && battle?.key === demoKey) return;
  if (battle && (!b || battle.key !== b.key || battle.boss !== b.boss)) endBattle();
  if (!b) return;
  if (!battle) {
    listTurn = 0;
    listSkips = 0;
    clearList();
    battle = { ...b };
    // (Its splash's music, started as the challenge's splash started, carries on: no restart at "START!".)
    if (carried?.boss === themeOf(b)) {
      playing = { ...carried, key: b.key, theme: carried.boss };
      carried = null;
      log(`music:carry:${b.boss}`);
    } else if (roomPlaying?.boss === themeOf(b)) {
      // (A room playing the theme the battle names (the token maze's, Eric Dec 19: "keep the music running for the dungeon"): the battle
      // carries it on, no restart, and hands it back to the room at its end.)
      playing = { ...roomPlaying, key: b.key, boss: b.boss, theme: roomPlaying.boss, room: true };
      roomPlaying = null;
      log(`music:carry:room:${playing.theme}`);
    }
    // (Any room's music ends: a battle picked from the menu. Not forgotten: forgetTheme keeps a theme whose battle has begun.)
    endRoom();
    if (wanted()) {
      void loadTheme(themeOf(b));
      if (b.ahead?.length) void fetchAhead(b.ahead);
    }
  } else if (themeOf(b) !== themeOf(battle) || b.dropAt !== battle.dropAt) {
    // (Its next theme: maybeStart switches to it.)
    battle.theme = b.theme;
    battle.dropAt = b.dropAt;
  }
  if (b.then?.theme !== battle.then?.theme || b.then?.dropAt !== battle.then?.dropAt) {
    battle.then = b.then;
    clearThen();
  }
  if (b.live && !battle.live) battle.live = true;
  if (b.next !== nextLoaded) {
    const was = nextLoaded;
    nextLoaded = b.next;
    // (The one it said before, now neither due nor playing: let go. forgetTheme keeps it if it's the theme now.)
    if (was) forgetTheme(was);
    if (b.next && wanted()) void loadTheme(b.next);
  }
  maybeStart();
  townCheck();
}

/**
 * The Hidden Boss's theme at this point of his fight (Nov 13, RECLUSE_MUSIC): his child form's (`child`: his room's theme) from the
 * fight's start until the new match against his adult form, then his adult form's; beaten with his phase change to follow (`toPhase2`:
 * solo), his beaten theme at once, through his talk and the absorption; from the phase change, the transformation's, its loop
 * starting exactly as the board cracks into four (`dropAt`: the phase's `splitAt`; its intro starts that intro's length before,
 * `switchPlan`), on through phase 2 until every board is decided. `changeAt`: when his phase change starts, known from his fall on
 * (his cutscene's end, Date.now()'s clock): the transformation's switch is then scheduled ahead (`then`, its drop the split's
 * moment: PHASE_CHANGE.crackAt), never only as the phase change shows (Dec 11: about 180 ms before its intro was due). Null: the
 * music ends (the result, or phase 1 won where no phase 2 follows: as for any boss).
 */
export function recluseMusic(
  phase: Phase,
  result: boolean,
  simulDecided: boolean,
  child = false,
  changeAt?: number,
): { theme: string; dropAt?: number; next?: string; then?: { theme: string; dropAt: number } } | null {
  // (His child form: his room's theme, through his fall as he grows up; the new match against his adult form switches to its theme
  // with MUSIC_SWITCH's fade, the adult's decoded meanwhile.)
  if (child && phase.kind !== "results") return { theme: RECLUSE_MUSIC.child, next: RECLUSE_MUSIC.adult };
  if (phase.kind === "phaseChange") return { theme: RECLUSE_MUSIC.transform, dropAt: phase.splitAt };
  if (phase.kind === "simul") return simulDecided ? null : { theme: RECLUSE_MUSIC.transform };
  if (phase.kind === "results") return null;
  if (phase.kind === "boss" && phase.fall && phase.toPhase2) {
    const { musicAtMs, introMs } = RECLUSE_PHASE2.change.transform;
    const then = changeAt === undefined ? {} : { then: { theme: RECLUSE_MUSIC.transform, dropAt: changeAt + musicAtMs + introMs } };
    return { theme: RECLUSE_MUSIC.beaten, next: RECLUSE_MUSIC.transform, ...then };
  }
  return result ? null : { theme: RECLUSE_MUSIC.adult };
}

/** A fight's later themes, fetched (not decoded) so they're on the device before they're needed. */
async function fetchAhead(keys: readonly string[]) {
  const themes = await loadThemes();
  if (!themes || !wanted()) return;
  const skip = Object.keys(themes.themes).filter((k) => !keys.includes(k));
  log(`music:ahead:${keys.join(",")}`);
  await fetchPieces(musicFiles(themes, skip));
}

/** Its battle's theme starts, or takes over from the one playing (`switchPlan`), as soon as it's loaded. */
function maybeStart() {
  const b = battle;
  if (!b || !b.live || !wanted()) return;
  const { theme } = wantNow(b);
  if (playing?.theme === theme || (starting?.b === b && starting.theme === theme)) return;
  const tok = (starting = { b, theme });
  void loadTheme(theme).then((got) => {
    if (starting === tok) starting = null;
    const want = battle === b ? wantNow(b) : null;
    // (A playlist's theme that didn't load: skipped, the next one's turn.)
    if (!got && want?.theme === theme && wanted() && listSkip(b)) return;
    if (!got || !want || want.theme !== theme || playing?.theme === theme || !wanted()) return;
    const bus = musicBus();
    if (!bus) return;
    const nowMs = Date.now();
    const heard = heardNow(bus.ctx, performance.now());
    const now = bus.ctx.currentTime + MUSIC.startDelayS;
    // (A moment on screen, Date.now()'s clock, onto the audio clock: when it's heard.)
    const dropAt = want.dropAt === undefined ? null : heard + (want.dropAt - nowMs) / 1000;
    const from = playing;
    // (A playlist's next turn: from its top at the end of the pass playing (listDue; now, if its decode came in late), crossfading.)
    const step = !!from && listOf(b).length > 1;
    const sw = step ? crossfadePlan(got.themes, theme, now, bus.ctx.currentTime + ((listDue ?? nowMs) - nowMs) / 1000, !got.intro) : switchPlan(got.themes, theme, now, !!from, dropAt, !got.intro);
    if (!sw) return;
    try {
      cutEnding(theme);
      playing = { ...startPlan(bus.ctx, bus.out, sw.plan, got.intro, got.loop, step ? 0 : level()), key: b.key, boss: b.boss, theme };
      if (step) {
        const g = playing.gain.gain;
        g.setValueAtTime(0, sw.outAt);
        g.linearRampToValueAtTime(level(), sw.outAt + sw.outMs / 1000);
        log(`music:list:${from.theme}>${theme}`);
      }
      log(`music:start:${theme}${!sw.plan.intro ? ":loop" : sw.plan.intro.offset ? ":late" : ""}`);
      // (Where its loop lands on Date.now()'s clock, for the tests: the Hidden Boss's drop on his boards' split.)
      if (dropAt !== null) log(`music:drop:${theme}:${Math.round(nowMs + (sw.plan.loop.at - heard) * 1000)}`);
    } catch {
      // Ignore audio errors: the battle goes on in silence.
      return;
    }
    // (A playlist's: its next turn on the clock.)
    listSkips = 0;
    listNext = null;
    listSchedule();
    // (A `then` to come: due now (its own theme just started late), switched to; else its timer set.)
    if (b.then) maybeStart();
    if (!from) return;
    log(`music:out:${from.theme}`);
    // (On its own context's clock: one a new context is taking over, `handOver`, may still be on the old one.)
    stopPlaying(from, sw.outMs, sw.outAt + (from.ctx.currentTime - bus.ctx.currentTime));
    leaving.push(from);
    const doneMs = (sw.outAt - bus.ctx.currentTime) * 1000 + sw.outMs;
    setTimeout(() => {
      leaving = leaving.filter((q) => q !== from);
      forgetTheme(from.theme);
    }, doneMs + 250);
  });
}

/**
 * A playlist's next turn put on the clock as its theme plays (Eric, Dec 20: "fade in and fade out to the next one on repeat"): the next
 * theme's bytes fetched now (one theme ahead), decoded MUSIC.listDecodeAheadMs before the pass playing ends, and its turn taken
 * MUSIC.switchAheadMs before (maybeStart then crossfades it in at that end, on the audio clock). Music off by then: no turn taken, the
 * same again at the next pass's end.
 */
function listSchedule() {
  for (const t of listTimers) clearTimeout(t);
  listTimers = [];
  const b = battle;
  const p = playing;
  const l = b ? listOf(b) : [];
  if (!b || !p?.place || l.length < 2 || p.theme !== themeOf(b)) return;
  const now = Date.now();
  const due = (listDue = passEnd(p.place, now, MUSIC.switchAheadMs));
  const next = l[(listTurn + 1) % l.length]!;
  if (wanted()) void fetchAhead([next]);
  const decode = () => {
    if (battle !== b || !wanted()) return;
    listNext = next;
    void loadTheme(next);
  };
  const turn = () => {
    if (battle !== b) return;
    if (!wanted() || playing?.theme !== themeOf(b)) return listSchedule();
    listTurn++;
    maybeStart();
  };
  listTimers = [setTimeout(decode, Math.max(0, due - MUSIC.listDecodeAheadMs - now)), setTimeout(turn, due - MUSIC.switchAheadMs - now)];
}
/**
 * A playlist's theme that didn't load (`b`'s turn now): skipped, the next one's turn (Dec 20). Back to the theme playing, it plays on
 * and the next is tried at its pass's end; nothing playing yet, at most once round the list. True if it was skipped.
 */
function listSkip(b: MusicBattle): boolean {
  const l = listOf(b);
  if (l.length < 2 || (!playing && listSkips >= l.length)) return false;
  if (!playing) listSkips++;
  log(`music:skip:${themeOf(b)}`);
  listTurn++;
  if (playing?.theme === themeOf(b)) listSchedule();
  else maybeStart();
  return true;
}

/** What a switch left playing, stopped now (over `ms`). */
function stopLeaving(ms: number) {
  for (const q of leaving) stopPlaying(q, ms);
  leaving = [];
}

function endBattle() {
  const was = battle && themeOf(battle);
  const next = nextLoaded;
  battle = null;
  nextLoaded = undefined;
  clearThen();
  clearList();
  if (next && next !== was) setTimeout(() => forgetTheme(next), MUSIC.endFadeMs + 250);
  starting = null;
  const p = playing;
  playing = null;
  stopLeaving(MUSIC.endFadeMs);
  if (was) setTimeout(() => forgetTheme(was), MUSIC.endFadeMs + 250);
  if (p && p.theme !== was) setTimeout(() => forgetTheme(p.theme), MUSIC.endFadeMs + 250);
  if (!p) return;
  // (Carried from a room, still its theme: handed back to the room, playing on, for it to take up again as it shows (roomMusic).)
  if (p.room && !room && !roomPlaying && wanted()) {
    room = p.theme;
    roomPlaying = { ...p, boss: p.theme };
    log(`music:back:room:${p.theme}`);
    holdRoom();
    return;
  }
  log(`music:end:${p.boss}`);
  endPlaying(p, p.theme);
}

/**
 * Once its battle is over (and its fade done), a theme's decoded audio is let go: one boss's at a time in memory, never every
 * boss met in a visit (two minutes decoded is about 45 MB). Not while a battle against the same boss has begun since.
 */
function forgetTheme(boss: string) {
  // (`boss`: a theme's key. Kept while it's wanted again, and a piece another theme in use shares is kept: the Hidden Boss's
  // beaten theme loops his house's loop.)
  // (A splash's boss, a battle's next theme and a door's loaded theme are in use too, though nothing plays yet: a splash still decoding its
  // theme after the room's end-fade timer plays it. Review of #1302, Minor 2.)
  const inUse = () => [battle && themeOf(battle), playing?.theme, room, carried?.boss, splashBoss, nextLoaded, loadedFor, listNext].filter((k): k is string => !!k);
  if (inUse().includes(boss)) return;
  void loadThemes().then((t) => {
    const th = t?.themes[boss];
    if (!th || inUse().includes(boss)) return;
    forgets.set(boss, (forgets.get(boss) ?? 0) + 1);
    const keep = new Set(inUse().flatMap((k) => [t!.themes[k]?.intro, t!.themes[k]?.loop]));
    for (const name of [th.intro, th.loop]) if (name && !keep.has(name)) forgetAudioFile(musicUrl(name));
  });
}

// ---- A boss's room (Eric, Nov 11: "add their music to the room, it loads when you walk in, then it will also be loaded already
// when the fight starts, but to be clear, only play the music if you walk in on your own through the door, not via challenging the
// boss"). Town.tsx says when: `roomMusicLoad` as the door's zoom starts, `roomMusic(boss)` as the room shows, null as you leave. ----
/** The boss whose room you walked into (null: none, or a battle took over). */
let room: string | null = null;
let roomPlaying: (Playing & { boss: string }) | null = null;
let roomStarting: string | null = null;
/** The boss whose theme roomMusicLoad loaded, to let go if it never plays (a challenge called off). */
let loadedFor: string | null = null;

/**
 * You set off through a boss's door (on your own, or to fight it: its splash then starts the theme at once): its theme starts
 * loading, if music is wanted, to be ready as the room shows.
 */
export function roomMusicLoad(boss: string) {
  if (!wanted()) return;
  const was = loadedFor;
  loadedFor = boss;
  // (Another door's, loaded before and its room never shown, a challenge called off: let go.)
  if (was && was !== boss) forgetTheme(was);
  void loadTheme(boss);
}

/**
 * The room you walked into shows (`boss`: its boss; the same boss again, Rolling Dough's other room, carries on with no restart), or
 * null: you left (a fade over MUSIC.endFadeMs, then it stops and its theme is let go). A battle on: nothing (the battle's own plays).
 */
export function roomMusic(boss: string | null) {
  if (boss && boss === room) {
    // (Its theme handed back by a battle: taken up again, playing on.)
    clearHold();
    return maybeStartRoom();
  }
  endRoom();
  room = boss;
  maybeStartRoom();
  // (A room with a theme of its own takes over from the town's; out of it, the town's comes back.)
  townCheck();
}

function maybeStartRoom() {
  const r = room;
  if (!r || battle || roomPlaying || roomStarting === r || !wanted()) return;
  roomStarting = r;
  void loadTheme(r).then((got) => {
    if (roomStarting === r) roomStarting = null;
    if (!got || room !== r || battle || roomPlaying || !wanted()) return;
    const bus = musicBus();
    if (!bus) return;
    const plan = musicPlan(got.themes, r, bus.ctx.currentTime + MUSIC.startDelayS, !got.intro);
    if (!plan) return;
    try {
      cutEnding(r);
      roomPlaying = { ...startPlan(bus.ctx, bus.out, plan, got.intro, got.loop, level()), boss: r };
      log(`music:room:${r}${plan.intro ? "" : ":loop"}`);
    } catch {
      // Ignore audio errors: the room goes on in silence.
    }
  });
}

/** A room's theme held for a battle to carry on, or handed back by one for its room to take up (`roomMusicHold`, `endBattle`). */
let held: ReturnType<typeof setTimeout> | null = null;
function clearHold() {
  if (held) clearTimeout(held);
  held = null;
}
/** The room's theme plays on for MUSIC.carryWaitMs: a battle naming it carries it on, the room shown again takes it up; else it ends. */
function holdRoom() {
  clearHold();
  held = setTimeout(() => {
    held = null;
    if (!battle) roomMusic(null);
  }, MUSIC.carryWaitMs);
}
/**
 * The room is going for a battle that names its theme (the token maze into a minion's fight: its ask's `theme`): its theme plays on
 * for the battle to carry (`bossMusic`), and fades out as a room left does if no battle has within MUSIC.carryWaitMs. Nothing playing
 * (Music off, or still loading): the room ends now.
 */
export function roomMusicHold() {
  if (!roomPlaying) return roomMusic(null);
  log(`music:hold:${roomPlaying.boss}`);
  holdRoom();
}

function endRoom() {
  clearHold();
  const was = room ?? loadedFor;
  loadedFor = null;
  room = null;
  roomStarting = null;
  const p = roomPlaying;
  roomPlaying = null;
  if (was) setTimeout(() => forgetTheme(was), MUSIC.endFadeMs + 250);
  if (!p) return;
  log(`music:roomEnd:${p.boss}`);
  endPlaying(p, p.boss);
}

// ---- A challenge from the town (Eric, Nov 11): the theme starts the moment the boss's full-screen splash starts, and the battle
// carries it on. Town.tsx's stormIn calls splashMusic as the splash starts (holding its covering frame until it resolves, at most
// MUSIC.splashHoldMs) and splashDone once the splash is gone. From the boss menu: the battle starts it after its intro, as before. ----
/** The splash's music, until the battle takes it over (bossMusic). */
let carried: (Playing & { boss: string }) | null = null;
let splashTok = 0;
/** A challenge's splash is on (splashMusic until splashDone). */
let splashing = false;
/** The boss whose challenge splash is on (splashMusic until splashDone): his theme is in use while it decodes (forgetTheme). */
let splashBoss: string | null = null;

/**
 * The challenge's splash starts: `boss`'s theme starts now (its intro, then the loop), or as soon as it's decoded (the promise
 * resolves then, or at once with nothing to wait for). Its room's theme already playing (Don Dough's: you walked in) carries straight
 * through, no restart.
 */
export function splashMusic(boss: string): Promise<void> {
  const tok = ++splashTok;
  // (The town's theme gives way to the challenge's, ready or not.)
  splashing = true;
  splashBoss = boss;
  townCheck();
  if (roomPlaying?.boss === boss) {
    carried = roomPlaying;
    roomPlaying = null;
    room = loadedFor = roomStarting = null;
    log(`music:splash:${boss}:room`);
    return Promise.resolve();
  }
  endRoom();
  if (!wanted() || battle) return Promise.resolve();
  return loadTheme(boss).then((got) => {
    // (Decoded after the splash was gone: only if his battle is on, which carries it on from here; a challenge called off plays nothing.)
    if (!got || (tok !== splashTok && (!battle || themeOf(battle) !== boss)) || carried || playing || !wanted()) return;
    const bus = musicBus();
    if (!bus) return;
    const plan = musicPlan(got.themes, boss, bus.ctx.currentTime + MUSIC.startDelayS, !got.intro);
    if (!plan) return;
    try {
      cutEnding(boss);
      const p = startPlan(bus.ctx, bus.out, plan, got.intro, got.loop, level());
      log(`music:splash:${boss}`);
      // (Decoded late, the battle already picked (a slow device: CI, Nov 24): the battle carries it on from here, as bossMusic does.)
      if (battle && themeOf(battle) === boss) {
        playing = { ...p, key: battle.key, boss: battle.boss, theme: boss };
        log(`music:carry:${battle.boss}`);
      } else carried = { ...p, boss };
    } catch {
      // Ignore audio errors: the challenge goes on in silence.
    }
  });
}

/** The splash is gone: its music, if no battle took it over (a challenge that didn't start), fades out and stops. */
export function splashDone() {
  splashTok++;
  splashing = false;
  splashBoss = null;
  const p = carried;
  carried = null;
  if (p) {
    log(`music:splashEnd:${p.boss}`);
    endPlaying(p, p.boss);
    setTimeout(() => forgetTheme(p.boss), MUSIC.endFadeMs + 250);
  }
  // (A challenge called off, the town still open: its theme again.)
  townCheck();
}

// ---- The town's own music (Eric, Nov 14-15: "a song where people literally are like, I want to turn this song on while I'm in the
// chess town"; "a 3 min theme, and 2 short piano inserts"; docs/decisions/2026-11-15-town-music.md). Town.tsx opens it once the town has
// drawn its first frame (`townMusic(true)`, MUSIC.townPreloadAfterMs after it, with the bosses' fetching) and closes it as the town goes.
// It plays while the town is open and nothing else is: a room with a theme of its own, a challenge's splash or a battle takes over (it
// fades out over MUSIC.endFadeMs as a room's does), and it comes back from its top once they're gone. ----
/** Its key among what's fading out (`ending`): one copy past the handover, as any theme. */
const TOWN_KEY = "\u0000town";

/**
 * One run of the town's theme: from its top at `at` (its context's clock, s) for `passes` passes, then the solo whose turn is `turn`
 * (TOWN_MUSIC.order's, round and round) instead of the next pass.
 */
export interface TownRun {
  at: number;
  passes: number;
  turn: number;
}
/** The solo whose turn is `turn` (TOWN_MUSIC.order, round and round), or null: none (no order, or no such solo in themes.json). */
export function townSoloOf(town: TownTheme, turn: number): TownSolo | null {
  const order = TOWN_MUSIC.order;
  if (!order.length) return null;
  const id = order[turn % order.length];
  return town.solos?.find((s) => s.id === id && s.file && s.seconds > 0) ?? null;
}
/** When a run's solo starts: the end of its last pass (its context's clock, s). */
export const townSoloAt = (town: TownTheme, run: TownRun) => run.at + run.passes * town.loopSeconds;
/** A count of passes, at least one. */
const passes = (n: number | undefined) => Math.max(1, Math.floor(n ?? 1) || 1);
/** After a solo, the passes before the next: one of TOWN_MUSIC.passesAfterSolo at random (Nov 16: not clockwork). */
const passesAfterSolo = (rand = Math.random) => passes(TOWN_MUSIC.passesAfterSolo[Math.floor(rand() * TOWN_MUSIC.passesAfterSolo.length)]);
/**
 * Where the town's theme starts this time (Eric, Nov 16; docs/decisions/2026-11-16-town-solos.md), in s into its loop: 0, from its top
 * (its first solo TOWN_MUSIC.firstPasses passes in), or with chance TOWN_MUSIC.earlyChance one of its `earlyEntries` at random (so its
 * first solo comes at the end of that pass, early). `early`: that roll forced, at the first entry (the `?townsolo` test switch).
 */
export function townEntry(town: TownTheme, early = false, rand = Math.random): number {
  const entries = TOWN_MUSIC.earlyEntries.filter((e) => e > 0 && e < town.loopSeconds);
  if (!entries.length || !(early || rand() < TOWN_MUSIC.earlyChance)) return 0;
  return early ? entries[0]! : entries[Math.floor(rand() * entries.length)]!;
}
/**
 * The first run as the town's theme starts at `at` (its context's clock), `entry` s into its loop: from its top, TOWN_MUSIC.firstPasses
 * passes; partway in, the rest of that pass (the run counted from where its top would have been).
 */
export const townFirstRun = (at: number, entry: number, turn: number): TownRun => (entry > 0 ? { at: at - entry, passes: 1, turn } : { at, passes: passes(TOWN_MUSIC.firstPasses), turn });

/** A piece on the clock: its source, from `offset` into its file at `at`, the theme looping, until `end` (s; Infinity: not set). */
interface TownPiece {
  src: AudioBufferSourceNode;
  buf: AudioBuffer;
  at: number;
  offset: number;
  loop: boolean;
  end: number;
}
interface TownPlaying extends Playing {
  town: TownTheme;
  pad: number;
  theme: AudioBuffer;
  pieces: TownPiece[];
  /** The run playing now (or next, the solo before it put on the clock), and its theme's piece. */
  run: TownRun;
  runPiece: TownPiece;
  /** The last solo put on the clock: when it starts and its turn (stopped before it's heard, it's still next). */
  solo: { at: number; turn: number } | null;
  /** When it started, on its clock and on Date.now()'s: to carry it onto a new context (`handOverTown`). */
  anchor: { at: number; wallAt: number };
  timer?: ReturnType<typeof setTimeout>;
}

/** The town is open (`townMusic`). */
let townOpen = false;
let townPlaying: TownPlaying | null = null;
let townStarting = false;
/** Its theme didn't load (or there is none): not asked again until the town opens again (townCheck runs on every App render). */
let townFailed = false;
/** The solo whose turn is next: taking turns while the town is open, from the first again as it opens. */
let townTurn = 0;
/** The `?townsolo` test switch (Town.tsx): every start of the town's music partway in, its first solo 37 s in. */
let townSoonForced = false;
/**
 * The town's decoded pieces (by name): its theme, kept while the town is open, and at most one solo, decoded as its turn nears and let
 * go once it has rung out (`townTick`, `releaseSolos`; Nov 15: the theme ~69 MB, a solo ~16 MB, beside the town's WebGL on a phone).
 */
const townBufs = new Map<string, AudioBuffer>();
/** The solo being decoded now, if one is (its file). */
let soloDecoding: string | null = null;
/** The town's theme loading (preloadMusic waits for it: the solos' and the bosses' bytes after, fetched, not decoded). */
let townLoading: Promise<unknown> | null = null;

/**
 * The town opens (`true`: its first frame drawn) or closes (`false`: it's gone, or the Hidden Boss's summoning has begun). Open, its
 * theme is fetched and decoded and starts, unless something else is playing; closed, it fades out (MUSIC.endFadeMs) and its pieces
 * are let go, and the solos' turns start again from the first. `soloSoon`: the `?townsolo` test switch (TOWN_MUSIC's early start, always).
 */
export function townMusic(open: boolean, soloSoon = false) {
  if (open === townOpen) return;
  townOpen = open;
  townSoonForced = open && soloSoon;
  townFailed = false;
  if (open) return townCheck();
  endTown();
  townTurn = 0;
  setTimeout(() => {
    if (townOpen) return;
    for (const name of townBufs.keys()) forgetAudioFile(musicUrl(name));
    townBufs.clear();
  }, MUSIC.endFadeMs + 250);
}

/** For the tests: the town's pieces decoded now (their names). */
export const townDecodedNow = () => [...townBufs.keys()];

/** A room with a theme of its own (one themes.json has; a room whose theme is missing plays the town's). */
const ownRoom = () => room !== null && (!themesNow || !!themesNow.themes[room]);
const townWanted = () => townOpen && !battle && !splashing && !ownRoom();

/** What's going on changed: the town's theme ends if something else takes over, or starts if it's its turn again. */
function townCheck() {
  if (!townWanted()) return endTown();
  maybeStartTown();
}

function maybeStartTown() {
  if (!townWanted() || townPlaying || townStarting || townFailed || !wanted()) return;
  townStarting = true;
  const loads = loadTown().then((town) => {
    townStarting = false;
    if (!town) return void (townFailed = townOpen);
    const theme = townBufs.get(town.loop);
    const bus = musicBus();
    if (theme && bus && townWanted() && !townPlaying && wanted()) startTown(bus, town, theme);
  });
  townLoading = loads.catch(() => {});
}

/** The town's theme fetched and decoded (once a visit); null: none in themes.json, or it didn't load. */
async function loadTown(): Promise<TownTheme | null> {
  const themes = await loadThemes();
  const town = themes?.town;
  if (!town?.loop || !(town.loopSeconds > 0) || !townOpen) return null;
  if (!townBufs.has(town.loop) && !(await loadPiece(town.loop))) return null;
  return town;
}
/**
 * A solo decoded as its turn nears (`townTick`), unless one is being decoded or another solo is still held (ringing out): at most the
 * theme and one solo in memory. Once in, the town's music looks again: put on the clock if it's still in time, else one more pass. A
 * decode that fails is one more pass too, and is tried again as that pass's end nears.
 */
function decodeSolo(town: TownTheme, file: string) {
  if (soloDecoding || [...townBufs.keys()].some((k) => k !== town.loop && k !== file)) return;
  soloDecoding = file;
  void loadPiece(file).then((ok) => {
    soloDecoding = null;
    const tp = townPlaying;
    if (!tp) return releaseSolos();
    if (!ok && townSoloOf(tp.town, tp.run.turn)?.file === file) tp.run = { ...tp.run, passes: tp.run.passes + 1 };
    townTick(tp);
  });
}
/**
 * Each solo's decoded audio let go unless it's still needed: sounding (or on the clock), or the one whose turn is near (within
 * TOWN_MUSIC.aheadS + decodeS). The town's music not playing: every solo. Its bytes stay in the service worker's cache.
 */
function releaseSolos() {
  const tp = townPlaying;
  const now = tp?.ctx.currentTime ?? 0;
  const next = tp && townSoloOf(tp.town, tp.run.turn);
  const near = tp && next && townSoloAt(tp.town, tp.run) - now <= TOWN_MUSIC.aheadS + TOWN_MUSIC.decodeS ? next.file : null;
  const theme = tp?.town.loop ?? themesNow?.town?.loop;
  for (const [name, buf] of townBufs) {
    if (name === theme || name === near || name === soloDecoding || tp?.pieces.some((p) => p.buf === buf)) continue;
    townBufs.delete(name);
    forgetAudioFile(musicUrl(name));
    log(`music:town:forget:${name}`);
  }
}
/** One of the town's pieces into townBufs (the town still open); false if it didn't load. */
async function loadPiece(name: string): Promise<boolean> {
  const url = musicUrl(name);
  // (preloadMusic doesn't fetch it again.)
  preloaded.add(url);
  log(`music:town:load:${name}`);
  const buf = await loadAudioFile(url);
  if (!buf) {
    preloaded.delete(url);
    return false;
  }
  if (townOpen) townBufs.set(name, buf);
  else forgetAudioFile(url);
  return townOpen;
}

function startTown(bus: { ctx: MusicContext; out: AudioNode }, town: TownTheme, theme: AudioBuffer) {
  const pad = Math.max(0, themesNow?.pad || 0);
  const at = bus.ctx.currentTime + MUSIC.startDelayS;
  // (Rolled each time it starts, Nov 16: partway in a third of the time, its first solo early.)
  const entry = townEntry(town, townSoonForced);
  let tp: TownPlaying;
  try {
    cutEnding(TOWN_KEY);
    const gain = bus.ctx.createGain();
    gain.gain.value = entry ? 0 : level();
    gain.connect(bus.out);
    const run = townFirstRun(at, entry, townTurn);
    tp = { ctx: bus.ctx, gain, sources: [], ends: new Map(), town, pad, theme, pieces: [], run, runPiece: null!, solo: null, anchor: { at, wallAt: Date.now() + (at - bus.ctx.currentTime) * 1000 } };
    tp.runPiece = addPiece(tp, theme, at, pad + entry, true);
    // (Partway in, it fades in: the file there holds the ring of the bars before.)
    if (entry) fadeTo(gain.gain, level(), at, TOWN_MUSIC.earlyFadeS * 1000);
  } catch {
    return; // Ignore audio errors: the town goes on in silence.
  }
  townPlaying = tp;
  log("music:town:start");
  if (entry) log(`music:town:entry:${entry}`);
  townTick(tp);
}

/** A piece started on `tp`'s context at `at`, `offset` into its file (the theme looping between pad and pad + loopSeconds). */
function addPiece(tp: TownPlaying, buf: AudioBuffer, at: number, offset: number, loop: boolean): TownPiece {
  const src = tp.ctx.createBufferSource();
  src.buffer = buf;
  if (loop) {
    src.loop = true;
    src.loopStart = tp.pad;
    src.loopEnd = tp.pad + tp.town.loopSeconds;
  }
  src.connect(tp.gain);
  src.start(at, offset);
  const piece = { src, buf, at, offset, loop, end: loop ? Infinity : at + Math.max(0, buf.duration - offset) };
  tp.pieces.push(piece);
  tp.sources.push(src);
  if (piece.end < Infinity) tp.ends!.set(src, piece.end);
  return piece;
}
/** A piece set to stop at `at`. */
function endPiece(tp: TownPlaying, p: TownPiece, at: number) {
  p.src.stop(at);
  p.end = at;
  tp.ends!.set(p.src, at);
}

/**
 * Decodes the next solo once it's TOWN_MUSIC.aheadS + decodeS away, and puts it on the clock once it's aheadS away: the theme's pass
 * stops exactly as it starts, and the theme starts again from its top `seconds` later (the solo's file ringing out over it). A solo
 * still decoding then waits for its decode (which looks again as it lands); one not decoded, or too late to join on time (a hidden
 * tab's timer): the theme plays one more pass and its solo comes at that pass's end. A solo that has rung out is let go. Then the
 * timer for the next of these.
 */
function townTick(tp: TownPlaying) {
  if (townPlaying !== tp) return;
  clearTimeout(tp.timer);
  const now = tp.ctx.currentTime;
  // (What's over is let go.)
  tp.pieces = tp.pieces.filter((p) => p.end > now);
  tp.sources = tp.pieces.map((p) => p.src);
  for (const p of tp.ends!.keys()) if (!tp.sources.includes(p)) tp.ends!.delete(p);
  releaseSolos();
  for (;;) {
    const solo = townSoloOf(tp.town, tp.run.turn);
    // (No solos: the theme loops on.)
    if (!solo) return;
    const at = townSoloAt(tp.town, tp.run);
    if (at - now > TOWN_MUSIC.aheadS + TOWN_MUSIC.decodeS) break;
    const buf = townBufs.get(solo.file);
    if (!buf) decodeSolo(tp.town, solo.file);
    if (at - now > TOWN_MUSIC.aheadS) break;
    // (Still decoding, in time yet: its decode looks again as it lands.)
    if (!buf && soloDecoding === solo.file && at >= now + MUSIC.startDelayS) break;
    if (!buf || at < now + MUSIC.startDelayS) {
      tp.run = { ...tp.run, passes: tp.run.passes + 1 };
      continue;
    }
    try {
      endPiece(tp, tp.runPiece, at);
      addPiece(tp, buf, at, 0, false);
      const back = at + solo.seconds;
      tp.runPiece = addPiece(tp, tp.theme, back, tp.pad, true);
      tp.solo = { at, turn: tp.run.turn };
      tp.run = { at: back, passes: passesAfterSolo(), turn: tp.run.turn + 1 };
      townTurn = tp.run.turn;
      log(`music:town:solo:${solo.id}`);
    } catch {
      return; // Its context closed: a new one carries it on (handOverTown).
    }
  }
  // (The next of: the next solo's decode, its going on the clock, a solo's end (let go then). None ahead: its solo is near and not on the
  // clock yet (an early one, decoding or waiting for another solo to be let go): a look again in a second.)
  const at = townSoloAt(tp.town, tp.run);
  const wake = [at - TOWN_MUSIC.aheadS - TOWN_MUSIC.decodeS, at - TOWN_MUSIC.aheadS, ...tp.pieces.filter((p) => !p.loop).map((p) => p.end)].filter((t) => t > now);
  tp.timer = setTimeout(() => townTick(tp), Math.max(1000, ((wake.length ? Math.min(...wake) : now) - now) * 1000));
}

/** The town's theme fades out (MUSIC.endFadeMs) and stops, its solo too; next time it starts from its top. */
function endTown() {
  const tp = townPlaying;
  if (!tp) return;
  townPlaying = null;
  clearTimeout(tp.timer);
  // (A solo put on the clock but not yet heard: still its turn next.)
  if (tp.solo && tp.ctx.currentTime < tp.solo.at) townTurn = tp.solo.turn;
  log("music:town:end");
  endPlaying(tp, TOWN_KEY);
  // (Its solo let go once faded out, unless the town's music has started again and still needs it.)
  setTimeout(releaseSolos, MUSIC.endFadeMs + 250);
}

/**
 * The town's music carried onto a new audio context (`onAudioRebuilt`, as `handOver`): every piece still to sound starts on the new
 * clock at its own moment, or now as far into its file as it has got, its stop kept; the old one fades out over MUSIC.handoffMs.
 */
function handOverTown(tp: TownPlaying, bus: { ctx: MusicContext; out: AudioNode }) {
  if (bus.ctx === tp.ctx) return;
  const { d, from } = clockShift(tp.ctx, bus.ctx, tp.anchor.at, tp.anchor.wallAt);
  let next: TownPlaying;
  try {
    const gain = bus.ctx.createGain();
    gain.gain.value = level();
    gain.connect(bus.out);
    next = {
      ...tp,
      ctx: bus.ctx,
      gain,
      sources: [],
      ends: new Map(),
      pieces: [],
      run: { ...tp.run, at: tp.run.at + d },
      solo: tp.solo && { ...tp.solo, at: tp.solo.at + d },
      anchor: { at: tp.anchor.at + d, wallAt: tp.anchor.wallAt },
      timer: undefined,
    };
    for (const p of tp.pieces) {
      const at = p.at + d;
      const end = p.end + d;
      if (end <= from) continue;
      const start = Math.max(at, from);
      const into = p.loop ? (loopAfter({ offset: p.offset, loopStart: tp.pad, loopEnd: tp.pad + tp.town.loopSeconds }, start - at) ?? p.offset) : p.offset + (start - at);
      const q = addPiece(next, p.buf, start, into, p.loop);
      if (end < Infinity) endPiece(next, q, end);
      if (p === tp.runPiece) next.runPiece = q;
    }
  } catch {
    return; // Ignore audio errors: the old one plays on while its context does.
  }
  clearTimeout(tp.timer);
  log(`music:town:handover:${next.sources.length}`);
  stopPlaying(tp, MUSIC.handoffMs, tp.ctx.currentTime + (from - bus.ctx.currentTime));
  townPlaying = next;
  townTick(next);
}

/** For the tests: the town's theme playing (its gain's target), or null. */
export const townMusicNow = () => (townPlaying ? { level: level() } : null);

/** The switches or the page changed: fade to the level they make now (the loop keeps its place), or start if it hadn't. */
function relevel() {
  const l = level();
  // (A switch's fading theme: Music off or the page hidden ends it now.)
  if (!l) stopLeaving(MUSIC.fadeMs);
  for (const p of [playing, roomPlaying, carried, townPlaying]) {
    if (!p) continue;
    log(`music:level:${l}`);
    try {
      fadeTo(p.gain.gain, l, p.ctx.currentTime, MUSIC.fadeMs);
    } catch {
      // Its context closed: the next tap makes a new one (onAudioRebuilt below).
    }
  }
  // (A battle's theme that changed while Music was off: switched to now.)
  maybeStart();
  if (!roomPlaying) maybeStartRoom();
  townCheck();
}

/** For the tests and the sound report: the boss whose battle music is playing, and its gain's target. */
export const musicNow = () => (playing ? { boss: playing.boss, level: level() } : null);
/** The theme playing in the battle (its key in themes.json), for the tests. */
export const musicTheme = () => playing?.theme ?? null;
/** The same for a room's music. */
export const roomMusicNow = () => (roomPlaying ? { boss: roomPlaying.boss, level: level() } : null);

onMuteChange(relevel);
onMusicChange(relevel);
if (typeof document !== "undefined") document.addEventListener("visibilitychange", relevel);
/**
 * A new audio context (sound.ts, `wakeAudio`: the old one died, or may have: the window away 2 s+, the device changed) takes the music
 * over with no break (Eric, Nov 14: "it froze, stopped for a second, and then it was almost like it restarted at a different part").
 * Once the new one's clock runs (at most MUSIC.handoffWaitMs), each piece playing starts on it at the place the old one is heard at
 * then (`carriedStarts`: by the old one's clock while it keeps time, else by the wall clock), and the old one fades out over
 * MUSIC.handoffMs from there: still sounding, nothing is heard; dead, the new one simply comes in. Until then the old one plays on
 * (sound.ts keeps its context open as long as asked: the returned ms).
 */
onAudioRebuilt((old) => {
  // (A switch's fading theme: its fade ends on the old one.)
  stopLeaving(MUSIC.fadeMs);
  const all = [playing, roomPlaying, carried, townPlaying].filter((q): q is NonNullable<typeof q> => !!q);
  if (!all.length) return 0;
  const bus = musicBus();
  if (!bus) return 0;
  // (Whatever plays then and is still on an older context: one that ended meanwhile is gone, one switched to started on the new one,
  // and one a battle took over from its splash meanwhile is carried too (Nov 14: it was left on the old one, to be closed silent).
  // A newer context made since carries it itself.)
  const go = () => {
    if (musicBus()?.ctx !== bus.ctx) return;
    if (playing) playing = handOver(playing, bus);
    if (roomPlaying) roomPlaying = handOver(roomPlaying, bus);
    if (carried) carried = handOver(carried, bus);
    if (townPlaying) handOverTown(townPlaying, bus);
  };
  whenRunning(bus.ctx, go);
  // (Kept open for the wait, the start and the fade; a context that isn't running isn't sounding: closed at once.)
  return old?.state === "running" ? MUSIC.handoffWaitMs + MUSIC.startDelayS * 1000 + MUSIC.handoffMs + 200 : 0;
});

/** `fn` once `c`'s clock is running (a new context opens its device after the tap that made it), or after MUSIC.handoffWaitMs. */
function whenRunning(c: MusicContext, fn: () => void) {
  const t0 = c.currentTime;
  const until = Date.now() + MUSIC.handoffWaitMs;
  const check = () => {
    if ((c.state === undefined || c.state === "running") && c.currentTime > t0) fn();
    else if (Date.now() >= until) fn();
    else setTimeout(check, 20);
  };
  check();
}

/**
 * The new context's clock less the old's for the same moment heard (`d`), and when music can start on the new one (`from`). `at` (the
 * old clock) is when `wallAt` (Date.now()'s) was: the old clock at the moment `from` is heard is its own while it keeps time with the
 * wall clock, else the wall clock's.
 */
function clockShift(old: MusicContext, next: MusicContext, at: number, wallAt: number): { d: number; from: number } {
  const perf = performance.now();
  const from = next.currentTime + MUSIC.startDelayS;
  const lead = from - heardNow(next, perf);
  const oldHeard = heardNow(old, perf);
  const byWall = (Date.now() - wallAt) / 1000;
  const keepsTime = (old.state === undefined || old.state === "running") && Math.abs(oldHeard - at - byWall) < 0.5;
  return { d: from - ((keepsTime ? oldHeard : at + byWall) + lead), from };
}

/** `q` carried onto the new context (`bus`) as described above, the old one faded out from there; `q` itself if it can't be. */
function handOver<P extends Playing>(q: P, bus: { ctx: MusicContext; out: AudioNode }): P {
  const { plan, loop, place } = q;
  if (!plan || !loop || !place || bus.ctx === q.ctx) return q;
  const { d, from } = clockShift(q.ctx, bus.ctx, plan.loop.at, place.wallAt);
  const moved: MusicPlan = { intro: plan.intro && { ...plan.intro, at: plan.intro.at + d }, loop: { ...plan.loop, at: plan.loop.at + d } };
  let next: Playing;
  try {
    next = startPlan(bus.ctx, bus.out, moved, q.intro ?? null, loop, level(), carriedStarts(plan, d, from, q.intro?.duration ?? 0));
  } catch {
    return q; // Ignore audio errors: the old one plays on while its context does.
  }
  log(`music:handover:${next.sources.length}`);
  stopPlaying(q, MUSIC.handoffMs, q.ctx.currentTime + (from - bus.ctx.currentTime));
  return { ...q, ...next };
}
