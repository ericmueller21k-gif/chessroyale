import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_KITS, placeFacing } from "../packages/app/src/characters/kits.ts";
import { GOD_KING } from "../packages/app/src/characters/god-king.ts";
import { SIDE_FEEL, SIDE_REACH } from "../packages/app/src/characters/side-size.ts";
import { renderFrame, type Character } from "../packages/app/src/characters/sprite.ts";
import { bodyHeight } from "../packages/app/src/characters/body.ts";
import { BOARD_SEL, asAdmin, bossAloneFromHome, engineTop, openBossRaid, settled, submitMove, test, expectSameBoxes } from "./helpers.ts";
import { phase } from "./boss-battle.ts";

/**
 * A boss beside the board on a computer stands by its bottom-left corner: a small gap off it where his room allows, and over its edge
 * by at most SIDE_FEEL.over of its side where it doesn't (Eric, Nov 4: overlapping the board is fine, "it can even create a cool
 * effect"; docs/decisions/2026-11-04-bigger-side-figures.md). Was (Oct 28, Folio "behind the board when idling"): clear of it, his
 * drawing's right edge short of the board's left edge. With no eval bar, as every player's board is: the drawn pixels of its idle (not
 * its frame, which has room around the drawing). The bosses whose drawings reach furthest toward the board: Folio's wing, Wrangler's
 * lasso, Hollow, Sawyer, Smudgy and Grex.
 */

const WIDE = ["folio", "pig", "hollow", "sawyer", "smudgy", "grex"];

/** The board's left edge less the rightmost drawn pixel of the boss's idle (negative: over the board), the most it reaches over 2 s (its frames move), and the board's side. */
async function gap(page: Page): Promise<{ gap: number; side: number }> {
  let side = 0;
  let least = Infinity;
  for (let i = 0; i < 10; i++) {
    const g = await page.evaluate((sel) => {
      const c = document.querySelector<HTMLCanvasElement>(".boss-char.place-side .boss-char-sprite")!;
      const board = document.querySelector(sel)!.getBoundingClientRect();
      const box = c.getBoundingClientRect();
      const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
      // (Mirrored to face the board (kits.ts placeFacing), its frame's columns run right to left: its rightmost on screen is its leftmost drawn.)
      const m = new DOMMatrixReadOnly(getComputedStyle(c).transform).a < 0;
      let right = -1;
      for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 0) right = Math.max(right, m ? c.width - 1 - x : x);
      return { g: board.left - (box.left + ((right + 1) * box.width) / c.width), side: board.width };
    }, BOARD_SEL.wrap);
    least = Math.min(least, g.g);
    side = g.side;
    await page.waitForTimeout(200);
  }
  return { gap: least, side };
}

