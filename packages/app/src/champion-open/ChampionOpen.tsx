/**
 * Opening a champion (Eric, Dec 21; docs/decisions/2026-12-21-champion-reveal.md): "a pawn that basically is hollowed out on the inside ...
 * it gets pulled off from its base ... like a serving dish ... the champion is underneath it". The big pawn stands on its base in a
 * spotlight, stirs with light leaking from its seam, and is pulled off; the champion is under it, dark against his color's light, then
 * lit; he strikes with his own noise and stands, and his name, his color and its chance come up with Done. He's in his primary color.
 *
 * It takes a champion and a color and plays: no coins, no server. It sits on the crate opening's layer (`OpenLayer`) with that opening's
 * light (crate-open.css `.cox-light`), as big as the color is rare. Everything moves by transform and opacity in Web Animations on one
 * clock (timeline.ts), which his figure reads too, so a tap (to the end) and a scene (`still`, a moment of it) set them all at once.
 * Nothing shows before his frames, the fonts and the sounds are ready. Reduced motion: a plain fade from the pawn to him.
 */
import { Fit } from "../components/Fit.tsx";
import { t } from "../i18n/index.ts";
import { chance } from "../components/buy-odds.ts";
import { colorWord } from "../i18n/shop-parts.tsx";
import "./champion-open.css";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CHROMAS, type ChromaId } from "@chessroyale/core";
import { chromaLook } from "../characters/champion-chromas.ts";
import { CHAMPION_VOICES, type ChampionId } from "../characters/champion-voices.ts";
import { CHAMPIONS } from "../characters/champions-all.ts";
import { GOD_KING, kingFrameAt } from "../characters/god-king.ts";
import { renderFrame, type Frame } from "../characters/sprite.ts";
import { OpenLayer, animator, reducedMotion } from "../crate-open/CrateOpenStage.tsx";
import { maskVars, masksDrawn } from "../crate-open/masks.ts";
import { TIER_POWER, isBig } from "../crate-open/timeline.ts";
import { playChampion, playCrateCues, warmChampionOpen } from "../sound.ts";
import { PAWN_PATH } from "../town/render.ts";
import { OPEN, SHOW, chromaLight, chromaTier, openCues } from "./timeline.ts";

/** The stage's own size (px), scaled whole to its layer up to STAGE_MAX. */
const STAGE_W = 390;
const STAGE_H = 720;
const STAGE_MAX = 1.6;
/** His picture's pixel on the stage, in px; made a whole number of the screen's own pixels (never smoothed, never uneven). */
const PIXEL = 3.4;

/**
 * The pawn in two, cut from the board's own (`PAWN_PATH`, 45 units): the lid, down to its rim (y 36), whose near edge curves toward you,
 * and the base it stands on, with its round top.
 */
const RIM = { x: 22.5, y: 36, rx: 10.5, ry: 1.7 } as const;
const LID_PATH = PAWN_PATH.replace(/L 33\.8,36\.5.*L 12,36 /, `A ${RIM.rx},${RIM.ry} 0 0 1 12,36 `);
const TOP = { y: 36.9, rx: 11.9, ry: 2 } as const;
const BASE_PATH = `M 10.6,${TOP.y} L 10.6,39.3 A ${TOP.rx},${TOP.ry} 0 0 0 34.4,39.3 L 34.4,${TOP.y} Z`;
const VIEW = "7 6 31 37";

