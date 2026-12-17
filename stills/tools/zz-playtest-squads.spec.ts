// A playtest helper's script (Dec 17): untracked, never committed. Plays Squads at every key size and takes stills with an audit.
import { expect, test as base, type Browser, type BrowserContext, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { appendFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const test = base;
process.env.E2E_REAL_CHROMIUM = "/opt/pw-browsers/chromium_headless_shell";
test.use({ actionTimeout: 10_000, launchOptions: { executablePath: join(import.meta.dirname, "browser-nice.sh") } });
const KEY_SIZES = JSON.parse(readFileSync(join(import.meta.dirname, "../packages/app/src/sizes/key-sizes.json"), "utf8")) as { name: string; width: number; height: number; mobile: boolean }[];
const OUT = process.env.PT_OUT || "/tmp/claude-0/s/878045803154/scratchpad/out";
const FLOWS = (process.env.PT_FLOW || "test").split(",");
const SIZES = process.env.PT_SIZES ? process.env.PT_SIZES.split(",") : KEY_SIZES.map((s) => s.name);
const THEMES = (process.env.PT_THEMES || "light,dark").split(",") as ("light" | "dark")[];
const run = Date.now().toString(36).slice(-5);

const slug = (s: string) => s.replace(/[^a-z0-9]+/gi, "-").toLowerCase();

interface Ctx {
  page: Page;
  dir: string;
  tag: string;
  n: number;
  logs: string[];
}

/** The in-page audit: scrolls, clipped text, off-screen or small or covered controls, tiny text, layout shifts since the last call. */
const audit = () => {
  const vw = innerWidth, vh = innerHeight;
  const de = document.documentElement;
  const name = (el: Element) => {
    const one = (e: Element) => e.tagName.toLowerCase() + (e.id ? `#${e.id}` : "") + [...e.classList].slice(0, 3).map((c) => `.${c}`).join("");
    const p = el.parentElement;
    return (p && p !== document.body ? one(p) + " > " : "") + one(el);
  };
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    if (r.width < 1 || r.height < 1) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility !== "visible" || cs.display === "none" || Number(cs.opacity) < 0.05) return false;
    for (let p: Element | null = el; p; p = p.parentElement) if (Number(getComputedStyle(p).opacity) < 0.05) return false;
    return true;
  };
  const inScroller = (el: Element) => {
    for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      const cs = getComputedStyle(p);
      if (/(auto|scroll)/.test(cs.overflowY + cs.overflowX) && (p.scrollHeight > p.clientHeight + 1 || p.scrollWidth > p.clientWidth + 1)) return name(p);
    }
    return null;
  };
  const all = [...document.body.querySelectorAll("*")].filter((e) => !e.closest("svg") || e.tagName === "svg");
  const clipped: object[] = [];
  const tiny: Record<string, string> = {};
  for (const el of all) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent!.trim()).map((n) => n.textContent!.trim()).join(" ");
    if (!own || !shown(el)) continue;
    const cs = getComputedStyle(el);
    const fs = parseFloat(cs.fontSize);
    if (fs < 11) tiny[name(el) + " " + fs] = own.slice(0, 40);
    if (cs.overflowX !== "visible" && el.scrollWidth > el.clientWidth + 1) clipped.push({ el: name(el), text: own.slice(0, 60), need: el.scrollWidth, has: el.clientWidth, ellipsis: cs.textOverflow === "ellipsis" });
    else if (cs.overflowY !== "visible" && el.scrollHeight > el.clientHeight + 2 && !/(auto|scroll)/.test(cs.overflowY)) clipped.push({ el: name(el), text: own.slice(0, 60), needH: el.scrollHeight, hasH: el.clientHeight });
    // Text wider than the page.
    const r = el.getBoundingClientRect();
    if ((r.right > vw + 1 || r.left < -1) && !inScroller(el)) clipped.push({ el: name(el), text: own.slice(0, 60), offPage: [Math.round(r.left), Math.round(r.right)] });
  }
  const controls = all.filter((e) => e.matches("button, a[href], input, select, textarea, [role=button], [role=radio], [role=switch], [role=checkbox], [role=tab]") && shown(e));
  const off: object[] = [], small: object[] = [], covered: object[] = [];
  for (const el of controls) {
    const r = el.getBoundingClientRect();
    const lab = (el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 30);
    const sc = inScroller(el);
    if (!sc && (r.right > vw + 1 || r.left < -1 || r.bottom > vh + 1 || r.top < -1)) off.push({ el: name(el), lab, rect: [r.left, r.top, r.right, r.bottom].map(Math.round) });
    if (Math.min(r.width, r.height) < 40) small.push({ el: name(el), lab, w: Math.round(r.width), h: Math.round(r.height), dis: (el as HTMLButtonElement).disabled || undefined });
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    if (cx >= 0 && cy >= 0 && cx < vw && cy < vh) {
      const top = document.elementFromPoint(cx, cy);
      if (top && top !== el && !el.contains(top) && !top.contains(el)) covered.push({ el: name(el), lab, by: name(top) });
    }
  }
  const w = window as any;
  const shifts = (w.__shifts ?? []).splice(0);
  const frames = w.__frames ? { ...w.__frames } : null;
  if (w.__frames) w.__frames = { n: 0, over50: 0, over100: 0, max: 0 };
  return {
    vw, vh,
    side: de.scrollWidth - de.clientWidth,
    tall: de.scrollHeight - de.clientHeight,
    scrollY: Math.round(scrollY),
    theme: de.getAttribute("data-theme"),
    clipped, off, small, covered, tiny, shifts, frames,
  };
};

