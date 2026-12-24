import { expect, type Page } from "@playwright/test";
import { SPEECH } from "@chessroyale/core";
import { test, bossAloneFromHome, named, openSoloBoss } from "./helpers.ts";
import { phase, playBest } from "./boss-battle.ts";
import { KING_POWER_LINES } from "../packages/app/src/characters/king-power-lines.ts";
import { KING_LINES } from "../packages/app/src/godKing.ts";

/**
 * Speech stays up long enough to read (Eric, Oct 10: Ginger froze his queen, and Ginger's text box came and went at once).
 * For one power moment of every boss, alone (solo) on a phone and a computer: the boss's line for it shows in its text
 * box beside it as the moment plays, and stays there, whole and in view, for its full time by the shared rule (2.7 s
 * plus 35 ms a character once typed, a second more past 30 characters, at most 6.5 s: SPEECH in settings.ts, read here,
 * so the numbers can change without this test), through the end of the boss's turn and into yours.
 * The God King's opening line is held to the same rule. Every frame is watched, from before the page loads.
 * Neither box is ever over the board's squares, and the boss's never over the boss bar's status or the line under the
 * bar, nor the God King's over the dock's box (Oct 15: his had covered ranks 1 and 2 while you chose a move): a frame
 * where one is counts as not on screen.
 */

/** How long a line must stay fully on screen: typed, then readable (its fade after that isn't counted). */
const minOnScreen = (text: string) => text.length * SPEECH.typeMs + Math.min(SPEECH.maxReadMs, SPEECH.readMs + SPEECH.perCharMs * text.length + (text.length > SPEECH.longChars ? SPEECH.longExtraMs : 0));

const BOSSES = [
  { id: "gingerbread", name: "Ginger", banner: "FREEZE!" },
  { id: "clown", name: "Boingo", banner: "PIE!" },
  { id: "grex", name: "Grex", banner: "SPARKLER!" },
  { id: "hollow", name: "Hollow", banner: "DARKNESS!" },
  { id: "bigboy", name: "Big Boy", banner: "TOY BLOCK!" },
  // (Sawyer's saw cut, his passive on turn 3 of every battle (BOSS_POWERS.sawFirst). Not his split pawn: it waits for
  // room for another pawn of his and then his next pawn move, both up to his brain, so no crowd play brings it on
  // time; grabbing his pawns to make room blundered into the God King's Last Stand, whose leap rightly hides his words.)
  { id: "sawyer", name: "Sawyer", banner: "SAW CUT!" },
  // (Smudgy's Camouflage, as your third turn begins: after his two forced moves.)
  { id: "smudgy", name: "Smudgy", banner: "CAMOUFLAGE!" },
] as const;

type Segment = { text: string; ok: boolean; why: string; from: number; to: number; before: number };
type Speech = { boss: Segment[]; king: Segment[]; banners: Record<string, number>; gaps: [number, number][]; out: [number, number] | null };

/**
 * Watches every frame from the first: each speech box's line (the boss's text box, the God King's bubble) as segments
 * of frames alike (the same text, and whole on screen or not, with why not), and when each power banner first showed.
 * A frame the browser was too busy to paint doesn't split a segment (nothing changed on screen), but is noted.
 */
