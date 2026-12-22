import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";

/**
 * Every champion's preview in the shop, signed in with friends and chat showing: each of the six moves played, every frame of his canvas and of the effects over it (`.ct-fx`) measured against
 * his stage, a sheet of stage pictures as he strikes and plays a move, the Last Stand at its highest, and Close tapped. FX_WHO=ninja,reina for some. fx--<size>.json: `past` is how far a
 * drawing passes the stage's left, top, right, bottom (above 0: cut off), `slow` the longest gap between two frames.
 * FX_PART=open: the opening's strike instead, every 20 ms of it, on the phones (FX_OPEN_ALL=1: every size): how far his weapon passes the screen, and
 * `edge`, how many moments paint touches his canvas's own left or right side (cut there).
 */
const OUT = process.env.STILLS_OUT!, ONLY = process.env.STILLS_SIZES?.split(","), WHO = process.env.FX_WHO?.split(","), PART = process.env.FX_PART ?? "preview";
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
/** Watches the stage for `ms` from inside the page: the painted pixels and the effect's parts against it, frame by frame. */
const watch = (page: Page, ms: number) =>
  page.evaluate(async (ms) => {
    const c = document.querySelector<HTMLCanvasElement>(".ct-stage canvas")!, stage = document.querySelector<HTMLElement>(".ct-stage")!, svg = document.querySelector<SVGSVGElement>(".ct-fx");
    const g = c.getContext("2d", { willReadFrequently: true })!, fig = [-999, -999, -999, -999], fx = [-999, -999, -999, -999], square = [-999, -999, -999, -999];
    const end = performance.now() + ms; let last = performance.now(), slow = 0, seen = 0, errors = 0;
    const most = (a: number[], r: { left: number; top: number; right: number; bottom: number }, s: DOMRect) => [s.left - r.left, s.top - r.top, r.right - s.right, r.bottom - s.bottom].forEach((v, i) => (a[i] = Math.max(a[i]!, Math.round(v * 10) / 10)));
    while (performance.now() < end) {
      await new Promise(requestAnimationFrame);
      const now = performance.now(); slow = Math.max(slow, Math.round(now - last)); last = now;
      const s0 = stage.getBoundingClientRect(), s = new DOMRect(s0.left + stage.clientLeft, s0.top + stage.clientTop, stage.clientWidth, stage.clientHeight), q = c.getBoundingClientRect(), k = q.width / c.width, d = g.getImageData(0, 0, c.width, c.height).data;
      let [l, t, r, b] = [c.width, c.height, -1, -1];
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) (l = Math.min(l, x)), (r = Math.max(r, x)), (t = Math.min(t, y)), (b = Math.max(b, y));
      if (r >= 0) most(fig, { left: q.left + l * k, top: q.top + t * k, right: q.left + (r + 1) * k, bottom: q.top + (b + 1) * k }, s);
      for (const e of svg?.querySelectorAll<SVGGraphicsElement>("path, polygon, circle, rect, image, line, ellipse, polyline, text") ?? []) {
        const o = e.getBoundingClientRect(); if (!o.width && !o.height) continue;
        let op = 1; for (let p: Element | null = e; p && p !== svg; p = p.parentElement) op *= +getComputedStyle(p).opacity;
        if (op < 0.15) continue;
        seen++; most(e.matches("image") || e.previousElementSibling === null && e.matches("rect") ? square : fx, o, s);
      }
    }
    return { fig, fx, square, seen, slow, errors };
  }, ms);

