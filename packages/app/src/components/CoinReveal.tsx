import { useLayoutEffect, useRef } from "preact/hooks";
import { PAYMENTS } from "@chessroyale/core";
import { Coin } from "./Coin.tsx";
import { spinFrames } from "./CoinStrip.tsx";
import { num, t } from "../i18n/index.ts";
import { percent as percentWord } from "../i18n/shop-parts.tsx";
import { play, warmSounds } from "../sound.ts";

/**
 * The coin reveal (Eric, Dec 13, after his first test buy showed only "6,000 coins added.": "we need to have an animation, just like we
 * have one when you get tickets ... a pop-up ... it starts making a pile of however many coins you got ... it should show your normal
 * pile, and then it adds next to it your little bit of bonus"; docs/decisions/2026-12-13-coin-reveal-and-best-value.md). Back from
 * Stripe with coins credited, over the coin pop-up: the end screen's blue window, "COINS ADDED", then coins drop onto the pack's pile and
 * its count runs up, then onto the bonus pile beside it (a pack with a "+N%" chip) and its count, while the total under them runs up to
 * what was credited. The end screen's coin sounds: a clink as coins land, the cascade at the end. OK, a tap outside or Escape closes it;
 * a tap inside skips to the end. One size from the first frame to the last; every row is there from the start.
 *
 * As light as the coin strip (CoinStrip.tsx, whose coin drawing it reuses): one small canvas, at most PAYMENTS.reveal.coinsMax coins a
 * pile (a picture of a pile, never one a coin), a frame loop only for the drop (about 3 s), then one last frame. Reduced motion: the end
 * at once, one clink. `img`: the coin's image, loaded before this opens (nothing it draws loads after it shows).
 */
const R = PAYMENTS.reveal;
/** How many coins a pile draws: one for every coinPer, at least `min`, at most coinsMax. */
const pileCoins = (coins: number, min: number) => (coins <= 0 ? 0 : Math.max(min, Math.min(R.coinsMax, Math.ceil(coins / R.coinPer))));
/** A pile's widest row: the smallest heap (b, b-1, … 1) that holds `n`. */
const heapBase = (n: number) => {
  let b = 1;
  while ((b * (b + 1)) / 2 < n) b++;
  return b;
};
/** The count so far at `t` ms into a pile's drop of `n` coins: from a little into the first fall to the last landing. */
const countAt = (total: number, n: number, t: number) => {
  if (n <= 0 || t <= 0) return 0;
  const from = R.fallMs * 0.6;
  const to = (n - 1) * R.coinGapMs + R.fallMs;
  return t >= to ? total : Math.round(total * Math.min(1, Math.max(0, (t - from) / (to - from))));
};
const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The piles' middles, as shares of the stage's width: one pile in the middle, or the pack's and the bonus's side by side. */
const SPOTS = { one: [0.5], two: [0.3, 0.72] } as const;

