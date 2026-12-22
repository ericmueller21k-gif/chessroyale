import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, localSql, named, openBossRaid, openSoloBoss, tapInTown, test } from "../../e2e/helpers.ts";
import { phase } from "../../e2e/boss-battle.ts";
import { CHAMPION_VOICES } from "../../packages/app/src/characters/champion-voices.ts";
import { TEACHES, sillyNoises, shortestNoise } from "../../packages/app/src/godKing.ts";
import { LONGEST_LINE } from "../../packages/app/src/power-tips.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
/**
 * A silly champion's noise and the plain words under it, at every size: his real first lines as the battle says them, then the longest tip,
 * a short one and the God King's own box beside them, and the moment a line comes and goes. Every frame's box is written down.
 * WATCH_CHAMPION=baboon, WATCH_MODES=solo,raid,tower,party,boards; STILLS_OUT, STILLS_SIZES, STILLS_THEME.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const WHO = (process.env.WATCH_CHAMPION ?? "baboon") as keyof typeof CHAMPION_VOICES;
const MODES = (process.env.WATCH_MODES ?? "solo,raid,tower,party,boards").split(",");
const L = CHAMPION_VOICES[WHO].lines!;
/** A champion who talks (the Bunny) has no noise: his own longest line, the longest tip and a short line are said instead. */
const TALKS = !!(CHAMPION_VOICES[WHO] as { talks?: boolean }).talks || !(CHAMPION_VOICES[WHO] as { line?: string }).line?.includes("silly");
const ALL = Object.values(L).flat() as string[];
const NOISE = TALKS ? "" : [...TEACHES].flatMap((c) => sillyNoises(L, c)).reduce((a, b) => (b.length > a.length ? b : a));
const SHORT = TALKS ? "" : shortestNoise(L);
test.describe.configure({ mode: "parallel" });

