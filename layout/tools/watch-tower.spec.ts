import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { playQuiet } from "../../e2e/boss-battle.ts";
import { TOWER_BANTER } from "../../packages/app/src/characters/tower-banter.ts";
import { tail } from "./watch-tail.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";

/**
 * Battle Tower floors of two and three at every size: where each figure's drawing stands against the board, the side menu and the window,
 * with each boss in front in turn; and, where the bosses talk to each other (PR #1618), their longest lines, whole in their bubbles.
 * STILLS_OUT, STILLS_SIZES, STILLS_THEME; WATCH_FLOORS="clown+tiger,alfil+hopper+pig" picks the floors.
 * WATCH_SHARP=1 keeps the phone's own sharpness, to see whether a letter's edge is cut.
 * WATCH_NAMES="Boingo the Clown|Puddles" measures those names in the bar instead.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const ONLY = process.env.STILLS_SIZES?.split(",");
const FLOORS = (process.env.WATCH_FLOORS ?? "clown+tiger,alfil+hopper+pig,grex+smudgy+clown").split(",").map((f) => f.split("+"));
const A_MOVE = { wait: { settle: false }, from: "runner", want: ["e2e4", "d2d4", "g1f3", "b1c3", "e2e3", "d2d3", "c2c3", "h2h3", "a2a3"], timeout: 45_000 } as const;

/** Every exchange these bosses have but the one with the longest first line, so that one is said. */
function allBut(bosses: readonly string[], nth: number) {
  const all: { id: string; long: number }[] = [];
  for (const a of bosses) for (const b of bosses) if (a !== b) (TOWER_BANTER[a]?.[b] ?? []).forEach((l, i) => (TOWER_BANTER[b]?.[a] ?? []).forEach((k, j) => all.push({ id: `${a}>${b}:${i}/${j}`, long: l.length + k.length / 100 })));
  all.sort((x, y) => y.long - x.long);
  const first = [...new Set(all.map((x) => x.id.split("/")[0]))][nth];
  const keep = all.find((x) => x.id.startsWith(`${first}/`))!.id;
  return all.map((x) => x.id).filter((x) => x !== keep);
}

/** Each figure's painted pixels on the screen, and how far they pass the board's near edge, the side menu and the window. */
const figures = (page: Page) =>
  page.evaluate(() => {
    const R = (e: Element | null | undefined) => e?.getBoundingClientRect();
    const board = R(document.querySelector(".board-wrap"))!;
    const menu = R(document.querySelector(".gm-frame > .fd-side, .fd-side"));
    const out: Record<string, unknown>[] = [];
    for (const c of document.querySelectorAll<HTMLCanvasElement>(".tw-side canvas, .god-king canvas, .tw-bar canvas")) {
      const q = c.getBoundingClientRect();
      if (!q.width || !c.width) continue;
      const g = c.getContext("2d");
      if (!g) continue;
      const d = g.getImageData(0, 0, c.width, c.height).data;
      let [l, t, r, b] = [c.width, c.height, -1, -1];
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) (l = Math.min(l, x)), (r = Math.max(r, x)), (t = Math.min(t, y)), (b = Math.max(b, y));
      if (r < 0) continue;
      const k = q.width / c.width;
      const flip = new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0;
      const [x0, x1] = flip ? [q.right - (r + 1) * k, q.right - l * k] : [q.left + l * k, q.left + (r + 1) * k];
      const [y0, y1] = [q.top + t * k, q.top + (b + 1) * k];
      const n = Math.round;
      out.push({
        who: `${c.closest("[data-boss]")?.getAttribute("data-boss") ?? "god-king"}${c.closest(".tg-pump-slot") ? " pump" : ""}`,
        where: c.closest(".tw-bar") ? "bar" : "side",
        front: !!c.closest(".tw-to-move"),
        box: [n(x0), n(y0), n(x1 - x0), n(y1 - y0)],
        overBoard: y1 > board.top && y0 < board.bottom && x1 > board.left && x0 < board.right ? n(Math.min(x1 - board.left, board.right - x0)) : 0,
        square: n(board.width / 8),
        overMenu: menu?.width && menu.right < innerWidth / 2 ? Math.max(0, n(menu.right - x0)) : 0,
        pastWindow: Math.max(0, n(-x0), n(x1 - innerWidth), n(y1 - innerHeight)),
      });
    }
    return { board: [board.x, board.y, board.width, board.height].map(Math.round), figures: out };
  });

