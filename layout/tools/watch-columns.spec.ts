import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, localSql, openBossRaid, tapInTown, test } from "../../e2e/helpers.ts";
import { phase } from "../../e2e/boss-battle.ts";
import { KING_LINES } from "../../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../../packages/app/src/power-tips.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/**
 * Boss battles in computer windows round the width where two columns become three: one match, measured at each window, quiet and with the boss's and the champion's longest words up. Signed in, friends and chat showing.
 * CO_WAYS=alone,bots,online,party,hidden; CO_WINDOWS="1100x700,…"; CO_BOSS=gardener. columns--<way>.json (boxes; what a bubble lies over; words cut, covered or on top of each other) and a picture of each. Read it with columns-report.py. STILLS_OUT, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!, WAYS = (process.env.CO_WAYS ?? "alone,bots,online,party,hidden").split(","), BOSS = process.env.CO_BOSS ?? "gardener";
const WINDOWS = (process.env.CO_WINDOWS ?? [700, 800].flatMap((h) => [1099, 1100, 1140, 1180, 1220, 1260, 1275, 1290, 1300, 1311, 1312, 1320].map((w) => `${w}x${h}`)).join(",")).split(",").map((s) => s.split("x").map(Number) as [number, number]);
const longest = (o: object) => (Object.values(o) as string[][]).flat().reduce((a, b) => (b.length > a.length ? b : a)), KING = [longest(KING_LINES), [...TEACHING_LINES].sort((a, b) => b.length - a.length)[0]!].sort((a, b) => b.length - a.length)[0]!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PC = { ...SIX.find((s) => s.id.startsWith("laptop"))! };
const facts = (page: Page) => page.evaluate(() => {
  const box = (e: Element | null | undefined) => { const b = e?.getBoundingClientRect(); return b && b.width > 1 && b.height > 1 ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null; };
  const one = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].find((e) => box(e) && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  const P: Record<string, string> = { menu: ".gm-frame > .fd-side, .fd-side", bar: ".boss-bar", board: ".board-row > .board-wrap, .rc-big .hb-board", list: ".mini-tower", moves: ".mv-side", chat: ".qchat", log: ".qchat .qc-log, .qchat [role=log], .qchat [class*=log]", type: ".qtype", boss: ".boss-char", king: ".gk-canvas", pawn: ".pawn-unit, .dock-pawn, .you-pawn", status: ".boss-dock-status, .boss-dock .dk-text", gear: "button[aria-label='Match options']" };
  const r = Object.fromEntries(Object.entries(P).map(([k, s]) => [k, box(one(s))]));
  const B = [...document.querySelectorAll<HTMLElement>(".gk-bubble, .bc-bubble, .bc-bar-bubble")].filter((e) => box(e) && e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  const bubbles = B.map((e) => {
    const b = e.getBoundingClientRect(), over: string[] = [], w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement!; if (!n.textContent!.trim() || e.contains(p) || B.some((x) => x.contains(p)) || p.closest(".hb-container, script, style, .sr-only") || !p.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const g = document.createRange(); g.selectNodeContents(n); const q0 = g.getBoundingClientRect(), q = { left: q0.left, right: q0.right, top: q0.top, bottom: q0.bottom }; for (let a: HTMLElement | null = p; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") { const c = a.getBoundingClientRect(); q.left = Math.max(q.left, c.left); q.right = Math.min(q.right, c.right); q.top = Math.max(q.top, c.top); q.bottom = Math.min(q.bottom, c.bottom); } if (p.closest(".fd-side") && p.closest(".fd-side")!.clientWidth < 120) continue; const W = Math.min(b.right, q.right) - Math.max(b.left, q.left), H = Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top); if (W > 3 && H > 3) over.push(`"${n.textContent!.trim().slice(0, 30)}" ${Math.round(W)}x${Math.round(H)}`); }
    for (const q of document.querySelectorAll<HTMLElement>("button, input")) { const c = box(q); if (!c || e.contains(q) || !q.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const W = Math.min(b.right, c[2]!) - Math.max(b.left, c[0]!), H = Math.min(b.bottom, c[3]!) - Math.max(b.top, c[1]!); if (W > 3 && H > 3) over.push(`button ${(q.getAttribute("aria-label") || q.innerText || q.className).slice(0, 30)} ${Math.round(W)}x${Math.round(H)}`); }
    const clip = e.querySelector<HTMLElement>(".speech-clip");
    return { cls: e.className, says: e.innerText.replace(/\s+/g, " ").slice(0, 60), box: box(e), over, out: b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, cut: !!clip && clip.scrollHeight > clip.clientHeight + 1 };
  });
  const parts = Object.entries(r).filter(([k, b]) => b && ["menu", "bar", "board", "list", "moves", "chat", "status", "gear"].includes(k)) as [string, number[]][], lap: string[] = [];
  for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) { const [a, b] = [parts[i]![1], parts[j]![1]], W = Math.min(a[2]!, b[2]!) - Math.max(a[0]!, b[0]!), H = Math.min(a[3]!, b[3]!) - Math.max(a[1]!, b[1]!); if (W > 1 && H > 1) lap.push(`${parts[i]![0]}/${parts[j]![0]} ${W}x${H}`); }
  const out = Object.entries(r).filter(([, b]) => b && (b[0]! < -1 || b[1]! < -1 || b[2]! > innerWidth + 1 || b[3]! > innerHeight + 1)).map(([k, b]) => `${k} ${b}`);
  const menu = one(".fd-side"), labels = !!menu && menu.clientWidth > 120;
  // (Chat lines you can read whole, of those there are.)
  const names = [...document.querySelectorAll<HTMLElement>(".qchat button[aria-label$='profile or mute']")], whole = names.filter((e) => { const q = e.getBoundingClientRect(); for (let a = e.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowY !== "visible") { const c = a.getBoundingClientRect(); if (q.top < c.top - 1 || q.bottom > c.bottom + 1) return false; } return q.height > 1; }).length;
  return { lines: [whole, names.length], wide: !!document.querySelector(".gm-frame[data-wide]"), labels, r, lap, out, bubbles, scroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight] };
});
const settle = (page: Page) => page.evaluate(async () => { const at = () => [...document.querySelectorAll(".board-wrap, .boss-char, .fd-side, .qchat, .mv-side, .mini-tower")].map((e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].join(); }).join("|"); for (let same = 0, was = "", i = 0; same < 6 && i < 90; i++) { await new Promise((r) => requestAnimationFrame(r)); same = at() === was ? same + 1 : 0; was = at(); } });
const party = async (page: Page) => {
  const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string)), email = "ops-admin-tower-party-desktop@e2e.test";
  await localSql(page, "UPDATE users SET email = NULL WHERE email = ?", email); await localSql(page, "UPDATE users SET email = ? WHERE id = ?", email, id); await page.request.get("/api/me"); await page.request.post("/api/locker/welcome/seen", { data: {} });
  await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 30_000 }); await page.waitForTimeout(1500);
  await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), cv = await room.boundingBox(); expect(xy && cv).toBeTruthy(); await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 8000 }); }).toPass({ timeout: 40_000 });
  for (const n of [2, 3, 4]) { await clerk.getByRole("button", { name: "Add a bot" }).click(); await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 }); }
  const start = clerk.getByRole("button", { name: "START", exact: true }); await expect(start).toBeEnabled({ timeout: 20_000 }); await start.click();
};
const GO: Record<string, (p: Page) => Promise<void>> = {
  alone: async (p) => { await p.goto(`/?nolanding&debug&clock=1500&laststand=0&boss=${BOSS}`); await bossAloneFromHome(p); },
  bots: async (p) => { await p.goto(`/?nolanding&debug&clock=600&laststand=0&boss=${BOSS}`); await openBossRaid(p); await p.getByRole("button", { name: /^Play with bots/ }).click(); },
  online: async (p) => { await p.goto(`/?nolanding&debug&clock=600&boss=${BOSS}&pool=co${Math.random().toString(36).slice(2, 8)}`); await openBossRaid(p); await p.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click(); },
  party,
  hidden: async (p) => { await p.goto("/bosses?debug&nolanding&laststand=0&clock=600&phase=2"); await p.getByRole("dialog", { name: "Choose your boss" }).getByRole("button", { name: /^Hidden Boss, 2650/ }).click(); },
};
for (const way of WAYS)
  test(`columns, ${way} (${THEME})`, async ({ browser }) => {
    test.setTimeout(9 * 60_000);
    const page = await account(browser, PC), out: Record<string, unknown> = {}, errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message));
    if (way !== "party") await asAdmin(page);
    await GO[way]!(page); await expect.poll(() => phase(page), { timeout: 120_000 }).toBe(way === "hidden" ? "simul" : "play"); await page.waitForTimeout(1500);
    for (const [width, height] of WINDOWS) {
      const id = `${width}x${height}`; await page.setViewportSize({ width, height }); await settle(page); await page.waitForTimeout(250);
      const quiet = await facts(page), w = await watchMeasure(page);
      await page.screenshot({ path: `${OUT}/${way}--${id}.png`, scale: "css" });
      await page.evaluate((k) => { const w = window as any; w.sayKing?.(k); }, KING); await page.evaluate((k) => (window as any).sayBoss?.(k), "Oh, you'd like the whole garden to yourself, would you? Then mind every last flower."); await page.waitForTimeout(3600);
      const says = await facts(page); await page.screenshot({ path: `${OUT}/${way}-says--${id}.png`, scale: "css" });
      out[id] = { phase: await phase(page), quiet, says: { bubbles: says.bubbles, out: says.out }, watch: "error" in w ? w : { covered: w.covered, spill: w.spill, clash: w.clash } };
      writeFileSync(`${OUT}/columns--${way}.json`, JSON.stringify({ errors, out }, null, 1));
    }
    await page.context().close();
  });
