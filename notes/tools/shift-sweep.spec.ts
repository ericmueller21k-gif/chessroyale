// The shift audit's sweep (Dec 11). Copy to e2e/zz-shift-sweep.spec.ts (untracked), then: E2E_PREBUILT=1 SWEEP_OUT=<dir> [SWEEP_SIZES=phone,...] [SWEEP_TOWER=1] [SWEEP_DUMP=1] npx playwright test e2e/zz-shift-sweep.spec.ts --project phone --fully-parallel --workers 3; python3 notes/tools/shift-sweep-cross.py <dir>.
// THROWAWAY (shift audit, Dec 11): not part of the PR. Records every container's box every 100 ms through a game's moments at every key
// size, and writes what moved to $SWEEP_OUT/<screen>-<size>.json.
import { expect, type Browser, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { mkdirSync, writeFileSync } from "node:fs";
import { KEY_SIZES } from "../scripts/key-sizes.mjs";
import { bossAloneFromHome, named, pickMove, soloFromHome, submitMove, tapInTown, test } from "./helpers.ts";

test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
const OUT = process.env.SWEEP_OUT || "/tmp/sweep";
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.SWEEP_SIZES ? process.env.SWEEP_SIZES.split(",") : null;
const SIZES = KEY_SIZES.filter((s) => !ONLY || ONLY.includes(s.name));

/** Installed in the page: the sampler. `__shift.seg(name)` starts a segment (a screen), `__shift.at(moment)` names the moment. */
function sampler() {
  const w = window as any;
  if (w.__shift) return;
  const SKIP = new Set(["SCRIPT", "STYLE", "LINK", "META", "HEAD", "TITLE", "PIECE", "SQUARE", "BR", "path", "line", "g", "circle", "rect", "polygon", "use", "defs", "stop", "linearGradient"]);
  const ids = new WeakMap<Element, any>();
  let recs: any[] = [];
  let seg = "start";
  let moment = "start";
  const segs: any[] = [];
  const pathOf = (el: Element) => {
    const parts: string[] = [];
    let e: Element | null = el;
    for (let i = 0; e && e !== document.body && i < 7; i++, e = e.parentElement) {
      const cls = [...e.classList].slice(0, 2).join(".");
      parts.unshift(e.tagName.toLowerCase() + (cls ? "." + cls : ""));
    }
    return parts.join(" > ");
  };
  const tick = () => {
    const all = document.body.querySelectorAll("*");
    for (const el of all) {
      if (SKIP.has(el.tagName) || el.closest(".hb-board, .hb-shapes, .hb-coords, .hb-files, .hb-ranks, svg *")) continue;
      const r = el.getBoundingClientRect();
      if (r.width * r.height < 150) continue;
      if (!(el as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true })) continue;
      let rec = ids.get(el);
      const box = [r.left, r.top, r.width, r.height].map((v) => Math.round(v * 10) / 10);
      if (!rec || rec.seg !== seg) {
        rec = { seg, path: pathOf(el), boxes: [{ box, moment }], el: new WeakRef(el), anim: false, n: 0 };
        ids.set(el, rec);
        recs.push(rec);
      }
      rec.n++;
      const last = rec.boxes[rec.boxes.length - 1].box;
      if (box.some((v: number, i: number) => Math.abs(v - last[i]) > 1)) {
        if (rec.boxes.length < 8) rec.boxes.push({ box, moment });
        else rec.more = (rec.more ?? 0) + 1;
        if ((el as HTMLElement).getAnimations?.().length) rec.anim = true;
      }
    }
    const se = document.scrollingElement!;
    if (se.scrollTop || se.scrollLeft) w.__shift.scrolled = Math.max(w.__shift.scrolled ?? 0, se.scrollTop + se.scrollLeft);
  };
  const close = () => {
    const moved = recs
      .filter((r) => r.boxes.length > 1)
      .map((r) => {
        const el = r.el.deref();
        const parent = el?.parentElement ? ids.get(el.parentElement) : null;
        return { path: r.path, boxes: r.boxes, more: r.more ?? 0, anim: r.anim, n: r.n, parentMoved: !!parent && parent.seg === r.seg && parent.boxes.length > 1 };
      });
    segs.push({ seg, moved, scrolled: w.__shift.scrolled ?? 0, count: recs.length });
    recs = [];
    w.__shift.scrolled = 0;
  };
  w.__shift = {
    seg: (name: string) => {
      close();
      seg = name;
      moment = name;
    },
    at: (m: string) => (moment = m),
    done: () => (close(), segs),
  };
  setInterval(tick, 100);
}

