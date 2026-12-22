import { mkdirSync, writeFileSync } from "node:fs";
import { asAdmin, asSignedIn, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Any scene (packages/app/src/scenes.ts) or address at any window size: words cut, covered, on top of each other or past the window, and a picture.
 * WATCH_PLACES="home,crowd-unranked,/shop" (a scene's id, or a path; "/shop>Champions" taps that tab or button); WATCH_WINDOWS="1024x700,1100x700" (or "nine"); STILLS_OUT, STILLS_THEME. widths--<place>.json; widths-report.py <folder>.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const PLACES = (process.env.WATCH_PLACES ?? "home").split(",");
const WIN = process.env.WATCH_WINDOWS ?? "1024x700,1099x700,1100x700,1199x700,1240x700,1299x700";
const SIZES = WIN === "nine" ? SIX : WIN.split(",").map((w) => { const [width, height] = w.split("x").map(Number) as [number, number]; return { ...SIX.find((s) => s.id.startsWith("laptop"))!, id: w, label: w, width, height }; });
test.describe.configure({ mode: "parallel" });
for (const place of PLACES)
  test(`${place} at each window (${THEME})`, async ({ browser }) => {
    test.setTimeout(60_000 + SIZES.length * 45_000);
    const out: Record<string, unknown> = {}, tag = place.replace(/[^a-z0-9]+/gi, "_");
    for (const v of SIZES) {
      const page = await (await viewportContext(browser, v)).newPage(); page.setDefaultTimeout(20_000);
      const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      try {
        if (place.startsWith("/")) { await page.goto("/?nolanding"); await asSignedIn(page, `wd${v.width}`); const [path, ...taps] = place.split(">"); if (/twoboards|boss=/.test(path!)) await asAdmin(page); await page.goto(path!); for (const t of taps) { await page.getByRole("tab", { name: t, exact: true }).or(page.getByRole("button", { name: t, exact: true })).first().click(); await page.waitForTimeout(500); } if (/twoboards/.test(path!)) await page.waitForTimeout(6000); } else await page.goto(`/?scene=${place}`);
        await page.waitForTimeout(place.startsWith("/") ? 3500 : 6000);
        out[v.id] = { errors, ...(await page.evaluate(() => {
          const shown = (e: Element) => { for (let x: Element | null = e; x; x = x.parentElement) { const s = getComputedStyle(x); if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) < 0.15) return false; } return true; };
          const words: { e: HTMLElement; b: DOMRect; t: string }[] = [], cut: string[] = [], past: string[] = [], covered: string[] = [], on: string[] = [];
          for (const e of document.querySelectorAll<HTMLElement>("body *")) {
            if (e.closest("svg, canvas, .sr-only") || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
            const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); if (b.width < 2 || b.height < 2 || !shown(e)) continue;
            if (b.bottom < 0 || b.top > innerHeight) continue;
            const t = e.innerText.trim().replace(/\s+/g, " ").slice(0, 36), s = getComputedStyle(e); if (t.length < 3) continue;
            // (A word its own box, or one around it, hides altogether: a folded side menu's, a list's rows below its edge.)
            let gone = false; for (let x: HTMLElement | null = e; x && x !== document.body; x = x.parentElement) { const o = getComputedStyle(x); if (o.overflowX === "visible" && o.overflowY === "visible") continue; const q = x.getBoundingClientRect(); if (b.left + b.width / 2 > q.right || b.left + b.width / 2 < q.left || b.top + b.height / 2 > q.bottom || b.top + b.height / 2 < q.top || q.width < 3) { gone = true; break; } } if (gone || e.closest(".fd-side.rail, .fd-rail, .gm-rail")) continue;
            if (s.overflowX !== "visible" && s.display !== "inline" && e.scrollWidth > e.clientWidth + 1) cut.push(`${t} (${e.scrollWidth - e.clientWidth})`);
            if (b.right > innerWidth + 1 || b.left < -1) past.push(t);
            const hit = document.elementFromPoint(Math.min(innerWidth - 1, Math.max(0, b.left + b.width / 2)), Math.min(innerHeight - 1, Math.max(0, b.top + b.height / 2)));
            if (hit && !e.contains(hit) && !hit.contains(e) && s.pointerEvents !== "none") covered.push(`${t} < ${hit.tagName}.${String((hit as HTMLElement).className?.baseVal ?? hit.className).slice(0, 26)}`);
            words.push({ e, b, t });
          }
          for (let i = 0; i < words.length; i++) for (let j = i + 1; j < words.length; j++) { const a = words[i]!, c = words[j]!; if (a.e.contains(c.e) || c.e.contains(a.e)) continue; const w = Math.min(a.b.right, c.b.right) - Math.max(a.b.left, c.b.left), h = Math.min(a.b.bottom, c.b.bottom) - Math.max(a.b.top, c.b.top); if (w > 2 && h > 3) on.push(`${a.t} + ${c.t} (${Math.round(w)}x${Math.round(h)})`); }
          const b = document.querySelector(".board-wrap .board, .board-wrap")?.getBoundingClientRect();
          return { cut, past, covered, on: on.slice(0, 12), side: document.documentElement.scrollWidth - innerWidth, down: document.documentElement.scrollHeight - innerHeight, board: b ? Math.round(b.width) : null };
        })) };
      } catch (e) { out[v.id] = { errors: [...errors, String(e).slice(0, 200)] }; }
      await page.screenshot({ path: `${OUT}/${tag}--${v.id}.png`, scale: "css" }).catch(() => null); await page.context().close();
    }
    writeFileSync(`${OUT}/widths--${tag}.json`, JSON.stringify(out, null, 1));
  });
