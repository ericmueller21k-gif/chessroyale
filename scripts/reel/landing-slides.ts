/**
 * The landing page's mode slides and its stills (Eric, Dec 3; screens/Landing.tsx), under the e2e's local server, in each theme (the
 * `dark` and `light` projects: the game's screens follow the device's):
 *   crowd, duel, squads, boss, town: a scene of the real game on a phone (390 × 844 at 2x), its top 390 × 700 recorded frame by frame to
 *     reports/landing/<scene>-<theme>/ (frames/, frames.txt, marks.json, board.json); scripts/encode-landing.sh cuts each slide's square
 *     loop from it.
 *   whole: the whole page in the project's theme, a phone and a computer at 1440 × 900.
 *   stills: the landing on a phone (the top, then each section) and on computers, dark and light, to reports/landing/stills/ (the dark
 *     project only: it takes both themes itself).
 *   npx playwright test -c scripts/reel/landing.config.ts [-g crowd|duel|squads|boss|town|whole|stills] [--project dark|light]
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { expect, type Browser, type Page } from "@playwright/test";
import { BOARD_SEL, asAdmin, asSignedIn, named, test } from "../../e2e/helpers.ts";
import { chooseMove } from "../../e2e/boss-battle.ts";

const OUT = "reports/landing";
const signInOn = { accounts: true, google: true, email: true, onlineNeedsSignIn: true };
const theme = () => test.info().project.name as "dark" | "light";
/** A phone, in this project's theme. */
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } as const;
/**
 * LP_WIDE=1: a computer's scenes instead (Eric, Dec 3: "a desktop size for desktop"): a 1280 × 720 window, its game screens' computer
 * layouts, the whole window recorded at 1x, to reports/landing/<scene>-<theme>-wide/.
 */
const WIDE = !!process.env.LP_WIDE;
// (LP_WIDE_W: a wider window, the 1280 × 720 frame taken from LP_WIDE_X across: the 50 v 50's computer layout fills its height only
// when wider than 16:9, so it records at 1440 × 720 from x 96, past the side menu.)
const WIDE_W = Number(process.env.LP_WIDE_W ?? 1280);
const SCREEN = WIDE ? ({ viewport: { width: WIDE_W, height: 720 }, deviceScaleFactor: 1 } as const) : PHONE;
const CLIP = WIDE ? { x: Number(process.env.LP_WIDE_X ?? 0), y: 0, width: 1280, height: 720, scale: 1 } : { x: 0, y: 0, width: 390, height: 700, scale: 2 };
const sfx = () => `${theme()}${WIDE ? "-wide" : ""}`;

