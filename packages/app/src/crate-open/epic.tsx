/**
 * MOCKUP (Dec 5, Eric: "a bit more of an epic like thing when it does land on a rider, or when it lands on a transcendent case"): three
 * directions for the two big landings, switched by `?epic=a|b|c` on the dev preview page only (globalThis.__epic). Not wired for players.
 *
 * - A, "Push-in": the world goes dark, the camera pushes in on the winning tile, it beats twice like a heart, then a flash and out.
 * - B, "Shockwave": the landing hits like an impact: the stage jolts, rings blast across the screen, sparks (a rider) or confetti
 *   (Transcendent) fly. Fast; adds almost no time.
 * - C, "Sunburst": a shaft of light comes down from the top of the screen onto the tile, a sunburst unfolds and turns behind it.
 *
 * Everything is Web Animations on transform and opacity, on the stage's own clock (seekable by the preview's frames script).
 */
import type { Timeline } from "./timeline.ts";

export type Epic = "a" | "b" | "c";
export type EpicKind = "rider" | "transcendent";

export const epicOf = (): Epic | null => {
  const e = (globalThis as { __epic?: string }).__epic;
  return e === "a" || e === "b" || e === "c" ? e : null;
};

/**
 * What each direction adds: `fill` (ms the rider's fill waits past its usual start), `hold` (ms more before the rider's beam), `banner`
 * (ms more before Transcendent's banner).
 */
export const EPIC: Record<Epic, { fill: number; hold: number; banner: number }> = {
  a: { fill: 780, hold: 520, banner: 650 },
  b: { fill: 200, hold: 0, banner: 250 },
  c: { fill: 440, hold: 320, banner: 700 },
};

const SPARKS = 40;
const PRISM = ["#c4b5fd", "#67e8f9", "#fde047", "#f9a8d4", "#86efac", "#fdba74"];

/** The directions' elements: invisible until their animations take them. */
export function EpicLayer({ kind }: { kind: EpicKind | null }) {
  const trans = kind === "transcendent";
  return (
    <div class={`cox-epic${trans ? " trans" : ""}`} aria-hidden="true">
      <div class="ce-dark" />
      <div class="ce-burst" />
      <div class="ce-prism" />
      <div class="ce-shaft" />
      <div class="ce-rings">
        <i style={{ "--c": trans ? PRISM[0] : undefined }} />
        <i style={{ "--c": trans ? PRISM[1] : undefined }} />
        <i style={{ "--c": trans ? PRISM[2] : undefined }} />
      </div>
      <div class="ce-sparks">
        {Array.from({ length: SPARKS }, (_, i) => (
          <i key={i} class={trans ? "confetti" : i % 3 === 2 ? "white" : i % 3 === 1 ? "violet" : ""} style={trans ? { "--c": PRISM[i % PRISM.length] } : undefined} />
        ))}
      </div>
      <div class="ce-flash" />
    </div>
  );
}

type At = (el: Element, kf: Keyframe[], start: number, dur: number, o?: KeyframeAnimationOptions) => void;

