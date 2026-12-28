import { expect, type Page } from "@playwright/test";
import { frameKeys, type Character } from "../packages/app/src/characters/sprite.ts";
import { BRAMBLE } from "../packages/app/src/characters/bramble-circus.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { test, asAdmin, bossAloneFromHome } from "./helpers.ts";
import { yourMove } from "./boss-battle.ts";

/**
 * Bramble is never cut off, anywhere (Eric, Dec 28: "for bear as long as he's fully showing on the screens, don't want him getting cut off
 * ever anywhere"; docs/decisions/2026-12-28-bramble-circus.md). Each place that draws him keeps one canvas at one spot whatever he plays, so
 * the page is asked where that canvas is, how big, turned or not, and what clips it, and every pixel of every frame of every animation he
 * plays there is checked against it: inside the screen and every box that clips him, and over no word, button or number.
 */
const SIZES = [...KEY_SIZES, { name: "Laptop", width: 1536, height: 730, mobile: false }, { name: "Small phone", width: 360, height: 640, mobile: true }].filter((s, i, a) => a.findIndex((o) => o.width === s.width && o.height === s.height) === i);

type Rect = [left: number, top: number, right: number, bottom: number];
interface Place { at: Rect; turned: boolean; clips: { by: string; box: Rect }[]; words: { text: string; box: Rect }[] }

