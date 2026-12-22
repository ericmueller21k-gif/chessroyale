import { named, pickMode, test } from "../../e2e/helpers.ts";
import { SIX, viewportContext } from "./nine.ts";
// The 50 v 50's phases, second by second, with and without a drop on the first turn.
for (const id of ["laptop-1366x768", "phone-390x844"]) for (const dropIt of [true, false])
  test(`stall ${id} ${dropIt ? "drop" : "none"}`, async ({ browser }) => {
    test.setTimeout(400_000);
    const page = await (await viewportContext(browser, SIX.find((s) => s.id === id)!)).newPage();
    await named(page, "Playthrough");
    await page.goto(`/?nolanding&debug&clock=25&pool=ws${Math.random().toString(36).slice(2, 8)}`);
    await pickMode(page, "50 v 50");
    await page.getByRole("button", { name: "PLAY", exact: true }).click();
    const st = () => page.evaluate(() => { const m = (window as any).match; return `${m?.phase?.kind} ${m?.phase?.board?.fen?.split(" ").slice(1, 2) ?? ""}${m?.phase?.board?.fen?.split(" ").at(-1) ?? ""} ${m?.reconnecting ? "DOWN" : ""} ${(document.querySelector(".play-slot") as HTMLElement)?.innerText?.replace(/\s+/g, " ").slice(0, 60) ?? ""}`; }).catch(() => "?");
    const t0 = Date.now(); let last = "", dropped = false, n = 0;
    while (Date.now() - t0 < 230_000 && n < 40) {
      const s = await st();
      const k = s.replace(/\d+\/\d+/g, "n");
      if (k !== last) { console.log(`${id} ${dropIt} ${((Date.now() - t0) / 1000).toFixed(1)} ${s}`); last = k; n++; }
      if (dropIt && !dropped && /^(play|watching)/.test(s)) { dropped = true; await page.waitForTimeout(1500); await page.context().setOffline(true); await page.waitForTimeout(2500); await page.context().setOffline(false); }
      await page.waitForTimeout(200);
    }
    await page.context().close();
  });