/** One direction's animations for a rider landing or a Transcendent landing, in ms from the opening's first frame. */
export function buildEpic(root: HTMLElement, T: Timeline, kind: EpicKind, dir: Epic, reduced: boolean): Animation[] {
  const out: Animation[] = [];
  const at: At = (el, kf, start, dur, o = {}) => void out.push(el.animate(kf, { delay: start, duration: dur, fill: "both", easing: "linear", ...o }));
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const $$ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)];
  const s = T.stop;
  const rider = kind === "rider";
  // Where the rider's beam bursts (its hold includes the direction's), or where Transcendent's banner comes up.
  const end = rider ? T.burstAt : T.bannerAt;
  const reel = $(".cox-reel");
  reel.style.transformOrigin = "50% 35px";
  // (Where the winning tile's middle rests, px right of the line: the strip's last keyframe, and the tile in it.)
  const track = $(".cox-track.sharp");
  const last = track.getAnimations()[0]?.effect instanceof KeyframeEffect ? (track.getAnimations()[0]!.effect as KeyframeEffect).getKeyframes().at(-1) : null;
  const x = Number(/translate3d\((-?[\d.]+)px/.exec(String(last?.transform ?? ""))?.[1] ?? 0);
  const win = $(".cox-track.sharp .cox-win");
  const off = win.offsetLeft + win.offsetWidth / 2 + x - $(".cox-reel-window").clientWidth / 2;
  const dark = $(".ce-dark");
  const reelDark = $(".ce-reel-dark");
  const flash = (t: number, peak: number, ms = 420) => at($(".ce-flash"), [{ opacity: 0 }, { opacity: peak, offset: 0.12 }, { opacity: 0 }], t, ms, { easing: "ease-out" });
  const darkIn = (t: number, ms: number, to = 0.92) => {
    at(dark, [{ opacity: 0 }, { opacity: to }], t, ms, { easing: "ease-out" });
    at(reelDark, [{ opacity: 0 }, { opacity: 1 }], t, ms, { easing: "ease-out" });
  };
  const darkOut = (t: number, ms: number, from = 0.92) => {
    at(dark, [{ opacity: from }, { opacity: 0 }], t, ms, { easing: "ease-in", fill: "forwards" });
    at(reelDark, [{ opacity: 1 }, { opacity: 0 }], t, ms, { easing: "ease-in", fill: "forwards" });
  };
  const jolt = (t: number, amp: number, ms: number) =>
    at(
      root,
      [0, -1, 0.85, -0.7, 0.5, -0.3, 0.15, 0].map((x, i) => ({ transform: `translate(${x * amp}px, ${(i % 2 ? -x : x) * amp * 0.6}px)` })),
      t,
      ms,
      { composite: "add" },
    );
  const rings = (t: number, n: number, gap: number, scale: number, ms: number) =>
    $$(".ce-rings i")
      .slice(0, n)
      .forEach((r, i) => at(r, [{ opacity: 0, transform: "scale(0.15)" }, { opacity: 0.95, offset: 0.03 }, { opacity: 0.7, offset: 0.35 }, { opacity: 0, transform: `scale(${scale})` }], t + i * gap, ms, { easing: "cubic-bezier(.1,.7,.3,1)" }));
  const sparks = (t: number, from: number, n: number, reach: number, confetti: boolean) =>
    $$(".ce-sparks i")
      .slice(from, from + n)
      .forEach((p, k) => {
        const i = from + k;
        const a = (i / SPARKS) * Math.PI * 2 + ((i * 37) % 10) / 20;
        const r = reach * (0.55 + (((i * 53) % 10) / 10) * 0.6);
        const dx = Math.cos(a) * r;
        const dy = Math.sin(a) * r * 0.8 - (confetti ? 120 : 30);
        const fall = confetti ? 380 + ((i * 29) % 160) : 140;
        const spin = confetti ? 360 + ((i * 71) % 540) : 0;
        const ms = confetti ? 1700 + ((i * 41) % 500) : 800 + ((i * 41) % 300);
        at(
          p,
          [
            { opacity: 0, transform: "translate(0,0) rotate(0deg) scale(1)" },
            { opacity: 1, offset: 0.02 },
            { opacity: 1, transform: `translate(${dx}px, ${dy}px) rotate(${spin * 0.4}deg) scale(1)`, offset: 0.35, easing: "ease-in" },
            { opacity: 0, transform: `translate(${dx * 1.15}px, ${dy + fall}px) rotate(${spin}deg) scale(${confetti ? 0.9 : 0.4})` },
          ],
          t + ((i * 13) % 60),
          ms,
          { easing: "cubic-bezier(.05,.8,.3,1)" },
        );
      });

  if (reduced) {
    // The calm version, every direction: the dark round the tile and a soft glow, no zoom, shake, flash or flying bits.
    darkIn(s, 400, 0.7);
    at($(".ce-prism"), [{ opacity: 0 }, { opacity: 0.6 }], s + 100, 500);
    darkOut(end - 100, 300, 0.7);
    at($(".ce-prism"), [{ opacity: 0.6 }, { opacity: 0 }], end - 100, 300, { fill: "forwards" });
    return out;
  }

  if (dir === "a") {
    // ---- A, Push-in: dark closes in, the camera pushes in on the tile, two heartbeats, a flash, back out.
    const zoom = rider ? 1.75 : 1.9;
    const bump = zoom * 1.06;
    const len = end - s + 120;
    const k = (ms: number) => Math.min(1, Math.max(0, ms / len));
    // (Pushed in on the tile's middle: the reel scaled about the line and moved so the tile's middle comes to it.)
    const z = (f: number) => `translateX(${(-off * f).toFixed(1)}px) scale(${f})`;
    // (The heartbeat: before the rider's fill, or Transcendent's two thumps; then out under the flash.)
    const beats = rider ? [470, 700] : [560, 820];
    at(
      reel,
      [
        { transform: "translateX(0px) scale(1)", offset: 0 },
        { transform: z(zoom), offset: k(450), easing: "ease-out" },
        { transform: z(zoom), offset: k(beats[0]!) },
        { transform: z(bump), offset: k(beats[0]! + 70) },
        { transform: z(zoom), offset: k(beats[0]! + 200) },
        { transform: z(bump), offset: k(beats[1]! + 70) },
        { transform: z(zoom), offset: k(beats[1]! + 200) },
        { transform: z(zoom), offset: k(end - s - 80), easing: "cubic-bezier(.5,0,.2,1)" },
        { transform: "translateX(0px) scale(1)", offset: 1 },
      ],
      s,
      len,
      { composite: "add", easing: "linear" },
    );
    darkIn(s - 20, 420);
    at($(".ce-prism"), [{ opacity: 0, transform: "scale(0.5) rotate(0deg)" }, { opacity: 0.9, transform: "scale(1.1) rotate(30deg)", offset: 0.4 }, { opacity: 0.7, transform: "scale(1.25) rotate(80deg)" }], s + 200, end - s - 200);
    for (const b of beats) at($(".ce-prism"), [{ opacity: 0 }, { opacity: 0.5 }, { opacity: 0 }], s + b, 260, { composite: "add", fill: "none" });
    flash(end - 90, rider ? 0.45 : 0.85, 500);
    darkOut(end - 60, 260);
    at($(".ce-prism"), [{ opacity: 0.7 }, { opacity: 0 }], end - 60, 200, { fill: "forwards", composite: "replace" });
    return out;
  }

  if (dir === "b") {
    // ---- B, Shockwave: an impact as it locks (jolt, squash, flash, rings, sparks); a rider's fill lands a second, smaller one.
    const hit = s - 40;
    jolt(hit, rider ? 11 : 13, 460);
    at(reel, [{ transform: "scale(1)" }, { transform: "scale(1.07, 0.88)", offset: 0.18 }, { transform: "scale(0.97, 1.04)", offset: 0.5 }, { transform: "scale(1)" }], hit, 360, { composite: "add" });
    flash(hit, 0.6, 320);
    rings(hit, 3, rider ? 110 : 90, 9, 760);
    sparks(hit, 0, rider ? 28 : SPARKS, rider ? 210 : 230, !rider);
    darkIn(hit, 120, 0.55);
    if (rider) {
      // (The fill's own shock: its shadow gone, the ride's in.)
      const fill = T.stop + 80 + EPIC.b.fill;
      const done = fill + 300;
      rings(done, 1, 0, 6, 600);
      sparks(done, 28, 12, 160, false);
      jolt(done, 5, 260);
    }
    darkOut(end - 80, 260, 0.55);
    return out;
  }

  // ---- C, Sunburst: the dark, a shaft of light down from the top onto the tile, a sunburst unfolding and turning behind it.
  darkIn(s - 20, 500);
  const down = s + 80;
  const hitAt = down + 420;
  at($(".ce-shaft"), [{ opacity: 1, transform: "scaleY(0)" }, { opacity: 1, transform: "scaleY(1)" }], down, 420, { easing: "cubic-bezier(.6,0,.9,.6)" });
  at($(".ce-shaft"), [{ opacity: 1 }, { opacity: 0.55, offset: 0.3 }, { opacity: 0.8 }], hitAt, Math.max(200, end - hitAt), { composite: "replace", fill: "forwards" });
  at($(".ce-shaft"), [{ opacity: 0.8 }, { opacity: 0 }], end, 300, { fill: "forwards", composite: "replace" });
  flash(hitAt - 20, 0.45, 360);
  at($(".ce-burst"), [{ opacity: 0, transform: "scale(0.2) rotate(0deg)" }, { opacity: 1, transform: "scale(1) rotate(25deg)", offset: 0.25 }, { opacity: 0.85, transform: "scale(1.06) rotate(120deg)" }], hitAt, 4200, { easing: "cubic-bezier(.2,.8,.4,1)" });
  // (A rider's burst fades under its card; Transcendent's turns on behind its banner.)
  if (rider) at($(".ce-burst"), [{ opacity: 0.85 }, { opacity: 0 }], T.cardAt, 500, { fill: "forwards", composite: "replace" });
  at($(".ce-prism"), [{ opacity: 0, transform: "scale(0.6)" }, { opacity: 0.8, transform: "scale(1)" }], hitAt, 400, { easing: "ease-out" });
  at($(".ce-prism"), [{ opacity: 0.8 }, { opacity: 0 }], end, 300, { fill: "forwards", composite: "replace" });
  darkOut(rider ? end - 40 : end + 600, rider ? 240 : 600);
  return out;
}
