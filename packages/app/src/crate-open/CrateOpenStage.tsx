/**
 * The crate opening's picture (Nov 24; the approved mockup, built: docs/decisions/2026-11-24-crate-open-build.md).
 *
 * - `OpenLayer`: the whole opening sits on its own layer, on the mockup's blue-black (Eric, Nov 24: "the full phone screen takes over
 *   ... using this blue and black background"): the whole window on a phone, the middle column (between the side menu and the right
 *   column) on a computer ("it can take up that middle space"). It's laid over the screen it was opened from, which stays mounted and
 *   untouched under it, so closing leaves you exactly where you were.
 * - `CrateStage`: one strip and what comes after it. The strip spins with depth (its ends in shadow, a glowing line, a motion-blurred
 *   copy fading as it slows), creeps over the winning tile's near edge and settles; then either the winning box drops in, shakes and
 *   bursts open with a beam of light in the item's tier color (`ending: "box"`), or the beam comes straight up out of the winning tile
 *   (Fischer Random's second strip: `"beam"`), or nothing (Fischer Random's first strip, before its banner: `"none"`). The item rises
 *   out of the beam into the reveal card, which forms round it.
 *
 * Everything moves by transform and opacity in Web Animations (on the compositor, not the main thread), set up as the stage mounts
 * (while "Opening…" waits for the server) and started together once the answer is in, with the sound laid on the audio clock at the
 * same moment (sound.ts `playCrateCues`, timeline.ts `cues`): no frame loop anywhere. Reduced motion: no blur, shake or jolt; the box
 * fades in and the beam fades up.
 */
import { OnTop } from "../back-steps.ts";
import "./crate-open.css";
import type { ComponentChildren, JSX } from "preact";
import { createPortal } from "preact/compat";
import { useEffect, useLayoutEffect, useRef, useState } from "preact/hooks";
import { CRATE_OPEN, tierInfo, type ItemTier } from "@chessroyale/core";
import { maskVars, masksDrawn } from "./masks.ts";
import { t } from "../i18n/index.ts";
import { crateSoundsReady, play, playCrateCues } from "../sound.ts";
import { holdOpening } from "./cover.ts";
import { BONUS, OVERSHOOT, PICTURE_WAIT_MS, RIDER_FILL, TIER_POWER, clickTimes, cues, isBig, stripEase, stripTarget, timeline, TILE_STEP, type Timeline } from "./timeline.ts";
import { pathClicks, travel, type StripPath } from "./tease.ts";
import { ShockLayer, ShockReelDark, buildShockwave } from "./shockwave.tsx";
import { media, UPRIGHT_TOUCH } from "../media";

