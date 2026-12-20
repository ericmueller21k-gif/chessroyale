import { expect } from "@playwright/test";
import { Chess } from "chess.js";
import { BOARD_SEL, asAdmin, bossAloneFromHome, inText, test, watchFor, watchFrames, watchSpans } from "./helpers.ts";
import { play, powers, quietMove, yourMove } from "./boss-battle.ts";
import { SANTA_MISSING_LINES } from "../packages/app/src/dungeon/holiday/santa-lines.ts";

/**
 * Santa, the holiday dungeon's boss, met alone by an admin's test link (no menu shows him until his dungeon opens): his missing
 * piece, the scene before "START!" (Eric's brief, Dec 17). One of his pawns is gone from the start; the knight or bishop that the
 * rules put on that pawn's own square (Eric, Dec 20) isn't shown through his card; the square shows empty and marked while he asks
 * where his piece went, then he pulls it from his bag and throws it there, and it's on its square as he says it looks right, before
 * the match begins. Nothing of his (his figure, his bag, his words) lies over the board in any frame of it (Eric, Dec 20). Then his naughty and nice: two of his pawns in their
 * hats on the first position (the rule itself, your capture of the nice pawn refused, is in the unit tests: no browser check can put a
 * capture on the board without playing a real game to it). On a phone and a computer.
 *
 * His Ultimate Sleigh Ride (Eric, Dec 18: "it's got to have reindeer ... 2 reindeer next to each other that pull it", Santa
 * "grabbing the reins of the reindeer ... as he's moving across the board"), by the admins' trigger: the second test below.
 */