/** Before the page's own scripts: the layout-shift log and the frame gaps. */
const initScript = () => {
  const w = window as any;
  w.__shifts = [];
  w.__frames = { n: 0, over50: 0, over100: 0, max: 0 };
  try {
    new PerformanceObserver((list) => {
      for (const e of list.getEntries() as any[]) {
        if (e.value < 0.003) continue;
        w.__shifts.push({
          v: Math.round(e.value * 1000) / 1000,
          input: e.hadRecentInput,
          src: (e.sources ?? []).slice(0, 4).map((s: any) => {
            const n = s.node as Element | null;
            const nm = n && n.nodeType === 1 ? n.tagName.toLowerCase() + [...n.classList].slice(0, 3).map((c) => "." + c).join("") : String(n?.nodeName);
            const p = s.previousRect, c = s.currentRect;
            return `${nm} [${Math.round(p.x)},${Math.round(p.y)} ${Math.round(p.width)}x${Math.round(p.height)}] -> [${Math.round(c.x)},${Math.round(c.y)} ${Math.round(c.width)}x${Math.round(c.height)}]`;
          }),
        });
      }
    }).observe({ type: "layout-shift", buffered: true });
  } catch { /* none */ }
  let last = performance.now();
  const tick = (t: number) => {
    const d = t - last;
    last = t;
    const f = w.__frames;
    f.n++;
    if (d > 50) f.over50++;
    if (d > 100) f.over100++;
    if (d > f.max) f.max = Math.round(d);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  try {
    if (!localStorage.getItem("hunchess.tutorial.dismissed")) localStorage.setItem("hunchess.tutorial.dismissed", "1");
  } catch { /* none */ }
};

/** Rects of every `sq-`, board and front-door class (the first of each), to compare one layout with another. */
const rects = () => {
  const out: Record<string, number[]> = {};
  for (const el of document.body.querySelectorAll("*")) {
    for (const c of el.classList) {
      if (!/^(sq-|hb$|hb-board|board-|fd-|vote-|mm-|end-)/.test(c) || out[c]) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 1 || r.height < 1) continue;
      out[c] = [r.left, r.top, r.width, r.height].map((x) => Math.round(x));
    }
  }
  return out;
};

async function shot(c: Ctx, step: string, extra: object = {}) {
  c.n++;
  const file = `${String(c.n).padStart(2, "0")}-${slug(step)}.png`;
  try {
    await c.page.screenshot({ path: join(c.dir, file) });
    const a = await c.page.evaluate(audit);
    appendFileSync(join(c.dir, "audit.jsonl"), JSON.stringify({ tag: c.tag, step, file, ...a, logs: c.logs.splice(0), ...extra }) + "\n");
  } catch (e) {
    appendFileSync(join(c.dir, "audit.jsonl"), JSON.stringify({ tag: c.tag, step, file, failed: String(e).slice(0, 300) }) + "\n");
  }
}

function note(c: Ctx, what: string, data: object = {}) {
  appendFileSync(join(c.dir, "audit.jsonl"), JSON.stringify({ tag: c.tag, note: what, ...data }) + "\n");
}

async function open(browser: Browser, size: (typeof KEY_SIZES)[number], theme: "light" | "dark", flow: string, name = "Pat"): Promise<Ctx & { context: BrowserContext }> {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, deviceScaleFactor: 1, colorScheme: theme, serviceWorkers: "block" });
  await context.addInitScript(initScript);
  await context.addInitScript((n) => {
    try {
      if (!localStorage.getItem("brc.name")) localStorage.setItem("brc.name", n);
    } catch { /* none */ }
  }, name);
  const page = await context.newPage();
  const tag = `${slug(size.name)}-${theme}`;
  const dir = join(OUT, flow, tag);
  mkdirSync(dir, { recursive: true });
  const c = { page, dir, tag, n: 0, logs: [] as string[], context };
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") c.logs.push(`${m.type()}: ${m.text().slice(0, 300)}`);
  });
  page.on("pageerror", (e) => c.logs.push(`pageerror: ${String(e).slice(0, 300)}`));
  page.on("response", (r) => {
    if (r.status() >= 400) c.logs.push(`http ${r.status()} ${r.request().method()} ${r.url().replace(/^https?:\/\/[^/]+/, "").slice(0, 120)}`);
  });
  return c;
}