for (const v of SIX.filter((s) => (!ONLY || ONLY.includes(s.id)) && (PART !== "open" || s.width < 600 || !!process.env.FX_OPEN_ALL)))
  test(`champion effects (${PART}) on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(400_000);
    const out: Record<string, any> = { errors: [] }, save = () => writeFileSync(`${OUT}/fx--${v.id}.json`, JSON.stringify(out, null, 1));
    if (PART === "open") {
      const page = await (await viewportContext(browser, v)).newPage();
      page.on("pageerror", (e) => out.errors.push(e.message));
      for (const who of WHO ?? ["god-king", "storm-wizard", "ninja", "reina", "god-queen", "goose", "bunny", "baboon"]) {
        await page.goto(`/?scene=champion-open-end&champion-open=${who}`);
        const ok = await page.waitForFunction(() => "__championSeek" in window, null, { timeout: 20_000 }).then(() => true, () => false);
        if (!ok) { out[who] = "no such opening"; continue; }
        out[who] = await page.getByTestId("champion-open-figure").evaluate((c: HTMLCanvasElement) => {
          const o = { left: 999, right: 999, top: 999, at: 0, shift: 0, edge: 0 };
          for (let t = 0; t < 6000; t += 20) {
            (window as any).__championSeek(t);
            const { data } = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height), r = c.getBoundingClientRect(), k = r.width / c.width;
            if (!r.width || +getComputedStyle(c).opacity < 0.1) continue;
            let [l, tp, rt] = [c.width, c.height, -1];
            for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (data[(y * c.width + x) * 4 + 3]! > 40) (l = Math.min(l, x)), (rt = Math.max(rt, x)), (tp = Math.min(tp, y));
            if (rt < 0) continue;
            if (l === 0 || rt === c.width - 1) o.edge++;
            if (r.left + l * k < o.left) (o.left = Math.round(r.left + l * k)), (o.at = t);
            o.right = Math.min(o.right, Math.round(innerWidth - r.left - (rt + 1) * k)); o.top = Math.min(o.top, Math.round(r.top + tp * k));
          }
          return o;
        });
        await page.evaluate((t) => (window as any).__championSeek(t), out[who].at);
        await page.waitForTimeout(150);
        await page.screenshot({ path: `${OUT}/open-${who}--${v.id}.png`, scale: "css" });
        save();
      }
      save(); return;
    }
    const page = await account(browser, v);
    page.on("pageerror", (e) => out.errors.push(e.message));
    await page.goto("/shop");
    await page.getByRole("tab", { name: "Champions", exact: true }).click();
    const t0 = Date.now(); await expect(page.locator(".ct-champion").first()).toBeVisible({ timeout: 30_000 }); out.tabMs = Date.now() - t0; console.log("TAB", v.id, out.tabMs); save();
    await page.waitForTimeout(600);
    await page.screenshot({ path: `${OUT}/tab--${v.id}.png`, scale: "css" });
    const ids = (await page.locator(".ct-champion").evaluateAll((a) => a.map((e) => (e as HTMLElement).dataset.id!))).filter((i) => !WHO || WHO.includes(i));
    for (const id of ids) {
      await page.locator(`.ct-champion[data-id="${id}"]`).click();
      const dlg = page.locator(".ct-preview"), stage = dlg.locator(".ct-stage"), r: Record<string, unknown> = {};
      await expect(dlg).toBeVisible(); await page.waitForTimeout(350);
      r.window = await windowFacts(page);
      for (const [name, ms] of [["Strike", 2600], ["Play a move", 2200], ["Last Stand", 2800]] as const) {
        await dlg.getByRole("button", { name, exact: true }).click();
        r[name] = await watch(page, ms);
      }
      await page.waitForTimeout(400);
      // The pictures: played again, a picture as fast as they come.
      for (const [name, tag] of [["Strike", "strike"], ["Play a move", "play"]] as const) {
        await dlg.getByRole("button", { name, exact: true }).click();
        const t0 = Date.now();
        for (let k = 0; Date.now() - t0 < 2300; k++) await stage.screenshot({ path: `${OUT}/${id}-${tag}-${String(k).padStart(2, "0")}--${v.id}.png`, scale: "css", animations: "allow" });
        await page.waitForTimeout(300);
      }
      await page.screenshot({ path: `${OUT}/preview-${id}--${v.id}.png`, scale: "css" });
      await dlg.getByRole("button", { name: "Close" }).click({ timeout: 4000 }).catch((e) => out.errors.push(`${id}: Close: ${String(e).slice(0, 120)}`));
      await expect(dlg).toHaveCount(0);
      out[id] = r; save();
    }
    await page.context().close();
    expect(out.errors).toEqual([]);
  });
