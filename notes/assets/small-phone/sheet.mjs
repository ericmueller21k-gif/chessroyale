// A boss battle's result (a win against Gingerbread, two quest rows done) at every key size. Untracked (stills/).
import { sizesSheet } from "../scripts/key-sizes.mjs";

const base = "http://localhost:8788";
await sizesSheet(process.argv[2], async (page, s) => {
  await page.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
  await page.goto(`${base}/?debug&pace=quick&win=1&boss=gingerbread&xp=990&xpgame=12&quests=warm-up:2,squad-up,regular:9`);
  await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  const deadline = Date.now() + 120_000;
  while (Date.now() < deadline) {
    const k = await page.evaluate(() => window.match?.phase?.kind);
    if (k === "results") break;
    if (k === "play") await page.evaluate(() => window.match.phase.kind === "play" && window.match.submit("h5f7"));
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(6000);
  const ok = page.getByRole("button", { name: "▶ OK" });
  if (await ok.count()) await ok.click();
  await page.waitForTimeout(2500);
  const last = await page.evaluate(() => Math.max(...[...document.querySelectorAll(".es-screen .actions .btn")].map((b) => b.getBoundingClientRect().bottom)));
  console.log(s.name, `${s.width}x${s.height}`, "last button bottom", last.toFixed(1), "quest rows", await page.locator('[data-testid="es-q"]').count());
});