interface Seen { phase: string | null; key: string | null; state: string | null; seq: number | null; duty: { board: number; role: string } | null; fen: string | null; done: boolean; round: number | null }
const seen = (page: Page): Promise<Seen> =>
  page.evaluate(() => {
    const s = (window as any).squads;
    if (!s?.lobby) return { phase: null, key: null, state: null, seq: null, duty: null, fen: null, done: false, round: null };
    const m = [...s.matches.values()].find((x: any) => x.state !== "over" && x.sides.some((sd: any) => sd.seats.includes(s.myId)));
    const d = m?.state === "half" ? m.current?.duties.find((x: any) => x.players.includes(s.myId)) : null;
    return {
      phase: s.lobby.phase, key: m?.key ?? null, state: m?.state ?? null, seq: m?.current?.seq ?? null,
      duty: d ? { board: d.board, role: d.role } : null,
      fen: d ? m.boards[d.board].fen : null,
      done: !!m && (m.locked.includes(s.myId) || (d?.role === "move" && !!m.visible[s.myId])),
      round: m ? Number(String(m.key).match(/^r(\d)/)?.[1] ?? -1) : null,
    };
  });

async function tapSquare(page: Page, sq: string) {
  const box = (await page.locator(".board-area .hb-board").first().boundingBox())!;
  const black = await page.locator(".board-area .hb").first().evaluate((el) => el.classList.contains("orientation-black"));
  const f = sq.charCodeAt(0) - 97, r = Number(sq[1]) - 1;
  const x = black ? 7 - f : f, y = black ? r : 7 - r;
  const px = box.x + (x + 0.5) * (box.width / 8), py = box.y + (y + 0.5) * (box.height / 8);
  if (await page.evaluate(() => "ontouchstart" in window)) await page.touchscreen.tap(px, py);
  else await page.mouse.click(px, py);
}
const legal = (fen: string) => new Chess(fen).moves({ verbose: true }).filter((m) => !m.promotion).map((m) => m.from + m.to);
async function tapMove(page: Page, fen: string) {
  const ms = legal(fen);
  const mv = ms[Math.floor(ms.length / 2)]!;
  await tapSquare(page, mv.slice(0, 2));
  await page.waitForTimeout(250);
  await tapSquare(page, mv.slice(2, 4));
  return mv;
}

/** Waits (up to `ms`) for a new duty of yours; null if none came (knocked out, the match over). */
async function nextDuty(page: Page, after: string | null, ms = 90_000): Promise<Seen | null> {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const s = await seen(page).catch(() => null);
    if (s?.duty && !s.done && `${s.key}/${s.seq}` !== after) return s;
    if (s?.phase === "results") return null;
    await page.waitForTimeout(300);
  }
  return null;
}

const tryStep = async (c: Ctx, what: string, fn: () => Promise<unknown>) => {
  try {
    await fn();
    return true;
  } catch (e) {
    note(c, `step failed: ${what}`, { error: String(e).slice(0, 400) });
    await shot(c, `FAILED-${what}`);
    return false;
  }
};

const buttons = (page: Page) => page.evaluate(() => [...document.querySelectorAll("button, [role=radio], [role=switch], a[href]")].filter((b) => (b as HTMLElement).offsetWidth > 0).map((b) => (b.getAttribute("aria-label") || b.textContent || "").trim().slice(0, 40)));

/** The standings (a strip's sheet where there's a strip), the gear's list, a tiny board watched: with a still of each. */
async function tourMatch(c: Ctx, label: string) {
  const { page } = c;
  await tryStep(c, `${label}-standings`, async () => {
    const strip = page.locator(".sq-strip");
    if ((await strip.count()) && (await strip.first().isVisible())) {
      await strip.first().click();
      await page.waitForTimeout(700);
      await shot(c, `${label}-standings-sheet`, { rects: await page.evaluate(rects) });
      // Scroll the sheet to its foot, for "Leave the lobby".
      await page.evaluate(() => {
        const s = document.querySelector(".sq-sheet");
        const sc = s && [...s.querySelectorAll("*"), s].find((e) => e.scrollHeight > e.clientHeight + 4 && /(auto|scroll)/.test(getComputedStyle(e).overflowY));
        if (sc) sc.scrollTop = sc.scrollHeight;
      });
      await page.waitForTimeout(300);
      await shot(c, `${label}-standings-sheet-foot`);
      await page.keyboard.press("Escape");
      await page.waitForTimeout(400);
      if (await page.locator(".sq-sheet").count()) {
        note(c, "the standings sheet did not close on Escape");
        const close = page.locator(".sq-sheet").getByRole("button", { name: /close|✕|×/i }).first();
        if (await close.count()) await close.click();
        else await page.mouse.click(5, 5);
        await page.waitForTimeout(400);
      }
    } else note(c, `${label}: no strip (a side panel)`);
  });
  await tryStep(c, `${label}-gear`, async () => {
    await page.getByRole("button", { name: "Match options" }).first().click();
    await page.waitForTimeout(600);
    await shot(c, `${label}-gear`);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
  });
}

