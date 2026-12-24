import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { openBossRaid, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Knocked out of an online raid by the boss's strike (never picking a move does it), and the page after it: each phase as it comes, with the board's box, the headline and any words on being out, and a picture a second into it, for RO_TURNS (3) boss turns after.
 * RO_BOSS. ro-<n>-<phase>, RAIDOUT lines, raidout--<size>.json.
 */
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true }); test.describe.configure({ mode: "parallel" });
const TURNS = Number(process.env.RO_TURNS ?? 3);
for (const v of SIX) test(`knocked out of a raid on ${v.label} (${THEME})`, async ({ browser }) => {
  test.setTimeout(400_000); const p = await account(browser, v, { name: "Maximilian Wolfe" }); await p.addLocatorHandler(p.getByRole("button", { name: /^(▶ )?OK$/ }), async (b) => { await b.click(); });
  await p.goto(`/?nolanding&debug&mode=raid&clock=60${process.env.RO_BOSS ? `&boss=${process.env.RO_BOSS}` : ""}&pool=ro${v.width}${Date.now().toString(36).slice(-6)}`); await openBossRaid(p); await p.getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect.poll(() => p.evaluate(() => (window as any).match?.phase?.kind === "play").catch(() => false), { timeout: 200_000 }).toBe(true);
  const look = () => p.evaluate(() => { const m = (window as any).match, me = m?.standings?.().find((s: any) => s.isYou || s.you), b = [...document.querySelectorAll<HTMLElement>(".hb-container, .mini-board, .mini, [class*=mini-board]")].map((e) => e.getBoundingClientRect()).find((r) => r.width > 60); return { kind: m?.phase?.kind as string, alive: me?.alive, board: b ? [b.left, b.top, b.right, b.bottom].map(Math.round).join() : "", h1: document.querySelector("h1")?.textContent?.trim().slice(0, 30) ?? "", out: [...document.querySelectorAll<HTMLElement>("body *")].filter((e) => !e.children.length && e.checkVisibility({ opacityProperty: true }) && /\bout\b|knock|struck|eliminat|watching|strike/i.test(e.textContent ?? "")).map((e) => e.textContent!.trim().slice(0, 70)).slice(0, 5) }; });
  const log: unknown[] = []; let was = "", n = 0, out = -1; const t0 = Date.now();
  for (; Date.now() - t0 < 260_000; await p.waitForTimeout(250)) { const s = await look().catch(() => null); if (!s) continue; if (s.kind === "spectating" && out < 0) out = 0; const k = `${s.kind} ${s.board} ${s.h1} ${s.out.join("|")}`; if (k === was) continue; if (was.split(" ")[0] !== s.kind) { if (out >= 0 && s.kind === "boss") out++; } was = k; await p.waitForTimeout(700); const row = { at: Date.now() - t0, n, ...s }; log.push(row); console.log(`RAIDOUT ${v.id} ${JSON.stringify(row)}`); await p.screenshot({ path: `${OUT}/ro-${String(n++).padStart(2, "0")}-${s.kind}--${v.id}--${THEME}.png`, scale: "css" }); if (out > TURNS || /results/.test(s.kind)) break; }
  writeFileSync(`${OUT}/raidout--${v.id}.json`, JSON.stringify(log, null, 1)); await p.context().close();
});