/** His frames in his primary color, drawn ahead (`warm`) and kept while the opening is up. */
function figure(id: ChampionId, chroma: ChromaId) {
  const { ch } = CHAMPIONS[id];
  const look = chromaLook(chroma, "primary");
  const made = new Map<Frame, ImageData>();
  const image = (f: Frame) => {
    let img = made.get(f);
    if (!img) {
      const r = renderFrame(ch, f, { look: ch.looks?.[look] ? look : undefined });
      made.set(f, (img = new ImageData(new Uint8ClampedArray(r.data), r.w, r.h)));
    }
    return img;
  };
  /** What he shows `t` ms in: his idle's first pose until he's lit, his show, then his idle. */
  const at = (t: number, still: boolean): Frame => {
    let from: number = OPEN.raiseAt;
    if (!still) {
      if (t < from) return ch.anims.idle!.frames[0]!;
      for (const s of SHOW) {
        if (t < from + s.ms) return ch.anims[s.anim]!.frames[kingFrameAt(s.anim, t, from, undefined, ch).frame]!;
        from += s.ms;
      }
    }
    return ch.anims.idle!.frames[kingFrameAt("idle", still ? 0 : t - from, 0, undefined, ch).frame]!;
  };
  /** Every frame he'll show, drawn a few ms a frame. */
  const warm = async () => {
    let t0 = performance.now();
    for (const f of (["idle", ...SHOW.map((s) => s.anim)] as const).flatMap((a) => ch.anims[a]!.frames)) {
      image(f);
      if (performance.now() - t0 < 6) continue;
      await new Promise(requestAnimationFrame);
      t0 = performance.now();
    }
  };
  /** The same picture as one dark shape. */
  const dark = (f: Frame) => {
    const src = image(f);
    const out = new ImageData(src.width, src.height);
    for (let i = 3; i < src.data.length; i += 4) if (src.data[i]! > 60) out.data.set([9, 8, 16, 255], i - 3);
    return out;
  };
  /** How far left of his feet a frame reaches, in his pixels (his weapon's tip in the strike). */
  const reach = (f: Frame) => {
    const { width, data } = image(f);
    let x = width;
    for (let i = 3; i < data.length; i += 4) if (data[i]) x = Math.min(x, ((i - 3) / 4) % width);
    return ch.foot[0] - x;
  };
  return { ch, at, image, dark, warm, reach };
}

/** The next one, drawn ahead (`drawChampion`). */
let next: { of: string; fig: ReturnType<typeof figure> } | null = null;
/** Draws him and makes his sounds before his opening is asked for (the Welcome Chest's, while its items are up): once this answers, it starts on its first frame. */
export function drawChampion(id: ChampionId, chroma: ChromaId): Promise<unknown> {
  const fig = figure(id, chroma);
  next = { of: `${id}:${chroma}`, fig };
  return drawable(fig, id, chroma);
}
const drawable = (fig: ReturnType<typeof figure>, id: ChampionId, chroma: ChromaId, sounds = true) =>
  Promise.all([fig.warm(), masksDrawn(), document.fonts?.ready, sounds ? warmChampionOpen(openCues(chroma).map((c) => c.sound), id, 4000) : null]);

/**
 * `odds`: his color's chance as the odds window had it before you got him (left out: a new account's).
 * `onDone`: Done's tap (or Escape at the end). `onUse`: a "Use" beside it, which puts him on (the Shop's buy). `noTrade`: a champion that can
 * never be traded (the Welcome Champion Capsule's) says so. `won`: a boss you beat, now your champion: a line says it in place of his color's
 * chance. `still`: a scene's moment, `at` ms in, everything held there.
 */
