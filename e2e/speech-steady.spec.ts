import { expect, type Page } from "@playwright/test";
import { named, openSoloBoss, test } from "./helpers.ts";
import { phase } from "./boss-battle.ts";
import { eachSize, SIZES } from "./silly-fit.ts";
import "../packages/app/src/characters/champions-all.ts";
import { CHAMPION_VOICES } from "../packages/app/src/characters/champion-voices.ts";
import { BOSS_KITS } from "../packages/app/src/characters/kits.ts";
import { KING_VS_RECLUSE, RECLUSE_CHILD_LINES, RECLUSE_LINES } from "../packages/app/src/characters/recluse-lines.ts";
import { HOLIDAY_SNOWMAN_KIT } from "../packages/app/src/dungeon/holiday/abominable-snowman-kit.ts";
import { HOLIDAY_MINION_KITS } from "../packages/app/src/dungeon/holiday/kits.ts";
import { HOLIDAY_SANTA_KIT } from "../packages/app/src/dungeon/holiday/santa-kit.ts";
import { KING_LINES } from "../packages/app/src/godKing.ts";
import { TEACHING_LINES } from "../packages/app/src/power-tips.ts";
import { plainLine } from "../packages/app/src/speech-icons.ts";

/**
 * A line's words stay where they are as it types (Dec 22): a box is its full size from the first letter, the words not typed yet unseen in
 * their place, yet a row could break elsewhere as the typed part's end moved through it, and "fi" took one letter's width once typed.
 * Each line is said into its box, then copies of it with each number of letters typed are laid out at once and compared with the whole line.
 * Here on a phone and a 1536 x 730 laptop, with the lines likeliest to move: the 60 longest, every one with "fi", "fl" or "ff", and every
 * one that two balanced rows could break either way. Each as it's drawn, and with its letters a hair wider: a stand-in for another browser's rounding, which first let this
 * pass in one Chromium and fail in an older one. `SWEEP=1`: every line at every key size (about 15 minutes).
 */
const SWEEP = !!process.env.SWEEP;
const AT = SWEEP ? SIZES : SIZES.filter((s) => s.width === 390 || s.width === 1536);
const all = (x: unknown): string[] => (typeof x === "string" ? [x] : x && typeof x === "object" ? Object.values(x).flatMap(all) : []);
const tied = (l: string) => {
  const w = plainLine(l).split(" ");
  const longer = w.map((_, i) => Math.max(w.slice(0, i).join(" ").length, w.slice(i).join(" ").length));
  return longer.filter((n) => n === Math.min(...longer)).length > 1;
};
const pick = (from: unknown): string[] => {
  const lines = [...new Set(all(from))].sort((a, b) => b.length - a.length);
  return SWEEP ? lines : lines.filter((l, i) => i < 60 || /f[fil]/.test(l) || tied(l));
};
const SAID = {
  sayKing: pick([KING_LINES, TEACHING_LINES, KING_VS_RECLUSE, Object.values(CHAMPION_VOICES).map((v) => v.lines)]),
  sayBoss: pick([Object.values({ ...BOSS_KITS, ...HOLIDAY_MINION_KITS, ...HOLIDAY_SNOWMAN_KIT, ...HOLIDAY_SANTA_KIT }).map((k) => k.lines), RECLUSE_LINES, RECLUSE_CHILD_LINES]),
};

