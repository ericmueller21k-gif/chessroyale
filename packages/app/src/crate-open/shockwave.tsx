/**
 * The shockwave (Dec 6; Eric's pick of the Dec 5 mockups, "Shockwave is cool": docs/decisions/2026-12-06-epic-landing.md): the two big
 * landings, a crate rider's tile and Transcendent, hit like an impact the moment the strip locks. The stage jolts, the strip squashes,
 * three rings blast out across the screen and sparks fly out of the tile: on a rider the ride's tier color with violet and white, and its
 * shadow filling in sets off a second, smaller shock; on Transcendent the rings are violet, cyan and gold and the sparks are rainbow
 * confetti that tumble down behind the banner (which waits a quarter of a second for it: timeline.ts `bannerAt`). The sound: a thud under
 * the lock, and a rider's second as it fills in (timeline.ts `cues`, sounds.ts "impact").
 *
 * Web Animations on transform and opacity, started with the opening's own (its clock, seekable by the preview's frames script): no frame
 * loop, no layout. Mounted only for these two landings. Reduced motion: the calm version, the dark closing in round the tile and a soft
 * glow behind it; nothing jolts, flashes or flies.
 */
import { RIDER_FILL, type Timeline } from "./timeline.ts";

export type Landing = "rider" | "transcendent";

const SPARKS = 40;
/** A rider's first shock takes this many of the sparks; its fill's shock the rest. */
const FIRST = 28;
const PRISM = ["#c4b5fd", "#67e8f9", "#fde047", "#f9a8d4", "#86efac", "#fdba74"];

/** The shockwave's elements, over the stage (and its dark inside the strip's window: `ShockReelDark`), unseen until their animations. */
export function ShockLayer({ landing }: { landing: Landing }) {
  const trans = landing === "transcendent";
  return (
    <div class={`cox-shock${trans ? " trans" : ""}`} aria-hidden="true">
      <div class="cs-dark" />
      <div class="cs-glow" />
      <div class="cs-rings">
        {PRISM.slice(0, 3).map((c, i) => (
          <i key={i} style={trans ? { "--c": c } : undefined} />
        ))}
      </div>
      <div class="cs-sparks">
        {Array.from({ length: SPARKS }, (_, i) => (
          <i key={i} class={trans ? "confetti" : i % 3 === 2 ? "white" : i % 3 === 1 ? "violet" : ""} style={trans ? { "--c": PRISM[i % PRISM.length] } : undefined} />
        ))}
      </div>
      <div class="cs-flash" />
    </div>
  );
}

/** The dark inside the strip's window, round the winning tile (the window draws over the stage's dark). */
export const ShockReelDark = () => <div class="cs-reel-dark" />;

type At = (el: Element, kf: Keyframe[], start: number, dur: number, o?: KeyframeAnimationOptions) => void;

/** The shockwave's animations for a rider landing or a Transcendent landing, in ms from the opening's first frame. */
export function buildShockwave(root: HTMLElement, T: Timeline, landing: Landing, reduced: boolean): Animation[] {
  const out: Animation[] = [];
  const at: At = (el, kf, start, dur, o = {}) => void out.push(el.animate(kf, { delay: start, duration: dur, fill: "both", easing: "linear", ...o }));
  const $ = (s: string) => root.querySelector(s) as HTMLElement;
  const $$ = (s: string) => [...root.querySelectorAll<HTMLElement>(s)];
  const rider = landing === "rider";
  // (It ends where the rider's beam bursts, or where Transcendent's banner comes up.)
  const end = rider ? T.burstAt : T.bannerAt;
  const dark = (from: number, to: number, t: number, ms: number, easing: string) => {
    at($(".cs-dark"), [{ opacity: from }, { opacity: to }], t, ms, { easing, fill: from ? "forwards" : "both" });
    at($(".cs-reel-dark"), [{ opacity: from && 1 }, { opacity: to && 1 }], t, ms, { easing, fill: from ? "forwards" : "both" });
  };

  if (reduced) {
    // The calm version: the dark round the tile and a soft glow; no jolt, squash, flash or flying bits.
    dark(0, 0.7, T.stop, 400, "ease-out");
    at($(".cs-glow"), [{ opacity: 0 }, { opacity: 0.6 }], T.stop + 100, 500);
    dark(0.7, 0, end - 100, 300, "ease-in");
    at($(".cs-glow"), [{ opacity: 0.6 }, { opacity: 0 }], end - 100, 300, { fill: "forwards" });
    return out;
  }

  const jolt = (t: number, amp: number, ms: number) =>
    at(root, [0, -1, 0.85, -0.7, 0.5, -0.3, 0.15, 0].map((x, i) => ({ transform: `translate(${x * amp}px, ${(i % 2 ? -x : x) * amp * 0.6}px)` })), t, ms, { composite: "add" });
  const rings = (t: number, n: number, gap: number, scale: number, ms: number) =>
    $$(".cs-rings i")
      .slice(0, n)
      .forEach((r, i) =>
        at(r, [{ opacity: 0, transform: "scale(0.15)" }, { opacity: 0.95, offset: 0.03 }, { opacity: 0.7, offset: 0.35 }, { opacity: 0, transform: `scale(${scale})` }], t + i * gap, ms, { easing: "cubic-bezier(.1,.7,.3,1)" }),
      );
  // (Each spark's own way out, from its index: the same every time.)
  const sparks = (t: number, from: number, n: number, reach: number, confetti: boolean) =>
    $$(".cs-sparks i")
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

  // The impact as it locks: the jolt, the strip's squash, a flash, the rings and the sparks, the dark round the tile.
  const hit = T.stop - 40;
  jolt(hit, rider ? 11 : 13, 460);
  at($(".cox-reel"), [{ transform: "scale(1)" }, { transform: "scale(1.07, 0.88)", offset: 0.18 }, { transform: "scale(0.97, 1.04)", offset: 0.5 }, { transform: "scale(1)" }], hit, 360, { composite: "add" });
  at($(".cs-flash"), [{ opacity: 0 }, { opacity: 0.6, offset: 0.12 }, { opacity: 0 }], hit, 320, { easing: "ease-out" });
  rings(hit, 3, rider ? 110 : 90, 9, 760);
  sparks(hit, 0, rider ? FIRST : SPARKS, rider ? 210 : 230, !rider);
  dark(0, 0.55, hit, 120, "ease-out");
  if (rider) {
    // (The fill's own shock, as its shadow gives way to the ride: one ring, the rest of the sparks, a smaller jolt.)
    const done = T.stop + RIDER_FILL.afterMs + RIDER_FILL.shockMs;
    rings(done, 1, 0, 6, 600);
    sparks(done, FIRST, SPARKS - FIRST, 160, false);
    jolt(done, 5, 260);
  }
  dark(0.55, 0, end - 80, 260, "ease-in");
  return out;
}
