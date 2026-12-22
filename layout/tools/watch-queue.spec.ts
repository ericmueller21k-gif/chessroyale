import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { chatTyper, named, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/** The queue page for the 50 v 50 and Squads, before and after the bots come, signed in: pictures, how far it scrolls, what's cut, what moved. */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
test.describe.configure({ mode: "parallel" });
const look = (page: Page) =>
  page.evaluate(() => {
    const r = (s: string) => { const e = document.querySelector(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [b.left, b.top, b.right, b.bottom].map((n) => Math.round(n)) : null; };
    const main = [...document.querySelectorAll<HTMLElement>(".fd-queue, .screen, .gm-main, main")].map((e) => e.scrollHeight - e.clientHeight).filter((n) => n > 0);
    const seats = [...document.querySelectorAll(".fd-seat")].map((e) => e.getBoundingClientRect());
    const cut = [...document.querySelectorAll<HTMLElement>(".fd-queue *")].filter((e) => !e.children.length && e.textContent?.trim() && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1).map((e) => e.textContent!.trim().slice(0, 40)).slice(0, 6);
    const low = [...document.querySelectorAll<HTMLElement>(".fd-queue button, .fd-queue input, .fd-queue-rank")].filter((e) => { const b = e.getBoundingClientRect(); return b.height && (b.bottom > innerHeight || b.right > innerWidth); }).map((e) => (e.getAttribute("aria-label") ?? e.textContent ?? "").slice(0, 30));
    return { page: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], inner: main, seats: r(".fd-seats"), seat: seats.length ? [Math.round(seats[0]!.width), Math.round(seats[0]!.height)] : null, rank: r(".fd-queue-rank"), chat: r(".fd-queue-chat"), cut, low };
  });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  test(`queue on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(240_000);
    const out: Record<string, unknown> = {};
    for (const mode of ["50 v 50", "Squads"].filter((m) => !process.env.WATCH_QUEUE || m === process.env.WATCH_QUEUE)) {
      // (A page of its own each: the first queue would hold it.)
      const page = await (await viewportContext(browser, v)).newPage();
      page.setDefaultTimeout(30_000);
      await named(page, "Playthrough");
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      const go = () => page.goto(`/?nolanding&debug&pace=quick&pool=wq${Math.random().toString(36).slice(2, 8)}`);
      await go();
      await chatTyper(page);
      await go();
      await pickMode(page, mode);
      await page.getByRole("button", { name: "PLAY", exact: true }).click();
      await page.locator(".fd-seats").waitFor({ timeout: 30_000 });
      const tag = mode === "Squads" ? "squads" : "fifty";
      const shoot = async (when: string) => { await page.screenshot({ path: `${OUT}/q-${tag}-${when}--${v.id}.png`, scale: "css" }); out[`${tag} ${when}`] = await look(page); };
      await page.waitForTimeout(1500);
      await shoot("before");
      const rank = page.locator(".fd-queue-rank");
      if (tag === "fifty") await rank.waitFor({ state: "visible", timeout: 25_000 }).catch(() => undefined);
      else await expect.poll(() => page.locator(".fd-seats .fd-seat.empty").count(), { timeout: 25_000, intervals: [50] }).toBeLessThan(28).catch(() => undefined);
      await shoot("after");
      await page.context().close();
    }
    writeFileSync(`${OUT}/queue${process.env.WATCH_QUEUE ?? ""}--${v.id}.json`, JSON.stringify(out, null, 1));
  });