/** Each canvas of his on the page (his frame's size), what clips it, and the words and buttons on the page. */
const places = (page: Page, w: number, h: number) =>
  page.evaluate(([w, h]): Place[] => {
    const rect = (r: DOMRect): Rect => [r.left, r.top, r.right, r.bottom];
    const name = (e: Element) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`;
    const seen = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const words: Place["words"] = [];
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      if (!n.textContent?.trim() || !p || !seen(p) || p.closest("script, style, noscript")) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) if (b.width > 1 && b.height > 1) words.push({ text: `"${n.textContent.trim().slice(0, 30)}" (${name(p)})`, box: rect(b) });
    }
    for (const b of document.querySelectorAll("button, a[href], [role=button]")) if (seen(b)) words.push({ text: `${name(b)} ${b.getAttribute("aria-label") ?? ""}`, box: rect(b.getBoundingClientRect()) });
    // (A select tile shows him from the chest up, as a portrait: its hat is checked with the portraits, bramble.test.ts.)
    return [...document.querySelectorAll<HTMLCanvasElement>("canvas:not(.bs-art)")]
      .filter((c) => c.width === w && c.height === h && c.getBoundingClientRect().width > 0 && seen(c))
      .map((c) => {
        let turned = false;
        const clips: Place["clips"] = [{ by: "the screen", box: [0, 0, innerWidth, innerHeight] }];
        for (let e: Element | null = c; e; e = e.parentElement) {
          const s = getComputedStyle(e);
          if (s.transform !== "none" && new DOMMatrix(s.transform).a < 0) turned = !turned;
          if (s.scale !== "none" && Number(s.scale.split(" ")[0]) < 0) turned = !turned;
          if (e === c || e === document.documentElement || e === document.body) continue;
          const b = e.getBoundingClientRect();
          const [x, y] = [s.overflowX !== "visible", s.overflowY !== "visible"];
          if (x || y || s.clipPath !== "none") clips.push({ by: name(e), box: [x || s.clipPath !== "none" ? b.left : -1e6, y || s.clipPath !== "none" ? b.top : -1e6, x || s.clipPath !== "none" ? b.right : 1e6, y || s.clipPath !== "none" ? b.bottom : 1e6] });
          if (s.position === "fixed") break;
        }
        // (What he's drawn in is a button of its own on some screens: his own box isn't a word he covers.)
        return { at: rect(c.getBoundingClientRect()), turned, clips, words: words.filter((t) => !(t.box[0] <= c.getBoundingClientRect().left + 1 && t.box[2] >= c.getBoundingClientRect().right - 1 && t.box[3] >= c.getBoundingClientRect().bottom - 60)) };
      });
  }, [w, h] as const);

/** Every pixel he paints in these animations, once each, with the animation that first paints it (a frame's specks are dust and drops, left out). */
const painted = new Map<string, Map<number, string>>();
function pixels(ch: Character, anims: readonly string[]): Map<number, string> {
  const key = `${ch.id}:${anims.join()}`;
  let all = painted.get(key);
  if (all) return all;
  painted.set(key, (all = new Map()));
  for (const a of anims) {
    const drawn = new Set<unknown>();
    ch.anims[a]!.frames.forEach((f, i) => {
      if (drawn.has(f.layers)) return;
      drawn.add(f.layers);
      frameKeys(ch, { ...f, specks: undefined }).forEach((row, y) => row.forEach((k, x) => k && !all!.has(y * ch.w + x) && all!.set(y * ch.w + x, `${a} ${i}`)));
    });
  }
  return all;
}

/** What cuts him or what he covers at `p`, in words: the worst of each, and by how much. */
function faults(p: Place, ch: Character, anims: readonly string[], slack = 0.5): string[] {
  const k = (p.at[2] - p.at[0]) / ch.w;
  const out = new Map<string, [number, string]>();
  const say = (what: string, by: number, frame: string) => { if (by > (out.get(what)?.[0] ?? slack)) out.set(what, [by, frame]); };
  for (const [at, frame] of pixels(ch, anims)) {
    const [x, y] = [at % ch.w, Math.floor(at / ch.w)];
    const left = p.turned ? p.at[2] - (x + 1) * k : p.at[0] + x * k;
    const top = p.at[1] + y * k;
    for (const { by, box: [l, t, r, b] } of p.clips) say(`cut by ${by}`, Math.max(l - left, t - top, left + k - r, top + k - b), frame);
    for (const { text, box: [l, t, r, b] } of p.words) if (left + k > l && left < r && top + k > t && top < b) say(`over ${text}`, Math.min(left + k - l, r - left, top + k - t, b - top), frame);
  }
  return [...out].map(([what, [by, frame]]) => `${what}, ${by.toFixed(1)} px (${frame})`);
}
const ALL = Object.keys(BRAMBLE.anims);

test.skip(({ isMobile }) => !isMobile, "one project: it sets each size itself");
for (const s of SIZES) {
  test(`Bramble whole in his battle and on his end pages, ${s.width} x ${s.height}`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile });
    const page = await ctx.newPage();
    const found: string[] = [];
    const look = async (where: string, anims: readonly string[]) => {
      const here = await expect.poll(async () => (await places(page, BRAMBLE.w, BRAMBLE.h)).length, { timeout: 10_000 }).toBeGreaterThanOrEqual(1).then(() => true, () => false);
      if (!here) found.push(`${where}: he isn't on the page`);
      if (process.env.WHOLE_STILLS) await page.screenshot({ path: `${process.env.WHOLE_STILLS}/${where.replace(/\W+/g, "-")}-${s.width}.png` });
      for (const p of await places(page, BRAMBLE.w, BRAMBLE.h)) for (const f of faults(p, BRAMBLE, anims)) found.push(`${where}: ${f}`);
    };
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=bramble");
    await bossAloneFromHome(page);
    await yourMove(page);
    await look("battle", ALL);
    for (const scene of ["boss-win", "boss-loss", "raid"]) {
      await page.goto(`/?scene=${scene}&boss=bramble`);
      await look(scene, ["idle", "defeat", "victory", "victoryLoop", "smug"]);
    }
    for (const q of ["boss=bramble", "boss=bramble&lost", "boss=tiger,bramble", "boss=bramble,tiger&lost", "boss=timber,tiger,bramble"]) {
      await page.goto(`/?scene=tower-floor&${q}`);
      await look(`tower ${q}`, ["idle", ...(q.includes("lost") ? ["victory", "victoryLoop"] : ["defeat"])]);
    }
    await page.goto("/boss?nolanding&debug");
    await page.getByRole("radio", { name: "Bramble", exact: true }).click();
    await look("boss select", ["idle"]);
    await ctx.close();
    expect(found).toEqual([]);
  });
}
