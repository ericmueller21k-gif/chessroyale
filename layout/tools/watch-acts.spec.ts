import { writeFileSync } from "node:fs";
import { bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { playQuiet, yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT } from "./shots.ts";
/** A boss in his bar as he acts: "moves left" and every other word in the bar, and what's drawn over it (his prop's own pixels), every 0.12 s for a few moves. AC_BOSS=tiger, AC_MOVES=4. acts--<size>.json, and a picture at each new thing over the words. */
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`acts on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), boss = process.env.AC_BOSS ?? "tiger", seen: Record<string, number> = {}, out: any = { seen };
    await page.goto(`/?debug&clock=600&laststand=0&boss=${boss}&nolanding`); await bossAloneFromHome(page); await yourMove(page);
    let n = 0; const look = async () => {
      const over = await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".boss-bar"); if (!bar) return []; const hit: string[] = [];
        for (const w of bar.querySelectorAll<HTMLElement>(".boss-next, .boss-name strong, .boss-move")) { const g = document.createRange(); g.selectNodeContents(w); const t = g.getBoundingClientRect(); if (!t.width) continue;
          for (const c of document.querySelectorAll<HTMLCanvasElement>("canvas")) { const q = c.getBoundingClientRect(); if (!q.width || q.right < t.left || q.left > t.right || q.bottom < t.top || q.top > t.bottom || q.width > innerWidth * 0.95) continue; const x = c.getContext("2d"); if (!x) continue; const d = x.getImageData(0, 0, c.width, c.height).data; let k = 0, all = 0;
            for (let y = t.top; y < t.bottom; y += 1) for (let u = t.left; u < t.right; u += 1) { all++; const a = Math.floor(((u - q.left) / q.width) * c.width), b = Math.floor(((y - q.top) / q.height) * c.height); if (a >= 0 && b >= 0 && a < c.width && b < c.height && d[(b * c.width + a) * 4 + 3]! > 40) k++; }
            if (k) hit.push(`${w.innerText.trim()} ${Math.round((k / all) * 100)}% by ${String(c.className || c.parentElement!.className).slice(0, 30)}`); } }
        return hit;
      });
      for (const h of over) { if (!(h in seen) && n < 8) await page.screenshot({ path: `${OUT}/acts-${n++}--${v.id}.png`, scale: "css" }); seen[h] = (seen[h] ?? 0) + 1; }
    };
    for (let i = 0; i < Number(process.env.AC_MOVES ?? 4); i++) { await playQuiet(page, { wait: { settle: false }, from: "runner", timeout: 45_000 } as any).catch((e) => (out[`move${i}`] = String(e).slice(0, 160))); for (const end = Date.now() + 9000; Date.now() < end; await page.waitForTimeout(120)) await look(); }
    writeFileSync(`${OUT}/acts--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
  });