for (const boss of WIDE) {
  test(`${boss} beside the board stands by its corner, over its edge by at most ${SIDE_FEEL.over} of its side, no eval bar`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "the boss stands beside the board on a computer only");
    await page.addInitScript(() => localStorage.setItem("brc.evalBar", "0"));
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${boss}`);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    await expect(page.locator(".boss-char.place-side .boss-char-sprite")).toBeVisible();
    for (const [w, h] of [[1280, 800], [2000, 1250]] as const) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      const g = await gap(page);
      expect(g.gap, `${w}: over the board by at most ${SIDE_FEEL.over} of its side`).toBeGreaterThanOrEqual(-g.side * SIDE_FEEL.over - 1);
    }
  });
}

/**
 * Eric's rule (Nov 4): every character sprite is whole on screen wherever it stands, idles or ends a move, phone and computer (over the
 * board or a menu is fine; cut off by the page's edge never; only mid-motion may it pass off screen). Every boss with a character and the
 * God King (and your pawn beside him), at a phone's 390 × 844 and a computer's 1280 × 800, 1440 × 900, 1920 × 1080 and 2000 × 1250: each
 * frame it can rest in (its loops' frames) and the last frame of every one-shot (where each beat ends), drawn in its box as it stands,
 * inside the window, and nothing of theirs scrolling the page sideways (PR #482's first run: the God King's frame past the window's edge
 * at 1280 to 1920 px scrolled it). docs/rules/eric.md; docs/decisions/2026-11-04-battle-desktop-fixes.md.
 */
const SIZES = { phone: [[390, 844]], desktop: [[1280, 800], [1440, 900], [1920, 1080], [2000, 1250]] } as const;
/** Each frame's drawn box in its frame (sprite px), for the frames a figure rests in or ends a beat on. */
function restBoxes(ch: Character): number[][] {
  const out: number[][] = [];
  for (const a of Object.values(ch.anims)) {
    for (const f of a.loop ? a.frames : a.frames.slice(-1)) {
      const { w, h, data } = renderFrame(ch, f);
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (data[(y * w + x) * 4 + 3]! > 0) {
            x0 = Math.min(x0, x);
            x1 = Math.max(x1, x);
            y0 = Math.min(y0, y);
            y1 = Math.max(y1, y);
          }
      if (x1 >= 0) out.push([x0, y0, x1 + 1, y1 + 1]);
    }
  }
  return out;
}
/** The union of `boxes` (frame px) drawn in a canvas at `r` (page px) whose frame is `w` × `h`, mirrored (`m`: facing the board) or not. */
const onPage = (boxes: number[][], r: number[], w: number, h: number, m = false) => {
  const sx = (r[2]! - r[0]!) / w, sy = (r[3]! - r[1]!) / h;
  const u = (m ? boxes.map(([x0, y0, x1, y1]) => [w - x1!, y0!, w - x0!, y1!]) : boxes).reduce((a, b) => [Math.min(a[0]!, b[0]!), Math.min(a[1]!, b[1]!), Math.max(a[2]!, b[2]!), Math.max(a[3]!, b[3]!)], [Infinity, Infinity, -Infinity, -Infinity]);
  return [r[0]! + u[0]! * sx, r[1]! + u[1]! * sy, r[0]! + u[2]! * sx, r[1]! + u[3]! * sy].map(Math.round);
};
const KING_BOXES = restBoxes(GOD_KING);
for (const [name, kit] of Object.entries(BOSS_KITS)) {
  const id = kit.ch.id;
  test(`Eric's rule (Nov 4): ${id} and the God King whole on screen at rest and at the end of every beat, phone and computer; ${id} facing the board (Nov 17)`, async ({ page }) => {
    test.setTimeout(180_000);
    const project = test.info().project.name as keyof typeof SIZES;
    await asAdmin(page);
    await page.addInitScript(() => localStorage.setItem("brc.evalBar", "0"));
    // (The Hidden Boss opens as the child since Nov 13: `form=adult` meets the man these kits measure.)
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${id}${id === "recluse" ? "&form=adult" : ""}`);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    // (A phone's bar may draw its own figure: the Hidden Boss's bust.)
    const ch = project === "phone" && kit.bar ? kit.bar : kit.ch;
    const boss = restBoxes(ch);
    for (const [w, h] of SIZES[project]) {
      await page.setViewportSize({ width: w, height: h });
      await page.waitForTimeout(400);
      const r = await page.evaluate(() => {
        const box = (q: string) => {
          const e = [...document.querySelectorAll(q)].find((x) => x.getBoundingClientRect().width > 0);
          const b = e?.getBoundingClientRect();
          return b ? [b.left, b.top, b.right, b.bottom] : null;
        };
        const fig = [...document.querySelectorAll<HTMLElement>(".boss-char:not(.place-results)")].find((x) => x.getBoundingClientRect().width > 0);
        const cv = fig?.querySelector(".boss-char-sprite");
        return { faces: fig?.dataset.faces ?? null, mirror: !!cv && new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0, boss: box(".boss-char:not(.place-results) .boss-char-sprite"), king: box(".boss-dock .gk-unit .gk-canvas"), you: box(".boss-dock .you-pawn-bob"), moves: box(".mv-side"), win: [innerWidth, innerHeight], scroll: [document.documentElement.scrollWidth, document.documentElement.clientWidth] };
      });
      const inside = (b: number[], what: string) => {
        expect(b[0]!, `${w} × ${h}: ${what} ${b} past the window's left`).toBeGreaterThanOrEqual(0);
        expect(b[1]!, `${w} × ${h}: ${what} ${b} past its top`).toBeGreaterThanOrEqual(0);
        expect(b[2]!, `${w} × ${h}: ${what} ${b} past its right`).toBeLessThanOrEqual(r.win[0]!);
        expect(b[3]!, `${w} × ${h}: ${what} ${b} past its bottom`).toBeLessThanOrEqual(r.win[1]!);
      };
      // (Never over the move list's text: Nov 4, round 2.)
      const clearOf = (b: number[], what: string) => {
        if (r.moves) expect(b[0]! < r.moves[2]! && r.moves[0]! < b[2]! && b[1]! < r.moves[3]! && r.moves[1]! < b[3]!, `${w} × ${h}: ${what} ${b} over the move list ${r.moves}`).toBe(false);
      };
      expect(r.boss, `${w} × ${h}: ${name} drawn`).not.toBeNull();
      // Facing the board (Eric, Nov 17: "have all the bosses facing the right way"): toward our right beside it (a phone's bar, a
      // computer's side), its drawing mirrored exactly when its art faces our left (kits.ts placeFacing; a front-facing one never).
      const want = placeFacing(kit, ch, project === "phone" ? "bar" : "side");
      expect([r.faces, r.mirror], `${w} × ${h}: ${name} faces the board`).toEqual([want.faces, want.mirror]);
      expect(want.faces, `${w} × ${h}: ${name} faces the board`).not.toBe("left");
      inside(onPage(boss, r.boss!, ch.w, ch.h, r.mirror), name);
      clearOf(onPage(boss, r.boss!, ch.w, ch.h, r.mirror), name);
      expect(r.king, `${w} × ${h}: the God King drawn`).not.toBeNull();
      inside(onPage(KING_BOXES, r.king!, GOD_KING.w, GOD_KING.h), "the God King");
      clearOf(onPage(KING_BOXES, r.king!, GOD_KING.w, GOD_KING.h), "the God King");
      if (r.you) inside(r.you.map(Math.round), "your pawn");
      // (A figure's frame past the window's edge, drawn or not, scrolls the page sideways: never.)
      expect(r.scroll[0], `${w} × ${h}: no sideways scroll`).toBeLessThanOrEqual(r.scroll[1]!);
    }
  });
}

