import type { Page } from "@playwright/test";
/** A boss's words in his own bar: the box, its tail (`::after`, turned 45°) and the words, in px: how far the tail's root reaches past the box's top and bottom, and which of the bar's words the box or tail lies on. */
export const tail = (page: Page) => page.evaluate(() => {
  const b = [...document.querySelectorAll<HTMLElement>(".bc-bar-bubble")].find((e) => e.getClientRects().length && e.checkVisibility({ opacityProperty: true })); if (!b) return null;
  const q = b.getBoundingClientRect(), a = getComputedStyle(b, "::after"), cs = getComputedStyle(b), w = parseFloat(a.width), z = q.width / b.offsetWidth || 1;
  const cx = q.left + (b.clientLeft + parseFloat(a.left) + w / 2) * z, cy = q.top + (b.clientTop + parseFloat(a.top) + w / 2) * z, half = (w * z * Math.SQRT2) / 2;
  const bar = b.closest(".boss-bar, .tw-bar") ?? document.querySelector(".boss-bar"), on: string[] = [];
  for (const e of bar?.querySelectorAll<HTMLElement>("*") ?? []) {
    if (b.contains(e) || e.contains(b) || !e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || ![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim())) continue;
    const g = document.createRange(); g.selectNodeContents(e); const r = g.getBoundingClientRect(), x = Math.min(q.right, r.right) - Math.max(cx - half, r.left), y = Math.min(q.bottom, r.bottom) - Math.max(q.top, r.top); if (x > 0.5 && y > 0.5) on.push(e.innerText.trim().slice(0, 20));
  }
  const n = (v: number) => Math.round(v * 10) / 10;
  return { words: b.innerText.slice(0, 40), box: [q.left, q.top, q.width, q.height].map(n), font: cs.fontSize, tail: w, above: n(cy - half - q.top), below: n(q.bottom - (cy + half)), tip: n(q.left - (cx - half)), on };
});
