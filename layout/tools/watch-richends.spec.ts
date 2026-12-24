import { mkdirSync, writeFileSync } from "node:fs";
import { test } from "@playwright/test";
import { named } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * Every end page with the fullest rewards a game can pay, by the test pages (/?scene=…): XP, coins with a boost, two levels up, two quests done, the
 * day's crate and streak, the longest names. Needs `python3 layout/tools/rich-scenes.py <checkout>` before the build. For each: the reward card as it
 * comes (<page>-card), and the page once it's closed (<page>), its buttons' boxes, which are past the window, and how far it scrolls.
 * RE_ONLY=raid,duel-win picks pages; RE_PLAIN=1 the page's own small rewards; STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const Q = (id: string, name: string, goal: string, from: number, target: number, icon: object, xp: number, period = "daily", moved = true, to = target) => ({ quest: { id, period, name, goal, progress: to, target, icon, reward: { xp, crates: 1 }, canReroll: false }, from, moved });
const BOSSQ = [Q("boss-hunter", "Boss Hunter", "Win a Boss Battle", 0, 1, { kind: "boss", boss: "Grex" }, 300), Q("regular", "Regular", "Complete 10 games", 9, 10, { kind: "board", piece: "knight" }, 1500, "weekly")];
const DUELQ = [Q("item-forger", "Item Forger", "Finish 5 games", 3, 5, { kind: "forge" }, 500, "once", true, 4), Q("winner", "Winner", "Win 2 online games", 1, 2, { kind: "board", piece: "rook" }, 300), Q("warm-up", "Warm Up", "Finish 3 games", 2, 3, { kind: "board", piece: "pawn" }, 300), Q("regular", "Regular", "Complete 10 games", 9, 10, { kind: "board", piece: "knight" }, 1500, "weekly")];
const parts = [{ label: "Daily reward", xp: 200 }, { label: "25 min", xp: 250 }, { label: "Win", xp: 50 }, { label: "Quests", xp: 1800 }];
const grant = (coins: object, rewards: object = {}) => ({
  before: 8640, after: 10940, levelBefore: 18, levelAfter: 22, parts,
  rewards: { crate: "winter-1", daily: 1, crates: 2, keys: 2, bossPicks: 1, levels: [20, 22], quests: [{ quest: "boss-hunter", name: "Boss Hunter", xp: 300, crates: 1, keys: 0, boost: 1 }, { quest: "regular", name: "Regular", xp: 1500, crates: 1, keys: 1 }], streak: { days: [3], keys: 1, bossPicks: 0 }, ...rewards }, coins,
});
const online = grant({ play: 45, bonus: 25, step: 0, parts: [{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], today: { play: 186, bonus: 60 }, boost: { coins: 105, minutes: 25, left: 35 } });
const solo = (kind: string) => grant({ play: 18, bonus: 0, step: null, parts: [], today: { play: 96, bonus: 30, solo: 30 }, soloPay: kind }, { crates: 0, keys: 0, bossPicks: 0, levels: [], wait: { levels: [20, 22], crates: 2, keys: 2, bossPicks: 1, games: 2 }, streak: { days: [3], keys: 1, bossPicks: 0, wait: 1 } });
const names = ["Bartholomew King", "Maximilian Wolfe", "QueensideCastler", "Christopher Will", "PawnStorm", "Rookie99", "QueenBee", "Bishopric", "Castler", "ForkLift", "Zugzwang", "EnPassant"];
type Case = [id: string, scene: string, rich: object];
const raid = { serverPaced: true, ranked: false };
const CASES: Case[] = [
  ["boss-win", "boss-win&boss=clown", { xp: solo("device"), quests: BOSSQ }], ["boss-win-stand", "boss-win-stand&boss=clown", { xp: solo("device"), quests: BOSSQ }], ["boss-loss", "boss-loss&boss=carrots", { xp: solo("device"), quests: BOSSQ }],
  ["dungeon-win", "dungeon-win", { xp: solo("device"), quests: BOSSQ }],
  ["raid", "raid&chat&boss=clown", { xp: online, quests: BOSSQ }], ["raid-unranked", "raid&chat&boss=clown", { xp: online, quests: BOSSQ, match: raid }], ["raid-friends", "raid&chat&boss=clown", { xp: solo("party"), quests: BOSSQ, match: { ...raid, unvouched: true } }],
  ["tower-floor", "tower-floor", { xp: solo("device"), quests: BOSSQ }], ["tower-loss", "tower-loss-dough", { xp: solo("device"), quests: BOSSQ }], ["tower-party", "tower-party&lines=8", { xp: solo("tower"), quests: BOSSQ }],
  ["tower-over", "tower-climb-over", { xp: solo("device"), quests: BOSSQ }], ["tower-best", "tower-climb-best", { xp: solo("device"), quests: BOSSQ }],
  ["crowd-ranked", "crowd-ranked&third=QueensideCastler", { xp: online, quests: BOSSQ }], ["crowd-unscored", "crowd-unscored", { xp: solo("room"), quests: BOSSQ }], ["crowd-resigned", "crowd-resigned", { xp: online, quests: BOSSQ }],
  ["duel-win", "duel-win", { xp: online, quests: DUELQ }], ["duel-tier-up", "duel-tier-up", { xp: online, quests: DUELQ }], ["duel-loss", "duel-division-down", { xp: online, quests: DUELQ }], ["duel-unranked", "duel-unranked", { xp: online, quests: DUELQ }],
  ["squads", "squads", { xp: online, quests: BOSSQ }], ["squads-out", "squads-out", { xp: online, quests: BOSSQ }],
];
const only = process.env.RE_ONLY?.split(",");
test.describe.configure({ mode: "parallel" });
const HALVES = [0, 1, 2].map((k) => CASES.filter(([id]) => !only || only.includes(id)).filter((_, i) => i % 3 === k));
for (const v of SIX) HALVES.forEach((list, k) => list.length && test(`rich end pages ${k} on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(600_000);
  for (const [id, scene, rich] of list) {
    const ctx = await viewportContext(browser, v), page = await ctx.newPage(), errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message)); await named(page, "Maximilian Wolfe");
    if (!process.env.RE_PLAIN) await page.addInitScript((r) => { (globalThis as any).__rich = r; }, { names, ...rich });
    await page.goto(`/?scene=${scene}&theme=${THEME}`); const card = page.getByTestId("reward-box");
    await page.locator("[data-testid=es-rewards][data-es=done], [data-testid=es-rewards][data-es=end]").or(card).or(page.locator(".rank-up, [data-testid=rank-up]")).first().waitFor({ timeout: 25_000 }).catch(() => errors.push("no end in 25 s"));
    const up = page.locator("[data-testid=rank-up], .ru-veil, .rank-up").first();
    if (await up.isVisible().catch(() => false)) { await page.waitForTimeout(2500); await page.screenshot({ path: `${OUT}/${id}-up--${v.id}.png` }); await page.keyboard.press("Escape"); if (await up.isVisible().catch(() => false)) await up.click({ force: true }).catch(() => undefined); }
    if (!process.env.RE_PLAIN) {
      await card.waitFor({ timeout: 20_000 }).catch(() => errors.push("no reward card")); await page.waitForTimeout(700);
      if (await card.isVisible()) { await page.screenshot({ path: `${OUT}/${id}-card--${v.id}.png` }); const b = await card.boundingBox(); if (b && (b.y < 0 || b.y + b.height > v.height || b.x < 0 || b.x + b.width > v.width)) errors.push(`card past the window: ${JSON.stringify(b)}`); await card.getByRole("button", { name: "OK" }).click({ timeout: 5000 }).catch(() => errors.push("OK can't be tapped")); }
    }
    await page.waitForTimeout(900); await page.screenshot({ path: `${OUT}/${id}--${v.id}.png` });
    const f = await page.evaluate(() => {
      const btn: string[] = [], off: string[] = [], cut: string[] = [];
      for (const b of document.querySelectorAll<HTMLElement>(".screen button, .screen a[href], .dv button")) { const s = (b.innerText || b.getAttribute("aria-label") || "").replace(/\s+/g, " ").trim().slice(0, 26), r = b.getBoundingClientRect(); if (!s || !r.width || !b.checkVisibility()) continue; const t = `${s} ${Math.round(r.top)}-${Math.round(r.bottom)}`; if (/again|Home|Back to|inventory|PGN|Queue/i.test(s)) btn.push(t); if (r.bottom > innerHeight + 0.5 && /again|Home|Back to|Queue/i.test(s)) off.push(`${s} by ${Math.round(r.bottom - innerHeight)}`); }
      const sc = [...document.querySelectorAll<HTMLElement>("*")].filter((x) => x.scrollHeight > x.clientHeight + 1 && (x === document.scrollingElement || /auto|scroll/.test(getComputedStyle(x).overflowY)) && x.clientHeight > 100).map((x) => `${String(x.className).slice(0, 24) || x.tagName} +${x.scrollHeight - x.clientHeight}`);
      return { btn, off, cut, sc };
    });
    writeFileSync(`${OUT}/${id}--${v.id}.json`, JSON.stringify({ id, size: v.id, errors, ...f })); await ctx.close();
  }
}));
