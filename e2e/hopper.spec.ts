import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_POWERS } from "@chessroyale/core";
import { BOARD_SEL, test, bossAloneFromHome, engineTop, openBossRaid, watchFor, expectSameBoxes } from "./helpers.ts";
import { chooseMove, engineMove, goesOn, phase, play, tap, yourMove } from "./boss-battle.ts";

/**
 * Chub & Chirp (id hopper; live since Oct 18, their art wired in), played alone with real taps on a phone and a
 * computer: their tile and stage, and what the board shows for their powers (docs/decisions/2026-10-18-hopper-wired.md).
 * - Leapfrog (?power=leapfrog: the battle starts from 1.e4 e5, your move): at the start of his turn, "LEAPFROG!", his
 *   pawn stays on its square until it takes off, arcs over yours (on neither square meanwhile) and lands beyond it; a
 *   base on the board, no move added; then his move.
 * - The Pawn Bounce (no switch: your first move a double push): at the start of his turn, "BOUNCE!", your pawn stays on the
 *   square it reached until it takes off and lands one square back (never on e3 before that); a base, no move added; then his move.
 * - The Carrot Patch (?power=carrotpatch: the cast at the start of his first turn; ?carrots=2: two carrots a step from
 *   his pieces and out of your reach, three a step from yours and out of his): "CARROT PATCH!", the carrots flying and
 *   planted, his ladder; the dock's count; you pull yours (each popping as your move lands, counted), he pulls his; all
 *   pulled, his spin: the reel stops on what he rolled, its cards only his count's prizes, and the prize pieces are on
 *   his side.
 * - His fifth carrot (?carrots=5: each carrot a step from one of his pieces, out of your reach, and he takes one whenever
 *   he can): you leave them, he pulls them, counted in the dock; the fifth wins the battle, no spin.
 */
const bossNow = (p: Page) => p.evaluate(() => (window as any).match?.boss ?? null).catch(() => null);
const fenNow = (p: Page) => p.evaluate(() => (window as any).match.phase.board.fen as string);

/** The carrots still in the ground. */
const openCarrots = (c: { squares: string[]; by: (string | null)[] }) => c.squares.filter((_, i) => !c.by[i]);
/** A prize's key, its pieces sorted ("-": nothing), as the reel's cards carry it. */
const key = (p: readonly string[]) => [...p].sort().join("") || "-";

test("Chub & Chirp's Leapfrog (the test switch): his pawn stays on its square until it takes off, arcs over yours and lands beyond it, then he moves", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hopper&power=leapfrog&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page);
  const boss = await bossNow(page);
  expect(boss.name).toBe("Chub & Chirp");
  expect(boss.powers.hop).toBeNull();
  const crowd: "w" | "b" = boss.crowdSide;
  const plies = await page.evaluate(() => (window as any).match.phase.board.history.length as number);
  // (Every frame of the hop's moment: its state, his pawns on the board, a pawn in the air, the banner.)
  await page.evaluate((his) => {
    const w = window as any;
    w.__hop = [];
    const look = () => {
      const layer = document.querySelector<HTMLElement>(".pm-hop .hp-layer");
      if (layer)
        w.__hop.push({
          hop: layer.dataset.hop,
          pawns: [...document.querySelectorAll(`.hb-board piece.${his}.pawn:not(.fading)`)].map((e) => e.getAttribute("data-square")),
          air: !!layer.querySelector("piece.hp-piece"),
          banner: /LEAPFROG!/.test(document.querySelector(".fight-banner")?.textContent ?? ""),
        });
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, crowd === "w" ? "black" : "white");
  await play(page, crowd === "w" ? "g1f3" : "b8c6");
  await yourMove(page);
  const [from, over, to] = crowd === "w" ? ["e5", "e4", "e3"] : ["e4", "e5", "e6"];
  expect((await bossNow(page)).powers.hop).toEqual({ at: 1, from, over, to });
  const frames: { hop: string; pawns: string[]; air: boolean; banner: boolean }[] = await page.evaluate(() => (window as any).__hop);
  // Its moment: the banner first, then on the board, in order: on its square, in the air, landed.
  expect(frames.some((f) => f.banner)).toBe(true);
  expect(frames.map((f) => f.hop).filter((s, i, a) => s !== a[i - 1])).toEqual(["ready", "air", "landed"]);
  for (const f of frames.filter((x) => x.hop === "ready")) {
    expect(f.pawns).toContain(from);
    expect(f.pawns).not.toContain(to);
  }
  const air = frames.filter((x) => x.hop === "air");
  expect(air.length).toBeGreaterThanOrEqual(3);
  for (const f of air) {
    expect(f.pawns).not.toContain(from);
    expect(f.pawns).not.toContain(to);
    expect(f.air).toBe(true);
  }
  for (const f of frames.filter((x) => x.hop === "landed")) {
    expect(f.pawns).toContain(to);
    expect(f.pawns).not.toContain(from);
  }
  // On the board: a base at the hop's ply (no move added), then his move from it.
  const board = (await bossNow(page)).board;
  expect(board.history).toHaveLength(plies + 2);
  const hopped = new Chess(board.bases.find((b: { ply: number }) => b.ply === plies + 1).fen);
  expect(hopped.get(to as never)).toMatchObject({ color: crowd === "w" ? "b" : "w", type: "p" });
  expect(hopped.get(over as never)).toMatchObject({ color: crowd, type: "p" });
  expect(hopped.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""))).toContain(board.history[plies + 1]);
  expect(errors).toEqual([]);
});

