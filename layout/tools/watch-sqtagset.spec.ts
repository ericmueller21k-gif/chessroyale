import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { only, OUT, shooter } from "./shots.ts";
/** Squads' final, the name tags with picks we put in, from both sides of the board: they come one at a time, and after each: tags on each other, off the board, a name cut, and any name already up that moved (2 px or more). A picture of each finished set. sqtagset--<size>--<theme>.json. */
const NAMES = { long: ["Coffeehousechamp", "Pawnstarsunrises", "Longcastlewizard"], usual: ["Rookie Ray", "Pawnstar", "Bishop Bea"] };
/** Each a teammate's pick in the order it comes: 0 is you. */
const SETS: Record<string, [number, string][]> = {
  "one-square": [[1, "g1f3"], [2, "e2f3"], [3, "g2f3"], [0, "g1f3"]],
  "you-first": [[0, "g1f3"], [1, "g1f3"], [2, "e2f3"], [3, "g2f3"]],
  "neighbors": [[1, "e2e4"], [2, "d2d4"], [3, "f2f4"], [0, "e4e5"]],
  "neighbors-then-join": [[1, "d2d4"], [2, "e2e4"], [3, "d2d4"], [0, "e2e4"]],
  "a-corner": [[1, "a7a8"], [2, "a7b8"], [3, "a2a1"], [0, "a7a8"]],
  "h-corner": [[1, "h7h8"], [2, "g7h8"], [3, "h2h1"], [0, "g7g8"]],
  "top-rank": [[1, "d7d8"], [2, "e7e8"], [3, "d7e8"], [0, "f7f8"]],
  "change": [[1, "e2e4"], [2, "d2d4"], [3, "e2e4"], [1, "f2f4"]],
};
test.describe.configure({ mode: "parallel" });
for (const v of only(SIX))
  test(`squads' tag sets on ${v.id} (${THEME})`, async ({ browser }) => {
    test.setTimeout(8 * 60_000);
    const page = await account(browser, v), { errors } = shooter(page, v, "sts"), got: Record<string, unknown> = {}; await asAdmin(page);
    await page.goto(`/squads/test/final?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    const mine = () => page.evaluate(() => { const s = (window as any).squads, m = s && [...s.matches.values()].find((x: any) => x.state === "half" && x.sides.some((d: any) => d.seats.includes(s.myId))); const d = m?.current?.duties?.find((x: any) => x.players.includes(s.myId)); if (!d || d.players.length < 4) return false; s.onMessage = () => {}; (window as any).__st = { m, players: [s.myId, ...d.players.filter((p: string) => p !== s.myId)] }; return true; });
    await expect.poll(mine, { timeout: 150_000, intervals: [100] }).toBe(true); await page.waitForTimeout(500);
    for (const [kind, names] of Object.entries(NAMES)) for (const side of ["white", "black"]) for (const [set, picks] of Object.entries(SETS)) {
      const r = await page.evaluate(async ({ side, picks, names }) => {
        const w = window as any, s = w.squads, { m, players } = w.__st, wait = () => new Promise((r) => setTimeout(r, 90)); names.forEach((n: string, i: number) => { s.lobby.players.find((p: any) => p.id === players[i + 1]).name = n; });
        if (!document.querySelector(`.board-area .orientation-${side}`)) m.sides.reverse(); m.visible = {}; s.emit(); await wait(); await wait();
        const bad: string[] = [], moved: string[] = []; let before: Record<string, number[]> = {}, fonts = "";
        const read = () => { const out: Record<string, number[]> = {}; for (const e of document.querySelectorAll<HTMLElement>(".sq-pick-tag span, .sq-pick-tag:not(:has(span))")) { const b = e.getBoundingClientRect(); out[e.textContent!] = [b.left, b.top, b.right, b.bottom].map(Math.round); fonts = getComputedStyle(e).fontSize; } return out; };
        for (const [i, mv] of picks as [number, string][]) {
          const again = !!m.visible[players[i]]; m.visible = { ...m.visible, [players[i]]: mv }; s.emit(); await wait(); const now = read(), g = document.querySelector(".sq-pick-tags, .name-tags")!.getBoundingClientRect(), who = i ? names[i - 1] : "You", l = Object.entries(now);
          for (const [n, b] of Object.entries(before)) { const a = now[n], self = n === who || who!.endsWith(n); if (a && !self && a.some((q, k) => Math.abs(q - b[k]!) >= 2)) moved.push(`${who}${again ? " changes to" : " picks"} ${mv}: ${n} goes ${b} > ${a}`); }
          l.forEach(([n, b], k) => { if (b[0]! < g.left - 1 || b[1]! < g.top - 1 || b[2]! > g.right + 1 || b[3]! > g.bottom + 1) bad.push(`off the board: ${n} ${b}`); for (const [o, c] of l.slice(k + 1)) if (Math.min(b[2]!, c[2]!) - Math.max(b[0]!, c[0]!) > 1 && Math.min(b[3]!, c[3]!) - Math.max(b[1]!, c[1]!) > 1) bad.push(`${n} on ${o}`); });
          for (const e of document.querySelectorAll<HTMLElement>(".sq-pick-tag, .sq-pick-tag span")) if (e.scrollWidth > e.clientWidth + 1) bad.push(`cut: ${e.textContent}`); before = now;
        }
        return { bad, moved, fonts, seen: Object.keys(before), side: !!document.querySelector(`.board-area .orientation-${side}`) };
      }, { side, picks, names });
      got[`${kind} ${side} ${set}`] = r; const b = await page.locator(".board-wrap").first().boundingBox(); await page.screenshot({ path: `${OUT}/sts-${kind}-${side}-${set}--${v.id}.png`, scale: "css", clip: b! });
    }
    writeFileSync(`${OUT}/sqtagset--${v.id}--${THEME}.json`, JSON.stringify({ got, errors }, null, 1)); await page.context().close();
  });
