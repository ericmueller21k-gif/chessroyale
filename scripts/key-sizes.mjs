// The key sizes every screen change is looked at in (Eric, Dec 4, a standing rule: docs/rules/eric.md, "Every screen"):
// "For any UI change, it has to go through every single thing we've discussed. The tablet, the phone sizes, the desktop sizes...
// the ideas need to hold throughout all of them."
//
// One list, used by every helper's stills, so no change is looked at in only one or two sizes again.
//
// The sheet: every key size of one screen, side by side, labeled, in one picture.
//   node scripts/key-sizes.mjs <out.png> <path> [--base http://localhost:8787] [--wait <css selector>] [--ms 1500]
//   e.g. node scripts/key-sizes.mjs /tmp/boss.png "/boss?nolanding&debug" --wait .bs-sprite
// From another script: import { KEY_SIZES, sizesSheet } and pass your own `open(page, size)` to reach a screen that needs steps.
import { chromium } from "playwright";

/** The key sizes (Dec 4). Phones portrait (with touch), a tablet both ways, and computer windows from a small one to a big one. */
export const KEY_SIZES = [
  { name: "small phone", width: 360, height: 640, mobile: true },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "big phone", width: 430, height: 932, mobile: true },
  { name: "tablet", width: 768, height: 1024, mobile: true },
  { name: "tablet across", width: 1024, height: 768, mobile: true },
  { name: "small window", width: 900, height: 700, mobile: false },
  { name: "laptop", width: 1366, height: 768, mobile: false },
  { name: "desktop", width: 1920, height: 1080, mobile: false },
];

/**
 * Takes `open(page, size)` at every key size (each in its own context: a phone's touch and scale, a computer's mouse) and writes one
 * sheet to `out`: each still under its name and size, at half scale.
 */
export async function sizesSheet(out, open, sizes = KEY_SIZES) {
  const browser = await chromium.launch();
  const shots = [];
  try {
    for (const s of sizes) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      await open(page, s);
      shots.push({ s, png: (await page.screenshot()).toString("base64") });
      await ctx.close();
    }
    const page = await browser.newPage({ viewport: { width: 2400, height: 800 } });
    const cells = shots
      .map(({ s, png }) => `<figure><figcaption>${s.name} · ${s.width} × ${s.height}</figcaption><img src="data:image/png;base64,${png}" style="width:${s.width / 2}px"></figure>`)
      .join("");
    await page.setContent(
      `<body style="margin:0;padding:16px;background:#222;font:600 14px system-ui;color:#eee;display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${cells}</body>` +
        `<style>figure{margin:0}figcaption{margin-bottom:6px}img{display:block;border:1px solid #555}</style>`,
    );
    await page.screenshot({ path: out, fullPage: true });
  } finally {
    await browser.close();
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [out, path, ...rest] = process.argv.slice(2);
  if (!out || !path) {
    console.error("node scripts/key-sizes.mjs <out.png> <path> [--base url] [--wait selector] [--ms 1500]");
    process.exit(1);
  }
  const opt = (k, d) => (rest.includes(k) ? rest[rest.indexOf(k) + 1] : d);
  const base = opt("--base", "http://localhost:8787");
  const wait = opt("--wait", null);
  const ms = Number(opt("--ms", "1500"));
  await sizesSheet(out, async (page) => {
    await page.goto(base + path);
    if (wait) await page.waitForSelector(wait);
    await page.waitForTimeout(ms);
  });
  console.log(out);
}