test("Hollow's darkness on a computer: he casts where he stands, by the board's bottom-left corner, his words with him (Eric, Nov 4: he was drawn at the board's top-left, half off the window)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's placement");
  test.setTimeout(180_000);
  for (const [w, h] of [[1280, 800], [2000, 1250]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=hollow`);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    await page.waitForTimeout(500);
    // Every frame from his first move to the end of his cover: his figure's box, whether it shows, his words' box, any caster at the corner.
    await page.evaluate(() => {
      const w = window as any;
      w.__cast = [];
      const box = (q: string) => {
        const b = document.querySelector(q)?.getBoundingClientRect();
        return b && b.width ? [b.left, b.top, b.right, b.bottom].map(Math.round) : null;
      };
      const look = () => {
        const fig = document.querySelector(".boss-char.place-side .boss-char-sprite");
        w.__cast.push({
          dark: !!document.querySelector(".power-moment.pm-dark"),
          anim: document.querySelector(".boss-char.place-side")?.getAttribute("data-anim"),
          fig: box(".boss-char.place-side .boss-char-sprite"),
          box: box(".boss-char.place-side"),
          shown: !!fig && getComputedStyle(fig).visibility === "visible",
          words: box(".boss-char.place-side .bc-bubble"),
          caster: box(".pm-caster"),
          menu: box(".gm-frame > .fd-side"),
        });
        if (w.__cast.length < 3000) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await expect.poll(() => page.evaluate(() => (window as any).__cast.length)).toBeGreaterThan(2);
    const rest = (await page.evaluate(() => (window as any).__cast.at(-1).fig)) as number[];
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const mv = new Chess(fen).moves({ verbose: true }).find((m) => m.piece === "n")!;
    await submitMove(page, mv.from + mv.to, fen);
    await expect.poll(() => page.evaluate(() => (window as any).__cast.some((f: { dark: boolean; anim: string }) => f.dark && f.anim === "darkCast")), { timeout: 30_000, message: `${w}: his cast` }).toBe(true);
    await expect.poll(() => page.evaluate(() => (window as any).__cast.at(-1).dark), { timeout: 10_000 }).toBe(false);
    const seen = (await page.evaluate(() => (window as any).__cast)) as { dark: boolean; anim: string; fig: number[]; box: [number, number, number, number]; shown: boolean; words: [number, number, number, number] | null; caster: number[] | null; menu: [number, number, number, number] | null }[];
    const dark = seen.filter((f) => f.dark);
    expect(dark.length, `${w}: the cover's frames`).toBeGreaterThan(10);
    for (const f of dark) {
      expect(f.caster, `${w}: no figure at the board's corner`).toBeNull();
      expect(f.shown, `${w}: his figure where he stands shows`).toBe(true);
      expectSameBoxes(f.fig, rest, `${w}: his figure stays where it stands`);
      // (His words, while up, stand over his head (speech-place.ts, Eric, Dec 2), across his box so they're with him, and clear of the
      // computer's side menu (Nov 11: nothing hidden under the menu).)
      if (f.words) {
        if (f.menu) expect(f.words[0], `${w}: his words clear of the menu`).toBeGreaterThanOrEqual(f.menu[2] - 1);
        expect(f.words[0] < f.box[2] && f.words[2] > f.box[0], `${w}: his words with him`).toBe(true);
        expect(f.words[3], `${w}: over him`).toBeLessThanOrEqual(f.box[1]);
      }
    }
  }
});

/**
 * Eric (Nov 13): the God King's words were cut off at the right edge of the game screen on a computer. Their box keeps inside the screen
 * (over the pawn if need be), at a computer's and a phone's sizes: forced line `inCheck`, its right edge within the screen's.
 */
test("the God King's words stay whole inside the game screen (Eric, Nov 13)", async ({ page }) => {
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=folio`);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
  for (const [w, h] of [[1280, 800], [1440, 900], [390, 844]] as const) {
    await page.setViewportSize({ width: w, height: h });
    // (The line once the screen has taken the new size: the room his words get (`--king-room`) is set by the window's resize event, which
    // can come after a line said at once, and a line is fitted as it shows. Main, Nov 13: at 390 its box was still the 1440 one's, 614.)
    await settled(page, () =>
      page.evaluate(() => {
        const s = document.querySelector(".screen");
        return s ? [s.getBoundingClientRect().width, getComputedStyle(s).getPropertyValue("--king-room")] : null;
      }),
    );
    await page.evaluate(() => (window as any).__kingSay("inCheck", `check-${Date.now()}`));
    const bubble = page.locator(".gk-bubble:not(.leaving)").first();
    await expect(bubble).toBeVisible({ timeout: 5_000 });
    const r = await page.evaluate(() => {
      const e = document.querySelector(".gk-bubble:not(.leaving)")!;
      const b = e.getBoundingClientRect();
      const s = e.closest(".screen")!.getBoundingClientRect();
      return { right: b.right, left: b.left, screenRight: s.right, screenLeft: s.left };
    });
    expect(r.right, `${w}: words within the screen's right edge`).toBeLessThanOrEqual(r.screenRight + 0.5);
    expect(r.left, `${w}: words within the screen's left edge`).toBeGreaterThanOrEqual(r.screenLeft - 0.5);
  }
});

/**
 * Eric (Nov 15, Don Dough on a 1611 × 843 computer): "his chat boxes enlarge and move off screen after he says stuff… they are fine
 * for a moment, then they aren't". Each turn draws a new screen (yours, then his), and with it his figure and his words' box, which
 * fitted itself before that screen had set his size and place: so the box came back larger and further left, under the side menu. A
 * line's box keeps its size and place for its whole life, across the screens it outlives, and is whole on screen, right of the menu:
 * his longest line, every frame from its first to its last, through your move and his.
 */