/** Frames of `page`'s top 390 × 700 from now until `stop()`, as JPEGs with their times; `mark(name)` notes a moment (as record-reel.ts). */
async function recorder(page: Page, scene: string) {
  const dir = `${OUT}/${scene}-${sfx()}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(`${dir}/frames`, { recursive: true });
  const cdp = await page.context().newCDPSession(page);
  const frames: { file: string; t: number }[] = [];
  const marks: Record<string, number> = {};
  let on = true;
  const loop = (async () => {
    while (on) {
      const t = Date.now() / 1000;
      const shot = await cdp
        .send("Page.captureScreenshot", { format: "jpeg", quality: 92, optimizeForSpeed: true, clip: CLIP })
        .catch(() => null);
      if (!shot) continue;
      const file = `f${String(frames.length).padStart(5, "0")}.jpg`;
      writeFileSync(`${dir}/frames/${file}`, Buffer.from(shot.data, "base64"));
      frames.push({ file, t });
    }
  })();
  const t0 = Date.now() / 1000;
  return {
    mark(name: string) {
      marks[name] = Date.now() / 1000 - t0;
      console.log(`${scene}-${sfx()}: ${name} at ${marks[name]!.toFixed(2)} s`);
    },
    async stop() {
      await page.waitForTimeout(300);
      on = false;
      await loop;
      const first = frames[0]?.t ?? t0;
      for (const k of Object.keys(marks)) marks[k] = Math.max(0, marks[k]! - (first - t0));
      const lines = ["ffconcat version 1.0"];
      frames.forEach((f, i) => lines.push(`file frames/${f.file}`, `duration ${((frames[i + 1]?.t ?? f.t + 0.04) - f.t).toFixed(4)}`));
      writeFileSync(`${dir}/frames.txt`, lines.join("\n") + "\n");
      writeFileSync(`${dir}/marks.json`, JSON.stringify(marks, null, 2));
      console.log(`${scene}-${sfx()}: ${frames.length} frames over ${((frames.at(-1)?.t ?? first) - first).toFixed(1)} s`);
    },
  };
}

/** A phone page in this project's theme, its name set, sound off and signed in with chat on. */
async function phone(browser: Browser, name: string) {
  const ctx = await browser.newContext({ ...SCREEN, colorScheme: theme() });
  const page = await ctx.newPage();
  await named(page, name);
  // (A computer's clips: the recording window is wider than 16:9 only so the game fills the frame's height, and at that width a game
  // screen's menu would show its labels (FrontMenu.tsx useMenuLabels: they fit there). Kept to its icons, as on a laptop, so the crop past
  // it (LP_WIDE_X) leaves none of it in the clip.)
  if (WIDE)
    await page.addInitScript(() => {
      // (And the menu itself unseen, its room kept: a screen that centers its content puts it inside the crop. The clips show the game.)
      document.addEventListener("DOMContentLoaded", () => {
        const st = document.createElement("style");
        st.textContent = ".fd-side { visibility: hidden !important; }";
        document.head.append(st);
      });
      const list = DOMTokenList.prototype;
      const add = list.add;
      const toggle = list.toggle;
      list.add = function (...tokens: string[]) {
        return add.apply(this, tokens.filter((t) => t !== "gm-labels"));
      };
      list.toggle = function (token: string, force?: boolean) {
        return token === "gm-labels" ? (this.remove(token), false) : toggle.call(this, token, force as boolean);
      };
    });
  await page.addInitScript(() => {
    try {
      localStorage.setItem("brc.sound", "0");
      localStorage.setItem("brc.chatNoticeSeen", "1");
    } catch {
      // No storage.
    }
  });
  // A signed-in player of age with chat on, as a real player sees a match (Eric, Dec 3): the typed field and our emoji in the chat, not
  // the guest's quick lines. (The account made by a first visit, its email put on it in the local database, chat turned on.)
  await page.goto("/?nolanding");
  await asSignedIn(page, "lp");
  expect((await page.request.patch("/api/me", { data: { chatOn: true } })).status()).toBe(200);
  return page;
}

/** Where a square's middle is on `page`'s big board, either way up. */
async function squareAt(page: Page, sq: string) {
  const box = (await page.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox())!;
  const black = await page
    .locator(`.board-area ${BOARD_SEL.wrap}`)
    .first()
    .evaluate((el) => el.classList.contains("orientation-black"));
  const f = sq.charCodeAt(0) - 97;
  const r = Number(sq[1]) - 1;
  const x = black ? 7 - f : f;
  const y = black ? r : 7 - r;
  return { x: box.x + ((x + 0.5) * box.width) / 8, y: box.y + ((y + 0.5) * box.height) / 8 };
}
/** A move the way a player makes it: tap the piece, tap its square. */
async function tapMove(page: Page, uci: string) {
  const a = await squareAt(page, uci.slice(0, 2));
  await page.mouse.click(a.x, a.y);
  await page.waitForTimeout(140);
  const b = await squareAt(page, uci.slice(2, 4));
  await page.mouse.click(b.x, b.y);
}

/** Where the board sits in the recorded frames (CSS px of the 390 × 700 top), for choosing the slide's square. */
async function noteBoard(page: Page, scene: string) {
  const b = await page
    .locator(`.board-area ${BOARD_SEL.wrap}`)
    .first()
    .boundingBox()
    .catch(() => null);
  if (b) writeFileSync(`${OUT}/${scene}-${sfx()}/board.json`, JSON.stringify({ x: b.x, y: b.y, w: b.width, h: b.height }));
}

const kind = (page: Page) => page.evaluate(() => (window as any).match?.phase?.kind ?? null).catch(() => null);

test("crowd", async ({ browser }) => {
  test.setTimeout(180_000);
  // A solo 50 v 50 against bots (as the reel's scene 1): you pick the engine's move after a moment, like a person; the team's picks
  // gather, then the move is played.
  const page = await phone(browser, "Hunter");
  await page.goto("/?debug&mode=crowd&augments=0&clock=10&nolanding");
  await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio", { name: /^50 v 50/ }).click();
  await page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }).click();
  await page.getByRole("button", { name: "PLAY", exact: true }).click();
  const box = page.getByRole("dialog", { name: "Bot level" });
  const ok = box.getByRole("button", { name: "OK", exact: true });
  if (await ok.isDisabled()) await box.getByRole("radio", { name: /^Medium/ }).click();
  await ok.click();
  await expect.poll(() => kind(page), { timeout: 60_000 }).toBe("play");
  // (A computer's clip shows the chat: you type a line to your team, as a signed-in player does. The bots say their quick lines; in solo
  // they never type.)
  if (WIDE) {
    const field = page.getByRole("textbox", { name: "Send a message" });
    await field.fill("Center first, team");
    await field.press("Enter");
    await expect(page.locator(".qline.you", { hasText: "Center first, team" })).toBeVisible();
  }
  const rec = await recorder(page, "crowd");
  const stopAt = Date.now() + 45_000;
  let last = "";
  while (Date.now() < stopAt) {
    const s = await page.evaluate(() => {
      const m = (window as any).match;
      return m ? { kind: m.phase.kind, key: m.phase.board ? `${m.phase.board.ply}` : "" } : { kind: "none", key: "" };
    });
    if (s.kind === "results") break;
    if (s.kind === "play" && s.key !== last) {
      last = s.key;
      rec.mark(`ply${s.key}`);
      await page.waitForTimeout(2200 + Math.random() * 800);
      await page.evaluate(async () => {
        const m = (window as any).match;
        if (m.phase.kind !== "play") return;
        const top = await Promise.race([m.runner.topMovesFor(m.phase.board.fen), new Promise((r) => setTimeout(() => r(null), 4000))]);
        const fallback = [...(m.runner.planned?.values() ?? [])][0];
        if (m.phase.kind === "play") m.submit(top ? ((top as any)[0]?.move ?? fallback) : fallback);
      });
      rec.mark(`picked${s.key}`);
    }
    await page.waitForTimeout(150);
  }
  await noteBoard(page, "crowd");
  await rec.stop();
});

test("duel", async ({ browser }) => {
  test.setTimeout(180_000);
  // A ranked 1 v 1 between two players who meet in their own pool (as the reel's scene 3), recorded from White's side: the clocks and
  // an opening played with taps.
  const player = async (name: string) => {
    const p = await phone(browser, name);
    await asAdmin(p);
    return p;
  };
  const a = await player("Hunter");
  const b = await player("Knightowl");
  const pool = `lp${Math.random().toString(36).slice(2, 8)}`;
  await a.goto(`/1v1?nolanding&debug&pool=${pool}&rank=gold-2`);
  await b.goto(`/1v1?nolanding&debug&pool=${pool}&rank=gold-3`);
  for (const p of [a, b]) await expect(p.locator(".dv-vote")).toBeVisible({ timeout: 45_000 });
  for (const p of [a, b]) {
    await p.locator(".vote-me").click();
    await p.getByRole("button", { name: "Pick Blitz 3+2" }).click();
  }
  for (const p of [a, b]) await expect(p.locator(".dv-status")).toContainText(/first move/, { timeout: 20_000 });
  const side = async (p: Page) => (await p.locator(".dv-strip.dv-you").getAttribute("data-side")) as "w" | "b";
  const white = (await side(a)) === "w" ? a : b;
  const black = white === a ? b : a;
  // (The two of them say hello in the chat, typed, as signed-in players do.)
  for (const [p, said] of [
    [black, "gl hf"],
    [white, "You too!"],
  ] as const) {
    const field = p.getByRole("textbox", { name: "Send a message" });
    await field.fill(said);
    await field.press("Enter");
    for (const q of [a, b]) await expect(q.locator(".qline", { hasText: said })).toBeVisible();
  }
  const rec = await recorder(white, "duel");
  const line = ["e2e4", "c7c5", "g1f3", "d7d6", "d2d4", "c5d4", "f3d4", "g8f6", "b1c3", "a7a6", "c1e3", "e7e5", "d4b3", "c8e6"];
  for (const [i, uci] of line.entries()) {
    const p = i % 2 === 0 ? white : black;
    await p.waitForTimeout(700 + Math.random() * 900);
    await tapMove(p, uci);
    rec.mark(`move${i + 1}`);
  }
  await white.waitForTimeout(1500);
  await noteBoard(white, "duel");
  await rec.stop();
});

test("squads", async ({ browser }) => {
  test.setTimeout(240_000);
  // A Squads test lobby at Pairs: your partner's pick shows, you pick the same and lock in, and the move is played.
  const page = await phone(browser, "Tess");
  await page.goto("/squads/test/pairs?nolanding&debug&clock=90,0,3,0");
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Skip votes" }).click();
  const rec = await recorder(page, "squads");
  const stopAt = Date.now() + 70_000;
  let picks = 0;
  let lastKey = "";
  while (Date.now() < stopAt && picks < 3) {
    const s = await page.evaluate(() => {
      const q = (window as any).squads;
      const m = q?.lobby && [...q.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(q.myId)));
      const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(q.myId)) : null;
      const partner = d?.players.length === 2 ? d.players.find((x: string) => x !== q.myId) : null;
      return d ? { key: `${m.key}/${m.current.seq}`, fen: m.boards[d.board].fen as string, partner: partner ? ((m.visible[partner] ?? null) as string | null) : null } : null;
    });
    if (s && s.key !== lastKey && s.partner) {
      lastKey = s.key;
      rec.mark(`partner${picks}`);
      await page.waitForTimeout(1200);
      // (Your pick: the partner's own, so the clip shows the two of you agreeing; a legal move else.)
      const mv = /^[a-h][1-8][a-h][1-8]/.test(s.partner) ? s.partner : chooseMove(s.fen, {});
      if (mv) await tapMove(page, mv);
      await page.waitForTimeout(600);
      const lock = page.getByRole("button", { name: /^Lock in/ });
      if (await lock.isVisible().catch(() => false)) await lock.click().catch(() => undefined);
      rec.mark(`picked${picks}`);
      picks++;
    }
    await page.waitForTimeout(200);
  }
  await page.waitForTimeout(2500);
  await noteBoard(page, "squads");
  await rec.stop();
});

test("boss", async ({ browser }) => {
  test.setTimeout(180_000);
  // Ginger (a guest's first boss), alone: a few moves of yours, her Freeze, then her Blizzard (the admins' trigger).
  const page = await phone(browser, "Hunter");
  await asAdmin(page);
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=gingerbread&power=freeze");
  await page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }).click();
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await expect.poll(() => kind(page), { timeout: 60_000 }).toBe("play");
  const rec = await recorder(page, "boss");
  const done = new Set<string>();
  let pressed = false;
  const stopAt = Date.now() + 45_000;
  while (Date.now() < stopAt) {
    const s = await page.evaluate(() => {
      const m = (window as any).match;
      return m?.phase?.kind === "play" && Date.now() >= m.phase.startsAt + 300 ? { fen: m.phase.board.fen as string, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null } : null;
    });
    if (s && !done.has(s.fen)) {
      done.add(s.fen);
      await page.waitForTimeout(900);
      if (done.size >= 3 && !pressed) {
        const t = page.locator(".ult-test");
        if (await t.isEnabled().catch(() => false)) {
          await t.click();
          pressed = true;
          rec.mark("ult");
        }
      }
      const mv = chooseMove(s.fen, { allowed: s.allowed, prefer: () => true });
      if (mv) await tapMove(page, mv).catch(() => undefined);
      rec.mark(`move${done.size}`);
    }
    if ((await kind(page)) === "results") break;
    await page.waitForTimeout(200);
  }
  await noteBoard(page, "boss");
  await rec.stop();
});

test("town", async ({ browser }) => {
  test.setTimeout(240_000);
  // Chess Town by day: you walk round the park past other players (as the reel's scene 2).
  const page = await phone(browser, "Hunter");
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
  // A slow clock (as the reel's town scene: the page's performance.now and its animation frames at a fifth of the speed), so the
  // screenshots, slow on the town's canvas, catch five times the frames; scripts/encode-landing.sh plays it back five times as fast.
  await page.addInitScript(() => {
    const real = performance.now.bind(performance);
    const base = real();
    const map = (t: number) => base + (t - base) * 0.2;
    performance.now = () => map(real());
    const raf = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (cb) => raf((ts) => cb(map(ts)));
  });
  await page.goto("/town?debug&nolanding&sky=day");
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await page.waitForTimeout(4000);
  const you = () => page.evaluate(() => (window as any).__townYou?.() ?? null);
  const rec = await recorder(page, "town");
  rec.mark("start");
  for (const sq of [
    [17, 17],
    [28, 17],
    [28, 12],
    [18, 12],
    [18, 16],
    [24, 16],
    [24, 12],
    [28, 12],
    [28, 17],
    [17, 17],
  ] as const) {
    await page.evaluate((x) => (window as any).__townWalk?.(x), sq);
    await page.waitForTimeout(150);
    await expect.poll(async () => (await you())?.moving, { timeout: 60_000, intervals: [100] }).toBe(false);
    rec.mark(`at${sq.join(",")}`);
  }
  await rec.stop();
});

/** Waits until nothing on the page is still moving (two frames apart). */
const settle = (page: Page) => page.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(f, 400)))));

test("stills", async ({ browser }) => {
  test.skip(theme() !== "dark", "takes both themes itself");
  mkdirSync(`${OUT}/stills`, { recursive: true });
  const notes: string[] = [];
  for (const theme of ["dark", "light"] as const) {
    // A phone: the top, then each section scrolled to the top of the screen.
    {
      const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, colorScheme: theme, reducedMotion: "no-preference" });
      const page = await ctx.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
      await page.goto("/");
      await expect(page.locator(".lp-carousel")).toBeVisible();
      // (Light: the 1 v 1 slide, to show its blurb; a tap on its dot.)
      if (theme === "light") await page.getByRole("tab", { name: "1 v 1" }).click();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/stills/phone-${theme}-1-top.png` });
      for (const [i, sel] of [
        [2, ".landing-signin"],
        [3, ".lp-chess"],
        [4, ".lp-anticheat"],
      ] as const) {
        await page.locator(sel).evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + scrollY - 12));
        await settle(page);
        await page.screenshot({ path: `${OUT}/stills/phone-${theme}-${i}-${sel.replace(/^\.(lp-|landing-)/, "")}.png` });
      }
      const sizes = await page.evaluate(() => {
        const h = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().height);
        return { page: document.documentElement.scrollHeight, sideways: document.documentElement.scrollWidth - innerWidth, slides: h(".lp-slides"), blurbs: h(".lp-blurbs"), carouselBottom: Math.round(document.querySelector(".lp-carousel")!.getBoundingClientRect().bottom + scrollY) };
      });
      notes.push(`phone ${theme}: ${JSON.stringify(sizes)}`);
      await ctx.close();
    }
    // Computers: does it all fit? (1440 × 900 the still; 1280 × 800 and 1920 × 1080 measured.)
    for (const [w, h] of [
      [1440, 900],
      [1280, 800],
      [1920, 1080],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme });
      const page = await ctx.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
      await page.goto("/");
      await expect(page.locator(".lp-carousel")).toBeVisible();
      await page.waitForTimeout(1500);
      if (w === 1440) await page.screenshot({ path: `${OUT}/stills/computer-${theme}-${w}x${h}.png` });
      if (w === 1920 && theme === "dark") await page.screenshot({ path: `${OUT}/stills/computer-${theme}-${w}x${h}.png` });
      const fit = await page.evaluate(() => {
        const over = (s: string) => {
          const e = document.querySelector<HTMLElement>(s);
          return e ? e.scrollHeight - e.clientHeight : null;
        };
        return { pageScroll: [document.documentElement.scrollWidth - innerWidth, document.documentElement.scrollHeight - innerHeight], promisesOver: over(".lp-promises"), sideOver: over(".lp-side"), slide: Math.round(document.querySelector(".lp-slides")!.getBoundingClientRect().width) };
      });
      notes.push(`computer ${w}x${h} ${theme}: ${JSON.stringify(fit)}`);
      await ctx.close();
    }
  }
  console.log(notes.join("\n"));
});

