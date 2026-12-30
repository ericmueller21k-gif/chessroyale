import { writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { named, pickMode, test } from "./helpers.ts";
/** A measurement, never for main: how old each match message is as a real browser hands it over (reloads and reconnects). */
const S = process.env.MEASURE_DIR ?? ".";
/** Every message as the browser hands it over: how old it is (one machine, one clock), its kind, and which message of its socket. */
const hook = () => {
  const W = window.WebSocket; const log: any[] = ((window as any).__ws = []); let sock = 0;
  (window as any).WebSocket = class extends W {
    constructor(u: any, p?: any) { super(u, p); const s = sock++; let i = 0; this.addEventListener("message", (e) => { const at = Date.now(); if (typeof e.data !== "string" || e.data[0] !== "{") return; const m = JSON.parse(e.data); if (typeof m.now === "number" && /\/api\/(lobby|squads\/lobby)\//.test(String(u))) log.push([s, i++, m.t, at - m.now]); }); }
  };
};
async function loads(page: Page, name: string, playing: () => Promise<boolean>) {
  const out: any[] = [];
  const read = () => page.evaluate(() => (window as any).__ws.splice(0));
  out.push({ how: "first", log: await read() });
  for (let i = 0; i < 6; i++) {
    await page.reload(); await expect.poll(playing, { timeout: 60_000 }).toBe(true); await page.waitForTimeout(4000);
    out.push({ how: "reload", log: await read() });
    for (let j = 0; j < 2; j++) {
      await page.evaluate(() => { window.dispatchEvent(new Event("offline")); setTimeout(() => window.dispatchEvent(new Event("online")), 700); });
      await page.waitForTimeout(3500); out.push({ how: "reconnect", log: await read() });
    }
  }
  writeFileSync(`${S}/ws-${name}-${test.info().project.name}.json`, JSON.stringify(out));
}
test("crowd delays", async ({ page }) => {
  test.setTimeout(5 * 60_000); await page.addInitScript(hook); await named(page, "Meter");
  await page.goto(`/?debug&pool=zz-${test.info().project.name}`); await pickMode(page, "50 v 50");
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const on = () => page.evaluate(() => /^(play|watching|reveal|scoring)$/.test((window as any).match?.phase.kind ?? ""));
  await expect.poll(on, { timeout: 90_000 }).toBe(true);
  await loads(page, "crowd", on);
});
test("squads delays", async ({ page }) => {
  test.setTimeout(5 * 60_000); await page.addInitScript(hook); await named(page, "Meter");
  await page.goto(`/squads/test/relay?nolanding&debug&clock=rapid`);
  const on = () => page.evaluate(() => (window as any).__ws.length > 3);
  await expect.poll(on, { timeout: 90_000 }).toBe(true); await page.waitForTimeout(8000);
  await loads(page, "squads", on);
});