/** Every frame: the box, what it holds and how much it can be seen; one entry each time something changes. */
const recorder = () => {
  const w = window as any;
  w.__seen = [];
  let last = "";
  const f = () => {
    const b = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find((e) => e.offsetWidth > 0);
    if (b) {
      const s = getComputedStyle(b), r = b.getBoundingClientRect();
      const now = { sub: b.querySelector(".speech-sub")?.textContent ?? "", tight: !!b.querySelector(".speech-sub.tight"), text: b.querySelector(".speech-line")?.textContent ?? "", own: [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight], hid: s.visibility === "hidden" };
      const k = JSON.stringify(now);
      if (k !== last) { last = k; w.__seen.push({ t: Math.round(performance.now()), at: [r.left, r.top, r.right, r.bottom].map(Math.round), o: +s.opacity, ...now }); }
    } else if (last) { last = ""; w.__seen.push({ t: Math.round(performance.now()), gone: true }); }
    requestAnimationFrame(f);
  };
  requestAnimationFrame(f);
};
const look = (page: Page) =>
  page.evaluate(() => {
    const b = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find((e) => e.offsetWidth > 0);
    if (!b) return null;
    const R = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
    const box = R(b), sub = b.querySelector<HTMLElement>(".speech-sub");
    const over: string[] = [];
    for (const e of document.querySelectorAll("button:not(.gk-unit-btn), input, .board-wrap, .boss-bar, .hud-row, .dk-text, .you-pawn-bob, .under-board, .mini-tower, .qchat, .mv-side, .tb-board")) {
      if (b.contains(e) || e.contains(b) || !(e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue;
      const o = R(e), w = Math.min(box[2]!, o[2]!) - Math.max(box[0]!, o[0]!), h = Math.min(box[3]!, o[3]!) - Math.max(box[1]!, o[1]!);
      if (w > 1 && h > 1) over.push(`${(e.getAttribute("aria-label") ?? e.className ?? e.tagName).toString().slice(0, 24)} ${w}x${h}`);
    }
    return { box, size: [box[2]! - box[0]!, box[3]! - box[1]!], out: box[0]! < 0 || box[1]! < 0 || box[2]! > innerWidth || box[3]! > innerHeight, noise: b.querySelector(".speech-line")?.textContent?.slice(0, 60), sub: sub ? `${getComputedStyle(sub).fontSize} ${R(sub)}` : null, cut: [...b.querySelectorAll<HTMLElement>("*")].some((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).overflow !== "visible"), over };
  });
const inPlay = (page: Page, ms = 150_000) => expect.poll(() => phase(page), { timeout: ms }).toBe("play");

async function tower(page: Page, q: string, floors: string[][] | null, party: boolean, project: string, v: { width: number; height: number }) {
  await page.setViewportSize(v.width >= 900 && v.width < 1024 ? { width: 1366, height: 768 } : { width: v.width, height: v.height });
  if (party) {
    await named(page, "Player");
    await page.goto("/?nolanding&debug");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    const id = await page.evaluate(() => fetch("/api/me").then((r) => r.json()).then((p) => p.user.id as string));
    // (One of the local test server's own made-up admin addresses: an admin may add bots to a party.)
    const email = `ops-admin-${project}@e2e.test`;
    await localSql(page, "UPDATE users SET email = NULL WHERE email = ?", email);
    await localSql(page, "UPDATE users SET email = ? WHERE id = ?", email, id);
    await page.request.get("/api/me");
    await page.request.post("/api/locker/welcome/seen", { data: {} });
  }
  await page.goto(`/town?${q}&sky=day`);
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  if (floors) {
    const user = await page.evaluate(async () => {
      await fetch("/api/tower/run", { method: "POST", body: "{}", credentials: "same-origin", headers: { "content-type": "application/json" } });
      return (await (await fetch("/api/me", { credentials: "same-origin" })).json()).user.id as string;
    });
    await localSql(page, "UPDATE tower_runs SET floor = ?, met = ? WHERE user_id = ? AND status = 'open'", floors.length, JSON.stringify({ floors, deck: [], decks: 1 }), user);
  }
  const card = await tapInTown(page, "home", "tower", page.getByRole("dialog", { name: "Battle Tower", exact: true }));
  await card.getByRole("button", { name: "Go in" }).click();
  const room = page.locator("canvas.town-shop-canvas");
  await expect(room).toHaveAttribute("data-room", "tower", { timeout: 20_000 });
  const clerk = page.getByRole("dialog", { name: "Clerk", exact: true });
  await expect(async () => {
    if (await clerk.isVisible()) return;
    const xy = await page.evaluate(() => (window as any).__shopAt?.("keeper") ?? null);
    const cv = xy && (await room.boundingBox());
    expect(cv).toBeTruthy();
    await page.mouse.click(cv!.x + xy.x, cv!.y + xy.y);
    await expect(clerk).toBeVisible({ timeout: 8000 });
  }).toPass({ timeout: 40_000 });
  if (party) {
    for (const n of [2, 3, 4]) {
      await clerk.getByRole("button", { name: "Add a bot" }).click();
      await expect(clerk.locator(".tw-seat:not(.free)")).toHaveCount(n, { timeout: 20_000 });
    }
    const start = clerk.getByRole("button", { name: "START", exact: true });
    await expect(start).toBeEnabled({ timeout: 20_000 });
    await start.click();
  } else await clerk.getByRole("button", { name: `Continue: floor ${floors!.length}` }).click();
}

const PLACES = ["tower-party-phone", "tower-party-desktop", "battle-tower-phone", "battle-tower-desktop", "claw-phone"];
const LIST = SIX.filter((s) => !ONLY || ONLY.includes(s.id));
for (const [i, v] of LIST.entries())
  for (const mode of MODES)
    test(`${WHO} ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(330_000);
      const page = await (await viewportContext(browser, v)).newPage();
      page.setDefaultTimeout(40_000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript(recorder);
      const q = `debug&nolanding&laststand=0&pace=quick&champion=${WHO}`;
      const out: Record<string, unknown> = {};
      const shot = async (tag: string) => {
        await page.screenshot({ path: `${OUT}/s-${mode}-${tag}--${v.id}.png`, scale: "css" });
        out[tag] = await look(page);
      };
      if (mode === "solo") {
        await page.goto(`/?${q}&boss=clown&clock=1500`);
        await openSoloBoss(page);
        await page.getByRole("main").getByRole("button", { name: "START" }).click();
      } else if (mode === "raid") {
        await named(page, "Player");
        await page.goto(`/?${q}&pool=sl${Math.random().toString(36).slice(2, 8)}`);
        await openBossRaid(page);
        await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
      } else if (mode === "boards") {
        await asAdmin(page);
        await page.goto(`/?${q}&twoboards=1&brain=stockfish`);
        await expect.poll(() => page.evaluate(() => !!(window as any).twoBoards?.waiting(0) && !!(window as any).twoBoards.waiting(1)), { timeout: 90_000 }).toBe(true);
      } else {
        await tower(page, q, mode === "tower" ? [["moo"], ["clown", "tiger"]] : null, mode === "party", PLACES[i % PLACES.length]!, v);
        await inPlay(page);
        await page.setViewportSize({ width: v.width, height: v.height });
      }
      if (mode !== "boards") await inPlay(page);
      // His real first lines, as the battle says them.
      await page.locator(".gk-unit .gk-bubble").first().waitFor({ state: "visible", timeout: 12_000 }).catch(() => undefined);
      await page.waitForTimeout(1800);
      await shot("real");
      await page.waitForTimeout(5000);
      out.realFrames = await page.evaluate(() => (window as any).__seen);
      const say = (text: string, sub: string) => page.evaluate(([t, s, k]) => { (window as any).__seen = []; (window as any).sayKing("", undefined, undefined, k); (window as any).sayKing(t, undefined, s, k); }, [text, sub, SHORT] as const);
      const until = (ms: number) => page.waitForTimeout(ms);
      // The God King's own box with his longest line, for the size.
      await say(LONGEST_LINE, "");
      await until(4000);
      await shot("own");
      if (TALKS) {
        for (const [i, l] of [...ALL].sort((a, b) => b.length - a.length).slice(0, 3).entries()) {
          await page.evaluate((x) => { (window as any).__seen = []; (window as any).sayKing("", undefined, undefined); (window as any).sayKing(x); }, l);
          await until(3600);
          await shot(`line-${i + 1}`);
        }
        out.lineFrames = await page.evaluate(() => (window as any).__seen);
        writeFileSync(`${OUT}/s-${mode}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
        await page.context().close();
        return;
      }
      await say(NOISE, LONGEST_LINE);
      await until(60);
      await shot("long-comes");
      await until(3500);
      await shot("long");
      out.longFrames = await page.evaluate(() => (window as any).__seen);
      await say(L.inCheck[1]!, "Check! Save your king.");
      await until(60);
      await shot("short-comes");
      await until(1500);
      await shot("short");
      await page.locator(".gk-unit .gk-bubble.leaving").first().waitFor({ state: "attached", timeout: 12_000 }).catch(() => undefined);
      await shot("short-goes");
      await until(700);
      out.shortFrames = await page.evaluate(() => (window as any).__seen);
      writeFileSync(`${OUT}/s-${mode}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
      await page.context().close();
    });
