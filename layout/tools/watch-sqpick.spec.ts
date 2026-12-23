import { writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
/**
 * Squads, Pairs: "Pick with … · you're white" above the board, with a short partner's name and long ones put in, at 320 × 568 and the nine sizes:
 * the line's height and what of it is cut, and whether the board moves between names. STILLS_THEME. sqpick--<theme>.json.
 */
const NAMES = ["Zia", "Grünfeld Gil", "Maximilian Wolfe", "WWMWWMWWMWWMWWMW"], SMALL = { id: "tiny-320x568", label: "320", width: 320, height: 568, phone: true };
for (const [group, sizes] of [["touch", [SMALL, ...SIX.filter((s) => s.phone)]], ["mouse", SIX.filter((s) => !s.phone)]] as const)
  test(`pick with, ${group} (${THEME})`, async ({ browser }) => {
    test.setTimeout(4 * 60_000);
    const first = sizes[1] as (typeof SIX)[number], page = await account(browser, first), { step, errors } = shooter(page, first, `sqpick-${group}`), rows: unknown[] = [];
    await asAdmin(page);
    await page.goto(`/squads/test/pairs?${new URLSearchParams({ nolanding: "", debug: "", mode: "classic", seat: "white" })}`);
    await step("pick", async () => {
      const skip = page.getByRole("button", { name: "Skip votes" }); await skip.click({ timeout: 40_000 }).catch(() => {});
      await expect(page.getByText("Pick with", { exact: false }).first()).toBeVisible({ timeout: 90_000 });
      // (Its link closed, so the half on screen stays.)
      await page.evaluate(() => (window as any).squads.link.dispose());
      for (const v of sizes) {
        await page.setViewportSize({ width: v.width, height: v.height });
        for (const name of NAMES) {
          await page.evaluate((name) => { const s = (window as any).squads; for (const p of s.lobby.players) if (p.id !== s.myId) p.name = name; s.emit(); }, name);
          await page.waitForTimeout(250);
          rows.push(await page.evaluate(([size, name]) => {
            const at = (e: Element | null) => { const b = e?.getBoundingClientRect(); return b ? [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n * 10) / 10) : null; };
            const line = [...document.querySelectorAll(".sq-status")].find((e) => /Pick with/.test(e.textContent ?? "")) ?? null, w = line?.querySelector<HTMLElement>(".sq-status-name");
            return { size, name, text: line?.textContent, line: at(line), name_cut: w ? Math.round((w.scrollWidth - w.clientWidth) * 10) / 10 : null, board: at(document.querySelector(".board-area .board-wrap")), page: document.documentElement.scrollWidth - innerWidth };
          }, [v.id, name] as const));
          if (name[0] === "M") await page.screenshot({ path: `${OUT}/sqpick--${v.id}.png`, scale: "css" });
        }
      }
    });
    writeFileSync(`${OUT}/sqpick-${group}--${THEME}.json`, JSON.stringify({ rows, errors }, null, 1)); await page.context().close();
  });
