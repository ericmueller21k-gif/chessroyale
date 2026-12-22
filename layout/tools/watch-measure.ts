// What the layout watch measures on a screen, beyond the stills tool's own numbers. Runs in the page.
//   parts:   the boxes of the screen's main parts (what gets compared from run to run, and fresh against resized)
//   small:   buttons under 32 px on a touch screen
//   covered: buttons whose middle belongs to something else
//   spill:   words wider or taller than the box that holds them, cut or running out
//   clash:   two pieces of text drawn over each other
import type { Page } from "@playwright/test";
export const watchMeasure = (page: Page) =>
  page.evaluate(() => {
    const W = innerWidth, H = innerHeight;
    const name = (e: Element) => `${e.tagName.toLowerCase()}${e.id ? `#${e.id}` : ""}${[...e.classList].slice(0, 3).map((c) => `.${c}`).join("")}`;
    const r = (b: DOMRect) => ({ x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(b.height) });
    const seen = (e: Element) => (e as any).checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) ?? true;
    const inWin = (b: DOMRect) => b.right > 0 && b.bottom > 0 && b.left < W && b.top < H;
    const text = (e: Element) => (e.textContent ?? "").trim().replace(/\s+/g, " ").slice(0, 50);
    const all = [...document.body.querySelectorAll("*")].filter((e) => { const b = e.getBoundingClientRect(); return b.width > 1 && b.height > 1 && inWin(b) && seen(e); });
    const parts: Record<string, ReturnType<typeof r>> = {};
    for (const e of all) {
      const b = e.getBoundingClientRect();
      if (e.closest("svg") && e.tagName !== "svg") continue;
      if (e.closest(".hb-container") && !e.matches(".hb-container")) continue;
      if (b.width * b.height < 0.004 * W * H) continue;
      const n = name(e);
      if (!e.classList.length && !e.id && !["MAIN", "CANVAS", "BUTTON", "H1", "H2"].includes(e.tagName)) continue;
      let k = n; for (let i = 2; parts[k]; i++) k = `${n} (${i})`;
      if (Object.keys(parts).length < 90) parts[k] = r(b);
    }
    const buttons = all.filter((e) => e.matches("button,a[href],[role=button],[role=tab],[role=radio],input,select") && !(e as HTMLButtonElement).disabled);
    const touch = matchMedia("(pointer: coarse)").matches;
    const label = (e: Element) => (e.getAttribute("aria-label") || text(e)).slice(0, 40);
    const small = !touch ? [] : buttons.filter((e) => { const b = e.getBoundingClientRect(); return b.width < 32 || b.height < 32; }).slice(0, 15).map((e) => ({ el: name(e), label: label(e), box: r(e.getBoundingClientRect()) }));
    const covered = buttons.flatMap((e) => {
      const b = e.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
      if (x < 0 || y < 0 || x >= W || y >= H) return [];
      if (getComputedStyle(e).pointerEvents === "none") return [];
      const t = document.elementFromPoint(x, y);
      if (!t || e.contains(t) || t.contains(e)) return [];
      // (A window open over the page covers it on purpose: its scrim, or anything in a full-window layer.)
      for (let l: Element | null = t; l && !l.contains(e); l = l.parentElement) { const q = l.getBoundingClientRect(); if (q.width * q.height > 0.85 * W * H || /scrim/.test(l.className.toString())) return []; }
      return [{ el: name(e), label: label(e), box: r(b), by: name(t) }];
    }).slice(0, 15);
    const spill: object[] = [];
    const leaf: { e: Element; b: DOMRect; t: string }[] = [];
    for (const e of all) {
      const own = [...e.childNodes].filter((n) => n.nodeType === 3 && (n.textContent ?? "").trim());
      if (!own.length || e.closest("svg,canvas,select,.hb-container")) continue;
      const g = document.createRange(); g.setStartBefore(own[0]!); g.setEndAfter(own[own.length - 1]!);
      const t = g.getBoundingClientRect();
      if (t.width < 2) continue;
      const s = getComputedStyle(e);
      leaf.push({ e, b: t, t: text(e) });
      let box: Element | null = e;
      while (box && getComputedStyle(box).display === "inline") box = box.parentElement;
      if (!box) continue;
      const c = box.getBoundingClientRect();
      const over = [t.left < c.left - 2 && "left", t.right > c.right + 2 && "right", t.top < c.top - 3 && "top", t.bottom > c.bottom + 3 && "bottom"].filter(Boolean).join(",");
      const cutX = s.overflowX !== "visible" && e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0;
      if ((over || cutX) && spill.length < 15) spill.push({ el: name(e), text: text(e), words: r(t), box: r(c), ...(over ? { over } : {}), ...(cutX ? { cut: true } : {}) });
      else if ((t.left < -1 || t.right > W + 1) && spill.length < 15) spill.push({ el: name(e), text: text(e), words: r(t), window: true });
    }
    const clash: object[] = [];
    for (let i = 0; i < leaf.length && clash.length < 10; i++) for (let j = i + 1; j < leaf.length && clash.length < 10; j++) {
      const a = leaf[i]!, b = leaf[j]!;
      if (a.e.contains(b.e) || b.e.contains(a.e)) continue;
      const w = Math.min(a.b.right, b.b.right) - Math.max(a.b.left, b.b.left), h = Math.min(a.b.bottom, b.b.bottom) - Math.max(a.b.top, b.b.top);
      if (w < 4 || h < 5) continue;
      // (Only when both are really on top: a window over the page isn't a clash.)
      const x = Math.max(a.b.left, b.b.left) + w / 2, y = Math.max(a.b.top, b.b.top) + h / 2;
      const hit = document.elementsFromPoint(x, y);
      if (!hit.some((e) => e === a.e || a.e.contains(e)) || !hit.some((e) => e === b.e || b.e.contains(e))) continue;
      // (Nothing painted between the two: words under a window or a card aren't seen.)
      const at = (q: Element) => hit.findIndex((e) => e === q || q.contains(e));
      const [i1, i2] = [at(a.e), at(b.e)].sort((m, n) => m - n) as [number, number];
      const alpha = (q: Element) => { const m = getComputedStyle(q).backgroundColor.match(/[\d.]+/g); return m ? (m.length > 3 ? Number(m[3]) : 1) : 0; };
      if (hit.slice(i1, i2).some((e) => alpha(e) > 0.3 || getComputedStyle(e).backgroundImage !== "none" || e.tagName === "CANVAS" || e.tagName === "IMG")) continue;
      clash.push({ a: a.t, b: b.t, at: { x: Math.round(x), y: Math.round(y) }, w: Math.round(w), h: Math.round(h) });
    }
    return { parts, small, covered, spill, clash };
  }).catch((e) => ({ error: String(e) }));
