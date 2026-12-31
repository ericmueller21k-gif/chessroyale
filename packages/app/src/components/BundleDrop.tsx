import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { BUNDLE_DROP, MYTHIC_CRATE, crateDef } from "@chessroyale/core";
import { CRATE_LOOKS } from "../screens/Crates.tsx";
import { KeyArt } from "./Items.tsx";
import { crateSoundMade, crateSoundsReady, playCrateCues } from "../sound.ts";
import { reducedMotion } from "../crate-open/CrateOpenStage.tsx";

/**
 * The Crate + Key Bundle's drop (Eric, Dec 21; settings BUNDLE_DROP): in the bought pop-up, the crates you got (their own art) fall one by
 * one onto a stack, two below and one on top, each landing as the crate opening's box does (a squash, a small hop, its landing sound) with
 * a puff of gold light; then the keys fan in beside the stack, one by one, and the words under it fade in. The stage is the pop-up's art
 * box, the same size at every step, so nothing around it moves. Transforms and opacity only (Web Animations, no frame loop), all built
 * paused at their first frame and started together two frames after the sounds are made, on the same clock as the sounds. Reduced
 * motion: the stack and keys shown at rest.
 */

/** Each crate's and key's box (px), on the stage: 184 × 112 inside the art box (styles.css `.shop-pop-bundle .shop-pop-art`). */
const CRATE = 72;
const KEY = 64;
/**
 * Where each crate's box sits (left, top), from the art's own drawing: a crate's box shows the crate from 10% to 90% across and 24% to 86%
 * down. The two below stand on the ground (6 px up) side by side; the third sits on them, centered.
 */
const SPOTS: readonly (readonly [number, number])[] = [
  [3, 44],
  [58.6, 44],
  [30.8, 1.5],
];
/**
 * The keys' fan, like a hand of cards: each key's bow (32% across, half down) at its spot, the three one above another, each turned a
 * little more, blades to the right. (Close to flat, as the shop's bundle picture lays them, so the king in each bow stays near upright.)
 */
const FAN: readonly { x: number; y: number; turn: number }[] = [
  { x: 140, y: 56, turn: -24 },
  { x: 137, y: 75, turn: -6 },
  { x: 140, y: 94, turn: 12 },
];

/** The crates in their stack's order: the same kinds together, a Mythic Crate on top (it lands last). */
export const stackOrder = (crates: readonly string[]): string[] =>
  [...crates].sort((a, b) => Number(a === MYTHIC_CRATE.id) - Number(b === MYTHIC_CRATE.id) || a.localeCompare(b));

const lookOf = (id: string) => CRATE_LOOKS[(id === MYTHIC_CRATE.id ? MYTHIC_CRATE : crateDef(id))?.look ?? "hunchess"];

/** When each piece starts (ms from the drop's first frame). */
export function bundleTimes(crates: number, keys: number) {
  const B = BUNDLE_DROP;
  const drops = Array.from({ length: crates }, (_, i) => i * B.crateGapMs);
  const lastLand = (drops.at(-1) ?? 0) + B.dropMs;
  const keyAt = Array.from({ length: keys }, (_, i) => lastLand + B.keysAfterMs + i * B.keyGapMs);
  const wordsAt = (keyAt.at(-1) ?? lastLand) + B.keyMs + B.wordsAfterMs;
  return { drops, keyAt, wordsAt };
}

