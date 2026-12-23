import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { play, yourMove } from "../../e2e/boss-battle.ts";
import { asAdmin, bossAloneFromHome, createLobbyFromHome, joinFromInvite, localSql, named, tapInTown, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
import { watchWords } from "./watch-words.ts";
/**
 * Hollow's Lights Out, alone (the admins' trigger), in a raid and in the Battle Tower: where the parts of the battle are in every frame, from your turn before it to
 * the turn after it; its prompts and what's cut of them; the crowd's meter against the window. A picture before, in each round, and after.
 * LO_WHERE=solo,raid,people,tower,shared (people: a raid with a second player, its list and chat under the board; a Battle Tower floor of Hollow alone, and of Hollow and Babur, also by the admins' trigger). lightsout-<where>--<size>.json.
 */
test.describe.configure({ mode: "parallel" });
const PARTS: Record<string, string> = { board: ".board-wrap", dock: ".boss-dock-main", unit: ".gk-unit", you: ".you-pawn", panel: ".dk-panel", bar: ".tw-bar, .boss-bar", list: ".tower", chat: ".chat" };
const record = (p: Page) => p.evaluate((parts) => {
  const w = window as any, rows: unknown[] = [], t0 = performance.now(); let last = ""; w.__lo = rows;
  const look = () => {
    const at: Record<string, string> = {};
    for (const [k, q] of Object.entries(parts)) { const r = document.querySelector(q)?.getBoundingClientRect(); at[k] = r ? [r.left, r.top, r.right, r.bottom].map((n) => Math.round(n)).join() : "none"; }
    const pr = document.querySelector<HTMLElement>(".lo-prompt"), m = document.querySelector<HTMLElement>(".lo-meter"); let prompt = "";
    if (pr) { const g = document.createRange(); g.selectNodeContents(pr); const a = g.getBoundingClientRect(), b = pr.getBoundingClientRect(); prompt = `${pr.innerText} | ${getComputedStyle(pr).fontSize} | past its box ${Math.max(0, Math.round(a.right - b.right), Math.round(a.bottom - b.bottom))}`; }
    const meter = m ? `${m.innerText.replace(/\s+/g, " ")} | under the window ${Math.round(m.getBoundingClientRect().bottom - innerHeight)}` : "";
    const phase = w.match?.phase, scroll = [Math.round(scrollY), document.documentElement.scrollHeight - innerHeight];
    // (Him and his words: every drawing of the boss's and his box against the page, a sideways tablet's black bars off it.)
    const pg = document.documentElement.classList.contains("tablet-across") ? document.documentElement.getBoundingClientRect() : { top: 0, bottom: innerHeight }, off = (b: DOMRect) => Math.max(0, Math.round(pg.top - b.top), Math.round(b.bottom - pg.bottom), Math.round(-b.left), Math.round(b.right - innerWidth));
    const him = [...document.querySelectorAll<HTMLElement>("canvas.boss-moment, .boss-char-sprite")].filter((c) => c.getClientRects().length && getComputedStyle(c).visibility !== "hidden").map((c) => { const b = c.getBoundingClientRect(); return `${c.className.split(" ")[0]} ${[b.left, b.top, b.right, b.bottom].map(Math.round)} off ${off(b)}`; });
    const say = [...document.querySelectorAll<HTMLElement>(".bc-bubble")].filter((c) => c.getClientRects().length && Number(getComputedStyle(c).opacity) > 0.05 && getComputedStyle(c).visibility !== "hidden").map((c) => { const b = c.getBoundingClientRect(), g = document.querySelector(".board-wrap")!.getBoundingClientRect(); return `${c.getAttribute("aria-label")} | ${[b.left, b.top, b.right, b.bottom].map(Math.round)} off ${off(b)} board ${Math.max(0, Math.round(Math.min(b.bottom, g.bottom) - Math.max(b.top, g.top))) * (Math.min(b.right, g.right) > Math.max(b.left, g.left) ? 1 : 0)}`; });
    const now = JSON.stringify({ at, prompt, meter, him, say, lights: !!phase?.lights, scroll }); if (now !== last) { last = now; rows.push({ t: Math.round(performance.now() - t0), ...JSON.parse(now) }); }
    requestAnimationFrame(look);
  };
  look();
}, PARTS);
/** Everything on the page, ten times a second: each bit of text, button, picture and panel followed by itself, and where it went when it moved 2 px or more (`moved`). */
const follow = (p: Page) => p.evaluate(() => {
  const w = window as any, t0 = performance.now(), seen = new Map<Element, { name: string; at: [number, string][] }>(); w.__moved = () => [...seen.values()].filter((s) => s.at.length > 1).map((s) => `${s.name}: ${s.at.slice(0, 8).map(([t, b]) => `${t} ${b}`).join(" > ")}`);
  const own = (e: Element) => [...e.childNodes].some((c) => c.nodeType === 3 && c.textContent?.trim());
  const look = () => {
    const t = Math.round(performance.now() - t0), lit = !!w.match?.phase?.lights;
    for (const e of document.body.querySelectorAll("*")) {
      if (e.closest('[class*="lo-"], [class*="pm-"], .bc-bubble, .boss-char, canvas.boss-moment, .ult-test, .chat-lines, svg')) continue;
      if (!own(e) && !e.matches("button, img, canvas, .board-wrap, .dk-panel, .boss-dock-main, .chat, .under-board, .tower")) continue;
      const b = e.getBoundingClientRect(); if (!b.width || !b.height) continue;
      const box = [b.left, b.top, b.right, b.bottom].map(Math.round), s = seen.get(e);
      if (!s) { seen.set(e, { name: `${e.tagName}.${String((e as HTMLElement).className).split(" ").slice(0, 2).join(".")} "${(own(e) ? e.textContent ?? "" : "").trim().slice(0, 24)}"`, at: [[t, `${box}${lit ? " lights" : ""}`]] }); continue; }
      const last = s.at.at(-1)![1].split(" ")[0]!.split(",").map(Number); if (box.some((n, i) => Math.abs(n - last[i]!) >= 2)) s.at.push([t, `${box}${lit ? " lights" : ""}`]);
    }
    setTimeout(look, 100);
  };
  look();
});
/** The Battle Tower's floor 1 (Hollow) or 2 (Hollow and Babur), from the town to the first turn. */
async function floor(page: Page, v: { id: string; width: number; height: number }, bosses: string[]) {
  const n = bosses.length, small = v.id.startsWith("small-window"); if (small) await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/town?debug&pace=quick&sky=day"); await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 60_000 });
  const user = await page.evaluate(async () => { await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } }); return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string; });
  await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", n, JSON.stringify({ floors: n === 1 ? [bosses] : [["moo"], bosses], deck: [], decks: 1 }), user);
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true })); await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas"), clerk = page.getByRole("dialog", { name: "Clerk", exact: true }); await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
  await expect(async () => { if (await clerk.isVisible()) return; const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null), c = xy && (await room.boundingBox()); expect(c).toBeTruthy(); await page.mouse.click(c!.x + xy.x, c!.y + xy.y); await expect(clerk).toBeVisible({ timeout: 5000 }); }).toPass({ timeout: 40_000 });
  await clerk.getByRole("button", { name: /floor \d/i }).first().click(); await yourMove(page, { timeout: 120_000 }); if (small) await page.setViewportSize({ width: v.width, height: v.height });
}
for (const where of (process.env.LO_WHERE ?? "solo,raid").split(","))
  for (const v of only(SIX))
    test(`lights out ${where} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(6 * 60_000);
      const page = await account(browser, v), { step, errors } = shooter(page, v, `lightsout-${where}`), lights = () => page.evaluate(() => (window as any).match?.phase?.lights ?? null), got: string[] = [];
      const shot = async (n: string) => { got.push(n); await page.screenshot({ path: `${OUT}/lo-${where}-${n}--${v.id}.png`, scale: "css" }); };
      await step("lights", async () => {
        if (where !== "raid" && where !== "people") {
          await asAdmin(page);
          if (where === "solo") { await page.goto("/?debug&clock=60&boss=hollow&laststand=0"); await bossAloneFromHome(page); await yourMove(page, { timeout: 90_000 }); }
          else await floor(page, v, where === "tower" ? ["hollow"] : ["hollow", "tiger"]);
          await page.locator(".ult-test").click(); await page.waitForTimeout(500); await record(page); await follow(page); await watchWords(page); await shot("before"); await play(page, "e2e4", { timeout: 60_000 });
        } else {
          await page.goto("/?debug&pace=quick&mode=raid&boss=hollow&power=lightsout&bossMoves=6&clock=40"); await createLobbyFromHome(page); let guest: Page | null = null;
          if (where === "people") { await page.getByRole("heading", { name: /^Lobby / }).waitFor(); guest = await (await browser.newContext()).newPage(); await named(guest, "Guesty"); await guest.goto(`/lobby/${(await page.locator(".invite-code").textContent())!.trim()}?debug`); await joinFromInvite(guest); await page.getByRole("button", { name: /^Start with 2 players/ }).click(); }
          else await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
          // (The second player passes each turn, so nobody waits for the clock.)
          void guest?.evaluate(() => void setInterval(() => { const m = (window as any).match; if (m?.phase?.kind === "play" || m?.phase?.kind === "pick") try { m.submit(null); } catch { /* not your turn */ } }, 400));
          await yourMove(page, { timeout: 90_000 }); await play(page, "e2e4", { timeout: 60_000 }); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(500); await record(page); await follow(page); await watchWords(page); await shot("before"); await play(page, "d2d4", { timeout: 60_000 });
        }
        await expect.poll(async () => !!(await lights()), { timeout: 60_000 }).toBe(true);
        for (const r of [0, 1, 2]) { await expect(page.locator(`.lo-marks[data-round="${r}"][data-open="1"]`)).toHaveCount(1, { timeout: 40_000 }); await page.waitForTimeout(700); await shot(`round${r + 1}`); }
        await expect.poll(async () => !!(await lights()), { timeout: 60_000 }).toBe(false); await page.waitForTimeout(150); await shot("ends"); await page.waitForTimeout(4000); await shot("after");
      });
      writeFileSync(`${OUT}/lightsout-${where}--${v.id}.json`, JSON.stringify({ got, errors, moved: await page.evaluate(() => (window as any).__moved?.() ?? []), words: await page.evaluate(() => ({ ask: (window as any).__ask, dock: (window as any).__dock })), rows: await page.evaluate(() => (window as any).__lo ?? []) }, null, 1)); await page.context().close();
    });