/** The lines whose words move as they type, each with how far typed it was and the word. */
const moving = (page: Page, say: keyof typeof SAID) =>
  page.evaluate(
    async ([say, lines]) => {
      const frame = () => new Promise((r) => requestAnimationFrame(r));
      const out: string[] = [];
      for (const [line, plain] of lines) {
        let box: HTMLElement | undefined;
        // (The page draws a line said, its box fitted, in microtasks. A moment of the battle's own may hide his box: his line again, a frame on.)
        for (let i = 0; i < 300 && !box; i++) {
          if (i) await frame();
          (window as any)[say](line);
          for (let k = 0; k < 12; k++) await Promise.resolve();
          box = [...document.querySelectorAll<HTMLElement>(say === "sayKing" ? ".gk-bubble" : ".bc-bubble")].find((e) => e.offsetWidth > 0 && e.getAttribute("aria-label") === plain);
        }
        const words = box?.querySelector(".speech-line");
        if (!box || !words) {
          out.push(`never shown: ${line}`);
          continue;
        }
        const whole = document.createElement("span");
        for (const part of words.children) whole.append(...[...part.childNodes].map((n) => n.cloneNode(true)));
        whole.normalize();
        // (Every place the typed part can end: after each letter, by text node.)
        const texts: Text[] = [];
        const walk = document.createTreeWalker(whole, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) texts.push(walk.currentNode as Text);
        const ends = texts.flatMap((t) => [...t.data].map((_, i) => [t, i + 1] as const));
        const copies = ends.map(([t, end]) => {
          const copy = box!.cloneNode(true) as HTMLElement;
          copy.removeAttribute("role");
          copy.style.animation = "none";
          copy.style.visibility = "hidden";
          const [shown, rest] = copy.querySelector(".speech-line")!.children as unknown as [HTMLElement, HTMLElement];
          const r = document.createRange();
          r.setStart(whole, 0);
          r.setEnd(t, end);
          shown.replaceChildren(r.cloneContents());
          r.setStart(t, end);
          r.setEnd(whole, whole.childNodes.length);
          rest.replaceChildren(r.cloneContents());
          return copy;
        });
        box.after(...copies);
        /** Where each word starts in a copy, and the copy's size. */
        const places = (copy: HTMLElement) => {
          const at = copy.getBoundingClientRect();
          const got: [string, number, number][] = [["the box", at.width, at.height]];
          const w = document.createTreeWalker(copy.querySelector(".speech-line")!, NodeFilter.SHOW_TEXT);
          const r = document.createRange();
          let inWord = false;
          while (w.nextNode()) {
            const t = w.currentNode as Text;
            for (let i = 0; i < t.length; i++) {
              const space = /\s/.test(t.data[i]!);
              if (space || inWord) {
                inWord = !space;
                continue;
              }
              inWord = true;
              r.setStart(t, i);
              r.setEnd(t, i + 1);
              const c = r.getBoundingClientRect();
              got.push([t.data.slice(i).split(/\s/)[0]!, c.left - at.left, c.top - at.top]);
            }
          }
          return got;
        };
        const end = places(copies.at(-1)!);
        look: for (const [n, copy] of copies.entries())
          for (const [i, [word, x, y]] of places(copy).entries())
            if (!end[i] || Math.abs(x - end[i][1]) > 1 || Math.abs(y - end[i][2]) > 1) {
              out.push(`${line} (${n + 1} typed: ${word})`);
              break look;
            }
        for (const c of copies) c.remove();
      }
      return out;
    },
    [say, SAID[say].map((l) => [l, plainLine(l)] as const)] as const,
  );

for (const [say, who] of [["sayKing", "a champion's"], ["sayBoss", "a boss's"]] as const)
  test(`no word of ${who} line moves as it types`, async ({ page }) => {
    test.setTimeout((SWEEP ? 15 : 3) * 60_000);
    expect(SAID[say].length).toBeGreaterThan(150);
    await named(page, "Player");
    await page.goto("/?debug&boss=clown&clock=1500&laststand=0");
    await openSoloBoss(page);
    await page.getByRole("main").getByRole("button", { name: "START" }).click();
    await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
    const seen = (
      await eachSize(
        page,
        "alone",
        async (size) => {
          const asDrawn = { size, bad: await moving(page, say) };
          const wider = await page.addStyleTag({ content: ".speech-line { letter-spacing: 0.003px; }" });
          const other = { size: `${size}, letters a hair wider`, bad: await moving(page, say) };
          await wider.evaluate((e) => (e as Element).remove());
          return [asDrawn, other];
        },
        AT,
      )
    ).flat();
    expect(seen.length).toBeGreaterThan(0);
    console.log(seen.map(({ size, bad }) => `${say}, ${size}: ${bad.length} of ${SAID[say].length} lines move`).join("\n"));
    for (const { size, bad } of seen) expect.soft(bad, `${size}: ${bad.length} of ${SAID[say].length}`).toEqual([]);
  });