test("the God King's words stay where they are as his Last Stand's screen comes, a phone (Dec 22)", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "a phone's strip");
  test.setTimeout(2 * 60_000);
  // (A line as wide as the strip lets it be, on the big phone: the one that jumped.)
  await page.setViewportSize({ width: 430, height: 932 });
  await page.goto("/?nolanding&debug&pace=quick&clock=60&boss=1600&laststand=1");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await page.waitForTimeout(1500);
  const { fen, top } = await engineTop(page);
  // His box's left edge from his own, after every painted frame.
  await page.evaluate(() => {
    const w = window as any;
    w.__at = { play: [], reveal: [] };
    const painted = new MessageChannel();
    painted.port1.onmessage = () => {
      const e = document.querySelector<HTMLElement>(`.boss-dock .gk-bubble[aria-label="Your steel's ready. Say the word."]`);
      const kind = w.match.phase.kind === "reveal" ? "reveal" : "play";
      if (e?.offsetWidth) w.__at[kind].push(Math.round(e.getBoundingClientRect().left - e.parentElement!.getBoundingClientRect().left));
    };
    const tick = () => (painted.port2.postMessage(0), requestAnimationFrame(tick));
    requestAnimationFrame(tick);
    w.sayKing("Your steel's ready. Say the word.");
  });
  await expect.poll(() => page.evaluate(() => (window as any).__at.play.length as number)).toBeGreaterThan(3);
  await submitMove(page, top[0]!.move, fen);
  await expect(page.getByRole("alert", { name: /The God King's Last Stand/ })).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(500);
  const at = await page.evaluate(() => (window as any).__at as { play: number[]; reveal: number[] });
  expect(at.play.length, "said before the screen changed").toBeGreaterThan(0);
  expect(at.reveal.length, "still up on the new screen").toBeGreaterThan(0);
  expect([...new Set(at.reveal)], JSON.stringify([...new Set(at.play)])).toEqual([at.play[at.play.length - 1]]);
});

test("a champion's words stay where they are while he raises his sword, off the moves list (Dec 22)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const desktop = test.info().project.name === "desktop";
  await page.setViewportSize(desktop ? { width: 1366, height: 768 } : { width: 390, height: 844 });
  await page.goto("/?debug&nolanding&laststand=0&pace=quick&boss=1600&clock=1500");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await page.waitForTimeout(1500);
  // Said just before he acts: his box's place in every frame of the raise, and how far it lies over a computer's list (px).
  const got = await page.evaluate(
    () =>
      new Promise<{ at: string[]; list: number; frames: number }>((done) => {
        const w = window as any;
        const at = new Set<string>();
        let list = 0;
        let frames = 0;
        // (Said as the screen he acts on comes, however long his move takes to be found.)
        let said = false;
        w.match.callKing(false);
        const t0 = performance.now();
        let acted = false;
        const look = () => {
          const acting = !!document.querySelector(".boss-dock .gk-unit.acting");
          acted ||= acting;
          if (!said && w.match.phase.kind === "reveal") {
            said = true;
            w.sayKing("Good luck, little pawns. I like you.");
          }
          const e = document.querySelector<HTMLElement>('.boss-dock .gk-unit.acting .gk-bubble[aria-label="Good luck, little pawns. I like you."]');
          if (e?.offsetWidth) {
            frames++;
            const r = e.getBoundingClientRect();
            at.add(`${e.offsetLeft},${e.offsetTop}`);
            const bp = document.querySelector(".bp")?.getBoundingClientRect();
            if (bp) list = Math.max(list, Math.min(r.right, bp.right) > Math.max(r.left, bp.left) ? Math.min(r.bottom, bp.bottom) - Math.max(r.top, bp.top) : 0);
          }
          // (Until he has lowered it, however slow the page.)
          if ((!acted || acting) && performance.now() - t0 < 60_000) requestAnimationFrame(look);
          else done({ at: [...at], list, frames });
        };
        look();
      }),
  );
  expect(got.frames, "his words are up as he raises it").toBeGreaterThan(2);
  expect(got.at, "one place").toHaveLength(1);
  if (desktop) expect(got.list, "over the list").toBeLessThanOrEqual(0);
});

test("a fallen champion's last words cover neither his power-ups' badge nor your pawn (Dec 22)", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const sizes = test.info().project.name === "desktop" ? [[1366, 768], [900, 700]] : [[360, 640], [390, 844]];
  await page.setViewportSize({ width: sizes[0]![0]!, height: sizes[0]![1]! });
  await page.goto("/?nolanding&debug&pace=quick&clock=60&bossMoves=3&boss=1600&laststand=1");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  const { fen, top } = await engineTop(page);
  await submitMove(page, top[0]!.move, fen);
  await expect(page.locator(".gk-unit.fallen .gk-power-pill")).toBeVisible({ timeout: 60_000 });
  for (const [width, height] of sizes as [number, number][]) {
    await page.setViewportSize({ width, height });
    for (const line of ["Finish\u2026 it\u2026 for me.", "Please tell them I was brave."]) {
      await page.evaluate((l) => (window as any).sayKing(l), line);
      await page.waitForTimeout(500);
      const over = await page.evaluate(() => {
        const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const b = box(".boss-dock .gk-unit.fallen .gk-bubble");
        return [".gk-power-pill", ".you-pawn"].filter((s) => {
          const o = box(`.boss-dock ${s}`);
          return b.left < o.right - 0.5 && b.right > o.left + 0.5 && b.top < o.bottom - 0.5 && b.bottom > o.top + 0.5;
        });
      });
      expect(over, `${width} x ${height}: ${line}`).toEqual([]);
    }
  }
});

