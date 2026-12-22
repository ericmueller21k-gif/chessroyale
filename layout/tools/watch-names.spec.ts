import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, openBossRaid, soloFromHome, test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
import { phase } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * How easy the players' names in the list are to read: each name's color against what's behind it, every 0.3 s through a turn and the next, in a raid with bots, a tower party of four and a 50 v 50 (NA_PARTS=raid,party,fifty).
 * names--<part>--<size>.json: the lowest contrast seen for each look of a row (its classes). WATCH_SIZES="900x700,1099x700" for other windows. STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!, PARTS = (process.env.NA_PARTS ?? "raid,party,fifty").split(",");
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PC = SIX.find((s) => s.id.startsWith("laptop"))!;
const SIZES = process.env.WATCH_SIZES ? process.env.WATCH_SIZES.split(",").map((w) => { const [width, height] = w.split("x").map(Number) as [number, number]; return { ...PC, id: w, label: w, width, height }; }) : SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id));
for (const part of PARTS) for (const v of SIZES)
  test(`names in a ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const page = part === "party" ? await account(browser, v) : await (await viewportContext(browser, v)).newPage();
    if (part !== "party") await asAdmin(page);
    if (part === "party") await party(page);
    else await page.goto(part === "raid" ? "/?nolanding&debug&pace=quick&clock=60&laststand=0&boss=gardener" : "/?nolanding&debug&pace=quick&mode=crowd&rounds=2&clock=20&augments=0");
    if (part === "raid") { await openBossRaid(page); await page.getByRole("button", { name: /^Play with bots/ }).click(); } else if (part === "fifty") await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
    const read = () => page.evaluate(() => {
      const rgb = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return s.startsWith("color(") ? [m[0]! * 255, m[1]! * 255, m[2]! * 255, m[3] ?? 1] : [m[0]!, m[1]!, m[2]!, m[3] ?? 1]; };
      const lum = (c: number[]) => { const f = (x: number) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]!) + 0.7152 * f(c[1]!) + 0.0722 * f(c[2]!); };
      const mix = (a: number[], b: number[]) => [0, 1, 2].map((i) => a[i]! * a[3]! + b[i]! * (1 - a[3]!)).concat(1);
      return [...document.querySelectorAll<HTMLElement>(".t-name")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 2 && b.height > 2 && b.top < innerHeight; }).map((e) => {
        const back: number[][] = []; let see = 1; for (let n: HTMLElement | null = e; n; n = n.parentElement) { const s = getComputedStyle(n); see *= Number(s.opacity); back.push(rgb(s.backgroundColor)); if (back.at(-1)![3] === 1) break; }
        const bg = back.reverse().reduce((b, c) => mix(c, b), [255, 255, 255, 1]), ink = rgb(getComputedStyle(e).color); ink[3]! *= see; const c = mix(ink, bg), [a, b] = [lum(c), lum(bg)];
        return { look: (e.closest(".tower-row")?.className ?? e.parentElement!.className).replace(/\s+/g, " "), name: e.innerText.slice(0, 20), color: getComputedStyle(e).color, bg: bg.slice(0, 3).map(Math.round).join(","), ratio: Math.round(((Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)) * 100) / 100 };
      });
    });
    const low: Record<string, any> = {}; let rows = 0;
    for (let i = 0; i < 90; i++) { for (const r of await read()) { rows++; if (!low[r.look] || low[r.look].ratio > r.ratio) low[r.look] = r; } if (i === 2 || i === 40) await page.screenshot({ path: `${OUT}/${part}-${i}--${v.id}.png`, scale: "css" }); await page.waitForTimeout(300); }
    writeFileSync(`${OUT}/names--${part}--${v.id}.json`, JSON.stringify({ rows, low }, null, 1)); await page.context().close();
  });
