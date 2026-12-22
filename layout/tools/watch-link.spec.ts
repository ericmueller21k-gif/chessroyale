import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { createLobbyFromHome, named, openBossRaid, pickMode, pickMove, submitMove, test } from "../../e2e/helpers.ts";
import { SIX, THEME, viewportContext, type Viewport } from "./nine.ts";
/**
 * "Reconnecting…" as the connection drops and comes back, on every page that says it: every frame of two seconds down and one and a half back,
 * and what moved while the page stayed the same. WATCH_LINK=fifty,squads,raid,cut; WATCH_AT=320x568,900x700 for other windows (under 768 px a phone).
 * STILLS_OUT, STILLS_SIZES, STILLS_THEME, STILLS_SHORT.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
const ONLY = process.env.STILLS_SIZES?.split(",");
const AT = process.env.WATCH_AT?.split(",").map((s): Viewport => { const [width, height] = s.split("x").map(Number) as [number, number]; return { id: `at-${s}`, label: s, width, height, scale: width < 768 ? 3 : 1, phone: width < 768 }; });
const MODES = (process.env.WATCH_LINK ?? "fifty,squads,raid").split(",");
test.describe.configure({ mode: "parallel" });
const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase?.kind ?? (window as any).squads?.lobby?.phase ?? "none").catch(() => "none");
/** Every frame: the red line's words, and the place of everything steady on the page. */
const record = (page: Page) =>
  page.evaluate(() => {
    const w = window as any;
    const STEADY = ".board, .board-row > .board-wrap, .opening-name, .fd-queue-line, .fd-seats, .fd-queue button, .fd-queue-rank, .hud-row, .history-nav, .history-nav > .nav-btn, .play-slot, .under-board, .mini-tower, .qchat, .mv-side, .boss-dock, .boss-dock-status, .boss-dock .gk-unit, .boss-bar, .sq-standings, .sq-boards, .sq-status, .cut-head, .cut-timer, .crowd-cut .btn, .crowd-cut .card, .play-footer";
    const seen = (e: Element) => e.getClientRects().length > 0 && getComputedStyle(e).visibility !== "hidden";
    w.__rec = { t0: performance.now(), frames: [] as unknown[], on: true };
    const f = () => {
      if (!w.__rec.on) return;
      const place: Record<string, number[]> = {};
      document.querySelectorAll(STEADY).forEach((e, i) => {
        if (!seen(e)) return;
        const b = e.getBoundingClientRect();
        let k = String(e.getAttribute("class")).split(" ").filter((c) => !/link-down|last/.test(c)).slice(0, 2).join(".");
        while (place[k]) k += "'";
        place[k] = [b.left, b.top, b.width, b.height].map((n) => Math.round(n * 10) / 10);
        void i;
      });
      const red = [...document.querySelectorAll<HTMLElement>("*")].filter((e) => !e.children.length && e.textContent === "Reconnecting…" && seen(e)).map((e) => {
        const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(), box = e.getBoundingClientRect(), cs = getComputedStyle(e);
        return { at: [b.left, b.top, b.right, b.bottom].map(Math.round), lines: Math.round(b.height / (parseFloat(cs.lineHeight) || b.height)), color: cs.color, font: cs.fontSize, cut: e.scrollWidth > e.clientWidth + 1 && cs.overflowX !== "visible", out: b.right > innerWidth || b.left < 0 || b.bottom > innerHeight, box: [box.width, box.height].map(Math.round), under: (() => { const h = document.elementFromPoint((b.left + b.right) / 2, (b.top + b.bottom) / 2); return h && (h === e || h.contains(e) || e.contains(h)) ? null : h?.className?.toString().slice(0, 40); })() };
      });
      w.__rec.frames.push({ t: Math.round(performance.now() - w.__rec.t0), kind: w.match?.phase?.kind ?? w.squads?.lobby?.phase ?? "none", key: w.match?.phase?.board?.fen ?? w.match?.phase?.vote?.id ?? "", red, place, line: [...document.querySelectorAll<HTMLElement>(".opening-name, .fd-queue-line, .play-slot, .boss-dock-status, .cut-timer")].filter(seen).map((e) => e.innerText.replace(/\s+/g, " ")).join(" | ") });
      requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
  });
type Frame = { t: number; kind: string; key: string; red: any[]; place: Record<string, number[]>; line: string };
async function drop(page: Page, tag: string, v: Viewport, out: Record<string, unknown>, downMs = 2000) {
  const ctx = page.context();
  await record(page);
  await page.waitForTimeout(350);
  await ctx.setOffline(true);
  const shown = await page.getByText("Reconnecting…").first().waitFor({ timeout: 6000 }).then(() => true, () => false);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${OUT}/l-${tag}-down--${v.id}.png`, scale: "css" }).catch(() => undefined);
  await page.waitForTimeout(downMs);
  await ctx.setOffline(false);
  const back = await expect(page.getByText("Reconnecting…")).toHaveCount(0, { timeout: 12_000 }).then(() => true, () => false);
  await page.waitForTimeout(1200);
  await page.screenshot({ path: `${OUT}/l-${tag}-back--${v.id}.png`, scale: "css" }).catch(() => undefined);
  const frames = (await page.evaluate(() => { const r = (window as any).__rec; r.on = false; return r.frames; })) as Frame[];
  const first = frames[0]!;
  const same = frames.filter((f) => f.kind === first.kind && f.key === first.key);
  const moved: Record<string, string> = {};
  for (const f of same) for (const [k, p] of Object.entries(first.place)) {
    const q = f.place[k];
    const d = q ? Math.max(...p.map((n, i) => Math.abs(n - q[i]!))) : -1;
    if ((d > 1 || d < 0) && !moved[k]) moved[k] = d < 0 ? `gone at ${f.t}` : `${p} -> ${q} at ${f.t}${f.red.length ? " (down)" : ""}`;
  }
  const lines: string[] = [];
  for (const f of frames) if (lines.at(-1)?.split("@ ")[1] !== f.line) lines.push(`${f.t}@ ${f.line}`);
  const red = frames.filter((f) => f.red.length);
  out[tag] = { shown, back, kind: first.kind, frames: frames.length, same: same.length, redFrames: red.length, red: red[0]?.red, redKinds: [...new Set(red.map((f) => f.kind))], spots: [...new Set(red.map((f) => f.red.map((r) => `${r.at}${r.cut ? " CUT" : ""}${r.out ? " OUT" : ""}${r.under ? ` UNDER ${r.under}` : ""}`).join(" + ")))].slice(0, 6), moved, lines: lines.slice(0, 14) };
}
const LIST = AT ?? SIX.filter((s) => !ONLY || ONLY.includes(s.id));
for (const v of LIST)
  for (const mode of MODES)
    test(`link ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(400_000);
      const out: Record<string, unknown> = {};
      const save = () => writeFileSync(`${OUT}/l-${mode}--${v.id}.json`, JSON.stringify(out, null, 1));
      const page = await (await viewportContext(browser, v)).newPage();
      page.setDefaultTimeout(30_000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      out.errors = errors;
      await named(page, "Playthrough");
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      await page.goto(`/?nolanding&debug&clock=25&pool=wl${Math.random().toString(36).slice(2, 8)}`);
      const pick = async () => {
        const fen = await page.evaluate(() => (window as any).match?.phase?.board?.fen as string | undefined).catch(() => undefined);
        if (fen) await submitMove(page, pickMove(fen, { byName: true }), fen).catch(() => undefined);
      };
      if (mode === "cut") {
        // (The 50 v 50's cut, a move each: your turn's own words and the last miss's, then the cut's page with the connection dropped, till you're out.)
        await page.goto("/?nolanding&debug&mode=crowd&format=team&rounds=1&clock=6");
        await createLobbyFromHome(page);
        await page.getByRole("button", { name: /Start with 1 player/ }).click();
        await expect.poll(() => phase(page), { timeout: 120_000, intervals: [50] }).toBe("play");
        await page.waitForTimeout(400);
        const slot = () => page.evaluate(() => { const e = [...document.querySelectorAll<HTMLElement>(".play-slot .waiting-banner")].find((x) => x.offsetWidth > 0); if (!e) return null; const b = e.getBoundingClientRect(), t = document.createRange(); t.selectNodeContents(e); const q = t.getBoundingClientRect(); return { text: e.textContent, box: [b.left, b.top, b.width, b.height].map(Math.round), words: [q.left, q.right, q.height].map(Math.round), spill: e.scrollWidth - e.clientWidth, color: getComputedStyle(e.querySelector("strong") ?? e).color }; });
        const yours = await slot();
        await page.screenshot({ path: `${OUT}/l-yours--${v.id}.png`, scale: "css" });
        await page.evaluate(() => { const m = (window as any).match; m.moves.push({ ...(m.moves[0] ?? {}), missNo: 3 }); m.emit(); });
        await page.waitForTimeout(300);
        out.words = { yours, last: await slot() };
        await page.screenshot({ path: `${OUT}/l-lastmiss--${v.id}.png`, scale: "css" });
        await page.evaluate(() => { const m = (window as any).match; m.moves.pop(); m.emit(); });
        for (let n = 1; n <= 3; n++) {
          await expect.poll(() => phase(page), { timeout: 90_000, intervals: [50] }).toBe("stageBreak");
          const youOut = await page.evaluate(() => (window as any).match.phase.youOut as boolean);
          await page.waitForTimeout(youOut ? 2600 : 2000);
          await drop(page, `cut${n}${youOut ? "-out" : ""}`, v, out, 900); save();
          if (youOut) break;
          await expect.poll(() => phase(page), { timeout: 60_000, intervals: [50] }).not.toBe("stageBreak");
        }
      } else if (mode === "raid") {
        await openBossRaid(page);
        await page.getByRole("button", { name: /^Join a Boss Battle/ }).click();
        await page.locator(".fd-seats, .fd-queue-line").first().waitFor();
        await page.waitForTimeout(800);
        await drop(page, "raid-queue", v, out, 800); save();
        await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/^(opening|play)$/);
        await page.waitForTimeout(700);
        await drop(page, "raid-opening", v, out); save();
        await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
        await page.waitForTimeout(1500);
        await drop(page, "raid-play", v, out); save();
        await pick();
        await page.waitForTimeout(700);
        await drop(page, "raid-in", v, out, 800); save();
      } else {
        await pickMode(page, mode === "squads" ? "Squads" : "50 v 50");
        await page.getByRole("button", { name: "PLAY", exact: true }).click();
        await page.locator(".fd-seats").waitFor();
        await page.waitForTimeout(1000);
        await drop(page, `${mode}-queue`, v, out, 800); save();
        await expect.poll(() => phase(page), { timeout: 60_000, intervals: [100] }).toBe("vote");
        await page.waitForTimeout(1800);
        await drop(page, `${mode}-vote`, v, out); save();
        await expect.poll(() => phase(page), { timeout: 120_000, intervals: [100] }).toMatch(/^(play|watching|bracket)$/);
        await page.waitForTimeout(1200);
        if (mode === "squads") {
          // (The first match's three coach cards and the round's title first.)
          for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "OK", exact: true }).click({ timeout: 4000 }).catch(() => undefined);
          await page.waitForTimeout(8500);
        }
        await drop(page, `${mode}-play`, v, out); save();
        if (mode === "fifty") {
          // (Your turn, and the other side's, whichever wasn't first.)
          const first = (out["fifty-play"] as any).kind;
          await pick();
          await expect.poll(() => phase(page), { timeout: 90_000, intervals: [50] }).toBe(first === "play" ? "watching" : "play");
          await page.waitForTimeout(500);
          await drop(page, "fifty-other", v, out, 1200); save();
        }
      }
      save();
      await page.context().close();
    });