test("Eric's rule (Nov 15): a boss's words beside the board keep their size and place for the line's whole life, on screen, right of the menu", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "the boss stands beside the board on a computer only");
  test.setTimeout(180_000);
  const kit = BOSS_KITS["Don Dough"]!;
  const text = [...Object.values(kit.lines).flatMap((v) => [...(v ?? [])]), ...(kit.fall ?? [])].reduce((a, b) => (b.length > a.length ? b : a));
  await asAdmin(page);
  await page.addInitScript(() => localStorage.setItem("brc.evalBar", "0"));
  for (const [w, h] of [[1611, 843], [1280, 800]] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=zebra`);
    await bossAloneFromHome(page, "Don Dough");
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    // (Past his opening words: the line below is the only one up.)
    await expect.poll(() => page.locator(".place-side .bc-bubble").count(), { timeout: 15_000 }).toBe(0);
    // Every frame while the line is up: its box (the entrance's pop-in, `fresh`, moves it a few px: left out), the menu's, the window's,
    // and which screen draws it.
    await page.evaluate((text) => {
      const w = window as any;
      w.__said = [];
      const ids = new WeakMap<Element, number>();
      let n = 0;
      const look = () => {
        const e = [...document.querySelectorAll(".place-side .bc-bubble")].find((x) => x.getAttribute("aria-label") === text);
        const s = document.querySelector(".screen");
        if (s && !ids.has(s)) ids.set(s, ++n);
        if (e && !e.classList.contains("fresh")) {
          const b = e.getBoundingClientRect();
          w.__said.push({ box: [b.left, b.top, b.right, b.bottom].map((v) => Math.round(v * 2) / 2), menu: document.querySelector(".gm-frame > .fd-side")?.getBoundingClientRect().right ?? 0, win: innerWidth, screen: ids.get(s!) });
        }
        if (w.__said.length < 2000) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
      w.sayBoss(text);
    }, text);
    await expect.poll(() => page.evaluate(() => (window as any).__said.length)).toBeGreaterThan(2);
    // Your move: his screen, then yours again, while the line is still up.
    const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
    const mv = new Chess(fen).moves({ verbose: true }).find((m) => m.piece === "p" && !m.captured)!;
    await submitMove(page, mv.from + mv.to, fen);
    await expect.poll(() => page.evaluate((text) => [...document.querySelectorAll(".place-side .bc-bubble")].some((x) => x.getAttribute("aria-label") === text), text), { timeout: 20_000 }).toBe(false);
    const seen = (await page.evaluate(() => (window as any).__said)) as { box: number[]; menu: number; win: number; screen: number }[];
    expect(new Set(seen.map((f) => f.screen)).size, `${w}: the line outlived its screen`).toBeGreaterThan(1);
    const first = seen[0]!;
    for (const f of seen) {
      expectSameBoxes(f.box, first.box, `${w}: the box at its first frame and on screen ${f.screen}`);
      expect(f.box[0], `${w}: right of the menu (${f.menu})`).toBeGreaterThanOrEqual(f.menu);
      expect(f.box[1], `${w}: under the window's top`).toBeGreaterThanOrEqual(0);
      expect(f.box[2], `${w}: inside the window's right`).toBeLessThanOrEqual(f.win);
    }
  }
});

/**
 * Every boss, every key size, with your pawn (Eric, Dec 5, Chandy on the result screen drawn half off the left edge with room to his
 * right: "we haven't actually audited and gone and looked at every boss on every different screen size with a pawn"; KEY_SIZES in
 * scripts/key-sizes.mjs; docs/decisions/2026-12-05-boss-room-every-size.md). Every boss with a character: the battle (his bar or his side,
 * the God King and your pawn) and the result screen after a resign (his idle, defeat and victory, the frames the row stands him by,
 * end-screen.css), drawn inside the window at each key size and nothing scrolling sideways. The phone project takes the touch sizes
 * (the phones and the tablet both ways), the computer project the windows.
 */
