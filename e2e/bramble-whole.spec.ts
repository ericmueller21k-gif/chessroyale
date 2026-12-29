import { expect, type Page } from "@playwright/test";
import { frameKeys, type Character } from "../packages/app/src/characters/sprite.ts";
import { BRAMBLE } from "../packages/app/src/characters/bramble-circus.ts";
import { BRAMBLE_WILD } from "../packages/app/src/characters/bramble-circus-wild.ts";
import { BRAMBLE_LINES } from "../packages/app/src/characters/bramble-lines.ts";
import { HONEY_BORN, HONEY_FLY } from "../packages/app/src/characters/effects/bramble.ts";
import { huntAt } from "../packages/app/src/characters/bramble-hunt.ts";
import { WILD_REACH } from "../packages/app/src/characters/bramble-wild.ts";
import { HUNT } from "../packages/app/src/bramble-show.ts";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { test, asAdmin, bossAloneFromHome } from "./helpers.ts";
import { yourMove } from "./boss-battle.ts";

/**
 * Bramble is never cut off, anywhere (Eric, Dec 28: "for bear as long as he's fully showing on the screens, don't want him getting cut off
 * ever anywhere"; docs/decisions/2026-12-28-bramble-circus.md). Each place that draws him keeps one canvas at one spot whatever he plays, so
 * the page is asked where that canvas is, how big, turned or not, and what clips it, and every pixel of every frame of every animation he
 * plays there is checked against it: inside the screen and every box that clips him, and over no word, button or number.
 * His honey bubble too (Dec 29), as it leaves his wand and as it waits beside him: off the board, and clear of his head, his hat and his words.
 */
const SIZES = [...KEY_SIZES, { name: "Small laptop", width: 1280, height: 720, mobile: false }, { name: "Laptop", width: 1536, height: 730, mobile: false }, { name: "Small phone", width: 360, height: 640, mobile: true }].concat((process.env.WHOLE_MORE ?? "").split(",").filter(Boolean).map((v) => ({ name: v, width: Number(v.split("x")[0]), height: Number(v.split("x")[1]), mobile: false }))).filter((s, i, a) => a.findIndex((o) => o.width === s.width && o.height === s.height) === i);

type Rect = [left: number, top: number, right: number, bottom: number];
interface Place { at: Rect; turned: boolean; clips: { by: string; box: Rect }[]; words: { text: string; box: Rect }[] }

