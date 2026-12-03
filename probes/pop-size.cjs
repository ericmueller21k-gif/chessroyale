// Review probe (PR #1218): the key pop-up's box for every line it can show, at 320 and 428 px, with the app's own stylesheet.
const { chromium } = require("playwright");
const fs = require("fs");
const css = fs.readFileSync(process.argv[2], "utf8");
const lines = {
  ask: "Buy a Crate Key for 100 coins?",
  short: "You need 100 coins. You have 99.",
  bought1: "You bought a Crate Key. You have 1 crate key.",
  bought132: "You bought a Crate Key. You have 132 crate keys.",
  retry: "That didn't go through. Try again.",
  paused: "The shop is resting for a bit. Back soon.",
  safari: "Load failed",
  chrome: "Failed to fetch",
  firefox: "NetworkError when attempting to fetch resource.",
  gate: "You're signed out of the site.",
};
const pop = (text, done) => `<div class="locker-dialog-back"><div class="shop-pop shop-pop-key" role="dialog"><p>${text}</p><span class="shop-pop-buttons">${
  done ? '<button class="btn btn-small btn-primary">Go to Crates</button><button class="btn btn-small">Done</button>' : '<button class="btn btn-small btn-primary">Buy</button><button class="btn btn-small">Cancel</button>'
}</span></div></div>`;
(async () => {
  const browser = await chromium.launch();
  for (const width of [320, 428]) {
    const page = await browser.newPage({ viewport: { width, height: 700 } });
    const out = [];
    for (const [k, t] of Object.entries(lines)) {
      await page.setContent(`<!doctype html><html><head><style>${css}</style></head><body>${pop(t, k.startsWith("bought"))}</body></html>`);
      const b = await page.locator(".shop-pop").boundingBox();
      out.push(`${k}=${Math.round(b.width)}x${Math.round(b.height)}`);
    }
    console.log(width, out.join(" "));
  }
  await browser.close();
})();