const KEY = { phone: [[360, 640], [390, 844], [430, 932], [768, 1024], [1024, 768]], desktop: [[900, 700], [1366, 768], [1920, 1080]] } as const;
/** The drawn box of every frame of `anims` (frame px), as restBoxes. */
function animBoxes(ch: Character, anims: readonly string[]): number[][] {
  const out: number[][] = [];
  for (const a of anims)
    for (const f of ch.anims[a]?.frames ?? []) {
      const { w, h, data } = renderFrame(ch, f);
      let x0 = w, y0 = h, x1 = -1, y1 = -1;
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++)
          if (data[(y * w + x) * 4 + 3]! > 0) ((x0 = Math.min(x0, x)), (x1 = Math.max(x1, x)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
      if (x1 >= 0) out.push([x0, y0, x1 + 1, y1 + 1]);
    }
  return out;
}
for (const [name, kit] of Object.entries(BOSS_KITS)) {
  const id = kit.ch.id;
  test(`every key size (Eric, Dec 5): ${id} whole in the window in the battle and on the result screen, with the God King and your pawn`, async ({ page }) => {
    test.setTimeout(180_000);
    const project = test.info().project.name as keyof typeof KEY;
    await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${id}${id === "recluse" ? "&form=adult" : ""}`);
    await bossAloneFromHome(page);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    const rest = { bar: restBoxes(kit.bar ?? kit.ch), side: restBoxes(kit.ch) };
    // (A resign is a loss: the result shows him in his idle and his victory, the frames ResultDuo stands him by; his defeat, a win's.)
    const shown = [kit.anims.idle ?? "idle", kit.anims.victory ?? "victory"];
    const result = animBoxes(kit.ch, shown);
    const look = () =>
      page.evaluate(async (fh) => {
        const box = (e: Element | null | undefined) => {
          const b = e?.getBoundingClientRect();
          return b && b.width > 0 ? [b.left, b.top, b.right, b.bottom] : null;
        };
        const fig = [...document.querySelectorAll<HTMLElement>(".boss-char")].find((x) => x.getBoundingClientRect().width > 0);
        const cv = fig?.querySelector(".boss-char-sprite");
        const king = [...document.querySelectorAll(".boss-dock .gk-unit .gk-canvas")].find((x) => x.getBoundingClientRect().width > 0);
        // (The result screen: his frame's scale on the page, and your pawn's drawn height from its painted pixels.)
        let scale = 0, pawnDrawn = 0;
        const piece = document.querySelector<HTMLElement>(".results-duo .you-pawn-bob piece");
        if (cv instanceof HTMLCanvasElement && piece) {
          scale = cv.getBoundingClientRect().height / fh;
          const img = new Image();
          img.src = getComputedStyle(piece).backgroundImage.slice(5, -2);
          await img.decode();
          const N = 450, c = document.createElement("canvas");
          c.width = c.height = N;
          const g = c.getContext("2d")!;
          g.drawImage(img, 0, 0, N, N);
          const pd = g.getImageData(0, 0, N, N).data;
          let y0 = N, y1 = -1;
          for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (pd[(y * N + x) * 4 + 3]! > 8) ((y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)));
          pawnDrawn = ((y1 + 1 - y0) / N) * piece.getBoundingClientRect().height;
        }
        return {
          scale,
          pawnDrawn,
          place: fig?.classList.contains("place-bar") ? "bar" : "side",
          mirror: !!cv && new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0,
          boss: box(cv),
          king: box(king),
          you: box(document.querySelector(".boss-dock .you-pawn-bob, .results-duo .you-pawn-hop")),
          win: [innerWidth, innerHeight],
          sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        };
      }, kit.ch.h);
    const check = async (screen: string, boxes: (place: string) => number[][], ch: (place: string) => Character) => {
      for (const [w, h] of KEY[project]) {
        await page.setViewportSize({ width: w, height: h });
        await page.waitForTimeout(400);
        const r = await look();
        const at = `${screen}, ${w} × ${h}`;
        const inside = (b: number[], what: string) => {
          const [x0, y0, x1, y1] = b.map(Math.round);
          expect([x0! >= 0, y0! >= 0, x1! <= r.win[0]!, y1! <= r.win[1]!], `${at}: ${what} ${[x0, y0, x1, y1]} inside the window ${r.win}`).toEqual([true, true, true, true]);
        };
        expect(r.boss, `${at}: ${name} drawn`).not.toBeNull();
        const c = ch(r.place);
        inside(onPage(boxes(r.place), r.boss!, c.w, c.h, r.mirror), name);
        if (screen === "the battle") {
          expect(r.king, `${at}: the God King drawn`).not.toBeNull();
          inside(onPage(KING_BOXES, r.king!, GOD_KING.w, GOD_KING.h), "the God King");
        }
        expect(r.you, `${at}: your pawn drawn`).not.toBeNull();
        inside(r.you!, "your pawn");
        if (screen === "the result") {
          // (Your pawn's drawing 3/4 of his body's, head to feet, as both are drawn here: Eric, Dec 5. His body from his idle's pixels at
          // his scale here: the pose he rests in after a loss may raise an arm or a prop over his head, Tiger's and Don Dough's.)
          const body = bodyHeight(kit.ch, kit.anims.idle ?? "idle") * r.scale;
          expect(Math.abs(r.pawnDrawn / body - 0.75), `${at}: your pawn ${r.pawnDrawn.toFixed(1)} px tall beside his body's ${body.toFixed(1)} px`).toBeLessThanOrEqual(0.04);
        }
        expect(r.sideways, `${at}: no sideways scroll`).toBeLessThanOrEqual(0);
      }
    };
    await check("the battle", (p) => (p === "bar" ? rest.bar : rest.side), (p) => (p === "bar" ? (kit.bar ?? kit.ch) : kit.ch));
    await page.evaluate(() => (window as any).match.resign());
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 30_000 }).toBe("results");
    // (His attack where he stands plays first, on a loss; then his victory, at rest.)
    await expect(page.locator(".results-duo")).not.toHaveAttribute("data-attack", /^(wait|on)$/, { timeout: 15_000 });
    await check("the result", () => result, () => kit.ch);
  });
}

/**
 * A boss's words at his head (Eric, Dec 7, floor 13: Smudgy's "Artist at work. Wet paint!" at his feet, "it should just be very simple.
 * They approximate where the head is"). A line said while his entrance draws him in, then measured once he stands: on a computer its box's
 * bottom a tail's length over his head (within ABOVE_RISE and a few px), its tail over him; on a phone, in his bar, beside his head, level
 * with it. Before the fix a line placed while he was drawn low kept that place, at his feet: a kept place was never asked to be above his
 * head (speech-place.ts stillFits). docs/decisions/2026-12-08-tower-side-panel.md.
 */
