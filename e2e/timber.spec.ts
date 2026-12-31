import { expect, type Page } from "@playwright/test";
import { BOSS_POWERS } from "@chessroyale/core";
import { BOARD_SEL, asAdmin, bossAloneFromHome, openBossRaid, test } from "./helpers.ts";
import { phase, playQuiet, yourMove } from "./boss-battle.ts";
import { SIDE_FEEL } from "../packages/app/src/characters/side-size.ts";

/** A box on screen: left, top, right, bottom. */
type Box = [number, number, number, number];

/**
 * Timber, the beaver builder (docs/decisions/2026-11-01-timber.md), in the game for admins first (BOSS_ADMIN_FIRST): his tile
 * only on an admin's Boss raid screen; Boss alone with the test switches: the workshop strip in the boss bar (five pieces, their
 * counts, filling on the battle's clock: `?seedspeed=` runs the page's clock faster) that never moves anything; a drop
 * (`&power=scraps`: his pawn finished, dropped at the end of his first turn onto his half); and the Gnaw (the admins' trigger):
 * its banner, his teeth on the board, one of your pawns gone.
 */



/** Every frame: the power events shown, the banners' words, the strip's and the board's boxes, his teeth seen on the board. */
async function watch(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__tb = { kinds: [] as string[], banners: [] as string[], strip: [] as string[], board: [] as string[], teeth: [] as string[], plank: [] as string[] };
    const box = (el: Element | null) => {
      if (!el) return "";
      const r = el.getBoundingClientRect();
      return `${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.width)},${Math.round(r.height)}`;
    };
    const look = () => {
      const r = w.__tb;
      for (const e of w.match?.boss?.powers?.events ?? []) if (!r.kinds.includes(e.kind)) r.kinds.push(e.kind);
      for (const b of document.querySelectorAll(".fight-banner")) {
        const t = (b.textContent ?? "").replace(/\s+/g, " ").trim();
        if (t && !r.banners.includes(t)) r.banners.push(t);
      }
      const s = box(document.querySelector(".ws-strip"));
      if (s && !r.strip.includes(s)) r.strip.push(s);
      const bd = box(document.querySelector(".board-wrap"));
      if (bd && !r.board.includes(bd)) r.board.push(bd);
      for (const el of document.querySelectorAll(".tb-teeth")) if (!r.teeth.includes((el as HTMLElement).dataset.square)) r.teeth.push((el as HTMLElement).dataset.square);
      for (const el of document.querySelectorAll(".tb-plank")) if (!r.plank.includes((el as HTMLElement).dataset.square)) r.plank.push((el as HTMLElement).dataset.square);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const seen = (page: Page) => page.evaluate(() => (window as any).__tb as { kinds: string[]; banners: string[]; strip: string[]; board: string[]; teeth: string[]; plank: string[] });
const strip = (page: Page) => page.locator(".ws-strip").getAttribute("data-prog");
const pawns = (fen: string, color: "w" | "b") => fen.split(" ")[0]!.split("").filter((c) => c === (color === "w" ? "P" : "p")).length;

test.describe("Timber", () => {
  test("admins first: no tile for a player; an admin's Boss raid screen has his tile", { tag: "@phone-only" }, async ({ page }) => {
    await page.goto("/?debug&mode=raid");
    await openBossRaid(page);
    const tiles = page.getByRole("radiogroup", { name: "Bosses" });
    await expect(tiles.getByRole("radio", { name: "Folio", exact: true })).toBeVisible();
    await expect(tiles.getByRole("radio", { name: "Timber", exact: true })).toHaveCount(0);
    await asAdmin(page);
    await page.reload();
    await expect(page.getByRole("heading", { name: "Boss Battle", exact: true })).toBeVisible();
    await expect(tiles.getByRole("radio", { name: "Timber", exact: true })).toBeVisible();
  });

  test("the workshop strip fills on the clock without moving anything; his finished pawn drops on his half; the Gnaw eats a pawn", { tag: "@phone-only" }, async ({ page }) => {
    test.setTimeout(180_000);
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    // (The page's clock 15 times faster: a scrap a second.)
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=timber&power=scraps&seedspeed=15&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page);
    await watch(page);
    expect(await page.evaluate(() => (window as any).match.boss.id)).toBe("timber");
    // Five slots, their costs, the foreman; his pawn finished (the test switch).
    const slots = page.locator(".ws-strip .ws-slot");
    await expect(slots).toHaveCount(5);
    await expect(slots.locator(".ws-count")).toHaveText([/\/2$/, /\/4$/, /\/4$/, /\/6$/, /\/12$/]);
    await expect(page.locator(".ws-strip .ws-foreman canvas")).toBeVisible();
    await expect(slots.first()).toHaveClass(/done/);
    // Scraps land while you think (a scrap every scrapEverySec on the battle's clock).
    const before = await strip(page);
    await expect.poll(() => strip(page), { timeout: 10_000 }).not.toBe(before);
    // (The foreman pecks as each lands, and he's still drawn: Dec 22 to 24 his picture was gone from the first peck on.)
    await expect(page.locator(".ws-foreman canvas.ws-peck")).toBeVisible();
    expect(await page.locator(".ws-foreman canvas").evaluate((c: HTMLCanvasElement) => c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data.some((v) => v > 0))).toBe(true);
    // Your move; his move, then his pawn drops on his half: the build moment, the plank on its square, the slot back to 0.
    // (Knight to e2: it shuts the e-file, so no reply of his gives check or wins a pawn. A drop waits while you're in check, or when it
    // would put him over workshopLeadMax ahead: after knight to a3 his queen checked about 1 time in 10, Dec 24. timber.test.ts has that rule.)
    expect(await playQuiet(page, { want: ["g1e2"] })).toBe("g1e2");
    await yourMove(page);
    const w = await page.evaluate(() => (window as any).match.boss.powers.workshop);
    expect(w.drops).toBe(1);
    expect(w.last.piece).toBe("p");
    expect(["5", "6", "7"]).toContain(w.last.square[1]);
    let s = await seen(page);
    expect(s.kinds).toContain("build");
    expect(s.plank).toContain(w.last.square);
    // The Gnaw by the admins' trigger: after his next move one of your pawns is eaten.
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    await page.locator(".ult-test").click();
    await playQuiet(page, { byName: true });
    await yourMove(page);
    const after = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, gnaw: (window as any).match.boss.powers.workshop.gnaw }));
    expect(after.gnaw?.square).toBeTruthy();
    expect(pawns(after.fen, "w")).toBe(pawns(fen, "w") - 1);
    s = await seen(page);
    expect(s.kinds).toContain("gnaw");
    expect(s.banners.some((b) => /GNAW!/.test(b) && /ate a pawn/i.test(b))).toBe(true);
    expect(s.teeth).toContain(after.gnaw.square);
    // Nothing shifts: the strip and the board kept their places and sizes all along (the strip's width is its five slots').
    expect(s.strip).toHaveLength(1);
    expect(s.board).toHaveLength(1);
    expect(BOSS_POWERS.gnawScraps).toBe(8);
    expect(errors).toEqual([]);
  });
  test("the workshop strip is big: each piece is at least 70% of a board square on a phone (50% on a computer), inside the bar, clear of his name, level, bar and status", async ({ page }) => {
    test.setTimeout(180_000);
    await asAdmin(page);
    await page.goto("/?debug&pace=quick&laststand=0&brain=stockfish&boss=timber&power=scraps&mode=raid");
    await openBossRaid(page);
    await page.getByRole("main").getByRole("button", { name: /^Boss alone/ }).click();
    await yourMove(page);
    const g = await page.evaluate(() => {
      const box = (el: Element | null) => {
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { l: r.left, t: r.top, r: r.right, b: r.bottom };
      };
      const q = (s: string) => document.querySelector(s);
      const all = (s: string) => [...document.querySelectorAll(s)].map(box);
      const board = box(q(".board-wrap"));
      return {
        square: board ? (board.r - board.l) / 8 : 0,
        pieces: all(".ws-strip .ws-piece piece"),
        strip: box(q(".ws-strip")),
        bar: box(q(".boss-bar")),
        clear: [".boss-name strong", ".boss-level", ".boss-ult", ".boss-next"].flatMap((s) => all(s)),
      };
    });
    const floor = test.info().project.name === "phone" ? 0.7 : 0.5;
    const hit = (a: { l: number; t: number; r: number; b: number }, b: { l: number; t: number; r: number; b: number }) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
    expect(g.pieces).toHaveLength(5);
    for (const p of g.pieces) expect((p!.r - p!.l) / g.square).toBeGreaterThanOrEqual(floor);
    expect(g.strip!.l).toBeGreaterThanOrEqual(g.bar!.l - 0.5);
    expect(g.strip!.r).toBeLessThanOrEqual(g.bar!.r + 0.5);
    expect(g.strip!.t).toBeGreaterThanOrEqual(g.bar!.t - 0.5);
    expect(g.strip!.b).toBeLessThanOrEqual(g.bar!.b + 0.5);
    for (const c of g.clear) expect(hit(g.strip!, c!)).toBe(false);
  });
  test("on a computer his figure stands beside the board at rest (his drawing over the board's edge by at most SIDE_FEEL.over of its side, over the side menu if need be, never over the bar or off the window); his cast plays where he stands, never at the board's corner", async ({ page }) => {
    test.setTimeout(240_000);
    test.skip(test.info().project.name !== "desktop", "his figure stands beside the board on a computer only");
    await asAdmin(page);
    await page.addInitScript(() => localStorage.setItem("brc.evalBar", "0"));
    const start = (boss: string) => page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${boss}&power=scraps`).then(() => bossAloneFromHome(page));
    const box = (sel: string) =>
      page.evaluate((s) => {
        const el = document.querySelector(s);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)] as Box;
      }, sel);
    for (const size of [{ width: 1280, height: 800 }, { width: 1440, height: 900 }]) {
      await page.setViewportSize(size);
      // Folio's board at this size: the reference, every boss's board is the same box here.
      await start("folio");
      await yourMove(page);
      const folioBoard = await box(BOARD_SEL.wrap);
      // Timber, from the first move: his figure, the board, the bar and the side menu, every frame (kept only when they change).
      await start("timber");
      await yourMove(page);
      await page.evaluate(() => {
        const w = window as any;
        w.__geo = { rest: [] as number[][], cast: [] as number[][], anims: [] as string[] };
        const box = (q: string) => {
          const el = document.querySelector(q);
          if (!el) return null;
          const r = el.getBoundingClientRect();
          return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)];
        };
        const same = (a: number[][], b: number[] | null) => !!b && JSON.stringify(a[a.length - 1]) !== JSON.stringify(b);
        // (His drawn pixels, not his frame's box: the frame has room round the drawing, which may lie over the menu. Eric, Nov 4.)
        const drawn = (q: string) => {
          const c = document.querySelector<HTMLCanvasElement>(q);
          const r = c?.getBoundingClientRect();
          if (!c || !r?.width) return null;
          const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
          let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
          for (let y = 0; y < c.height; y++)
            for (let x = 0; x < c.width; x++)
              if (d[(y * c.width + x) * 4 + 3]! > 0) {
                x0 = Math.min(x0, x);
                x1 = Math.max(x1, x);
                y0 = Math.min(y0, y);
                y1 = Math.max(y1, y);
              }
          if (x1 < 0) return null;
          // (Mirrored to face the board (kits.ts placeFacing), its frame's columns run right to left.)
          if (new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0) [x0, x1] = [c.width - x1 - 1, c.width - x0 - 1];
          const sx = r.width / c.width, sy = r.height / c.height;
          return [r.left + x0 * sx, r.top + y0 * sy, r.left + (x1 + 1) * sx, r.top + (y1 + 1) * sy].map(Math.round);
        };
        const look = () => {
          const g = w.__geo;
          const rest = drawn(".boss-char.place-side .boss-char-sprite");
          if (rest && same(g.rest, rest)) g.rest.push(rest);
          const cast = box(".pm-caster");
          if (cast && same(g.cast, cast)) g.cast.push(cast);
          const anim = document.querySelector(".boss-char.place-side")?.getAttribute("data-anim");
          if (anim && g.anims.at(-1) !== anim) g.anims.push(anim);
          requestAnimationFrame(look);
        };
        requestAnimationFrame(look);
      });
      const board = await box(BOARD_SEL.wrap);
      expect(board).toEqual(folioBoard);
      const bar = await box(".boss-bar");
      // The Gnaw by the admins' trigger; his teeth and cast come on his turn after the warning.
      await page.locator(".ult-test").click();
      await playQuiet(page, { byName: true });
      await yourMove(page);
      const geo = await page.evaluate(() => (window as any).__geo as { rest: Box[]; cast: Box[]; anims: string[] });
      const hit = (a: Box, b: Box | null) => !!b && a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
      expect(geo.rest.length).toBeGreaterThan(0);
      // (Eric's Nov 4 rule: over the board's left edge by at most SIDE_FEEL.over of its side, over the side menu is fine (it lets
      // every tap through), never cut off by the window, never over the bar.)
      const side = board![2] - board![0];
      for (const r of geo.rest) {
        expect(r[2] - board![0], `rest ${r} over the board ${board} by at most ${SIDE_FEEL.over} of its side`).toBeLessThanOrEqual(side * SIDE_FEEL.over + 1);
        expect(hit(r, bar), `rest ${r} over the bar ${bar}`).toBe(false);
        expect(r[0], `rest ${r} whole in the window`).toBeGreaterThanOrEqual(0);
      }
      // (On a computer every boss casts where it stands, by the board's bottom-left corner, never at its top-left: Eric, Nov 4.)
      expect(geo.cast, "no cast at the board's corner").toEqual([]);
      expect(geo.anims, "his Gnaw's cast where he stands").toContain("gnaw");
    }
  });

  test("a small window's bar (Dec 22): Timber's workshop, Dash's Tick and Grex's rockets inside it, clear of his bars, the move and the status", async ({ page }) => {
    test.setTimeout(180_000);
    test.skip(test.info().project.name !== "desktop", "a computer's bar");
    await asAdmin(page);
    for (const [boss, power, sel] of [["timber", "scraps", ".ws-strip"], ["dash", "clockslap", ".tk-tally"], ["grex", "candle", ".pw-pips"]] as const) {
      await page.setViewportSize({ width: 1366, height: 768 });
      await page.goto(`/?debug&clock=60&laststand=0&brain=stockfish&boss=${boss}&power=${power}`);
      await bossAloneFromHome(page);
      await yourMove(page);
      // (Grex fires his candle after your 2nd move.)
      for (let i = 0; i < 2 && boss === "grex"; i++) {
        await playQuiet(page);
        await yourMove(page, { timeout: 60_000 });
      }
      await expect(page.locator(`.boss-bar ${sel}`)).toBeVisible({ timeout: 10_000 });
      for (const [width, height] of [[900, 600], [1024, 700], [1100, 700], [1100, 800], [1150, 768], [1207, 800], [1366, 768]] as const) {
        await page.setViewportSize({ width, height });
        await page.waitForTimeout(300);
        const got = await page.evaluate((s) => {
          const bar = document.querySelector<HTMLElement>(".boss-bar")!;
          const box = (e: Element, words: boolean) => {
            const g = document.createRange();
            g.selectNodeContents(e);
            const r = (words ? g : e).getBoundingClientRect();
            const k = words ? 2 : 0;
            return { l: r.left, t: r.top + k, r: r.right, b: r.bottom - k };
          };
          const own = box(bar.querySelector(s)!, false);
          const b = box(bar, false);
          const over = [".boss-name strong", ".lv-text", ".boss-move", ".boss-next", ".rage-meter"].filter((q) =>
            [...bar.querySelectorAll(q)].some((e) => {
              const o = box(e, q !== ".rage-meter");
              return own.l < o.r - 0.5 && own.r > o.l + 0.5 && own.t < o.b - 0.5 && own.b > o.t + 0.5;
            }),
          );
          return { over, inside: own.l >= b.l && own.t >= b.t && own.r <= b.r && own.b <= b.b };
        }, sel);
        expect(got, `${boss}, ${width} x ${height}`).toEqual({ over: [], inside: true });
        // (24 rockets wide enough to count: 20 px in all on the narrowest bar before Dec 22.)
        if (boss === "grex") expect((await page.locator(".boss-bar .pw-pips").boundingBox())!.width, `${width} x ${height}: the row of rockets`).toBeGreaterThanOrEqual(130);
      }
    }
  });
});
