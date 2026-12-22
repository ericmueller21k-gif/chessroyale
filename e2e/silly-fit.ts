import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { FREEZE_LINES } from "../packages/app/src/components/dice-lines.ts";
import { CHAMPION_VOICES, type ChampionId } from "../packages/app/src/characters/champion-voices.ts";
import { KING_LINES, TEACHES, sillyNoises } from "../packages/app/src/godKing.ts";
import { TIPS } from "../packages/app/src/power-tips.ts";

/**
 * A silly champion's subtitled lines measured on the page (Eric, Dec 21: "is something getting cut off? Is it forcing something weird in
 * a different place?"): every line that teaches, under his longest noise, at every key size and on a 1536 × 730 laptop.
 */
const SIZES = [...KEY_SIZES, { name: "1536 × 730 laptop", width: 1536, height: 730, mobile: false }];

const TIP_LINES = TIPS.flatMap((t) => t.lines.filter((l) => l.who === "king").map((l) => l.text));
/** Every line that teaches: the cues in `TEACHES`, the power tips' answers and the Freeze item's (its longest piece names). */
const TEACHING = [...new Set([...[...TEACHES].flatMap((c) => KING_LINES[c]), ...TIP_LINES, ...["bishop", "knight"].flatMap((p) => FREEZE_LINES.king.map((l) => l.replace("{piece}", p)))])];

const silly = (Object.keys(CHAMPION_VOICES) as ChampionId[]).filter((id) => CHAMPION_VOICES[id].line === "silly");
/** Each silly champion and his longest noise. Until one is in the registry, the God King stands in, with a noise as long as one can be. */
export const SILLY: { id: ChampionId; noise: string }[] = silly.length
  ? silly.map((id) => ({ id, noise: ([...TEACHES] as const).flatMap((c) => sillyNoises(CHAMPION_VOICES[id].lines!, c)).reduce((a, b) => (b.length > a.length ? b : a)) }))
  : [{ id: "god-king", noise: "WOMP WOMP WOMP!!" }];

type Fit = { size: string; lines: number; plain: string[]; tallest: { text: string; w: number; h: number }; problems: string[] };

/** Looks at the battle on `page` at every size, one after another. */
async function eachSize<T>(page: Page, where: string, look: (size: string) => Promise<T>): Promise<T[]> {
  const cdp = await page.context().newCDPSession(page);
  const was = page.viewportSize()!;
  const { touch, scale } = await page.evaluate(() => ({ touch: matchMedia("(pointer: coarse)").matches, scale: devicePixelRatio }));
  const out: T[] = [];
  for (const s of SIZES) {
    await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: s.mobile, maxTouchPoints: s.mobile ? 5 : 1 });
    await page.setViewportSize({ width: s.width, height: s.height });
    await cdp.send("Emulation.setDeviceMetricsOverride", { width: s.width, height: s.height, deviceScaleFactor: 1, mobile: s.mobile, screenWidth: s.width, screenHeight: s.height });
    // (The screen's size: a tablet across is laid out as a computer's window, scaled down, tablet-across.ts.)
    await expect.poll(() => page.evaluate(() => [screen.width, screen.height, matchMedia("(pointer: coarse)").matches]), { message: `${where}, ${s.name}: the window` }).toEqual([s.width, s.height, s.mobile]);
    await page.waitForTimeout(700);
    await expect(page.locator(".gk-unit").first(), `${where}, ${s.name}: his place`).toBeVisible();
    out.push(await look(`${where}, ${s.name}`));
  }
  // (The page as it was, for a spec that goes on.)
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: touch, maxTouchPoints: touch ? 5 : 1 });
  await page.setViewportSize(was);
  await cdp.send("Emulation.setDeviceMetricsOverride", { ...was, deviceScaleFactor: scale, mobile: touch, screenWidth: was.width, screenHeight: was.height });
  await page.waitForTimeout(700);
  return out;
}

/**
 * Says every teaching line in the battle on `page`, with his champion on, and returns what doesn't hold at each size. Each line is said,
 * drawn, measured and taken off within one task of the page, so nothing else on it runs in between and any box that differs was moved by
 * the bubble.
 */