for (const id of ["smudgy", "moo"]) {
  test(`${id}'s words said through his entrance stand at his head once he's in (Dec 7): above it on a computer, beside it in a phone's bar`, async ({ page }) => {
    test.setTimeout(120_000);
    const desk = test.info().project.name === "desktop";
    if (desk) await page.setViewportSize({ width: 1366, height: 768 });
    await asAdmin(page);
    await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=${id}`);
    await bossAloneFromHome(page);
    const fig = desk ? ".boss-char.place-side .boss-char-sprite" : ".boss-char.place-bar .boss-char-sprite";
    const bub = desk ? ".boss-char.place-side .bc-bubble" : ".bc-bar-bubble";
    // (Said as soon as his figure is on the page, before the battle's first move: his entrance and the intro.)
    await expect.poll(() => page.evaluate((fig) => [...document.querySelectorAll(fig)].some((e) => e.getBoundingClientRect().width > 0), fig), { timeout: 60_000 }).toBe(true);
    const line = "Artist at work. Wet paint! Hold still while I find the right shade of you.";
    await page.evaluate((t) => (globalThis as { sayBoss?: (t: string) => boolean }).sayBoss?.(t), line);
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
    // (Read once it's settled: shown and its pop-in over (160 ms rising 6 px, `gk-bubble-in`), by the page's own animations. Until Dec 15 a
    // fixed 600 ms wait, which a slow runner's page could still be popping it in after: its bottom 2 px low, 8 over his head for 10.)
    await expect
      .poll(() => page.evaluate((bub) => {
        const b = [...document.querySelectorAll<HTMLElement>(bub)].find((e) => e.getBoundingClientRect().width > 0);
        return !!b && !b.classList.contains("speech-wait") && b.getAnimations().every((a) => a.playState === "finished");
      }, bub), { timeout: 10_000 })
      .toBe(true);
    const at = await page.evaluate(
      ([fig, bub]) => {
        const c = [...document.querySelectorAll<HTMLCanvasElement>(fig)].find((e) => e.getBoundingClientRect().width > 0)!;
        const b = [...document.querySelectorAll<HTMLElement>(bub)].find((e) => e.getBoundingClientRect().width > 0);
        const r = c.getBoundingClientRect();
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        let top = -1;
        for (let y = 0; y < c.height && top < 0; y++) for (let x = 0; x < c.width; x++) if (d[(y * c.width + x) * 4 + 3]! > 40) (top = y), (x = c.width);
        const k = r.height / c.height;
        const head = { top: r.top + top * k, bottom: r.top + top * k + 0.3 * (r.bottom - (r.top + top * k)), left: r.left, right: r.right };
        const bb = b?.getBoundingClientRect();
        return { head, box: bb ? { left: bb.left, top: bb.top, right: bb.right, bottom: bb.bottom } : null };
      },
      [fig, bub] as const,
    );
    expect(at.box, "his line is up").not.toBeNull();
    const { head, box } = at as { head: { top: number; bottom: number; left: number; right: number }; box: { left: number; top: number; right: number; bottom: number } };
    if (desk) {
      // (Above him: its bottom 14 px (the tail) over the top of his drawing, up to ABOVE_RISE (24) higher, and over him across.)
      expect(head.top - box.bottom, `bottom ${box.bottom} over his head's top ${head.top}`).toBeGreaterThanOrEqual(10);
      expect(head.top - box.bottom, `bottom ${box.bottom} over his head's top ${head.top}`).toBeLessThanOrEqual(14 + 24 + 4);
      expect(box.left < head.right && box.right > head.left, "over his head").toBe(true);
    } else {
      // (A phone's bar: beside him, level with his head.)
      expect(box.left, "beside him").toBeGreaterThanOrEqual(head.right - 24);
      expect(box.top < head.bottom + 24 && box.bottom > head.top, `level with his head (${head.top}-${head.bottom}), box ${box.top}-${box.bottom}`).toBe(true);
    }
  });
}

/**
 * Eric, Dec 7 and again Dec 8 (floor 1, his computer: "The king gets cut off on the right ... why aren't we making him fit there?"): the God
 * King's drawn pixels (his canvas's alpha, every frame sampled) inside the window and inside every ancestor that clips him, his menu open
 * and then his sword up (Play move's raise and point). The cut was `.gm-main`'s `overflow: clip`: the game frame is centered with a max width,
 * so its right edge is 37 px inside a 1920 px window (177 at 2560) and 10 at 1000, while his size and place were worked out against the
 * window (side-size.ts, `rightLimit`). The Nov 4 check above measures against the window only, so it never saw it.
 * docs/decisions/2026-12-08-tower-side-r2.md.
 */
