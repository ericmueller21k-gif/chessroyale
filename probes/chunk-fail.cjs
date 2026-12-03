// The match's screens are their own chunk. If it doesn't load (a blip on a first visit, before the service worker keeps it), what
// does a tap into a match show? No service worker here; the chunk's request fails; the server's build is this page's (no deploy).
//   node chunk-fail.cjs
const { chromium } = require("playwright");
const ORIGIN = process.env.ORIGIN || "http://localhost:8791";
(async () => {
  const browser = await chromium.launch();
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, serviceWorkers: "block" });
  await context.addInitScript(() => { try { localStorage.setItem("hunchess.tutorial.dismissed", "1"); localStorage.setItem("hunchess.quests.seenDay", "9999999999999"); localStorage.setItem("hunchess.quests.noPop", "1"); localStorage.setItem("hunchess.events.quiet", "1"); } catch {} });
  const page = await context.newPage();
  let failed = 0;
  await page.route(/\/assets\/game-screens-.*\.js$/, (r) => (failed++, r.abort("connectionreset")));
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e).slice(0, 100)));
  await page.goto(ORIGIN + "/");
  await page.locator(".fd-home").waitFor();
  const look = async (label) => {
    const s = await page.evaluate(() => { const app = document.getElementById("app"); const el = app.firstElementChild; return { cls: el?.className ?? "", text: document.body.innerText.replace(/\s+/g, " ").trim().slice(0, 140), kids: el?.childElementCount ?? 0 }; });
    console.log(`${label}: <div class="${s.cls}"> with ${s.kids} children; words on screen: "${s.text}"`);
  };
  // PLAY against bots: 50 v 50, Bots, PLAY, the Bot level box's OK.
  await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Bot level" });
  await box.waitFor();
  await box.getByRole("radio", { name: /^Medium/ }).click().catch(() => {});
  await box.getByRole("button", { name: "OK", exact: true }).click();
  await page.waitForTimeout(5000);
  await look("5 s after PLAY (bots)");
  await page.waitForTimeout(20000);
  await look("25 s after");
  await page.screenshot({ path: __dirname + "/chunk-fail.png" });
  console.log(`the chunk was asked for ${failed} times; page errors: ${errors.length ? errors.join(" | ") : "none"}`);
  process.exit(0);
})().catch((e) => { console.error(String(e).split("\n").slice(0, 6).join("\n")); process.exit(1); });