async function watchSpeech(page: Page) {
  await page.addInitScript(() => {
    const out: Speech = ((window as unknown as { __speech: Speech }).__speech = { boss: [], king: [], banners: {}, gaps: [], out: null });
    /** The first of `selectors` on screen that the box covers (by more than a pixel each way), if any. */
    const covers = (r: DOMRect, selectors: string[]) =>
      selectors.find((s) =>
        [...document.querySelectorAll<HTMLElement>(s)].some((o) => {
          const b = o.getBoundingClientRect();
          return b.width > 0 && Math.min(r.right, b.right) - Math.max(r.left, b.left) > 1 && Math.min(r.bottom, b.bottom) - Math.max(r.top, b.top) > 1;
        }),
      );
    /** The boss is drawn on the board by a moment now. */
    const isOut = () => [...document.querySelectorAll<HTMLElement>("canvas.boss-moment")].some((c) => c.getClientRects().length > 0);
    const look = (selector: string, keepOff: string[]): { text: string; ok: boolean; why: string } => {
      for (const el of document.querySelectorAll<HTMLElement>(selector)) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        const text = el.getAttribute("aria-label") ?? "";
        // (Out on the board himself (a leap, a saw cut), his words are by him there, over the squares: Eric, Dec 4, "it needs to follow him".)
        const over = covers(r, selector === ".bc-bubble" && isOut() ? keepOff.filter((k) => !k.includes(".hb-container")) : keepOff);
        const why =
          getComputedStyle(el).visibility !== "visible" ? "hidden"
          : r.top < 0 || r.left < 0 || r.right > innerWidth || r.bottom > innerHeight ? `off screen ${[r.left, r.top, r.right, r.bottom].map(Math.round)}`
          : el.classList.contains("leaving") ? "fading"
          : over ? `over ${over}`
          : "";
        return { text, ok: !why, why };
      }
      return { text: "", ok: false, why: "none" };
    };
    let prev = 0;
    const track = (list: Segment[], seen: { text: string; ok: boolean; why: string }, now: number) => {
      const last = list[list.length - 1];
      if (last && last.text === seen.text && last.ok === seen.ok) last.to = now;
      else list.push({ ...seen, from: now, to: now, before: prev || now });
    };
    const frame = () => {
      const now = Date.now();
      if (prev && now - prev > 150) out.gaps.push([prev, now - prev]);
      track(out.boss, look(".bc-bubble", [".board-row .hb-container", ".boss-next", ".boss-dock-status"]), now);
      track(out.king, look(".gk-bubble", [".board-row .hb-container", ".boss-dock-status"]), now);
      for (const b of document.querySelectorAll(".fight-banner.power-cut .kc-text")) out.banners[b.textContent ?? ""] ??= now;
      // (When he was first drawn on the board, and last.)
      if (isOut()) out.out = [out.out?.[0] ?? now, now];
      prev = now;
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  return () => page.evaluate(() => (window as unknown as { __speech: Speech }).__speech);
}


/**
 * The engine's best move, as playBest plays it here (a minute for your move, a beat into it, then 20 s for his turn to come): never a
 * blunder, so the God King's Last Stand (his leap hides his words, as it should) never cuts into a line being timed.
 */
const BEST = { wait: { timeout: 60_000, settle: false as const, pause: 300 }, timeout: 20_000 };

/**
 * How long `text` first stayed whole on screen without a break: from its first such frame to the first frame it
 * wasn't (or the last seen), and what came next. A stretch the browser painted nothing just before it showed counts
 * (nothing could be on screen then, the line included: a busy machine, not the app).
 */
function held(list: Segment[], text: string) {
  const i = list.findIndex((s) => s.text === text && s.ok);
  if (i < 0) return null;
  const s = list[i]!;
  const next = list[i + 1];
  const unpainted = Math.max(0, s.from - s.before - 20);
  return { from: s.from, ms: (next?.from ?? s.to) - s.from + unpainted, next: next ? `then ${next.why || "ok"} "${next.text}"` : "still up" };
}
/** The frames the browser didn't paint for a while (ms) between `from` and `to`. */
const gapsIn = (s: Speech, from: number, to: number) => s.gaps.filter(([at]) => at >= from && at <= to).map(([, ms]) => ms);

for (const boss of BOSSES) {
  test(`${boss.name}'s line for its ${boss.banner} stays in its text box, whole and in view, for its full time; so does the God King's`, async ({ page }) => {
    test.setTimeout(4 * 60_000);
    const speech = await watchSpeech(page);
    await page.goto(`/?debug&clock=60&boss=${boss.id}`);
    await bossAloneFromHome(page);
    await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
    // Best moves until the moment comes (Ginger, Boingo, Grex and Big Boy as your second turn begins, Sawyer's saw
    // cut as your third does; Hollow after his first move).
    for (let i = 0; i < 4 && !(await speech()).banners[boss.banner]; i++) {
      await playBest(page, BEST);
      await expect.poll(async () => !!(await speech()).banners[boss.banner] || (await phase(page)) === "play", { timeout: 60_000 }).toBe(true);
    }
    const bannerAt = (await speech()).banners[boss.banner]!;
    expect(bannerAt, `${boss.banner} showed`).toBeTruthy();
    // The boss's line for the moment: the first line in its text box from the moment on (it may wait its turn behind a
    // line already up, never longer than SPEECH.waitMs).
    await expect.poll(async () => (await speech()).boss.find((s) => s.from >= bannerAt - 100 && s.ok)?.text ?? null, { timeout: 15_000 }).not.toBeNull();
    const line = (await speech()).boss.find((s) => s.from >= bannerAt - 100 && s.ok)!.text;
    const shown = held((await speech()).boss, line)!;
    expect(shown.from - bannerAt).toBeLessThan(SPEECH.waitMs);
    // Its whole time, in view on every frame (nothing replaced or hid it), with your clock running for most of it:
    // the old line was gone with its moment (2.3 s for a freeze), or never left the dock.
    const need = minOnScreen(line);
    await page.waitForTimeout(Math.max(0, shown.from + need + 1200 - Date.now()));
    const end = await speech();
    const after = held(end.boss, line)!;
    expect(after.ms, `"${line}" was up whole and in view for ${after.ms} ms of ${need}, ${after.next} (unpainted: ${gapsIn(end, after.from, after.from + after.ms + 500)})`).toBeGreaterThanOrEqual(need - 120);
    expect(after.ms).toBeGreaterThanOrEqual(2000);
    // …and not much longer (Eric: "a few seconds… not that long"): it starts to fade, or gives way, on time.
    expect(after.ms, `"${line}" was still up whole after ${after.ms} ms (its time: ${need}), ${after.next}`).toBeLessThanOrEqual(need + 1000);
    // The God King's opening line (said as your first move began): its full time too, whole and in view.
    const first = (await speech()).king.find((s) => s.ok);
    expect(first, "the God King spoke").toBeTruthy();
    await page.waitForTimeout(Math.max(0, first!.from + minOnScreen(first!.text) + 400 - Date.now()));
    const now = await speech();
    const kingHeld = held(now.king, first!.text)!;
    expect(kingHeld.ms, `"${first!.text}" was up whole and in view for ${kingHeld.ms} ms of ${minOnScreen(first!.text)}, ${kingHeld.next} (unpainted: ${gapsIn(now, kingHeld.from, kingHeld.from + kingHeld.ms + 500)})`).toBeGreaterThanOrEqual(minOnScreen(first!.text) - 120);
  });
}

/** Two powers whose boss leaps onto the board and back as his first turn begins (`?power=`): Sawyer with no room by his head on the way, Big Boy with room. */
const LEAPS = [
  { id: "sawyer", name: "Sawyer", power: "split" },
  { id: "bigboy", name: "Big Boy", power: "bounce" },
] as const;
for (const boss of LEAPS) {
  test(`${boss.name}'s line is never hidden while he leaps onto the board and back, and has its full time (Dec 23)`, async ({ page }) => {
    test.skip(test.info().project.name !== "desktop", "a phone's bar keeps his words");
    test.setTimeout(3 * 60_000);
    const speech = await watchSpeech(page);
    await page.goto(`/?debug&clock=60&boss=${boss.id}&laststand=0&power=${boss.power}`);
    await bossAloneFromHome(page);
    await playBest(page, BEST);
    // (The line up while he's out on the board: his power's, or its tip's in a first battle.)
    await expect.poll(async () => { const o = (await speech()).out; return !!o && Date.now() - o[1] > 5000; }, { timeout: 60_000, intervals: [500] }).toBe(true);
    const seen = await speech();
    const said = seen.boss.filter((s) => s.text && s.to >= seen.out![0] && s.from <= seen.out![1]);
    expect(said.length, "his line up while he's out").toBeGreaterThan(0);
    expect(said.filter((s) => s.why === "hidden"), "his line hidden").toEqual([]);
    const line = said[0]!.text;
    const up = held(seen.boss, line)!;
    expect(up.ms, `"${line}" was up for ${up.ms} ms of ${minOnScreen(line)}, ${up.next}`).toBeGreaterThanOrEqual(minOnScreen(line) - 120);
  });
}

/** On your second turn: his answer to Ginger's Freeze, and (`?cheer=`: that cheer whatever the board says) his cheer. */
const REACTS = [
  { what: "answers Ginger's Freeze", query: "", lines: KING_POWER_LINES.freeze! },
  { what: "cheers you on", query: "&cheer=ahead", lines: KING_LINES.ahead },
] as const;
for (const r of REACTS) {
  test(`the God King ${r.what} on your turn (Dec 23): once the boss has said his line, whole, in view and off the board, for its full time`, async ({ page }) => {
    test.setTimeout(3 * 60_000);
    const speech = await watchSpeech(page);
    await page.goto(`/?debug&clock=60&boss=gingerbread&laststand=0${r.query}`);
    await bossAloneFromHome(page);
    await playBest(page, BEST);
    const said = async () => (await speech()).king.find((s) => s.ok && r.lines.includes(s.text));
    await expect.poll(async () => !!(await said()), { message: `one of "${r.lines.join('", "')}"`, timeout: 60_000 }).toBe(true);
    const line = (await said())!;
    await page.waitForTimeout(Math.max(0, line.from + minOnScreen(line.text) + 400 - Date.now()));
    const now = await speech();
    const up = held(now.king, line.text)!;
    expect(up.ms, `"${line.text}" was up for ${up.ms} ms of ${minOnScreen(line.text)}, ${up.next} (unpainted: ${gapsIn(now, up.from, up.from + up.ms + 500)})`).toBeGreaterThanOrEqual(minOnScreen(line.text) - 120);
    expect(now.boss.filter((s) => s.ok && s.from < line.from && s.to > line.from), "the boss still talking as he speaks").toEqual([]);
  });
}

test("a champion's longest word stays off his bubble's frame in a 900 px window: that line in the smaller size, the others in theirs", async ({ browser }, info) => {
  test.skip(info.project.name !== "desktop", "a computer's window");
  const ctx = await browser.newContext({ viewport: { width: 900, height: 700 } });
  const page = await ctx.newPage();
  await named(page, "Player");
  await page.goto("/?debug&boss=clown&clock=1500&laststand=0");
  await openSoloBoss(page);
  await page.getByRole("main").getByRole("button", { name: "START" }).click();
  await expect.poll(() => phase(page), { timeout: 120_000 }).toBe("play");
  for (const [line, size] of [["Ice everywhere, yet the queen still stands!", "8px"], ["Well remembered!", "8px"], ["Guard the queen!", "9px"]] as const) {
    const said = async () =>
      page.evaluate(async (line) => {
        (window as any).sayKing("");
        (window as any).sayKing(line);
        await document.fonts.ready;
        await new Promise((r) => setTimeout(r, 300));
        const b = [...document.querySelectorAll<HTMLElement>(".gk-unit .gk-bubble")].find((e) => e.offsetWidth > 0 && e.textContent === line);
        if (!b) return null;
        const words = document.createRange();
        words.selectNodeContents(b);
        const frame = b.getBoundingClientRect().right - b.clientLeft;
        return { size: getComputedStyle(b).fontSize, inside: [...words.getClientRects()].every((r) => r.right <= frame) };
      }, line);
    await expect.poll(said, { message: line }).toEqual({ size, inside: true });
  }
  await ctx.close();
});
