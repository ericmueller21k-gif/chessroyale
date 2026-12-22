import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { BOSS_ROSTER, adminFirst, isPlayable } from "../../packages/core/src/index.ts";
import { asAdmin, named, openBossRaid, submitMove, test } from "../../e2e/helpers.ts";
import { chooseMove, phase, yourMove } from "../../e2e/boss-battle.ts";
import { THEME, viewportContext } from "./nine.ts";
/**
 * A raid's boss bar with each boss's own things in it (his counts, pips, fuses), turn after turn and through his ultimate, at the small
 * computer windows: a picture of the bar and which of its words and parts lie over each other. WATCH_BOSSES=grex,clown; WATCH_SIZES=900x700,…;
 * WATCH_TURNS=4; WATCH_POWER=candle for one power of one boss. "online": the raid with people (random boss), the longest words put in. STILLS_OUT, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const SIZES = (process.env.WATCH_SIZES ?? "900x600,900x640,900x700,1023x700,1024x768,1099x700").split(",").map((s) => s.split("x").map(Number) as [number, number]);
const TURNS = Number(process.env.WATCH_TURNS ?? 4);
const WANT = process.env.WATCH_BOSSES?.split(",");
const BOSSES = BOSS_ROSTER.filter((b) => (WANT ? WANT.includes(b.id) : isPlayable(b) || (adminFirst(b) && !b.adminOnly)));
test.describe.configure({ mode: "parallel" });
const bar = (page: Page) =>
  page.evaluate(() => {
    const el = [...document.querySelectorAll<HTMLElement>(".boss-bar")].find((e) => e.offsetWidth > 0);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    type P = { n: string; x: number[] };
    const parts: P[] = [];
    const add = (n: string, q: DOMRect) => { if (q.width > 1 && q.height > 1) parts.push({ n, x: [q.left, q.top, q.right, q.bottom] }); };
    const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true });
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walk.nextNode(); n; n = walk.nextNode()) {
      if (!n.textContent?.trim() || !vis(n.parentElement!) || n.parentElement!.closest("[class*=bubble]")) continue;
      const r = document.createRange(); r.selectNodeContents(n);
      add(`"${n.textContent.trim().slice(0, 24)}"`, r.getBoundingClientRect());
    }
    for (const s of [".boss-hp, .hp-bar, .boss-name [class*=hp]", ".boss-prop > *"]) for (const e of el.querySelectorAll(s)) if (vis(e)) add(`<${String(e.getAttribute("class")).split(" ")[0]}>`, e.getBoundingClientRect());
    const over: string[] = [];
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) {
      const [p, q] = [parts[i]!, parts[j]!];
      const w = Math.min(p.x[2]!, q.x[2]!) - Math.max(p.x[0]!, q.x[0]!), h = Math.min(p.x[3]!, q.x[3]!) - Math.max(p.x[1]!, q.x[1]!);
      const inside = (a: P, c: P) => a.x[0]! >= c.x[0]! - 1 && a.x[1]! >= c.x[1]! - 3 && a.x[2]! <= c.x[2]! + 1 && a.x[3]! <= c.x[3]! + 3;
      if (w > 1.5 && h > 2 && !(p.n[0] !== q.n[0] && q.n[0] === "<" && inside(p, q))) over.push(`${p.n} / ${q.n} ${Math.round(w)}x${Math.round(h)}`);
    }
    const out = parts.filter((p) => p.x[0]! < b.left - 1 || p.x[2]! > b.right + 1 || p.x[1]! < b.top - 1 || p.x[3]! > b.bottom + 1).map((p) => p.n);
    const cut = [...el.querySelectorAll<HTMLElement>("*")].filter((e) => vis(e) && e.textContent?.trim() && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent!.trim().slice(0, 24)).slice(0, 4);
    return { size: [Math.round(b.width), Math.round(b.height)], at: [b.left, b.top, b.width, b.height], words: parts.map((p) => p.n).join(" "), over, out, cut };
  });
async function round(page: Page, tag: string, out: Record<string, unknown>) {
  for (const [width, height] of SIZES) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(350);
    const m = await bar(page);
    out[`${tag} ${width}x${height}`] = m;
    if (m) await page.screenshot({ path: `${OUT}/b-${tag}--${width}x${height}.png`, scale: "css", clip: { x: Math.max(0, m.at[0]! - 8), y: Math.max(0, m.at[1]! - 4), width: m.at[2]! + 16, height: m.at[3]! + 60 } });
  }
}
const V = { id: "small", label: "small", width: 900, height: 700, scale: 1, phone: false };
for (const boss of BOSSES)
  test(`bar of ${boss.id} (${THEME})`, async ({ browser }) => {
    test.setTimeout(330_000);
    const page = await (await viewportContext(browser, V)).newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await asAdmin(page);
    const power = process.env.WATCH_POWER ?? boss.powers?.passive;
    await page.goto(`/?debug&nolanding&wip=1&laststand=0&clock=60&pace=quick&boss=${boss.id}${power ? `&power=${power}` : ""}`);
    await openBossRaid(page);
    await page.getByRole("button", { name: /^Play with bots/ }).click();
    const out: Record<string, unknown> = {};
    for (let turn = 1; turn <= TURNS; turn++) {
      const ok = await yourMove(page, { timeout: 100_000 }).then(() => true, () => false);
      if (!ok || (await phase(page)) === "results") break;
      await page.waitForTimeout(400);
      await round(page, `${boss.id}-t${turn}`, out);
      await page.setViewportSize({ width: 900, height: 700 });
      if (turn === 2) await page.getByRole("button", { name: "Trigger ultimate (testing)", exact: true }).first().click({ timeout: 3000 }).catch(() => { out.ult = "no button"; });
      const s = await page.evaluate(() => { const m = (window as any).match; return { fen: m.phase.board?.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null }; });
      const mv = (() => { try { return chooseMove(s.fen, { allowed: s.allowed }); } catch { return null; } })();
      if (mv) await submitMove(page, mv, s.fen).catch(() => undefined);
      await page.waitForTimeout(300);
    }
    writeFileSync(`${OUT}/b-${boss.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
    await page.context().close();
  });
test(`bar online (${THEME})`, async ({ browser }) => {
  test.setTimeout(240_000);
  const page = await (await viewportContext(browser, V)).newPage();
  await named(page, "Player");
  await page.goto(`/?nolanding&debug&clock=60&pool=bar${Math.random().toString(36).slice(2, 8)}`);
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await yourMove(page, { timeout: 120_000 });
  const out: Record<string, unknown> = {};
  await round(page, "online-real", out);
  for (const [tag, name, next] of [["long", "Boingo the Clown", "Strikes after this move"], ["chub", "Chub & Chirp", "Strikes in 3 moves"]] as const) {
    await page.evaluate(([n, x]) => { const s = (q: string, t: string) => { const e = document.querySelector(`.boss-bar ${q}`); if (e) e.textContent = t; }; s(".boss-name strong", n); s(".boss-move", "Move 100"); s(".boss-next", x); }, [name, next] as const);
    await round(page, `online-${tag}`, out);
  }
  writeFileSync(`${OUT}/b-online.json`, JSON.stringify(out, null, 1));
  await page.context().close();
});
