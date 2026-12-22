import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account, windowFacts } from "./watch-account.ts";
import { watchMeasure } from "./watch-measure.ts";
/** Signed in, friends and chat showing: each page, and every window its buttons open, each Close tapped. STILLS_OUT, STILLS_SIZES, STILLS_THEME, WATCH_PAGES="home,friends,…". */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const PAGES: Record<string, string> = { home: "/?nolanding", friends: "/friends?nolanding", profile: "/profile?nolanding", settings: "/settings?nolanding", ladder: "/ladder?nolanding", events: "/events?nolanding" };
const WANT = (process.env.WATCH_PAGES ?? Object.keys(PAGES).join(",")).split(",");
// (Not tapped: what leaves the page for a game or ends the account's session, and what's the same on every row.)
const SKIP = /back|sign out|log out|delete|^play$|chess town|find match|start|main menu|hunchess home|profile or mute|^send|language|^take out|'s profile$|^everyone|^no one|^match device|^light$|^dark$|ranked$|auto chess|^edit icon|^view your|^squads \\d|classic chess/i;
test.describe.configure({ mode: "parallel" });
for (const v of SIX.filter((s) => !ONLY || ONLY.includes(s.id)))
  for (const p of WANT)
    test(`${p} windows on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(150_000);
      const page = await account(browser, v);
      page.setDefaultTimeout(6000);
      const out: Record<string, unknown> = {};
      const save = async (n: string, win = false) => {
        await page.waitForTimeout(450);
        await page.screenshot({ path: `${OUT}/${n}--${v.id}.png`, scale: "css" });
        const s = await page.evaluate(() => ({ scrollX: document.documentElement.scrollWidth - innerWidth, scrollY: document.documentElement.scrollHeight - innerHeight }));
        writeFileSync(`${OUT}/${n}--${v.id}.json`, JSON.stringify({ screen: n, size: v.id, url: page.url(), page: s, win: win ? await windowFacts(page) : undefined, watch: await watchMeasure(page) }, null, 1));
      };
      const go = async () => { await page.goto(PAGES[p]!); await page.waitForTimeout(1500); };
      await go();
      await save(p);
      const at = page.url();
      const list = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#app button, #app a[href], #app [role=button]")].map((e, i) => { e.dataset.w = String(i); return { i, label: (e.getAttribute("aria-label") || e.innerText || "").replace(/\s+/g, " ").trim().slice(0, 40), role: e.getAttribute("role"), on: !!e.getClientRects().length && !(e as HTMLButtonElement).disabled }; }).filter((b) => b.on && b.label));
      const seen = new Set<string>(p === "home" ? [] : ["Chess first: our commitment", "Handbook", "Boss Battle", "Play with friends", "Ladder", "Events", "Daily Quests", "Shop & crates", "Profile", "Settings", "FRIENDS ›", "Chat settings", "Quick chat: your lines", "Emoji"]), went: string[] = [];
      for (const b of list) {
        const key = b.label.replace(/\d+/g, "#");
        if (seen.has(key) || SKIP.test(b.label) || b.role === "switch") continue;
        seen.add(key);
        const el = page.locator(`[data-w="${b.i}"]`).first();
        if (!(await el.count())) { await go(); await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#app button, #app a[href], #app [role=button]")].forEach((e, i) => (e.dataset.w = String(i)))); }
        await el.click({ timeout: 2500 }).catch((e) => (out[`tap ${b.label}`] = String(e).split("\n").filter((l) => /intercepts|outside|Timeout/.test(l)).slice(0, 2).join(" ").slice(0, 220)));
        await page.waitForTimeout(350);
        const dlg = page.locator('[role="dialog"]:visible, [role="alertdialog"]:visible').last();
        if (await dlg.count()) {
          const n = `${p}-${b.label.replace(/\W+/g, "-").slice(0, 22)}`;
          await save(n, true);
          const x = dlg.getByRole("button", { name: /close|cancel|not now|^ok|got it|done|^✕|^×/i }).first();
          if (await x.count()) {
            await x.click({ timeout: 2500 }).catch((e) => (out[`close ${b.label}`] = `can't be tapped ${String(e).split("\n").filter((l) => /intercepts|outside/.test(l))[0] ?? ""}`));
            await expect(dlg).toBeHidden({ timeout: 2000 }).catch(() => (out[`closed ${b.label}`] = "stayed open"));
          } else out[`no close ${b.label}`] = true;
          await page.keyboard.press("Escape");
        }
        if (page.url() !== at || !(await page.locator(`[data-w="${b.i}"]`).count())) {
          if (page.url() !== at) went.push(`${b.label} → ${page.url().replace(/^https?:\/\/[^/]+/, "")}`);
          await go();
          await page.evaluate(() => [...document.querySelectorAll<HTMLElement>("#app button, #app a[href], #app [role=button]")].forEach((e, i) => (e.dataset.w = String(i))));
        }
      }
      out.buttons = [...seen]; out.went = went;
      writeFileSync(`${OUT}/facts-${p}--${v.id}.json`, JSON.stringify(out, null, 1));
      await page.context().close();
    });
