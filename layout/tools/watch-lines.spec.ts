import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { localSql, tapInTown, test } from "../../e2e/helpers.ts";
import { TOWER_BANTER } from "../../packages/app/src/characters/tower-banter.ts";
import { SIX, viewportContext } from "./nine.ts";

/**
 * Every line of the tower's banter (PR #1618) in a phone's bubble, in the split bar of a floor of three and of two: the bubble that's up is
 * copied in its place and given each line in turn, in three small rows as wide as its room, and what doesn't fit is listed. STILLS_OUT.
 */
const OUT = process.env.STILLS_OUT!;
test.describe.configure({ mode: "parallel" });
// (As tower-banter.ts's pagesOf splits a line for a phone: whole sentences, three rows of 15 letters a box. That file can't be loaded here.)
const rowsOf = (text: string, chars: number) => {
  let [rows, at] = [1, 0];
  for (const w of text.split(" ")) at + (at ? 1 : 0) + w.length > chars && at ? (rows++, (at = w.length)) : (at += (at ? 1 : 0) + w.length);
  return rows;
};
const pagesOf = (line: string) => {
  const pages: string[] = [];
  for (const s of line.match(/[^.!?]+[.!?]+\)?/g) ?? [line]) {
    const more = pages.length ? `${pages.at(-1)} ${s.trim()}` : "";
    if (more && rowsOf(more, 15) <= 3) pages[pages.length - 1] = more;
    else pages.push(s.trim());
  }
  return pages;
};
const LINES = Object.entries(TOWER_BANTER).flatMap(([a, to]) => Object.entries(to).flatMap(([b, ls]) => ls.flatMap((l) => pagesOf(l).map((p) => ({ a, b, p })))));
for (const v of SIX.filter((s) => s.phone && s.width < 1000))
  for (const bosses of [["clown", "tiger"], ["alfil", "hopper", "pig"]])
    test(`lines ${bosses.length} on ${v.label}`, async ({ browser }) => {
      test.setTimeout(110_000);
      const page = await (await viewportContext(browser, v)).newPage();
      const n = bosses.length === 2 ? 2 : 4;
      const met = n === 2 ? [["moo"], bosses] : [["moo"], ["gardener", "folio"], ["bigboy", "sawyer"], bosses];
      await page.goto("/town?debug&pace=quick&sky=day");
      await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
      const user = await page.evaluate(async () => {
        await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
        return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string;
      });
      await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", n, JSON.stringify({ floors: met, deck: [], decks: 1 }), user);
      const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
      await card.getByRole("button", { name: "Go in" }).click();
      const room = page.locator("canvas.town-shop-canvas");
      await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
      const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
      await expect(async () => {
        const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
        const cv = xy && (await room.boundingBox());
        await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
        await expect(clerk).toBeVisible({ timeout: 5000 });
      }).toPass({ timeout: 25_000 });
      await clerk.getByRole("button", { name: `Continue: floor ${n}` }).click();
      // (Each boss who speaks in turn: the one in front and one beside him have different room.)
      const heard = new Set<string>();
      for (const end = Date.now() + 75_000; heard.size < 2 && Date.now() < end; await page.waitForTimeout(80)) {
      const up = await page.evaluate(() => { const e = [...document.querySelectorAll<HTMLElement>(".tw-bar .bc-bubble[aria-label]")].find((x) => x.getClientRects().length); return e ? `${e.closest("[data-boss]")?.getAttribute("data-boss")}${e.closest(".tw-to-move") ? " (in front)" : ""}` : null; });
      if (!up || heard.has(up)) continue;
      heard.add(up);
      const out = await page.evaluate((lines) => {
        const b = [...document.querySelectorAll<HTMLElement>(".tw-bar .bc-bubble[aria-label]")].find((e) => e.getClientRects().length)!;
        const room = b.parentElement!.clientWidth;
        const c = b.cloneNode(true) as HTMLElement;
        c.style.visibility = "hidden";
        c.style.animation = "none";
        b.parentElement!.append(c);
        const w = c.querySelector<HTMLElement>(".speech-clip")!;
        c.style.maxWidth = "none";
        c.style.width = `${room}px`;
        const bad: string[] = [];
        let three = 0;
        for (const l of lines) {
          c.setAttribute("aria-label", l.p);
          w.textContent = l.p;
          c.classList.remove("wide3");
          const fits = () => w.scrollHeight <= w.clientHeight + 1 && w.scrollWidth <= w.clientWidth + 1;
          if (fits()) continue;
          c.classList.add("wide3");
          three++;
          if (!fits()) bad.push(`${l.a}>${l.b}: ${l.p}`);
        }
        c.remove();
        return { room, lines: lines.length, three, bad, rows: getComputedStyle(b).fontSize };
      }, LINES);
      console.log(v.id, bosses.length, up, JSON.stringify(out));
      writeFileSync(`${OUT}/lines-${bosses.length}-${heard.size}--${v.id}.json`, JSON.stringify({ up, ...out }, null, 1));
      }
    });
