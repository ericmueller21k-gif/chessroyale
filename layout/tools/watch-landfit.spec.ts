import { writeFileSync, mkdirSync } from "node:fs";
import { test } from "../../e2e/helpers.ts";
const OUT = process.env.STILLS_OUT!; mkdirSync(OUT, { recursive: true });
test("landing fit", async ({ browser }) => {
  test.setTimeout(200_000);
  for (const [w, h, m] of [[1536, 730, false], [1366, 768, false], [900, 700, false], [1886, 959, false], [1920, 1080, false], [1280, 720, false], [440, 786, true], [390, 844, true], [320, 568, true], [360, 640, true], [768, 1024, true], [1024, 768, true]] as const) {
    const c = await browser.newContext({ viewport: { width: w, height: h }, isMobile: m, hasTouch: m }), p = await c.newPage();
    await p.route("**/api/auth/config", async (r) => { const real = await (await r.fetch()).json(); await r.fulfill({ json: { ...real, google: true, email: true, onlineNeedsSignIn: true } }); });
    await p.goto("/"); await p.locator(".signin-box, .landing-signin").first().waitFor(); await p.waitForTimeout(1500);
    const a = await p.evaluate(() => { const d = document.scrollingElement!; return `down ${d.scrollHeight - innerHeight} across ${d.scrollWidth - innerWidth}`; });
    await p.screenshot({ path: `${OUT}/land-${w}x${h}.png` });
    await p.goto("/settings"); await p.waitForTimeout(900);
    const b = await p.evaluate(() => { const r = [...document.querySelectorAll<HTMLElement>(".settings-row, .fd-toggle, .fd-card, div")].filter((e) => /^(Signed in|Guest|Playing as)/.test(e.innerText) && e.querySelector("button") && e.innerText.length < 160).at(-1); return r ? r.className + ": " + r.innerText.replace(/\n/g, " / ").slice(0, 90) : "none"; });
    console.log("LAND", w, h, a, "|", b); await c.close();
  }
});