async function votes(c: Ctx, pick: number[]) {
  const { page } = c;
  const titles = ["Which mode?", "How do the boards start?"];
  for (let i = 0; i < 3; i++) {
    const ok = await tryStep(c, `vote-${i}`, async () => {
      if (i < 2) await expect(page.locator(".vote-title h1")).toHaveText(titles[i]!, { timeout: 60_000 });
      else await expect(page.locator(".vote-title h1")).not.toHaveText(titles[1]!, { timeout: 60_000 });
      await page.waitForTimeout(1200);
      await shot(c, `vote-${i}-open`, { title: await page.locator(".vote-title h1").textContent(), rects: await page.evaluate(rects) });
      await page.locator(".vote-card").nth(pick[i] ?? 0).click();
      await page.waitForTimeout(1500);
      await shot(c, `vote-${i}-voted`, { rects: await page.evaluate(rects) });
      // The result's banner.
      await page.locator(".vote-banner").first().waitFor({ timeout: 60_000 }).catch(() => {});
      await page.waitForTimeout(400);
      await shot(c, `vote-${i}-result`, { rects: await page.evaluate(rects) });
    });
    if (!ok) break;
  }
}

/** A test lobby from its link: the waiting room, the votes (voted, or skipped), then the bracket. */
async function testLobby(c: Ctx, start: "relay" | "pairs" | "final", o: { vote?: number[]; query?: string } = {}) {
  const { page } = c;
  await page.goto(`/squads/test/${start}?nolanding&debug${o.query ?? ""}`);
  await tryStep(c, "waiting-room", async () => {
    await expect(page.locator(".fd-queue-mode")).toBeVisible({ timeout: 30_000 });
    await page.waitForTimeout(800);
    await shot(c, `${start}-waiting-room`, { rects: await page.evaluate(rects) });
  });
  await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
  if (o.vote) await votes(c, o.vote);
  else await page.getByRole("button", { name: "Skip votes" }).click();
  await expect.poll(async () => (await seen(page)).phase, { timeout: 120_000 }).toMatch(/bracket|results|shop/);
}

async function nextRound(c: Ctx, label: string) {
  const { page } = c;
  return tryStep(c, `${label}-next-round`, async () => {
    await page.getByRole("button", { name: "Next round" }).first().click();
    for (const ms of [700, 2500, 6000]) {
      await page.waitForTimeout(ms === 700 ? 700 : ms - 700);
      await shot(c, `${label}-after-next-round-${ms}`);
    }
  });
}

/** Plays up to `turns` duties of the live match, with stills of the first. */
async function playSome(c: Ctx, label: string, turns: number) {
  const { page } = c;
  let after: string | null = null;
  for (let t = 0; t < turns; t++) {
    const s = await nextDuty(page, after, t === 0 ? 120_000 : 60_000);
    if (!s) {
      note(c, `${label}: no duty came (turn ${t})`, { seen: await seen(page).catch(() => null), buttons: await buttons(page).catch(() => []) });
      await shot(c, `${label}-no-duty-${t}`, { rects: await page.evaluate(rects) });
      return t;
    }
    after = `${s.key}/${s.seq}`;
    await page.waitForTimeout(t === 0 ? 1200 : 300);
    if (t < 2) await shot(c, `${label}-duty-${t}-${s.duty!.role}`, { rects: await page.evaluate(rects), status: await page.locator(".sq-status").first().textContent().catch(() => null) });
    if (t === 0) await tourMatch(c, label);
    // (The tour may have taken the turn's time: a fresh look.)
    const now = await seen(page);
    if (!now.duty || now.done || `${now.key}/${now.seq}` !== after) continue;
    await tryStep(c, `${label}-move-${t}`, async () => {
      await tapMove(page, now.fen!);
      await page.waitForTimeout(500);
      if (t < 2) await shot(c, `${label}-picked-${t}`, { rects: await page.evaluate(rects), status: await page.locator(".sq-status").first().textContent().catch(() => null) });
      const lock = page.getByRole("button", { name: /^Lock in/ });
      if (await lock.count()) {
        await lock.first().click();
        await page.waitForTimeout(500);
        if (t < 2) await shot(c, `${label}-locked-${t}`, { rects: await page.evaluate(rects) });
      } else if (t === 0) {
        await page.waitForTimeout(1200);
        await shot(c, `${label}-moved-jumped`, { rects: await page.evaluate(rects), status: await page.locator(".sq-status").first().textContent().catch(() => null) });
        const others = page.locator("button.sq-tiny:not(.is-you)");
        if (await others.count()) {
          await others.nth(Math.min(3, (await others.count()) - 1)).click();
          await page.waitForTimeout(700);
          await shot(c, `${label}-watching-another`, { rects: await page.evaluate(rects), status: await page.locator(".sq-status").first().textContent().catch(() => null) });
          const mine = page.locator("button.sq-tiny.is-you");
          if (await mine.count()) await mine.first().click();
        }
      }
    });
    // The reveal as the half ends.
    if (t < 2) {
      const end = Date.now() + 30_000;
      while (Date.now() < end) {
        const x = await seen(page);
        if (x.seq !== s.seq || x.state !== "half" || x.key !== s.key) break;
        await page.waitForTimeout(200);
      }
      await page.waitForTimeout(350);
      await shot(c, `${label}-half-ended-${t}`, { rects: await page.evaluate(rects), status: await page.locator(".sq-status").first().textContent().catch(() => null) });
    }
  }
  return turns;
}

