import { devices, expect, type Browser, type BrowserContext, type Locator, type Page } from "@playwright/test";
import { mkdirSync, writeFileSync, appendFileSync } from "node:fs";
import { BOARD_SEL, asSignedIn, bossAloneFromHome, giveCrates, giveItems, setCoins, test, townTapPoint, townLetGo } from "../../e2e/helpers.ts";
import { play, phase, squareAt, yourMove, yourTurn, playQuiet, playBest } from "../../e2e/boss-battle.ts";

const OUT = process.env.OUT ?? "shots";
const { defaultBrowserType: _, ...iPhone } = devices["iPhone 13"];
const SIZES = { phone: { ...iPhone, deviceScaleFactor: 2 }, laptop: { viewport: { width: 1366, height: 768 } } } as const;
type Size = keyof typeof SIZES;
const name = () => test.info().project.name;
const sizes = (): Size[] => (process.env.OB_SIZES ?? "phone,laptop").split(",") as Size[];

async function open(browser: Browser, size: Size, opts: object = {}) {
  const base = test.info().project.use.baseURL!;
  // (Stock Firefox over BiDi has no phone emulation: a small window.)
  const s: any = name() === "moz" || name() === "firefox" ? { viewport: SIZES[size].viewport } : SIZES[size];
  const ctx = await browser.newContext({ ...s, colorScheme: "light", baseURL: base, ...opts });
  if (browser.browserType().name() === "webkit") {
    // (WebKit's cookie jar takes no Secure cookie on http://localhost.)
    const set = (await ctx.request.get("/api/me")).headersArray().filter((h) => h.name.toLowerCase() === "set-cookie");
    await ctx.addCookies(set.map((h) => { const [n, ...v] = h.value.split(";")[0]!.split("="); return { name: n!, value: v.join("="), url: base, httpOnly: true, secure: false }; }));
  }
  const page = await ctx.newPage(); const log: string[] = [];
  page.on("pageerror", (e) => log.push("PAGEERROR " + e.message.slice(0, 300)));
  page.on("console", (m) => /error|warning/.test(m.type()) && !/Service Worker registration blocked|GPU stall|preloaded using/.test(m.text()) && log.push(`${m.type()} ${m.text().slice(0, 240)}`));
  page.on("crash", () => log.push("CRASH"));
  return { ctx, page, log, size };
}
type W = Awaited<ReturnType<typeof open>>;
async function snap(w: W, label: string, p = w.page) {
  const dir = `${OUT}/${name()}/${w.size}`; mkdirSync(dir, { recursive: true });
  await p.screenshot({ path: `${dir}/${label}.jpg`, type: "jpeg", quality: 80, scale: "css" } as any).catch(async () => { await p.screenshot({ path: `${dir}/${label}.png` }); });
  const boxes = await p.evaluate(() => {
    const out: Record<string, number[]> = {}; const seen = new Map<string, number>();
    for (const el of document.querySelectorAll<HTMLElement>("body *")) {
      if (el.closest("svg") && !(el instanceof SVGSVGElement)) continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height || r.bottom <= 0 || r.top >= innerHeight || r.right <= 0 || r.left >= innerWidth) continue;
      const cs = getComputedStyle(el); if (cs.visibility === "hidden" || cs.opacity === "0") continue;
      const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent!.trim()).join(" ").slice(0, 24);
      const k0 = `${el.tagName.toLowerCase()}.${(el.getAttribute("class") ?? "").trim().split(/\s+/).join(".")}${own ? `"${own}"` : ""}`;
      const n = (seen.get(k0) ?? 0) + 1; seen.set(k0, n); out[`${k0}#${n}`] = [r.left, r.top, r.width, r.height].map((x) => Math.round(x * 10) / 10);
    }
    return out;
  }).catch((e) => ({ error: String(e) }));
  writeFileSync(`${dir}/${label}.json`, JSON.stringify(boxes));
}
const done = async (w: W, label: string, more: unknown = "") => { const l = `WALK ${name()} ${w.size} ${label} ${more ? JSON.stringify(more) : "ok"}${w.log.length ? " LOG " + JSON.stringify([...new Set(w.log)].slice(0, 8)) : ""}`; console.log(l); mkdirSync(OUT, { recursive: true }); appendFileSync(`${OUT}/walk.txt`, l + "\n"); await w.ctx.close().catch(() => {}); };
/** Runs `body` at every size, a failure noted (with its picture) and the rest run on. */
function walk(label: string, body: (w: W, browser: Browser) => Promise<unknown>, opts: object = {}) {
  for (const size of sizes()) test(`${label} ${size}`, async ({ browser }) => {
    const w = await open(browser, size, opts); let more: unknown = "";
    try { more = await body(w, browser); } catch (e) { more = "FAILED " + (e as Error).message.replace(/\u001b\[\d+m/g, "").split("\n").slice(0, 6).join(" | ").slice(0, 700); await snap(w, `${label}-failed`).catch(() => {}); await done(w, label, more); throw e; }
    await done(w, label, more);
  });
}

const SCENES = (process.env.OB_SCENES ?? "home,shop,locker,champions,boss-pick,profile,handbook,duel-search-puzzle,duel-vote,duel-countdown,duel-etch-pop,duel-win,duel-tier-up,boss-win,boss-loss,raid,tower-floor,queue,crowd-vote,crowd-ranked,squads,pick-name,trade,forge-pick,forge-sword,quests,scoresheet-card").split(",");
for (let part = 0; part < 3; part++) walk(`scenes${part}`, async (w) => {
  const bad: string[] = [];
  for (const id of SCENES.filter((_, i) => i % 3 === part)) {
    await w.page.goto(`/?scene=${id}&theme=light`); await w.page.waitForTimeout(1600);
    await w.page.evaluate(() => document.fonts.ready.then(() => 0)); await snap(w, `scene-${id}`);
    const o = await w.page.evaluate(() => document.documentElement.scrollWidth - innerWidth); if (o > 0) bad.push(`${id} sideways ${o}`);
  }
  return bad;
});

walk("signup", async (w) => {
  const { page } = w;
  await page.route("**/api/auth/config", async (r) => { const real = (await (await r.fetch()).json()) as object; await r.fulfill({ json: { ...real, google: true, email: true, onlineNeedsSignIn: true } }); });
  await page.goto("/"); await expect(page.getByRole("heading", { name: "Create your account" })).toBeVisible(); await page.waitForTimeout(700); await snap(w, "signup");
  await page.getByLabel(/Username/i).first().fill(`Kim${Date.now().toString(36).slice(-6)}`); await page.locator('input[type="password"]').first().fill("correct horse battery");
  await snap(w, "signup-filled"); await page.getByRole("button", { name: "Play", exact: true }).click();
  await page.waitForTimeout(2500); await snap(w, "signup-after");
  return page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => ({ signedIn: p.user?.signedIn ?? p.signedIn, name: p.user?.name ?? p.name })));
});

