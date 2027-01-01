import { expect, type Page } from "@playwright/test";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };

/**
 * A party's pawns in a battle, at every key size (Dec 30): each teammate's mark ("…") and Kick clear of every teammate's hat, the other
 * buttons, the players panel and the chat, and on the screen. `mates`: how many teammates. With three (their own rows, `dk-party`) your
 * pawn is clear of them and their marks, the marks of the board, and the God King's words of them all; a Boss Battle party's two stand behind it, over the board's edge.
 * On a phone or an upright tablet each Kick takes a tap in 44 x 44 px of its own (Dec 31), over no other button, the God King's among them.
 * `sizes`: your pawn's and the boss's drawn heights at each size ("a figure keeps its size against the others": docs/rules/eric.md).
 */
export async function partyPawnsClear(page: Page, mates: 2 | 3, opts: { still?: (width: number) => Promise<unknown>; sizes?: Record<string, readonly [pawn: number, boss: number]> } = {}): Promise<void> {
  // (Bots always pick: as this page has it, only you have, over a minute ago, so each teammate has a live Kick.)
  const waiting = (on: boolean) =>
    page.evaluate((kick) => {
      const m = (window as any).match;
      m.partyKick ??= () => {};
      m.party.leader ??= m.myId;
      m.livePicks = () => (kick ? [{ playerId: m.myId, move: "a2a3", at: Date.now() - 61_000 }] : []);
      m.emit();
    }, on);
  for (const { name, width, height } of KEY_SIZES) {
    await page.setViewportSize({ width, height });
    for (const kick of [false, true]) {
      await waiting(kick);
      await expect(page.locator(kick ? ".dk-kick:not(.off)" : ".dk-mate-state.think")).toHaveCount(mates);
      await expect(async () => {
        const wrong = await page.evaluate((n) => {
          type Box = { n: string; l: number; t: number; r: number; b: number };
          const box = (name: string, e: Element): Box => (({ left, top, right, bottom }) => ({ n: name, l: left, t: top, r: right, b: bottom }))(e.getBoundingClientRect());
          // (A pawn's box and the 9% over it that a hat may take: Items.tsx, CAP.)
          const pawn = (name: string, e: Element): Box => (({ t, b, ...x }) => ({ ...x, t: t - (b - t) * 0.09, b }))(box(name, e));
          const all = (q: string, name: string, f = box) => [...document.querySelectorAll(q)].filter((e) => e.getBoundingClientRect().width > 0).map((e, i) => f(`${name} ${i + 1}`, e));
          const team = all(".dk-mate-art .avatar", "teammate", pawn);
          const marks = all(".dk-mate-state", "mark");
          const you = all(".you-pawn-bob .avatar", "you", pawn);
          const out: string[] = [];
          const apart = (a: Box, b: Box) => {
            const [w, h] = [Math.min(a.r, b.r) - Math.max(a.l, b.l), Math.min(a.b, b.b) - Math.max(a.t, b.t)];
            if (w > 0.5 && h > 0.5) out.push(`${a.n} on ${b.n} by ${w.toFixed(1)} x ${h.toFixed(1)}`);
          };
          if (team.length !== n || marks.length !== n || you.length !== 1) out.push(`${team.length} teammates, ${marks.length} marks, ${you.length} of you`);
          marks.forEach((m, i) => {
            for (const o of [...team, ...(n === 3 ? you : []), ...marks.slice(i + 1), ...all(".dk-panel", "the panel"), ...all(".under-board", "the chat"), ...(n === 3 ? all(".board-row > .board-wrap", "the board") : [])]) apart(m, o);
            if (m.l < 0 || m.t < 0 || m.r > innerWidth || m.b > innerHeight) out.push(`${m.n} off the screen`);
          });
          if (n === 3) for (const m of team) for (const y of you) apart(y, m);
          return out;
        }, mates);
        expect(wrong, `${name}, ${kick ? "Kick" : "thinking"}`).toEqual([]);
      }).toPass({ timeout: 5_000 });
    }
    if (width < 900) {
      const taps = await page.evaluate(() => {
        const [kicks, off] = [[...document.querySelectorAll<HTMLElement>(".dk-kick")], document.createElement("style")];
        off.textContent = ".dk-kick::after { display: none; }";
        const seen = kicks.map((k) => {
          const r = k.getBoundingClientRect();
          const pts: [number, number][] = [];
          for (let x = r.left - 30.5; x < r.right + 30; x++) for (let y = r.top - 30.5; y < r.bottom + 30; y++) if (document.elementFromPoint(x, y) === k) pts.push([x, y]);
          const [xs, ys] = [pts.map((p) => p[0]), pts.map((p) => p[1])];
          const [l, t, w, h] = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs) + 1, Math.max(...ys) - Math.min(...ys) + 1];
          // (What's under it, 1 px in from its edges: a neighbor's begins on the same line.)
          return { k, w: Math.round(w), h: Math.round(h), pts: pts.filter(([x, y]) => x > l && x < l + w - 1 && y > t && y < t + h - 1) };
        });
        document.head.append(off);
        const over = seen.flatMap(({ k, pts }) => pts.map(([x, y]) => document.elementFromPoint(x, y)?.closest("button, a")).filter((e) => e && e !== k).map((e) => e!.className));
        off.remove();
        return { small: seen.filter((s) => s.w < 44 || s.h < 44).map((s) => `${s.w} x ${s.h}`), over: [...new Set(over)] };
      });
      expect(taps, `${name}: each Kick's tap area`).toEqual({ small: [], over: [] });
    }
    // (The God King's words, a long line of his with every Kick showing, over none of a party of four, nor the chat.)
    if (mates === 3) {
      await page.evaluate(() => (window as any).sayKing("Another tyrant on a borrowed throne. Let's take it back."));
      await expect(async () => {
        const over = await page.evaluate(() => {
          const shown = (q: string) => [...document.querySelectorAll(q)].filter((e) => e.getBoundingClientRect().width > 0 && getComputedStyle(e).visibility !== "hidden").map((e) => e.getBoundingClientRect());
          const his = shown(".boss-dock.dk-party .gk-bubble")[0];
          if (!his) return ["no words"];
          return [".dk-mate-art .avatar", ".dk-mate-state", ".you-pawn-bob .avatar", ".qchat"].filter((q) => shown(q).some((m) => his.left < m.right - 1 && his.right > m.left + 1 && his.top < m.bottom - 1 && his.bottom > m.top + 1));
        });
        expect(over, `${name}: what his words cover`).toEqual([]);
      }).toPass({ timeout: 5_000 });
    }
    if (opts.sizes) {
      const [pawn, boss] = opts.sizes[name]!;
      await expect(async () => {
        const drawn = await page.evaluate(() =>
          [".you-pawn-bob .avatar", ".boss-char .boss-char-sprite"].map((q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect().height).find((h) => h > 0) ?? 0),
        );
        for (const [i, want] of [pawn, boss].entries()) expect(Math.abs(drawn[i]! - want), `${name}: ${i ? "the boss" : "your pawn"} ${drawn[i]} px, ${want} wanted`).toBeLessThanOrEqual(0.5);
      }).toPass({ timeout: 5_000 });
    }
    await opts.still?.(width);
  }
}