test("Chub & Chirp's Pawn Bounce: your double push knocked back a square at the start of his turn, frame by frame, then his move", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hopper&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page);
  const crowd: "w" | "b" = (await bossNow(page)).crowdSide;
  const [push, from, to] = crowd === "w" ? ["e2e4", "e4", "e3"] : ["e7e5", "e5", "e6"];
  const plies = await page.evaluate(() => (window as any).match.phase.board.history.length as number);
  // (Every frame from your move on: your pawns on the board, and the bounce's state, a pawn in the air and its banner once it's up.)
  await page.evaluate((mine) => {
    const w = window as any;
    w.__bounce = [];
    const look = () => {
      const layer = document.querySelector<HTMLElement>(".pm-pawn-bounce .hp-layer");
      w.__bounce.push({
        hop: layer?.dataset.hop ?? null,
        pawns: [...document.querySelectorAll(`.hb-board piece.${mine}.pawn:not(.fading)`)].map((e) => e.getAttribute("data-square")),
        air: !!layer?.querySelector("piece.hp-piece"),
        banner: /BOUNCE!/.test(document.querySelector(".fight-banner")?.textContent ?? ""),
      });
      if (w.__bounce.length < 3000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  }, crowd === "w" ? "white" : "black");
  await play(page, push);
  await yourMove(page);
  expect((await bossNow(page)).powers.pawnBounce).toEqual({ at: 1, from, to });
  const frames: { hop: string | null; pawns: string[]; air: boolean; banner: boolean }[] = await page.evaluate(() => (window as any).__bounce);
  // Its moment: the banner, then on the board, in order: on the square it reached, in the air, one square back.
  expect(frames.some((f) => f.banner)).toBe(true);
  const states = frames.map((f) => f.hop).filter((x): x is string => !!x);
  expect(states.filter((x, i, a) => x !== a[i - 1])).toEqual(["ready", "air", "landed"]);
  expect(frames.filter((f) => f.hop === "air").length).toBeGreaterThanOrEqual(3);
  // Every frame until it lands (your move landing, his thinking, the banner, its takeoff): never on the square behind it.
  const landed = frames.findIndex((f) => f.hop === "landed");
  for (const f of frames.slice(0, landed)) expect(f.pawns).not.toContain(to);
  for (const f of frames.filter((x) => x.hop === "ready")) expect(f.pawns).toContain(from);
  for (const f of frames.filter((x) => x.hop === "air")) {
    expect(f.pawns).not.toContain(from);
    expect(f.air).toBe(true);
  }
  // From its landing on: one square back, never again where it was.
  for (const f of frames.slice(landed)) {
    expect(f.pawns).toContain(to);
    expect(f.pawns).not.toContain(from);
  }
  // On the board: a base at the push's ply (no move added), the en passant square gone, then his move from it.
  const board = (await bossNow(page)).board;
  expect(board.history).toHaveLength(plies + 2);
  expect(board.history[plies]).toBe(push);
  const base = board.bases.find((b: { ply: number }) => b.ply === plies + 1).fen as string;
  expect(base.split(" ")[3]).toBe("-");
  const bounced = new Chess(base);
  expect(bounced.get(to as never)).toMatchObject({ color: crowd, type: "p" });
  expect(bounced.get(from as never)).toBeFalsy();
  expect(bounced.moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""))).toContain(board.history[plies + 1]);
  expect(errors).toEqual([]);
});

