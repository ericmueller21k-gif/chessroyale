import { expect, type Page } from "@playwright/test";
import { WALL_BROKE, wallLine, wallTakenLine, tokenBosses } from "@chessroyale/core";
import { inText, keepMazeRun, localSql, pageAccountId, pickMove, settled, submitMove, test, tokenWalk, watchSpans } from "./helpers.ts";
import { ABOMINABLE_SNOWMAN_TIMEUP_LINES } from "../packages/app/src/dungeon/holiday/abominable-snowman-lines.ts";

test.beforeEach(({ context }) => tokenWalk(context));

/**
 * The token maze (Eric, Dec 18; admins only at /dungeon-tokens: docs/areas/dungeon-tokens.md): tap a token and the tiles that piece can
 * reach glow; tap one and your pawn walks there; a minion's sight line ends a walk on its first tile, the minion walks up, and its fight
 * is a solo boss battle that comes back to the maze.
 */

type Tile = { c: number; r: number };
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens());
const key = (ts: Tile[]) => ts.map((t) => `${t.c},${t.r}`).sort();

/**
 * Picks `piece`'s token, taps tile (c, r) and waits for the move (and any minion) to finish. The camera stays on you (Dec 19), so the tile
 * must be on the screen from where you stand.
 */
async function move(page: Page, piece: string, c: number, r: number) {
  await page.locator(`[data-piece="${piece}"]`).click();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(([c, r]) => (window as any).__dungeonTile(c, r), [c, r] as const);
  const box = (await page.locator(".dt-view").boundingBox())!;
  expect(at && at.x > box.x && at.x < box.x + box.width && at.y > box.y && at.y < box.y + box.height, `(${c}, ${r}) in the maze's box: ${JSON.stringify({ at, box })}`).toBe(true);
  await page.mouse.click(at.x, at.y);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", /^(idle|fight|done)$/, { timeout: 15_000 });
}

/** The bar's Start over, and yes to its question (Dec 22: it asks first). */
async function startOver(page: Page) {
  await page.locator(".dt-top").getByRole("button", { name: "Start over" }).click();
  await page.getByRole("alertdialog", { name: "Start over?" }).getByRole("button", { name: "Start over" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
}

/**
 * Where your pawn is drawn on the screen (page px, rounded), once it has held still: the camera keeps it at one spot (Dec 19, world.ts
 * `viewOf`). Read from the drawn view (`__dungeonTile`), not the camera's state, so a camera that stopped following shows.
 */
async function pawnSpot(page: Page): Promise<{ x: number; y: number }> {
  return settled(page, () => page.evaluate(() => { const w = window as any; const s = w.__dungeonTokens(); const p = w.__dungeonTile(s.you.c, s.you.r); return { x: Math.round(p.x), y: Math.round(p.y) }; }));
}

/**
 * The forest's overdraw (Dec 18, docs/decisions/2026-12-18-maze-fill.md; Eric: "we need to have something in place to test these
 * things"): the screen area of every forest quad the GPU draws, over the screen's (`__dungeonFill`), checked at each view. A phone's GPU
 * pays by the pixel, layer on layer; an alpha-tested pixel is shaded however deep it lies. Main before the fix: 5.6 screens, all
 * alpha-tested, at the start on the phone (6.8 on the computer); since: about 2, under 1 of it alpha-tested.
 */
/** The color at (x, y) on the page (CSS px), read from a screenshot of that pixel. */
async function pixel(page: Page, x: number, y: number): Promise<[number, number, number]> {
  const png = (await page.screenshot({ clip: { x: Math.round(x), y: Math.round(y), width: 1, height: 1 } })).toString("base64");
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const g = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d")!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, 1, 1).data;
    return [d[0]!, d[1]!, d[2]!] as [number, number, number];
  }, png);
}
/** Tile (c, r)'s middle on the page, and a point `k` of the way from it to its corner toward (c + 1, r + 1). */
const tileAt = (page: Page, c: number, r: number, k = 0) =>
  page.evaluate(
    ([c, r, k]) => {
      const a = (window as any).__dungeonTile(c, r);
      const b = (window as any).__dungeonTile(c + 1, r + 1);
      return { x: a.x + ((b.x - a.x) / 2) * k, y: a.y + ((b.y - a.y) / 2) * k };
    },
    [c, r, k] as const,
  );
/**
 * Your figure as each frame drew it (the maze's `figure`: pawn, dressed or ride; idle or move; its frame, view and lift, and `t`, how far
 * through its step), from now (the token picked) through the walk a tap starts, to the first frame after it. It spans the whole walk
 * however few frames a runner draws: never a fixed time, which a slow runner's walk outlasts (Dec 19, main a68d8658).
 */
const figureThrough = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<{ stage: string; pic: string; anim: string; frame: number; view: number; flip: boolean; h: number; z: number; t: number; ends: number[] }[]>((done) => {
        const out: any[] = [];
        const t0 = performance.now();
        const tick = () => {
          const s = (window as any).__dungeonTokens();
          out.push({ stage: s.stage, ...s.figure });
          // (Picked, then moving: anything else is the walk's end. 15 s is only a backstop, for a tap that never lands.)
          if ((s.stage === "picked" || s.stage === "moving") && performance.now() - t0 < 15_000) requestAnimationFrame(tick);
          else done(out);
        };
        requestAnimationFrame(tick);
      }),
  );

/**
 * Samples every frame from now (Eric, Dec 19: "I've said before we need to never have random shit flashing between screens"): what's on
 * screen each frame, until `noFlash` reads it.
 */