async function results(c: Ctx, label: string) {
  const { page } = c;
  await tryStep(c, `${label}-results`, async () => {
    await expect(page.locator(".sq-places li")).toHaveCount(8, { timeout: 40_000 });
    await shot(c, `${label}-results-first-frame`, { rects: await page.evaluate(rects) });
    await page.waitForTimeout(9000);
    await shot(c, `${label}-results-settled`, { rects: await page.evaluate(rects), buttons: await buttons(page) });
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(300);
    if (await page.evaluate(() => scrollY > 2)) await shot(c, `${label}-results-scrolled`);
    await page.evaluate(() => scrollTo(0, 0));
    const home = page.getByRole("button", { name: /^(Home|Back to home|Back home)$/ }).first();
    if (await home.count()) {
      await home.click();
      await page.waitForTimeout(2500);
      await shot(c, `${label}-home-after`, { buttons: await buttons(page) });
    } else note(c, "no Home button on the results", { buttons: await buttons(page) });
  });
}

for (const size of KEY_SIZES.filter((s) => SIZES.includes(s.name))) {
  for (const theme of THEMES) {
    const id = `${size.name} ${size.width}x${size.height} ${theme}`;

    if (FLOWS.includes("test"))
      test(`test lobbies: ${id}`, async ({ browser }) => {
        test.setTimeout(15 * 60_000);
        const c = await open(browser, size, theme, "test");
        // Relay, with the votes voted (dark: Mercenary, for its coins and shop).
        await tryStep(c, "relay-lobby", async () => {
          await testLobby(c, "relay", { vote: [theme === "dark" ? 1 : 0, 1, 2] });
          await page_bracket(c, "relay");
          await playSome(c, "relay", 3);
          await nextRound(c, "relay");
          // Whatever comes: the shop (Mercenary), Pairs, or knocked out.
          await c.page.waitForTimeout(1000);
          const shop = c.page.locator(".mc-shop, .sq-shop").first();
          if (await shop.count()) await shot(c, "shop", { rects: await c.page.evaluate(rects), buttons: await buttons(c.page) });
          const out = c.page.getByRole("dialog", { name: "Knocked out" });
          if (await out.count()) {
            await shot(c, "knocked-out", { buttons: await buttons(c.page) });
            await c.page.waitForTimeout(8000);
            await shot(c, "knocked-out-settled", { buttons: await buttons(c.page) });
          } else {
            await playSome(c, "relay-then-pairs", 2);
          }
        });
        await c.context.close();
        const d = await open(browser, size, theme, "test");
        d.n = 50;
        await tryStep(d, "pairs-lobby", async () => {
          await testLobby(d, "pairs");
          await page_bracket(d, "pairs");
          await playSome(d, "pairs", 3);
        });
        await d.context.close();
        const f = await open(browser, size, theme, "test");
        f.n = 70;
        await tryStep(f, "final-lobby", async () => {
          await testLobby(f, "final");
          await page_bracket(f, "final");
          await playSome(f, "final", 2);
          await nextRound(f, "final");
          await results(f, "final");
        });
        await f.context.close();
      });

    if (FLOWS.includes("queue") && (process.env.PT_QUEUE_ALL || theme === (KEY_SIZES.indexOf(size) % 2 ? "dark" : "light")))
      test(`the queue: ${id}`, async ({ browser }) => {
        test.setTimeout(12 * 60_000);
        const c = await open(browser, size, theme, "queue");
        const { page } = c;
        const pool = `pt-${run}-${slug(size.name)}-${theme}`;
        await page.goto(`/?nolanding&debug&pool=${pool}`);
        await tryStep(c, "home", async () => {
          await page.getByRole("radiogroup", { name: "RANKED" }).getByRole("radio").first().waitFor({ timeout: 30_000 });
          await page.waitForTimeout(2500);
          await shot(c, "home-nothing-picked", { rects: await page.evaluate(rects) });
          await page.getByRole("radio", { name: /Squads/ }).click();
          await page.waitForTimeout(800);
          await shot(c, "home-squads-picked", { rects: await page.evaluate(rects), buttons: await buttons(page) });
        });
        await tryStep(c, "party", async () => {
          await page.getByRole("radio", { name: /^Party/ }).click();
          const sheet = page.getByRole("dialog", { name: "Squads party" });
          await sheet.waitFor({ timeout: 10_000 });
          await page.waitForTimeout(600);
          await shot(c, "party-sheet-open", { rects: await page.evaluate(rects) });
          await sheet.getByRole("button", { name: "Create a party" }).click();
          await page.locator(".sq-invite-code").waitFor({ timeout: 15_000 });
          await page.waitForTimeout(600);
          await shot(c, "party-created", { rects: await page.evaluate(rects), buttons: await buttons(page) });
          await page.keyboard.press("Escape");
          await page.waitForTimeout(600);
          await shot(c, "home-after-party-closed", { rects: await page.evaluate(rects) });
        });
        await tryStep(c, "queue", async () => {
          await page.getByRole("radio", { name: /^Solo queue/ }).click();
          await page.waitForTimeout(300);
          await page.getByRole("button", { name: "PLAY", exact: true }).click();
          await expect(page.locator(".fd-queue-mode")).toBeVisible({ timeout: 30_000 });
          await page.waitForTimeout(700);
          await shot(c, "queue-waiting", { rects: await page.evaluate(rects), buttons: await buttons(page) });
          await expect.poll(() => page.evaluate(() => (window as any).squads?.lobby?.squads?.length ?? 0), { timeout: 60_000 }).toBe(8);
          await page.waitForTimeout(600);
          await shot(c, "queue-squads-formed", { rects: await page.evaluate(rects) });
        });
        await votes(c, [0, 0, 1]);
        await tryStep(c, "relay", async () => {
          await expect.poll(async () => (await seen(page)).phase, { timeout: 120_000 }).toMatch(/bracket/);
          await page_bracket(c, "relay");
          // The coach marks, one at a time.
          for (let i = 0; i < 3; i++) {
            const ok = page.locator(".cm-box").getByRole("button").first();
            if (!(await ok.count())) {
              if (i === 0) await page.waitForTimeout(3000);
              if (!(await ok.count())) break;
            }
            await page.waitForTimeout(500);
            await shot(c, `coach-mark-${i + 1}`);
            await ok.click();
          }
          await playSome(c, "relay", 4);
        });
        await tryStep(c, "resign", async () => {
          await page.getByRole("button", { name: "Match options" }).first().click();
          await page.waitForTimeout(400);
          const sheet = page.getByRole("dialog", { name: "Match options" });
          await sheet.getByRole("button", { name: /Resign|Leave/ }).first().click();
          await page.waitForTimeout(600);
          await shot(c, "resign-confirm", { buttons: await buttons(page) });
          const yes = page.getByRole("button", { name: /^(Resign|Yes|Leave)/ }).last();
          await yes.click();
          await page.waitForTimeout(1500);
          await shot(c, "resigned", { buttons: await buttons(page), rects: await page.evaluate(rects) });
          await page.waitForTimeout(8000);
          await shot(c, "resigned-settled", { buttons: await buttons(page), rects: await page.evaluate(rects) });
          const home = page.getByRole("button", { name: /^Home$/ }).first();
          if (await home.count()) {
            await home.click();
            await page.waitForTimeout(2500);
            await shot(c, "home-after-resign", { rects: await page.evaluate(rects) });
          }
        });
        await c.context.close();
      });
  }
}

