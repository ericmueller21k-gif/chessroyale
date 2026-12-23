import type { Page } from "@playwright/test";
/**
 * From now on, every frame of a tutorial: where the narrator's box is and how much of it shows, the glow, the lights, and how much of the glow, a light or a speech bubble the box
 * covers. A row is kept whenever one of them changes (`window.__moves`; boxmoves-report.py reads it). `cover`: px² under a box that shows at least half.
 */
export const watchBox = (page: Page) =>
  page.evaluate(() => {
    const w = window as any, rows: any[] = (w.__moves = []), t0 = performance.now(); let last = "", frames = 0, gap = 0, before = t0;
    const R = (e: Element | null) => { if (!e) return null; const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom].map((n) => Math.round(n)); };
    const ov = (a: number[] | null, b: number[] | null) => (a && b ? Math.max(0, Math.min(a[2]!, b[2]!) - Math.max(a[0]!, b[0]!)) * Math.max(0, Math.min(a[3]!, b[3]!) - Math.max(a[1]!, b[1]!)) : 0);
    const look = () => {
      const now = performance.now(); gap = Math.max(gap, now - before); before = now; frames++;
      const root = document.querySelector<HTMLElement>(".tut-root"), b = document.querySelector<HTMLElement>(".tut-box");
      if (root && b) {
        const o = Math.round(Number(getComputedStyle(b).opacity) * 4) / 4, box = R(b), glow = R(document.querySelector(".tut-glow")), over = document.querySelector(".tut-over")!.getBoundingClientRect(), words = b.querySelector<HTMLElement>(".tut-words");
        const lit = [...document.querySelectorAll(".tut-dim .wt-hole")].map((h) => { const n = (k: string) => Number(h.getAttribute(k)); return [n("x") + over.left, n("y") + over.top, n("x") + n("width") + over.left, n("y") + n("height") + over.top].map(Math.round); });
        const bubbles = [...document.querySelectorAll<HTMLElement>(".tut-stage :is(.bc-bubble, .gk-bubble, .tut-town-bubble)")].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && Number(getComputedStyle(e).opacity) > 0.5);
        const cover = o >= 0.5 ? { glow: ov(box, glow), lit: Math.max(0, ...lit.map((l) => ov(box, l))), bubble: Math.max(0, ...bubbles.map((e) => ov(box, R(e)))) } : null;
        const spill = o >= 0.5 && words ? words.scrollHeight - words.clientHeight > 1 || words.scrollWidth - words.clientWidth > 1 : false, out = o >= 0.5 && box ? Math.max(over.left - box[0]!, over.top - box[1]!, box[2]! - over.right, box[3]! - over.bottom, 0) > 0.6 : false;
        const row = { step: root.dataset.step, state: root.dataset.state, o, box, glow, lit: lit.length, cover, spill, out, dark: !!document.querySelector(".tut-dark.on") }, k = JSON.stringify(row);
        if (k !== last && rows.length < 9000) { last = k; rows.push({ t: Math.round(now - t0), ...row }); }
      }
      w.__moved = { frames, gap: Math.round(gap) }; requestAnimationFrame(look);
    }; look();
  });
/** What the box lies on now, by kind: buttons, clocks, choices, bubbles, and everything a part names. Percent of each that's covered. */
export const underBox = (page: Page) =>
  page.evaluate(() => {
    const b = document.querySelector<HTMLElement>(".tut-box.on"); if (!b) return []; const m = b.getBoundingClientRect(), got: string[] = [];
    for (const e of document.querySelectorAll<HTMLElement>('.tut-stage :is(button, [role="button"], [class*="clock"], [class*="timer"], .bc-bubble, .gk-bubble, .tut-town-bubble, [data-tut])')) {
      if (e.matches(".hb, .tut-town, [data-tut='board']") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const q = e.getBoundingClientRect(); if (q.width < 3 || q.height < 3 || q.width * q.height > 0.4 * innerWidth * innerHeight) continue;
      const c = Math.max(0, Math.min(q.right, m.right) - Math.max(q.left, m.left)) * Math.max(0, Math.min(q.bottom, m.bottom) - Math.max(q.top, m.top)); if (c < 6) continue;
      const kind = e.matches("button, [role='button']") ? "button" : e.matches(".bc-bubble, .gk-bubble, .tut-town-bubble") ? "bubble" : e.dataset.tut ? `tut:${e.dataset.tut}` : "clock"; got.push(`${kind} "${(e.getAttribute("aria-label") ?? e.innerText ?? "").replace(/\s+/g, " ").slice(0, 28)}" .${String(e.className).split(" ")[0]} ${Math.round((100 * c) / (q.width * q.height))}%`);
    } return got;
  });