export function BundleDrop({ crates, keys, words }: { crates: readonly string[]; keys: number; words?: RefObject<HTMLElement> }) {
  const root = useRef<HTMLDivElement>(null);
  const order = stackOrder(crates).slice(0, SPOTS.length);
  const fan = Math.min(keys, FAN.length);
  // (Built before the first paint, so its first frame is every piece at its start: the words never show a frame before they fade in.)
  useLayoutEffect(() => {
    const el = root.current!;
    if (reducedMotion()) {
      el.dataset.bd = "rest";
      return;
    }
    const B = BUNDLE_DROP;
    const T = bundleTimes(order.length, fan);
    const anims: Animation[] = [];
    const at = (node: Element | null | undefined, kf: Keyframe[], delay: number, duration: number, o: KeyframeAnimationOptions = {}) => {
      if (node) anims.push(node.animate(kf, { delay, duration, fill: "both", easing: "linear", ...o }));
    };
    const $$ = (s: string) => [...el.querySelectorAll(s)];
    // The crates: each falls (eased in, as the crate opening's box), squashes as it lands, hops a little and settles; a puff of light at
    // its foot as it lands. (Each fades in as it falls from just under the pop-up's title, so none is ever drawn over its edge.)
    $$(".bd-crate").forEach((c, i) => {
      const t = T.drops[i]!;
      const fall = i < 2 ? 84 : 66;
      const land = B.dropMs / (B.dropMs + B.settleMs);
      at(c, [{ opacity: 0 }, { opacity: 1 }], t, B.dropMs * 0.45);
      at(
        c,
        [
          { transform: `translateY(${-fall}px) scale(0.9)`, easing: "cubic-bezier(.55,0,1,.45)" },
          { transform: "translateY(0) scale(1.08, 0.86)", offset: land, easing: "cubic-bezier(.3,1.5,.5,1)" },
          { transform: "translateY(-7px) scale(0.97, 1.04)", offset: land + (1 - land) * 0.45, easing: "ease-in" },
          { transform: "translateY(0) scale(1.02, 0.97)", offset: land + (1 - land) * 0.8, easing: "ease-out" },
          { transform: "none" },
        ],
        t,
        B.dropMs + B.settleMs,
      );
      at(c.querySelector(".bd-puff"), [{ opacity: 0, transform: "scale(0.4)" }, { opacity: 1, transform: "scale(1)", offset: 0.25 }, { opacity: 0, transform: "scale(1.5)" }], t + B.dropMs - 20, 420);
    });
    // The glow behind the stack comes up with the first landing; the sparkles with the keys.
    at(el.querySelector(".bd-glow"), [{ opacity: 0 }, { opacity: 1 }], B.dropMs, 400, { easing: "ease-out" });
    at(el.querySelector(".bd-sparks"), [{ opacity: 0 }, { opacity: 1 }], T.keyAt[0] ?? T.wordsAt, 400);
    // The keys: each spins in from the right, small, and opens into its place in the fan with a little overshoot; a flash at the bow.
    $$(".bd-key").forEach((k, i) => {
      const a = FAN[i]!.turn;
      const t = T.keyAt[i]!;
      at(k, [{ opacity: 0 }, { opacity: 1 }], t, 120);
      at(
        k,
        [
          { transform: `translate(30px, -18px) rotate(${a + 200}deg) scale(0.35)`, easing: "cubic-bezier(.2,.7,.3,1)" },
          { transform: `rotate(${a - 10}deg) scale(1.14)`, offset: 0.62, easing: "ease-in-out" },
          { transform: `rotate(${a + 3}deg) scale(0.97)`, offset: 0.85, easing: "ease-in-out" },
          { transform: `rotate(${a}deg)` },
        ],
        t,
        B.keyMs,
      );
    });
    at(el.querySelector(".bd-key-flash"), [{ opacity: 0, transform: "scale(0.3)" }, { opacity: 1, transform: "scale(1)", offset: 0.3 }, { opacity: 0, transform: "scale(1.6)" }], (T.keyAt.at(-1) ?? 0) + B.keyMs * 0.55, 450);
    // The words under it, once the keys are in.
    at(words?.current, [{ opacity: 0 }, { opacity: 1 }], T.wordsAt, B.wordsMs);
    for (const a of anims) a.pause();
    const hooks = globalThis as { __bundleDrop?: Animation[] };
    hooks.__bundleDrop = anims;
    el.dataset.bd = "wait";
    // Each crate's landing sound (the crate opening's: its thud is `dropMs` in), and a key's metal tick as each one settles.
    const cues = [
      ...T.drops.map((t) => ({ at: t, sound: "land" })),
      ...T.keyAt.map((t, i) => ({ at: t + Math.round(B.keyMs * 0.62), sound: `tick${2 + i}a` })),
    ];
    let live = true;
    let raf = 0;
    let stop = () => undefined as void;
    // Go once every sound it plays is made (none to wait for without sound), then two frames on: the stage's first frame (everything at
    // its start, hidden) drawn before the clock starts.
    void crateSoundsReady(2500).then(() => {
      if (!live) return;
      raf = requestAnimationFrame(() => {
        raf = requestAnimationFrame(() => {
          const lead = 50;
          const start = performance.now() + lead;
          for (const a of anims) a.startTime = start;
          el.dataset.bd = "run";
          stop = playCrateCues(
            cues.filter((q) => crateSoundMade(q.sound)),
            lead,
          );
          // (At rest once every piece has finished: then they're let go, the stage's own styles the same picture.)
          void Promise.all(anims.map((a) => a.finished)).then(
            () => {
              if (!live) return;
              el.dataset.bd = "rest";
              for (const a of anims) a.cancel();
            },
            () => undefined,
          );
        });
      });
    });
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      stop();
      for (const a of anims) a.cancel();
    };
  }, []);
  return (
    <div ref={root} class="bundle-drop" data-bd="wait" aria-hidden="true">
      <span class="bd-glow" />
      <span class="bd-sparks">
        <span class="stage-spark s1">✦</span>
        <span class="stage-spark s2">✧</span>
        <span class="stage-spark s3">✦</span>
      </span>
      {order.map((id, i) => {
        const { Crate } = lookOf(id);
        return (
          <span key={i} class="bd-crate" data-crate={id} style={{ left: `${SPOTS[i]![0]}px`, top: `${SPOTS[i]![1]}px`, width: `${CRATE}px`, height: `${CRATE}px` }}>
            <span class="bd-puff" />
            <Crate />
          </span>
        );
      })}
      {FAN.slice(0, fan).map((k, i) => (
        <span key={i} class="bd-key" style={{ left: `${k.x - KEY * 0.32}px`, top: `${k.y - KEY / 2}px`, width: `${KEY}px`, height: `${KEY}px`, transform: `rotate(${k.turn}deg)` }}>
          <KeyArt />
        </span>
      ))}
      <span class="bd-key-flash" style={{ left: "158px", top: "75px" }} />
    </div>
  );
}