/** A move by a real drag (the mouse: down, across, up). */
async function drag(page: Page, move: string, mid?: () => Promise<void>) {
  const a = await squareAt(page, move.slice(0, 2)); const b = await squareAt(page, move.slice(2, 4));
  await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 5 }); await mid?.(); await page.mouse.move(b.x, b.y, { steps: 5 }); await page.mouse.up();
}
walk("boss", async (w) => {
  const { page } = w; await page.addInitScript(() => ((window as any).__soundLog = []));
  await page.goto("/?nolanding"); await page.waitForTimeout(1200); await asSignedIn(page); await page.goto("/?nolanding&debug");
  await bossAloneFromHome(page, "Ginger"); await yourMove(page, { settle: 1500 }); await snap(w, "boss-first");
  const white = (await yourTurn(page)).fen.includes(" w ");
  await drag(page, white ? "d2d3" : "d7d6", () => snap(w, "boss-dragging")); await page.waitForTimeout(400); const dragged = (await phase(page)) !== "play"; await snap(w, "boss-dropped");
  await play(page, white ? "e2e3" : "e7e6", { settle: 800 }); await yourMove(page, { settle: 800 }); await snap(w, "boss-later");
  const sounds = await page.evaluate(() => [...new Set((window as any).__soundLog as string[])].slice(0, 12));
  await page.reload(); const resume = await page.getByRole("button", { name: "Resume" }).waitFor({ timeout: 15_000 }).then(() => true, () => false); await snap(w, "boss-resume");
  if (resume) { await page.getByRole("button", { name: "Resume" }).click(); await yourMove(page, { settle: 800 }); await snap(w, "boss-resumed"); }
  return { dragged, sounds, resume };
});
walk("power", async (w) => {
  const { page } = w; const seen: string[] = [];
  await page.goto("/?nolanding&debug&clock=40&bossMoves=7&boss=gingerbread&power=blizzard&laststand=0"); await bossAloneFromHome(page, "Ginger");
  await playQuiet(page); const t0 = Date.now();
  for (let i = 0; i < 40 && Date.now() - t0 < 30_000; i++) { const b = await page.locator(".fight-banner.power-cut").count(); const ice = await page.locator(".power-board .pw-ice").count(); const k = `${b ? "banner" : ""}${ice ? "ice" : ""}`; if (k && !seen.includes(k)) { seen.push(k); await snap(w, `power-${k}`); await page.waitForTimeout(350); await snap(w, `power-${k}-2`); } if (seen.some((x) => x.includes("ice"))) break; await page.waitForTimeout(150); if ((await phase(page)) === "play" && !ice && !b) await playQuiet(page, { timeout: false }).catch(() => ""); }
  return seen;
});
walk("endpage", async (w) => {
  const { page } = w; await page.goto("/?nolanding&debug&mate=1&win=1"); await bossAloneFromHome(page, "Ginger"); await yourMove(page, { settle: 600 });
  await page.evaluate(() => (window as any).match.resign?.()); await page.waitForTimeout(1200); await snap(w, "end-resign-0"); await page.waitForTimeout(3500); await snap(w, "end-resign"); return phase(page);
});
walk("duel", async (w, browser) => {
  const pool = `ob${w.size[0]}${Math.random().toString(36).slice(2, 8)}`; const b = await open(browser, w.size);
  try {
    await w.page.goto(`/1v1?nolanding&debug&pool=${pool}`); await expect(w.page.locator(".dv-search")).toContainText("Finding opponent"); await snap(w, "duel-searching");
    await b.page.goto(`/1v1?nolanding&debug&pool=${pool}`);
    await expect.poll(() => w.page.evaluate(() => (window as any).duel?.snapshot().phase ?? null), { intervals: [50], timeout: 20_000 }).toBe("versus"); await snap(w, "duel-versus");
    await expect(w.page.locator(".dv-status")).toContainText(/first move/, { timeout: 45_000 }); await w.page.waitForTimeout(500); await snap(w, "duel-play");
    const side = await w.page.locator(".dv-strip.dv-you").getAttribute("data-side"); const [mover, other] = side === "w" ? [w.page, b.page] : [b.page, w.page];
    const box = (await mover.locator(`.board-area ${BOARD_SEL.squares}`).first().boundingBox({ timeout: 8000 }))!; const at = (c: number, r: number) => [box.x + ((c + 0.5) * box.width) / 8, box.y + ((r + 0.5) * box.height) / 8] as const;
    await mover.mouse.click(...at(4, 6)); await mover.mouse.click(...at(4, 4)); await other.waitForTimeout(1500); await snap(w, "duel-moved");
    return { side, fen: await other.evaluate(() => { const s = (window as any).duel?.snapshot(); return s?.fen ?? s?.board?.fen ?? Object.keys(s ?? {}).join(); }), other: b.log };
  } finally { await b.ctx.close(); }
});
walk("town", async (w) => {
  const { page } = w; const t0 = Date.now(); await page.goto("/town?nolanding&debug&sky=day"); const cv = page.locator("canvas.town-canvas");
  await expect(cv).toHaveAttribute("data-ready", "1", { timeout: 90_000 }); const ready = Date.now() - t0; await page.waitForTimeout(800); await snap(w, "town");
  const before = await cv.getAttribute("data-you"); await page.keyboard.down("ArrowDown"); await page.waitForTimeout(1200); await page.keyboard.up("ArrowDown"); await page.waitForTimeout(600); const after = await cv.getAttribute("data-you"); await snap(w, "town-walked");
  const card = page.getByRole("dialog", { name: "Babur's Circus", exact: true }); let went = false;
  for (let i = 0; i < 3 && !went; i++) {
    await page.evaluate(() => (window as any).__townGlide?.("tiger")); await page.waitForTimeout(1500);
    const p = await townTapPoint(page, "home", "tiger", 12_000, true); if (p) { await page.mouse.click(p.x, p.y); await townLetGo(page); }
    went = await card.getByRole("button", { name: "Go in" }).waitFor({ timeout: 25_000 }).then(() => true, () => false);
  }
  await snap(w, "town-card"); await card.getByRole("button", { name: "Go in" }).click(); const room = page.locator("canvas.town-shop-canvas"); await expect(room).toHaveAttribute("data-ready", "1", { timeout: 40_000 }); await page.waitForTimeout(900); await snap(w, "town-room");
  const fps = await page.evaluate(() => new Promise((r) => { let n = 0; const t = performance.now(); const f = () => (++n, performance.now() - t > 2000 ? r(Math.round(n / 2)) : requestAnimationFrame(f)); requestAnimationFrame(f); }));
  return { ready, before, after, fps };
});
walk("crates", async (w) => {
  const { page } = w; await page.goto("/shop?nolanding"); await page.waitForTimeout(1200); await asSignedIn(page); await giveCrates(page, "winter-1", 2); await setCoins(page, 5000); await giveItems(page, [{ def: "top-hat", color: "black" }]).catch(() => 0);
  await page.goto("/shop?nolanding"); await page.waitForTimeout(1500); await snap(w, "shop"); await page.getByRole("tab", { name: /^Crates/ }).or(page.getByRole("button", { name: /^Crates/ })).first().click(); await page.waitForTimeout(1000); await snap(w, "crates");
  await page.getByRole("button", { name: /Winter Crate/ }).first().click(); await page.waitForTimeout(900); await snap(w, "crate-page"); await page.getByRole("button", { name: /^▶ Open/ }).first().click();
  for (const t of [300, 1200, 2500]) { await page.waitForTimeout(t); await snap(w, `crate-open-${t}`); } await page.waitForTimeout(6000); await snap(w, "crate-revealed");
  await page.goto("/shop?nolanding"); await page.waitForTimeout(900); await page.getByRole("tab", { name: /Locker|Inventory/ }).or(page.getByRole("button", { name: /^(Locker|Inventory)/ })).first().click(); await page.waitForTimeout(1200); await snap(w, "locker");
});
walk("sound", async (w) => {
  const { page } = w;
  await page.addInitScript(() => { const g = window as any; g.__soundLog = []; g.__ctx = []; for (const k of ["AudioContext", "webkitAudioContext"]) { const Real = g[k]; if (Real) g[k] = class extends Real { constructor(o?: any) { super(o); g.__ctx.push(this); } }; } });
  await page.goto("/?nolanding&debug"); await page.waitForTimeout(1200); const st = () => page.evaluate(() => ({ ctx: (window as any).__ctx.map((c: AudioContext) => `${c.state}@${c.currentTime.toFixed(2)}`), log: (window as any).__soundLog.slice(0, 6) }));
  const before = await st(); const b = page.getByRole("main").getByRole("button", { name: /^Boss Battle/ }); if (w.size === "phone" && name() !== "firefox" && name() !== "moz") await b.tap(); else await b.click(); await page.waitForTimeout(900); return { before, after: await st() };
});
walk("settings", async (w) => {
  const { page } = w; await page.goto("/settings?nolanding"); await page.waitForTimeout(1200); if (!(await page.getByRole("heading", { name: "Settings" }).count())) { await page.goto("/?nolanding"); await page.waitForTimeout(800); await page.getByRole("button", { name: "Settings" }).first().click(); await page.waitForTimeout(900); }
  await snap(w, "settings"); const sw = page.getByRole("switch"); const n = await sw.count(); const was = n ? await sw.first().getAttribute("aria-checked") : null; if (n) { await sw.first().click(); await page.waitForTimeout(400); } return { switches: n, was, now: n ? await sw.first().getAttribute("aria-checked") : null };
});
walk("languages", async (w) => {
  const { page } = w; const fonts: Record<string, unknown> = {};
  for (const l of ["en", "es", "fr", "de", "pt", "ru"]) for (const [at, path] of [["home", "/"], ["boss-win", "/?scene=boss-win"]] as const) {
    await page.goto(`${path}${path.includes("?") ? "&" : "?"}nolanding&lang=${l}`); await page.waitForTimeout(1200); await snap(w, `lang-${l}-${at}`);
    if (at === "home") fonts[l] = await page.evaluate(() => [document.documentElement.lang, [...document.fonts].filter((f) => f.status === "error").map((f) => f.family)]);
  }
  return fonts;
});
