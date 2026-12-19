import { expect } from "@playwright/test";
import { Chess } from "chess.js";
import { BOARD_SEL, asAdmin, bossAloneFromHome, inText, test, watchFrames, watchSpans } from "./helpers.ts";
import { SANTA_MISSING_LINES } from "../packages/app/src/dungeon/holiday/santa-lines.ts";

/**
 * Santa, the holiday dungeon's boss, met alone by an admin's test link (no menu shows him until his dungeon opens): his missing
 * piece, the scene before "START!" (Eric's brief, Dec 17). One of his pawns is gone from the start; the knight or bishop that the
 * rules put on the board for him isn't shown through his card; he asks where his piece went, pulls it from his bag and throws it,
 * and it's on its square as he says it looks right, before the match begins. Then his naughty and nice: two of his pawns in their
 * hats on the first position (the rule itself, your capture of the nice pawn refused, is in the unit tests: no browser check can put a
 * capture on the board without playing a real game to it). On a phone and a computer.
 */
test("Santa's missing piece: a pawn of his gone, its stand-in thrown from his bag onto its square before START!", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto("/?debug&clock=60&boss=santa&laststand=0");
  const watch = await watchSpans(page, {
    bag: { selector: '.power-moment.pm-missing[data-stage="bag"]' },
    flight: { selector: '.pm-missing[data-stage="fly"] .pw-flight.sm-piece piece' },
    landed: { selector: '.pm-missing[data-stage="landed"]' },
    ask: { selector: ".bc-bubble", text: inText(SANTA_MISSING_LINES.ask) },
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
  expect(game.get(missing.pawn as never)).toBeFalsy();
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
  expect({ bag: !!at.bag, flight: skipped || !!at.flight, landed: !!at.landed, ask: !!at.ask, verdict: !!at.verdict, start: !!at.start }, `no frame drawn: ${JSON.stringify(stalls)}`).toEqual({ bag: true, flight: true, landed: true, ask: true, verdict: true, start: true });
  expect(at.bag!.first).toBeLessThan(at.landed!.first);
  if (at.flight) expect(at.flight.last).toBeLessThanOrEqual(at.landed!.first);
  // The lob is timed once, at the piece's first draw: a delay worked out again on a later draw restarts its clock, so the piece
  // lands early and jumps back (the review of Dec 19).
  const delays: string[] = await page.evaluate(() => (window as any).__lobDelays);
  expect(delays.length, JSON.stringify(delays)).toBeLessThanOrEqual(1);
  expect(at.ask!.first).toBeLessThan(at.verdict!.first);
  expect(at.landed!.first).toBeLessThanOrEqual(at.verdict!.first);
  expect(at.landed!.first).toBeLessThan(at.start!.first);
  // The hats were on before he reached into his bag, and stayed on through START!.
  expect(at.hats!.first).toBeLessThan(at.bag!.first);
  expect(at.hats!.last).toBeGreaterThan(at.start!.first);
  expect(errors).toEqual([]);
});