test("the God King whole inside every box that clips him, menu open and sword up (Eric, Dec 8)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's dock");
  test.setTimeout(180_000);
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto(`/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=smudgy`);
  await bossAloneFromHome(page);
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
  /** The union of his drawn pixels over `ms` (page px), and the tightest box his clipping ancestors and the window leave him. */
  const sample = (ms: number) =>
    page.evaluate(async (ms) => {
      const c = document.querySelector<HTMLCanvasElement>(".boss-dock .gk-unit .gk-canvas")!;
      const u = { l: Infinity, t: Infinity, r: -Infinity, b: -Infinity };
      const anims = new Set<string>();
      const end = performance.now() + ms;
      do {
        const r = c.getBoundingClientRect();
        const d = c.getContext("2d")!.getImageData(0, 0, c.width, c.height).data;
        const k = r.width / c.width;
        for (let y = 0; y < c.height; y++)
          for (let x = 0; x < c.width; x++)
            if (d[(y * c.width + x) * 4 + 3]! > 0) {
              u.l = Math.min(u.l, r.left + x * k);
              u.r = Math.max(u.r, r.left + (x + 1) * k);
              u.t = Math.min(u.t, r.top + y * k);
              u.b = Math.max(u.b, r.top + (y + 1) * k);
            }
        anims.add(c.parentElement!.dataset.anim ?? "");
        await new Promise((ok) => requestAnimationFrame(ok));
      } while (performance.now() < end);
      const clip = { l: 0, t: 0, r: innerWidth, b: innerHeight, by: "the window" };
      for (let e = c.parentElement; e && e !== document.documentElement; e = e.parentElement) {
        const cs = getComputedStyle(e);
        if (cs.overflowX === "visible" && cs.overflowY === "visible" && cs.clipPath === "none" && !/paint|strict|content/.test(cs.contain)) continue;
        const b = e.getBoundingClientRect();
        if (b.right < clip.r) (clip.r = b.right), (clip.by = `${e.tagName.toLowerCase()}.${e.className}`);
        clip.l = Math.max(clip.l, b.left);
        clip.t = Math.max(clip.t, b.top);
        clip.b = Math.min(clip.b, b.bottom);
      }
      const mb = document.querySelector(".gk-command")?.getBoundingClientRect();
      const sb = c.closest(".screen")!.getBoundingClientRect();
      const menu = mb ? { l: mb.left, t: mb.top, r: mb.right, b: mb.bottom, k: getComputedStyle(document.querySelector(".gk-command")!).getPropertyValue("--gkm") } : null;
      return { u, clip, anims: [...anims], menu, screen: { l: sb.left, r: sb.right } };
    }, ms);
  for (const [w, h] of [[1920, 1080], [2560, 1440], [1000, 750]] as const) {
    await page.setViewportSize({ width: w, height: h });
    const king = page.getByRole("button", { name: /God King: tap to summon/ });
    await expect(king).toBeVisible({ timeout: 60_000 });
    await page.waitForTimeout(500);
    await king.click();
    await expect(page.getByRole("menu", { name: "God King commands" })).toBeVisible();
    const open = await sample(1200);
    // (His menu twice its old size where it fits, whole in the screen, and above his drawing, never over it: Eric, Dec 8.)
    const m = open.menu!;
    expect(m, "his menu").not.toBeNull();
    expect(m.l, `${w} × ${h}: his menu inside the screen's left (${open.screen.l})`).toBeGreaterThanOrEqual(open.screen.l);
    expect(m.r, `${w} × ${h}: his menu inside the screen's right (${open.screen.r})`).toBeLessThanOrEqual(open.screen.r);
    expect(m.t, `${w} × ${h}: his menu's top on screen`).toBeGreaterThanOrEqual(0);
    expect(m.b, `${w} × ${h}: his menu ${m.b} above his drawing ${open.u.t}`).toBeLessThanOrEqual(open.u.t + 1);
    if (w >= 1920) expect(m.k.trim(), `${w} × ${h}: twice its old size`).toBe("2");
    await page.getByRole("menuitem").filter({ hasText: "Play move" }).click();
    // (His raise starts when the round's result lands, after the engine finds his move, so its time from the tap varies: wait for
    // it, then sample the raise and the held sword. Dec 8: a fixed 2.5 s from the tap saw only "idle" once on CI.)
    const anim = () => page.evaluate(() => document.querySelector<HTMLElement>(".boss-dock .gk-unit .gk-canvas")!.parentElement!.dataset.anim ?? "");
    await expect.poll(anim, { timeout: 30_000, intervals: [50] }).toMatch(/^raise/);
    const up = await sample(2500);
    expect(up.anims, `${w} × ${h}: his sword raised`).toContain("raised");
    for (const [when, s] of [["menu open", open], ["sword up", up]] as const) {
      const at = `${w} × ${h}, ${when}: drawn ${[s.u.l, s.u.t, s.u.r, s.u.b].map(Math.round)}`;
      expect(s.u.r, `${at}, right edge inside ${s.clip.by} (${s.clip.r})`).toBeLessThanOrEqual(s.clip.r + 0.5);
      expect(s.u.l, `${at}, left edge inside`).toBeGreaterThanOrEqual(s.clip.l - 0.5);
      expect(s.u.t, `${at}, top inside`).toBeGreaterThanOrEqual(s.clip.t - 0.5);
      expect(s.u.b, `${at}, bottom inside`).toBeLessThanOrEqual(s.clip.b + 0.5);
    }
    await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 60_000 }).toBe("play");
  }
});

/**
 * A raid beside two columns (from 1100 px, Dec 22): its boss keeps the 96 x 120 px he has beside three, and the battle moves right for his widest
 * frame (SIDE_REACH), so nothing of his ever lies over the side menu. The styles keep room for 44 sprite px left of his box's middle and add what a
 * boss reaches past it (`--bs-head`): one boss inside the 44 (Ginger), Folio (inside it, but his drawing stands 12 px out in his box) and every boss past it.
 */
const OUTWARD = Object.values(BOSS_KITS).filter((k) => SIDE_REACH[k.ch.id]![placeFacing(k, k.ch, "side").mirror ? 2 : 0] > 44).map((k) => k.ch.id);
for (const id of new Set(["gingerbread", "folio", ...OUTWARD])) {
  test(`a raid beside two columns, ${id} (Dec 22): his full size, and his widest frame clear of the side menu`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a computer only");
    await asAdmin(page);
    await page.addInitScript(() => localStorage.setItem("brc.evalBar", "0"));
    // (`wip=1`: this boss in a raid, though some are met alone only.)
    await page.goto(`/?debug&pace=quick&clock=600&laststand=0&boss=${id}&wip=1`);
    await openBossRaid(page);
    await page.getByRole("button", { name: /^Play with bots/ }).click();
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    const kit = Object.values(BOSS_KITS).find((k) => k.ch.id === id)!;
    const { mirror } = placeFacing(kit, kit.ch, "side");
    for (const [w, h] of [[1100, 680], [1100, 800], [1200, 800], [1280, 800], [1300, 800]] as const) {
      const at = `${w} x ${h}`;
      await page.setViewportSize({ width: w, height: h });
      await expect(page.locator(".gm-frame:not([data-wide])"), `${at}: two columns`).toHaveCount(1);
      await expect
        .poll(
          async () => {
            const r = await page.evaluate(() => {
              const b = (q: string) => document.querySelector(q)!.getBoundingClientRect();
              const [cv, box, menu, moves] = [b(".boss-char.place-side .boss-char-sprite"), b(".boss-char.place-side"), b(".gm-frame > .fd-side"), b(".mv-side")];
              return { left: cv.left, right: cv.right, box: [box.width, box.height], menu: menu.right, moves: moves.right };
            });
            const s = (r.right - r.left) / kit.ch.w;
            const reach = mirror ? r.right - (kit.ch.foot[0] + SIDE_REACH[id]![2]) * s : r.left + (kit.ch.foot[0] - SIDE_REACH[id]![0]) * s;
            return { box: r.box, clear: reach >= r.menu, inside: r.moves <= w };
          },
          { message: at },
        )
        .toEqual({ box: [96, 120], clear: true, inside: true });
    }
  });
}