export function ChampionOpen({ champion, chroma, odds, noTrade, won, onDone, onUse, still }: { champion: ChampionId; chroma: ChromaId; odds?: number; noTrade?: boolean; won?: boolean; onDone: () => void; onUse?: () => void; still?: number }) {
  const stage = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLCanvasElement>(null);
  const shape = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [ended, setEnded] = useState(false);
  // (A picture that fails to draw: thrown as this draws, for whoever opened it to catch.)
  const [failed, setFailed] = useState<{ error: unknown } | null>(null);
  if (failed) throw failed.error;
  const skip = useRef<() => void>(() => undefined);
  const [fig] = useState(() => (next?.of === `${champion}:${chroma}` ? next.fig : figure(champion, chroma)));
  const [reduced] = useState(reducedMotion);
  const tier = chromaTier(chroma);
  const lights = chromaLight(chroma);
  const title = CHAMPION_VOICES[champion].title;

  // The stage scaled whole to its layer, his pixels a whole number of the screen's.
  useLayoutEffect(() => {
    const el = stage.current!;
    const fit = () => {
      const room = el.parentElement!;
      const k = Math.min(STAGE_MAX, room.clientWidth / STAGE_W, room.clientHeight / STAGE_H);
      const dpr = devicePixelRatio || 1;
      el.style.setProperty("--fit", String(k));
      el.style.setProperty("--px", `${Math.max(1, Math.round(PIXEL * k * dpr)) / dpr / k}px`);
    };
    fit();
    addEventListener("resize", fit);
    return () => removeEventListener("resize", fit);
  }, []);

  // Everything first: his frames, the fonts and the sounds. Then the pawn shows, and two frames on it starts. (Drawn ahead, all of it is there before the first frame.)
  useLayoutEffect(() => {
    let here = true;
    next = null;
    void drawable(fig, champion, chroma, still === undefined).then(() => {
      if (!here) return;
      const first = fig.at(0, reduced);
      lit.current!.getContext("2d")!.putImageData(fig.image(first), 0, 0);
      shape.current!.getContext("2d")!.putImageData(fig.dark(first), 0, 0);
      setReady(true);
    }).catch((error: unknown) => here && setFailed({ error }));
    return () => void (here = false);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const root = stage.current!;
    const anims = build(root, TIER_POWER[tier], isBig(tier), reduced);
    // (The one clock: his figure reads it, so he keeps the animations' time.)
    const clock = new Animation(new KeyframeEffect(null, null, { duration: Infinity }));
    const all = [clock, ...anims];
    for (const a of all) a.pause();
    const g = lit.current!.getContext("2d")!;
    let raf = 0;
    let shown: Frame | null = null;
    const draw = () => {
      const f = fig.at(Number(clock.currentTime ?? 0), reduced);
      if (f !== shown) {
        g.putImageData(fig.image((shown = f)), 0, 0);
        // (A narrow phone: a frame whose weapon's tip would leave the screen stands that much further in.)
        const px = parseFloat(root.style.getPropertyValue("--px"));
        const room = root.parentElement!.clientWidth / 2 / parseFloat(root.style.getPropertyValue("--fit")) / px;
        lit.current!.style.translate = `${Math.max(0, Math.ceil(fig.reach(f) - room)) * px}px 0`;
      }
      if (still === undefined) raf = requestAnimationFrame(draw);
    };
    if (still !== undefined) {
      const seek = (ms: number) => {
        for (const a of all) a.currentTime = ms;
        draw();
      };
      seek(still);
      // (The frames script steps a held scene through every moment: scripts/frames-champion-open.mjs.)
      (globalThis as { __championSeek?: typeof seek }).__championSeek = seek;
      setEnded(still >= OPEN.endAt);
      return () => all.forEach((a) => a.cancel());
    }
    let stopSound = () => undefined as void;
    let timers: ReturnType<typeof setTimeout>[] = [];
    const quiet = () => {
      stopSound();
      timers.forEach(clearTimeout);
      timers = [];
    };
    raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        const lead = OPEN.leadMs;
        const start = performance.now() + lead;
        for (const a of all) a.startTime = start;
        stopSound = playCrateCues(reduced ? openCues(chroma).filter((c) => c.sound.startsWith("sting")) : openCues(chroma), lead);
        let from: number = OPEN.raiseAt;
        for (const s of SHOW) {
          const cue = kingCueAt(s.anim);
          const name = s.sound;
          if (name && !(reduced && name === "gkSlash")) timers.push(setTimeout(() => playChampion(champion, name), lead + from + cue));
          from += s.ms;
        }
        timers.push(setTimeout(() => setEnded(true), lead + OPEN.endAt));
        draw();
      });
    });
    skip.current = () => {
      cancelAnimationFrame(raf);
      quiet();
      // (By their start, never `play()`: it takes one that's past its end back to its beginning.)
      const start = Number(document.timeline.currentTime) - OPEN.endAt;
      for (const a of all) a.startTime = start;
      draw();
      // (Done takes a tap a beat later, so a double tap that skips doesn't close it too.)
      timers.push(setTimeout(() => setEnded(true), 300));
      skip.current = () => undefined;
    };
    return () => {
      cancelAnimationFrame(raf);
      quiet();
      all.forEach((a) => a.cancel());
    };
  }, [ready]);

  // Escape skips, then closes, one step at a time.
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopImmediatePropagation();
      if (ended) onDone();
      else skip.current();
    };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [ended, onDone]);

  return (
    <OpenLayer label={`${title}, ${colorWord(chroma)}`} back={() => ended && onDone()}>
      <div
        class={`cho${ready ? " ready" : ""}`}
        style={{ ...maskVars(), "--tier": lights[0], "--tier2": lights[1], "--power": String(TIER_POWER[tier]), ...(lights.length > 2 && { "--panes": `linear-gradient(90deg, ${lights.join(", ")})` }) }}
        data-testid="champion-open"
        data-champion={champion}
        data-chroma={chroma}
        data-ended={ended ? "" : undefined}
        onPointerDown={() => skip.current()}
      >
        <p class="cox-status cho-wait">{t("champions.opening")}</p>
        <div class="cox-stage cho-stage" ref={stage}>
          <div class="cho-spot" />
          <div class="cho-floor" />
          <div class="cox-light cox-radiate">{rays(9, lights)}</div>
          <div class="cox-light cox-rays">{rays(Math.round(7 + 8 * TIER_POWER[tier]), lights)}</div>
          <div class="cox-light cox-beam">
            <div class="cox-beam-shaft" />
            <div class="cox-beam-core" />
            <div class={`cox-motes${chroma === "inferno" ? " cho-embers" : ""}`}>
              {Array.from({ length: Math.round(8 + 14 * TIER_POWER[tier]) }, (_, i) => (
                <i key={i} style={{ left: `${(i * 41) % 100}%`, ...(lights.length > 2 && { background: lights[i % lights.length] }) }} />
              ))}
            </div>
          </div>
          <div class="cho-back" />
          <div class="cho-shake">
            <svg class="cho-pawn" viewBox={VIEW} aria-hidden="true">
              <Stone id="base" />
              <path d={BASE_PATH} fill="url(#cho-base-side)" stroke="#0b0b14" stroke-width="0.7" stroke-linejoin="round" />
              <ellipse cx={RIM.x} cy={TOP.y} rx={TOP.rx} ry={TOP.ry} fill="#d9d6e4" stroke="#0b0b14" stroke-width="0.5" />
              <ellipse class="cho-top-glow" cx={RIM.x} cy={TOP.y} rx={RIM.rx} ry={RIM.ry - 0.1} />
            </svg>
          </div>
          <div class="cho-champ">
            <canvas ref={lit} width={GOD_KING.w} height={GOD_KING.h} data-testid="champion-open-figure" />
            <canvas ref={shape} width={GOD_KING.w} height={GOD_KING.h} class="cho-shape" />
          </div>
          <div class="cho-smoke">
            {Array.from({ length: 10 }, (_, i) => (
              <i key={i} />
            ))}
          </div>
          <div class="cho-lid">
            <div class="cho-shake">
              <svg class="cho-pawn" viewBox={VIEW} aria-hidden="true">
                <Stone id="lid" />
                <path d={LID_PATH} fill="url(#cho-lid-side)" stroke="#0b0b14" stroke-width="0.7" stroke-linejoin="round" />
                <path class="cho-under" d={LID_PATH} fill="url(#cho-lid-under)" />
                <g class="cho-hollow">
                  <ellipse cx={RIM.x} cy={RIM.y} rx={RIM.rx} ry={RIM.ry} fill="#f1eef8" stroke="#0b0b14" stroke-width="0.6" />
                  <ellipse cx={RIM.x} cy={RIM.y} rx={RIM.rx - 0.9} ry={RIM.ry - 0.35} fill="url(#cho-hollow)" />
                </g>
              </svg>
            </div>
          </div>
          <div class="cho-seam">
            <svg class="cho-pawn" viewBox={VIEW} aria-hidden="true">
              <path d={`M 12,${RIM.y} A ${RIM.rx},${RIM.ry} 0 0 0 33,${RIM.y}`} />
            </svg>
          </div>
          <div class="cho-leak" />
          <div class="cho-flash" />
          <div class="cox-whiteout" />
          <div class={`cho-words${noTrade ? " tagged" : ""}`} role="status">
            <h2 class="cho-name" style={{ "--n": String(title.length) }}>
              {title}
            </h2>
            <strong class="cho-color">{colorWord(chroma)}</strong>
            <span class="cho-chance">{won ? t("champions.beaten") : t("champions.chance", { chance: chance(odds ?? CHROMAS.find((c) => c.id === chroma)!.weight / 100) })}</span>
            {noTrade && <span class="not-tradeable"><Fit k="locker.notTradeable" hold /></span>}
          </div>
          <div class="cho-done" onPointerDown={(e) => ended && e.stopPropagation()}>
            {onUse && (
              <button type="button" class="ff-button" data-testid="champion-open-use" disabled={!ended} onClick={() => (onUse(), onDone())}>
                ▶ <Fit k="champions.use" />
              </button>
            )}
            <button type="button" class="ff-button" data-testid="champion-open-done" disabled={!ended} onClick={onDone}>
              ▶ <Fit k="common.done" />
            </button>
          </div>
        </div>
      </div>
    </OpenLayer>
  );
}

