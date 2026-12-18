// Every boss, every key size, with your pawn (Eric, Dec 5: "we haven't actually audited and gone and looked at every boss on every
// different screen size with a pawn and seen how it looks"; docs/decisions/2026-12-05-boss-room-every-size.md). For each boss (and the
// God King beside your pawn in the dock), at every size in KEY_SIZES (scripts/key-sizes.mjs): the battle as your turn waits (his bar
// on a phone, beside the board on a computer), his cast on a phone (a power brought at once, `cast=` below), and the result screen
// after a resign (his attack, then his victory). Writes one still per cell and a sheet per screen: rows the bosses, columns the sizes.
// Prints, and writes to `<out>/boxes.json`, each figure's painted box against the window: anything clipped is listed.
//   node scripts/stills-boss-room.mjs <out-dir> [boss ids, comma-separated, default all] [screens: play,results,cast (default all)]
// Needs the app and API on http://localhost:8788 (E2E_PORT) with test switches on (as playwright.config.ts starts it).
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { resolve, join } from "node:path";
import { chromium } from "@playwright/test";
import { Chess } from "chess.js";
import { KEY_SIZES } from "./key-sizes.mjs";

const [outArg = "boss-room", bossArg = "", screenArg = "play,results,cast"] = process.argv.slice(2);
const out = resolve(outArg);
const base = process.env.BASE || `http://localhost:${process.env.E2E_PORT || 8788}`;
const ALL = ["clown", "gingerbread", "grex", "hollow", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "moo", "gardener", "tiger", "folio", "timber", "dash", "zebra", "recluse", "chandy", "birdie", "stranger"];
const bosses = bossArg ? bossArg.split(",") : ALL;
const screens = screenArg.split(",");
/** A power each boss casts from the board's corner on a phone (`?power=`), for the cast still; none: he has no corner cast. */
const CAST = { clown: "pie", gingerbread: "freeze", grex: "sparkler", bigboy: "blocks", sawyer: "cuts", alfil: "tusks", hopper: "carrotpatch", smudgy: "repaint", moo: "moonbeam", gardener: "water", tiger: "hoops", folio: "draft", timber: "gnaw", zebra: "dough", chandy: "scatter", birdie: "train", stranger: "frostfire" };
for (const s of screens) mkdirSync(join(out, s), { recursive: true });

const browser = await chromium.launch(process.env.PW_CHROMIUM ? { executablePath: process.env.PW_CHROMIUM } : {});
const boxes = existsSync(join(out, "boxes.json")) ? JSON.parse(readFileSync(join(out, "boxes.json"), "utf8")) : {};

/** Every figure's painted box on the page (its canvas's opaque pixels, mirrored or not), and the window. */
const measure = (page) =>
  page.evaluate(() => {
    const painted = (cv) => {
      const r = cv.getBoundingClientRect();
      if (!r.width || !cv.width) return null;
      let d;
      try {
        d = cv.getContext("2d").getImageData(0, 0, cv.width, cv.height).data;
      } catch {
        return null;
      }
      let x0 = cv.width, x1 = -1, y0 = cv.height, y1 = -1;
      for (let y = 0; y < cv.height; y++)
        for (let x = 0; x < cv.width; x++)
          if (d[(y * cv.width + x) * 4 + 3] > 0) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
      if (x1 < 0) return null;
      const k = r.width / cv.width, ky = r.height / cv.height;
      const m = new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0 || (cv.closest(".pm-mirror, .bc-mirror, .flip") ?? null) !== null;
      const left = m ? r.right - (x1 + 1) * k : r.left + x0 * k;
      return [Math.round(left), Math.round(r.top + y0 * ky), Math.round(left + (x1 + 1 - x0) * k), Math.round(r.top + (y1 + 1) * ky)];
    };
    const vis = (q) => [...document.querySelectorAll(q)].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden");
    const figs = {};
    const boss = vis(".boss-char .boss-char-sprite, .rd-attack canvas, .pm-caster canvas");
    boss.forEach((cv, i) => (figs[`boss${i ? i : ""}`] = painted(cv)));
    vis(".gk-unit .gk-canvas").forEach((cv, i) => (figs[`king${i ? i : ""}`] = painted(cv)));
    const pawn = vis(".you-pawn-bob, .rd-pawn .you-pawn")[0]?.getBoundingClientRect();
    if (pawn) figs.pawn = [pawn.left, pawn.top, pawn.right, pawn.bottom].map(Math.round);
    return { figs, win: [innerWidth, innerHeight], scroll: document.documentElement.scrollWidth > document.documentElement.clientWidth };
  });

const clipped = (m) =>
  Object.entries(m.figs)
    .filter(([, b]) => b && (b[0] < 0 || b[1] < 0 || b[2] > m.win[0] || b[3] > m.win[1]))
    .map(([k, b]) => `${k} ${b.join(",")}`);