test("Chub & Chirp's Carrot Patch (the test switches): the cast and its ladder, the dock's count, pulls by both sides, the reel stopping on his roll, the prize on the board", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hopper&power=carrotpatch&carrots=2&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page);
  const crowd: "w" | "b" = (await bossNow(page)).crowdSide;
  const his = crowd === "w" ? "b" : "w";
  // The cast, as his whole turn: the banner, the carrots in flight, planted on the board's canvas, his ladder after.
  const castSeen = await watchFor(page, {
    banner: { selector: ".fight-banner", text: /CARROT PATCH!/ },
    fly: { selector: ".pm-carrots .hp-fly" },
    ladder: { selector: ".hp-ladder", text: /What their carrots win/ },
    top: { selector: ".hp-ladder li.win", text: /Chub & Chirp wins/ },
    canvas: { selector: ".board-wrap > .hp-carrots" },
    dock: { selector: ".dock-line", text: /Chub & Chirp spent their turn planting carrots\./ },
  });
  // (The reel's cards and where it stopped, every frame it's on screen.)
  await page.evaluate(() => {
    const w = window as any;
    w.__reel = null;
    const look = () => {
      const r = document.querySelector<HTMLElement>(".hp-reel");
      if (r) w.__reel = { stopped: r.classList.contains("stopped"), shown: r.dataset.reel, won: document.querySelector<HTMLElement>(".hp-card.won")?.dataset.prize ?? null, cards: [...new Set([...r.querySelectorAll<HTMLElement>(".hp-card")].map((e) => e.dataset.prize))] };
      if (!w.__reel?.stopped) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // (The first carrot as it leaves, its first frame on screen, and his figure at the corner then: Nov 17, every boss faces the board.)
  await page.evaluate(() => {
    const w = window as any;
    w.__toss = null;
    const look = () => {
      const fly = document.querySelector(".pm-carrots .hp-fly");
      const cv = document.querySelector(".pm-caster canvas");
      if (fly && cv) {
        const f = fly.getBoundingClientRect();
        const c = cv.getBoundingClientRect();
        w.__toss = { x: f.left + f.width / 2, y: f.top + f.height / 2, box: { left: c.left, top: c.top, width: c.width }, mirrored: new DOMMatrixReadOnly(getComputedStyle(cv).transform).a < 0 };
      } else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  // (A quiet first move: passing after it costs him nothing, so the pass guard lets the cast come at once. After a
  // move like 3.d4, passing would lose real material and it waits: docs/decisions/2026-10-18-turn-passing-guard.md.)
  await play(page, crowd === "w" ? "d2d3" : "d7d6");
  await yourMove(page);
  expect(await castSeen.seen()).toEqual({ banner: true, fly: true, ladder: true, top: true, canvas: true, dock: true });
  // On a phone he casts at the board's corner turned to face it (drawn facing left: mirrored about his feet), and the first carrot
  // leaves Chub's paw as drawn (15.6, 23.5 of his 84 px frame, its column mirrored), within a few of his pixels, on the board's side
  // of his feet (44): not from where his paw would be unturned, behind him.
  const toss = await page.evaluate(() => (window as any).__toss);
  expect(toss.mirrored).toBe(true);
  const k = toss.box.width / 84;
  const paw = { x: toss.box.left + (84 - 15.6) * k, y: toss.box.top + 23.5 * k };
  expect(Math.hypot(toss.x - paw.x, toss.y - paw.y) / k).toBeLessThan(12);
  expect(toss.x).toBeGreaterThan(toss.box.left + (84 - 44) * k);
  let c = (await bossNow(page)).powers.carrots;
  expect(c.squares).toHaveLength(5);
  // The dock's count: his, yours, your moves left.
  const badge = page.locator(".dk-race");
  await expect(badge).toHaveAttribute("data-his", "0");
  await expect(badge).toHaveAttribute("data-yours", "0");
  await expect(badge).toHaveAttribute("data-left", "12");
  await expect(badge.locator(".dk-race-left")).toHaveText("12 left");
  // The race: you pull the carrots a step from your pieces (a pull of yours pops as your move lands and the dock counts
  // it), he pulls his.
  let yours = 0;
  for (let turn = 0; turn < 14; turn++) {
    c = (await bossNow(page)).powers.carrots;
    if (c.spin || c.over === "won") break;
    await yourMove(page);
    const fen = await fenNow(page);
    const open = openCarrots(c);
    // (A pull: a move onto an open carrot that keeps the battle going; else the engine's best.)
    const pull = chooseMove(fen, { keep: (mv, m) => !m.promotion && goesOn(fen, mv) && open.includes(m.to) });
    const move = pull ?? (await engineTop(page)).top[0]!.move;
    const popSeen = pull ? await watchFor(page, { pop: { selector: ".pm-carrot" } }) : null;
    await play(page, move);
    await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|results)$/);
    if ((await phase(page)) === "results") break;
    if (pull) {
      yours++;
      expect(await popSeen!.seen()).toEqual({ pop: true });
      const c2 = (await bossNow(page)).powers.carrots;
      if (!c2.spin) expect(Number(await badge.getAttribute("data-yours"))).toBe(c2.crowd);
    }
  }
  const end = await bossNow(page);
  c = end.powers.carrots;
  expect(yours).toBeGreaterThan(0);
  expect(c.crowd).toBeGreaterThanOrEqual(yours);
  expect(c.boss).toBeGreaterThan(0);
  expect(c.over).toMatch(/^(pulled|moves)$/);
  // His spin: the reel stopped on what he rolled, its cards only his count's prizes; the prize pieces on his side.
  expect(c.spin.tier).toBe(c.boss);
  const r = await page.evaluate(() => (window as any).__reel);
  expect(r.stopped).toBe(true);
  expect(r.shown).toBe(key(c.spin.rolled));
  expect(r.won).toBe(key(c.spin.rolled));
  // (Each count's possible cards, from the settings: the odds changed Nov 22.)
  const allowed: Record<number, string[]> = Object.fromEntries(BOSS_POWERS.carrotOdds.map((row, tier) => [tier, row.map((x) => key(x.prize))]));
  for (const card of r.cards) expect(allowed[c.spin.tier]).toContain(card);
  const board = new Chess(end.board.fen);
  for (const sq of c.spin.squares) {
    expect(board.get(sq as never)).toMatchObject({ color: his });
    await expect(page.locator(`${BOARD_SEL.piece}[data-square="${sq}"]`)).toHaveCount(1);
  }
  expect(errors).toEqual([]);
});

test("his fifth carrot (?carrots=5): you leave them, he pulls them one by one, counted in the dock; the fifth wins the battle, no spin", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hopper&power=carrotpatch&carrots=5&laststand=0");
  await bossAloneFromHome(page);
  const pullSeen = await watchFor(page, { pull: { selector: ".pm-carrot" } });
  // (Watching for his win's banner from his third carrot on: a watch lasts two minutes.)
  let winSeen: Awaited<ReturnType<typeof watchFor>> | null = null;
  let his = 0;
  for (let turn = 0; turn < 14; turn++) {
    await expect.poll(() => phase(page), { timeout: 90_000 }).toMatch(/^(play|results)$/);
    if ((await phase(page)) === "results") break;
    await yourMove(page);
    const c = (await bossNow(page)).powers.carrots;
    if (c) {
      // The dock counts his carrots.
      expect(Number(await page.locator(".dk-race").getAttribute("data-his"))).toBe(c.boss);
      expect(c.boss).toBeGreaterThanOrEqual(his);
      his = c.boss;
      if (his >= 3 && !winSeen) winSeen = await watchFor(page, { banner: { selector: ".fight-banner", text: /FIVE CARROTS!/ } });
    }
    if (turn === 0) {
      // (A quiet first move: passing after it costs him nothing, so the pass guard lets the cast come at once.)
      await play(page, (await bossNow(page)).crowdSide === "w" ? "d2d3" : "d7d6");
      continue;
    }
    const fen = await fenNow(page);
    const open = c ? openCarrots(c) : [];
    // (The engine's best move off the open carrots that keeps the battle going, a quiet one (no capture, no check) first.)
    const off = (mv: string) => !mv[4] && goesOn(fen, mv) && !open.includes(mv.slice(2, 4));
    const calm = (mv: string) => new Chess(fen).moves({ verbose: true }).some((m) => m.lan === mv && !m.captured && !m.san.includes("+"));
    await play(page, await engineMove(page, { wait: false, keep: off, prefer: calm }));
  }
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("results");
  expect((await bossNow(page)).powers.carrots).toMatchObject({ boss: 5, over: "won", spin: null });
  expect(await pullSeen.seen()).toEqual({ pull: true });
  expect(await winSeen!.seen()).toEqual({ banner: true });
  await expect(page.locator(".team-result")).toHaveText(/Chub & Chirp won with their fifth carrot\./, { timeout: 30_000 });
  expect(errors).toEqual([]);
});

test("their tile and stage, their figure by the board and the dock's count: whole on a phone (320 px) and a computer (1280 px)", async ({ page }, info) => {
  test.setTimeout(4 * 60_000);
  const phone = info.project.name === "phone";
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  if (phone) await page.setViewportSize({ width: 320, height: 640 });
  // (Their wider box in a phone's bar: below.)
  await page.goto("/?debug&mode=raid");
  const tile = page.getByRole("radiogroup", { name: "Bosses" }).getByRole("radio", { name: "Chub & Chirp", exact: true });
  await expect(tile.locator("canvas.bs-art")).toBeVisible();
  expect((await tile.boundingBox())!.width).toBeGreaterThanOrEqual(44);
  await tile.click();
  await expect(page.locator(".bs-stage .bs-sprite")).toHaveAttribute("data-fx", "hopper");
  await expect(page.locator(".bs-name")).toHaveText("Chub & Chirp");
  await page.waitForTimeout(500);
  const stage = (await page.locator(".bs-spot:not(.bs-mine)").boundingBox())!;
  // (What they draw, read from the canvas's painted pixels: the frame's empty room may hang off the spot since Dec 4, when every boss
  // stands by his body's middle and is drawn smaller rather than slid aside where his drawing is wide; boss-select.spec's layout check.)
  const fig = await page.locator(".bs-sprite").evaluate((c: HTMLCanvasElement) => {
    const { data, width, height } = c.getContext("2d")!.getImageData(0, 0, c.width, c.height);
    let a = width;
    let b = -1;
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) if (data[(y * width + x) * 4 + 3]! > 0) (a = Math.min(a, x)), (b = Math.max(b, x));
    const r = c.getBoundingClientRect();
    const k = r.width / width;
    const turned = getComputedStyle(c).transform.startsWith("matrix(-1");
    const [l, rr] = turned ? [width - 1 - b, width - 1 - a] : [a, b];
    return { x: r.left + l * k, width: (rr - l + 1) * k, box: r.width };
  });
  expect(fig.x).toBeGreaterThanOrEqual(stage.x - 1);
  expect(fig.x + fig.width).toBeLessThanOrEqual(stage.x + stage.width + 1);
  // (Full size: drawn at the stage's one pixel size, 0.8 of a frame pixel per cqi, as every boss up to 70 px tall.)
  // (Nov 11, Eric: bosses bigger on this stage: STAGE_SCALE, capped by the stage's room. At least the old full size, never past the stage.)
  expect(fig.box).toBeGreaterThanOrEqual((84 * 0.8 * stage.width) / 100 - 1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath(`hopper-select-${info.project.name}.png`) });
  // In their battle (the Carrot Patch's switch, for the dock's count): on a phone in the bar's usual box at its left,
  // whole on the screen, never over the board; on a computer by the board's bottom-left corner.
  await page.goto("/?debug&clock=60&boss=hopper&power=carrotpatch&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page);
  const char = page.locator(phone ? ".boss-char.place-bar" : ".boss-char.place-side");
  await expect(char).toBeVisible();
  if (phone) expectSameBoxes((await char.boundingBox())!.width, 58);
  const sprite = (await char.locator("canvas").boundingBox())!;
  const board = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
  const vw = page.viewportSize()!.width;
  expect(sprite.x).toBeGreaterThanOrEqual(0);
  expect(sprite.x + sprite.width).toBeLessThanOrEqual(vw);
  expect(sprite.y).toBeGreaterThanOrEqual(0);
  if (phone) expect((await char.boundingBox())!.y + (await char.boundingBox())!.height).toBeLessThanOrEqual(board.y);
  else expect((await char.boundingBox())!.x + (await char.boundingBox())!.width).toBeLessThanOrEqual(board.x);
  // The cast, then the dock's count: a computer's in the status box beside your move's line and your clock; a phone's at
  // the left of the God King's line under it (the box keeps its room for the words), clear of him.
  // (A quiet first move: passing after it costs him nothing, so the pass guard lets the cast come at once. After a
  // move like 3.d4, passing would lose real material and it waits: docs/decisions/2026-10-18-turn-passing-guard.md.)
  await play(page, (await bossNow(page)).crowdSide === "w" ? "d2d3" : "d7d6");
  await yourMove(page);
  await expect(page.locator(".dk-race")).toHaveCount(1);
  const status = (await page.locator(".boss-dock-status").boundingBox())!;
  const badge = (await page.locator(".dk-race").boundingBox())!;
  const text = (await page.locator(".boss-dock-status .dk-text").boundingBox())!;
  const clock = (await page.locator(".boss-dock-status .dk-clock").boundingBox())!;
  if (phone) {
    const king = (await page.locator(".boss-dock > .gk-unit").boundingBox())!;
    expect(await page.locator(".dk-race").evaluate((e) => e.classList.contains("dk-race-below"))).toBe(true);
    expect(badge.x).toBeGreaterThanOrEqual(status.x - 50);
    expect(badge.x).toBeGreaterThanOrEqual(0);
    expect(badge.x + badge.width).toBeLessThanOrEqual(king.x);
    // (Beside your pawn, which stands just left of him in Boss alone since Oct 28: the count is left of it, over no part of it.)
    const pawn = (await page.locator(".boss-dock > .you-pawn").boundingBox())!;
    expect(badge.x + badge.width).toBeLessThanOrEqual(pawn.x + 1);
    expect(badge.y).toBeGreaterThanOrEqual(status.y + status.height);
    expect(badge.y).toBeGreaterThanOrEqual(king.y - 1);
    expect(badge.y + badge.height).toBeLessThanOrEqual(king.y + king.height + 1);
  } else {
    expect(badge.x).toBeGreaterThanOrEqual(status.x);
    expect(badge.x + badge.width).toBeLessThanOrEqual(text.x + 1);
    expect(badge.y).toBeGreaterThanOrEqual(status.y);
    expect(badge.y + badge.height).toBeLessThanOrEqual(status.y + status.height);
  }
  expect(text.x + text.width).toBeLessThanOrEqual(clock.x + 1);
  expect(clock.x + clock.width).toBeLessThanOrEqual(status.x + status.width);
  expect(text.width).toBeGreaterThanOrEqual(90);
  // ("Your move." whole, on one line.)
  await expect(page.locator(".boss-dock-status .dk-text")).toHaveText(/^Your move\./);
  expect((await page.locator(".boss-dock-status .dk-text strong").first().boundingBox())!.height).toBeLessThanOrEqual(20);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  await page.screenshot({ path: info.outputPath(`hopper-race-${info.project.name}.png`) });
  expect(errors).toEqual([]);
});

