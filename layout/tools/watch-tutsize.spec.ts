import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * A tutorial played with the window changing size at every step: right as a step begins on one, in the middle of its line on the next. TUT_PART=crowd,duel,...; TS_PAIRS=tablet,small,phone (names below; phone is one turned), TS_SHOTS=all for a picture of every step.
 * Every frame is measured for what may never be: his box over something lit, or it, a light or the glow off the screen, or his words cut. `faults` says for how long (ms) after the change, and whether it was still so once settled.
 * `boxes` has his box, lights and glow per step and size, to compare with a watch-tutorial run of that size (tutsize-report.py). tutsize-<part>--<pair>.json.
 */
const PHONE = SIX.find((s) => s.id.startsWith("phone-390"))!, TURNED = { ...PHONE, id: "phone-turned-844x390", label: "phone turned", width: PHONE.height, height: PHONE.width };
const AT = (n: string) => [...SIX, TURNED].find((s) => s.id.startsWith(n))!;
const PAIRS: Record<string, [string, string]> = { tablet: ["tablet-768", "tablet-across"], small: ["desktop", "small-window"], laptop: ["eric-laptop", "laptop-1366"], window: ["small-window", "laptop-1366"], phone: ["phone-390", "phone-turned"] };
const WANT = (process.env.TS_PAIRS ?? "tablet,small,laptop").split(",");
for (const part of (process.env.TUT_PART ?? "sample").split(",")) for (const pair of WANT)
  test(`tutorial ${part} resized: ${pair} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000);
    const [a, b] = PAIRS[pair]!.map(AT) as [(typeof SIX)[number], (typeof SIX)[number]], page = await account(browser, a), { errors } = shooter(page, a, `tutsize-${part}-${pair}`), rows: unknown[] = [];
    await asAdmin(page); await page.goto(`/?nolanding&quick&tutorial=${part}`); await expect(page.locator(".tut-root")).toBeVisible({ timeout: 40_000 });
    await page.evaluate(() => {
      const w = window as any; w.__log = {}; w.__at = 0; w.__key = "";
      const read = () => {
        const root = document.querySelector<HTMLElement>(".tut-root"), nb = document.querySelector<HTMLElement>(".tut-box.on"), over = document.querySelector(".tut-over")?.getBoundingClientRect(); if (!root || !over || root.dataset.state !== "line") return null;
        const n = (e: Element, k: string) => Number(e.getAttribute(k)), lit = [...document.querySelectorAll(".tut-dim .wt-hole")].map((h) => [n(h, "x"), n(h, "y"), n(h, "x") + n(h, "width"), n(h, "y") + n(h, "height")]), g = document.querySelector<HTMLElement>(".tut-glow"), glow = g ? [parseFloat(g.style.left), parseFloat(g.style.top), parseFloat(g.style.left) + parseFloat(g.style.width), parseFloat(g.style.top) + parseFloat(g.style.height)] : null;
        const me = nb ? [parseFloat(nb.style.left), parseFloat(nb.style.top), parseFloat(nb.style.left) + nb.offsetWidth, parseFloat(nb.style.top) + nb.offsetHeight] : null, words = nb?.querySelector<HTMLElement>(".tut-words"), out = (q: number[], e = 0) => q[0]! - e < -1 || q[1]! - e < -1 || q[2]! + e > over.width + 1 || q[3]! + e > over.height + 1;
        const f: string[] = []; if (me) { if (out(me)) f.push("box off the screen"); if ([...lit, ...(glow ? [glow] : [])].some((q) => Math.min(q[2]!, me[2]!) - Math.max(q[0]!, me[0]!) > 1 && Math.min(q[3]!, me[3]!) - Math.max(q[1]!, me[1]!) > 1)) f.push("box over what's lit"); if (words && words.scrollHeight > words.clientHeight + 1) f.push("words cut"); } if (lit.some((q) => out(q))) f.push("light off the screen"); if (glow && out(glow, 3)) f.push("glow's line off the screen");
        return { step: root.dataset.step, text: words?.textContent?.slice(0, 40), size: `${innerWidth}x${innerHeight}`, box: me?.map(Math.round).join(), lit: lit.map((q) => q.map(Math.round).join()), glow: glow?.map(Math.round).join(), typed: !!nb?.querySelector(".tut-hint.on"), f };
      };
      w.__read = read; addEventListener("resize", () => { w.__at = performance.now(); w.__key = `${innerWidth}x${innerHeight}`; }, true);
      let was = performance.now(); const tick = () => { const now = performance.now(), dt = now - was, r = read(); was = now; if (r) for (const f of r.f) { const k = `${r.step}|${r.size}|${f}`, q = (w.__log[k] ??= { ms: 0, from: Math.round(now - w.__at), to: 0 }); q.ms = Math.round(q.ms + dt); q.to = Math.round(now - w.__at); } requestAnimationFrame(tick); }; tick();
    });
    const end = page.getByTestId("tut-end"), glow = page.getByTestId("tut-glow"); let last = "", i = 0, big = true, n = 0;
    for (const t0 = Date.now(); Date.now() - t0 < 7 * 60_000; await page.waitForTimeout(40)) {
      if ((await end.count()) && (await end.isVisible())) break;
      const now = await page.evaluate(() => { const r = document.querySelector<HTMLElement>(".tut-root"); return r?.dataset.state === "line" && document.querySelector(".tut-box.on") ? `${r.dataset.step}|${document.querySelector(".tut-words")?.textContent}|${!!document.querySelector(".tut-glow")}` : null; }).catch(() => null);
      if (!now) continue;
      if (now !== last) {
        last = now; i++; big = !big; const to = big ? a : b; if (i % 2) await page.waitForTimeout(250); /* (every other one in the middle of its line) */
        const mid = await page.evaluate(() => !document.querySelector(".tut-hint.on")); await page.setViewportSize({ width: to.width, height: to.height });
        await page.waitForFunction(() => document.querySelector(".tut-hint.on") || document.querySelector<HTMLElement>(".tut-root")?.dataset.state !== "line", undefined, { timeout: 15_000 }).catch(() => {}); await page.waitForTimeout(700);
        const r = await page.evaluate(() => (window as any).__read()); rows.push({ n: ++n, to: to.id, mid, ...r }); if (r?.f.length || n % 6 === 0 || process.env.TS_SHOTS === "all") await page.screenshot({ path: `${OUT}/ts-${part}-${pair}-${String(n).padStart(2, "0")}-${r?.step}.png`, scale: "css" });
      }
      // (A phone on its side shows only "Turn your phone upright to play", and takes no taps: it's turned back first, and what's lit is measured again.)
      if (page.viewportSize()!.width === TURNED.width && page.viewportSize()!.height === TURNED.height) { await page.setViewportSize({ width: PHONE.width, height: PHONE.height }); await page.waitForTimeout(600); const r = await page.evaluate(() => (window as any).__read()); if (r) rows.push({ n, to: PHONE.id, mid: false, ...r }); if (r?.f.length) await page.screenshot({ path: `${OUT}/ts-${part}-${pair}-${String(n).padStart(2, "0")}-${r.step}-back.png`, scale: "css" }); }
      const v = page.viewportSize()!, g = (await glow.count()) ? await glow.boundingBox().catch(() => null) : null; if (g) await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2); else await page.mouse.click(v.width / 2, v.width === 1024 ? 130 : 34);
    }
    writeFileSync(`${OUT}/tutsize-${part}--${pair}--${THEME}.json`, JSON.stringify({ rows, faults: await page.evaluate(() => (window as any).__log), ended: await end.count(), errors }, null, 1)); expect(await end.count()).toBe(1); await page.context().close();
  });