/** The bracket's first seconds (banners, the match's opening card). */
async function page_bracket(c: Ctx, label: string) {
  for (const ms of [300, 1500, 3500]) {
    await c.page.waitForTimeout(ms === 300 ? 300 : ms === 1500 ? 1200 : 2000);
    await shot(c, `${label}-bracket-${ms}`);
  }
}

/** The differences (over 2 px) between two layouts' rects. */
function diff(a: Record<string, number[]>, b: Record<string, number[]>) {
  const out: Record<string, string> = {};
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
    const x = a[k], y = b[k];
    if (!x || !y) out[k] = x ? `gone (was ${x})` : `new (${y})`;
    else if (x.some((v, i) => Math.abs(v - y[i]!) > 2)) out[k] = `${x} -> ${y}`;
  }
  return out;
}

const matchUp = async (page: Page) => {
  await page.locator(".board-area .hb").first().waitFor({ timeout: 60_000 });
  await page.waitForTimeout(2500);
};

if (FLOWS.includes("resize")) {
  for (const start of ["relay", "pairs", "final"] as const) {
    test(`resize a computer window mid-match: ${start}`, async ({ browser }) => {
      test.setTimeout(10 * 60_000);
      const c = await open(browser, { name: `window ${start}`, width: 1920, height: 1080, mobile: false }, start === "pairs" ? "dark" : "light", "resize");
      const { page } = c;
      await testLobby(c, start);
      await nextDuty(page, null, 120_000);
      await page.waitForTimeout(1500);
      await shot(c, "1920x1080-start", { rects: await page.evaluate(rects) });
      const sweep: [number, number][] = [[1536, 730], [1366, 768], [1280, 800], [1100, 700], [1099, 700], [1000, 700], [900, 700], [800, 600], [640, 700], [1366, 768], [1920, 1080]];
      const resized: Record<string, Record<string, number[]>> = {};
      for (const [w, h] of sweep) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(900);
        resized[`${w}x${h}`] = await page.evaluate(rects);
        await shot(c, `resized-to-${w}x${h}`, { rects: resized[`${w}x${h}`] });
      }
      // The same sizes after a fresh load, to compare with the resized layout.
      for (const [w, h] of [[900, 700], [1099, 700], [1100, 700], [1366, 768], [1920, 1080]] as [number, number][]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(900);
        const before = await page.evaluate(rects);
        await shot(c, `before-reload-${w}x${h}`, { rects: before });
        await page.reload();
        await tryStep(c, `reload-${w}x${h}`, async () => {
          await matchUp(page);
          const after = await page.evaluate(rects);
          await shot(c, `after-reload-${w}x${h}`, { rects: after, diffFromResized: diff(before, after), seen: await seen(page) });
        });
      }
      await c.context.close();
    });

    test(`rotate a tablet mid-match: ${start}`, async ({ browser }) => {
      test.setTimeout(10 * 60_000);
      const c = await open(browser, { name: `tablet ${start}`, width: 768, height: 1024, mobile: true }, start === "relay" ? "dark" : "light", "resize");
      const { page } = c;
      await testLobby(c, start);
      await nextDuty(page, null, 120_000);
      await page.waitForTimeout(1500);
      const first = await page.evaluate(rects);
      await shot(c, "upright-start", { rects: first });
      for (let i = 0; i < 2; i++) {
        await page.setViewportSize({ width: 1024, height: 768 });
        await page.waitForTimeout(1000);
        const across = await page.evaluate(rects);
        await shot(c, `rotated-across-${i}`, { rects: across });
        if (i === 1) {
          await page.reload();
          await tryStep(c, "reload-across", async () => {
            await matchUp(page);
            const after = await page.evaluate(rects);
            await shot(c, "across-after-reload", { rects: after, diffFromRotated: diff(across, after) });
          });
        }
        await page.setViewportSize({ width: 768, height: 1024 });
        await page.waitForTimeout(1000);
        const back = await page.evaluate(rects);
        await shot(c, `rotated-back-${i}`, { rects: back, diffFromStart: diff(first, back) });
      }
      await c.context.close();
    });

    test(`a phone mid-match, its browser bar and on its side: ${start}`, async ({ browser }) => {
      test.setTimeout(10 * 60_000);
      const c = await open(browser, { name: `phone ${start}`, width: 390, height: 844, mobile: true }, start === "final" ? "dark" : "light", "resize");
      const { page } = c;
      await testLobby(c, start);
      await nextDuty(page, null, 120_000);
      await page.waitForTimeout(1500);
      const first = await page.evaluate(rects);
      await shot(c, "390x844-start", { rects: first });
      for (const [w, h] of [[390, 664], [390, 844], [360, 560], [430, 932], [320, 568], [844, 390], [390, 844]] as [number, number][]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(1000);
        const r = await page.evaluate(rects);
        await shot(c, `resized-to-${w}x${h}`, { rects: r, ...(w === 390 && h === 844 ? { diffFromStart: diff(first, r) } : {}) });
      }
      await c.context.close();
    });
  }
}