test("Chub & Chirp's Turf (?power=turf): his prints and your crowned pawns under the pieces, the count, the hop-around's square, a lit hold and its text", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=hopper&power=turf&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page);
  const crowd: "w" | "b" = (await bossNow(page)).crowdSide;
  // The board: his 32 squares' prints (the test switch's) and your 16 crowned pawns, one layer under everything else on it.
  const layer = page.locator(".board-wrap > svg.hp-turf");
  await expect(layer).toHaveAttribute("data-his", "32");
  await expect(layer).toHaveAttribute("data-yours", "16");
  await expect(layer.locator(".hp-turf-his > g")).toHaveCount(32);
  await expect(layer.locator(".hp-turf-yours > g")).toHaveCount(16);
  const z = await page.evaluate(() => ({ turf: getComputedStyle(document.querySelector(".board-wrap > .hp-turf")!).zIndex, piece: getComputedStyle(document.querySelector(".hb-board piece")!).zIndex }));
  expect(Number(z.turf)).toBeLessThan(Number(z.piece));
  // The count, and his holds greyed with their thresholds (none yet: his turn hasn't begun).
  const count = page.locator(".boss-bar .hp-count");
  await expect(count).toHaveAttribute("data-his", "32");
  await expect(count).toHaveAttribute("data-yours", "16");
  await expect(count).toHaveAttribute("data-open", "16");
  await expect(page.locator(".boss-bar .hp-hold")).toHaveCount(3);
  await expect(page.locator(".boss-bar .hp-hold.on")).toHaveCount(0);
  // A knight's move (a double push would bring the Pawn Bounce first); his hop-around claims a square; Long legs is on for your turn.
  await play(page, crowd === "w" ? "g1f3" : "g8f6");
  await yourMove(page);
  const turf = (await bossNow(page)).powers.turf as { owner: string; hop: { at: number; to: string } };
  expect(turf.hop.at).toBe(1);
  const ix = (sq: string) => sq.charCodeAt(0) - 97 + 8 * (Number(sq[1]) - 1);
  expect(turf.owner[ix(turf.hop.to)]).toBe("b");
  await expect(layer.locator(`.hp-turf-his > g[data-square="${turf.hop.to}"]`)).toHaveCount(1);
  await expect(count).toHaveAttribute("data-his", String([...turf.owner].filter((c) => c === "b").length));
  const legs = page.locator('.boss-bar .hp-hold[data-hold="legs"]');
  await expect(legs).toHaveClass(/\bon\b/);
  // Its tap text: under the bar, over the board, inside the screen, pushing nothing.
  const bar = await page.locator(".boss-bar").boundingBox();
  await legs.click();
  const tip = page.locator(".hp-hold-tip");
  await expect(tip).toContainText("Long legs is on.");
  const t = (await tip.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(t.x).toBeGreaterThanOrEqual(0);
  expect(t.x + t.width).toBeLessThanOrEqual(vp.width);
  expect(t.y).toBeGreaterThanOrEqual(bar!.y + bar!.height - 1);
  expectSameBoxes(await page.locator(".boss-bar").boundingBox(), bar);
  // The count and the pills inside the bar.
  for (const el of [count, page.locator(".boss-bar .hp-holds")]) {
    const b = (await el.boundingBox())!;
    expect(b.x).toBeGreaterThanOrEqual(bar!.x);
    expect(b.x + b.width).toBeLessThanOrEqual(bar!.x + bar!.width + 0.5);
    expect(b.y + b.height).toBeLessThanOrEqual(bar!.y + bar!.height + 0.5);
  }
  expect(errors).toEqual([]);
});

