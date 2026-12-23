import { mkdirSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT } from "./shots.ts";
/**
 * A film of one step's tap: BF_STEPS="boss:town-shadow:town-walk-1,tower:pawn-to" (part : the step to start at : the step whose tap is filmed : which of its lines, 1 if left out).
 * Every frame the browser draws from that last tap on, for BF_MS (2500), as film-<part>-<step>--<size>/<ms>.jpg. STILLS_SIZES or STILLS_AT, STILLS_THEME. boxfilm-sheet.py puts the frames where something moved in one picture.
 */
const MS = Number(process.env.BF_MS ?? 2500);
for (const s of (process.env.BF_STEPS ?? "boss:town-shadow").split(",")) for (const v of SIX) {
  const [part, at, until = at, line = "1"] = s.split(":") as [string, string, string?, string?]; let seen = 0;
  test(`film ${part} ${until} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(3 * 60_000); const page = await account(browser, v); await asAdmin(page); await page.goto(`/?nolanding&quick&tutorial=${part}&at=${at}`);
    await expect(page.locator(".tut-root")).toBeVisible({ timeout: 40_000 }); const dir = `${OUT}/film-${part}-${until}--${v.id}`; mkdirSync(dir, { recursive: true });
    const cdp = await page.context().newCDPSession(page), frames: { t: number; data: string }[] = []; let from = 0;
    cdp.on("Page.screencastFrame", (f) => { frames.push({ t: f.metadata.timestamp! * 1000, data: f.data }); void cdp.send("Page.screencastFrameAck", { sessionId: f.sessionId }); });
    const now = () => page.evaluate(() => { const r = document.querySelector<HTMLElement>(".tut-root"); return { step: r?.dataset.step, line: r?.dataset.state === "line" && !!document.querySelector(".tut-hint.on") }; });
    for (const t0 = Date.now(); Date.now() - t0 < 100_000; await page.waitForTimeout(80)) {
      const n = await now(); if (!n.line) continue; await page.waitForTimeout(500);
      const last = n.step === until && ++seen >= Number(line); if (last) { await cdp.send("Page.startScreencast", { format: "jpeg", quality: 80, everyNthFrame: 1 }); await page.waitForTimeout(150); from = Date.now(); }
      const g = page.getByTestId("tut-glow"), b = (await g.count()) ? await g.boundingBox() : null; if (b) await page.mouse.click(b.x + b.width / 2, b.y + b.height / 2); else await page.mouse.click(v.width / 2, 34);
      if (last) break;
    }
    expect(from, "it reached the step").toBeGreaterThan(0); await page.waitForTimeout(MS); await cdp.send("Page.stopScreencast");
    for (const f of frames) if (f.t > from - 60) writeFileSync(`${dir}/${String(Math.max(0, Math.round(f.t - from))).padStart(5, "0")}.jpg`, Buffer.from(f.data, "base64"));
    await page.context().close();
  });
}
