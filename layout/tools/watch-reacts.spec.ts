import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { asAdmin, bossAloneFromHome, keepMazeRun, localSql, named, openBossRaid, pickMove, tapInTown, test } from "../../e2e/helpers.ts";
import { CHAMPION_VOICES } from "../../packages/app/src/characters/champion-voices.ts";
import { KING_POWER_LINES } from "../../packages/app/src/characters/king-power-lines.ts";
import { KING_LINES, REACT_CUES } from "../../packages/app/src/godKing.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";
import { account } from "./watch-account.ts";
import { party } from "./watch-party.ts";
/**
 * The champions' reactions (Dec 23, claude/champions-react): every reaction line in the champion's box, what it covers that no older line covers, cut or past the window; then his three
 * gestures, every frame: the figure's size, his painted pixels over the clock, the line, your pawn, past the window or cut at his canvas's edge, and whether anything on the page moves.
 * RE_MODES=solo,raid,tower,party,minion,boards; RE_WHO=god-king,goose (all: every champion); RE_ALL=1: every champion's lines on each page. RE_REAL=freeze or cheer:ahead: moves are played for real instead (RE_MOVES, 4), and every frame of his boxes, his figure and the page is kept: what he said, for how long, over what, with the boss still talking, and what moved as it came or went.
 * The gestures need `window.__gesture` (add it to king-gesture.ts in the checkout, never committed). reacts--<mode>-<who>--<size>.json; reacts-report.py <folder>.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const IDS = Object.keys(CHAMPION_VOICES) as (keyof typeof CHAMPION_VOICES)[];
const WHO = process.env.RE_WHO === "all" ? IDS : ((process.env.RE_WHO ?? "god-king").split(",") as typeof IDS), MODES = (process.env.RE_MODES ?? "solo").split(","), REAL = process.env.RE_REAL;
const uniq = (a: string[]) => [...new Set(a)], isReact = (c: string) => (REACT_CUES as readonly string[]).includes(c);
const linesOf = (id: (typeof IDS)[number]) => {
  const v = CHAMPION_VOICES[id], all = Object.entries((v.lines ?? KING_LINES) as Record<string, readonly string[]>);
  return { old: uniq(all.filter(([c]) => !isReact(c)).flatMap(([, l]) => l)), fresh: uniq([...all.filter(([c]) => isReact(c)).flatMap(([, l]) => l), ...Object.values((id === "god-king" ? KING_POWER_LINES : v.powers) ?? {}).flat()] as string[]) };
};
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


/** One gesture, every frame. */
const gesture = (page: Page, kind: string, ms = 2100) => page.evaluate(async ([kind, ms]) => {
  const c0 = [...document.querySelectorAll<HTMLCanvasElement>(".gk-unit .gk-canvas")].find((e) => e.getClientRects().length); if (!c0) return { none: true } as any;
  const PARTS = ".board-wrap, .boss-bar, .dk-clock, .tb-clock, .boss-dock, .you-pawn, .qchat, .gk-unit, .gk-unit-charges, .under-board, .dk-text";
  const at = () => [...document.querySelectorAll<HTMLElement>(PARTS)].filter((e) => e.getClientRects().length).map((e) => { const r = e.getBoundingClientRect(); return [e.className.split(" ")[0]!, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(" "); });
  const text = (s: string) => { const e = [...document.querySelectorAll(s)].find((x) => x.getClientRects().length); if (!e) return null; const r = document.createRange(); r.selectNodeContents(e); const b = r.getBoundingClientRect(); return b.width ? b : null; };
  const look = () => {
    const c = [...document.querySelectorAll<HTMLCanvasElement>(".gk-unit .gk-canvas")].find((e) => e.getClientRects().length); if (!c?.width) return null;
    const q = c.getBoundingClientRect(), d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data, kx = q.width / c.width, ky = q.height / c.height;
    const spots: Record<string, DOMRect | null> = { clock: text(".dk-clock .dk-time") ?? text(".dk-clock") ?? text(".tb-clock"), line: text(".dk-text"), pawn: document.querySelector(".you-pawn")?.getBoundingClientRect() ?? null, name: text(".boss-name") }, over: Record<string, number> = { clock: 0, line: 0, pawn: 0, name: 0 };
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, edge = 0;
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 90) { const X = q.left + (x + 0.5) * kx, Y = q.top + (y + 0.5) * ky; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); if (!x || !y || x === c.width - 1) edge++; for (const k in spots) { const b = spots[k]; if (b && X > b.left && X < b.right && Y > b.top && Y < b.bottom) over[k]! += kx * ky; } }
    return { pixel: Math.round(kx * 1000) / 1000, canvas: [c.width, c.height], box: [x0, y0, x1, y1].map(Math.round), over, edge, past: Math.max(0, Math.round(-x0), Math.round(-y0), Math.round(x1 - innerWidth), Math.round(y1 - innerHeight)), feet: Math.round(y1 * 10) / 10 };
  };
  const rest = look(), was = at(), moved = new Map<string, number>(), sizes = new Set<string>(), max: Record<string, number> = { clock: 0, line: 0, pawn: 0, name: 0, past: 0, edge: 0 }, box = [1e9, 1e9, -1e9, -1e9]; let frames = 0; const feet = new Set<number>();
  (window as any).__gesture(kind);
  for (const end = performance.now() + (ms as number); performance.now() < end; ) {
    await new Promise((r) => requestAnimationFrame(r)); const n = look(); if (!n) continue; frames++; sizes.add(`${n.pixel}`); feet.add(n.feet);
    for (const k of ["clock", "line", "pawn", "name"]) max[k] = Math.max(max[k]!, Math.round(n.over[k]!)); max.past = Math.max(max.past!, n.past); max.edge = Math.max(max.edge!, n.edge); box[0] = Math.min(box[0]!, n.box[0]!); box[1] = Math.min(box[1]!, n.box[1]!); box[2] = Math.max(box[2]!, n.box[2]!); box[3] = Math.max(box[3]!, n.box[3]!);
    at().forEach((p, i) => { if (was[i] && p !== was[i]) moved.set(`${was[i]} -> ${p}`, (moved.get(`${was[i]} -> ${p}`) ?? 0) + 1); });
  }
  return { frames, rest, sizes: [...sizes], feet: [Math.min(...feet), Math.max(...feet)], max, box, moved: [...moved].slice(0, 6), after: look()?.box };
}, [kind, ms] as const);

