import { mkdirSync, writeFileSync } from "node:fs";
import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { asAdmin, asSignedIn, bossAloneFromHome, keepMazeRun, pickMove, test } from "../../e2e/helpers.ts";
import { yourMove } from "../../e2e/boss-battle.ts";
import { SIX, THEME, viewportContext } from "./nine.ts";

/**
 * The Last Stand's line and the God King's menu, in a normal fight and on each of two boards. SL_PARTS="normal,pair,quick":
 * normal and pair: a forced Last Stand; while each of its two messages is up, its real boxes are given the longest words the game can say, and measured
 * (cut, type size on the glass, over a button or the clock), with a picture; his menu's box; every button brought into view, and what that moved.
 * quick (the pair, phones and the tablet upright): real moves until a minion's words are up as your turn starts, then a Last Stand on a square under them SL_THINK ms later (1000): how long the words lie over it.
 * attack (same sizes): his line as he attacks the king, in every frame, by the rank it lands on (SL_RANKS): over the two of them, or moved.
 * STILLS_OUT, STILLS_SIZES, STILLS_THEME; SL_SEEDS (quick's tries). standline--<part>--<size>.json; standline-report.py <folder>.
 */
const OUT = process.env.STILLS_OUT!;
mkdirSync(OUT, { recursive: true });
test.describe.configure({ mode: "parallel" });
const PARTS = (process.env.SL_PARTS ?? "normal,pair,quick").split(",");
const g = <T>(p: Page, f: (a: any) => T, a?: unknown) => p.evaluate(f as any, a) as Promise<T>;
const ready = (p: Page) => expect.poll(() => g(p, () => { const t = (window as any).twoBoards; return !!t?.waiting(0) && t.waiting(1); }).catch(() => false), { timeout: 60_000 }).toBe(true);
/** On the page: the message now up on board `i` with each of the longest words, measured. */
const measure = (i: number) => {
  const root = document.querySelectorAll(".tb-pane")[i] ?? document, status = root.querySelector<HTMLElement>(".boss-dock-status")!, text = status?.querySelector<HTMLElement>(".dk-text"), lines = [...(text?.querySelectorAll<HTMLElement>(".stand-line, .dock-line") ?? [])];
  if (!lines.length) return null;
  const warning = !!text!.querySelector(".blunder-mark"), shown = (e: Element) => e.getClientRects().length > 0, z = visualViewport?.scale ?? 1;
  const last = (e: Element): Text => { const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT); let n = w.nextNode() as Text, t = n; while ((n = w.nextNode() as Text)) if (n.textContent!.trim()) t = n; return t; };
  const put = (e: Element | null, s: string) => { if (e) last(e).textContent = s; };
  const check = (what: string) => {
    const bad: string[] = [], S = status.getBoundingClientRect(), T = text!.getBoundingClientRect();
    for (const l of lines) for (const e of [l, ...l.querySelectorAll<HTMLElement>("*")]) if (shown(e) && getComputedStyle(e).overflowX !== "visible" && e.scrollWidth > e.clientWidth) bad.push(`cut by ${e.scrollWidth - e.clientWidth}`);
    for (const l of lines.filter(shown)) { const r = document.createRange(); r.selectNodeContents(l); const b = r.getBoundingClientRect(); if (b.right > T.right + 1 || b.left < T.left - 1) bad.push(`past its text box by ${Math.round(Math.max(b.right - T.right, T.left - b.left))}`); if (b.bottom > S.bottom + 1 || b.top < S.top - 1) bad.push(`past the box, up and down, by ${Math.round(Math.max(b.bottom - S.bottom, S.top - b.top))}`); const c = status.querySelector(".dk-time, .dk-clock"); if (c && shown(c)) { const o = c.getBoundingClientRect(); if (b.right > o.left + 1 && b.left < o.right - 1) bad.push("over the clock"); } }
    return { what, says: lines.filter(shown).map((l) => l.innerText.replace(/\s+/g, " ").trim()).join(" / "), px: lines.filter(shown).map((l) => +(parseFloat(getComputedStyle(l).fontSize) * z * (l.getBoundingClientRect().height / (l.offsetHeight || 1) || 1)).toFixed(1)), room: text!.clientWidth, bad: [...new Set(bad)] };
  };
  // (Where the page fits its words in code, DockWords.tsx: its own marks, `dk-long` and `dk-short`, and the same tries in the same order, since words put in by hand don't set it off.)
  if (text!.querySelector(".dk-long")) {
    const fits = /fit-|dk-text$/.test(text!.className), lead = ["fit-lead", "fit-lead fit-short", "fit-lead fit-short fit-tight"], tries = [["", "fit-short", "fit-short fit-tight"], lead].flatMap((w) => ["", "fit-12", "fit-11"].flatMap((z) => w.map((x) => `dk-text ${x} ${z}`.replace(/\s+/g, " ").trim()))), was = text!.className, nodes = lines.map((l) => [...l.childNodes]);
    tries.push(`${tries.at(-1)} fit-bare`);
    const fit = () => { if (!fits) return; const room = text!.getBoundingClientRect().width; const wraps = getComputedStyle(text!).whiteSpace === "normal"; for (const t of tries) { text!.className = `${t} fitting`; if (wraps) { if (text!.offsetHeight <= text!.parentElement!.clientHeight && text!.scrollWidth <= text!.clientWidth) { text!.className = t; return; } continue; } const b = [...text!.children].map((c) => c.getBoundingClientRect()).filter((r) => r.width); if (Math.max(...b.map((r) => r.right)) - Math.min(...b.map((r) => r.left)) <= room) { text!.className = t; return; } } text!.className = tries.at(-1)!; };
    const L = (x: string) => `<span class="dk-long">${x}</span>`, S = (x: string) => `<span class="dk-short" data-s="${x}"></span>`, crown = lines[0]!.querySelector(".gold svg, .gold img, .gold .glyph")?.outerHTML ?? "", bolt = '<svg width="1em" height="1em"></svg>';
    const real = () => { const c = check(""), sh = (e: Element): string => [...e.childNodes].map((n) => (n.nodeType === 3 ? n.textContent! : !(n as Element).getClientRects().length && getComputedStyle(n as Element).display !== "contents" ? "" : (n as HTMLElement).dataset?.s && getComputedStyle(n as Element).display !== "none" ? (n as HTMLElement).dataset.s! : sh(n as Element))).join(""); c.says = `${lines.filter(shown).map(sh).join(" / ")} [${text!.className.replace("dk-text", "").trim()}]`; return c; };
    const out: any[] = [real()], add = (one: string, two: string) => { lines[0]!.innerHTML = one; if (lines[1]) lines[1].innerHTML = two; fit(); out.push(real()); };
    if (warning) for (const m of ["Nbxd7+", "R1xd7+", "exd8=Q+", "Qa4xc6+", "O-O-O+"]) for (const [w, n] of [["Your chances 53% → 50%", "53% → 50%"], ["Your chances 100% → 44%", "100% → 44%"], ["Throws the game away", ""], ["Loses your knight", ""], ["Allows mate", ""]]) { const short = lines[1]?.querySelector<HTMLElement>(".dk-short")?.dataset.s; add(`<strong class="bad blunder-mark">?? ${L("Blunder: ")}${m}</strong>`, L(w!) + S(short && /\d/.test(short) && n ? short.replace(/\d+% → \d+%/, n) : w!)); }
    else { for (const m of ["Nf3", "Nbxd7+", "exd8=Q+"]) add(`<strong class="gold">${crown} She takes ${L("the blow")}${S("it")}!</strong>`, `${m} ${L("is ")}taken back`); for (const n of ["The God Queen", "The Storm Wizard"]) for (const w of ["Pick again", `${L("The crowd picks")}${S("Pick")} again`, `${L("She leaves you ")}${bolt}×3${S(" for you")}`]) add(`<strong class="gold">${crown} ${L(n)}${S("She")} has fallen</strong>`, w); }
    // (Put back as it was, the page's own nodes: it goes on drawing into them.)
    text!.className = was; lines.forEach((l, k) => l.replaceChildren(...nodes[k]!));
    return { warning, tries: out };
  }
  const out = [check("as it came")];
  if (warning) for (const m of ["Nbxd7+", "R1xd7+", "exd8=Q+", "Qa4xc6+", "O-O-O+"]) for (const [w, n] of [["Your chances 53% → 50%", "Chances 53% → 50%"], ["Your chances 100% → 44%", "Chances 100% → 44%"], ["Throws the game away", "Throws the game away"], ["Loses your knight", "Loses your knight"], ["Loses your queen", "Loses your queen"]]) {
    put(text!.querySelector(".blunder-mark"), m); put(text!.querySelector(".blunder-words .wide-only"), w!); put(text!.querySelector(".blunder-words .narrow-only"), n!); const short = n!.replace("% → ", "→").replace("Throws the game away", "Loses the game"); put(text!.querySelector(".blunder-words .stand-short"), short); put(text!.querySelector(".blunder-words .stand-tiny"), short.replace("Chances", "Odds").replace("your", "a")); out.push(check(`${m}, ${w}`));
  } else {
    const gold = text!.querySelector<HTMLElement>(".gold")!, last2 = lines.at(-1)!, crown = gold.querySelector("svg, img, .glyph")?.outerHTML ?? "";
    const back = !!last2.querySelector(".stand-full"), was = [gold.innerHTML, [...gold.childNodes], [...last2.childNodes]] as [string, ChildNode[], ChildNode[]];
    for (const m of ["Nf3", "Nbxd7+", "exd8=Q+"]) { last2.innerHTML = back ? `${m} <span class="stand-full">is taken back</span><span class="stand-short">undone</span>` : `${m} is taken back`; out.push(check(`blow, ${m}`)); }
    last2.classList.remove("stand-back");
    for (const w of ["Pick again", "The crowd picks again"]) for (const n of ["The God King has fallen", "The Storm Wizard has fallen"]) { gold.innerHTML = `${crown} <span class="dock-roomy">${n}</span><span class="dock-tight">He has fallen</span>`; last2.innerHTML = back && w.startsWith("The") ? `<span class="stand-full">${w}</span><span class="stand-short">Pick again</span>` : w; out.push(check(`fallen, ${w}`)); }
    if (back) last2.classList.add("stand-back");
    gold.replaceChildren(...was[1]); last2.replaceChildren(...was[2]);
  }
  // (Left with the longest words for the picture. The page draws its own again at the next message.)
  if (warning) { put(text!.querySelector(".blunder-mark"), "Nbxd7+"); put(text!.querySelector(".blunder-words .wide-only"), "Your chances 53% → 50%"); put(text!.querySelector(".blunder-words .narrow-only"), "Chances 53% → 50%"); }
  return { warning, tries: out };
};
/** On the page: every button brought into view, and whether that moved the boards, the page or anything around them. */
const slide = () => {
  const at = () => [...document.querySelectorAll(".board-wrap, .you-pawn, .tb-top, .boss-bar")].map((e) => { const r = e.getBoundingClientRect(); return `${Math.round(r.left)},${Math.round(r.top)}`; }).join(" "), was = at(), moved: string[] = [];
  for (const b of document.querySelectorAll<HTMLElement>("button, input, [tabindex]")) for (const how of ["nearest", "center"] as const) { b.scrollIntoView({ block: how, inline: how }); b.focus?.(); if (at() !== was) { moved.push(`${b.className || b.tagName} (${how})`); break; } }
  return { moved: moved.slice(0, 6), scrolled: [...document.querySelectorAll("*")].filter((e) => (e.scrollLeft || e.scrollTop) && e.querySelector(".board-wrap")).map((e) => `${e.className || e.tagName} ${e.scrollLeft},${e.scrollTop}`) };
};
const menuBox = () => { const e = document.querySelector(".gk-command"); if (!e) return null; const r = e.getBoundingClientRect(), z = visualViewport?.scale ?? 1; return { width: Math.round(r.width * z), height: Math.round(r.height * z), inside: [r.left, r.top, document.documentElement.clientWidth - r.right, innerHeight - r.bottom].map((x) => Math.round(x * z)), covers: [...document.querySelectorAll<HTMLElement>(".tb-top button, .tb-clock, .dk-time, .boss-name, .boss-next")].filter((o) => { const q = o.getBoundingClientRect(); return q.width && q.left < r.right - 1 && r.left < q.right - 1 && q.top < r.bottom - 1 && r.top < q.bottom - 1; }).map((o) => o.className) }; };
for (const v of SIX.filter((s) => !process.env.STILLS_SIZES || process.env.STILLS_SIZES.split(",").includes(s.id)))
  for (const part of PARTS.filter((p) => !["quick", "attack"].includes(p) || (v.width < 900 && v.width < v.height)))
    test(`${part} on ${v.label} (${THEME})`, async ({ browser }) => {
      test.setTimeout(700_000);
      const page = await (await viewportContext(browser, v)).newPage(), out: Record<string, unknown> = {}, errors: string[] = [], pair = part !== "normal";
      page.setDefaultTimeout(15_000); page.on("pageerror", (e) => errors.push(e.message));
      await page.addInitScript((t) => localStorage.setItem("brc.theme", t), THEME);
      const maze = async () => {
        await page.goto("/dungeon-tokens?debug&brain=stockfish&nolanding");
        await keepMazeRun(page, { id: 7, at: { c: 15, r: 21 }, beaten: ["jingle", "tinsel", "sprout"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: "cocoa", from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false } as any);
        await page.reload(); await ready(page);
      };
      const seen = async (n: string, i: number) => { for (const want of [true, false]) { const end = Date.now() + 20_000; let m: any = null; while (Date.now() < end) { m = await g(page, measure, i); if (m && m.warning === want && (want || /fallen|takes/.test(m.tries[0].says))) break; m = null; await page.waitForTimeout(40); } out[`${n} ${want ? "warning" : "after"}`] = m; await page.screenshot({ path: `${OUT}/${part}-${n}-${want ? "warning" : "after"}--${v.id}.png`, scale: "css" }); } };
      const submit = (i: number, force: boolean) => (async () => {
        const t = await g(page, ([i, force]) => { const w = (window as any).twoBoards.boards[i].view; if (force) w.forceLastStand = w.runner.forceLastStand = true; return { fen: w.phase.board.fen as string, allowed: (w.runner.crowdAllowed() ?? null) as string[] | null }; }, [i, force]);
        const m = pickMove(t.fen, { allowed: t.allowed }); await g(page, ([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, m]); return m as string;
      })();
      const menu = async (n: string) => { await page.locator(".gk-unit-btn").first().click(); await page.locator(".gk-command").waitFor(); await page.waitForTimeout(500); out[`${n} menu`] = await page.evaluate(menuBox); await page.screenshot({ path: `${OUT}/${part}-menu--${v.id}.png`, scale: "css" }); out[`${n} slide, menu open`] = await page.evaluate(slide); await page.keyboard.press("Escape"); await page.waitForTimeout(300); if (await page.locator(".gk-command").isVisible()) await page.locator(".gk-unit-btn").first().click(); };
      const step = (n: string, run: () => Promise<unknown>) => run().then(() => writeFileSync(`${OUT}/standline--${part}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1))).catch(async (e) => { errors.push(`${n}: ${String(e).slice(0, 220)}`); await page.screenshot({ path: `${OUT}/${part}-failed--${v.id}.png` }); });
      if (!pair) {
        await page.goto("/?debug&nolanding&laststand=1&boss=gingerbread"); await bossAloneFromHome(page); await yourMove(page, { timeout: 60_000 }); await page.waitForTimeout(800);
        out["slide"] = await page.evaluate(slide);
        await step("menu", () => menu("normal"));
        await step("stand", async () => { const t = await g(page, () => { const w = (window as any).match; return { fen: w.phase.board.fen as string, allowed: (w.runner?.crowdAllowed?.() ?? null) as string[] | null }; }); await g(page, (m) => (window as any).match.submit(m), pickMove(t.fen, { allowed: t.allowed })); await seen("normal", 0); });
      } else {
        await page.goto("/?nolanding"); await asSignedIn(page, `sl${THEME[0]}${v.width}${part[0]}`); await asAdmin(page);
        if (part === "pair") {
          await maze(); await page.waitForTimeout(800); out["slide"] = await page.evaluate(slide); await step("menu", () => menu("pair"));
          for (const i of [0, 1]) await step(`stand ${i}`, async () => { await ready(page); await submit(i, true); await seen(`board${i}`, i); });
        } else if (part === "attack") {
          // (By the rank it lands on, on your screen's files a to d, beside his bar: moves are played until one lands there and the Last Stand comes.)
          for (const rank of (process.env.SL_RANKS ?? "3,4,5,6").split(",")) for (const i of [0, 1]) await step(`rank ${rank}, board ${i}`, async () => {
            await maze(); await page.waitForTimeout(5500);
            await page.evaluate((i) => {
              const w = window as any; w.__a = []; const box = (e: Element) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(Math.round); };
              const look = () => { const p = document.querySelectorAll(".tb-pane")[i], on = document.querySelector(".king-attack.on"); if (on && p) { const B = p.querySelector(".board-wrap")!.getBoundingClientRect(), b = p.querySelector<HTMLElement>(".bc-bubble"), figs = [...on.querySelectorAll("canvas")].filter((c) => c.getClientRects().length && c.getBoundingClientRect().width < B.width * 0.7).map(box); w.__a.push({ t: Math.round(performance.now()), b: b && b.getClientRects().length && +getComputedStyle(b).opacity > 0.2 ? box(b) : null, words: b?.innerText.replace(/\s+/g, " "), figs }); } requestAnimationFrame(look); }; look();
            }, i);
            let played = "", shot = false;
            for (let n = 0; n < 9 && !played; n++) {
              await expect.poll(() => g(page, (i) => (window as any).twoBoards.waiting(i), i), { timeout: 40_000 }).toBe(true); await page.waitForTimeout(400);
              const t = await g(page, (i) => { const w = (window as any).twoBoards.boards[i].view; return { fen: w.phase.board.fen as string, allowed: (w.runner.crowdAllowed() ?? null) as string[] | null }; }, i);
              const all = new Chess(t.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")).filter((m) => !t.allowed || t.allowed.includes(m)), hit = all.find((m) => "abcd".includes(m[2]!) && m[3] === rank);
              await g(page, ([i, m, f]) => { const w = (window as any).twoBoards.boards[i].view; w.forceLastStand = w.runner.forceLastStand = f; w.submit(m); }, [i, hit ?? all.find((m) => /^[abcd]/.test(m) && +m[3]! === +rank - 1) ?? all[(n * 7) % all.length], !!hit]);
              const end = Date.now() + (hit ? 14_000 : 1500); while (Date.now() < end) {
                const a = await page.evaluate(() => { const a = (window as any).__a; return { n: a.length, up: !!a.at(-1)?.b, old: a.length ? performance.now() - a.at(-1).t : 0 }; });
                if (a.up && !shot) { shot = true; await page.waitForTimeout(600); await page.screenshot({ path: `${OUT}/attack-${rank}-${i}--${v.id}.png`, scale: "css" }); }
                if (a.n) played = hit!; if (a.n && a.old > 1200) break; await page.waitForTimeout(60);
              }
            }
            const a = await page.evaluate(() => (window as any).__a) as any[], up = a.filter((x) => x.b), part = (x: any) => Math.max(0, ...x.figs.map((f: number[]) => { const w = Math.min(x.b[2], f[2]!) - Math.max(x.b[0], f[0]!), h = Math.min(x.b[3], f[3]!) - Math.max(x.b[1], f[1]!); return w > 0 && h > 0 ? (w * h) / ((f[2]! - f[0]!) * (f[3]! - f[1]!)) : 0; })), hits = up.filter((x) => part(x) > 0.05);
            out[`attack rank ${rank} board ${i}`] = { played, looks: a.length, wordsMs: up.length ? up.at(-1).t - up[0].t : 0, said: up.at(-1)?.words, places: [...new Set(up.map((x) => `${x.b[0]},${x.b[1]}`))].slice(0, 5), overMs: hits.length ? hits.at(-1).t - hits[0].t : 0, coversAtMost: +Math.max(0, ...up.map(part)).toFixed(2) };
          });
        } else for (let s = 0; s < Number(process.env.SL_SEEDS ?? 3); s++) await step(`quick ${s}`, async () => {
          // (Real lines at real moments: moves are played until a minion's words are up as your turn starts, then, `SL_THINK` ms on, a Last Stand on a square under them.)
          await maze(); await page.waitForTimeout(6000);
          const isUp = (i: number) => expect.poll(() => g(page, (i) => (window as any).twoBoards.waiting(i), i), { timeout: 40_000, intervals: [30] }).toBe(true);
          for (let n = 0; n < 9; n++) for (const i of [1, 0]) {
            await isUp(i); await page.waitForTimeout(150);
            const t = await g(page, (i) => {
              const p = document.querySelectorAll(".tb-pane")[i]!, b = p.querySelector<HTMLElement>(".bc-bubble"), w = (window as any).twoBoards.boards[i].view, B = p.querySelector(".board-wrap")!.getBoundingClientRect(), q = b?.getClientRects().length ? b.getBoundingClientRect() : null, c = B.width / 8, under: string[] = [];
              if (q) for (let f = 0; f < 8; f++) for (let r = 0; r < 8; r++) { const x = B.left + c * (f + 0.5), y = B.bottom - c * (r + 0.5); if (x > q.left && x < q.right && y > q.top && y < q.bottom) under.push("abcdefgh"[f]! + (r + 1)); }
              return { fen: w.phase.board.fen as string, allowed: (w.runner.crowdAllowed() ?? null) as string[] | null, words: q ? b!.innerText.replace(/\s+/g, " ") : null, under };
            }, i);
            const all = new Chess(t.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? "")).filter((m) => !t.allowed || t.allowed.includes(m)), hit = all.find((m) => t.under.includes(m.slice(2, 4)));
            if (!t.words || !hit) { await g(page, ([i, m]) => (window as any).twoBoards.boards[i].view.submit(m), [i, all[(n * 7 + s * 3) % all.length]]); continue; }
            await page.waitForTimeout(Number(process.env.SL_THINK ?? 1000));
            await g(page, ([i, m]) => { const w = (window as any).twoBoards.boards[i].view; w.forceLastStand = w.runner.forceLastStand = true; w.submit(m); }, [i, hit]);
            const log: any[] = [], end = Date.now() + 15_000; let shot = false;
            while (Date.now() < end) {
              const r = await g(page, ([i, sq]) => { const p = document.querySelectorAll(".tb-pane")[i]!, b = p.querySelector<HTMLElement>(".bc-bubble"), B = p.querySelector(".board-wrap")!.getBoundingClientRect(); if (!p.querySelector(".blunder-mark")) return null; if (!b || !b.getClientRects().length || +getComputedStyle(b).opacity < 0.2) return { t: performance.now(), over: false }; const c = B.width / 8, x = B.left + c * (sq.charCodeAt(0) - 97 + 0.5), y = B.bottom - c * (+sq[1] - 0.5), q = b.getBoundingClientRect(); return { t: performance.now(), over: x > q.left && x < q.right && y > q.top && y < q.bottom }; }, [i, hit.slice(2, 4)]);
              if (r) log.push(r); if (r?.over && !shot) { shot = true; await page.screenshot({ path: `${OUT}/quick-${s}--${v.id}.png`, scale: "css" }); } if (!r && log.length) break; await page.waitForTimeout(60);
            }
            const over = log.filter((l) => l.over);
            out[`quick ${s}`] = { board: i, move: n + 1, words: t.words, played: hit, warningMs: log.length ? Math.round(log.at(-1).t - log[0].t) : null, coveredMs: over.length ? Math.round(over.at(-1).t - over[0].t) : 0 };
            return;
          }
          out[`quick ${s}`] = "no line came with a square under it";
        });
      }
      writeFileSync(`${OUT}/standline--${part}--${v.id}.json`, JSON.stringify({ errors, ...out }, null, 1));
      await page.context().close();
    });