const watchFrames = (page: Page) =>
  page.evaluate(() => {
    const w = window as any;
    w.__frames = [];
    const tick = () => {
      if (!w.__frames) return;
      const wipe = document.querySelector<HTMLElement>(".boss-wipe")?.dataset.phase;
      const cover = document.querySelector<HTMLElement>(".dt-cover")?.dataset.phase;
      w.__frames.push({
        covered: wipe === "covered" || cover === "on",
        maze: !!document.querySelector('.dt-root[data-drawn="1"]'),
        board: !!document.querySelector(".board-wrap"),
        // (The fight's result, with its way back.)
        result: [...document.querySelectorAll("button")].some((b) => b.textContent?.includes("Back to the dungeon")),
        home: !!document.querySelector('[data-testid="home-ladder"]'),
      });
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
/**
 * Every frame since `watchFrames` showed the drawn maze, the battle's board or its result, or the cover over them: never home or an empty
 * page. The frames must reach `to` (the screen the change ends on), so the sampling spans the whole change; how many frames that is
 * depends on the runner's GPU (CI's computer window drew 10 on the way back), so it isn't counted.
 */
async function noFlash(page: Page, way: string, to: "board" | "maze") {
  const frames = await page.evaluate(() => {
    const w = window as any;
    const f = w.__frames as { covered: boolean; maze: boolean; board: boolean; result: boolean; home: boolean }[];
    w.__frames = null;
    return f;
  });
  expect(frames.length, `${way}: frames sampled`).toBeGreaterThan(1);
  expect(frames.at(-1)?.[to], `${way}: the frames reach the ${to}`).toBe(true);
  const bad = frames.map((f, i) => ({ ...f, i })).filter((f) => f.home || !(f.covered || f.maze || f.board || f.result));
  expect(bad, `${way}: frames showing home or nothing (of ${frames.length})`).toEqual([]);
}

async function fillWithin(page: Page, view: string) {
  const f = await page.evaluate(() => (window as any).__dungeonFill() as { tested: number; solid: number });
  expect(f.tested + f.solid, `${view}: the forest's overdraw (screens)`).toBeLessThan(2.8);
  expect(f.tested, `${view}: of it alpha-tested (screens)`).toBeLessThan(1.25);
}

test("the token maze: the roll, a token's tiles glow, a tap walks you there, a piece picked up, the pawn's two-step and staying picked, the big map, Jingle stops the queen on the first tile of his line, a lost fight costs an extra life, and the minimap paints only after a move", async ({ page }) => {
  // (It takes about 2.2 minutes on GitHub's phone runs; on Dec 30 a machine nearly three times slower ran out of 4 minutes on the last lines,
  // so it gets three times what it needs.)
  test.setTimeout(400_000);
  // (The music's log: the maze's theme carried through Jingle's fight and back, Eric Dec 19.)
  await page.addInitScript(() => void ((window as unknown as { __soundLog: string[] }).__soundLog = []));
  // (The pop-up's words, written down in the page as they show: a pop-up lasts 2.3 s, and on that slow machine it was gone before the test
  // looked.)
  await page.addInitScript(() => {
    const said: string[] = ((window as unknown as { __popsSaid: string[] }).__popsSaid = []);
    new MutationObserver(() => {
      const words = document.querySelector('[data-testid="dt-pop"]')?.textContent;
      if (words && words !== said.at(-1)) said.push(words);
    }).observe(document, { childList: true, subtree: true, characterData: true });
  });
  // The roll (Eric, Dec 19), from a fixed seed (`?seed=6`: the rook, then the knight): only the pawn and the lit piece can be used, the
  // rest greyed in place; after a move another piece is lit. The line explains it the first time.
  await page.goto("/dungeon-tokens?seed=6");
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("Use your pawn or the lit piece. A new piece lights up after each move.");
  expect((await state(page)).roll).toBe("rook");
  await expect(page.locator('[data-piece="rook"]')).toHaveClass(/dt-rolled/);
  for (const p of ["pawn", "rook"]) await expect(page.locator(`[data-piece="${p}"]`), p).toBeEnabled();
  // (The queen and the king could go up the corridor: they're greyed because they aren't lit.)
  for (const p of ["knight", "bishop", "queen", "king"]) await expect(page.locator(`[data-piece="${p}"]`), p).toBeDisabled();
  await page.locator('[data-piece="pawn"]').click();
  await page.waitForTimeout(300);
  const step = await page.evaluate(() => (window as any).__dungeonTile(10, 2));
  await page.mouse.click(step.x, step.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 2 });
  expect((await state(page)).roll).toBe("knight");
  await expect(page.locator('[data-piece="knight"]')).toHaveClass(/dt-rolled/);
  await expect(page.locator('[data-piece="rook"]')).toBeDisabled();

  // (The rest of the walk uses any piece: `?allpieces`, a test switch.)
  await page.goto("/dungeon-tokens?allpieces");
  // (A new run by Start over, not by wiping the device's key: the run above is on the server too, and a device with no run would pick
  // it up again as it comes in. e2e/dungeon-save.spec.ts.)
  await startOver(page);
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // (Drawn once, too: the forest's overdraw and the lit tiles' colors below are read from the picture.)
  await expect(page.locator(".dt-root")).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  await expect(page.getByTestId("dt-line")).toHaveText("Tap a token to see where that piece can go.");
  // Two extra lives (Eric, Dec 21): a heart each, both whole inside the tray.
  await expect(page.getByRole("img", { name: "Two extra lives left" })).toBeVisible();
  await expect(page.locator(".dt-life svg")).toHaveCount(2);
  await expect(page.locator(".dt-life .dt-used")).toHaveCount(0);
  // Every token is a thumb's size, 44 px or more, and the tray fits the screen.
  for (const p of ["pawn", "knight", "bishop", "rook", "queen", "king"]) {
    const b = (await page.locator(`[data-piece="${p}"]`).boundingBox())!;
    expect(Math.min(b.width, b.height), p).toBeGreaterThanOrEqual(44);
  }
  const tray = (await page.locator(".dt-tray").boundingBox())!;
  const mazeBox = (await page.locator(".dt-root").boundingBox())!;
  expect(tray.x >= mazeBox.x && tray.x + tray.width <= mazeBox.x + mazeBox.width, JSON.stringify({ tray, mazeBox })).toBe(true);
  for (const h of await page.locator(".dt-life svg").all()) {
    const b = (await h.boundingBox())!;
    expect([b.x >= tray.x, b.x + b.width <= tray.x + tray.width, b.y >= tray.y, b.y + b.height <= tray.y + tray.height]).toEqual([true, true, true, true]);
  }
  await fillWithin(page, "the start");

  // The rook from the start (10, 1): up the corridor to the room's far side; nothing through the woods.
  await page.locator('[data-piece="rook"]').click();
  await expect(page.locator('[data-piece="rook"]')).toHaveAttribute("aria-pressed", "true");
  expect(key((await state(page)).glow)).toEqual(key([2, 3, 4, 5, 6, 7].map((r) => ({ c: 10, r }))));
  // (A glowing tile reads as the whole square lit, Eric Dec 19: "they need to look like they occupy the square": its middle and a point
  // most of the way to its corner both turn gold over the path's tan, its blue well down, against the same spots unlit.)
  // (Each look finds the two spots and reads them again until they show it: on a slow machine the camera is still on its way, or the glow not
  // drawn yet, after any fixed wait, and the pixel read was the snow beside the path. Dec 30.)
  const look = async () => {
    const spots = [await tileAt(page, 10, 3), await tileAt(page, 10, 3, 0.7)];
    return Promise.all(spots.map((p) => pixel(page, p.x, p.y)));
  };
  let lit: [number, number, number][] = [];
  await expect(async () => {
    lit = await look();
    lit.forEach((c, i) => expect(c[0], `the lit tile's red at spot ${i} (${c})`).toBeGreaterThan(c[2] + 100));
  }).toPass({ timeout: 20_000 });
  // Tapped again, the token goes back and nothing glows.
  await page.locator('[data-piece="rook"]').click();
  expect((await state(page)).glow).toEqual([]);
  await expect(async () => {
    const unlit = await look();
    lit.forEach((c, i) => expect(c[2], `the lit tile's blue at spot ${i} (lit ${c}, unlit ${unlit[i]})`).toBeLessThan(unlit[i]![2] - 30));
  }).toPass({ timeout: 20_000 });
  // (The camera looks down the path, Dec 18: the queen's tiles up the corridor are all on screen, above the tray, and a thumb's height
  // apart at the far end, so each can be tapped.)
  await page.locator('[data-piece="queen"]').click();
  await page.waitForTimeout(300);
  const up = await page.evaluate(() => (window as any).__dungeonTokens().glow.map((t: Tile) => (window as any).__dungeonTile(t.c, t.r)) as { x: number; y: number }[]);
  expect(up.length).toBe(6);
  for (const p of up) expect(p.x > mazeBox.x && p.x < mazeBox.x + mazeBox.width && p.y < tray.y, `${p.x}, ${p.y}`).toBe(true);
  const ys = up.map((p) => p.y).sort((a, b) => a - b);
  expect(ys[1]! - ys[0]!, "the far rows' spacing (px)").toBeGreaterThanOrEqual(10);
  await fillWithin(page, "the queen picked");
  await page.locator('[data-piece="queen"]').click();
  // A pawn steps any of the four ways (Dec 20): at the start, woods all round but north, so only up, and two tiles, since nothing has
  // moved yet (Dec 19).
  await page.locator('[data-piece="pawn"]').click();
  expect(key((await state(page)).glow)).toEqual(["10,2", "10,3"]);
  await page.locator('[data-piece="pawn"]').click();

  const map = () => page.evaluate(() => (window as any).__dungeonMap() as { paints: number; tiles: number });
  const before = await map();
  // (Your figure runs as in the town, Eric Dec 19: a guest's plain pawn at the town's size, hopping a tile's hobble as it walks, still once
  // it stands.)
  await page.locator('[data-piece="rook"]').click();
  await page.waitForTimeout(300);
  const to = await page.evaluate(() => (window as any).__dungeonTile(10, 6));
  const running = figureThrough(page);
  await page.mouse.click(to.x, to.y);
  const ran = await running;
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  // (Each frame drawn mid-walk hops by the town's hobble at how far through its step it was drawn (`t`): `youHop` (town/feel.ts, 0.12) at
  // the top, sin(πt) of it on the way. How many frames a runner draws in the walk, and where in their steps they land, depends on its
  // GPU (Dec 19, main a68d8658: a phone's three all fell near a tile's edge, under 0.05), so nothing here counts frames or needs one high.)
  const hops = ran.filter((f) => f.anim === "move");
  expect(hops.length, "drawn mid-walk").toBeGreaterThanOrEqual(1);
  for (const f of hops) expect(f.z, `the hop at ${f.t.toFixed(2)} through the step`).toBeCloseTo(Math.sin(Math.PI * f.t) * 0.12, 4);
  expect(ran.every((f) => f.pic === "pawn" && Math.abs(f.h - 1.45) < 0.01)).toBe(true);
  expect(ran.at(-1)!.stage, "the frames reach the walk's end").toBe("idle");
  expect((await state(page)).figure).toMatchObject({ anim: "idle", z: 0 });
  expect((await state(page)).you).toEqual({ c: 10, r: 6 });
  await fillWithin(page, "the first room");
  // (Unlimited for now: the token shows ∞ and stays.)
  expect((await state(page)).tokens.rook).toBeNull();
  await expect(page.locator('[data-piece="rook"] .dt-count')).toHaveText("∞");
  // The minimap painted once for the move, and not again while you stand still.
  const after = await map();
  expect(after.paints).toBe(before.paints + 1);
  await page.waitForTimeout(800);
  expect(await map()).toEqual(after);

  // (The camera stays on you, Dec 19: a phone sees about four tiles to each side, so the room is crossed in short slides.)
  await move(page, "rook", 12, 6);
  await move(page, "rook", 14, 6);
  // The pawn's two-step (Eric, Dec 19): the rook just moved east, so the pawn goes one tile east, (16, 6) out of reach, and two west
  // and two back south (Dec 20: the pawn may step back). ((14, 8) is woods.)
  await page.locator('[data-piece="pawn"]').click();
  expect((await state(page)).last).toBe("E");
  expect(key((await state(page)).glow)).toEqual(["12,6", "13,6", "14,4", "14,5", "14,7", "15,6"]);
  // A piece to pick up (Eric, Dec 19): the pawn steps onto the little knight at (14, 7). It's picked up, and the knight is lit for the
  // next move. (Tokens are unlimited for now, so its count stays ∞; the unit tests count one up.)
  await page.waitForTimeout(300);
  const nook = await page.evaluate(() => (window as any).__dungeonTile(14, 7));
  await page.mouse.click(nook.x, nook.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 14, r: 7 });
  expect((await state(page)).grabbed).toEqual(["14,7"]);
  expect((await state(page)).roll).toBe("knight");
  await expect(page.locator('[data-piece="knight"]')).toHaveClass(/dt-rolled/);
  await expect.poll(() => page.evaluate(() => (window as unknown as { __popsSaid: string[] }).__popsSaid.at(-1))).toBe("You picked up a knight token, and the knight is lit for your next move.");
  // The pawn stays picked after its move, its new tiles glowing at once: a tap on one moves it again with no tap on the token.
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  await expect(page.locator('[data-piece="pawn"]')).toHaveAttribute("aria-pressed", "true");
  expect(key((await state(page)).glow)).toEqual(["13,7", "14,5", "14,6", "15,7", "16,7"]);
  await page.waitForTimeout(300);
  const next = await page.evaluate(() => (window as any).__dungeonTile(15, 7));
  await page.mouse.click(next.x, next.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 15, r: 7 });
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "picked");
  // (It just moved east: one tile east, so (17, 7) is out of reach; (15, 6) back south.)
  expect((await state(page)).last).toBe("E");
  expect(key((await state(page)).glow)).toEqual(["13,7", "14,7", "15,6", "16,7"]);
  await page.locator('[data-piece="pawn"]').click();
  await move(page, "rook", 17, 7);
  expect((await state(page)).you).toEqual({ c: 17, r: 7 });

  // The big map (Eric, Dec 19): a tap on the minimap opens the whole maze over the screen, drawn once, with your trail. The minimap keeps
  // its place. Nothing under the map takes a tap; a tap anywhere closes it.
  const mini = page.getByRole("button", { name: "Open the map" });
  const miniBox = await mini.boundingBox();
  // (The trail: the start, the corridor, the room's tiles walked to (14, 6), the nook and the row above to (17, 7).)
  expect((await state(page)).trail).toBe(14);
  await mini.click();
  const big = page.getByRole("dialog", { name: "Map of the maze" });
  await expect(big).toBeVisible();
  const mapBox = (await page.getByTestId("dt-bigmap").boundingBox())!;
  expect(mapBox.x >= mazeBox.x && mapBox.y >= mazeBox.y && mapBox.x + mapBox.width <= mazeBox.x + mazeBox.width && mapBox.y + mapBox.height <= mazeBox.y + mazeBox.height, JSON.stringify({ mapBox, mazeBox })).toBe(true);
  const close = (await big.getByRole("button", { name: "Close" }).boundingBox())!;
  expect(Math.min(close.width, close.height)).toBeGreaterThanOrEqual(44);
  await page.waitForTimeout(500);
  await expect(page.getByTestId("dt-bigmap")).toHaveAttribute("data-draws", /^\d+$/);
  const draws = await page.getByTestId("dt-bigmap").getAttribute("data-draws");
  // (The maze under it draws no frames meanwhile, Dec 22, and draws again once it closes.)
  const mazeDraws = () => page.evaluate(() => (window as any).__dungeonFrames().n as number);
  await page.evaluate(() => (window as any).__dungeonFrames(true));
  await page.waitForTimeout(500);
  expect(await mazeDraws(), "the maze under the big map draws nothing").toBe(0);
  await expect(page.getByTestId("dt-bigmap")).toHaveAttribute("data-draws", draws!);
  // (A tap where the rook's token is lands on the map, which closes, and picks nothing.)
  const rookBox = (await page.locator('[data-piece="rook"]').boundingBox())!;
  await page.mouse.click(rookBox.x + rookBox.width / 2, rookBox.y + rookBox.height / 2);
  await expect(big).toBeHidden();
  await expect.poll(mazeDraws, { message: "the maze draws again" }).toBeGreaterThan(0);
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  expect(await mini.boundingBox()).toEqual(miniBox);

  // The queen sent up to (17, 10) walks into Jingle's line (he looks south from (17, 12)): it stops on the first tile, (17, 9).
  const music = () => page.evaluate(() => (window as unknown as { __soundLog: string[] }).__soundLog.filter((l) => /^music:(room|roomEnd|hold|carry|back|start|end)\b/.test(l)));
  await expect.poll(music, { timeout: 15_000 }).toEqual(["music:room:dungeon-holiday:loop"]);
  // (Every frame from here into the fight is sampled: Eric, Dec 19, "never have random shit flashing between screens".)
  // (Your pawn's spot on the screen before the fight: the camera keeps it there after the fight and after Start over too. Eric, Dec 19: "after
  // playing the minion, it broke the camera". The camera kept drawing the object it had before the fight's result replaced it.)
  const spot = await pawnSpot(page);
  await watchFrames(page);
  await move(page, "queen", 17, 10);
  const s = await state(page);
  expect(s.stage).toBe("fight");
  expect(s.you).toEqual({ c: 17, r: 9 });
  expect(s.fight).toMatchObject({ minion: "jingle", from: { c: 17, r: 7 }, at: { c: 17, r: 9 }, piece: "queen" });
  await expect(page.getByTestId("dt-line")).toHaveText("Jingle spotted you! If you lose, you use one of your two extra lives.");

  // The fight: no card (Eric, Dec 19: "no popup with an ok, they spot you and run up then the match loads"). Jingle walks up, the bosses'
  // default wipe covers the screen, and the match loads under it. Resigned, it's a loss: an extra life is spent, and you're back where
  // the move started, token back.
  await expect(page.locator('.boss-wipe[data-boss="dungeon-minion"]')).toBeAttached({ timeout: 10_000 });
  // (Jingle is a gingerbread man, so the match is against the Gingerbread Man himself, at Jingle's strength.)
  await expect(page.getByRole("status", { name: /Gingerbread Man, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 10_000 });
  await noFlash(page, "into the fight", "board");
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^Resign$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  const root = page.locator(".dt-root");
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  await watchFrames(page);
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  await noFlash(page, "back into the maze", "maze");
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  // (The maze's theme played on into the fight, through it and back, never ended or started again: Eric, Dec 19, "keep the music running
  // for the dungeon".)
  await expect.poll(music, { timeout: 5000 }).toEqual(["music:room:dungeon-holiday:loop", "music:hold:dungeon-holiday", "music:carry:room:dungeon-holiday", "music:back:room:dungeon-holiday"]);
  await page.waitForTimeout(500);
  expect(await music()).toHaveLength(4);
  const after2 = await state(page);
  expect(after2).toMatchObject({ you: { c: 17, r: 7 }, fight: null, beaten: [], lives: 1 });
  expect(after2.tokens.queen).toBeNull();
  await expect(page.getByTestId("dt-line")).toHaveText("Jingle won. You get your move back, with one extra life left.");
  await expect(page.getByRole("img", { name: "One extra life left" })).toBeVisible();
  await expect(page.locator(".dt-life .dt-used")).toHaveCount(1);
  // (The tray keeps its size as a heart is used.)
  const trayNow = (await page.locator(".dt-tray").boundingBox())!;
  expect([trayNow.width, trayNow.height]).toEqual([tray.width, tray.height]);
  // The camera follows you after the fight: your pawn at its spot, here and after a step, and after Start over.
  const near = (p: { x: number; y: number }, what: string) => {
    expect(Math.abs(p.x - spot.x), `${what}: across (px)`).toBeLessThan(3);
    expect(Math.abs(p.y - spot.y), `${what}: down (px)`).toBeLessThan(3);
  };
  near(await pawnSpot(page), "back from the fight");
  // (A step north with the pawn: back from the fight the address has no `?allpieces`, and the pawn stays picked after its move.)
  await page.locator('[data-piece="pawn"]').click();
  const north = await page.evaluate(() => (window as any).__dungeonTile(17, 8));
  await page.mouse.click(north.x, north.y);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 17, r: 8 });
  near(await pawnSpot(page), "a step after the fight");
  await startOver(page);
  await expect.poll(async () => (await state(page)).you).toEqual({ c: 10, r: 1 });
  near(await pawnSpot(page), "after Start over");
});