/** What the server tells a non-admin: `welcome` with test false, so the screens are a player's (no Cheat lines, no Next round). */
async function asPlayer(page: Page) {
  await page.routeWebSocket(/\/api\/squads\/lobby\/[A-Za-z2-9]{5}\/ws/, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => server.send(m));
    server.onMessage((m) => {
      if (typeof m === "string" && m.includes('"welcome"')) {
        const msg = JSON.parse(m);
        if (msg.t === "welcome") return ws.send(JSON.stringify({ ...msg, test: false }));
      }
      ws.send(m);
    });
  });
}

/** Where the pick panel's parts are, and what can scroll to them. */
const panelInfo = () => {
  const r = (sel: string) => {
    const el = document.querySelector(sel);
    if (!el) return null;
    const b = el.getBoundingClientRect();
    return [b.left, b.top, b.right, b.bottom].map(Math.round);
  };
  const scrollers: string[] = [];
  for (let p = document.querySelector(".sq-lockin")?.parentElement ?? null; p; p = p.parentElement) {
    const cs = getComputedStyle(p);
    if (p.scrollHeight > p.clientHeight + 1) scrollers.push(`${p.tagName.toLowerCase()}.${[...p.classList].slice(0, 3).join(".")} overflow-y ${cs.overflowY} ${p.scrollHeight}/${p.clientHeight} touch-action ${cs.touchAction}`);
  }
  const rows = [...document.querySelectorAll(".sq-choices .sq-choice")].map((el) => {
    const b = el.getBoundingClientRect();
    return { text: (el.textContent || "").trim().slice(0, 40), rect: [b.left, b.top, b.right, b.bottom].map(Math.round), need: el.scrollWidth, has: el.clientWidth };
  });
  const copies = [...document.querySelectorAll(".sq-copy")].map((el) => {
    const b = el.getBoundingClientRect();
    const top = document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2);
    return { rect: [b.left, b.top, b.right, b.bottom].map(Math.round), reachable: !!top && (top === el || el.contains(top)) };
  });
  return { vh: innerHeight, vw: innerWidth, lockin: r(".sq-lockin"), choices: r(".sq-choices"), duty: r(".sq-duty"), cheat: r(".sq-cheat"), rows, copies, scrollers, docScroll: [document.documentElement.scrollHeight, document.documentElement.clientHeight], bodyOverflow: getComputedStyle(document.body).overflowY };
};