test("Chub & Chirp's bar in a raid's tightest sizes (Dec 22): the counts and his powers whole and clear of his picture, name, level, health bar, the status and the move, at 11 px or more, and nothing moves as the counts change", async ({ page }, info) => {
  test.setTimeout(3 * 60_000);
  await page.goto("/?debug&clock=60&boss=hopper&power=turf&laststand=0");
  await openBossRaid(page);
  await page.getByRole("button", { name: /^Play with bots/ }).click();
  await yourMove(page, { timeout: 120_000 });
  const sizes = info.project.name === "phone" ? [[320, 568], [360, 640], [390, 844]] : [[900, 600], [960, 700], [1024, 700], [1100, 800], [1207, 800]];
  for (const [width, height] of sizes as [number, number][]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(500);
    const [few, most] = await page.evaluate(() => {
      const bar = document.querySelector<HTMLElement>(".boss-bar")!;
      const all = (s: string) => [...bar.querySelectorAll<HTMLElement>(s)];
      // (The words' own boxes: a line of text less the 2 px its font keeps over and under the letters.)
      const box = (e: HTMLElement, words: boolean) => {
        const range = document.createRange();
        range.selectNodeContents(e);
        const r = (words ? range : e).getBoundingClientRect();
        const in_ = words ? 2 : 0;
        return { x: r.left, y: r.top + in_, r: r.right, b: r.bottom - in_ };
      };
      const say = (s: string, text: string) => all(s).forEach((e) => (e.textContent = text));
      say(".boss-move", "Move 100");
      say(".boss-next", "Strikes after this move");
      all(".hp-hold").forEach((e, i) => e.classList.toggle("on", i === 0));
      return ["9", "64"].map((n) => {
        say(".hp-count b", n);
        const parts: Record<string, { x: number; y: number; r: number; b: number }> = {};
        for (const [k, s] of [["name", ".boss-name strong"], ["level", ".lv-text"], ["move", ".boss-move"], ["status", ".boss-next"]] as const) for (const e of all(s)) parts[k] = box(e, true);
        for (const [k, s] of [["health", ".rage-meter"], ["count", ".hp-count-n"], ["power", ".hp-hold"]] as const) all(s).forEach((e, i) => (parts[k + i] = box(e, false)));
        return { bar: box(bar, false), parts, cut: all(".hp-hold, .hp-count-n").some((e) => box(e, true).x < box(e, false).x - 0.5 || box(e, true).r > box(e, false).r + 0.5), font: Math.min(...all(".hp-hold, .hp-count").map((e) => parseFloat(getComputedStyle(e).fontSize))) };
      });
    });
    const at = `${width} x ${height}: ${JSON.stringify(most)}`;
    const keys = Object.keys(most!.parts);
    expect(keys.filter((k) => /count|power/.test(k)), at).toHaveLength(6);
    for (const [i, k] of keys.entries()) {
      const a = most!.parts[k]!;
      // Inside the bar, and right of his picture (his name starts there).
      expect(a.x, `${k} clear of his picture, ${at}`).toBeGreaterThanOrEqual(most!.parts.name!.x - 0.5);
      expect(a.r <= most!.bar.r && a.y >= most!.bar.y && a.b <= most!.bar.b, `${k} inside the bar, ${at}`).toBe(true);
      for (const o of keys.slice(i + 1)) {
        const b = most!.parts[o]!;
        expect(a.r <= b.x + 0.5 || b.r <= a.x + 0.5 || a.b <= b.y + 0.5 || b.b <= a.y + 0.5, `${k} clear of ${o}, ${at}`).toBe(true);
      }
    }
    expect(most!.cut, at).toBe(false);
    expect(most!.font, at).toBeGreaterThanOrEqual(11);
    const moved = (["x", "y", "r", "b"] as const).flatMap((side) => keys.filter((k) => Math.abs(few!.parts[k]![side] - most!.parts[k]![side]) > 0.5).map((k) => `${k}.${side}: ${few!.parts[k]![side]} to ${most!.parts[k]![side]}`));
    expect(moved, `nothing moves as the counts change, ${at}`).toEqual([]);
  }
});

test("the Carrot Patch come and gone, their rage bar stays, empty, and their name and level don't move (Dec 22: they dropped 6 px on a computer)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's bar");
  test.setTimeout(3 * 60_000);
  await page.goto("/?debug&clock=60&boss=hopper&power=carrotpatch&laststand=0");
  await bossAloneFromHome(page);
  const top = () => page.evaluate(() => [".boss-name strong", ".lv-text", ".rage-meter"].map((s) => Math.round(document.querySelector(`.boss-bar ${s}`)?.getBoundingClientRect().top ?? -1)));
  await yourMove(page);
  const before = await top();
  expect(Math.min(...before)).toBeGreaterThan(0);
  // (A quiet first move: the cast comes at the start of their turn.)
  await play(page, (await bossNow(page)).crowdSide === "w" ? "d2d3" : "d7d6");
  await expect.poll(async () => (await bossNow(page))?.powers?.carrots?.squares?.length ?? 0, { timeout: 60_000 }).toBe(5);
  await yourMove(page);
  expect((await bossNow(page)).powers.ults).toBe(1);
  expect(await top()).toEqual(before);
  await expect(page.locator(".boss-bar .rage-meter")).toHaveAttribute("aria-label", "Rage: no more ultimates this battle");
});