export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The capture hooks (the preview page's frames script): every running stage's animations, to stop the clock anywhere. */
type Hooks = { __crateAnims?: Animation[] };
const hooks = globalThis as Hooks;

/** The stage's own size (crate-open.css `.cox-stages`), and on a computer how far it's scaled up at most. */
const STAGE_W = 430;
const STAGE_H = 540;
const DESK_MAX = 1.5;
/** On an upright tablet (the phone's layout, Dec 2), how far the stage is scaled up at most: about three quarters of a 1024 px window. */
const TABLET_MAX = 1.8;
/**
 * The stage's middle line, in its own px: the strip's middle (crate-open.css `.cox-reel`, top 150, 132 tall), and within a few px the
 * card's. The layer puts this line on its own middle, not the stage's box (whose middle is 54 px lower, the light under the box), as far
 * as the room round the stage allows (the layout audit's item 8, Dec 2).
 */
const STAGE_FOCUS = 216;
/** The foot of what's drawn on the stage (the box: `--box-top` 300 + 150, and its squash), in its own px; under it only light. */
const STAGE_BODY = 460;
/** On a computer the strip's window spans the middle column (less 10 px each side), up to this many tiles (TILE_STEP each). */
const DESK_TILES = 7;

/**
 * The opening's layer: on the body, over everything; on a computer (the frame's three columns) only the middle column, read from the
 * frame it was opened in. Nothing under it scrolls or hears a tap. `back`: what the back gesture does over Chess Town (its Later or Done;
 * none, or nothing to close yet, and nothing happens): never "Leave Chess Town?" under it (Dec 30).
 */
export function OpenLayer({ label, back, children }: { label: string; back?: () => void; children: ComponentChildren }) {
  const anchor = useRef<HTMLSpanElement>(null);
  const root = useRef<HTMLDivElement>(null);
  // (A layout effect: placed in the commit that shows it, so it never shows a frame over the whole window first.)
  useLayoutEffect(() => {
    const place = () => {
      const el = root.current;
      if (!el) return;
      const frame = anchor.current?.closest<HTMLElement>(".fd-root.framed");
      const wide = typeof matchMedia === "function" && matchMedia(media("(min-width: 1024px)")).matches;
      const cs = frame && wide ? getComputedStyle(frame) : null;
      const side = (v: string | undefined) => (v && v.trim() ? v.trim() : "0px");
      el.style.left = cs ? side(cs.getPropertyValue("--fd-menu")) : "0px";
      el.style.right = cs ? side(cs.getPropertyValue("--fd-rail")) : "0px";
      el.classList.toggle("desk", !!cs);
      // A short window (a phone on its side): the stage scaled down whole to fit under the title, nothing cut off. On a computer
      // (Eric, Nov 25: "on the desktop, the present is too small ... the whole thing should be a bit bigger"), scaled up whole to the
      // middle column's width and height, up to DESK_MAX (the card with it: readable, not huge). The phone's unchanged. (Scaled whole,
      // a transform, as the short window's: every part keeps its place, and the item still rises into the card's picture.)
      const head = el.querySelector<HTMLElement>(".cox-head");
      const ps = getComputedStyle(el);
      const pad = parseFloat(ps.paddingTop) + parseFloat(ps.paddingBottom);
      const room = el.clientHeight - pad - (head?.offsetHeight ?? 0) - 8;
      const across = el.clientWidth - parseFloat(ps.paddingLeft) - parseFloat(ps.paddingRight);
      // (An upright tablet, Dec 2, the layout sweep: the phone's stage scaled up whole to the window as a computer's is, up to TABLET_MAX; it
      // was the phone's 430 px strip in the middle of the big blue room.)
      const tablet = !cs && typeof matchMedia === "function" && matchMedia(`${UPRIGHT_TOUCH} and (min-width: 700px)`).matches;
      const most = cs ? DESK_MAX : tablet ? TABLET_MAX : 0;
      const fit = most ? Math.max(0.4, Math.min(most, room / STAGE_H, across / STAGE_W)) : Math.min(1, Math.max(0.4, room / STAGE_H));
      el.style.setProperty("--cox-fit", String(fit));
      // The strip's window on a computer: the column's width in the stage's px, capped. Set once, before the strip is built (it reads
      // the window's width for where it stops: CrateStage), so a resize mid-spin never moves the stop off the winning tile.
      if (cs && !el.style.getPropertyValue("--cox-reel-w")) el.style.setProperty("--cox-reel-w", String(Math.round(Math.max(STAGE_W - 20, Math.min(DESK_TILES * TILE_STEP, across / fit - 20)))));
      // Its middle line on the layer's middle, within the room the stage leaves (it never leaves the room).
      const stages = el.querySelector<HTMLElement>(".cox-stages");
      const box = el.querySelector<HTMLElement>(".cox-room")?.getBoundingClientRect();
      if (stages && box) {
        const lr = el.getBoundingClientRect();
        const top = box.top + Math.max(0, box.height - STAGE_H * fit) / 2;
        const want = (lr.top + lr.bottom) / 2 - STAGE_FOCUS * fit - top;
        // (Its top no higher than the room's (under the title); the box's foot (STAGE_BODY) above the layer's padding. Only the light
        // under the box, the stage's last 80 px, may pass the window's foot, where the layer cuts it.)
        const up = box.top - top;
        const down = lr.bottom - parseFloat(ps.paddingBottom) - (top + STAGE_BODY * fit);
        stages.style.setProperty("--cox-shift", `${Math.round(Math.max(Math.min(0, up), Math.min(Math.max(0, down), want)))}px`);
      }
    };
    place();
    root.current?.focus({ preventScroll: true });
    addEventListener("resize", place);
    // (The town and the shop rooms under it draw no frames while it's up, whichever screen it was opened from: cover.ts, Dec 2.)
    const release = holdOpening();
    return () => {
      removeEventListener("resize", place);
      release();
    };
  }, []);
  // (A wheel or a drag on it moves nothing under it, and in it only a list longer than its room: the blacksmith's items. Such a list keeps
  // the scroll to itself at its ends, `overscroll-behavior: contain`.)
  const still = (e: Event) => {
    for (let el = e.target as Element | null; el && el !== root.current; el = el.parentElement) if (el.scrollHeight > el.clientHeight && getComputedStyle(el).overscrollBehaviorY === "contain") return;
    e.preventDefault();
  };
  useEffect(() => {
    const el = root.current!;
    el.addEventListener("wheel", still, { passive: false });
    el.addEventListener("touchmove", still, { passive: false });
    return () => {
      el.removeEventListener("wheel", still);
      el.removeEventListener("touchmove", still);
    };
  }, []);
  return (
    <>
      <OnTop close={() => back?.()} />
      <span ref={anchor} hidden />
      {createPortal(
        <div ref={root} class="cox-layer crate-opening" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} data-testid="crate-opening">
          {/* The strip's motion blur: a horizontal-only blur for its blurred copy. */}
          <svg width="0" height="0" class="cox-defs" aria-hidden="true">
            <filter id="cox-hblur" x="-5%" width="110%">
              <feGaussianBlur stdDeviation="9 0" />
            </filter>
          </svg>
          {children}
        </div>,
        document.body,
      )}
    </>
  );
}

export type Ending = "box" | "beam" | "none";

