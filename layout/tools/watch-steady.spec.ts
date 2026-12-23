import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, test } from "../../e2e/helpers.ts";
import { CHAMPION_VOICES } from "../../packages/app/src/characters/champion-voices.ts";
import { BOSS_KITS } from "../../packages/app/src/characters/kits.ts";
import { KING_LINES } from "../../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../../packages/app/src/power-tips.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
/**
 * Speech boxes in a boss battle alone, signed in with friends and chat showing. Every line a champion and a boss can say: its box, its rows, what words, buttons or pieces it lies over, past the window or cut. Then some lines
 * typed out for real, every frame: does a word that's already up change its place? ST_PAIRS="god-king:gardener,bunny:sawyer"; ST_TYPE="one|two" (more lines to type). steady--<champion>-<boss>--<size>.json; steady-report.py <folder> [<main's folder>].
 */
const OUT = process.env.STILLS_OUT!, PAIRS = (process.env.ST_PAIRS ?? "god-king:gardener,bunny:sawyer,ninja:clown,reina:gingerbread").split(",").map((p) => p.split(":") as [string, string]);
const TYPE = ["Mind the flower beds.", "Up again. The fight goes on.", "That tile is hot! Please don't stay long.", "Watch the sawdust!", ...(process.env.ST_TYPE?.split("|") ?? [])];
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const all = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(all) : []), uniq = (a: string[]) => [...new Set(a)];
const measure = (page: Page, hook: string, line: string) => page.evaluate(async ([hook, line]) => {
  (window as any)[hook]?.(line); for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
  const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 1;
  const e = [...document.querySelectorAll<HTMLElement>(hook === "sayKing" ? ".gk-bubble" : ".bc-bubble, .bc-bar-bubble")].find((x) => x.checkVisibility({ visibilityProperty: true }) && x.offsetWidth > 1); if (!e) return null;
  const b = e.getBoundingClientRect(), over: string[] = [], hit = (q: { left: number; right: number; top: number; bottom: number }) => { const W = Math.min(b.right, q.right) - Math.max(b.left, q.left), H = Math.min(b.bottom, q.bottom) - Math.max(b.top, q.top); return W > 3 && H > 3 ? `${Math.round(W)}x${Math.round(H)}` : null; };
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement!; if (!n.textContent!.trim() || p.closest(".gk-bubble, .bc-bubble, .bc-bar-bubble, .hb-container, script, style, .sr-only") || !vis(p) || (p.closest(".fd-side") && p.closest(".fd-side")!.clientWidth < 120)) continue; const g = document.createRange(); g.selectNodeContents(n); const q0 = g.getBoundingClientRect(), q = { left: q0.left, right: q0.right, top: q0.top, bottom: q0.bottom }; for (let a: HTMLElement | null = p; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") { const c = a.getBoundingClientRect(); q.left = Math.max(q.left, c.left); q.right = Math.min(q.right, c.right); q.top = Math.max(q.top, c.top); q.bottom = Math.min(q.bottom, c.bottom); } const h = hit(q); if (h) over.push(`"${n.textContent!.trim().slice(0, 24)}" ${h}`); }
  for (const q of document.querySelectorAll<HTMLElement>("button, input")) if (vis(q) && !e.contains(q)) { const h = hit(q.getBoundingClientRect()); if (h) over.push(`button ${(q.getAttribute("aria-label") || q.innerText || q.className).slice(0, 24)} ${h}`); }
  const board = [...document.querySelectorAll(".board-row > .board-wrap .hb-board, .board-row > .board-wrap .hb-container")].find(vis)?.getBoundingClientRect(), m = (window as any).match, fen = m?.phase?.board?.fen as string | undefined;
  if (board && fen) { const s = board.width / 8; fen.split(" ")[0]!.split("/").forEach((row, r) => { let c = 0; for (const ch of row) if (/\d/.test(ch)) c += +ch; else { const h = hit({ left: board.left + c * s + s * 0.15, right: board.left + (c + 1) * s - s * 0.15, top: board.top + r * s + s * 0.1, bottom: board.top + (r + 1) * s - s * 0.1 }); if (h) over.push(`piece ${ch} ${"abcdefgh"[c]}${8 - r} ${h}`); c++; } }); }
  const clip = e.querySelector<HTMLElement>(".speech-clip"), k = Number(getComputedStyle(e).fontSize.replace("px", ""));
  return { box: [b.left, b.top, b.width, b.height].map((x) => Math.round(x * 10) / 10), font: k, over, out: b.left < -1 || b.top < -1 || b.right > innerWidth + 1 || b.bottom > innerHeight + 1, cut: !!clip && clip.scrollHeight > clip.clientHeight + 1, says: (e.getAttribute("aria-label") ?? e.innerText).slice(0, 90) };
}, [hook, line] as const);
/** The line typed for real: the words up at each frame with where each stands, and any that moved. */
const typed = (page: Page, hook: string, line: string) => page.evaluate(async ([hook, line]) => {
  (window as any)[hook]?.(line); const at = new Map<string, number[]>(), moved: string[] = []; let boxes = new Set<string>(), frames = 0, most = 0;
  for (const end = performance.now() + 700 + line.length * 75; performance.now() < end; ) {
    await new Promise((r) => requestAnimationFrame(r));
    const e = [...document.querySelectorAll<HTMLElement>(hook === "sayKing" ? ".gk-bubble" : ".bc-bubble, .bc-bar-bubble")].find((x) => x.checkVisibility({ visibilityProperty: true }) && x.offsetWidth > 1), l = e?.querySelector<HTMLElement>(".speech-line"); if (!e || !l) continue;
    frames++; const o = e.getBoundingClientRect(); boxes.add([o.width, o.height].map((x) => Math.round(x)).join("x")); let count = 0;
    const texts: Text[] = [], w = document.createTreeWalker(l, NodeFilter.SHOW_TEXT); while (w.nextNode()) texts.push(w.currentNode as Text);
    const full = texts.map((t) => t.data).join(""); let base = 0; const pos: { t: Text; i: number }[] = []; for (const t of texts) { for (let i = 0; i < t.data.length; i++) pos.push({ t, i }); base += t.data.length; }
    for (const m of full.matchAll(/[^\s\u2060]+/g)) { const p = pos[m.index!]!; count++; const g = document.createRange(); g.setStart(p.t, p.i); g.setEnd(p.t, p.i + 1); const q = g.getBoundingClientRect(), now = [Math.round((q.left - o.left) * 10) / 10, Math.round((q.top - o.top) * 10) / 10], key = `${m.index}:${m[0]}`, was = at.get(key); if (was && (Math.abs(was[1]! - now[1]!) > 3 || Math.abs(was[0]! - now[0]!) > 1.5)) moved.push(`${m[0]} ${was} to ${now}`); at.set(key, now); }
    most = Math.max(most, count);
  }
  return { line, frames, words: most, boxes: [...boxes], moved: [...new Set(moved)].slice(0, 6) };
}, [hook, line] as const);
for (const [who, boss] of PAIRS)
  for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
    test(`speech, ${who} and ${boss} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(280_000);
      const page = await account(browser, v), out: any = { king: {}, boss: {}, typed: [], errors: [] }; page.on("pageerror", (e) => out.errors.push(e.message)); await asAdmin(page);
      await page.goto(`/?nolanding&debug&laststand=0&pace=quick&clock=600&boss=${boss}${who === "god-king" ? "" : `&champion=${who}`}`); await bossAloneFromHome(page);
      await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 60_000 }).toBe("play"); await page.waitForTimeout(5000);
      const still = await page.addStyleTag({ content: ".gk-bubble, .bc-bubble, .bc-bar-bubble { animation: none !important; transition: none !important; }" });
      const king = uniq([...all(who === "god-king" ? KING_LINES : (CHAMPION_VOICES as any)[who]?.lines), ...all(TEACHING_LINES)]), his = uniq(all((({ kits, name }) => (kits[name] ?? kits[boss[0]!.toUpperCase() + boss.slice(1)] ?? kits[Object.keys(kits).find((k) => k.toLowerCase().startsWith(boss))!])?.lines)({ kits: BOSS_KITS as any, name: await page.evaluate(() => (window as any).match.boss.name as string) })));
      for (const l of king) out.king[l] = await measure(page, "sayKing", l);
      for (const l of his) out.boss[l] = await measure(page, "sayBoss", l);
      await still.evaluate((e) => (e as HTMLElement).remove());
      const f = (a: string[]) => a.filter((l) => TYPE.includes(l) || /f[fil]/.test(l)).sort((x, y) => +TYPE.includes(y) - +TYPE.includes(x)).slice(0, 4).concat([...a].sort((x, y) => y.length - x.length).slice(0, 1));
      for (const [hook, ls] of [["sayKing", f(king)], ["sayBoss", f(his)]] as const) for (const l of uniq(ls)) { out.typed.push(await typed(page, hook, l)); if (TYPE.includes(l)) await page.screenshot({ path: `${OUT}/${who}-${l.replace(/\W+/g, "-").slice(0, 24)}--${v.id}.png`, scale: "css" }); }
      writeFileSync(`${OUT}/steady--${who}-${boss}--${v.id}.json`, JSON.stringify(out, null, 1)); await page.context().close();
    });