/** Each canvas of his on the page (his frame's size), what clips it, and the words and buttons on the page. */
const places = (page: Page, w: number, h: number) =>
  page.evaluate(([w, h]): Place[] => {
    const rect = (r: DOMRect): Rect => [r.left, r.top, r.right, r.bottom];
    const name = (e: Element) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")}`;
    const seen = (e: Element) => (e as HTMLElement).checkVisibility({ opacityProperty: true, visibilityProperty: true });
    const words: Place["words"] = [];
    // (Only what shows of a word: a folded menu hides its labels by its edge.)
    const add = (e: Element, text: string, b: DOMRect) => {
      const box = rect(b);
      for (let p: Element | null = e; p && p !== document.body; p = p.parentElement) {
        const s = getComputedStyle(p);
        if (s.overflowX === "visible" && s.overflowY === "visible" && s.clipPath === "none") continue;
        const c = p.getBoundingClientRect();
        box.splice(0, 4, Math.max(box[0], c.left), Math.max(box[1], c.top), Math.min(box[2], c.right), Math.min(box[3], c.bottom));
      }
      if (box[2] - box[0] > 1 && box[3] - box[1] > 1) words.push({ text, box });
    };
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      const p = n.parentElement;
      if (!n.textContent?.trim() || !p || !seen(p) || p.closest("script, style, noscript")) continue;
      const r = document.createRange();
      r.selectNodeContents(n);
      for (const b of r.getClientRects()) add(p, `"${n.textContent.trim().slice(0, 30)}" (${name(p)})`, b);
    }
    for (const b of document.querySelectorAll("button, a[href], [role=button]")) if (seen(b)) add(b, `${name(b)} ${b.getAttribute("aria-label") ?? ""}`, b.getBoundingClientRect());
    // (A select tile shows him from the chest up, as a portrait: its hat is checked with the portraits, bramble.test.ts.)
    return [...document.querySelectorAll<HTMLCanvasElement>("canvas:not(.bs-tile canvas)")]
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
/** His hunt from this page's battle, as components/Bramble.tsx measures it: where he stands, the board, what he keeps clear of, and the words off the board. */
const hunting = (page: Page) =>
  page.evaluate(() => {
    const box = (e: Element | null | undefined) => { const b = e?.getBoundingClientRect(); return b?.width ? b : null; };
    const cv = document.querySelector(".boss-char-sprite canvas, canvas.boss-char-sprite")!.getBoundingClientRect();
    const board = box(document.querySelector(".hb-board"))!;
    const bar = document.querySelector(".boss-bar")!;
    const dock = box(document.querySelector(".boss-dock"));
    const menu = box(document.querySelector(".gm-frame > .fd-side"));
    const names = [...bar.querySelectorAll(".boss-name > :not(.boss-passive), .boss-next")].map((e) => e.getBoundingClientRect()).filter((b) => b.width > 0 && b.height > 0);
    const beside = matchMedia("(min-width: 760px)").matches && cv.bottom > board.top + board.height / 2;
    const words = [...names, ...[...document.querySelectorAll(".nav-btn, .fd-side button, .fd-side a")].map((e) => e.getBoundingClientRect())].filter((b) => b.width > 0).map((b) => [b.left, b.top, b.right, b.bottom]);
    return {
      cv: [cv.left, cv.top, cv.right, cv.bottom], board: [board.left, board.top, board.width], beside, words,
      page: { left: (menu && menu.left <= 0 ? menu.right : 0) + 6, right: document.documentElement.clientWidth - 6, top: beside ? bar.getBoundingClientRect().bottom : Math.max(bar.getBoundingClientRect().top, ...names.map((b) => b.bottom)), bottom: Math.max(board.bottom, dock && dock.top > board.top ? dock.top : 0) },
      screen: [0, 0, innerWidth, innerHeight],
    };
  });
const outlines = new Map<object, { keys: ReturnType<typeof frameKeys>; box: Rect }>();
function outline(f: Parameters<typeof frameKeys>[1]) {
  let o = outlines.get(f);
  if (!o) {
    const keys = frameKeys(BRAMBLE_WILD, { ...f, specks: undefined });
    const box: Rect = [1e6, 1e6, -1, -1];
    keys.forEach((row, y) => row.forEach((k, x) => k && ([box[0], box[1], box[2], box[3]] = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x + 1), Math.max(box[3], y + 1)])));
    outlines.set(f, (o = { keys, box }));
  }
  return o;
}
/** The hunt on every square, every 40 ms of it: what cuts the wild bear or what he covers off the board. */
function huntFaults(g: Awaited<ReturnType<typeof hunting>>): string[] {
  const k = (g.cv[2]! - g.cv[0]!) / BRAMBLE.w;
  const home = { x: g.cv[2]! - BRAMBLE.foot[0] * k, y: g.cv[1]! + BRAMBLE.foot[1] * k };
  const sq = g.board[2]! / 8;
  // (Three squares long at least: components/Bramble.tsx WILD_SQUARES.)
  const big = Math.max(k, (sq * 3) / (WILD_REACH.nose + WILD_REACH.rump));
  const out = new Map<string, number>();
  const say = (what: string, by: number) => { if (by > (out.get(what) ?? 1)) out.set(what, by); };
  for (let i = 0; i < 64; i++)
    for (let t = 0; t < HUNT.total; t += 40) {
      if (i && (t < HUNT.run || t >= HUNT.settle)) continue;
      const h = huntAt(t, home, { x: g.board[0]! + ((i % 8) + 0.5) * sq, y: g.board[1]! + (Math.floor(i / 8) + 0.5) * sq }, k, g.page, false, big);
      const a = BRAMBLE_WILD.anims[h.anim]!;
      const long = a.frames.reduce((n, f) => n + f.ms, 0);
      let left = a.loop ? (t - h.since) % long : Math.min(t - h.since, long - 1);
      const f = a.frames.find((f) => (left -= f.ms) < 0)!;
      const { keys, box } = outline(f);
      const X = (x: number) => (h.left ? h.x + (x - BRAMBLE_WILD.foot[0]) * h.k : h.x - (x - BRAMBLE_WILD.foot[0]) * h.k);
      const Y = (y: number) => h.y + (y - BRAMBLE_WILD.foot[1]) * h.k;
      const [l, r] = [Math.min(X(box[0]), X(box[2])), Math.max(X(box[0]), X(box[2]))];
      const [u, d] = [Y(box[1]), Y(box[3])];
      say(`the hunt (${h.anim}) cut by the screen`, Math.max(-l, -u, r - g.screen[2]!, d - g.screen[3]!));
      for (const [wl, wt, wr, wb] of g.words as Rect[]) {
        if (r <= wl || l >= wr || d <= wt || u >= wb) continue;
        keys.forEach((row, y) => Y(y + 1) > wt && Y(y) < wb && row.forEach((c, x) => {
          const [pl, pr] = [Math.min(X(x), X(x + 1)), Math.max(X(x), X(x + 1))];
          if (c && pr > wl && pl < wr) say(`the hunt (${h.anim}) over a word or button at ${Math.round(wl)}, ${Math.round(wt)}`, Math.min(pr - wl, wr - pl, Y(y + 1) - wt, wb - Y(y)));
        }));
      }
    }
  return [...out].map(([what, by]) => `${what}, ${by.toFixed(1)} px`);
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
      const at = found.length;
      for (const p of await places(page, BRAMBLE.w, BRAMBLE.h)) for (const f of faults(p, BRAMBLE, anims)) found.push(`${where}: ${f}`);
      for (const f of found.slice(at)) console.log(`${s.width}x${s.height} ${f}`);
    };
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=bramble");
    await bossAloneFromHome(page);
    await yourMove(page);
    await look("battle", ALL);
    for (const f of huntFaults(await hunting(page))) { found.push(f); console.log(`${s.width}x${s.height} ${f}`); }
    if (process.env.WHOLE_BATTLE) { await ctx.close(); return void expect(found).toEqual([]); }
    for (const scene of ["boss-win", "boss-win&finisher", "boss-loss", "boss-win&draw", "raid"]) {
      await page.goto(`/?scene=${scene}&boss=bramble`);
      await look(scene, ["idle", "defeat", "victory", "victoryLoop", "smug"]);
    }
    for (const q of ["boss=bramble", "boss=bramble&lost", "boss=tiger,bramble", "boss=bramble,tiger&lost", "boss=timber,tiger,bramble"]) {
      await page.goto(`/?scene=tower-floor&${q}`);
      await look(`tower ${q}`, ["idle", ...(q.includes("lost") ? ["victory", "victoryLoop"] : ["defeat"])]);
    }
    await page.goto("/boss?nolanding&debug");
    await page.getByRole("radio", { name: "Bramble", exact: true }).click();
    // (Once he has landed: he drops onto the stage from above it, and measured on the way down he's over the tiles. Dec 29.)
    await expect.poll(() => page.locator(".bs-stage").evaluate((e) => !!e.querySelector(".bs-sprite") && !e.getAnimations({ subtree: true }).some((a) => a.playState !== "finished" && Number(a.effect?.getComputedTiming().endTime) < 5000)), { timeout: 10_000 }).toBe(true);
    await look("boss select", ["idle"]);
    await ctx.close();
    expect(found).toEqual([]);
  });
}