test("Santa's missing piece: a pawn of his gone, its square marked, its stand-in thrown from his bag onto it before START!", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto("/?debug&clock=60&boss=santa&laststand=0");
  const watch = await watchSpans(page, {
    // (First the pawn's square, empty and marked, while he asks; nothing else happens yet.)
    ask: { selector: '.power-moment.pm-missing[data-stage="ask"] .sm-empty' },
    mark: { selector: ".pm-missing .sm-empty" },
    bag: { selector: '.power-moment.pm-missing[data-stage="bag"]' },
    flight: { selector: '.pm-missing[data-stage="fly"] .pw-flight.sm-piece piece' },
    landed: { selector: '.pm-missing[data-stage="landed"]' },
    asked: { selector: ".bc-bubble", text: inText(SANTA_MISSING_LINES.ask) },
    verdict: { selector: ".bc-bubble", text: inText(SANTA_MISSING_LINES.verdict) },
    start: { selector: ".fight-banner", text: /START!/ },
    // (His two hats, on their pawns through the whole intro: they popped on as play began, the director's browser check, Dec 19.)
    hats: { selector: `${BOARD_SEL.piece} .sn-hat` },
  });
  const frames = await watchFrames(page);
  // (The thrown piece's animation delay, read once a frame while it's in the air: every value it ever has.)
  await page.evaluate(() => {
    const w = window as any;
    const seen: string[] = (w.__lobDelays = []);
    const t0 = performance.now();
    const look = () => {
      const el = document.querySelector<HTMLElement>(".pm-missing .pw-flight.sm-piece");
      if (el && !seen.includes(el.style.animationDelay)) seen.push(el.style.animationDelay);
      if (performance.now() - t0 < 120_000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // (Every frame of the scene: how far his figure's drawn pixels and his words' box lie over the board, and how far the mark is off the
  // pawn's square. His figure as drawn, read from its canvas: its box is wider than what he draws.)
  await page.evaluate((piece) => {
    const w = window as any;
    const worst = (w.__overBoard = { figure: 0, words: 0, mark: 0, frames: 0 });
    const t0 = performance.now();
    const drawn = (cv: HTMLCanvasElement) => {
      const r = cv.getBoundingClientRect();
      const ctx = cv.getContext("2d");
      if (!ctx || !r.width || getComputedStyle(cv).visibility === "hidden") return null;
      const d = ctx.getImageData(0, 0, cv.width, cv.height).data;
      let [x0, y0, x1, y1] = [cv.width, cv.height, -1, -1];
      for (let y = 0; y < cv.height; y++)
        for (let x = 0; x < cv.width; x++)
          if (d[(y * cv.width + x) * 4 + 3]! > 20) [x0, x1, y0, y1] = [Math.min(x0, x), Math.max(x1, x), Math.min(y0, y), Math.max(y1, y)];
      if (x1 < 0) return null;
      const mirrored = new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0;
      const [kx, ky] = [r.width / cv.width, r.height / cv.height];
      const [a, b] = mirrored ? [cv.width - 1 - x1, cv.width - 1 - x0] : [x0, x1];
      return { left: r.left + a * kx, right: r.left + (b + 1) * kx, top: r.top + y0 * ky, bottom: r.top + (y1 + 1) * ky };
    };
    const over = (a: { left: number; right: number; top: number; bottom: number } | null, b: DOMRect) =>
      a ? Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) : 0;
    const look = () => {
      const scene = document.querySelector(".pm-missing");
      const board = document.querySelector(piece)?.closest(".hb-board")?.getBoundingClientRect();
      if (scene && board) {
        worst.frames++;
        for (const cv of document.querySelectorAll<HTMLCanvasElement>(".boss-char canvas, .pm-caster canvas")) worst.figure = Math.max(worst.figure, over(drawn(cv), board));
        for (const b of document.querySelectorAll(".bc-bubble"))
          if (getComputedStyle(b).visibility !== "hidden" && Number(getComputedStyle(b).opacity) > 0) worst.words = Math.max(worst.words, over(b.getBoundingClientRect(), board));
        const mark = document.querySelector(".sm-empty")?.getBoundingClientRect();
        const sq = scene.getAttribute("data-square")!;
        const s = board.width / 8;
        const [col, row] = [sq.charCodeAt(0) - 97, 8 - Number(sq[1])];
        if (mark) worst.mark = Math.max(worst.mark, Math.abs(mark.left - (board.left + col * s)) + Math.abs(mark.top - (board.top + row * s)) + Math.abs(mark.width - s));
      }
      if (performance.now() - t0 < 120_000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, BOARD_SEL.piece);
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  const boss = await page.evaluate(() => (window as any).match.boss);
  expect(boss.name).toBe("Santa");
  expect(boss.crowdSide).toBe("w");
  expect(boss.board.history).toEqual([]);
  const missing: { pawn: string; piece: "n" | "b"; square: string } = boss.missing;
  expect(missing.pawn).toMatch(/^[a-h]7$/);
  expect(["n", "b"]).toContain(missing.piece);
  // The rules' position: his pawn gone, the piece on its square, no check.
  const game = new Chess(boss.board.fen);
  expect(missing.square).toBe(missing.pawn);
  expect(game.get(missing.square as never)).toMatchObject({ color: "b", type: missing.piece });
  expect(game.inCheck()).toBe(false);
  // Through his card the board shows him a pawn short and the piece not there yet: his own two knights or bishops only.
  const word = missing.piece === "n" ? "knight" : "bishop";
  const his = page.locator(`${BOARD_SEL.piece}.black.${word}`);
  await expect(page.locator(`${BOARD_SEL.piece}.black.pawn`)).toHaveCount(7);
  await expect(his).toHaveCount(2);
  expect((await watch.spans()).landed).toBeNull();
  // (And two of those pawns already wear their hats, before the scene.)
  await expect(page.locator(`${BOARD_SEL.piece} .sn-hat`)).toHaveCount(2);
  // The scene: he asks, the piece flies from his hand, and it's on the board as he says it looks right, all before START!.
  await expect(his).toHaveCount(3, { timeout: 25_000 });
  await expect.poll(async () => !!(await watch.spans()).start, { timeout: 20_000 }).toBe(true);
  // The scene is off the board once the match begins, and the position is the rules' own.
  await expect(page.locator(".pm-missing")).toHaveCount(0, { timeout: 15_000 });
  await expect(his).toHaveCount(3);
  expect(await page.evaluate(() => (window as any).match.boss.board.fen)).toBe(boss.board.fen);
  // His naughty and nice (Dec 18): two of his pawns in a hat from the first position, the black cap and the red hat, each drawn inside
  // its own pawn (the board itself as it was), on the squares the rules name. Never the pawn his missing piece took: it isn't there.
  const hats: { naughty: string; nice: string } = boss.powers.santa;
  expect(hats.naughty).toMatch(/^[a-h]7$/);
  expect(hats.nice).toMatch(/^[a-h]7$/);
  expect(hats.naughty).not.toBe(hats.nice);
  for (const kind of ["naughty", "nice"] as const) {
    expect(game.get(hats[kind] as never)).toMatchObject({ color: "b", type: "p" });
    const pawn = page.locator(`${BOARD_SEL.piece}.black.pawn.sn-${kind}-pawn`);
    await expect(pawn).toHaveCount(1);
    await expect(pawn).toHaveAttribute("data-square", hats[kind]);
    const hat = pawn.locator(`svg.sn-hat.sn-${kind}`);
    await expect(hat).toBeVisible();
    const [box, art] = [(await pawn.boundingBox())!, (await hat.boundingBox())!];
    expect(Math.abs(box.x - art.x) + Math.abs(box.y - art.y) + Math.abs(box.width - art.width) + Math.abs(box.height - art.height), `${kind}: the hat fills its pawn's square`).toBeLessThan(2);
  }
  await expect(page.locator(`${BOARD_SEL.piece} .sn-hat`)).toHaveCount(2);
  const at = await watch.spans();
  // (The flight lasts half a second and keeps to the clock: a page that drew nothing for that long in the scene skips it, as every
  // screen would. Everything else is up for longer.)
  const stalls = (await frames.stalls(250)).filter(([a]) => !!at.bag && a >= at.bag.first - 50);
  const skipped = stalls.some(([a, z]) => z - a >= 400);
  expect({ ask: !!at.ask, bag: !!at.bag, flight: skipped || !!at.flight, landed: !!at.landed, asked: !!at.asked, verdict: !!at.verdict, start: !!at.start }, `no frame drawn: ${JSON.stringify(stalls)}`).toEqual({ ask: true, bag: true, flight: true, landed: true, asked: true, verdict: true, start: true });
  // The marked square comes first, for well over a second before his bag (Eric, Dec 20: "it should take like more of a second"), and
  // stays until the piece lands on it.
  expect(at.ask!.first).toBeLessThan(at.bag!.first);
  expect(at.bag!.first - at.ask!.first).toBeGreaterThan(1500);
  expect(at.mark!.first).toBe(at.ask!.first);
  expect(at.mark!.last).toBeLessThan(at.landed!.first);
  expect(at.bag!.first).toBeLessThan(at.landed!.first);
  if (at.flight) expect(at.flight.last).toBeLessThanOrEqual(at.landed!.first);
  // The lob is timed once, at the piece's first draw: a delay worked out again on a later draw restarts its clock, so the piece
  // lands early and jumps back (the review of Dec 19).
  const delays: string[] = await page.evaluate(() => (window as any).__lobDelays);
  expect(delays.length, JSON.stringify(delays)).toBeLessThanOrEqual(1);
  expect(at.asked!.first).toBeLessThan(at.bag!.first);
  expect(at.asked!.first).toBeLessThan(at.verdict!.first);
  expect(at.landed!.first).toBeLessThanOrEqual(at.verdict!.first);
  expect(at.landed!.first).toBeLessThan(at.start!.first);
  // The hats were on before he reached into his bag, and stayed on through START!.
  expect(at.hats!.first).toBeLessThan(at.bag!.first);
  expect(at.hats!.last).toBeGreaterThan(at.start!.first);
  // Nothing of his lies over the board in any frame of the scene: his figure and bag where he stands, and his words. The mark is on the
  // pawn's own square, within a pixel.
  const worst = await page.evaluate(() => (window as any).__overBoard);
  expect(worst.frames).toBeGreaterThan(60);
  expect({ figure: worst.figure, words: worst.words }).toEqual({ figure: 0, words: 0 });
  expect(worst.mark).toBeLessThan(1.5);
  expect(errors).toEqual([]);
});

test("Santa's Ultimate Sleigh Ride (the admins' trigger): his two reindeer pull the sleigh in, he takes the reins, his riders get on and get off on new squares, then his move", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto("/?debug&clock=60&boss=santa&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 90_000 });
  const btn = page.locator(".ult-test");
  await expect(btn).toHaveAccessibleName("Trigger ultimate (testing)");
  await btn.click();
  await expect(btn).toHaveAccessibleName("Ultimate next turn (testing)");
  const seen = await watchFor(page, {
    banner: { selector: ".fight-banner.power-cut", text: /THE ULTIMATE SLEIGH RIDE!/ },
    // The sleigh and its team come in empty, the reins loose; then he is in it, at the reins.
    sleigh: { selector: ".ss-layer .ss-rig canvas.ss-part" },
    team: { selector: ".ss-layer .ss-rig canvas.ss-team" },
    empty: { selector: '.ss-layer[data-sleigh^="in:empty"] .ss-rig' },
    santa: { selector: ".ss-layer .ss-rig canvas.ss-santa" },
    // His riders: in the air on the way up, in their seats, in the air on the way down.
    hop: { selector: ".ss-layer piece.ss-flyer.ss-hop" },
    seat: { selector: ".ss-layer .ss-rig piece.ss-seat" },
    drop: { selector: ".ss-layer piece.ss-flyer.ss-drop" },
    // Both passes: off the board's edge, back in a row lower.
    off: { selector: '.ss-rig[data-leg="off"]' },
    glide: { selector: '.ss-rig[data-leg="glide"]' },
  });
  // (Its banner off the board before the sleigh comes in: Eric, Oct 16, "they are ulting while the banner is still up".)
  const order = await watchSpans(page, { banner: { selector: ".fight-banner.power-cut", text: /THE ULTIMATE SLEIGH RIDE!/ }, rig: { selector: ".ss-layer .ss-rig" }, santa: { selector: ".ss-rig canvas.ss-santa" }, seat: { selector: ".ss-rig piece.ss-seat" } });
  const frames = await watchFrames(page);
  await play(page, await quietMove(page, { wait: { timeout: 60_000 }, want: ["g1f3", "b1c3"] }), { timeout: 60_000 });
  // At the start of his turn, before his move: the ride.
  await expect.poll(() => page.evaluate(() => (window as any).match.boss?.powers?.ride !== undefined && (window as any).match.boss?.powers?.ride !== null), { timeout: 45_000 }).toBe(true);
  const ride: { at: number; before: string; moves: { from: string; to: string; piece: string }[] } = (await powers(page)).ride;
  expect(ride.at).toBe(1);
  expect(ride.moves.length).toBeLessThanOrEqual(3);
  expect(await page.evaluate(() => (window as any).match.boss.board.history.length)).toBe(1);
  // Who rode: at most two pawns and one more piece of his, never his king, never his naughty pawn; each landed on an empty square.
  const before = new Chess(ride.before);
  expect(ride.moves.filter((m) => m.piece === "p").length).toBeLessThanOrEqual(2);
  expect(ride.moves.filter((m) => m.piece !== "p").length).toBeLessThanOrEqual(1);
  for (const m of ride.moves) {
    expect(m.piece).not.toBe("k");
    expect(before.get(m.from as never), m.from).toMatchObject({ color: "b", type: m.piece });
    expect(before.get(m.to as never), m.to).toBeFalsy();
  }
  // It plays out, then he moves: your turn again, and the ride's layer is off the board.
  await yourMove(page, { timeout: 90_000 });
  await expect(page.locator(".ss-layer")).toHaveCount(0, { timeout: 15_000 });
  const s = await seen.seen();
  const at = await order.spans();
  // (The ride keeps to the clock: a page that drew nothing for longer than a beat lasts skips that beat, as every screen would.)
  const stalls = (await frames.stalls(250)).filter(([a]) => !!at.rig && a >= at.rig.first - 50);
  const skipped = stalls.some(([a, z]) => z - a >= 300);
  const rode = ride.moves.length > 0;
  expect(s, `no frame drawn: ${JSON.stringify(stalls)}`).toEqual({
    banner: true,
    sleigh: true,
    team: true,
    empty: skipped ? s.empty : true,
    santa: true,
    hop: rode && !skipped ? true : s.hop,
    seat: rode ? true : false,
    drop: rode && !skipped ? true : s.drop,
    off: true,
    glide: true,
  });
  expect(at.banner!.last).toBeLessThan(at.rig!.first);
  expect(at.rig!.first).toBeLessThan(at.santa!.first);
  if (rode) expect(at.santa!.first).toBeLessThan(at.seat!.first);
  const end = await page.evaluate(() => (window as any).match.boss);
  // Not a move: your one and his one.
  expect(end.board.history.length).toBe(2);
  // Every rider is on its new square (unless his move moved it on, or was a capture there by you: none yet).
  const game = new Chess(end.board.fen);
  for (const m of ride.moves) {
    if (end.board.history[1].slice(0, 2) === m.to) continue;
    expect(game.get(m.to as never), `${m.from}-${m.to}`).toMatchObject({ color: "b", type: m.piece });
  }
  // The board shows it: its pieces are the position's, and his two hats are still on two of his pawns.
  await page.waitForTimeout(500);
  expect(await page.locator(`${BOARD_SEL.piece}:not(.ghost):not(.fading)`).count()).toBe(game.board().flat().filter(Boolean).length);
  await expect(page.locator(`${BOARD_SEL.piece} .sn-hat`)).toHaveCount(2);
  const hats: { naughty: string; nice: string } = end.powers.santa;
  for (const kind of ["naughty", "nice"] as const) await expect(page.locator(`${BOARD_SEL.piece}.black.pawn.sn-${kind}-pawn`)).toHaveAttribute("data-square", hats[kind]);
  // (His naughty pawn never rides.)
  expect(ride.moves.map((m) => m.to)).not.toContain(hats.naughty);
  // The meter spent, and the trigger ready again for the next.
  expect((await powers(page)).ults).toBe(1);
  await expect(btn).toHaveAccessibleName("Trigger ultimate (testing)");
  // The ride's two dock lines are whole in the dock's one line beside his name (the dock cuts what doesn't fit with "…"), at this size
  // and on narrower phones. Measured in the real dock, font and box: a stand-in for the line as Boss.tsx draws it, his name's tag
  // with its face's room, then the line; the dock's own put back after. ("His riders get off on new squares." was cut at 390 px:
  // the director's browser check, Dec 19. "His riders moved." needed 109 px of the 98 the dock has beside his name at 320 px.)
  const cut = () =>
    page.evaluate((lines) => {
      const dk = document.querySelector(".boss-dock .dk-text")!;
      const kids = [...dk.childNodes];
      const tag = document.createElement("span");
      tag.className = "boss-tag";
      const face = document.createElement("span");
      face.className = "boss-tag-face";
      face.style.height = "1.3em";
      tag.append(face, "Santa");
      const line = document.createElement("strong");
      dk.replaceChildren(tag, ": ", line);
      const out = lines
        .map((l) => {
          line.textContent = l;
          return { line: l, needs: line.scrollWidth, has: line.clientWidth, dock: (dk as HTMLElement).clientWidth };
        })
        .filter((m) => m.needs > m.has + 0.5);
      dk.replaceChildren(...kids);
      return out;
    }, ["They moved.", "Nobody rode."]);
  await expect(page.locator(".boss-dock .dk-text")).toBeVisible();
  expect(await cut()).toEqual([]);
  if (test.info().project.name === "phone") {
    const size = page.viewportSize()!;
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: size.height });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      expect(await cut(), `${width} px`).toEqual([]);
    }
    await page.setViewportSize(size);
  }
  expect(errors).toEqual([]);
});