/** Real play, every frame: his box, the boss's, his figure's act and the page's places, one entry each time one changes. */
const filmer = () => { const w = window as any; w.__r = []; let last = ""; const vis = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.getBoundingClientRect().width > 1, R = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
  const f = () => { requestAnimationFrame(f); const k = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find(vis), b = [...document.querySelectorAll<HTMLElement>(".bc-bubble, .bc-bar-bubble")].find(vis), c = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-canvas")].find(vis); if (!document.querySelector(".board-wrap")) return;
    const over: string[] = []; if (k) { const q = k.getBoundingClientRect(); for (const e of document.querySelectorAll<HTMLElement>(".dk-clock, .dk-text, .tb-clock, .boss-dock button, .board-wrap, .qchat input")) if (!e.closest(".gk-unit") && vis(e)) { const o = e.getBoundingClientRect(), W = Math.min(q.right, o.right) - Math.max(q.left, o.left), H = Math.min(q.bottom, o.bottom) - Math.max(q.top, o.top); if (W > 3 && H > 3) over.push(`${e.getAttribute("aria-label") ?? e.className} ${Math.round(W)}x${Math.round(H)}`.slice(0, 50)); } }
    const now = { king: k ? { says: k.getAttribute("aria-label") ?? k.querySelector(".speech-line")?.textContent, box: R(k), out: R(k)[0]! < 0 || R(k)[1]! < 0 || R(k)[2]! > innerWidth || R(k)[3]! > innerHeight, over } : null, boss: b ? (b.getAttribute("aria-label") ?? b.textContent)!.slice(0, 60) : null, act: c?.dataset.anim ?? c?.closest("[data-anim]")?.getAttribute("data-anim") ?? c?.parentElement?.className ?? null, fig: c ? [c.offsetWidth, c.offsetHeight] : null, places: [...document.querySelectorAll<HTMLElement>(".board-wrap, .boss-bar, .dk-clock, .tb-clock, .boss-dock, .gk-unit, .qchat, .gk-unit-charges")].filter(vis).map((e) => `${e.className.split(" ")[0]} ${R(e)}`) }, s = JSON.stringify(now);
    if (s !== last) { last = s; w.__r.push({ t: Math.round(performance.now()), ...now }); } }; requestAnimationFrame(f); };