/** The bubble that's up: its words, and everything that cuts it. */
const bubble = (page: Page) =>
  page.evaluate(() => {
    const b = [...document.querySelectorAll<HTMLElement>(".tw-side .bc-bubble[aria-label], .tw-bar .bc-bubble[aria-label]")].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
    if (!b) return null;
    const r = b.getBoundingClientRect();
    const cut: string[] = r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight ? ["the window"] : [];
    for (let e = b.parentElement; e && !e.classList.contains("screen"); e = e.parentElement) {
      const cs = getComputedStyle(e);
      const a = e.getBoundingClientRect();
      if ((cs.overflowX !== "visible" || cs.overflowY !== "visible") && (r.left < a.left - 0.5 || r.right > a.right + 0.5 || r.top < a.top - 0.5 || r.bottom > a.bottom + 0.5)) cut.push(e.className);
    }
    const w = b.querySelector<HTMLElement>(".speech-clip");
    if (w && w.scrollHeight > w.clientHeight + 1) cut.push("its own rows");
    if (w && w.scrollWidth > w.clientWidth + 1) cut.push("its own width");
    // How much of its words' room the figures drawn over it hide (a boss in front of the one speaking), in percent, and whose.
    const tr = (w ?? b).getBoundingClientRect();
    const z = Number(b.closest<HTMLElement>(".tw-side-fig")?.style.zIndex || 0);
    const over: Record<string, number> = {};
    for (const c of document.querySelectorAll<HTMLCanvasElement>(".tw-side canvas")) {
      const slot = c.closest<HTMLElement>(".tw-side-fig");
      if (!slot || slot.contains(b) || Number(slot.style.zIndex || 0) <= z) continue;
      const q = c.getBoundingClientRect();
      const g = q.width && c.width ? c.getContext("2d") : null;
      if (!g) continue;
      const d = g.getImageData(0, 0, c.width, c.height).data;
      const flip = new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0;
      let [hit, all] = [0, 0];
      for (let y = tr.top; y < tr.bottom; y += 2)
        for (let x = tr.left; x < tr.right; x += 2) {
          all++;
          const u = ((flip ? q.right - x : x - q.left) / q.width) * c.width;
          const t = ((y - q.top) / q.height) * c.height;
          if (u >= 0 && t >= 0 && u < c.width && t < c.height && d[(Math.floor(t) * c.width + Math.floor(u)) * 4 + 3]! > 40) hit++;
        }
      if (hit) over[slot.dataset.boss ?? "?"] = Math.round((hit / all) * 100);
    }
    return { over, who: b.closest("[data-boss]")?.getAttribute("data-boss") ?? "?", text: b.getAttribute("aria-label")!, cut, font: getComputedStyle(b).fontSize, box: [r.x, r.y, r.width, r.height].map(Math.round), typed: (w?.textContent ?? "").length };
  });

/** The bubble over its line's time: each place it had (and when, in ms), and how much of each other boss's figure it lay over, in percent. */
const still = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ places: number[][]; hides: Record<string, number> }>((done) => {
        const t0 = performance.now();
        const places: number[][] = [];
        const hides: Record<string, number> = {};
        const look = () => {
          const t = performance.now() - t0;
          const b = [...document.querySelectorAll<HTMLElement>(".tw-side .bc-bubble[aria-label]")].find((e) => e.getClientRects().length && getComputedStyle(e).visibility !== "hidden");
          if (!b || t > 4500) return done({ places, hides });
          const r = b.getBoundingClientRect();
          const now = [r.x, r.y, r.width, r.height].map(Math.round);
          if (now.some((x, i) => x !== places.at(-1)?.[i + 1])) places.push([Math.round(t), ...now]);
          if (places.length && t < 3000 && Math.floor(t / 300) !== Math.floor((t - 17) / 300))
            for (const c of document.querySelectorAll<HTMLCanvasElement>(".tw-side canvas")) {
              const slot = c.closest<HTMLElement>("[data-boss]");
              const q = c.getBoundingClientRect();
              const g = slot && !slot.contains(b) && q.width && c.width ? c.getContext("2d") : null;
              if (!g) continue;
              const d = g.getImageData(0, 0, c.width, c.height).data;
              const flip = new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0;
              let [hit, all] = [0, 0];
              for (let y = 0; y < c.height; y += 2) for (let x = 0; x < c.width; x += 2) {
                if (d[(y * c.width + x) * 4 + 3]! <= 40) continue;
                all++;
                const px = flip ? q.right - (x / c.width) * q.width : q.left + (x / c.width) * q.width, py = q.top + (y / c.height) * q.height;
                if (px > r.left && px < r.right && py > r.top && py < r.bottom) hit++;
              }
              const id = slot!.dataset.boss!;
              if (hit) hides[id] = Math.max(hides[id] ?? 0, Math.round((hit / all) * 100));
            }
          requestAnimationFrame(look);
        };
        look();
      }),
  );