/** Rays fanned up out of the base (none down over the words), its tones in turn. */
const rays = (n: number, lights: readonly string[]) =>
  Array.from({ length: n }, (_, i) => <i key={i} style={{ background: lights[i % lights.length], "--a": `${(i / (n - 1)) * 180 - 90 + (((i * 37) % 9) - 4)}deg`, "--len": String(0.75 + 0.6 * (((i * 53) % 10) / 10)) }} />);

/** When an animation's own cue comes, ms from its start (its sound's moment). */
function kingCueAt(anim: (typeof SHOW)[number]["anim"]): number {
  let t = 0;
  for (const f of GOD_KING.anims[anim]!.frames) {
    if (f.cue) return t;
    t += f.ms;
  }
  return 0;
}

/** The pawn's stone: pale, lit from the left by the spotlight; the lid lit from under by the color once it's loose; its hollow. */
function Stone({ id }: { id: "base" | "lid" }) {
  return (
    <defs>
      <linearGradient id={`cho-${id}-side`} x1="0" x2="1">
        <stop offset="0" stop-color="#8d89a3" />
        <stop offset="0.28" stop-color="#ffffff" />
        <stop offset="0.6" stop-color="#dcd9e6" />
        <stop offset="1" stop-color="#5f5b78" />
      </linearGradient>
      {id === "lid" && (
        <>
          <linearGradient id="cho-lid-under" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0.7" stop-color="var(--tier)" stop-opacity="0" />
            <stop offset="1" stop-color="var(--tier)" stop-opacity="0.45" />
          </linearGradient>
          <radialGradient id="cho-hollow" cx="0.5" cy="0.9" r="0.75">
            <stop offset="0" stop-color="var(--tier)" />
            <stop offset="0.55" stop-color="color-mix(in srgb, var(--tier) 45%, #05040c)" />
            <stop offset="1" stop-color="#05040c" />
          </radialGradient>
        </>
      )}
    </defs>
  );
}