async function sillyFit(page: Page, noise: string, where: string, lines: readonly string[]): Promise<Fit[]> {
  const shots = process.env.STILLS;
  const out = await eachSize(page, where, async (size) => {
    const fit = { size, ...(await page.evaluate(measure, { noise, lines, tips: TIP_LINES })) };
    if (shots) {
      const worst = fit.tallest.text || TIP_LINES.reduce((a, b) => (b.length > a.length ? b : a));
      await page.evaluate(([n, w]) => (window as any).sayKing(n, undefined, w), [noise, worst] as const);
      await page.waitForTimeout(3500);
      await page.screenshot({ path: `${shots}/${size}.png`.replace(/[ ,×]+/g, "-") });
    }
    return fit;
  });
  if (shots) console.log(out.map((f) => `${f.size}: ${f.plain.length}/${f.lines} plain, tallest ${f.tallest.w}×${f.tallest.h}, ${f.problems.length} problems`).join("\n"));
  return out;
}

/**
 * A line's bubble stays where and as it was first drawn for as long as it's up (its fade aside), at every size: through his idle, whatever
 * he does with his head, and covers none of it.
 */
export async function sillyStays(page: Page, noise: string, where: string) {
  const seen = await eachSize(page, where, async (size) => {
    const seen = await page.evaluate(
      async ([noise, words]) => {
        // (The last size's line off first; then from this one's first drawing on, in microtasks.)
        for (const line of [["", undefined], [noise, words]]) {
          (window as any).sayKing(line[0], undefined, line[1]);
          for (let i = 0; i < 12; i++) await Promise.resolve();
        }
        const looks: { what: string; box: number[] }[] = [];
        let covered = 0;
        for (const t0 = performance.now(); performance.now() - t0 < 3200; await new Promise((r) => requestAnimationFrame(r))) {
          const b = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find((e) => e.offsetWidth > 0);
          // (His head's pixels under it: the top third of him as drawn now.)
          const cv = b?.closest(".gk-unit")?.querySelector<HTMLCanvasElement>("canvas.gk-canvas");
          if (b && cv) {
            const [r, c] = [b.getBoundingClientRect(), cv.getBoundingClientRect()];
            const px = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
            const rows = [...Array(cv.height).keys()].filter((y) => [...Array(cv.width).keys()].some((x) => px[(y * cv.width + x) * 4 + 3]! > 40));
            let under = 0;
            for (const y of rows.slice(0, Math.ceil(rows.length * 0.3)))
              for (let x = 0; x < cv.width; x++) {
                const [X, Y] = [c.left + ((x + 0.5) * c.width) / cv.width, c.top + ((y + 0.5) * c.height) / cv.height];
                if (px[(y * cv.width + x) * 4 + 3]! > 40 && X > r.left && X < r.right && Y > r.top && Y < r.bottom) under++;
              }
            covered = Math.max(covered, under);
          }
          const now = b ? { what: b.querySelector(".speech-sub") ? "noise" : "words", box: [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight] } : { what: "none", box: [0, 0, 0, 0] };
          if (JSON.stringify(looks.at(-1)) !== JSON.stringify(now)) looks.push(now);
        }
        return { looks, covered };
      },
      [noise, "Their bishop is frozen solid."] as const,
    );
    return { size, ...seen };
  });
  expect(seen.filter((s) => s.covered > 0).map((s) => `${s.size}: ${s.covered} px of his head`), `${where}: his words over his head`).toEqual([]);
  // (Within 2 px: the God King's own is placed again by his breath's high frame, speech-place.ts TAIL_TIP.)
  for (const { size, looks } of seen) for (const l of looks) expect(l.what === looks[0]!.what && l.what !== "none" && l.box.every((n, i) => Math.abs(n - looks[0]!.box[i]!) <= 2), `${size}: ${JSON.stringify(looks)}`).toBe(true);
}

/** `sillyFit`, held to: nothing wrong at any size, and (every line said) his noise shown with its words at two sizes or more: a computer's have the room. */
export async function sillyFits(page: Page, noise: string, where: string, lines: readonly string[] = TEACHING) {
  const all = await sillyFit(page, noise, where, lines);
  expect(all.flatMap((f) => f.problems.map((p) => `${f.size}: ${p}`))).toEqual([]);
  if (lines === TEACHING) expect(all.filter((f) => f.plain.length < f.lines).length, `${where}: sizes that show his noise`).toBeGreaterThanOrEqual(2);
}