test("the token maze: on your ride, its idle standing and its move cycling as you walk, seen from behind going up the path", async ({ page }) => {
  test.setTimeout(60_000);
  await page.goto("/dungeon-tokens?ride=riding-chirp&allpieces");
  await page.evaluate(() => localStorage.removeItem("hunchess.tokenMaze.holiday.v1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect.poll(async () => (await state(page)).figure?.pic, { timeout: 20_000 }).toBe("ride");
  expect((await state(page)).figure).toMatchObject({ anim: "idle", view: 1 });
  await page.locator('[data-piece="rook"]').click();
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(10, 5));
  const running = figureThrough(page);
  await page.mouse.click(at.x, at.y);
  const ran = (await running).filter((f) => f.anim === "move");
  // (How many frames a runner draws in the walk depends on its GPU, and a slow one's few can all land on one move frame (Dec 19, #1553's
  // run): so each frame drawn mid-walk is checked against how far through its step you were (`t`), and the ride's move has more than one
  // frame to cycle through. Nothing here counts or compares frames drawn.)
  expect(ran.length, "drawn mid-walk").toBeGreaterThanOrEqual(1);
  expect(ran.every((f) => f.pic === "ride" && f.view === 1)).toBe(true);
  expect(ran[0]!.ends.length, "its move has frames to cycle through").toBeGreaterThan(1);
  for (const f of ran) {
    let i = 0;
    while (i < f.ends.length - 1 && f.t >= f.ends[i]!) i++;
    expect(f.frame, `the move's frame at ${f.t.toFixed(2)} through the step`).toBe(i);
  }
  await expect(page.locator(".dt-root")).toHaveAttribute("data-stage", "idle");
  await expect.poll(async () => (await state(page)).figure.anim).toBe("idle");
});

test("the token maze: the back gesture over \"Start over?\" or the big map closes it, and the next one asks to leave; one more is Stay (Dec 22)", { tag: "@phone-only" }, async ({ page }) => {
  await page.goto("/dungeon-tokens?seed=6");
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  const over = page.locator(".dt-top").getByRole("button", { name: "Start over" });
  await expect(over).toBeEnabled({ timeout: 20_000 });
  await over.click();
  await expect(page.getByRole("alertdialog", { name: "Start over?" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Open the map" }).click();
  const map = page.getByTestId("dt-bigmap");
  await expect(map).toBeVisible();
  await page.goBack();
  await expect(map).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await page.goBack();
  await expect(page.getByRole("alertdialog", { name: "Leave the dungeon?" })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  await expect(page).toHaveURL(/\/dungeon-tokens/);
});

test("the token maze: a present's words pop up in the middle of the screen, then go; the line under the title keeps its place and size", async ({ page }) => {
  // (Eric, Dec 20: "these kind of pop-ups ... needs to be just like in the center of the screen ... a bit boxier". A run standing just
  // south of the present at (8, 7), west of the start's corridor.)
  await page.goto("/dungeon-tokens?allpieces");
  await keepMazeRun(page, { at: { c: 8, r: 6 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.evaluate(() => localStorage.setItem("hunchess.tokenMaze.rollTold", "1"));
  await page.reload();
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const line = page.getByTestId("dt-line");
  const before = (await line.boundingBox())!;
  // (The card lives DUNGEON_TOKENS.popMs, 2.3 s, and a slow runner can take longer than that between two of the test's own reads, so
  // the page itself records the card the moment it shows, all at once: #1580's first run read it after it had gone, Dec 20.)
  await page.evaluate(() => {
    const w = window as any;
    w.__pop = null;
    const look = () => {
      const el = document.querySelector<HTMLElement>('[data-testid="dt-pop"]');
      const ln = document.querySelector<HTMLElement>('[data-testid="dt-line"]');
      if (el && ln) {
        const r = el.getBoundingClientRect();
        const l = ln.getBoundingClientRect();
        w.__pop = { text: el.textContent, x: r.x + r.width / 2, y: r.y + r.height / 2, pe: getComputedStyle(el).pointerEvents, line: { x: l.x, y: l.y, width: l.width, height: l.height }, lineText: ln.textContent };
        return;
      }
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // (The rook, so the token goes back after its move and the line shows the same words before and after.)
  await move(page, "rook", 8, 7);
  await expect.poll(() => page.evaluate(() => (window as any).__pop !== null), { timeout: 10_000 }).toBe(true);
  const seen = (await page.evaluate(() => (window as any).__pop)) as { text: string; x: number; y: number; pe: string; line: { x: number; y: number; width: number; height: number }; lineText: string };
  expect(seen.text).toMatch(/^(The present held .+ tokens?\.|The present held a lump of coal\.|The present was a trick, .+\.|A candy-cane trap! You slid back two tiles\.)$/);
  expect((await state(page)).opened).toEqual(["8,7"]);
  // In the middle of the maze's box (the whole screen on a phone), never taking a tap.
  const box = (await page.locator(".dt-root").boundingBox())!;
  expect(Math.abs(seen.x - (box.x + box.width / 2))).toBeLessThan(2);
  expect(Math.abs(seen.y - (box.y + box.height / 2))).toBeLessThan(2);
  expect(seen.pe).toBe("none");
  // The line under the title stays where it was, at its size, with its standing words.
  expect(seen.line).toEqual({ x: before.x, y: before.y, width: before.width, height: before.height });
  expect(seen.lineText).toBe("Tap a token to see where that piece can go.");
  const pop = page.getByTestId("dt-pop");
  // Then it goes (DUNGEON_TOKENS.popMs, 2.3 s).
  await expect(pop).toHaveCount(0, { timeout: 5_000 });
});

test("the token maze: the pair, Cocoa and Nutmeg, both see you and their fight is a two-board match; left, it's a loss back in the maze", async ({ page }) => {
  test.setTimeout(120_000);
  // (Eric, Dec 20: "a pair of guys that appear and you play 2". A run with Sprout beaten, standing west of where he stood, kept as the
  // device keeps a run.)
  await page.goto("/dungeon-tokens?allpieces");
  await keepMazeRun(page, { at: { c: 15, r: 21 }, beaten: ["jingle", "tinsel", "sprout"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // The rook east along the corridor: Cocoa, looking south from (17, 22), stops it on (17, 21).
  await move(page, "rook", 17, 21);
  const s = await state(page);
  expect(s.stage).toBe("fight");
  expect(s.fight).toMatchObject({ minion: "cocoa", from: { c: 15, r: 21 }, at: { c: 17, r: 21 }, piece: "rook" });
  await expect(page.getByTestId("dt-line")).toHaveText("Cocoa and Nutmeg spotted you! If you lose, you use your last extra life.");
  // Their fight: under the minions' wipe, a two-board match, each board with its minion's own bar.
  await expect(page.locator('.boss-wipe[data-boss="dungeon-minion"]')).toBeAttached({ timeout: 10_000 });
  await expect(page.locator(".tb-pane .boss-bar .boss-name strong")).toHaveText(["Little Snowman", "Little Reindeer"], { timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 10_000 });
  // Resigned (the gear's Resign and its confirm, as in a minion's fight), it's lost; its one way out is back to the maze.
  await page.locator(".tb-top .mm-more").click();
  await page.locator(".mm-list").getByText("Resign", { exact: true }).click();
  await page.locator(".mm-confirm .mm-go").click();
  await expect(page.locator(".es-screen .actions .btn")).toHaveText(["Back to the dungeon"], { timeout: 15_000 });
  await page.getByRole("button", { name: "Back to the dungeon" }).click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens$/);
  // (A life spent, back where the move started, the pair still there.)
  expect(await state(page)).toMatchObject({ you: { c: 15, r: 21 }, fight: null, beaten: ["jingle", "tinsel", "sprout"], lives: 0 });
  await expect(page.getByTestId("dt-line")).toHaveText("Cocoa and Nutmeg won. You get your move back, with no extra lives left.");
});

test("the Abominable Snowman's wall: he goes wild behind it, its card says what it costs, and broken (5 tokens at random), his refereed match starts", async ({ page }) => {
  test.setTimeout(180_000);
  type S = { stage: string; you: { c: number; r: number }; fight: { minion: string } | null; lives: number; wallShown: boolean; wild: boolean; wallDown: boolean };
  const st = () => page.evaluate(() => (window as any).__dungeonTokens() as S);
  // (The corridor past Tinsel, one tile east of the tile in front of his wall; his wall at (7, 22) north of it, him at (7, 23) behind it,
  // the golden present at (7, 24) behind him.)
  const open = async (at: { c: number; r: number }) => {
    await page.goto("/dungeon-tokens?allpieces");
    // (The page's own account, made by its first requests, before the maze asks for the quest.)
    await keepMazeRun(page, { at, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
    await page.reload();
    const root = page.locator(".dt-root");
    await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
    await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
    return root;
  };
  const step = async (root: ReturnType<Page["locator"]>, to: { c: number; r: number }) => {
    await page.locator('[data-piece="pawn"]').click();
    await expect(root).toHaveAttribute("data-stage", "picked");
    const at = await page.evaluate((t) => (window as any).__dungeonTile(t.c, t.r), to);
    await page.mouse.click(at.x, at.y);
  };
  const card = page.getByTestId("dt-wall");
  const breakIt = page.getByTestId("dt-wall-break");

  // No tokens: its card says what it costs and that you have none, its button greyed, and he goes wild behind it while you stand there.
  let root = await open({ c: 8, r: 21 });
  expect(await st()).toMatchObject({ wallShown: true, wild: false, wallDown: false });
  await step(root, { c: 7, r: 21 });
  await expect(card).toBeVisible({ timeout: 10_000 });
  await expect(card).toContainText("A wall of ice");
  await expect(card).toContainText("Breaking it costs 5 boss tokens. You have 0.");
  expect(wallLine(0)).toBe("Breaking it costs 5 boss tokens. You have 0.");
  await expect(breakIt).toBeDisabled();
  await expect.poll(async () => (await st()).wild).toBe(true);
  // (Nobody stopped you: his sight doesn't pass the wall.)
  expect(await st()).toMatchObject({ stage: "wall", you: { c: 7, r: 21 }, fight: null });
  await page.getByRole("button", { name: "Not now" }).click();
  await expect(card).toHaveCount(0);
  await expect(page.getByTestId("dt-line")).toHaveText("The Abominable Snowman is behind this wall of ice.");

  // Seven boss tokens on the account (as boss raids drop them: three of one boss, two of another, one each of two more), then back.
  const user = await pageAccountId(page);
  const [a, b, c, d] = tokenBosses().map((x) => x.id);
  const given: Record<string, number> = { [a!]: 3, [b!]: 2, [c!]: 1, [d!]: 1 };
  await localSql(page, `INSERT INTO boss_tokens (user_id, boss, n) VALUES ${Object.entries(given).map(([id, n]) => `('${user}', '${id}', ${n})`).join(", ")} ON CONFLICT (user_id, boss) DO UPDATE SET n = excluded.n`);
  root = await open({ c: 8, r: 21 });
  await step(root, { c: 7, r: 21 });
  await expect(card).toContainText("Breaking it costs 5 boss tokens. You have 7.");
  await expect(breakIt).toBeEnabled();

  // Broken: 5 of the 7 spent on the server at random, the pop-up naming them, the wall gone, and he sees you, walks up and his refereed
  // match starts in its own lobby.
  const broke = page.waitForResponse((r) => r.url().endsWith("/api/dungeon/snowman/wall") && r.request().method() === "POST", { timeout: 30_000 });
  const asked = page.waitForResponse((r) => r.url().endsWith("/api/dungeon/snowman") && r.request().method() === "POST", { timeout: 60_000 });
  await breakIt.click();
  const taken = ((await (await broke).json()) as { taken: string[] }).taken;
  expect(taken).toHaveLength(5);
  await expect(page.getByTestId("dt-pop")).toHaveText(`${WALL_BROKE} ${wallTakenLine(taken)}`);
  await expect.poll(async () => (await st()).wallDown).toBe(true);
  expect((await st()).wallShown).toBe(false);
  const left = await localSql<{ boss: string; n: number }>(page, `SELECT boss, n FROM boss_tokens WHERE user_id = ?`, user);
  const spent = Object.fromEntries(Object.entries(given).map(([id, n]) => [id, n - (left.find((r) => r.boss === id)?.n ?? 0)]));
  expect(Object.values(spent).reduce((x, y) => x + y, 0)).toBe(5);
  for (const id of Object.keys(given)) expect(spent[id], id).toBe(taken.filter((t) => t === id).length);
  const seat = (await (await asked).json()) as { lobby?: string; seat?: number };
  expect(seat.lobby).toMatch(/^[A-Z0-9]+$/);
  await expect(page).toHaveURL(new RegExp(`/lobby/${seat.lobby}`), { timeout: 20_000 });
  await expect(page.getByRole("status", { name: /Abominable Snowman, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });

  // Resigned: a loss, as a minion's, and you're back in front of the broken wall.
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  // (`wallShown` is the scene's starting value, the wall up, until the maze has drawn its first frame: a slow runner read it before, Dec 22.)
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  await expect.poll(async () => (await st()).stage).toBe("idle");
  expect(await st()).toMatchObject({ you: { c: 7, r: 21 }, fight: null, lives: 0, wallDown: true, wallShown: false });
});

test("the Abominable Snowman's clock (a 20 s test clock): your move goes straight to his reply, the clock runs on screen through his turns, and at 0:00 his blizzard freezes your pieces at once, he speaks, they shatter, and you lose", async ({ page }) => {
  test.setTimeout(180_000);
  // (The corridor past Tinsel beside his wall, as the test above; `?snowclock=20`: his clock 20 s long, here and on the server. `?debug`:
  // the match on `window`, to play a move and read its phases.)
  await page.goto("/dungeon-tokens?allpieces&snowclock=20&debug");
  const user = await pageAccountId(page);
  await localSql(page, `INSERT INTO boss_tokens (user_id, boss, n) VALUES ('${user}', '${tokenBosses()[0]!.id}', 5) ON CONFLICT (user_id, boss) DO UPDATE SET n = 5`);
  await keepMazeRun(page, { at: { c: 8, r: 21 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  await page.locator('[data-piece="pawn"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  const at = await page.evaluate(() => (window as any).__dungeonTile(7, 21));
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId("dt-wall")).toContainText("Breaking it costs 5 boss tokens. You have 5.", { timeout: 10_000 });
  await page.getByTestId("dt-wall-break").click();
  await expect(page).toHaveURL(/\/lobby\//, { timeout: 30_000 });
  await expect(page.getByRole("status", { name: /Abominable Snowman, threat/ })).toBeVisible({ timeout: 60_000 });
  // (Every frame of the freeze: its ice against your pieces on the board, square for square (the review of #1587, N3); and every frame's
  // phase, for the move below.)
  await page.evaluate(() => {
    const c: { frames: number; whole: number; ice: number; kinds: string[] } = { frames: 0, whole: 0, ice: 0, kinds: [] };
    (window as unknown as { __ice: typeof c }).__ice = c;
    const end = performance.now() + 120_000;
    const frame = () => {
      const kind = (window as any).match?.phase?.kind as string | undefined;
      if (kind && c.kinds.at(-1) !== kind) c.kinds.push(kind);
      const ice = [...document.querySelectorAll('.pm-timeup[data-timeup="freeze"] .pw-ice')].map((e) => e.getAttribute("data-square"));
      if (ice.length) {
        const color = document.querySelector(".hb.orientation-black") ? "black" : "white";
        const mine = [...document.querySelectorAll(`.hb-board piece.${color}:not(.fading)`)].map((e) => e.getAttribute("data-square"));
        c.frames++;
        c.ice = Math.max(c.ice, ice.length);
        if (ice.length === mine.length && mine.every((sq) => ice.includes(sq))) c.whole++;
      }
      if (performance.now() < end) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  const spans = await watchSpans(page, {
    // (His clock in the dock from the first turn: running, at most his 20 s, and seen again later, lower: it runs on screen.)
    clock: { selector: ".dk-clock.running .dk-time", text: /^0:(20|1\d)$/ },
    clockLow: { selector: ".dk-clock.running .dk-time", text: /^0:0[1-5]$/ },
    zero: { selector: ".dk-clock .dk-time", text: /^0:00$/ },
    blizzard: { selector: '.pm-timeup[data-timeup="blizzard"] .pw-sweep' },
    frozen: { selector: '.pm-timeup[data-timeup="freeze"] .pw-ice' },
    line: { selector: ".bc-bubble", text: inText(ABOMINABLE_SNOWMAN_TIMEUP_LINES) },
    crack: { selector: '.pm-timeup[data-timeup="crack"] .pw-ice' },
    shatter: { selector: '.pm-timeup[data-timeup="shatter"]' },
    gone: { selector: '.pm-timeup[data-timeup="gone"]' },
    status: { selector: ".boss-dock-status", text: /Time's up!/ },
  });
  // (One move of yours: no reveal on any frame, his reply straight after, as solo's Boss alone (the review of #1587, S1). Then nothing:
  // his clock runs out on its own. The result: lost on time.)
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind ?? null), { timeout: 30_000 }).toBe("play");
  const fen0 = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  // (On your own, nothing is drawn under your pawn, though the server runs the match as a party of one. Eric, Dec 22.)
  await expect(page.locator(".you-pawn .avatar").first()).toBeVisible();
  await expect(page.locator(".pt-disc")).toHaveCount(0);
  await submitMove(page, pickMove(fen0), fen0);
  await expect.poll(() => page.evaluate((f) => ((p) => p?.kind === "play" && p.board.fen !== f)((window as any).match?.phase), fen0), { timeout: 12_000 }).toBe(true);
  await expect(page.getByText(/won on time\./)).toBeVisible({ timeout: 60_000 });
  const s = await spans.spans();
  for (const k of ["clock", "clockLow", "zero", "blizzard", "frozen", "line", "crack", "shatter", "gone", "status"]) expect(s[k], k).not.toBeNull();
  expect(s.clock!.first).toBeLessThan(s.clockLow!.first);
  // (In order: the clock at 0:00, then the blizzard, every piece frozen, his line, the crack, the shatter, the pieces gone.)
  expect(s.zero!.first).toBeLessThanOrEqual(s.blizzard!.first + 100);
  expect(s.blizzard!.first).toBeLessThan(s.frozen!.first);
  expect(s.frozen!.first).toBeLessThan(s.line!.first);
  expect(s.line!.first).toBeLessThan(s.crack!.first);
  expect(s.crack!.first).toBeLessThan(s.shatter!.first);
  expect(s.shatter!.first).toBeLessThanOrEqual(s.gone!.first);
  // (Every piece of yours froze at once and stayed frozen: each frame of the freeze held one ice on each of your pieces and on nothing
  // else, a whole side's worth.)
  expect(s.frozen!.last - s.frozen!.first).toBeGreaterThan(1000);
  const ice = await page.evaluate(() => (window as unknown as { __ice: { frames: number; whole: number; ice: number; kinds: string[] } }).__ice);
  expect(ice.kinds).toContain("scoring");
  expect(ice.kinds).not.toContain("reveal");
  expect(ice.frames).toBeGreaterThan(10);
  expect(ice.whole).toBe(ice.frames);
  expect(ice.ice).toBeGreaterThanOrEqual(8);
  // (A page loaded again at the end still says who won and how, with the two figures: Dec 31, only "Defeat" and a trophy were left.)
  await page.reload();
  await expect(page.getByText(/won on time\./)).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText("The Abominable Snowman wins", { exact: true })).toBeVisible();
  await expect(page.locator(".trophy")).toHaveCount(0);
});

/** Each side column's place, and whether it is the very element marked before (`mark`: mark them now). */
const columns = (page: Page, mark = false) =>
  page.evaluate((mark) => {
    return [".fd-side", ".fd-right"].map((sel) => {
      const el = document.querySelector<HTMLElement>(sel);
      if (!el) return null;
      if (mark) (el as any).__same = true;
      const b = el.getBoundingClientRect();
      return { sel, x: b.x, y: b.y, w: b.width, h: b.height, same: (el as any).__same === true };
    });
  }, mark);
/** WCAG's contrast of an element's text against the first solid color behind it. */
const contrastOf = (page: Page, sel: string) =>
  page.locator(sel).evaluate((el) => {
    const rgb = (css: string) => css.match(/[\d.]+/g)!.map(Number);
    const lum = (c: number[]) => {
      const [r, g, b] = c.slice(0, 3).map((v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
    };
    let on: Element | null = el;
    let bg = rgb(getComputedStyle(on).backgroundColor);
    while (bg.length === 4 && bg[3] !== 1 && (on = on.parentElement)) bg = rgb(getComputedStyle(on).backgroundColor);
    const [x, y] = [lum(rgb(getComputedStyle(el).color)), lum(bg)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  });

test("the dungeon keeps the game's frame on a computer: the side menu and right column stay put between it and Chess Town, with Back and Start over inside the maze's box", async ({ page }) => {
  // (Eric, Dec 22; docs/rules/eric.md, "Every screen of the game keeps its frame on a computer".)
  test.setTimeout(120_000);
  const computer = test.info().project.name === "desktop";
  await page.goto("/dungeon-tokens?allpieces");
  await keepMazeRun(page, { at: { c: 10, r: 4 }, beaten: [], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  const maze = page.locator(".dt-root");
  await expect(maze).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const vp = page.viewportSize()!;
  const root = (await maze.boundingBox())!;

  // Back and Start over: inside the maze's box, a thumb's size, easy to read, light and dark.
  const back = page.locator(".dt-top").getByRole("button", { name: "Back", exact: true });
  const over = page.locator(".dt-top").getByRole("button", { name: "Start over" });
  for (const b of [back, over]) {
    const box = (await b.boundingBox())!;
    expect(box.x >= root.x && box.y >= root.y && box.x + box.width <= root.x + root.width && box.y + box.height <= root.y + root.height, JSON.stringify({ box, root })).toBe(true);
    expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  }
  // The title keeps clear of both, on the narrowest phone too (at 360 px it ran under Start over).
  for (const width of computer ? [vp.width] : [360, 320, vp.width]) {
    await page.setViewportSize({ width, height: vp.height });
    await expect.poll(async () => (await maze.boundingBox())!.width).toBeLessThanOrEqual(width);
    const [b, t, o] = [(await back.boundingBox())!, (await page.locator(".dt-title").boundingBox())!, (await over.boundingBox())!];
    expect(b.x + b.width <= t.x && t.x + t.width <= o.x && o.x + o.width <= width, JSON.stringify({ width, b, t, o })).toBe(true);
  }
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.waitForTimeout(400);
    for (const sel of [".dt-back", ".dt-over"]) expect(await contrastOf(page, sel), `${sel}, ${colorScheme}`).toBeGreaterThanOrEqual(4.5);
  }

  // Start over asks first: Cancel keeps the run.
  await over.click();
  const ask = page.getByRole("alertdialog", { name: "Start over?" });
  await expect(ask).toBeVisible();
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  // Escape closes the question and the big map too.
  await over.click();
  await expect(ask).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(ask).toHaveCount(0);
  await page.getByRole("button", { name: "Open the map" }).click();
  await expect(page.getByRole("dialog", { name: "Map of the maze" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Map of the maze" })).toHaveCount(0);
  expect((await state(page)).you).toEqual({ c: 10, r: 4 });

  if (!computer) {
    expect(root).toEqual({ x: 0, y: 0, width: vp.width, height: vp.height });
    await expect(page.locator(".fd-side, .fd-right").filter({ visible: true })).toHaveCount(0);
    return;
  }
  // The maze's box lies between the two columns, never under them.
  const inMaze = await columns(page, true);
  const [side, right] = inMaze;
  expect(side!.x + side!.w).toBeLessThanOrEqual(root.x);
  expect(root.x + root.width).toBeLessThanOrEqual(right!.x);

  // A page from the side menu opens over the maze, and the menu's Chess Town closes it.
  const menu = page.locator(".fd-side");
  await menu.getByRole("button", { name: "Shop & crates", exact: true }).click();
  await expect(page.locator(".page-layer")).toBeVisible({ timeout: 15_000 });
  // (The map would open behind the page: its button is greyed meanwhile.)
  const mapTool = page.locator(".fd-right").getByRole("button", { name: "Map of the dungeon" });
  await expect(mapTool).toBeDisabled();
  expect(await columns(page)).toEqual(inMaze);
  await menu.getByRole("button", { name: "Chess Town", exact: true }).click();
  await expect(page.locator(".page-layer")).toHaveCount(0);
  await expect(mapTool).toBeEnabled();
  await expect(maze).toBeVisible();

  // A way out of the maze asks first, and Stay keeps you in.
  await menu.getByRole("button", { name: "Boss Battle", exact: true }).click();
  const leave = page.getByRole("alertdialog", { name: "Leave the dungeon?" });
  await expect(leave).toBeVisible();
  await leave.getByRole("button", { name: "Stay" }).click();
  await expect(leave).toHaveCount(0);
  expect((await state(page)).you).toEqual({ c: 10, r: 4 });

  // Chess Town from the menu: the same two columns in the same places, in every frame of the change.
  await page.evaluate(() => {
    const w = window as any;
    w.__moved = [];
    const at = () => [".fd-side", ".fd-right"].map((s) => { const e = document.querySelector(s); const b = e?.getBoundingClientRect(); return b && (e as any).__same ? `${b.x},${b.y},${b.width},${b.height}` : "gone"; }).join(" ");
    const first = at();
    const look = () => { const now = at(); if (now !== first) w.__moved.push(now); requestAnimationFrame(look); };
    requestAnimationFrame(look);
  });
  await menu.getByRole("button", { name: "Chess Town", exact: true }).click();
  await leave.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.locator("canvas.town-canvas")).toHaveAttribute("data-ready", "1", { timeout: 40_000 });
  await expect(maze).toHaveCount(0);
  expect(await page.evaluate(() => (window as any).__moved), "the columns moved or were drawn again").toEqual([]);
  expect(await columns(page)).toEqual(inMaze);
});
