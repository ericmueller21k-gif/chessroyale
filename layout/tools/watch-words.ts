import type { Page } from "@playwright/test";
/** From now on, every frame: which of a battle's words a boss's box covers, by how much and for how long (`window.__ask`), and in Lights Out the row that says what to find (`window.__dock`). Used by watch-askline and watch-lightsout. */
export const watchWords = (page: Page) =>
  page.evaluate(() => {
  const w = window as any, got: Record<string, any> = (w.__ask = {}); let was = performance.now();
  const look = () => {
    const now = performance.now(), dt = now - was; was = now;
    for (const b of document.querySelectorAll<HTMLElement>(".bc-bubble, .pm-line")) {
      if (!b.getClientRects().length || !b.checkVisibility({ visibilityProperty: true }) || Number(getComputedStyle(b).opacity) < 0.5) continue; const q = b.getBoundingClientRect();
      const k = (b.getAttribute("aria-label") ?? b.innerText).replace(/\s+/g, " "), g = (got[k] ??= { ms: 0, lit: !!w.match?.phase?.lights, box: "", over: {} }); g.ms = Math.round(g.ms + dt); g.box = [q.left, q.top, q.right, q.bottom].map(Math.round).join(); g.out = q.left < 0 || q.top < 0 || q.right > innerWidth;
      const walk = document.createTreeWalker(document.querySelector(".screen.game") ?? document.body, NodeFilter.SHOW_TEXT);
      for (let t = walk.nextNode(); t; t = walk.nextNode()) { const e = t.parentElement!, s = t.textContent?.trim(); if (!s || e.closest(".bc-bubble, .pm-line, .sr-only, .board-wrap") || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = document.createRange(); r.selectNodeContents(t); const a = r.getBoundingClientRect(); if (a.width < 3 || a.height < 3) continue; const x = Math.min(a.right, q.right) - Math.max(a.left, q.left), y = Math.min(a.bottom, q.bottom) - Math.max(a.top, q.top); if (x > 2 && y > 2) { const o = (g.over[s.slice(0, 30)] ??= { ms: 0, share: 0 }); o.ms = Math.round(o.ms + dt); o.share = Math.max(o.share, Math.round((100 * x * y) / (a.width * a.height))); } }
    }
    const d = document.querySelector<HTMLElement>(".lo-dock .lo-prompt"), mk = document.querySelector<HTMLElement>(".lo-marks")?.dataset.round; if (d && mk !== undefined) { const D = ((w.__dock ??= {})[`${mk}: ${d.innerText.replace(/\s+/g, " ")}`] ??= { ms: 0, cut: 0 }), f = document.querySelector<HTMLElement>(".lo-dock"), b = d.getBoundingClientRect(), m = document.querySelector(".lo-meter")?.getBoundingClientRect(); D.ms = Math.round(D.ms + dt); D.fit = d.dataset.fit; D.font = getComputedStyle(d).fontSize; D.cut = Math.max(D.cut, d.scrollHeight - d.clientHeight, d.scrollWidth - d.clientWidth); D.meter = m && Math.round(m.left - b.right); D.dock = f && Math.round(f.getBoundingClientRect().height); }
    requestAnimationFrame(look);
  };
  look();
    });