async function ctx(browser: Browser, s: (typeof KEY_SIZES)[number]) {
  const c = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
  const page = await c.newPage();
  return page;
}
const SHOTS = (process.env.SWEEP_SHOTS ?? "").split(",").filter(Boolean);
const taken = new Set<string>();
/** A still of the whole screen, once per name, when SWEEP_SHOTS names this screen--size. */
async function shot(p: Page, key: string, name: string) {
  if (!SHOTS.includes(key) || taken.has(`${key}-${name}`)) return;
  taken.add(`${key}-${name}`);
  mkdirSync(`${OUT}/shots`, { recursive: true });
  await p.screenshot({ path: `${OUT}/shots/${key.replace(/ /g, "_")}--${name}.png` }).catch(() => {});
}
const seg = (p: Page, n: string) => p.evaluate((n) => (window as any).__shift?.seg(n), n).catch(() => {});
const at = (p: Page, m: string) => p.evaluate((m) => (window as any).__shift?.at(m), m).catch(() => {});
/** The screen's containers now (SWEEP_DUMP): the frame's, the screen's and the board area's children, each with its box. */
async function dump(p: Page, screen: string, size: string) {
  if (!process.env.SWEEP_DUMP) return;
  const rows = await p.evaluate(() =>
    [...document.querySelectorAll(".gm-frame > *, .gm-main > *, .screen > *, .screen > .board-area > *, .board-row > .board-wrap > *, .fd-home-main > *, .fd-home-main > * > *, .gm-frame > .fd-side")]
      .filter((e) => (e as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true }))
      .map((e) => {
        const r = e.getBoundingClientRect();
        return { sel: e.tagName.toLowerCase() + "." + [...e.classList].join("."), parent: e.parentElement ? [...e.parentElement.classList].slice(0, 2).join(".") : "", box: [r.left, r.top, r.width, r.height].map(Math.round) };
      })
      .filter((x) => x.box[2] * x.box[3] > 300),
  );
  writeFileSync(`${OUT}/dump-${screen}--${size.replace(/ /g, "_")}.json`, JSON.stringify({ w: p.viewportSize(), rows }, null, 1));
}
async function save(p: Page, screen: string, size: string) {
  await dump(p, screen, size);
  const segs = await p.evaluate(() => (window as any).__shift.done());
  writeFileSync(`${OUT}/${screen}--${size.replace(/ /g, "_")}.json`, JSON.stringify(segs, null, 1));
}
async function start(p: Page) {
  await p.evaluate(sampler);
}

