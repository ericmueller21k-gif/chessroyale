// The key sizes every screen change is looked at in (Eric, Dec 4, a standing rule: docs/rules/eric.md, "Every screen"):
// "For any UI change, it has to go through every single thing we've discussed. The tablet, the phone sizes, the desktop sizes...
// the ideas need to hold throughout all of them."
//
// One list (packages/app/src/sizes/key-sizes.json, read by the app's sizes page /sizes too), used by every helper's stills, so no change is
// looked at in only one or two sizes again.
//
// The sheet: every key size of one screen, side by side, labeled, in one picture.
//   node scripts/key-sizes.mjs <out.png> <path> [--theme light|dark] [--base http://localhost:8787] [--wait <css selector>] [--ms 1500]
//   node scripts/key-sizes.mjs <out.png> --scene <id> [--theme light|dark] [...]
//   e.g. node scripts/key-sizes.mjs /tmp/boss.png "/boss?nolanding&debug" --wait .bs-sprite
//        node scripts/key-sizes.mjs /tmp/end.png --scene boss-win --theme light
// A scene (packages/app/src/scenes.ts: home, the shop, every end page, the 1 v 1's start…) opens its screen straight from its address,
// with no game played and no steps: the way to a sheet of any screen behind a game. The server must have the test switches on (local
// `wrangler dev --var TEST_SWITCHES:1`, as the e2e server does). The sheet's pages start past the first-time walkthrough.
// From another script: import { KEY_SIZES, sizesSheet } and pass your own `open(page, size)` to reach a screen that needs steps.
import { chromium } from "playwright";
import LIST from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/** The key sizes (Dec 4). Phones portrait (with touch), a tablet both ways, and computer windows from a small one to a big one. */
export const KEY_SIZES = LIST;

/** The first-time walkthrough's "don't show again" key (packages/app/src/tutorial.ts, TUTORIAL_SEEN_KEY). */
const TUTORIAL_SEEN_KEY = "hunchess.tutorial.dismissed";

/**
 * Takes `open(page, size)` at every key size (each in its own context: a phone's touch and scale, a computer's mouse) and writes one
 * sheet to `out`: each still under its name and size, at half scale. `opts.theme`: the device's light or dark (each context's color
 * scheme); `opts.seen`: every page starts past the first-time walkthrough.
 */
export async function sizesSheet(out, open, sizes = KEY_SIZES, opts = {}) {
  const browser = await chromium.launch();
  const shots = [];
  try {
    for (const s of sizes) {
      const ctx = await browser.newContext({
        viewport: { width: s.width, height: s.height },
        isMobile: s.mobile,
        hasTouch: s.mobile,
        deviceScaleFactor: 1,
        ...(opts.theme ? { colorScheme: opts.theme } : {}),
      });
      if (opts.seen) await ctx.addInitScript((k) => {
        try {
          if (!localStorage.getItem(k)) localStorage.setItem(k, "1");
        } catch {
          /* no storage */
        }
      }, TUTORIAL_SEEN_KEY);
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
  const args = process.argv.slice(2);
  const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const out = args[0];
  const scene = opt("--scene", null);
  const theme = opt("--theme", null);
  const given = args[1] && !args[1].startsWith("--") ? args[1] : null;
  if (!out || (!given && !scene) || (theme && theme !== "light" && theme !== "dark")) {
    console.error("node scripts/key-sizes.mjs <out.png> (<path> | --scene <id>) [--theme light|dark] [--base url] [--wait selector] [--ms 1500]");
    process.exit(1);
  }
  const path = given ?? `/?scene=${encodeURIComponent(scene)}${theme ? `&theme=${theme}` : ""}`;
  const base = opt("--base", "http://localhost:8787");
  const wait = opt("--wait", null);
  const ms = Number(opt("--ms", scene ? "3000" : "1500"));
  await sizesSheet(
    out,
    async (page) => {
      await page.goto(base + path);
      if (wait) await page.waitForSelector(wait);
      await page.waitForTimeout(ms);
    },
    KEY_SIZES,
    { theme, seen: !!scene },
  );
  console.log(out);
}