/** Runs in the page: see `sillyFit`. */
async function measure({ noise, lines, tips }: { noise: string; lines: readonly string[]; tips: string[] }) {
  type Box = { l: number; t: number; r: number; b: number };
  const say = (globalThis as unknown as { sayKing: (text: string, who?: string, sub?: string) => void }).sayKing;
  const boxOf = (e: Element | Range): Box => {
    const r = e.getBoundingClientRect();
    return { l: r.left, t: r.top, r: r.right, b: r.bottom };
  };
  // (By more than a pixel each way: boxes that only touch, at a fraction of one, cover nothing.)
  const over = (a: Box, b: Box) => {
    const [w, h] = [Math.min(a.r, b.r) - Math.max(a.l, b.l), Math.min(a.b, b.b) - Math.max(a.t, b.t)];
    return w > 1 && h > 1 ? w * h : 0;
  };
  // (The page draws a line said, and a noise dropped, in microtasks.)
  const drawn = async () => {
    for (let i = 0; i < 12; i++) await Promise.resolve();
  };
  const bubble = () => [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find((e) => e.offsetWidth > 0) ?? null;
  /** Every element's box but the bubble's own. */
  const page = () => {
    const m = new Map<Element, Box>();
    for (const e of document.body.querySelectorAll("*")) if (!e.closest(".gk-bubble")) m.set(e, boxOf(e));
    return m;
  };
  const nameOf = (e: Element) => `${e.tagName.toLowerCase()}.${(e.getAttribute("class") ?? "").split(" ").slice(0, 2).join(".")}`;
  const moved = (a: Map<Element, Box>, b: Map<Element, Box>) => {
    const out: string[] = [];
    for (const [e, p] of a) {
      const q = b.get(e);
      if (!q || Math.abs(p.l - q.l) + Math.abs(p.t - q.t) + Math.abs(p.r - q.r) + Math.abs(p.b - q.b) > 0.1) out.push(nameOf(e));
    }
    for (const e of b.keys()) if (!a.has(e)) out.push(`new ${nameOf(e)}`);
    return out;
  };
  /** The clocks (whatever reads as a time), the boards, the buttons, the chat and your pawn. */
  const guarded = () => {
    const seen = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && !e.closest(".gk-bubble");
    const kinds: [string, string][] = [["board", ".hb-board"], ["bar", ".boss-bar, .hud-row, .boss-dock-main"], ["button", "button:not(.gk-unit-btn), a[href], input, select, textarea"], ["chat", ".qchat, .under-board"], ];
    const out = kinds.flatMap(([kind, sel]) => [...document.querySelectorAll(sel)].filter(seen).map((e) => ({ e, kind, box: boxOf(e) })));
    // (Your pawn as drawn: its piece fills the middle of its picture, 18% in from the top and 20% from the sides.)
    for (const e of [...document.querySelectorAll(".you-pawn-bob")].filter(seen)) {
      const b = boxOf(e);
      const [w, h] = [b.r - b.l, b.b - b.t];
      out.push({ e, kind: "pawn", box: { l: b.l + 0.2 * w, t: b.t + 0.18 * h, r: b.r - 0.2 * w, b: b.b } });
    }
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) if (/^\s*\d+:\d\d/.test(n.textContent ?? "") && seen(n.parentElement!)) out.push({ e: n.parentElement!, kind: "clock", box: boxOf(n.parentElement!) });
    return out;
  };
  const show = async (text: string, sub: string) => {
    say(text, undefined, sub);
    await drawn();
    const b = bubble();
    for (const a of b?.getAnimations({ subtree: true }) ?? []) {
      try {
        a.finish();
      } catch {
        // (One that never ends.)
      }
    }
    return b;
  };
  const cleared = async () => {
    say("");
    await drawn();
  };
  await document.fonts.ready;
  await show(noise, lines[0]!);
  await new Promise((r) => setTimeout(r, 300));
  await document.fonts.ready;

  const problems: string[] = [];
  const plain: string[] = [];
  let tallest = { text: "", w: 0, h: 0 };
  // (What the God King's own longest tip covers here, and its words' size.)
  const longest = tips.reduce((a, b) => (b.length > a.length ? b : a));
  let covers = new Map<Element, number>();
  let font = 0;
  const baseline = async () => {
    await cleared();
    const b = (await show(longest, ""))!;
    covers = new Map(guarded().map((g) => [g.e, over(boxOf(b), g.box)]));
    font = parseFloat(getComputedStyle(b.querySelector(".speech-line")!).fontSize);
    await cleared();
  };
  await baseline();
  let from = performance.now();
  for (const words of lines) {
    // (A breath for the page now and then; it may have moved on, so what's compared with is measured again.)
    if (performance.now() - from > 400) {
      await cleared();
      await new Promise((r) => setTimeout(r, 30));
      await baseline();
      from = performance.now();
    }
    let at = "";
    const bad = (s: string) => problems.push(`${s} ("${words}"${at})`);
    await cleared();
    const before = page();
    const b = await show(noise, words);
    if (!b) {
      bad("no bubble");
      continue;
    }
    const during = page();
    const box = boxOf(b);
    at = ` at ${[box.l, box.t, box.r, box.b].map(Math.round)}`;
    if (b.getAttribute("aria-label") !== words) bad(`a screen reader hears "${b.getAttribute("aria-label")}"`);
    if (!b.checkVisibility({ visibilityProperty: true, opacityProperty: true })) bad("not shown");
    const sub = b.querySelector<HTMLElement>(".speech-sub");
    const said = (sub ?? b.querySelector<HTMLElement>(".speech-line"))!;
    if (said.textContent !== words) bad(`the words read "${said.textContent}"`);
    if (sub && parseFloat(getComputedStyle(sub).fontSize) < font) bad(`the subtitle is ${getComputedStyle(sub).fontSize}, his words today ${font}px`);
    // (Whole and on top: each row of its text, at both ends and the middle, is the bubble's where the page is asked what's there.)
    b.style.setProperty("pointer-events", "auto", "important");
    for (const e of b.querySelectorAll<HTMLElement>("*")) e.style.setProperty("pointer-events", "auto", "important");
    const text = document.createRange();
    text.selectNodeContents(b);
    for (const r of text.getClientRects()) {
      if (r.width < 1 || r.height < 1) continue;
      if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) bad("its text runs off the screen");
      else if (r.left < box.l - 1 || r.right > box.r + 1 || r.top < box.t - 1 || r.bottom > box.b + 1) bad("its text runs out of the bubble");
      else if ([r.left + 1, (r.left + r.right) / 2, r.right - 1].some((x) => !b.contains(document.elementFromPoint(x, (r.top + r.bottom) / 2)))) bad("its text is cut off or covered");
    }
    // (The words alone are held to the God King's own box, below.)
    if (sub && (box.l < 0 || box.t < 0 || box.r > innerWidth || box.b > innerHeight)) bad("the bubble is off the screen");
    const what = guarded();
    const mine = what.map((g) => over(box, g.box));
    await cleared();
    const after = page();
    const shifts = [...new Set([...moved(before, during), ...moved(before, after)])];
    if (shifts.length) bad(`moves ${shifts.slice(0, 4).join(", ")}`);
    if (sub) {
      what.forEach(({ e, kind }, i) => mine[i]! > (covers.get(e) ?? 0) + 1 && bad(`covers the ${kind} (${nameOf(e)})`));
      if (box.b - box.t > tallest.h) tallest = { text: words, w: Math.round(box.r - box.l), h: Math.round(box.b - box.t) };
    } else {
      // (No room for the noise: exactly the God King's bubble with this line.)
      plain.push(words);
      const his = boxOf((await show(words, ""))!);
      if (Math.abs(his.l - box.l) + Math.abs(his.t - box.t) + Math.abs(his.r - box.r) + Math.abs(his.b - box.b) > 1) bad("not the God King's own bubble");
    }
  }
  await cleared();
  return { lines: lines.length, plain, tallest, problems: [...new Set(problems)] };
}