for (const s of SIZES) {
  test(`home and queue @ ${s.name}`, async ({ browser }) => {
    test.setTimeout(180_000);
    const page = await ctx(browser, s);
    await named(page, "Sweep");
    await page.goto("/?nolanding");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
    await start(page);
    await seg(page, "home");
    await page.waitForTimeout(2500);
    await dump(page, "homescreen", s.name);
    const modes = page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio");
    for (let i = 0; i < (await modes.count()); i++) {
      const name = (await modes.nth(i).getAttribute("aria-label")) ?? (await modes.nth(i).innerText()).split("\n")[0];
      await at(page, `mode:${name}`);
      await modes.nth(i).click();
      await page.waitForTimeout(800);
    }
    const mm = page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio");
    for (let i = 0; i < (await mm.count()); i++) {
      await at(page, `matchmaking:${i}`);
      await mm.nth(i).click().catch(() => {});
      await page.waitForTimeout(800);
    }
    // The queue: 50 v 50 online.
    await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
    await mm.first().click().catch(() => {});
    await seg(page, "queue");
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    await page.waitForTimeout(4000);
    await save(page, "home", s.name);
    await page.context().close();
  });

  test(`50 v 50 with bots @ ${s.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await ctx(browser, s);
    await named(page, "Sweep");
    await page.goto("/?nolanding&debug");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
    await start(page);
    await soloFromHome(page);
    await seg(page, "match");
    await playCrowd(page, 7, 150_000, `crowd--${s.name}`);
    await save(page, "crowd", s.name);
    await page.context().close();
  });

  test(`Boss alone @ ${s.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await ctx(browser, s);
    await named(page, "Sweep");
    await page.goto("/?nolanding&debug&pace=quick&clock=60");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible({ timeout: 30_000 });
    await start(page);
    await bossAloneFromHome(page);
    await seg(page, "boss");
    await playCrowd(page, 8, 150_000);
    await save(page, "boss", s.name);
    await page.context().close();
  });

  test(`Squads pairs @ ${s.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await ctx(browser, s);
    await named(page, "Tess");
    await page.goto(`/squads/test/pairs?nolanding&debug&clock=90,0,3,0`);
    await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
    await start(page);
    await page.getByRole("button", { name: "Skip votes" }).click();
    await expect.poll(() => page.evaluate(() => (window as any).squads?.lobby?.phase ?? null), { timeout: 30_000 }).toBe("bracket");
    await seg(page, "squads");
    const end = Date.now() + 80_000;
    let last = "";
    let n = 0;
    while (Date.now() < end) {
      const d = await page.evaluate(() => {
        const s = (window as any).squads;
        const m = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
        const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
        return d ? { key: `${m.key}/${m.current.seq}`, fen: m.boards[d.board].fen as string, role: d.role as string } : null;
      });
      if (!d && n > 0) await shot(page, `squads--${s.name}`, "no-duty");
      if (d && d.key !== last) {
        last = d.key;
        await at(page, `duty ${++n} ${d.role}`);
        await page.waitForTimeout(1500);
        await shot(page, `squads--${s.name}`, `duty-${n}`);
        try {
          await tapMoveBoard(page, pickMove(d.fen));
        } catch {}
      }
      await page.waitForTimeout(500);
    }
    await save(page, "squads", s.name);
    await page.context().close();
  });

  test(`1 v 1 @ ${s.name}`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = await ctx(browser, s);
    const other = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
    await named(page, "Sweep");
    await named(other, "Other");
    const pool = `sw${Math.random().toString(36).slice(2, 9)}`;
    await page.goto(`/1v1?nolanding&debug&pool=${pool}`);
    await start(page);
    await seg(page, "search");
    await expect(page.locator(".dv-search")).toContainText("Finding opponent…", { timeout: 30_000 });
    await page.waitForTimeout(1500);
    await other.goto(`/1v1?nolanding&debug&pool=${pool}`);
    await expect.poll(() => page.evaluate(() => (window as any).duel?.snapshot()?.phase ?? null), { timeout: 30_000 }).toMatch(/vote|overlay|play/);
    await seg(page, "duel");
    await page.waitForTimeout(800);
    await shot(page, `duel--${s.name}`, "vote");
    for (const p of [page, other]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 30_000 });
    for (let ply = 0; ply < 10; ply++) {
      const moves: string[] = await page.evaluate(() => (window as any).duel.snapshot().moves);
      const c = new Chess();
      for (const m of moves) c.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
      const mover = (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) === c.turn() ? page : other;
      await at(page, `ply ${ply}`);
      if (ply < 3) await shot(page, `duel--${s.name}`, `ply-${ply}`);
      await duelTap(mover, pickMove(c.fen()));
      await expect.poll(() => page.evaluate(() => (window as any).duel.snapshot().moves.length), { timeout: 15_000 }).toBe(moves.length + 1);
      await page.waitForTimeout(700);
    }
    await at(page, "menu open");
    await page.getByRole("button", { name: "Match options" }).click();
    await page.waitForTimeout(600);
    await at(page, "menu closed");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(800);
    await save(page, "duel", s.name);
    await page.context().close();
    await other.context().close();
  });
}

const room = (page: Page) => page.locator("canvas.town-shop-canvas");
async function tapClerk(page: Page) {
  const card = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await card.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room(page).boundingBox());
    expect(xy && cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy!.x, cv!.y + xy!.y);
    await expect(card).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  return card;
}
if (process.env.SWEEP_TOWER)
  for (const s of SIZES)
    test(`Tower floor @ ${s.name}`, async ({ browser }) => {
      test.setTimeout(300_000);
      const page = await ctx(browser, s);
      await named(page, "Sweep");
      await page.goto(`/town?debug&pace=quick&sky=day`);
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
      await card.getByRole("button", { name: "Go in" }).click();
      await expect(room(page)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
      const clerk = await tapClerk(page);
      await start(page);
      await clerk.getByRole("button", { name: "Start", exact: true }).click();
      await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind === "play" && location.pathname === "/tower"), { timeout: 120_000 }).toBe(true);
      await seg(page, "tower");
      await playCrowd(page, 7, 150_000);
      await save(page, "tower", s.name);
      await page.context().close();
    });

/** A crowd or boss match: your moves while it's your turn, `n` of them, the gear opened and closed once along the way. */
async function playCrowd(page: Page, n: number, ms: number, key = "") {
  const end = Date.now() + ms;
  let played = 0;
  let lastFen = "";
  let menu = false;
  while (played < n && Date.now() < end) {
    const s = await page.evaluate(() => {
      const m = (window as any).match;
      if (!m || m.phase.kind !== "play") return { kind: m?.phase?.kind ?? null };
      return { kind: "play", fen: m.phase.board.fen as string, allowed: (m.runner.crowdAllowed?.() ?? null) as string[] | null };
    });
    if (s.kind === "play" && s.fen && s.fen !== lastFen) {
      lastFen = s.fen;
      await at(page, `move ${played + 1}`);
      await page.waitForTimeout(1200);
      try {
        await submitMove(page, pickMove(s.fen, { allowed: s.allowed }), s.fen);
        played++;
      } catch {}
      if (played === 3 && !menu) {
        menu = true;
        await at(page, "menu open");
        await page.getByRole("button", { name: "Match options" }).first().click().catch(() => {});
        await page.waitForTimeout(700);
        await at(page, "menu closed");
        await page.keyboard.press("Escape");
        await page.waitForTimeout(700);
      }
    } else if (s.kind !== "play") {
      await at(page, `phase ${s.kind}`);
      if (s.kind === "vote" || s.kind === "watching") await shot(page, key, s.kind);
    }
    await page.waitForTimeout(400);
  }
  await page.waitForTimeout(1500);
}

async function tapMoveBoard(page: Page, uci: string) {
  const box = (await page.locator(".board-area .hb-board").first().boundingBox())!;
  const black = await page.locator(".board-area .hb").first().evaluate((el) => el.classList.contains("orientation-black"));
  const pt = (sq: string) => {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    const x = black ? 7 - f : f;
    const y = black ? r : 7 - r;
    return { x: box.x + (x + 0.5) * (box.width / 8), y: box.y + (y + 0.5) * (box.height / 8) };
  };
  const a = pt(uci.slice(0, 2));
  const b = pt(uci.slice(2, 4));
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
}

async function duelTap(page: Page, uci: string) {
  const box = (await page.locator(".board-area .hb-board").first().boundingBox())!;
  const white = (await page.locator(".dv-strip.dv-you").getAttribute("data-side")) === "w";
  const pt = (sq: string) => {
    const f = sq.charCodeAt(0) - 97;
    const r = Number(sq[1]) - 1;
    const col = white ? f : 7 - f;
    const row = white ? 7 - r : r;
    return { x: box.x + ((col + 0.5) * box.width) / 8, y: box.y + ((row + 0.5) * box.height) / 8 };
  };
  const a = pt(uci.slice(0, 2));
  const b = pt(uci.slice(2, 4));
  await page.mouse.click(a.x, a.y);
  await page.mouse.click(b.x, b.y);
}
