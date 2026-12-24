import { readFileSync, writeFileSync } from "node:fs";
import { expect } from "@playwright/test";
import { asAdmin, test } from "../../e2e/helpers.ts";
import { SIX, THEME } from "./nine.ts";
import { account } from "./watch-account.ts";
import { OUT, shooter } from "./shots.ts";
import { watchWords } from "./watch-words.ts";
import { underBox, watchBox } from "./watch-boxmoves.ts";
/**
 * A tutorial played from its opening to its end card, at each of the nine sizes, by tapping only what glows. TUT_PART=crowd,duel (or boss, squads, tower, chest, sample), TUT_SLOW=1 without `&quick`, TUT_LINES=2 stops after two lines (with TUT_AT), TUT_SIZES=phone-390x844,...
 * At each line, once it's typed: a picture (tut-<part>-<n>-<step>--<size>.png) and, in tut-<part>--<size>--<theme>.json: his box, the lights and the glow; words cut in the box; what the box covers (lit, board, buttons, words); lights past the window;
 * which words a boss's own box covers (`words`), words a light's edge runs through; words cut on the screen behind; the skip over something; and which parts of the screen moved since the line before. STILLS_THEME.
 */
const SIZES = process.env.TUT_SIZES?.split(",");
for (const PART of (process.env.TUT_PART ?? "sample").split(",")) for (const v of SIX.filter((s) => !SIZES || SIZES.includes(s.id)))
  test(`tutorial ${PART} on ${v.label} (${THEME})`, async ({ browser }) => {
    test.setTimeout(12 * 60_000);
    const page = await account(browser, v), { errors } = shooter(page, v, `tut-${PART}`), rows: Record<string, unknown>[] = [];
    page.on("pageerror", (e) => errors.push(`page error: ${String(e).slice(0, 200)}`));
    // TUT_LONGLINES="src/file.ts,...": every spoken line of each file (a sentence in quotes) is the file's longest one, so the bubbles are at their biggest.
    const LONG = (process.env.TUT_LONGLINES?.split(",") ?? []).map((f) => [...new Set([...readFileSync(f, "utf8").matchAll(/"([A-Z][^"\n\\]*[ ][^"\n\\]*[.!?…])"/g)].map((m) => m[1]!))].sort((x, y) => y.length - x.length)).filter((l) => l.length > 1);
    if (LONG.length) await page.route("**/*.js", async (route) => { const r = await route.fetch(); let js = await r.text(); for (const l of LONG) for (const t of l.slice(1)) js = js.replaceAll(`"${t}"`, JSON.stringify(l[0])).replaceAll("`" + t + "`", JSON.stringify(l[0])); await route.fulfill({ response: r, body: js }); });
    await asAdmin(page); await page.goto(`/?nolanding&tutorial=${PART}${process.env.TUT_SLOW ? "" : "&quick"}${process.env.TUT_AT ? `&at=${process.env.TUT_AT}` : ""}`);
    const shot = (n: string) => page.screenshot({ path: `${OUT}/tut-${PART}-${n}--${v.id}.png`, scale: "css" });
    const read = () => page.evaluate(() => {
      type B = { l: number; t: number; r: number; b: number };
      const box = (e: Element): B => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; }, ov = (a: B, b: B) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t)), R = (b: B) => [b.l, b.t, b.r, b.b].map((n) => Math.round(n)).join();
      const root = document.querySelector<HTMLElement>(".tut-root"), nb = document.querySelector<HTMLElement>(".tut-box.on"), words = nb?.querySelector<HTMLElement>(".tut-words"), hint = nb?.querySelector<HTMLElement>(".tut-hint");
      const over = document.querySelector(".tut-over")!.getBoundingClientRect(), holes = [...document.querySelectorAll(".tut-dim .wt-hole")].map((h) => { const n = (k: string) => Number(h.getAttribute(k)); return { l: n("x") + over.left, t: n("y") + over.top, r: n("x") + n("width") + over.left, b: n("y") + n("height") + over.top }; });
      const g = document.querySelector<HTMLElement>(".tut-glow"), glow = g ? box(g) : null, me = nb ? box(nb) : null, lit = glow ? [...holes, glow] : holes;
      const stage = [document.querySelector(".tut-stage")!, ...[...document.body.children].filter((e) => e.id !== "app" && !e.matches(".tut-over, script, style"))];
      const seen = (e: Element) => (e as HTMLElement).checkVisibility({ visibilityProperty: true, opacityProperty: true });
      const texts: { s: string; q: B; cut: boolean }[] = [];
      for (const s of stage) { const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) {
        const str = n.textContent?.trim(), p = n.parentElement; if (!str || !p || !seen(p)) continue; const r = document.createRange(); r.selectNodeContents(n); const q0 = r.getBoundingClientRect(); if (q0.width < 2 || q0.height < 2) continue;
        const full = { l: q0.left, t: q0.top, r: q0.right, b: q0.bottom }, q = { ...full }; let cut = false, clip = false;
        for (let e: HTMLElement | null = p; e && e !== document.body; e = e.parentElement) { const c = getComputedStyle(e); if (c.overflowX === "visible" && c.overflowY === "visible") continue; const b = box(e); const scrolls = /auto|scroll/.test(c.overflowY + c.overflowX); if (full.r > b.r + 0.6 && !scrolls) cut = true; q.l = Math.max(q.l, b.l); q.t = Math.max(q.t, b.t); q.r = Math.min(q.r, b.r); q.b = Math.min(q.b, b.b); if (q.r - q.l < 1 || q.b - q.t < 1) clip = true; }
        if (!clip && q.b > 0 && q.t < innerHeight) texts.push({ s: str.slice(0, 32), q, cut });
      } }
      // (A word half in and half out of a light.)
      const edge = texts.filter((t) => { const a = (t.q.r - t.q.l) * (t.q.b - t.q.t); return a > 0 && holes.some((h) => { const i = ov(t.q, h) / a; return i > 0.08 && i < 0.92; }) && !holes.some((h) => ov(t.q, h) / a >= 0.92); }).map((t) => t.s);
      const boards = [...document.querySelectorAll(".tut-stage .board.hb")].filter(seen).map(box), skip = document.querySelector(".tut-skip span"), sk = skip ? box(skip) : null;
      const parts: Record<string, string> = {}; document.querySelectorAll('.tut-stage .board.hb, .tut-stage [data-tut], .tut-stage button, .tut-stage header, .tut-stage [class*="hud"], .tut-stage [class*="dock"]').forEach((e) => { if (seen(e)) { const k = e.getAttribute("data-tut") ?? (e.matches(".board.hb") ? "board" : `${e.tagName}.${String(e.className).split(" ")[0]}`); let i = 0, key = k; while (parts[key]) key = `${k}#${++i}`; const b = box(e); if (b.r - b.l > 1) parts[key] = R(b); } });
      // (A lit board's light past its own squares, finding 98: how many px on each side.)
      const past = [...document.querySelectorAll(".tut-stage .hb-container")].filter(seen).map(box).flatMap((q) => holes.filter((h) => Math.abs(h.t - q.t) < 9 && Math.abs(h.b - q.b) < 9 && h.l < q.l + 1 && h.r > q.r - 1).map((h) => [q.l - h.l, q.t - h.t, h.r - q.r, h.b - q.b].map((n) => Math.round(n * 10) / 10)).filter((d) => Math.max(...d) > 0.75).map(String));
      const out = (b: B) => Math.round(Math.max(over.left - b.l, over.top - b.t, b.r - over.right, b.b - over.bottom, 0));
      return { step: root?.dataset.step, state: root?.dataset.state, text: words?.textContent ?? "", font: words ? getComputedStyle(words).fontSize : null, words_cut: words ? words.scrollHeight - words.clientHeight > 1 || words.scrollWidth - words.clientWidth > 1 : null, hint: hint?.textContent, hint_cut: hint ? hint.scrollWidth - hint.clientWidth > 1 : null, hint_on_words: words && hint ? (() => { const r = document.createRange(); r.selectNodeContents(words); return Math.round(ov({ ...box(words), b: r.getBoundingClientRect().bottom }, box(hint))); })() : null,
        box: me && R(me), box_out: me && out(me), holes: holes.map(R), holes_out: Math.max(0, ...holes.map(out)), glow_line_out: glow ? out({ l: glow.l - 3, t: glow.t - 3, r: glow.r + 3, b: glow.b + 3 }) : 0, past_squares: past, glow: glow && R(glow), box_on_lit: me ? lit.filter((h) => ov(h, me) > 1).map(R) : [], box_on_board: me ? boards.filter((b) => b.r - b.l >= 200).map((b) => Math.round((100 * ov(b, me)) / ((b.r - b.l) * (b.b - b.t)))) : [],
        box_on_words: me ? texts.filter((t) => ov(t.q, me) > 2).map((t) => t.s).slice(0, 14) : [], light_through: edge, cut_words: texts.filter((t) => t.cut).map((t) => t.s), skip_on: sk ? texts.filter((t) => ov(t.q, sk) > 2).map((t) => t.s) : [], page: [document.documentElement.scrollWidth - innerWidth, scrollY], parts };
    });
    let last = "", asked = false, n = 0, was: Record<string, string> = {};
    const end = page.getByTestId("tut-end"), glow = page.getByTestId("tut-glow");
    await expect(page.locator(".tut-root")).toBeVisible({ timeout: 40_000 }); await watchWords(page); await watchBox(page);
    const lines = Number(process.env.TUT_LINES ?? 1e9); for (const t0 = Date.now(); n < lines && Date.now() - t0 < 10 * 60_000; await page.waitForTimeout(60)) {
      if ((await end.count()) && (await end.isVisible())) break; if (!(await page.locator(".tut-root").count())) break;
      const now = await page.evaluate(() => { const r = document.querySelector<HTMLElement>(".tut-root"); return r?.dataset.state === "line" ? `${r.dataset.step}|${document.querySelector(".tut-words")?.textContent}|${!!document.querySelector(".tut-glow")}` : null; }).catch(() => null);
      if (!now) continue;
      const [x, y] = [v.width / 2, v.id.startsWith("tablet-across") ? 130 : 34]; // (Inside the page: a sideways tablet has black bars.)
      if (now !== last) {
        last = now; await page.waitForFunction(() => document.querySelector(".tut-hint.on") || !document.querySelector(".tut-box.on") || document.querySelector<HTMLElement>(".tut-root")?.dataset.state !== "line", undefined, { timeout: 20_000 }).catch(() => {}); await page.waitForTimeout(450);
        const r = await read().catch((e) => ({ step: "?", parts: {}, error: String(e) })) as Record<string, any>; const moved = Object.entries(r.parts as Record<string, string>).filter(([k, b]) => was[k] && was[k] !== b && was[k]!.split(",").some((q, i) => Math.abs(Number(q) - Number((b as string).split(",")[i])) > 1)).map(([k, b]) => `${k}: ${was[k]} > ${b}`); was = r.parts; delete r.parts; r.under = await underBox(page).catch(() => []);
        n++; r.n = n; r.moved = moved.slice(0, 12); rows.push(r); await shot(`${String(n).padStart(2, "0")}-${r.step}`);
      }
      // (Once: the question "Skip tutorial" asks, and back.)
      if (n === 3 && !asked) { asked = true; await page.getByTestId("tut-skip").click(); const ask = page.getByTestId("tut-skip-ask"); await ask.waitFor(); await page.waitForTimeout(350); await shot("00-skip"); rows.push({ step: "skip-ask", ...(await ask.evaluate((e) => { const b = e.getBoundingClientRect(); return { box: [b.left, b.top, b.right, b.bottom].map(Math.round).join(), box_out: Math.max(-b.left, -b.top, b.right - innerWidth, b.bottom - innerHeight, 0), cut_words: [...e.querySelectorAll<HTMLElement>("h2, p, button")].filter((q) => q.scrollWidth > q.clientWidth + 1).map((q) => q.innerText) }; })) }); await ask.getByRole("button", { name: "Keep going" }).click(); await ask.waitFor({ state: "detached" }); continue; }
      const g = (await glow.count()) ? await glow.boundingBox() : null; if (g) await page.mouse.click(g.x + g.width / 2, g.y + g.height / 2); else await page.mouse.click(x, y);
    }
    await page.waitForTimeout(900); await shot("99-end");
    const ended = await page.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-testid="tut-end"]'); if (!e) return null; const b = e.getBoundingClientRect(); return { text: e.innerText.replace(/\s+/g, " "), box: [b.left, b.top, b.right, b.bottom].map(Math.round), cut: [...e.querySelectorAll<HTMLElement>("*")].filter((q) => q.scrollWidth > q.clientWidth + 1 && q.clientWidth > 0).map((q) => q.innerText.slice(0, 40)) }; });
    writeFileSync(`${OUT}/tut-${PART}--${v.id}--${THEME}.json`, JSON.stringify({ rows, ended, errors, moves: await page.evaluate(() => ({ ...(window as any).__moved, rows: (window as any).__moves })), words: await page.evaluate(() => ({ ask: (window as any).__ask, dock: (window as any).__dock })) }, null, 1)); expect(ended || n >= lines || (await page.locator(".tut-root").count()) === 0, "it reached its end").toBeTruthy(); await page.context().close();
  });