/** The lid's rim, from the top of his box (champion-open.css `.cho-champ`, 80 px down the stage; the rim is 473 px down it). */
const CHAMP_RIM = 393;

/** Every animation of the opening, in ms from its first frame (timeline.ts OPEN). */
function build(root: HTMLElement, power: number, big: boolean, reduced: boolean): Animation[] {
  const out: Animation[] = [];
  const at = animator(out);
  const $ = (s: string) => root.querySelector(s)!;
  const $$ = (s: string) => [...root.querySelectorAll(s)];
  const O = OPEN;
  const fade = (s: string, from: number, to: number, start: number, ms: number) => at($(s), [{ opacity: from }, { opacity: to }], start, ms, { easing: "ease-out", fill: from ? "forwards" : "both" });
  fade(".cho-spot", 0, 1, 0, O.spotMs);
  fade(".cho-floor", 0, 1, 0, O.spotMs);
  const up = reduced ? "none" : "translateY(14px)";
  at($(".cho-words"), [{ opacity: 0, transform: up }, { opacity: 1, transform: "none" }], O.nameAt, 320, { easing: "cubic-bezier(.2,.8,.3,1)" });
  fade(".cho-done", 0, 1, O.doneAt, 300);
  fade(".cho-shape", 1, 0, reduced ? 0 : O.litAt, reduced ? 1 : O.litMs);

  if (reduced) {
    // A plain fade: the pawn, then him in a soft light.
    fade(".cho-lid", 1, 0, O.liftAt, 600);
    fade(".cho-champ", 0, 1, O.liftAt, 600);
    fade(".cho-top-glow", 0, 0.8, O.liftAt, 600);
    fade(".cox-rays", 0, 0.4 * power, O.liftAt, 600);
    return out;
  }

  // The stirs: the lid knocks on its base, the base hardly moves. The light in the seam grows with each.
  const stir = (start: number, ms: number, n: number, deg: number) => {
    const kf = (k: number): Keyframe[] =>
      Array.from({ length: n + 1 }, (_, i) => ({ transform: i % n === 0 ? "none" : `translateY(${-1.6 * k * deg}px) rotate(${(i % 2 ? 1 : -1) * k * deg * (0.6 + 0.4 * (i / n))}deg)` }));
    at($(".cho-lid .cho-shake"), kf(1), start, ms, { fill: "none" });
    at($(".cho-shake"), kf(0.22), start, ms, { fill: "none" });
  };
  stir(O.stir1At, O.stir1Ms, 5, 1.5);
  stir(O.stir2At, O.stir2Ms, 8, 2.9);
  const seam = $(".cho-seam");
  at(seam, [{ opacity: 0.8 }, { opacity: 1, offset: 0.4 }, { opacity: 0.85 }], O.stir1At, O.stir1Ms + 120);
  at(seam, [{ opacity: 0.85 }, { opacity: 1, offset: 0.4 }, { opacity: 1 }], O.stir2At, O.stir2Ms, { fill: "forwards" });
  at(seam, [{ opacity: 1 }, { opacity: 0 }], O.looseAt - 60, 120, { fill: "forwards" });
  for (const s of [".cho-leak", ".cho-under"]) {
    at($(s), [{ opacity: 0 }, { opacity: 0.7, offset: 0.4 }, { opacity: 0.2 }], O.stir1At, O.stir1Ms + 120);
    at($(s), [{ opacity: 0.2 }, { opacity: 0.85, offset: 0.35 }, { opacity: 0.55, offset: 0.6 }, { opacity: 1 }], O.stir2At, O.looseAt - O.stir2At, { fill: "forwards" });
  }
  at($(".cho-leak"), [{ opacity: 1 }, { opacity: 0 }], O.looseAt + 40, 300, { fill: "forwards" });

  // The pull: it strains up a little, slips back, then comes loose, up and away, its hollow turning toward you as it goes over your eyes.
  const rise = root.offsetHeight + 420;
  // (`up`: how far it is off the base, in px. What's under it is cut off at its rim, so nothing of him shows past its sides.)
  const pull = (of: (up: number, turn: number) => Keyframe): Keyframe[] => [
    { ...of(0, 0), easing: "ease-out" },
    { ...of(9, -1), offset: 0.16, easing: "ease-in" },
    { ...of(0, 0), offset: 0.27, easing: "cubic-bezier(.5,0,.75,.6)" },
    { ...of(150, -2), offset: 0.62, easing: "cubic-bezier(.3,.3,.7,1)" },
    of(rise, -9),
  ];
  const pullMs = O.goneAt - O.liftAt;
  at($(".cho-lid"), pull((up, turn) => ({ transform: `translateY(${-up}px) rotate(${turn}deg)` })), O.liftAt, pullMs);
  // (Clipped from the top alone: his strike reaches past the stage's sides on a computer, where the staff's star was cut. Dec 22.)
  at($(".cho-champ"), pull((up) => ({ clipPath: `inset(${CHAMP_RIM - up}px -60px 0 -60px)` })), O.liftAt, pullMs);
  at($(".cho-hollow"), [{ opacity: 0, transform: "scaleY(0.3)" }, { opacity: 1, transform: "scaleY(1)", offset: 0.5 }, { opacity: 1, transform: "scaleY(1.7)" }], O.looseAt + 60, 380);
  // He's there from the moment it's loose, behind it.
  at($(".cho-champ"), [{ opacity: 0 }, { opacity: 1 }], O.looseAt, 40);

  // The light, as big as the color is rare.
  at($(".cho-top-glow"), [{ opacity: 0 }, { opacity: 1 }], O.stir2At, O.looseAt - O.stir2At, { easing: "ease-in" });
  at($(".cho-flash"), [{ opacity: 0, transform: "scale(0.4)" }, { opacity: 0.5 + 0.5 * power, transform: `scale(${1 + 0.4 * power})`, offset: 0.25 }, { opacity: 0, transform: `scale(${1.4 + power})` }], O.looseAt - 40, 620, { easing: "ease-out" });
  at($(".cho-back"), [{ opacity: 0, transform: "scale(0.5)" }, { opacity: 1, transform: "scale(1)" }], O.looseAt, 260, { easing: "ease-out" });
  at($(".cho-back"), [{ opacity: 1 }, { opacity: 0.3 + 0.25 * power }], O.litAt, 900, { fill: "forwards", easing: "ease-out" });
  const beam = $(".cox-beam");
  at(beam, [{ transform: "scaleY(0) scaleX(0.6)" }, { transform: "scaleY(1.04) scaleX(1.15)", offset: 0.6 }, { transform: "scaleY(1) scaleX(1)" }], O.looseAt, 420, { easing: "cubic-bezier(.1,.9,.3,1)" });
  at(beam, [{ opacity: 1 }, { opacity: 0.22 + 0.2 * power }], O.litAt + 100, 900, { easing: "ease-out" });
  at($(".cox-beam-shaft"), [{ opacity: 0.85 }, { opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }, { opacity: 0.85 }], O.looseAt, 900, { iterations: Infinity });
  at(
    $(".cox-rays"),
    [{ opacity: 0, transform: "scale(0.2) rotate(-8deg)" }, { opacity: 0.6 + 0.4 * power, transform: "scale(1) rotate(-6deg)", offset: 0.12 }, { opacity: 0.25 + 0.3 * power, transform: "scale(1.06) rotate(7deg)" }],
    O.looseAt,
    3400,
    { easing: "cubic-bezier(.2,.8,.4,1)" },
  );
  $$(".cox-motes i").forEach((m, i) =>
    at(m, [{ transform: "translateY(0)", opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translate(${((i * 23) % 41) - 20}px, -${220 + ((i * 29) % 220)}px)`, opacity: 0 }], O.looseAt + ((i * 97) % 900), 1200 + ((i * 131) % 900), { iterations: Infinity }),
  );
  if (big) {
    at($(".cox-radiate"), [{ opacity: 0, transform: "scale(0.3) rotate(6deg)" }, { opacity: 0.9, transform: "scale(1) rotate(5deg)", offset: 0.15 }, { opacity: 0.35, transform: "scale(1.05) rotate(-6deg)" }], O.looseAt, 3000, { easing: "cubic-bezier(.2,.8,.4,1)" });
    at($(".cox-whiteout"), [{ opacity: 0 }, { opacity: 0.75, offset: 0.2 }, { opacity: 0 }], O.looseAt - 60, 400, { easing: "ease-out" });
    at(root, [0, -6, 5, -4, 3, -2, 1, 0].map((x, i) => ({ translate: `${x}px ${i % 2 ? -x / 2 : x / 2}px` })), O.looseAt, 380);
  }

  // The smoke: puffs along the base, out to both sides and up a little.
  $$(".cho-smoke i").forEach((p, i) => {
    const side = i % 2 ? 1 : -1;
    const far = 110 + ((i * 37) % 90);
    at(
      p,
      [
        { transform: `translate(${side * 60}px, 10px) scale(0.3)`, opacity: 0 },
        { opacity: 0.55, offset: 0.2 },
        { transform: `translate(${side * far}px, ${-((i * 19) % 40)}px) scale(${1 + ((i * 13) % 7) / 10})`, opacity: 0 },
      ],
      O.looseAt - 20 + ((i * 43) % 160),
      1300 + ((i * 71) % 700),
      { easing: "cubic-bezier(.1,.7,.3,1)" },
    );
  });
  return out;
}