test("whole", async ({ browser }) => {
  // The whole page in this project's theme: a phone (its full length) and a computer at 1440 × 900.
  mkdirSync(`${OUT}/stills`, { recursive: true });
  for (const [name, opts] of [
    ["phone", { ...PHONE }],
    ["computer", { viewport: { width: 1440, height: 900 } }],
  ] as const) {
    const ctx = await browser.newContext({ ...opts, colorScheme: theme() });
    const page = await ctx.newPage();
    await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
    await page.goto("/");
    await expect(page.locator(".lp-carousel")).toBeVisible();
    await page.waitForTimeout(1500);
    await page.screenshot({ path: `${OUT}/stills/whole-${name}-${theme()}.png`, fullPage: true });
    await ctx.close();
  }
});

test("options", async ({ browser }) => {
  // A computer at 1440 × 900 and 1280 × 720, in this project's theme: a still each, whether it fits with no scroll, and where the demo,
  // the wordmark, the caption and the promises' rule are (to compare with an earlier version).
  mkdirSync(`${OUT}/stills/options`, { recursive: true });
  const notes: string[] = [];
  for (const d of ["b"])
    for (const [w, h] of [
      [1440, 900],
      [1280, 720],
    ] as const) {
      const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: theme() });
      const page = await ctx.newPage();
      await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
      await page.goto("/");
      await expect(page.locator(".lp-carousel")).toBeVisible();
      await page.waitForTimeout(1500);
      await page.screenshot({ path: `${OUT}/stills/options/${d}-${w}x${h}-${theme()}.png` });
      const fit = await page.evaluate(() => {
        const over = [...document.querySelectorAll<HTMLElement>(".lp > *, .lp-promises")].filter((e) => e.getBoundingClientRect().bottom > innerHeight + 0.5 || [...e.querySelectorAll("*")].some((c) => c.getBoundingClientRect().bottom > innerHeight + 0.5)).map((e) => e.className);
        const r = (q: string) => document.querySelector(q)!.getBoundingClientRect();
        const at = { demo: [Math.round(r(".lp-slides").left), Math.round(r(".lp-slides").top), Math.round(r(".lp-slides").width)], logo: Math.round(r(".lp-logo").top), signin: Math.round(r(".landing-signin").top), caption: Math.round(r(".lp-blurbs").bottom), rule: Math.round(r(".lp-promises").top), bottom: Math.round(r(".lp-promises").bottom) };
        return { page: document.documentElement.scrollHeight - innerHeight, over, ...at };
      });
      notes.push(`${d} ${w}x${h} ${theme()}: ${JSON.stringify(fit)}`);
      await ctx.close();
    }
  console.log(notes.join("\n"));
});

test("icons", async ({ browser }) => {
  // The badges' options for Eric (Dec 3, the mockup's ?lpicons), in this project's theme.
  mkdirSync(`${OUT}/stills`, { recursive: true });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: theme() });
  const page = await ctx.newPage();
  await page.route("**/api/auth/config", (r) => r.fulfill({ json: signInOn }));
  await page.goto("/?lpicons");
  await expect(page.locator(".lp-icon-sheet")).toBeVisible();
  await page.waitForTimeout(800);
  await page.locator(".lp-icon-sheet").screenshot({ path: `${OUT}/stills/icons-v3-${theme()}.png` });
  await ctx.close();
});
