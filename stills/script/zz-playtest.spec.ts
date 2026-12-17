// A playtest helper's script (never committed): plays 50 v 50 at every key size and saves stills and layout probes.
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import { chatTyper, engineTop, matchScreens, named, pickMode, startBotLevel, submitMove, test } from "./helpers.ts";

const OUT = process.env.PT_OUT || "/tmp/pt";
const SIZES = JSON.parse(readFileSync(new URL("../packages/app/src/sizes/key-sizes.json", import.meta.url), "utf8")) as { name: string; width: number; height: number; mobile: boolean }[];
const ONLY = process.env.PT_ONLY ? new RegExp(process.env.PT_ONLY) : null;
const PATHS = (process.env.PT_PATHS || "online,bots").split(",");
const BOTS_ONLY = process.env.PT_BOTS_ONLY ? new RegExp(process.env.PT_BOTS_ONLY) : null;
const ONLINE_ONLY = process.env.PT_ONLINE_ONLY ? new RegExp(process.env.PT_ONLINE_ONLY) : null;
test.describe.configure({ mode: "parallel" });
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "gone");

/** Installed in every page: a frame-gap meter and a sampler of the main boxes' places. */
function instrument() {
  const w = window as any;
  const ph = () => w.match?.phase?.kind ?? "none";
  w.__fr = { n: 0, over50: 0, over100: 0, over250: 0, worst: [] as { gap: number; phase: string; at: number }[] };
  let last = performance.now();
  const tick = (t: number) => {
    const gap = t - last;
    last = t;
    if (!document.hidden) {
      w.__fr.n++;
      if (gap > 50) w.__fr.over50++;
      if (gap > 100) w.__fr.over100++;
      if (gap > 250) {
        w.__fr.over250++;
        w.__fr.worst.push({ gap: Math.round(gap), phase: ph(), at: Math.round(t) });
        if (w.__fr.worst.length > 40) w.__fr.worst.shift();
      }
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  // The boxes: every element down to a depth, by its class path, with each distinct rect it had and the phases it had it in.
  w.__boxes = new Map<string, Map<string, { phases: Set<string>; n: number }>>();
  const walk = (el: Element, path: string, depth: number) => {
    if (depth > 7) return;
    for (const c of Array.from(el.children)) {
      const cls = typeof c.className === "string" ? c.className.trim().split(/\s+/)[0] : "";
      if (!cls) {
        walk(c, path, depth + 1);
        continue;
      }
      const key = `${path} .${cls}`;
      const r = c.getBoundingClientRect();
      if (r.width * r.height > 1500) {
        const rect = `${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
        const k2 = `${innerWidth}x${innerHeight}|${key}`;
        if (!w.__boxes.has(k2)) w.__boxes.set(k2, new Map());
        const m = w.__boxes.get(k2);
        if (!m.has(rect)) m.set(rect, { phases: new Set(), n: 0 });
        const e = m.get(rect);
        e.phases.add(ph());
        e.n++;
      }
      walk(c, key, depth + 1);
    }
  };
  setInterval(() => {
    if (!w.match || !document.body || w.__noBoxes) return;
    try {
      walk(document.body, "", 0);
    } catch {
      /* mid-render */
    }
  }, 300);
}

/** What a still can't say by itself: spill, scrollers, small targets, small text, clipped text, things past the edge. */
function probe() {
  const vis = (e: Element) => {
    const r = e.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const s = getComputedStyle(e);
    if (s.visibility === "hidden" || s.display === "none" || Number(s.opacity) === 0) return false;
    return r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  const cls = (e: Element) => `${e.tagName.toLowerCase()}.${typeof e.className === "string" ? e.className.trim().split(/\s+/).slice(0, 2).join(".") : ""}`;
  const txt = (e: Element) => ((e as HTMLElement).innerText || e.getAttribute("aria-label") || "").trim().replace(/\s+/g, " ").slice(0, 40);
  const clipped = (e: Element) => {
    for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) {
      const s = getComputedStyle(p);
      if (s.overflowX !== "visible" || s.overflowY !== "visible") return true;
    }
    return false;
  };
  const all = Array.from(document.querySelectorAll("body *")).filter(vis);
  const spillX = document.documentElement.scrollWidth - innerWidth;
  const spillY = document.documentElement.scrollHeight - innerHeight;
  const scrollers = all
    .filter((e) => {
      const s = getComputedStyle(e);
      return (/(auto|scroll)/.test(s.overflowY) && e.scrollHeight > e.clientHeight + 2) || (/(auto|scroll)/.test(s.overflowX) && e.scrollWidth > e.clientWidth + 2);
    })
    .map((e) => `${cls(e)} ${e.clientWidth}x${e.clientHeight} holds ${e.scrollWidth}x${e.scrollHeight}`)
    .slice(0, 12);
  const past = all
    .filter((e) => {
      const r = e.getBoundingClientRect();
      return (r.right > innerWidth + 1 || r.left < -1 || (spillY <= 0 && r.bottom > innerHeight + 1) || r.top < -1) && !clipped(e) && getComputedStyle(e).position !== "fixed";
    })
    .map((e) => {
      const r = e.getBoundingClientRect();
      return `${cls(e)} [${Math.round(r.left)},${Math.round(r.top)} → ${Math.round(r.right)},${Math.round(r.bottom)}] "${txt(e)}"`;
    })
    .slice(0, 12);
  const taps = all
    .filter((e) => e.matches("button, a[href], [role=button], [role=radio], [role=switch], [role=tab], [role=checkbox], input, select"))
    .map((e) => {
      const r = e.getBoundingClientRect();
      return { what: `${cls(e)} "${txt(e)}"`, w: Math.round(r.width), h: Math.round(r.height), off: (e as HTMLButtonElement).disabled === true };
    });
  const small = taps.filter((t) => Math.min(t.w, t.h) < 40).map((t) => `${t.what} ${t.w}x${t.h}${t.off ? " (off)" : ""}`).slice(0, 25);
  const tiny = new Map<string, string>();
  const cut: string[] = [];
  for (const e of all) {
    const own = Array.from(e.childNodes).some((n) => n.nodeType === 3 && (n.textContent ?? "").trim().length > 0);
    if (!own) continue;
    const s = getComputedStyle(e);
    const fs = parseFloat(s.fontSize);
    if (fs < 11 && !tiny.has(cls(e))) tiny.set(cls(e), `${fs}px "${txt(e)}"`);
    if ((e.scrollWidth > e.clientWidth + 1 && s.overflowX !== "visible") || (e.scrollHeight > e.clientHeight + 2 && s.overflowY === "hidden")) cut.push(`${cls(e)} "${txt(e)}" ${e.clientWidth}x${e.clientHeight} holds ${e.scrollWidth}x${e.scrollHeight}`);
  }
  const board = document.querySelector(".board-wrap .board")?.getBoundingClientRect();
  return {
    view: `${innerWidth}x${innerHeight}`,
    spillX,
    spillY,
    scrollers,
    past,
    small,
    tiny: Array.from(tiny, ([k, v]) => `${k} ${v}`).slice(0, 20),
    cut: cut.slice(0, 15),
    board: board ? `${Math.round(board.left)},${Math.round(board.top)} ${Math.round(board.width)}x${Math.round(board.height)}` : null,
    buttons: taps.map((t) => t.what.replace(/^.*? "/, '"')).slice(0, 40).join(" | "),
  };
}

class Run {
  n = 0;
  dir: string;
  constructor(public id: string, public page: Page) {
    this.dir = join(OUT, id);
    mkdirSync(this.dir, { recursive: true });
    page.on("console", (m) => {
      if (m.type() === "error" || /^pen: /.test(m.text())) this.log({ console: m.text().slice(0, 400), url: m.location().url });
    });
    page.on("pageerror", (e) => this.log({ pageerror: String(e).slice(0, 600) }));
    page.on("requestfailed", (r) => this.log({ requestfailed: `${r.method()} ${r.url().slice(0, 160)} ${r.failure()?.errorText}` }));
    page.on("response", (r) => {
      if (r.status() >= 400) this.log({ http: `${r.status()} ${r.request().method()} ${r.url().slice(0, 160)}` });
    });
  }
  log(o: object) {
    appendFileSync(join(this.dir, "log.jsonl"), JSON.stringify({ at: new Date().toISOString().slice(11, 19), ...o }) + "\n");
  }
  async shot(step: string, full = false) {
    const name = `${String(++this.n).padStart(2, "0")}-${step}`;
    try {
      await this.page.screenshot({ path: join(this.dir, `${name}.png`), fullPage: full, animations: "allow" });
      const p = await this.page.evaluate(probe);
      this.log({ shot: name, phase: await phase(this.page), ...p });
    } catch (e) {
      this.log({ shot: name, failed: String(e).slice(0, 300) });
    }
  }
  async wrapUp() {
    const out = await this.page
      .evaluate(() => {
        const w = window as any;
        const moved: { key: string; rects: { rect: string; phases: string[]; n: number }[] }[] = [];
        for (const [key, m] of (w.__boxes ?? new Map()) as Map<string, Map<string, { phases: Set<string>; n: number }>>) {
          if (m.size < 2) continue;
          moved.push({ key, rects: Array.from(m, ([rect, e]) => ({ rect, phases: Array.from(e.phases), n: e.n })).sort((a, b) => b.n - a.n).slice(0, 6) });
        }
        return { frames: w.__fr, moved };
      })
      .catch((e) => ({ failed: String(e) }));
    this.log({ wrapUp: out });
  }
}

async function open(browser: import("@playwright/test").Browser, s: (typeof SIZES)[number], theme: "light" | "dark", id: string) {
  const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, isMobile: s.mobile, hasTouch: s.mobile, deviceScaleFactor: s.mobile ? 2 : 1, colorScheme: theme });
  await ctx.addInitScript(instrument);
  const page = await ctx.newPage();
  page.setDefaultTimeout(10_000);
  return { ctx, page, run: new Run(id, page) };
}

const tap = (page: Page, s: { mobile: boolean }, sel: import("@playwright/test").Locator) => (s.mobile ? sel.tap() : sel.click());

/** The three pre-game votes: a still as each opens, a vote by a tap on a zone, a still of the vote in and of the result. */
async function votes(run: Run, s: (typeof SIZES)[number]) {
  const { page } = run;
  let seen = 0;
  let lastTitle = "";
  const stopAt = Date.now() + 120_000;
  while (Date.now() < stopAt) {
    const p = await phase(page);
    if (p !== "vote" && p !== "lobby" && p !== "none" && p !== "voteResult") break;
    const title = await page.locator(".vote-screen h1, .vote-screen h2").first().innerText({ timeout: 500 }).catch(() => "");
    if (title && title !== lastTitle) {
      lastTitle = title;
      seen++;
      await page.waitForTimeout(700);
      await run.shot(`vote${seen}-open`);
      const zones = page.locator(".vote-zone");
      const n = await zones.count();
      if (n) {
        const card = page.locator(".vote-card").nth(seen % n);
        if (seen === 2) {
          // (The second vote by a tap on the zone itself, at its middle.)
          const b = await zones.nth(seen % n).boundingBox();
          if (b) await (s.mobile ? page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2) : page.mouse.click(b.x + b.width / 2, b.y + b.height / 2));
        } else await tap(page, s, card).catch((e) => run.log({ voteTap: String(e).slice(0, 200) }));
        run.log({ myVote: await page.evaluate(() => (window as any).match?.myVote ?? null).catch(() => "?") });
        await page.waitForTimeout(900);
        await run.shot(`vote${seen}-voted`);
      }
      // The result's banner: wait for anything that reads as one.
      const t0 = Date.now();
      while (Date.now() - t0 < 14_000) {
        const now = await page.locator(".vote-screen h1, .vote-screen h2").first().innerText({ timeout: 300 }).catch(() => "");
        const banner = await page.locator(".vote-banner, .vote-result, .vote-winner").first().isVisible().catch(() => false);
        if (banner || now !== title || (await phase(page)) !== "vote") break;
        await page.waitForTimeout(200);
      }
      await page.waitForTimeout(350);
      await run.shot(`vote${seen}-result`);
    }
    await page.waitForTimeout(200);
  }
  run.log({ votesSeen: seen });
}

async function playOne(page: Page) {
  const best = await engineTop(page, "judged", 9_000).catch(() => null);
  const pick = best?.top[0]
    ? { fen: best.fen, move: best.top[0].move }
    : await page.evaluate(() => {
        const m = (window as any).match;
        if (m.phase.kind !== "play") return null;
        return { fen: m.phase.board.fen as string, move: [...(m.runner?.planned?.values() ?? [])][0] as string };
      });
  await submitMove(page, pick?.move, pick?.fen);
  return !!pick?.move;
}

async function matchExtras(run: Run, s: (typeof SIZES)[number]) {
  const { page } = run;
  // The gear's list.
  const gear = page.getByRole("button", { name: "Match options" });
  if (await gear.isVisible().catch(() => false)) {
    await tap(page, s, gear).catch(() => {});
    await page.waitForTimeout(500);
    await run.shot("match-options");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
  } else run.log({ note: "no Match options button visible" });
}

async function results(run: Run, s: (typeof SIZES)[number]) {
  const { page } = run;
  await page.waitForTimeout(1500);
  await run.shot("results-early");
  await page.waitForTimeout(7000);
  await run.shot("results");
  await run.shot("results-full", true);
  const why = page.getByRole("button", { name: /^(Your game, move by move|Why you went out)$/ });
  if (await why.isVisible().catch(() => false)) {
    await tap(page, s, why).catch(() => {});
    await page.waitForTimeout(800);
    await run.shot("results-move-by-move");
    await page.getByRole("dialog", { name: "Your game, move by move" }).getByRole("button", { name: "Close" }).click({ timeout: 3000 }).catch(() => page.keyboard.press("Escape"));
    await page.waitForTimeout(400);
  } else run.log({ note: "no move-by-move button on the results" });
}

async function backHome(run: Run, s: (typeof SIZES)[number]) {
  const { page } = run;
  const home = page.getByRole("button", { name: /^Home$/ }).last();
  if (await home.isVisible().catch(() => false)) {
    await home.scrollIntoViewIfNeeded().catch(() => {});
    await tap(page, s, home).catch((e) => run.log({ homeTap: String(e).slice(0, 200) }));
    await page.waitForTimeout(2500);
    await run.shot("back-home");
  } else run.log({ note: "no Home button on the results" });
}

for (const s of SIZES)
  for (const theme of ["light", "dark"] as const) {
    const id = `${s.name.replace(/ /g, "-")}-${theme}`;
    if (ONLY && !ONLY.test(id)) continue;

    // Online: the front door, the Solo queue (bots fill at 8 s on the test server), its chat, the real votes, a few moves at the real
    // pace, the gear's list, chat, a resign, the end page, home.
    if (PATHS.includes("online") && (!ONLINE_ONLY || ONLINE_ONLY.test(id)))
      test(`online ${id}`, async ({ browser }) => {
        test.setTimeout(9 * 60_000);
        const { ctx, page, run } = await open(browser, s, theme, `online-${id}`);
        await named(page, "Playtester");
        await page.goto(`/?debug&pool=pt-${id}-${Date.now().toString(36)}`);
        await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 60_000 });
        await page.waitForTimeout(2500);
        await run.shot("home");
        await chatTyper(page);
        await page.waitForTimeout(2000);
        await run.shot("home-signed-in");
        await pickMode(page, "50 v 50");
        await page.waitForTimeout(600);
        await run.shot("home-5050-picked");
        await matchScreens(page);
        await tap(page, s, page.getByRole("button", { name: "PLAY", exact: true }));
        await page.waitForTimeout(1500);
        await run.shot("queue-1");
        await page.waitForTimeout(3500);
        await run.shot("queue-2");
        // The queue's quick chat, if it's there.
        const quick = page.getByRole("button", { name: "Quick chat: your lines" }).first();
        if (await quick.isVisible().catch(() => false)) {
          await tap(page, s, quick).catch(() => {});
          await page.waitForTimeout(500);
          await run.shot("queue-quick-chat");
          await page.locator(".qtype .qchip", { hasText: "Have fun!" }).first().click({ timeout: 2000 }).catch(() => {});
        }
        await page.waitForTimeout(1500);
        await run.shot("queue-3");
        await votes(run, s);
        const seen = new Set<string>();
        let plies = 0;
        let extras = false;
        const stopAt = Date.now() + 4 * 60_000;
        while (Date.now() < stopAt) {
          const p = await phase(page);
          if (p === "results" || p === "gone") break;
          if (!seen.has(p)) {
            seen.add(p);
            await page.waitForTimeout(p === "reveal" ? 500 : 1200);
            await run.shot(`match-${p}`);
          }
          if (p === "play") {
            if (plies === 1 && !extras) {
              extras = true;
              await matchExtras(run, s);
              // Chat: whatever opens it.
              const chat = page.getByRole("button", { name: /chat/i }).first();
              run.log({ chatButtons: await page.getByRole("button", { name: /chat/i }).allInnerTexts().catch(() => []) });
              if (await chat.isVisible().catch(() => false)) {
                await tap(page, s, chat).catch(() => {});
                await page.waitForTimeout(600);
                await run.shot("match-chat-open");
              }
            }
            if (await playOne(page)) {
              plies++;
              await page.waitForTimeout(900);
              await run.shot(`match-picked-${plies}`);
            }
            if (plies >= 3 && seen.has("watching") && seen.has("reveal")) break;
          }
          await page.waitForTimeout(250);
        }
        run.log({ phasesSeen: [...seen], plies });
        // Resign: the gear, Resign, its confirm.
        if ((await phase(page)) !== "results") {
          await tap(page, s, page.getByRole("button", { name: "Match options" }));
          await tap(page, s, page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }));
          await page.waitForTimeout(500);
          await run.shot("resign-confirm");
          await tap(page, s, page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }));
        }
        await page.waitForFunction(() => (window as any).match?.phase.kind === "results", null, { timeout: 30_000 }).catch(() => run.log({ note: "no results after resign" }));
        await results(run, s);
        await run.wrapUp();
        await backHome(run, s);
        await ctx.close();
      });

    // Bots: a whole match at the quick pace (a cut every move), to its end page; a window resized and a tablet turned mid-match.
    if (PATHS.includes("bots") && (!BOTS_ONLY || BOTS_ONLY.test(id)))
      test(`bots ${id}`, async ({ browser }) => {
        test.setTimeout(14 * 60_000);
        const { ctx, page, run } = await open(browser, s, theme, `bots-${id}`);
        await named(page, "Playtester");
        await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=20&limit=14");
        await page.getByRole("button", { name: "PLAY", exact: true }).waitFor({ timeout: 60_000 });
        await pickMode(page);
        await tap(page, s, page.getByRole("radiogroup", { name: "Matchmaking" }).getByRole("radio", { name: /^Bots/ }));
        await page.waitForTimeout(500);
        await run.shot("home-bots-picked");
        await tap(page, s, page.getByRole("button", { name: "PLAY", exact: true }));
        await page.getByRole("dialog", { name: "Bot level" }).waitFor();
        await page.waitForTimeout(400);
        await run.shot("bot-level");
        await startBotLevel(page);
        await page.waitForTimeout(1200);
        await run.shot("seats-filling");
        await votes(run, s);
        const seen = new Map<string, number>();
        let plies = 0;
        let resized = false;
        let outShot = false;
        const stopAt = Date.now() + 11 * 60_000;
        let prev = "";
        while (Date.now() < stopAt) {
          const p = await phase(page);
          if (p === "results" || p === "gone") break;
          if (p !== prev) {
            prev = p;
            const k = (seen.get(p) ?? 0) + 1;
            seen.set(p, k);
            if (k <= 2 || (p === "stageBreak" && k <= 4)) {
              await page.waitForTimeout(p === "reveal" ? 350 : p === "stageBreak" ? 2500 : 900);
              await run.shot(`match-${p}-${k}`);
              if (p === "stageBreak") {
                await page.waitForTimeout(3500);
                await run.shot(`match-${p}-${k}-later`);
              }
            }
          }
          const out = await page.evaluate(() => (window as any).match?.standings?.().find((x: any) => x.isYou)?.outAtMove ?? null).catch(() => null);
          if (out !== null && !outShot && p !== "stageBreak") {
            outShot = true;
            await page.waitForTimeout(800);
            await run.shot("match-out-watching");
          }
          if (p === "play") {
            if (plies === 1 && !resized) {
              resized = true;
              // A window dragged to other sizes; a tablet turned; a phone turned on its side.
              const others = s.mobile ? [{ width: s.height, height: s.width }] : SIZES.filter((o) => !o.mobile && o.width !== s.width);
              for (const o of others) {
                await page.setViewportSize({ width: o.width, height: o.height });
                await page.waitForTimeout(900);
                await run.shot(`resized-to-${o.width}x${o.height}`);
              }
              await page.setViewportSize({ width: s.width, height: s.height });
              await page.waitForTimeout(900);
              await run.shot("resized-back");
            }
            if (await playOne(page)) {
              plies++;
              if (plies <= 2) {
                await page.waitForTimeout(700);
                await run.shot(`match-picked-${plies}`);
              }
            }
          }
          await page.waitForTimeout(200);
        }
        run.log({ phasesSeen: [...seen], plies });
        if ((await phase(page)) === "results") {
          await results(run, s);
          // The end page as the window changes.
          const others = s.mobile ? [{ width: s.height, height: s.width }] : SIZES.filter((o) => !o.mobile && o.width !== s.width).slice(0, 1);
          for (const o of others) {
            await page.setViewportSize({ width: o.width, height: o.height });
            await page.waitForTimeout(900);
            await run.shot(`results-resized-to-${o.width}x${o.height}`);
          }
          await page.setViewportSize({ width: s.width, height: s.height });
          await page.waitForTimeout(600);
        } else run.log({ note: `the match didn't reach its results in time (phase ${await phase(page)})` });
        await run.wrapUp();
        await backHome(run, s);
        await ctx.close();
      });
  }