export function CoinReveal({ base, bonus, percent, img, onClose }: { base: number; bonus: number; percent: number | null; img: HTMLImageElement | null; onClose: () => void }) {
  const total = base + bonus;
  const n1 = pileCoins(base, R.minCoins);
  const n2 = pileCoins(bonus, 1);
  const end1 = (n1 - 1) * R.coinGapMs + R.fallMs;
  // (The bonus pile starts once the pack's has settled.)
  const start2 = end1 + R.pauseMs;
  const end = n2 ? start2 + (n2 - 1) * R.coinGapMs + R.fallMs : end1;
  const spots = n2 ? SPOTS.two : SPOTS.one;
  const box = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cv = useRef<HTMLCanvasElement>(null);
  const baseN = useRef<HTMLElement>(null);
  const bonusN = useRef<HTMLElement>(null);
  const totalN = useRef<HTMLSpanElement>(null);
  const drawn = useRef(0);
  const finish = useRef<(sound: "sell" | "clawCoin" | null) => void>(() => {});

  /** The stage at `t` ms: each pile's coins falling and landed, spinning as they fall. */
  const paint = (t: number) => {
    const c = cv.current;
    const s = stage.current;
    if (!c || !s || !img) return;
    drawn.current = t;
    const W = s.clientWidth;
    const H = s.clientHeight;
    // (Crisp in a zoomed pop-up too: the device's pixels per CSS px times the zoom.)
    const dpr = Math.min(3, (devicePixelRatio || 1) * (s.getBoundingClientRect().height / H || 1));
    if (c.width !== Math.round(W * dpr) || c.height !== Math.round(H * dpr)) {
      c.width = Math.round(W * dpr);
      c.height = Math.round(H * dpr);
    }
    const g = c.getContext("2d")!;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    // (The coins' size: 26 px, smaller on a stage under 290 px so two full piles never touch.)
    const k = Math.min(1, W / 290);
    const S = Math.round(26 * k);
    const step = 20 * k;
    const frames = spinFrames(img, Math.round(S * dpr));
    const pile = (n: number, mid: number, t0: number) => {
      const b = heapBase(n);
      for (let i = 0; i < n; i++) {
        let row = 0;
        let first = 0;
        while (i >= first + (b - row)) first += b - row++;
        const across = b - row;
        const x = mid - ((across - 1) * step + S) / 2 + (i - first) * step;
        const y = H - 4 - S - row * 13 * k;
        const q = t - t0 - i * R.coinGapMs;
        if (q < 0) continue;
        if (q >= R.fallMs) {
          g.drawImage(frames[0]!, x, y, S, S);
          continue;
        }
        // (An ease-in fall from above the stage, a small bounce at the end; spinning.)
        const f = q / R.fallMs;
        const y0 = -S;
        const yy = f < 0.85 ? y0 + (y - y0) * (f / 0.85) ** 2 : y - Math.sin(((f - 0.85) / 0.15) * Math.PI) * 5 * k;
        g.drawImage(frames[Math.floor(q / 60) % frames.length]!, x, yy, S, S);
      }
    };
    pile(n1, spots[0] * W, 0);
    if (n2) pile(n2, spots[1]! * W, start2);
  };
  /** The counts at `t`: each pile's as its coins land, and the total as their sum. */
  const counts = (t: number) => {
    const a = countAt(base, n1, t);
    const b = countAt(bonus, n2, t - start2);
    if (baseN.current) baseN.current.textContent = num(a);
    if (bonusN.current) bonusN.current.textContent = `+${num(b)}`;
    if (totalN.current) totalN.current.textContent = num(a + b);
  };

  useLayoutEffect(() => {
    // (Escape closes it, heard as it's drawn: a layout effect, before the coin pop-up's own (LESSONS, "Escapes lost as a pop-up opened").)
    const key = (e: KeyboardEvent) => e.key === "Escape" && (e.stopImmediatePropagation(), onClose());
    addEventListener("keydown", key, true);
    warmSounds(["clawCoin", "sell"]);
    let raf = 0;
    let live = true;
    const done = (sound: "sell" | "clawCoin" | null) => {
      if (!live) return;
      live = false;
      cancelAnimationFrame(raf);
      paint(Infinity);
      counts(Infinity);
      box.current?.setAttribute("data-cr", "done");
      if (sound) play(sound);
    };
    finish.current = done;
    if (reduced() || !img) done("clawCoin");
    else {
      paint(0);
      counts(0);
      const start = performance.now();
      const landings = [...Array.from({ length: n1 }, (_, i) => i * R.coinGapMs + R.fallMs), ...Array.from({ length: n2 }, (_, i) => start2 + i * R.coinGapMs + R.fallMs)];
      let landed = 0;
      let owed = 0;
      let lastClink = -Infinity;
      const frame = (now: number) => {
        if (!live) return;
        const t = now - start;
        paint(Math.min(t, end));
        counts(t);
        // (A clink as each coin lands, at most every clinkGapMs; a landing held back is owed, never dropped: the coin strip's rule.)
        while (landed < landings.length && t >= landings[landed]!) (landed++, owed++);
        if (owed > 0 && now - lastClink >= R.clinkGapMs) {
          lastClink = now;
          owed--;
          play("clawCoin");
        }
        if (t < end || owed > 0) raf = requestAnimationFrame(frame);
        else done("sell");
      };
      raf = requestAnimationFrame(frame);
    }
    // (Drawn again at a new size (a turned phone), as it last was.)
    const ro = new ResizeObserver(() => paint(drawn.current));
    if (stage.current) ro.observe(stage.current);
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      ro.disconnect();
      removeEventListener("keydown", key, true);
    };
  }, []);

  // (Each number's box as wide as its last value from the first frame: the pixel type's characters are 1 em each, so nothing moves.)
  const wide = (s: string) => ({ width: `${s.length}em` });
  return (
    <div class="coin-reveal-scrim" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div
        class="coin-reveal ff-window"
        ref={box}
        role="dialog"
        aria-modal="true"
        aria-label={t("coins.addedLabel", { n: num(total) })}
        data-testid="coin-reveal"
        data-cr="run"
        data-base={base}
        data-bonus={bonus}
        data-total={total}
        onPointerDown={(e) => !(e.target as Element).closest("button") && finish.current(null)}
      >
        <h2 class="cr-title">{t("coins.addedHead")}</h2>
        <div class="cr-stage" ref={stage} aria-hidden="true">
          <canvas class="cr-canvas" ref={cv} />
        </div>
        <div class="cr-labels" aria-hidden="true">
          <span class="cr-label" style={{ left: `${spots[0] * 100}%` }}>
            <b class="cr-n" data-testid="coin-reveal-base" ref={baseN} style={wide(num(base))}>
              {num(base)}
            </b>
            <small>{t("coins.pileCoins")}</small>
          </span>
          {n2 > 0 && (
            <span class="cr-label cr-bonus" style={{ left: `${spots[1]! * 100}%` }}>
              <b class="cr-n" data-testid="coin-reveal-bonus" ref={bonusN} style={wide(`+${num(bonus)}`)}>
                +{num(bonus)}
              </b>
              <small>{percent ? t("coins.pileBonusOf", { percent: percentWord(percent) }) : t("coins.pileBonus")}</small>
            </span>
          )}
        </div>
        <p class="cr-total">
          <Coin size={28} />
          <span class="cr-total-n" data-testid="coin-reveal-total" ref={totalN} style={wide(num(total))}>
            {num(total)}
          </span>
        </p>
        <button type="button" class="ff-button cr-ok" autoFocus onClick={onClose}>
          {t("common.ok")}
        </button>
      </div>
    </div>
  );
}