if (FLOWS.includes("player")) {
  for (const size of KEY_SIZES.filter((s) => SIZES.includes(s.name))) {
    for (const start of ["pairs", "final"] as const) {
      test(`a player's view (no test controls): ${start} at ${size.name}`, async ({ browser }) => {
        test.setTimeout(8 * 60_000);
        const c = await open(browser, size, size.name === "laptop" ? "dark" : "light", "player");
        const { page } = c;
        c.n = start === "pairs" ? 0 : 20;
        await asPlayer(page);
        await page.goto(`/squads/test/${start}?nolanding&debug&mode=classic`);
        await expect.poll(async () => (await seen(page)).phase, { timeout: 240_000, intervals: [1000] }).toMatch(/bracket/);
        let after: string | null = null;
        for (let t = 0; t < 2; t++) {
          const s = await nextDuty(page, after, 120_000);
          if (!s) break;
          after = `${s.key}/${s.seq}`;
          await page.waitForTimeout(700);
          await shot(c, `${start}-duty-${t}`, { panel: await page.evaluate(panelInfo) });
          await tryStep(c, `${start}-pick-${t}`, async () => {
            await tapMove(page, s.fen!);
            await page.waitForTimeout(500);
            await shot(c, `${start}-picked-${t}`, { panel: await page.evaluate(panelInfo) });
            // A teammate's pick, with its Copy button (the final), or the partner's (Pairs).
            await page.locator(".sq-copy").first().waitFor({ timeout: 12_000 }).catch(() => {});
            await page.waitForTimeout(300);
            await shot(c, `${start}-teammates-picked-${t}`, { panel: await page.evaluate(panelInfo) });
            // Can a real touch reach the button? Tap it where it is on screen, without Playwright scrolling to it.
            const info = await page.evaluate(panelInfo);
            if (info.lockin) {
              const [l, tp, r, b] = info.lockin;
              const cy = (tp! + b!) / 2;
              if (cy < info.vh) {
                if (size.mobile) await page.touchscreen.tap((l! + r!) / 2, Math.min(cy, info.vh - 2));
                else await page.mouse.click((l! + r!) / 2, cy);
              }
              await page.waitForTimeout(600);
              await shot(c, `${start}-after-lock-tap-${t}`, { panel: await page.evaluate(panelInfo), locked: (await seen(page)).done, buttonCenterOnScreen: cy < info.vh });
            }
          });
        }
        await c.context.close();
      });
    }
  }
}

/** Every frame: the big board's box and the standings', logged when they change. */
const frameSampler = () => {
  const w = window as any;
  w.__boxlog = [];
  let last = "";
  const tick = () => {
    const pick = (sel: string) => {
      const el = document.querySelector(sel);
      if (!el) return "-";
      const r = el.getBoundingClientRect();
      return [r.left, r.top, r.width, r.height].map((x) => Math.round(x)).join(",");
    };
    const now = `board ${pick(".board-area .hb-board")} | coords ${pick(".board-area .hb-coords.hb-files")} | wrap ${pick(".board-area .board-wrap")} | standings ${pick(".sq-standings")} | panel ${pick(".sq-panel")} | strip ${pick(".sq-strip")} | boards ${pick(".sq-boards")} | status ${pick(".sq-status")}`;
    if (now !== last) {
      w.__boxlog.push({ t: Math.round(performance.now()), now });
      last = now;
    }
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
};

if (FLOWS.includes("frames")) {
  for (const size of KEY_SIZES.filter((s) => SIZES.includes(s.name))) {
    for (const start of ["pairs", "relay"] as const) {
      test(`frame by frame, the match's first seconds: ${start} at ${size.name}`, async ({ browser }) => {
        test.setTimeout(6 * 60_000);
        const c = await open(browser, size, "light", "frames");
        const { page } = c;
        c.n = start === "pairs" ? 0 : 40;
        await c.context.addInitScript(frameSampler);
        await page.goto(`/squads/test/${start}?nolanding&debug`);
        await expect(page.getByRole("button", { name: "Skip votes" })).toBeVisible({ timeout: 40_000 });
        await page.getByRole("button", { name: "Skip votes" }).click();
        // Stills as fast as they come for the match's first seconds, each with the page's clock.
        const until = Date.now() + 9000;
        let i = 0;
        const stamps: { file: string; t: number }[] = [];
        while (Date.now() < until) {
          const file = `${start}-f${String(i++).padStart(3, "0")}.png`;
          const t = await page.evaluate(() => Math.round(performance.now()));
          await page.screenshot({ path: join(c.dir, file) });
          stamps.push({ file, t });
        }
        const s = await nextDuty(page, null, 60_000);
        if (s) {
          await tapMove(page, s.fen!);
          await page.waitForTimeout(4000);
        }
        note(c, `boxlog ${start}`, { log: await page.evaluate(() => (window as any).__boxlog), stamps });
        await c.context.close();
      });
    }
  }
}