/** His longest line, for the most room his words take. */
const LONGEST = Object.values(BRAMBLE_LINES).flatMap((l) => l ?? []).sort((a, b) => b.length - a.length)[0]!;
/** His head and hat in these frames, as pixels of his frame. */
const HEAD = /^(head|hat|ear)/;
const head = new Set(Object.values(BRAMBLE.anims).flatMap((a) => a!.frames.flatMap((f) => frameKeys(BRAMBLE, { ...f, specks: undefined, layers: f.layers.filter((l) => HEAD.test(l.part)) }).flatMap((row, y) => row.flatMap((k, x) => (k ? [y * BRAMBLE.w + x] : []))))));
for (const s of SIZES) {
  test(`Bramble's honey bubble leaves his wand and waits beside him, whole and off the board, ${s.width} x ${s.height}`, async ({ browser }) => {
    test.setTimeout(90_000);
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile });
    const page = await ctx.newPage();
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=bramble&stage=4&balloon=fakequeen");
    await bossAloneFromHome(page);
    await yourMove(page);
    const bob = page.locator('[data-bubble="bob"]');
    await expect(bob).toBeVisible({ timeout: 20_000 });
    // (On a computer his words are over his head, by the bubble. On a phone they're in his bar, over whatever is there, for as long as he says them.)
    const talks = (await page.locator(".boss-char.place-side").count()) > 0;
    if (talks) {
      await page.evaluate((l) => (window as unknown as { sayBoss: (l: string) => void }).sayBoss(l), LONGEST);
      await expect(page.locator(".place-side .bc-bubble:visible").first()).toBeVisible();
      await page.waitForTimeout(300);
    }
    if (process.env.WHOLE_STILLS) await page.screenshot({ path: `${process.env.WHOLE_STILLS}/bubble-${s.width}x${s.height}.png` });
    const [him] = await places(page, BRAMBLE.w, BRAMBLE.h);
    const [there] = await places(page, HONEY_FLY.w, HONEY_FLY.h);
    const g = await bob.evaluate((e: HTMLElement) => {
      const r = (b: DOMRect) => [b.left, b.top, b.right, b.bottom] as [number, number, number, number];
      const v = (n: string) => Number(e.style.getPropertyValue(n));
      return {
        // (From its place back to the ring, as `bm-born` moves it: shares of its own box before its scale.)
        ring: [v("--dx") * e.offsetWidth, v("--dy") * e.offsetHeight] as const,
        frame: r(e.getBoundingClientRect()),
        board: r(document.querySelector(".hb-board")!.getBoundingClientRect()),
        says: [...document.querySelectorAll(".place-side .bc-bubble")].map((b) => b.getBoundingClientRect()).filter((b) => b.width > 0).map(r),
      };
    });
    const found = new Set<string>();
    if (g.frame[2] > g.board[0] + 2 && g.frame[3] > g.board[1] + 2) found.add(`waiting: its frame is over the board by ${Math.min(g.frame[2] - g.board[0], g.frame[3] - g.board[1]).toFixed(1)} px`);
    const k = (him!.at[2] - him!.at[0]) / BRAMBLE.w;
    const onHead = (l: number, t: number, r: number, b: number) => {
      for (let y = Math.floor((t - him!.at[1]) / k); y <= (b - him!.at[1]) / k; y++)
        for (let x = Math.floor((l - him!.at[0]) / k); x <= (r - him!.at[0]) / k; x++) if (x >= 0 && x < BRAMBLE.w && head.has(y * BRAMBLE.w + (him!.turned ? BRAMBLE.w - 1 - x : x))) return true;
      return false;
    };
    const check = (what: string, ch: Character, share: number, near: boolean) => {
      const at = there!.at.map((v, i) => v + g.ring[i % 2]! * share) as Rect;
      for (const f of faults({ ...there!, at, words: near ? there!.words : [] }, ch, Object.keys(ch.anims))) found.add(`${what}: ${f}`);
      const q = (at[2] - at[0]) / ch.w;
      for (const n of pixels(ch, Object.keys(ch.anims)).keys()) {
        const [l, t] = [at[0] + (n % ch.w) * q, at[1] + Math.floor(n / ch.w) * q];
        const over = ([a, b, c, d]: Rect) => l + q > a + 0.5 && l < c - 0.5 && t + q > b + 0.5 && t < d - 0.5;
        if (over(g.board) && t + q > g.board[1] + 2) found.add(`${what}: over the board`);
        if (near && g.says.some(over)) found.add(`${what}: over his words`);
        if (near && onHead(l, t, l + q, t + q)) found.add(`${what}: over his head or hat`);
      }
    };
    check("waiting", HONEY_FLY, 0, true);
    // (Out of his breath, at the ring by his mouth, and up to its place.)
    for (let i = 0; i <= 10; i++) check("leaving his wand", HONEY_BORN, i / 10, false);
    for (const f of found) console.log(`${s.width}x${s.height} ${f}`);
    await ctx.close();
    expect([...found]).toEqual([]);
  });
}