for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const bosses of FLOORS)
    test(`tower ${bosses.join("+")} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(process.env.WATCH_TALK ? 330_000 : 170_000);
      const name = `tw-${bosses.join("-")}`;
      const page = await (await viewportContext(browser, v)).newPage();
      // (At 900 × 700 the town's chat covers the clerk, an older problem in the list: a wider window until he has been tapped.)
      if (v.id.startsWith("small-window")) await page.setViewportSize({ width: 1366, height: 768 });
      const n = bosses.length === 2 ? 2 : 4;
      const met = n === 2 ? [["moo"], bosses] : [["moo"], ["gardener", "folio"], ["bigboy", "sawyer"], bosses];
      await page.goto("/town?debug&pace=quick&sky=day");
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
      const user = await page.evaluate(async () => {
        await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
        return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string;
      });
      await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", n, JSON.stringify({ floors: met, deck: [], decks: 1 }), user);
      const remember = (nth: number) => page.evaluate(([floor, said]) => localStorage.setItem("brc.tower.banter.solo", JSON.stringify({ floor, said })), [n, allBut(bosses, nth)] as const);
      await remember(0);
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
      await card.getByRole("button", { name: "Go in" }).click();
      const room = page.locator("canvas.town-shop-canvas");
      await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
      const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
      await expect(async () => {
        if (await clerk.isVisible()) return;
        const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
        const cv = xy && (await room.boundingBox());
        expect(cv, "the clerk on screen").toBeTruthy();
        await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
        await expect(clerk).toBeVisible({ timeout: 5000 });
      }).toPass({ timeout: 25_000 });
      await clerk.getByRole("button", { name: `Continue: floor ${n}` }).click();
      // (WATCH_SHRINK=early: the window made small as you walk to the elevator, with a picture of where that leaves you.)
      const shrink = () => page.setViewportSize({ width: v.width, height: v.height });
      if (process.env.WATCH_SHRINK) {
        await shrink();
        for (const t of [2, 12, 30]) await page.waitForTimeout(t * 1000), await page.screenshot({ path: `${OUT}/${name}-shrunk${t}--${v.id}.png`, scale: process.env.WATCH_SHARP ? "device" : "css" }), console.log("shrunk", t, await page.evaluate(() => [(window as any).match?.phase?.kind ?? null, document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-part") ?? null, document.querySelector("canvas.town-shop-canvas")?.getAttribute("data-you") ?? null]));
        return;
      }
      const inPlay = (count = 0) => expect.poll(() => page.evaluate((k) => { const m = (window as any).match; return m?.phase?.kind === "play" && (m.boss?.side?.bosses?.length ?? 0) === k[0] && m.boss.crowdMoves >= k[1]!; }, [bosses.length, count]), { timeout: 60_000 }).toBe(true);
      await inPlay();
      if (v.id.startsWith("small-window")) await shrink();
      // (WATCH_TAIL=1: a one-row and a two-row line in the open card, and whether the box's tail stays inside its height.)
      if (process.env.WATCH_TAIL) {
        const out: unknown[] = [];
        for (const [i, line] of ["Check!", "Mind the flower beds.", "Check! Bussin. Is that the word? Yes it is."].entries()) { await page.waitForTimeout(2500); await page.evaluate((t) => (window as any).sayBoss?.(t), line); await page.waitForTimeout(1600); out.push(await tail(page)); await page.screenshot({ path: `${OUT}/${name}-tail${i}--${v.id}.png`, scale: "device" }); }
        writeFileSync(`${OUT}/tail--${name}--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close(); return;
      }
      // (WATCH_NAMES="Boingo the Clown|Puddles": each name put into the open card, and how many px of it are cut.)
      if (process.env.WATCH_NAMES) {
        const cut = await page.evaluate((names) => { const e = [...document.querySelectorAll<HTMLElement>(".tw-bcard:not([aria-hidden=true]) .boss-name strong")].find((x) => x.getClientRects().length); if (!e) return null; const was = e.textContent, o: Record<string, number[]> = {}; for (const n of [was!, ...names]) { e.textContent = n; o[n] = [e.scrollWidth - e.clientWidth, e.clientWidth]; } e.textContent = was; return { was, next: document.querySelector<HTMLElement>(".tw-bcard:not([aria-hidden=true]) .boss-next")?.innerText, o }; }, process.env.WATCH_NAMES.split("|"));
        // (The names really there, each with its own fit: how much is cut, in parts of a pixel, and its text's size.)
        const real = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>(".tw-bcard .boss-name strong")].filter((x) => x.getClientRects().length).map((e) => { const r = document.createRange(); r.selectNodeContents(e); return { name: e.textContent, open: !e.closest("[aria-hidden=true]"), cut: Math.round((r.getBoundingClientRect().width - e.getBoundingClientRect().width) * 10) / 10, font: getComputedStyle(e).fontSize, next: Math.round(e.closest(".boss-main")?.querySelector(".boss-next")?.getBoundingClientRect().height ?? 0) }; }));
        writeFileSync(`${OUT}/real-${name}--${v.id}.json`, JSON.stringify(real));
        await page.screenshot({ path: `${OUT}/${name}-names--${v.id}.png` }); writeFileSync(`${OUT}/names-${name}--${v.id}.json`, JSON.stringify(cut, null, 1)); await page.context().close(); return;
      }
      const said: unknown[] = [];
      const hear = async (tag: string, want: number, ms: number) => {
        const end = Date.now() + ms;
        let last = "";
        let at = 0;
        // (Both have spoken and it has been quiet a while: done.)
        const over = () => new Set(said.map((x) => (x as { who?: string } | null)?.who)).size > 1 && Date.now() - at > 5500;
        for (let got = 0; got < want && Date.now() < end && !over(); await page.waitForTimeout(150)) {
          const b = await bubble(page);
          if (!b || b.text === last) continue;
          last = b.text;
          at = Date.now();
          await page.waitForTimeout(500);
          const up = await bubble(page);
          await page.screenshot({ path: `${OUT}/${name}-${tag}${++got}--${v.id}.png`, scale: process.env.WATCH_SHARP ? "device" : "css" });
          said.push({ ...up, ...(await still(page)) });
        }
      };
      // (WATCH_QUIET: the figures alone, no waiting for their words.)
      if (!process.env.WATCH_QUIET) await hear("line", 4, 17_000);
      // (WATCH_TALK=<moves>: play on, and take every line said meanwhile, with the places its box had.)
      if (process.env.WATCH_TALK) {
        for (let i = 0; i < Number(process.env.WATCH_TALK); i++) {
          await playQuiet(page, A_MOVE).catch(() => undefined);
          await hear(`talk${i}-`, 3, 9000);
          await inPlay(i + 1);
        }
        writeFileSync(`${OUT}/${name}--${v.id}.json`, JSON.stringify({ size: v.id, said, at: {} }, null, 1));
        return;
      }
      const at: Record<string, unknown> = {};
      for (let i = 0; i < bosses.length; i++) {
        await page.waitForTimeout(900);
        const f = await figures(page);
        const front = await page.evaluate(() => { const s = (window as any).match.boss.side; return s.bosses[s.toMove].id as string; });
        at[front] = f;
        await page.screenshot({ path: `${OUT}/${name}-front${i + 1}--${v.id}.png`, scale: process.env.WATCH_SHARP ? "device" : "css" });
        if (i === bosses.length - 1) break;
        await playQuiet(page, A_MOVE);
        await inPlay(i + 1);
      }
      writeFileSync(`${OUT}/${name}--${v.id}.json`, JSON.stringify({ size: v.id, said, at }, null, 1));
      await page.context().close();
    });
