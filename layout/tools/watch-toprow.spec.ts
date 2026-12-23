import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, openBossRaid, soloFromHome, test } from "../../e2e/helpers.ts";
import { account } from "./watch-account.ts";
import { SIX, THEME } from "./nine.ts";
import { only, OUT } from "./shots.ts";
/**
 * The names over the picks on the board's top row, in the live picks and in the reveal, in a 50 v 50 and a raid with bots: our own picks and names put in, every frame read. Off the board, outside its own square, on another name or "+N", cut, how small.
 * TR_PARTS=fifty,raid. TR_WINDOW=900x640 for another window (with one computer size in STILLS_SIZES). Your side is drawn by chance, so run it with --repeat-each 2 or more; the side is in the file's name. toprow-<part>-<side>--<size>.json and a picture of each set. STILLS_SIZES, STILLS_THEME.
 */
mkdirSync(OUT, { recursive: true });
const PARTS = (process.env.TR_PARTS ?? "fifty,raid").split(",");
for (const part of PARTS) for (const v of only(SIX))
  test(`top row's names in a ${part} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(5 * 60_000); const page = await account(browser, v), got: Record<string, unknown> = {}; await asAdmin(page);
    await page.goto(part === "raid" ? "/?nolanding&debug&pace=quick&laststand=0&boss=gardener" : "/?nolanding&debug&pace=quick&mode=crowd&augments=0");
    if (process.env.TR_WINDOW) { const [w, h] = process.env.TR_WINDOW.split("x").map(Number); await page.setViewportSize({ width: w!, height: h! }); }
    if (part === "raid") { await openBossRaid(page); await page.getByRole("button", { name: /^Play with bots/ }).click(); } else await soloFromHome(page);
    await expect.poll(() => page.evaluate(() => !!(window as any).match?.standings?.().length), { timeout: 90_000 }).toBe(true);
    await page.evaluate(() => {
      const w = window as any, m = w.match, NAMES = ["Coffeehousechamp", "Skewer Sue", "Rookie", "Zugzwang Zoe", "Maximilian Wolfe", "Bishop Bea", "Caro-Kann Kate"], real = m.nameOf.bind(m), all = () => m.standings().map((s: any) => s.id), idx = (id: string) => all().indexOf(id);
      m.nameOf = (id: string) => (w.__set && !m.isYou(id) ? NAMES[(idx(id) + w.__shift) % NAMES.length] : real(id)); w.__shift = 0;
      w.__side = () => (document.querySelector(".board-wrap .orientation-black, .hb.orientation-black") ? "black" : "white");
      w.__moves = () => { const [t, u] = w.__side() === "black" ? ["1", "2"] : ["8", "7"], f = [..."ahgdbcef"]; const s = w.__set === "all" ? f.map((x) => x + t) : [..."ahgd"].flatMap((x) => [x + t, x + u]); return [...s, ...s, ...s].map((q) => `e4${q}`); };
      const put = (ids: string[]) => { const mv = w.__moves(); return ids.slice(0, mv.length).map((playerId, i) => ({ playerId, move: mv[i], at: 0 })); };
      const live = m.livePicks.bind(m); m.livePicks = () => (w.__set ? (m.phase.kind === "play" ? null : put(all())) : live());
      const set = m.set.bind(m); m.set = (p: any) => { if (p.kind === "reveal" && w.__set) { const ps = p.mine.result.players, mv = w.__moves(); p = { ...p, until: p.until + 2500, mine: { ...p.mine, result: { ...p.mine.result, players: ps.map((x: any, i: number) => ({ ...x, move: mv[i % mv.length] })) } } }; } return set(p); };
      w.__watch = async (sel: string, ms: number) => {
        const worst: Record<string, number> = {}, ending = new Set<string>(); let frames = 0, tags = 0, counts = 0, font = 99, tall = 0, cut = new Set<string>(); const until = performance.now() + ms;
        while (performance.now() < until) {
          await new Promise(requestAnimationFrame); const layer = [...document.querySelectorAll<HTMLElement>(sel)].find((e) => e.getClientRects().length); if (!layer) { if (frames) break; continue; } const g = layer.getBoundingClientRect(), sq = g.width / 8;
          const l = [...layer.querySelectorAll<HTMLElement>(".crowd-tag, .crowd-count")].filter((e) => !e.closest(".not-chosen")).map((e) => ({ t: e.innerText, r: e.getBoundingClientRect(), e, n: e.matches(".crowd-tag") })); if (!l.length) continue; frames++; ending.clear(); tags = Math.max(tags, l.filter((a) => a.n).length); counts = Math.max(counts, l.filter((a) => !a.n).length);
          const say = (k: string, n: number) => { if (n > 2) { worst[k] = Math.max(worst[k] ?? 0, Math.round(n * 10) / 10); ending.add(k); } };
          l.forEach((a, i) => { say(`${a.t} off the board`, Math.max(g.left - a.r.left, g.top - a.r.top, a.r.right - g.right, a.r.bottom - g.bottom)); if (a.n && a.r.top < g.top + sq) { say(`${a.t} wider than its square`, a.r.width - sq); font = Math.min(font, parseFloat(getComputedStyle(a.e.querySelector("span") ?? a.e).fontSize)); tall = Math.max(tall, Math.round((100 * a.r.height) / sq)); const s = a.e.querySelector("span"); if (s && (s.scrollHeight > s.clientHeight + 2 || s.scrollWidth > s.clientWidth + 1)) cut.add(a.t); } for (const b of l.slice(i + 1)) { const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top); if (x > 0.6 && y > 0.6) say(`${a.t} on ${b.t}`, Math.min(x, y)); } });
        }
        return { frames, tags, counts, font, tall, cut: [...cut], worst, ending: [...ending], side: w.__side(), square: Math.round((document.querySelector(sel)?.getBoundingClientRect().width ?? 0) / 8) };
      };
    });
    const LIVE = ".crowd-layer.faint", SHOW = ".crowd-layer:not(.faint)";
    for (const [i, set] of (part === "raid" ? ["all", "tight"] as const : ["all", "tight", "all", "tight"] as const).entries()) for (const [kind, sel] of [["live", LIVE], ["reveal", SHOW]] as const) {
      await page.evaluate(([set, i]) => { const w = window as any; w.__set = set; w.__shift = i; w.match.emit(); }, [set, i] as const);
      // (A raid's live picks show once your turn is over: it passes for you, as your time running out does.)
      if (part === "raid" && kind === "live") { await page.waitForFunction(() => (window as any).match.phase.kind === "play", null, { timeout: 60_000, polling: 60 }).catch(() => {}); await page.waitForTimeout(400); await page.evaluate(() => (window as any).match.submit(null)); }
      const there = await page.waitForFunction((s) => [...document.querySelectorAll(`${s} .crowd-tag`)].length >= 4, sel, { timeout: 50_000, polling: 60 }).then(() => true, () => false); if (!there) { got[`${set}${i} ${kind}`] = "never seen"; continue; }
      const run = page.evaluate(([sel, ms]) => (window as any).__watch(sel, ms), [sel, 1700] as const); await page.waitForTimeout(kind === "live" ? 1000 : 700); const side = await page.evaluate(() => (window as any).__side());
      await page.screenshot({ path: `${OUT}/top-${part}-${side}-${set}${i}-${kind}--${v.id}.png`, scale: "css" }); got[`${set}${i} ${kind}`] = await run;
    }
    const side = await page.evaluate(() => (window as any).__side()); writeFileSync(`${OUT}/toprow-${part}-${side}--${v.id}.json`, JSON.stringify(got, null, 1)); await page.context().close();
  });