async function one(ctx, size, boss) {
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log(boss, size.name, "pageerror", e.message));
  const go = async (extra) => {
    await page.goto(`${base}/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${boss}${boss === "recluse" ? "&form=adult" : ""}${extra}`);
    await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    const t0 = Date.now();
    while (Date.now() - t0 < 60_000 && (await page.evaluate(() => window.match?.phase?.kind ?? null)) !== "play") await page.waitForTimeout(200);
  };
  const tag = `${boss}-${size.width}x${size.height}`;
  const shot = async (screen) => {
    const m = await measure(page);
    (boxes[screen] ??= {})[tag] = m;
    const c = clipped(m);
    if (c.length || m.scroll) console.log(`CLIPPED ${screen} ${tag}: ${c.join("; ")}${m.scroll ? " (page scrolls sideways)" : ""}`);
    await page.screenshot({ path: join(out, screen, `${tag}.png`) });
  };
  try {
    if (screens.includes("play") || screens.includes("results")) {
      await go("");
      await page.waitForTimeout(1500);
      if (screens.includes("play")) await shot("play");
      if (screens.includes("results")) {
        await page.evaluate(() => window.match.phase.kind === "play" && window.match.resign());
        const t0 = Date.now();
        while (Date.now() - t0 < 30_000 && (await page.evaluate(() => window.match?.phase?.kind ?? null)) !== "results") await page.waitForTimeout(200);
        // (His attack where he stands, then his victory: the still after it, as the screen settles.)
        await page.waitForTimeout(3500);
        await shot("results");
      }
    }
    // A phone's cast (no corner on a computer: he casts where he stands, as the play still shows).
    if (screens.includes("cast") && CAST[boss] && !(size.width >= 900 && size.height >= 600)) {
      await go(`&power=${CAST[boss]}`);
      // (The power's moment: the first frame his cast box shows, and its cue a little after.)
      const t0 = Date.now();
      let seen = false;
      while (Date.now() - t0 < 60_000) {
        const k = await page.evaluate(() => window.match?.phase?.kind ?? null);
        if (await page.locator(".pm-caster canvas").count()) {
          seen = true;
          break;
        }
        // (Your move when it's asked: the power comes as your turn begins, or after it.)
        if (k === "play") {
          const st = await page.evaluate(() => {
            const m = window.match;
            return m.phase.kind === "play" ? { fen: m.phase.board?.fen, allowed: m.phase.allowed ?? null } : null;
          });
          if (st?.fen) {
            const c = new Chess(st.fen);
            const legal = c.moves({ verbose: true }).filter((x) => !st.allowed || st.allowed.includes(x.lan));
            const mv = (legal.find((x) => !x.captured && x.piece === "p") ?? legal[0])?.lan;
            if (mv) await page.evaluate(([mv, f]) => window.match.phase.kind === "play" && window.match.phase.board.fen === f && window.match.submit(mv), [mv, st.fen]).catch(() => undefined);
          }
        }
        await page.waitForTimeout(150);
      }
      if (seen) {
        await page.waitForTimeout(700);
        await shot("cast");
      } else console.log(`NO CAST ${tag}`);
    }
  } catch (e) {
    console.log(`FAILED ${tag}: ${e.message.split("\n")[0]}`);
  }
  await page.close();
}

// Four sizes at once (each its own context: a phone's touch and scale, a computer's mouse).
const queue = [...KEY_SIZES];
await Promise.all(
  [0, 1, 2, 3].map(async () => {
    for (let s; (s = queue.shift()); ) {
      const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: 1 });
      await ctx.addInitScript(() => localStorage.setItem("hunchess.tutorial.dismissed", "1"));
      // (An admin's profile, as e2e/helpers.ts asAdmin: a boss unlocked by a win (the Stranger) is met too.)
      await ctx.route("**/api/me*", async (route) => {
        const r = route.request();
        if (!(r.method() === "GET" || (r.method() === "POST" && new URL(r.url()).pathname === "/api/me"))) return route.continue();
        try {
          const res = await route.fetch();
          const body = await res.json().catch(() => null);
          await route.fulfill({ response: res, json: body ? { ...body, admin: true } : body });
        } catch {}
      });
      for (const b of bosses) await one(ctx, s, b);
      await ctx.close();
      console.log("done", s.name);
    }
  }),
);
writeFileSync(join(out, "boxes.json"), JSON.stringify(boxes, null, 1));

// The sheets: one per screen, rows the bosses, columns the sizes, each still at a fixed height.
const H = 300;
for (const screen of screens) {
  const rows = bosses
    .map((b) => {
      const cells = KEY_SIZES.map((s) => {
        const f = join(out, screen, `${b}-${s.width}x${s.height}.png`);
        return existsSync(f) ? `<td><img src="data:image/png;base64,${readFileSync(f).toString("base64")}" style="height:${H}px"></td>` : `<td class="none">—</td>`;
      }).join("");
      return `<tr><th>${b}</th>${cells}</tr>`;
    })
    .join("");
  const head = KEY_SIZES.map((s) => `<th>${s.name}<br>${s.width} × ${s.height}</th>`).join("");
  const page = await browser.newPage({ viewport: { width: 3200, height: 800 } });
  await page.setContent(
    `<body style="margin:0;padding:12px;background:#222;font:600 13px system-ui;color:#eee"><table><tr><th>${screen}</th>${head}</tr>${rows}</table></body>` +
      `<style>td,th{padding:4px;vertical-align:top;text-align:left}img{display:block;border:1px solid #555}.none{color:#777}</style>`,
  );
  await page.screenshot({ path: join(out, `sheet-${screen}.png`), fullPage: true });
  await page.close();
}
await browser.close();
console.log(out);