export function CrateStage({
  tiles,
  land,
  tile,
  ending,
  tier,
  Box,
  lid,
  item,
  cardClass = "",
  cardBody,
  go,
  hidden = false,
  onShown,
  onStop,
  onCard,
  path,
  pull,
  rider: riderWon = false,
}: {
  /** The strip's own path (a boss crate's tease, Dec 5 mockup: tease.ts), in place of the plain spin. */
  path?: StripPath;
  /**
   * The pull-back, and with it the wait unseen and the still before it (default: with a box). Both strips have it since Dec 6 (the
   * Mythic Crate's second strip ran on out of its banner at full speed: docs/decisions/2026-12-06-mythic-open-fix.md).
   */
  pull?: boolean;
  /** A crate rider won on the first strip's rider tile (Dec 5 mockup): its beam after its shadow fills in, with the shockwave. */
  rider?: boolean;
  /** How many tiles, which one it lands on, and each tile (drawn twice: the strip and its blurred copy). */
  tiles: number;
  land: number;
  tile: (i: number) => JSX.Element;
  /** What follows the strip (null until the server answers: set up for a box meanwhile). */
  ending: Ending | null;
  /** The item's tier (its light's color and size), once known. */
  tier: ItemTier | null;
  /** The crate's box art (its look's), drawn in the tier's color. */
  Box: (p: { color: string }) => JSX.Element;
  /** Where the box's lid ends, as a share of its height (the lid flies off there). */
  lid: number;
  /** The item's picture, rising out of the light. */
  item: JSX.Element | null;
  /** The reveal card's classes ("shiny", "special") and everything under its picture (Crates.tsx `RevealDetails`). */
  cardClass?: string;
  cardBody: ComponentChildren;
  /** Start (the answer is in, the strip's tiles final). */
  go: boolean;
  /** Mounted ahead and out of sight (Fischer Random's second strip, under its banner). */
  hidden?: boolean;
  /** The first strip has shown (it waits unseen until it starts, then holds still `CRATE_OPEN.stillMs` before its pull-back). */
  onShown?: () => void;
  /** The strip has stopped and settled (and a beat). */
  onStop?: () => void;
  /** The card has formed: the reveal is shown. */
  onCard?: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const built = useRef<{ T: Timeline; anims: Animation[]; ending: Animation[]; width: number } | null>(null);
  const started = useRef(false);
  const color = tier ? tierInfo(tier).color : "#c7d2fe";
  // (A rider tile won on a crate's first strip, Dec 5 mockup: its beam after its shadow fills in. Its own prop since Dec 6: the second
  // strip has the pull-back too now, which was how a rider landing was told apart.)
  const rider = riderWon && ending === "beam";
  // (The two big landings, a rider tile and Transcendent, hit with the shockwave: Dec 6, shockwave.tsx.)
  const landing = rider ? "rider" : ending === "none" ? "transcendent" : null;
  const T = timeline(CRATE_OPEN.spinMs + (path?.extraMs ?? 0), ending !== "beam", pull ?? ending !== "beam", rider ? RIDER_FILL.holdMs : 0);
  const reduced = reducedMotion();
  // A strip with a pull-back (the first, Dec 2; Transcendent's second too, Dec 6) waits unseen, laid out, until it starts: then it shows
  // and holds still.
  const [shown, setShown] = useState(T.pullMs === 0);

  // Set up while "Opening…" waits: the strip, and (unless it's known there's none) the ending, all paused at their first frame. (Every
  // size read first, before any animation exists: one layout, not one forced after each, and the box measured where it rests, not
  // where its drop's first frame holds it. Dec 2.)
  useEffect(() => {
    const root = stage.current!;
    const width = root.querySelector<HTMLElement>(".cox-reel-window")!.offsetWidth;
    const kind = ending === "none" ? null : (ending ?? "box");
    const rise = kind && riseFrom(root, kind, lid);
    const strip = buildStrip(root, T, land, width, reduced, path);
    // (A tease's path, for the e2e opening check (helpers.ts `expectOpeningStart`): where on the opening's clock its plain spin ends, and
    // the strip's place (px, as its transform) at either end of the tiles it stays on after.)
    if (path) Object.assign(root.dataset, { teaseAt: String(T.spinAt + path.plainMs), teaseX: path.span.map((p) => (-travel(p, width)).toFixed(1)).join(" ") });
    const end = kind && rise ? buildEnding(root, T, kind, rise, reduced) : [];
    for (const a of [...strip, ...end]) a.pause();
    built.current = { T, anims: strip, ending: end, width };
    return () => {
      for (const a of [...strip, ...end]) a.cancel();
      built.current = null;
    };
  }, []);

  // Go: the answer's in. Drop what doesn't apply, add the tier's extras, and start every animation and every sound together: two frames
  // on, so the answer's own drawing (its tiles, the card, the item) is painted while the strip is still at rest, not on its first frames.
  useEffect(() => {
    const b = built.current;
    if (!go || !b || started.current || ending === null) return;
    started.current = true;
    const root = stage.current!;
    let stopSound = () => undefined as void;
    const timers: ReturnType<typeof setTimeout>[] = [];
    if (ending === "none") b.ending.forEach((a) => a.cancel());
    const all = [...b.anims, ...(ending === "none" ? [] : b.ending)];
    const light = ending !== "none" && tier ? buildTierLight(root, b.T, tier, reduced) : [];
    if (landing) light.push(...buildShockwave(root, b.T, landing, reduced));
    for (const a of light) all.push((a.pause(), a));
    let ran = false;
    // (Shown on the next frame; then, timed from the frame after, the strip holds still `CRATE_OPEN.stillMs` and its clock starts: the
    // same beat every time, whatever work lands in it. A strip without a pull-back: a frame's lead, so its first frame drawn is its first.)
    let raf = requestAnimationFrame(() => {
      setShown(true);
      onShown?.();
      raf = requestAnimationFrame(() => {
        ran = true;
        const lead = b.T.pullMs ? CRATE_OPEN.stillMs : 50;
        // (Counted from now, once the frame that first shows the strip is drawn, not from this frame's own time: drawing the strip shown
        // can take a frame or two on a phone, and this frame's time, from before that drawing finished, took up to 35 ms off the still the
        // player sees (Dec 3, crate-banner.spec on #1210: 364 ms). Its sounds are timed from now too: they now land with it.)
        const start = performance.now() + lead;
        for (const a of all) a.startTime = start;
        hooks.__crateAnims = all;
        const clicks = path ? pathClicks(path, b.width, b.T.spinMs) : clickTimes(b.T.spinMs, b.width, land, reduced ? 0 : b.T.pullPx);
        stopSound = playCrateCues(cues(b.T, clicks, ending === "none" ? "transcendent" : tier, rider), lead);
        if (onStop) timers.push(setTimeout(onStop, lead + b.T.bannerAt));
        if (ending !== "none" && onCard) timers.push(setTimeout(onCard, lead + b.T.cardAt + b.T.cardMs));
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      stopSound();
      timers.forEach(clearTimeout);
      // (Called off before it started (its answer taken back): ready to start again on the next one, its tier's light made anew then.)
      if (!ran) {
        started.current = false;
        light.forEach((a) => a.cancel());
      }
    };
  }, [go, ending]);

  return (
    <div
      class={`cox-stage${tier && isBig(tier) ? " big" : ""}${ending === "beam" ? " beam" : ""}${landing ? " shock" : ""}${hidden ? " cox-ahead" : ""}${shown ? "" : " cox-wait"}${reduced ? " still" : ""}`}
      ref={stage}
      style={{ ...maskVars(), "--tier": color, "--power": String(tier ? TIER_POWER[tier] : 0.5), "--lid": String(lid) }}
      aria-hidden={hidden ? "true" : undefined}
    >
      {/* The light, behind everything it lights: the rays over the whole stage (Legendary and Mythic), the rays, the pool, the beam. */}
      <div class="cox-light cox-radiate">
        {Array.from({ length: 14 }, (_, i) => (
          <i key={i} style={{ "--a": `${(i / 14) * 360 + 7}deg` }} />
        ))}
      </div>
      <div class="cox-light cox-rays">
        {Array.from({ length: RAYS }, (_, i) => (
          <i key={i} style={{ "--a": `${(i / RAYS) * 360 + ((i * 37) % 11) - 5}deg`, "--len": String(0.55 + 0.45 * (((i * 53) % 10) / 10)) }} />
        ))}
      </div>
      <div class="cox-light cox-pool" />
      <div class="cox-light cox-beam">
        <div class="cox-beam-shaft" />
        <div class="cox-beam-core" />
        <div class="cox-motes">
          {Array.from({ length: 16 }, (_, i) => (
            <i key={i} style={{ left: `${8 + ((i * 41) % 84)}%` }} />
          ))}
        </div>
      </div>
      {/* The box: two copies of its own art, the lid and the body, so the lid can fly off. */}
      <div class="cox-box" aria-hidden="true">
        <div class="cox-seam" />
        <div class="cox-box-body">
          <Box color={color} />
        </div>
        <div class="cox-box-lid">
          <Box color={color} />
        </div>
        <div class="cox-flash" />
      </div>
      {/* The strip. */}
      <div class="cox-reel">
        <div class="cox-reel-window">
          <div class="cox-track sharp">{Array.from({ length: tiles }, (_, i) => <TileSlot key={i} win={i === land} tile={tile(i)} />)}</div>
          {!reduced && (
            <div class="cox-track blur" aria-hidden="true">
              {Array.from({ length: tiles }, (_, i) => tile(i))}
            </div>
          )}
          <div class="cox-reel-dim" />
          {landing && <ShockReelDark />}
          <div class="cox-reel-shade" />
        </div>
        <div class="cox-line">
          <i class="top" />
          <i class="bottom" />
        </div>
        <div class="cox-line-flare" />
      </div>
      {/* The reveal card (the game's own), forming round the risen item. */}
      {/* (Only a card that will form is a reveal card: Fischer Random's first strip's stays an unseen shell.) */}
      <div class={`ff-window cox-card${cardBody ? " reveal-card" : ""}${cardClass ? ` ${cardClass}` : ""}`}>
        <span class="reveal-tier">{tier ? tierInfo(tier).name : " "}</span>
        <span class="reveal-art cox-card-art" />
        {cardBody}
      </div>
      <div class="cox-item" aria-hidden="true">
        <div class="cox-item-glow" />
        {item}
      </div>
      {landing && <ShockLayer landing={landing} />}
      <div class="cox-whiteout" />
    </div>
  );
}

/**
 * "BONUS!" (Nov 24; Dec 23): a card over the item's, on a short gold beam. The item's stage dims behind it (and takes no tap while
 * it's up), the opening's own beam (its shaft and core) shoots up in gold behind the card, and a reveal card forms round `children`
 * (Crates.tsx `BonusCard`'s crate and name) as the item's card formed; it holds a moment and goes by itself, and `onGone` starts that crate's
 * opening (the dim stays until its strip shows: Crates.tsx takes this away then). Web Animations on transform and opacity, as the
 * opening's; reduced motion: fades alone. Its beats: timeline.ts `BONUS`.
 *
 * Nothing of it shows until all of it can be drawn (Dec 27, docs/decisions/2026-12-27-tutorial-crate-start.md): the card's picture, the
 * fonts, the light's masks and its sound. Then the stage fades in as one, the solid card over the beam's foot, on one clock. Transform and
 * opacity alone, which go on in step while the page is busy (the card was un-hidden by the page itself, so the beam stood there without it).
 * `wait`: what comes after its card, waited for too. `onUp`: it starts. `clear`: there's no item's stage under it, so its dim goes with its card.
 */
export function BonusStage({ children, clear = false, wait, onUp, onGone }: { children: ComponentChildren; clear?: boolean; wait?: Promise<unknown>; onUp?: () => void; onGone: () => void }) {
  const stage = useRef<HTMLDivElement>(null);
  const [up, setUp] = useState(false);
  useEffect(() => {
    let here = true;
    const pictures = [...stage.current!.querySelectorAll("img")].map((i) => i.decode().catch(() => undefined));
    const all = Promise.all([wait, ...pictures, masksDrawn(), document.fonts?.ready, crateSoundsReady(1500, true)]);
    void Promise.race([all, new Promise((ok) => setTimeout(ok, PICTURE_WAIT_MS))]).then(() => here && setUp(true));
    return () => void (here = false);
  }, []);
  useEffect(() => {
    if (!up) return;
    const root = stage.current!;
    const reduced = reducedMotion();
    const out: Animation[] = [];
    const at = animator(out);
    const $ = (s: string) => root.querySelector(s) as HTMLElement;
    const goAt = BONUS.cardMs + BONUS.holdMs;
    at(root, [{ opacity: 0 }, { opacity: 1 }], 0, reduced ? 300 : BONUS.inMs, { easing: "ease-out" });
    const beam = $(".cox-beam");
    if (reduced) at(beam, [{ transform: "none" }, { transform: "none" }], 0, 1);
    else at(beam, [{ transform: "scaleY(0) scaleX(0.5)" }, { transform: "scaleY(1.04) scaleX(1.15)", offset: 0.55 }, { transform: "scaleY(1) scaleX(1)" }], 0, BONUS.beamMs, { easing: "cubic-bezier(.1,.9,.3,1)" });
    at(beam, [{ opacity: 1 }, { opacity: 0.35 }], BONUS.cardMs, 500, { easing: "ease-out" });
    // (Gone while the card over its foot is still nearly solid.)
    at(beam, [{ opacity: 0.35 }, { opacity: 0 }], goAt, BONUS.outMs / 2, { fill: "forwards" });
    const card = $(".cox-card");
    if (!reduced) at(card, [{ transform: "translateY(40px) scale(0.86)" }, { transform: "none" }], 0, BONUS.cardMs, { easing: "cubic-bezier(.2,1.3,.4,1)" });
    at(card, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: reduced ? "none" : "scale(1.12)" }], goAt, BONUS.outMs, { fill: "forwards", easing: "ease-in" });
    if (clear) at($(".cox-bonus-dim"), [{ opacity: 1 }, { opacity: 0 }], goAt, BONUS.outMs, { fill: "forwards" });
    for (const a of out) a.pause();
    // (Its first frame drawn, all still unseen; then one start for them all.)
    let t: ReturnType<typeof setTimeout> | undefined;
    let raf = requestAnimationFrame(() => {
      raf = requestAnimationFrame(() => {
        const start = performance.now();
        for (const a of out) a.startTime = start;
        play("bannerStart");
        onUp?.();
        // (A timer, not the animation's end: a hidden tab's animations may not finish, and the opening must go on.)
        t = setTimeout(onGone, goAt + BONUS.outMs);
      });
    });
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
      out.forEach((a) => a.cancel());
    };
  }, [up]);
  return (
    <div class={`cox-stage cox-bonus${up ? "" : " cox-wait"}`} ref={stage} style={{ ...maskVars(), "--tier": "#fbbf24", "--power": "0.55", "--lid": "0.5" }} data-testid="crate-bonus" role="status">
      <div class="cox-bonus-dim" />
      <div class="cox-light cox-beam">
        <div class="cox-beam-shaft" />
        <div class="cox-beam-core" />
      </div>
      <div class="ff-window cox-card reveal-card special cox-bonus-card">{children}</div>
    </div>
  );
}

/** The most rays a tier's light has (Mythic's); a lower tier's light shows fewer (`buildTierLight`). */
const RAYS = 18;

/** A strip's tile, as the caller draws it, the winner marked (it lifts at the stop). */
function TileSlot({ tile, win }: { tile: JSX.Element; win: boolean }) {
  return win ? <span class="cox-win">{tile}</span> : tile;
}

export type At = (el: Element, kf: Keyframe[], start: number, dur: number, o?: KeyframeAnimationOptions) => void;
export function animator(out: Animation[]): At {
  return (el, kf, start, dur, o = {}) => void out.push(el.animate(kf, { delay: start, duration: dur, fill: "both", easing: "linear", ...o }));
}

/**
 * The strip: the pull-back (Nov 27: eased `T.pullPx` against the spin's way over `T.pullMs`, the rubber band drawn), its travel from
 * there (a cubic ease-out: let go at full speed; an overshoot settling back), the blurred copy fading, the line, the winner lifting.
 */
function buildStrip(root: HTMLElement, T: Timeline, land: number, width: number, reduced: boolean, path?: StripPath): Animation[] {
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const out: Animation[] = [];
  const at = animator(out);
  const peak = stripTarget(width, land) + OVERSHOOT;
  const pull = reduced ? 0 : T.pullPx;
  const kf: Keyframe[] = [];
  const total = T.stop;
  const smooth = (v: number) => v * v * (3 - 2 * v);
  kf.push({ transform: "translate3d(0px,0,0)", offset: 0 });
  // (The pull-back, eased in and out: the strip still until it moves, back `pull` px; with reduced motion it just waits.)
  if (T.pullMs > 0) for (let i = 1; i <= 8; i++) kf.push({ transform: `translate3d(${(pull * smooth(i / 8)).toFixed(2)}px,0,0)`, offset: ((i / 8) * T.spinAt) / total });
  if (path) {
    // (A tease's own path, every 16 ms: its rocking needs more points than the plain ease's 60.)
    const n = Math.ceil((T.spinMs + T.settleMs) / 16);
    for (let i = 1; i <= n; i++) {
      const ms = (i / n) * (T.spinMs + T.settleMs);
      kf.push({ transform: `translate3d(${(-path.at(ms, width)).toFixed(2)}px,0,0)`, offset: (T.spinAt + ms) / total });
    }
  } else {
    for (let i = 1; i <= 60; i++) {
      const u = i / 60;
      kf.push({ transform: `translate3d(${(pull - (peak + pull) * stripEase(u)).toFixed(2)}px,0,0)`, offset: (T.spinAt + u * T.spinMs) / total });
    }
    // (The settle: back onto the stop, eased.)
    for (let i = 1; i <= 6; i++) {
      const v = i / 6;
      kf.push({ transform: `translate3d(${-(peak - OVERSHOOT * smooth(v))}px,0,0)`, offset: (T.spinAt + T.spinMs + v * T.settleMs) / total });
    }
  }
  for (const tr of root.querySelectorAll(".cox-track")) at(tr, kf, 0, total);
  // The blurred copy over it from the spin's first frame (not the still strip's or the pull-back's: only `forwards`), fading as it
  // slows (gone by 45% of the spin), the sharp one under it always.
  if (!reduced) at($(".cox-track.blur"), [{ opacity: 0.95 }, { opacity: 0.95, offset: 0.12 }, { opacity: 0 }], T.spinAt, T.spinMs * 0.45, { fill: "forwards" });
  // The line glows harder while it's fast; it flares at the stop.
  at($(".cox-line"), [{ opacity: 0.85 }, { opacity: 1 }], T.spinAt, T.spinMs);
  at($(".cox-line-flare"), [{ opacity: 0, transform: "scaleY(0.6)" }, { opacity: 1, transform: "scaleY(1.15)", offset: 0.25 }, { opacity: 0, transform: "scaleY(1)" }], T.stop - 40, 420);
  // The winner lifts, the others dim round it.
  at($(".cox-track.sharp .cox-win"), [{ transform: "none" }, { transform: "translateY(-7px) scale(1.12)" }], T.stop - 60, 200, { easing: "cubic-bezier(.2,1.6,.4,1)" });
  at($(".cox-reel-dim"), [{ opacity: 0 }, { opacity: 1 }], T.stop - 60, 200);
  return out;
}

/** Where the item rises from (the box's lid line, or the winning tile) and to (the card's picture), in the stage's own pixels. */
type Rise = { from: { x: number; y: number }; to: { x: number; y: number } };

/**
 * The item's path, measured before any of the opening's animations exist (Dec 2: measured after them, the box was read where its drop's
 * first frame holds it, 340 px up, and the item came down into the card from above the strip instead of rising out of the box).
 */
function riseFrom(root: HTMLElement, ending: "box" | "beam", lidCut: number): Rise {
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const sr = root.getBoundingClientRect();
  const ar = $(".cox-card-art").getBoundingClientRect();
  let from: { x: number; y: number };
  if (ending === "box") {
    const br = $(".cox-box").getBoundingClientRect();
    from = { x: br.left + br.width / 2 - sr.left, y: br.top + br.height * lidCut - sr.top };
  } else {
    const wr = $(".cox-reel-window").getBoundingClientRect();
    from = { x: wr.left + wr.width / 2 - sr.left, y: wr.top + wr.height / 2 - sr.top };
  }
  const to = { x: ar.left + ar.width / 2 - sr.left, y: ar.top + ar.height / 2 - sr.top };
  // (In the stage's own pixels: the stages are scaled down whole on a short window.)
  const k = sr.width / root.offsetWidth || 1;
  for (const p of [from, to]) {
    p.x /= k;
    p.y /= k;
  }
  return { from, to };
}

/** After the strip: the box (or the winning tile's flare), the beam, the item rising and the card forming. The tier's color is CSS. */
function buildEnding(root: HTMLElement, T: Timeline, ending: "box" | "beam", { from, to }: Rise, reduced: boolean): Animation[] {
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const out: Animation[] = [];
  const at = animator(out);
  const box = $(".cox-box");
  // The strip falls back and fades as the box drops (or as the beam comes up out of the winner).
  at($(".cox-reel"), [{ opacity: 1, transform: "none" }, { opacity: 0, transform: reduced ? "none" : "translateY(18px) scale(0.94)" }], ending === "box" ? T.dropAt + 40 : T.burstAt + 120, 260, { easing: "ease-in" });

  if (ending === "box") {
    // ---- The box: drops, lands (a squash), shakes harder and harder, the lid bursts off.
    at(box, [{ opacity: 0 }, { opacity: 1 }], T.dropAt, reduced ? 200 : 60);
    if (!reduced) {
      at(
        box,
        [
          { transform: "translateY(-340px) scale(0.9)" },
          { transform: "translateY(0) scale(1.08, 0.86)", offset: T.dropMs / (T.dropMs + 160), easing: "cubic-bezier(.3,1.5,.5,1)" },
          { transform: "translateY(0) scale(1)" },
        ],
        T.dropAt,
        T.dropMs + 160,
        { easing: "cubic-bezier(.55,0,1,.45)" },
      );
      // The shake, on the box's parts (so it adds to the drop): faster and wider to the burst.
      const shake: Keyframe[] = [];
      const steps = 14;
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const amp = 2 + 9 * u * u;
        const side = i % 2 ? 1 : -1;
        shake.push({ transform: i === steps ? "none" : `translate(${side * amp * 0.35}px, ${-amp * 0.25}px) rotate(${side * amp}deg)`, offset: 1 - (1 - u) ** 1.5 });
      }
      for (const part of [$(".cox-box-body"), $(".cox-box-lid")]) at(part, shake, T.landAt, T.shakeMs);
    }
    // Light leaking from the lid's seam, building to the burst.
    const seam = $(".cox-seam");
    at(seam, [{ opacity: 0, transform: "scaleX(0.4)" }, { opacity: 0.5, offset: 0.5 }, { opacity: 1, transform: "scaleX(1.1)" }], T.landAt + 80, T.shakeMs - 80, { easing: "ease-in" });
    at(seam, [{ opacity: 1 }, { opacity: 0 }], T.burstAt, 200, { fill: "forwards" });
    // The lid flies off, turning (or, reduced, fades); the body stays and fades behind the card.
    // (Its flight, as high as the tier's light: buildTierLight.)
    const lid = $(".cox-box-lid");
    at(lid, [{ opacity: 1 }, { opacity: 0 }], T.burstAt + (reduced ? 0 : 380), 260, { fill: "forwards" });
    at($(".cox-box-body"), [{ opacity: 1 }, { opacity: 0 }], T.cardAt + 100, 300, { fill: "forwards" });
    at($(".cox-flash"), [{ opacity: 0, transform: "scale(0.4)" }, { opacity: 1, transform: "scale(1.2)", offset: 0.2 }, { opacity: 0, transform: "scale(1.9)" }], T.burstAt, 450);
    at($(".cox-pool"), [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1)" }], T.landAt + 100, T.burstAt - T.landAt, { easing: "ease-in" });
  } else {
    // A rider tile (Dec 5): its shadow fills in with the ride, its name with the ride's, a flash over it, before the beam. (Reduced
    // motion: the fades alone.)
    const win = root.querySelector(".cox-track.sharp .cox-win .rider");
    const fill = T.stop + RIDER_FILL.afterMs;
    if (win) {
      const q = (s: string) => win.querySelector(s)!;
      const still = (kf: Keyframe[]) => (reduced ? kf.map(({ transform: _, ...k }) => k) : kf);
      at(q(".rider-dark"), [{ opacity: 1 }, { opacity: 0 }], fill, RIDER_FILL.fillMs, { easing: "ease-in" });
      at(q(".rider-shade"), still([{ opacity: 1, transform: "scale(1)" }, { opacity: 0, transform: "scale(1.08)" }]), fill, RIDER_FILL.fillMs, { easing: "ease-in" });
      at(q(".rider-fill"), still([{ opacity: 0, transform: "scale(0.9)" }, { opacity: 1, transform: "scale(1.06)", offset: 0.7 }, { opacity: 1, transform: "scale(1)" }]), fill, RIDER_FILL.fillMs + 120, { easing: "cubic-bezier(.2,1.4,.4,1)" });
      if (!reduced) at(q(".rider-flash"), [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 0.8, transform: "scale(1)", offset: 0.3 }, { opacity: 0, transform: "scale(1.3)" }], fill - 40, RIDER_FILL.fillMs + 260, { easing: "ease-out" });
      at(q(".rider-q"), [{ opacity: 1 }, { opacity: 0 }], fill, 160);
      at(q(".rider-n"), [{ opacity: 0 }, { opacity: 1 }], fill + 160, 200);
      at($(".cox-line-flare"), [{ opacity: 0, transform: "scaleY(0.6)" }, { opacity: 1, transform: "scaleY(1.3)", offset: 0.3 }, { opacity: 0, transform: "scaleY(1)" }], fill + RIDER_FILL.fillMs - 120, 420);
    }
    // Fischer Random's (and a rider tile's): no box; the winning tile flares and the light comes up out of it. A rider's pool rises once
    // its shadow has filled in, not over the fill (the mockup's risk 3: the pool washed the ride out as it filled).
    const pool = win ? fill + RIDER_FILL.fillMs : T.stop;
    at($(".cox-pool"), [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1)" }], pool, Math.max(120, T.burstAt - pool), { easing: "ease-in" });
  }

  // ---- The light: the beam shooting up (reduced: fading up), the rays fanning out behind it, motes rising in it.
  const beam = $(".cox-beam");
  if (reduced) at(beam, [{ opacity: 0, transform: "none" }, { opacity: 1, transform: "none" }], T.burstAt, 400, { easing: "ease-out" });
  else at(beam, [{ transform: "scaleY(0) scaleX(0.5)", opacity: 1 }, { transform: "scaleY(1.04) scaleX(1.15)", opacity: 1, offset: 0.55 }, { transform: "scaleY(1) scaleX(1)", opacity: 1 }], T.burstAt, 320, { easing: "cubic-bezier(.1,.9,.3,1)" });
  if (!reduced) at($(".cox-beam-shaft"), [{ opacity: 0.85 }, { opacity: 1 }, { opacity: 0.8 }, { opacity: 1 }, { opacity: 0.9 }], T.burstAt, 900, { iterations: Infinity });
  at(beam, [{ opacity: 1 }, { opacity: 0.35 }], T.cardAt, 500, { fill: "forwards", easing: "ease-out", composite: "replace" });
  const rays = $(".cox-rays");
  if (reduced) at(rays, [{ opacity: 0 }, { opacity: 0.55 }], T.burstAt + 30, 600);
  else at(rays, [{ opacity: 0, transform: "scale(0.2) rotate(0deg)" }, { opacity: 1, transform: "scale(1) rotate(8deg)", offset: 0.12 }, { opacity: 0.55, transform: "scale(1.06) rotate(40deg)" }], T.burstAt + 30, 3400, { easing: "cubic-bezier(.2,.8,.4,1)" });
  if (!reduced)
    [...root.querySelectorAll(".cox-motes i")].forEach((m, i) =>
      at(m, [{ transform: "translateY(0)", opacity: 0 }, { opacity: 1, offset: 0.15 }, { transform: `translateY(-${180 + ((i * 29) % 160)}px)`, opacity: 0 }], T.burstAt + 60 + ((i * 97) % 700), 900 + ((i * 131) % 700), { iterations: Infinity }),
    );

  // ---- The item rises out of the box (or the tile) into the card's picture; the card forms round it.
  const item = $(".cox-item");
  item.style.left = `${to.x}px`;
  item.style.top = `${to.y}px`;
  const move = reduced ? "" : ` translate(${from.x - to.x}px, ${from.y - to.y}px) scale(0.25)`;
  at(
    item,
    [
      { transform: `translate(-50%,-50%)${move}`, opacity: 0 },
      { opacity: 1, offset: 0.15 },
      { transform: `translate(-50%,-50%) translateY(${reduced ? 0 : -10}px) scale(${reduced ? 1 : 1.06})`, offset: 0.8 },
      { transform: "translate(-50%,-50%) scale(1)", opacity: 1 },
    ],
    T.riseAt,
    T.riseMs,
    { easing: "cubic-bezier(.2,.7,.3,1)" },
  );
  at($(".cox-item-glow"), [{ opacity: 0.9, transform: "scale(1.4)" }, { opacity: 0.55, transform: "scale(1)" }], T.riseAt, T.riseMs + 300);
  // (Hidden, not just see-through, until it forms: nothing on it can be tapped or found before.)
  // (Two animations: the visibility, which only the page can change, apart from the fade and scale, which run on the compositor.)
  const card = $(".cox-card");
  at(card, [{ visibility: "hidden" }, { visibility: "visible" }], T.cardAt, 1, { easing: "steps(1, start)" });
  at(card, [{ opacity: 0, transform: reduced ? "none" : "scale(0.86)" }, { opacity: 1, transform: "none" }], T.cardAt, T.cardMs, { easing: "cubic-bezier(.2,1.3,.4,1)" });
  return out;
}

/** The tier's own: how many rays, and for Legendary and Mythic the light over the whole stage, a flash and (not reduced) a jolt. */
function buildTierLight(root: HTMLElement, T: Timeline, tier: ItemTier, reduced: boolean): Animation[] {
  const out: Animation[] = [];
  const at = animator(out);
  const power = TIER_POWER[tier];
  // The box's lid flying off, turning, as high as the light is strong (added to its shake).
  const lid = root.querySelector(".cox-box-lid");
  if (T.box && lid && !reduced)
    out.push(
      lid.animate(
        [
          { transform: "translate(0,0) rotate(0)" },
          { transform: `translate(-46px, -${220 + 80 * power}px) rotate(-38deg)`, offset: 0.7 },
          { transform: `translate(-60px, -${250 + 90 * power}px) rotate(-52deg)` },
        ],
        { delay: T.burstAt, duration: 640, fill: "forwards", easing: "cubic-bezier(.15,.8,.3,1)", composite: "add" },
      ),
    );
  const n = Math.round(8 + 10 * power);
  root.querySelectorAll<HTMLElement>(".cox-rays i").forEach((r, i) => (r.style.display = i < n ? "" : "none"));
  if (!isBig(tier)) return out;
  const radiate = root.querySelector(".cox-radiate")!;
  if (reduced) at(radiate, [{ opacity: 0 }, { opacity: 0.4 }], T.burstAt, 600);
  else at(radiate, [{ opacity: 0, transform: "scale(0.3) rotate(0deg)" }, { opacity: 0.9, transform: "scale(1) rotate(6deg)", offset: 0.15 }, { opacity: 0.4, transform: "scale(1.05) rotate(30deg)" }], T.burstAt, 3000, { easing: "cubic-bezier(.2,.8,.4,1)" });
  at(root.querySelector(".cox-whiteout")!, [{ opacity: 0 }, { opacity: reduced ? 0.4 : 0.85, offset: 0.12 }, { opacity: 0 }], T.burstAt - 20, 560, { easing: "ease-out" });
  if (!reduced) {
    const jolt: Keyframe[] = [0, -6, 5, -4, 3, -2, 1, 0].map((x, i) => ({ transform: `translate(${x}px, ${i % 2 ? -x / 2 : x / 2}px)` }));
    at(root, jolt, T.burstAt, 380);
  }
  return out;
}