const RUN = { at: { c: 17, r: 7 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, roll: "queen", lives: 1, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, fight: { minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" } };
const PLACES = ["tower-party-phone", "tower-party-desktop", "battle-tower-phone", "battle-tower-desktop", "claw-phone"];
for (const [n, v] of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)).entries())
  for (const mode of MODES) for (const who of WHO)
    test(`reactions, ${who} in ${mode} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(330_000);
      const real = REAL?.startsWith("cheer:") ? `&cheer=${REAL.slice(6)}` : REAL ? `&power=${REAL}` : "", q = `debug&nolanding&laststand=0&pace=quick&champion=${who}${real}`, out: any = { errors: [], lines: {}, gestures: {} };
      const signed = mode !== "tower" && mode !== "raid", page = signed ? await account(browser, v) : await (await viewportContext(browser, v)).newPage();
      page.setDefaultTimeout(40_000); page.on("pageerror", (e) => out.errors.push(e.message)); await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      const save = () => writeFileSync(`${OUT}/reacts--${mode}-${who}--${v.id}.json`, JSON.stringify(out, null, 1)), shot = (t: string) => page.screenshot({ path: `${OUT}/r-${mode}-${who}-${t}--${v.id}.png`, scale: "css" });
      const play = () => expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 120_000 }).toBe("play");
      if (mode === "solo") { await asAdmin(page); await page.goto(`/?${q}&clock=600&boss=${process.env.RE_BOSS ?? "gingerbread"}`); await bossAloneFromHome(page); await play(); }
      else if (mode === "raid") { await named(page, "Player"); await page.goto(`/?${q}&pool=re${Math.random().toString(36).slice(2, 8)}`); await openBossRaid(page); await page.getByRole("button", { name: /^Join a Boss Battle/ }).click(); await play(); }
      else if (mode === "tower") { await tower(page, q, [["moo"], ["clown", "tiger"]], false, PLACES[n % PLACES.length]!, v); await play(); await page.setViewportSize({ width: v.width, height: v.height }); }
      else if (mode === "party") { await page.goto(`/?${q}`); await page.waitForTimeout(800); await page.setViewportSize(v.width >= 900 && v.width < 1024 ? { width: 1366, height: 768 } : { width: v.width, height: v.height }); await party(page); await play(); await page.setViewportSize({ width: v.width, height: v.height }); }
      else if (mode === "minion") { await asAdmin(page); await page.goto(`/?${q}`); await keepMazeRun(page, RUN as any, { onServer: true }); await page.goto(`/dungeon-tokens?${q}`); await play(); }
      else { await asAdmin(page); await page.goto(`/?${q}&twoboards=1&brain=stockfish`); await expect.poll(() => page.evaluate(() => !!(window as any).twoBoards?.waiting(0) && !!(window as any).twoBoards.waiting(1)), { timeout: 90_000 }).toBe(true); }
      await page.locator(".gk-unit .gk-canvas").first().waitFor({ state: "visible", timeout: 20_000 }); await page.waitForTimeout(mode === "raid" ? 1500 : 5000);
      if (REAL) {
        await page.evaluate(filmer); const fresh = new Set(IDS.flatMap((i) => linesOf(i).fresh)); let shots = 0; const lastFen: string[] = [];
        for (let n = 0; n < Number(process.env.RE_MOVES ?? 4); n++) for (const i of mode === "boards" ? [0, 1] : [0]) {
          const was = lastFen[i]; const ready = await expect.poll(() => page.evaluate(([b, i, was]) => { const w = window as any, v = b ? w.twoBoards?.boards[i as number].view : w.match, p = v?.phase; return (b ? !!w.twoBoards?.waiting(i) : p?.kind === "play" && Date.now() >= (p.startsAt ?? 0)) && p?.board?.fen !== was; }, [mode === "boards", i, was ?? ""] as const).catch(() => false), { timeout: 60_000 }).toBe(true).then(() => true, () => false); (out.log ??= []).push(`${n}.${i} ready ${ready} ${await page.evaluate(() => { const p = (window as any).match?.phase; return `${p?.kind} ${p?.board?.fen}`; })}`); if (!ready) { await shot(`stuck-${n}`); break; }
          const t0 = Date.now(); while (Date.now() - t0 < (n ? 9000 : 1200)) { const l = await page.evaluate(() => (window as any).__r.at(-1)?.king?.says as string | undefined); if (l && fresh.has(l) && shots < 3) { await page.waitForTimeout(l.length * 40 + 500); await shot(`real-${++shots}`); break; } await page.waitForTimeout(120); }
          const t = await page.evaluate(([b, i]) => { const v = b ? (window as any).twoBoards.boards[i].view : (window as any).match; return { fen: v.phase?.board?.fen as string | undefined, allowed: (v.runner?.crowdAllowed?.() ?? null) as string[] | null }; }, [mode === "boards", i] as const); if (!t.fen) break; lastFen[i] = t.fen;
          await page.evaluate(([b, i, m]) => { const v = b ? (window as any).twoBoards.boards[i as number].view : (window as any).match; v.submit(m); }, [mode === "boards", i, pickMove(t.fen, { allowed: t.allowed })] as const); await page.waitForTimeout(1200);
        }
        out.real = await page.evaluate(() => (window as any).__r); out.fresh = [...fresh]; save(); await page.context().close(); return;
      }
      const still = await page.addStyleTag({ content: ".gk-bubble { animation: none !important; transition: none !important; }" });
      const mine = (process.env.RE_ALL ? IDS : [who]).map(linesOf), long = (a: string[], n: number) => { const s = [...a].sort((x, y) => y.length - x.length), w = (l: string) => Math.max(...l.split(" ").map((x) => x.length)); return uniq([...s.slice(0, n), ...[...a].sort((x, y) => w(y) - w(x)).slice(0, 5)]); };
      out.old = {}; for (const m of mine) { for (const l of long(m.old, process.env.RE_ALL ? 6 : 14)) out.old[l] = await measure(page, "sayKing", l); for (const l of process.env.RE_ALL ? long(m.fresh, 12) : m.fresh) out.lines[l] = await measure(page, "sayKing", l); }
      save(); const shown = Object.entries(out.lines).filter(([, x]) => x) as [string, any][], worst = shown.sort((a, b) => b[1].over.length - a[1].over.length || b[1].box[2] * b[1].box[3] - a[1].box[2] * a[1].box[3])[0]?.[0];
      await still.evaluate((e) => (e as HTMLElement).remove());
      if (worst) { await page.evaluate((l) => (window as any).sayKing(l), worst); await page.waitForTimeout(600 + worst.length * 45); out.worst = worst; await shot("line"); await page.evaluate(() => (window as any).sayKing("")); await page.waitForTimeout(400); }
      if (await page.evaluate(() => !!(window as any).__gesture)) for (const g of ["fist", "point", "wince"]) { out.gestures[g] = await gesture(page, g); await page.waitForTimeout(250); await page.evaluate((g) => (window as any).__gesture(g), g); await page.waitForTimeout(g === "wince" ? 180 : 420); await shot(g); await page.waitForTimeout(1700); }
      save(); await page.context().close();
    });
