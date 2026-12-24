import { writeFileSync } from "node:fs";
import { chromium, test } from "@playwright/test";
import SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
/** The same scenes' boxes in Chromium, written down: before and after a change of styles, to compare. */
test.describe.configure({ mode: "parallel" });
const SCENES = ["home", "locker", "boss-win", "boss-loss", "raid", "tower-floor", "tower-loss-dough", "dungeon-win", "duel-win", "duel-countdown", "duel-tier-up", "crowd-resigned", "crowd-ranked", "squads"];
for (const s of [...SIZES, { name: "big tablet", width: 1024, height: 1366, mobile: true }, { name: "tall window", width: 960, height: 1080, mobile: false }, { name: "4k", width: 2560, height: 1440, mobile: false }]) test(`boxes ${s.name}`, async () => {
  test.setTimeout(200_000);
  const b = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
  const ctx = await b.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, serviceWorkers: "block", baseURL: test.info().project.use.baseURL });
  await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  const out: Record<string, string[]> = {};
  await Promise.all([0, 1].map(async (h) => {
    const page = await ctx.newPage();
    for (const [i, scene] of SCENES.entries()) {
      if (i % 2 !== h) continue;
      await page.goto(`/?scene=${scene}&theme=dark`);
      const boxes = () => page.evaluate(() => [...document.body.querySelectorAll("button, .board, .results-top, .rd-room, .rd-boss, .rd-boss canvas, .rd-you, .es-coin-strip, .es-q-pic, .dv-box, .dv-end-col, h1, .fd-center, .es-plate")].map((e) => { const r = e.getBoundingClientRect(); return `${e.tagName}.${typeof e.className === "string" ? e.className : ""} ${[r.x, r.y, r.width, r.height].map((v) => v.toFixed(1))}`; }));
      let was = "";
      for (let n = 0; n < 14; n++) {
        await page.waitForTimeout(900);
        out[scene] = await boxes();
        if (out[scene].length > 4 && JSON.stringify(out[scene]) === was) break;
        was = JSON.stringify(out[scene]);
      }
    }
  }));
  writeFileSync(`${process.env.SHOTS}/same-${process.env.WHICH}-${s.width}x${s.height}.json`, JSON.stringify(out, null, 1));
  await b.close();
});
