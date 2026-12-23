import { mkdirSync, writeFileSync } from "node:fs";
import { asAdmin, createLobbyFromHome, joinFromInvite, named, openBossRaid, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { THEME, viewportContext } from "./nine.ts";
/** Babur's bar in a raid, with the longest move and status put in, each window given time to settle and then again after coming from another size: is "Move 100" under the status or beside it, is his pump there, does a word lie on another. BB_SIZES=1023x710,…; BB_SETTLE=1500; BB_BOSS=gardener for another. baburbar.json. */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
const SIZES = (process.env.BB_SIZES ?? "940x709,940x710,940x731,940x732,1023x710,1023x720,1023x731,1099x710,1099x731").split(",").map((s) => s.split("x").map(Number) as [number, number]);
const BOSS = process.env.BB_BOSS ?? "tiger";
test(`Babur's bar (${THEME})`, async ({ browser }) => {
  test.setTimeout(5 * 60_000); const page = await (await viewportContext(browser, { id: "small", label: "small", width: 1023, height: 710, scale: 1, phone: false } as any)).newPage(); await asAdmin(page);
  // (BB_MODE=lobby, the default: a raid with people, its chat under the board; bots: a raid with bots, the list under it.)
  if (process.env.BB_MODE === "bots") { await page.goto(`/?debug&nolanding&wip=1&laststand=0&clock=600&pace=quick&boss=${BOSS}`); await openBossRaid(page); await page.getByRole("button", { name: /^Play with bots/ }).click(); }
  else { await page.goto(`/?debug&pace=quick&mode=raid&boss=${BOSS}&clock=600&laststand=0`); await createLobbyFromHome(page); await page.getByRole("heading", { name: /^Lobby / }).waitFor();
    // (A second player: alone, the raid has Boss alone's layout.)
    const guest = await (await viewportContext(browser, { id: "g", label: "g", width: 900, height: 700, scale: 1, phone: false } as any)).newPage(); await named(guest, "Guesty"); await guest.goto(`/lobby/${(await page.locator(".invite-code").textContent())!.trim()}?debug`); await joinFromInvite(guest); await page.getByRole("button", { name: /^Start with 2 players/ }).click(); }
  await yourMove(page, { timeout: 100_000 }); const out: Record<string, unknown> = {};
  for (const pass of [1, 2]) for (const [width, height] of pass === 1 ? SIZES : [...SIZES].reverse()) {
    await page.setViewportSize({ width, height }); await page.waitForTimeout(Number(process.env.BB_SETTLE ?? 1500));
    await page.evaluate(() => { const s = (q: string, t: string) => document.querySelectorAll(`.boss-bar ${q}`).forEach((e) => (e.textContent = t)); s(".boss-move", "Move 100"); s(".boss-next", "Strikes after this move"); });
    out[`${width}x${height} pass ${pass}`] = await page.evaluate(() => {
      const at = (q: string) => { const e = document.querySelector<HTMLElement>(`.boss-bar ${q}`); if (!e || !e.offsetWidth) return null; const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
      const move = at(".boss-move"), next = at(".boss-next"), slot = document.querySelector<HTMLElement>(".tg-pump-slot"), b = document.querySelector(".boss-bar")!.getBoundingClientRect(), name = document.querySelector<HTMLElement>(".boss-name strong")!;
      return { under: !!move && !!next && move[1]! >= next[3]! - 3, move, next, name: at(".boss-name strong"), nameCut: name.scrollWidth > name.clientWidth + 1, slot: slot?.className ?? null, slotAt: at(".tg-pump-slot"), bar: [b.left, b.top, b.right, b.bottom].map(Math.round), underBoard: !!document.querySelector(".screen.game > .under-board"), dock: !!document.querySelector(".screen.game > .boss-dock"), tower: !!document.querySelector(".screen.game > .mini-tower"), mouse: matchMedia("(hover: hover) and (pointer: fine)").matches };
    });
    await page.screenshot({ path: `${OUT}/bb-${BOSS}-${pass}--${width}x${height}.png`, scale: "css" });
  }
  writeFileSync(`${OUT}/baburbar-${BOSS}.json`, JSON.stringify(out, null, 1)); await page.context().close();
});
