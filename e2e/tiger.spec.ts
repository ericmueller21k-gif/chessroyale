import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_POWERS } from "@chessroyale/core";
import { TIGER_ANIM, hoopStops, hoopsValid } from "@chessroyale/chess";
import { PUMP_OVER, PUMP_OVER_MAX } from "../packages/app/src/characters/side-size.ts";
import { FLY_MS, LAND_MS, POP_MS, landBeats, popReactAt } from "../packages/app/src/tiger-show.ts";
import { test, bossAloneFromHome, createLobbyFromHome, submitMove, expectSameBoxes, matchScreens, watchFrames } from "./helpers.ts";
import { phase, quiet, yourMove } from "./boss-battle.ts";

/**
 * Babur, the circus tiger (id tiger; docs/decisions/2026-10-23-tiger-rules.md and 2026-10-24-tiger-wired.md), played alone, the state
 * read from the game and what the page draws watched every frame:
 * - Balloons: a balloon put on the pump at the start of his turn (on a phone his hop along the bar to it and back, on a computer a limp
 *   balloon tossed from his paw), its stages on the page's clock (`?seedspeed=12`: a stage a second, never a real wait), a landing
 *   (`?balloon=pawn&stage=4`: every balloon a ready pawn, from 1.e4 d5 2.exd5 Qxd5) with its flight and his piece appearing at the
 *   landing's puff, a pop (`?balloon=fakequeen&stage=4`) and his wince.
 * - Hoops (`&power=hoops`): after his move (Oct 24: he keeps his turn): his move on the board, then the HOOPS! banner with nothing
 *   under it, then the cast with a hoop flying to each, then your turn; blocks within ranks 2 to 7, your allowed moves never crossing
 *   their walls, for exactly your next 2 moves; three rings burning, a move through one refused with its words, dying, then out.
 * - Online: a reload mid-hoops draws the rings as they are, without the cast again. The pump's place in the bar at 320; on a computer
 *   (docs/decisions/2026-10-24-babur-desktop-pump.md) as big as the board's balloons, beside him by the board or in a taller bar, at
 *   1280 × 800, 1440 × 900, 1920 × 1080 and 1024 × 768.
 */
const desktop = () => test.info().project.name === "desktop";
const state = (p: Page) =>
  p.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board?.fen as string, history: (m.phase.board?.history ?? []) as string[], boss: m.boss, allowed: (m.boss?.powers?.allowed ?? null) as string[] | null };
  });



/**
 * Your quiet moves until his ready balloon has landed or popped. It nearly always goes at the end of his first turn; while his move has
 * you in check no square passes his rules and it waits on the pump for his next turn (chess tiger.ts endOfTurn), and at Very easy, the
 * default since Dec 23, an early queen check is a move he plays.
 */
async function untilBalloonGoes(page: Page) {
  for (let turn = 1; ; turn++) {
    const s = await state(page);
    await submitMove(page, quiet(s.fen, s.allowed), s.fen);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
    await yourMove(page);
    const now = await state(page);
    if (now.boss.powers.balloonLast) return now;
    expect(new Chess(now.fen).inCheck(), `turn ${turn}: the balloon waits only while you're in check (${now.fen})`).toBe(true);
    expect(turn, "his checks end").toBeLessThan(5);
  }
}

/** Every power event the boss view shows, watched every frame (a moment can come and go between two looks). */
async function watchKinds(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__kinds = [] as string[];
    const look = () => {
      for (const e of w.match?.boss?.powers?.events ?? []) if (!w.__kinds.includes(e.kind)) w.__kinds.push(e.kind);
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
}
const kinds = (page: Page) => page.evaluate(() => (window as any).__kinds as string[]);

type Rec = {
  /** The page's clock (performance.now, as watchFrames' stretches). */
  now: number;
  pump: string | null;
  pumpBox: { x: number; y: number; w: number; h: number } | null;
  bar: { anim: string; translate: string; faces: string; left: number; right: number } | null;
  side: string | null;
  fly: string | null;
  land: string | null;
  /** The landing sprite's frame, as "landPawn:3" (its data-frame), while it's on screen. */
  frame: string | null;
  /** Whether a piece is drawn on the square being watched (window.__tgSquare). */
  piece: boolean | null;
  rings: string[];
  hoops: number;
  cast: boolean;
  limp: boolean;
  /** The HOOPS! banner's band over the board. */
  banner: boolean;
  /** The match's phase, and the squares the board draws a piece on. */
  phase: string;
  pieces: string;
};
/** What the page draws of him, every frame: the pump, his figure, a flight and landing, the rings, the cast. */
async function record(page: Page) {
  await page.evaluate(() => {
    const w = window as any;
    w.__tg = [] as unknown[];
    const look = () => {
      const bar = document.querySelector<HTMLElement>(".boss-bar .boss-char.place-bar");
      const barBox = bar?.getBoundingClientRect();
      const side = document.querySelector<HTMLElement>(".boss-char.place-side");
      const slot = document.querySelector(".tg-pump-slot");
      const pump = document.querySelector(".tg-pump")?.getBoundingClientRect();
      const sq = w.__tgSquare as string | undefined;
      w.__tg.push({
        now: performance.now(),
        pump: slot?.getAttribute("data-anim") ?? null,
        pumpBox: pump && pump.width ? { x: pump.x, y: pump.y, w: pump.width, h: pump.height } : null,
        bar: bar && barBox && barBox.width ? { anim: bar.dataset.anim, translate: bar.style.translate, faces: bar.dataset.faces, left: barBox.left, right: barBox.right } : null,
        side: side && side.getBoundingClientRect().width ? side.dataset.anim : null,
        fly: document.querySelector(".tg-fly")?.getAttribute("data-square") ?? null,
        land: document.querySelector(".tg-land")?.getAttribute("data-square") ?? null,
        frame: document.querySelector(".tg-land canvas")?.getAttribute("data-frame") ?? null,
        piece: sq ? !!document.querySelector(`.hb-board piece[data-square="${sq}"]:not(.fading)`) : null,
        rings: [...document.querySelectorAll(".tg-ring")].map((r) => `${r.getAttribute("data-corner")}:${r.getAttribute("data-state")}`).sort(),
        hoops: document.querySelectorAll(".tg-hoop").length,
        cast: !!document.querySelector(".pm-hoops"),
        limp: !!document.querySelector(".tg-limp"),
        banner: (() => {
          const el = [...document.querySelectorAll(".fight-banner")].find((e) => /HOOPS!/.test(e.textContent ?? ""));
          const box = el?.getBoundingClientRect();
          const band = el?.querySelector(".fb-band")?.getBoundingClientRect();
          return !!box && !!band && Math.min(box.right, band.right) - Math.max(box.left, band.left) > 1;
        })(),
        phase: w.match?.phase?.kind ?? "none",
        // (Only while he has the turn: the one moment it's read, so the other frames stay as light as before.)
        pieces: w.match?.phase?.kind === "boss" ? [...document.querySelectorAll(".hb-board piece[data-square]:not(.fading)")].map((e) => e.getAttribute("data-square")).sort().join(" ") : "",
      });
      if (w.__tg.length > 6000) w.__tg.splice(0, 1000);
      requestAnimationFrame(look);
    };
    // (The first look now, not at the next frame: a reading straight after this has it.)
    look();
    // The pump's animations in the order the app sets them, whatever the frame rate (its 160 ms put once fell between two frames of
    // the sampler above on CI: main run 1235).
    // So are his figure's by the board (a computer) and the limp balloon he tosses.
    w.__tgPump = [] as string[];
    w.__tgSide = [] as string[];
    w.__tgLimp = false;
    const note = (e: Element) => {
      const a = e.getAttribute("data-anim");
      const list = e.matches(".tg-pump-slot") ? w.__tgPump : e.matches(".boss-char.place-side") ? w.__tgSide : null;
      if (a && list && list.at(-1) !== a) list.push(a);
      if (a === "place" && list === w.__tgSide) w.__tgPlaceAt ??= performance.now();
    };
    for (const e of document.querySelectorAll(".tg-pump-slot, .boss-char.place-side")) note(e);
    new MutationObserver((list) => {
      for (const m of list) {
        if (m.type === "attributes") note(m.target as Element);
        for (const n of m.addedNodes)
          if (n instanceof Element) {
            for (const e of [n, ...n.querySelectorAll(".tg-pump-slot, .boss-char.place-side")]) note(e);
            if (n.matches(".tg-limp") || n.querySelector(".tg-limp")) w.__tgLimp = true;
          }
      }
    }).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-anim"] });
  });
}
const recorded = (page: Page) => page.evaluate(() => (window as any).__tg as Rec[]);

/**
 * Expects a short beat of his, `ms` long from `from` (the page's clock), to have been drawn (`seen`). His beats keep to the clock, so a
 * page that draws nothing for a whole beat skips it, as every screen would: missed, it passes only if one stretch with no frame
 * (watchFrames) covers all of it, 50 ms either side. Missed on a page that was drawing, it fails (Dec 13; Dec 22, main's flight).
 */
function expectBeat(stalls: [number, number][], what: string, seen: boolean, from: number, ms: number) {
  const undrawn = stalls.some(([a, z]) => a <= from + 50 && z >= from + ms - 50);
  expect(seen || undrawn, `${what}, ${Math.round(from)} to ${Math.round(from + ms)} (no frame drawn: ${JSON.stringify(stalls)})`).toBe(true);
}
/** The last look with the pump still at `anim`: what comes next starts within a frame of it. */
const lastPump = (rec: Rec[], anim: string) => {
  const last = rec.filter((r) => r.pump === anim).at(-1);
  expect(last, `the pump at ${anim}`).toBeTruthy();
  return last!.now;
};

test("Babur: his move, then the hoops (HOOPS! with nothing under it, the throw), then your turn; the walls for exactly two of your moves: three rings burning, a move through one refused, dying, then out", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&power=hoops");
  await bossAloneFromHome(page);
  await yourMove(page);
  await watchKinds(page);
  await record(page);
  const frames = await watchFrames(page);
  const first = await state(page);
  expect(first.boss.id).toBe("tiger");
  // Your moves until he has cast (the warning as the second turn begins, the cast after his move on his turn after it).
  let before = first;
  for (let i = 0; i < 6; i++) {
    await yourMove(page);
    const s = await state(page);
    if (s.boss.powers.hoops) break;
    before = s;
    await submitMove(page, quiet(s.fen, s.allowed), s.fen);
    await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
  }
  await yourMove(page);
  const cast = await state(page);
  const hoops = cast.boss.powers.hoops;
  expect(hoops).toMatchObject({ left: BOSS_POWERS.hoopsCrowdMoves });
  expect(hoopsValid(hoops.blocks)).toBe(true);
  // He kept his turn: your move, then his, then the hoops.
  expect(cast.history.length).toBe(before.history.length + 2);
  const his0 = cast.history.at(-1)!;
  await expect.poll(() => kinds(page), { timeout: 10_000 }).toContain("hoops");
  // On screen: his move first (his piece on its square before the banner), then HOOPS! up its length with nothing under it, then
  // his cast at the board's corner, a hoop flying to each block, the rings landing one by one, then your turn with all three burning.
  await page.waitForTimeout(400);
  let rec = await recorded(page);
  const fb = rec.findIndex((r) => r.banner);
  expect(fb, "the HOOPS! banner").toBeGreaterThan(-1);
  const lb = rec.length - 1 - [...rec].reverse().findIndex((r) => r.banner);
  const onTo = (r: Rec) => r.pieces.split(" ").includes(his0.slice(2, 4));
  const offFrom = (r: Rec) => !r.pieces.split(" ").includes(his0.slice(0, 2));
  expect(onTo(rec[fb]!) && offFrom(rec[fb]!), `his move ${his0} drawn before the banner`).toBe(true);
  const under = rec.slice(fb, lb + 1).filter((r) => r.hoops > 0 || r.rings.length > 0);
  expect(under, "nothing under the banner").toEqual([]);
  expect(rec[lb]!.now - rec[fb]!.now, "the banner up a boss banner's length").toBeGreaterThan(1500);
  const firstHoop = rec.findIndex((r, i) => i > fb && r.hoops > 0);
  expect(firstHoop, "a hoop thrown after the banner").toBeGreaterThan(lb);
  const play = rec.findIndex((r, i) => i > fb && r.phase === "play");
  expect(play, "then your turn").toBeGreaterThan(firstHoop);
  expect(rec.slice(play).some((r) => r.hoops > 0), "no hoop in flight on your turn").toBe(false);
  expect(rec.some((r) => r.cast), "his cast").toBe(true);
  expect(Math.max(...rec.map((r) => r.hoops)), "a hoop in flight").toBeGreaterThanOrEqual(1);
  expect(rec.find((r) => r.rings.length)!.rings, "the first ring lands alone").toHaveLength(1);
  expect(rec.at(-1)!.rings).toEqual(hoops.blocks.map((c: string) => `${c}:burn`).sort());
  // A move through a ring: refused, the dock says why, nothing moves.
  const blocked = new Chess(cast.fen).moves({ verbose: true }).find((m) => !(cast.allowed ?? []).includes(m.from + m.to) && !m.promotion && hoopStops(m.from + m.to, cast.fen, hoops.blocks));
  if (blocked) {
    const board = (await page.locator(".hb-board").first().boundingBox())!;
    const white = cast.boss.crowdSide === "w";
    const at = (sq: string) => ({ x: board.x + ((white ? sq.charCodeAt(0) - 97 : 104 - sq.charCodeAt(0)) + 0.5) * (board.width / 8), y: board.y + ((white ? 8 - Number(sq[1]) : Number(sq[1]) - 1) + 0.5) * (board.height / 8) });
    await page.mouse.click(at(blocked.from).x, at(blocked.from).y);
    await page.mouse.click(at(blocked.to).x, at(blocked.to).y);
    await expect(page.locator(".refused-note")).toHaveText("A burning hoop is in the way.");
    expect((await state(page)).fen, "nothing moved").toBe(cast.fen);
  }
  // Your first move: none you may play crosses a wall.
  const allowed1 = cast.allowed ?? new Chess(cast.fen).moves({ verbose: true }).map((m) => m.from + m.to + (m.promotion ?? ""));
  for (const m of allowed1) expect(hoopStops(m, cast.fen, hoops.blocks), m).toBe(false);
  const mine = quiet(cast.fen, cast.allowed);
  const c = new Chess(cast.fen);
  c.move({ from: mine.slice(0, 2), to: mine.slice(2, 4) });
  const beforeHis = c.fen();
  await submitMove(page, mine, cast.fen);
  await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
  // Your second: still walled (his move between them too), one move left: the rings dying.
  await yourMove(page);
  const second = await state(page);
  expect(second.boss.powers.hoops).toEqual({ blocks: hoops.blocks, left: 1 });
  const his = second.history[second.history.length - 1]!;
  expect(hoopStops(his, beforeHis, hoops.blocks), his).toBe(false);
  for (const m of second.allowed ?? []) expect(hoopStops(m, second.fen, hoops.blocks), m).toBe(false);
  await expect.poll(async () => (await recorded(page)).at(-1)!.rings, { timeout: 5_000 }).toEqual(hoops.blocks.map((b: string) => `${b}:dying`).sort());
  await submitMove(page, quiet(second.fen, second.allowed), second.fen);
  await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
  // Gone as your second lands: each ring goes out, then none.
  await yourMove(page);
  const after = await state(page);
  expect(after.boss.powers.hoops).toBeNull();
  await expect.poll(() => kinds(page), { timeout: 10_000 }).toContain("hoopsOut");
  rec = await recorded(page);
  const dying = rec.filter((r) => r.rings.some((x) => x.endsWith(":dying"))).at(-1)!;
  expectBeat(await frames.stalls(250), "the rings going out", rec.some((r) => r.rings.length > 0 && r.rings.every((x) => x.endsWith(":out"))), dying.now, TIGER_ANIM.ringOut);
  expect(rec.at(-1)!.rings).toEqual([]);
  expect(errors).toEqual([]);
});

test("Babur: a forced balloon lands at the end of his turn as his pawn: released from the pump, flown to its square, his piece there only from the landing's puff, then his cheer", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=pawn&stage=4");
  await bossAloneFromHome(page);
  await yourMove(page);
  await watchKinds(page);
  const first = await state(page);
  expect(first.boss.id).toBe("tiger");
  // (From 1.e4 d5 2.exd5 Qxd5: a pawn gone from each side, so a pawn of his can land.)
  expect(first.history).toEqual(["e2e4", "d7d5", "e4d5", "d8d5"]);
  expect(first.boss.powers.balloon ?? null).toBeNull();
  // (The square it lands on, watched from the frame its end is in the view.)
  await page.evaluate(() => {
    const w = window as any;
    w.__tgSquare = null;
    const look = () => {
      const l = w.match?.boss?.powers?.balloonLast;
      if (l?.square && !w.__tgSquare) w.__tgSquare = l.square;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await record(page);
  const frames = await watchFrames(page);
  const s = await untilBalloonGoes(page);
  const last = s.boss.powers.balloonLast;
  expect(last).toMatchObject({ outcome: "land", shape: "p" });
  const his = s.boss.crowdSide === "w" ? "b" : "w";
  expect(new Chess(s.fen).get(last.square)).toMatchObject({ type: "p", color: his });
  // (Its gain by this device's engines: measured, the guards on the board as it is.)
  expect(typeof last.gain).toBe("number");
  const before = new Chess(s.fen);
  before.remove(last.square);
  expect(before.isAttacked(last.square, s.boss.crowdSide)).toBe(false);
  expect(new Chess(s.fen).inCheck()).toBe(false);
  expect(s.boss.powers.balloons).toMatchObject({ landed: 1, popped: 0 });
  await expect.poll(() => kinds(page), { timeout: 10_000 }).toContain("balloonLand");
  // On screen: the pump's release, the flight to the square, the landing there, his piece drawn only from the landing's puff.
  await page.waitForTimeout(2600);
  const rec = await recorded(page);
  const stalls = await frames.stalls(250);
  const ready = lastPump(rec, "readyPawn");
  const release = rec.find((r) => r.pump === "releasePawn");
  expectBeat(stalls, "the release", !!release, ready, TIGER_ANIM.pumpRelease);
  const beats = landBeats(release?.now ?? ready);
  const fly = rec.filter((r) => r.fly === last.square);
  const land = rec.filter((r) => r.land === last.square);
  expectBeat(stalls, `the flight (${fly.length} looks)`, fly.length > 3, beats.flyAt, FLY_MS);
  expectBeat(stalls, `the landing (${land.length} looks)`, land.length > 3, beats.landAt, LAND_MS);
  expect(fly.every((r) => r.piece === false), "no piece on the square while the balloon flies").toBe(true);
  const landAt = land[0]?.now ?? beats.landAt;
  // (Its frames, not the clock: the first look at a landing can trail it, and the puff starts 470 ms in, frame 6. Frames 0 to 5 are the
  // drift and the touch-down: no piece then.)
  expect(
    land.filter((r) => r.frame !== null && Number(r.frame.split(":")[1]) <= 5).every((r) => r.piece === false),
    `none as it drifts down (first seen at ${land[0]?.frame})`,
  ).toBe(true);
  expectBeat(stalls, "his piece under the puff", land.some((r) => r.piece), beats.poofAt, beats.reactAt - beats.poofAt);
  expect(rec.at(-1)!.piece, "his piece there").toBe(true);
  // (Before his move shows, nothing of it: the square stays empty from the moment the end is in the view.)
  expect(rec.filter((r) => r.piece !== null && r.now < landAt).every((r) => r.piece === false)).toBe(true);
  // His cheer where he stands (the bar on a phone, by the board on a computer).
  expectBeat(stalls, "his cheer", rec.some((r) => (desktop() ? r.side : r.bar?.anim) === "cheer"), beats.reactAt, TIGER_ANIM.cheer);
  expect(rec.at(-1)!.pump, "the nozzle bare after").toBe("bare");
  expect(errors).toEqual([]);
});

test("Babur: a fake queen pops on the pump at the end of his turn, and he winces", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=fakequeen&stage=4");
  await bossAloneFromHome(page);
  await yourMove(page);
  await record(page);
  const frames = await watchFrames(page);
  const s = await untilBalloonGoes(page);
  expect(s.boss.powers.balloonLast).toMatchObject({ outcome: "pop", shape: "q" });
  expect(s.boss.powers.balloons).toMatchObject({ landed: 0, popped: 1 });
  await page.waitForTimeout(1600);
  const rec = await recorded(page);
  const stalls = await frames.stalls(250);
  const ready = lastPump(rec, "readyQueen");
  const pop = rec.find((r) => r.pump === "pop4Queen");
  expectBeat(stalls, "the pop", !!pop, ready, POP_MS);
  expect(rec.some((r) => r.fly || r.land), "nothing flies").toBe(false);
  expectBeat(stalls, "his wince", rec.some((r) => (desktop() ? r.side : r.bar?.anim) === "wince"), popReactAt(pop?.now ?? ready), TIGER_ANIM.wince);
  expect(rec.at(-1)!.pump).toBe("bare");
  expect(errors).toEqual([]);
});

test("Babur: a balloon put on the pump at the start of his turn (a phone: his hop along the bar and back; a computer: a limp balloon tossed from his paw), then its stages from the page's clock", async ({ page }) => {
  test.setTimeout(120_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (The page's clock 12 times faster, as the stage is 12 s: a stage a second.)
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&seedspeed=12");
  await bossAloneFromHome(page);
  await yourMove(page);
  await record(page);
  const frames = await watchFrames(page);
  await watchKinds(page);
  expect((await recorded(page)).at(-1)!.pump, "the nozzle bare before his first turn").toBe("bare");
  const first = await state(page);
  await submitMove(page, quiet(first.fen, first.allowed), first.fen);
  await expect.poll(() => kinds(page), { timeout: 30_000 }).toContain("place");
  // (Until the pump's balloon is ready (its stages a second each on the 12× clock) and, on a phone, he's home on the bar again:
  // what the 7 s wait was for.)
  await expect
    .poll(async () => {
      const r = await recorded(page);
      return r.some((x) => /^ready/.test(x.pump ?? "")) && (desktop() || r.at(-1)!.bar?.translate === "");
    }, { timeout: 30_000 })
    .toBe(true);
  const rec = await recorded(page);
  const b = (await state(page)).boss.powers.balloon;
  expect(b, "a balloon on the nozzle").toBeTruthy();
  const piece = ({ p: "Pawn", n: "Knight", b: "Bishop", r: "Rook", q: "Queen" } as Record<string, string>)[b.shape]!;
  if (desktop()) {
    const seen = (await page.evaluate(() => ({ side: (window as any).__tgSide, limp: (window as any).__tgLimp, placeAt: (window as any).__tgPlaceAt }))) as { side: string[]; limp: boolean; placeAt: number };
    expect(seen.side, "his place where he stands").toContain("place");
    // (Its flight, LIMP_FLY_MS in components/Tiger.tsx: 380 ms from his paw's touch.)
    expectBeat(await frames.stalls(250), "the limp balloon tossed to the pump", seen.limp, seen.placeAt + TIGER_ANIM.placeTouchAt, 380);
    expect(rec.every((r) => !r.bar)).toBe(true);
  } else {
    const trip = rec.filter((r) => r.bar && r.bar.translate);
    expect(rec.some((r) => r.bar?.anim === "hopTrip"), "his hop").toBe(true);
    expect(trip.length, "carried along the bar").toBeGreaterThan(5);
    // (Facing the pump on his way there and at it, home on his way back: his figure faces the way he goes, kits.ts placeFacing.)
    const pumpRight = rec.find((r) => r.pumpBox)!.pumpBox!.x > trip[0]!.bar!.left;
    expect(trip.filter((r) => r.bar!.anim === "place").every((r) => r.bar!.faces === (pumpRight ? "right" : "left")), "facing the pump").toBe(true);
    // At the pump: beside it, inside the screen; home again after.
    const at = trip.filter((r) => r.bar!.anim === "place");
    expect(at.length, "his place beside the pump").toBeGreaterThan(3);
    const pumpX = rec.find((r) => r.pumpBox)!.pumpBox!.x;
    for (const r of at) {
      expect(r.bar!.right, "beside the pump").toBeGreaterThan(pumpX - 30);
      expect(r.bar!.right).toBeLessThanOrEqual(page.viewportSize()!.width + 1);
    }
    expect(rec.at(-1)!.bar!.translate, "home again").toBe("");
  }
  // The pump: bare until the put, then the limp balloon, then each stage stepping up on the clock, then ready, bobbing.
  const anims = [...new Set((await page.evaluate(() => (window as any).__tgPump)) as string[])];
  const i = (a: string) => anims.indexOf(a);
  expect(i(`put${piece}`), JSON.stringify(anims)).toBeGreaterThan(i("bare"));
  expect(i(`grow2${piece}`), JSON.stringify(anims)).toBeGreaterThan(i(`put${piece}`));
  expect(i(`grow3${piece}`), JSON.stringify(anims)).toBeGreaterThan(i(`grow2${piece}`));
  expect(i(`grow4${piece}`), JSON.stringify(anims)).toBeGreaterThan(i(`grow3${piece}`));
  expect(i(`ready${piece}`), JSON.stringify(anims)).toBeGreaterThan(i(`grow4${piece}`));
  expect(errors).toEqual([]);
});

/**
 * Babur's pump on a computer stands in front of him (Eric, Nov 7: "slightly overlapping … like just 10 pixels even is enough"): its drawn
 * right edge (column 33 of 34) over his drawn left edge (column 4 of his 76) by PUMP_OVER px, up to PUMP_OVER_MAX of its drawn width, and
 * drawn over him (its layer above his).
 */
async function inFrontOfHim(page: Page, pump: { x: number; width: number }, at: string) {
  const fig = (await page.locator(".boss-char.place-side .boss-char-sprite").boundingBox())!;
  const s = pump.width / 34;
  const over = pump.x + 33 * s - (fig.x + (4 * fig.width) / 76);
  expect(over, `${at}: over his left edge by ${PUMP_OVER} px or more`).toBeGreaterThanOrEqual(PUMP_OVER - 1);
  expect(over, `${at}: by at most ${PUMP_OVER_MAX} of its width`).toBeLessThanOrEqual(PUMP_OVER + PUMP_OVER_MAX * 32 * s + 1);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector(".boss-side > .tg-side-pump")!).zIndex), `${at}: drawn over him`).toBe("1");
}

test("Babur's pump at 320 in the bar's free room, at its right end, clear of the status; at 1280 beside him by the board, the bar's room left empty; nothing sideways", async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const [w, h] = desktop() ? [1280, 800] : [320, 640];
  await page.setViewportSize({ width: w, height: h });
  // (A queen put on at stage 3, the page's clock 12 times faster: not due as his turn's work is asked for, so it stays, and is ready
  // a couple of seconds into your turn: the tallest balloon.)
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=queen&stage=3&seedspeed=12");
  await bossAloneFromHome(page);
  await yourMove(page);
  const first = await state(page);
  await submitMove(page, quiet(first.fen, first.allowed), first.fen);
  await yourMove(page);
  await expect(page.locator(".tg-pump-slot")).toHaveAttribute("data-anim", "readyQueen", { timeout: 10_000 });
  const pump = (await page.locator(".tg-pump").boundingBox())!;
  const bar = (await page.locator(".boss-bar").boundingBox())!;
  const room = (await page.locator(".boss-prop").boundingBox())!;
  const status = (await page.locator(".boss-next").boundingBox())!;
  if (desktop()) {
    // A computer's (docs/decisions/2026-10-24-babur-desktop-pump.md): in front of his figure, on the board's bottom, over his left edge; none in the bar.
    await expect(page.locator(".tg-pump-slot")).toHaveAttribute("data-place", "side");
    await expect(page.locator(".boss-bar .tg-pump")).toHaveCount(0);
    const feet = (await page.locator(".boss-char.place-side").boundingBox())!;
    await inFrontOfHim(page, pump, "1280");
    expect(Math.abs(pump.y + pump.height - (feet.y + feet.height)), "on his baseline, by the board's bottom").toBeLessThan(1.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    expect(errors).toEqual([]);
    return;
  }
  expect(pump.x).toBeGreaterThanOrEqual(room.x - 1);
  expect(pump.x + pump.width).toBeLessThanOrEqual(room.x + room.width + 1);
  expect(pump.y + pump.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
  expect(pump.y, "inside the bar").toBeGreaterThanOrEqual(bar.y);
  // Clear of the status: its balloon's top under it on a phone, left of it on a computer. (The pump's box may reach up beside the status:
  // its frame has empty rows above the balloon, and the phone's pump is 2x: docs/decisions/2026-10-24-babur-bigger.md.)
  expect(
    (await pumpBalloonTop(page)) >= status.y + status.height || pump.x + pump.width <= status.x,
    "the balloon's top clears the status",
  ).toBe(true);
  expect(room.x + room.width - (pump.x + pump.width), "a phone's at the room's right end").toBeLessThan(6);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
  expect(errors).toEqual([]);
});

test("Babur online: a reload mid-hoops draws the rings as they are, without the cast again", async ({ page }) => {
  test.skip(!desktop(), "one run is enough: a computer");
  test.setTimeout(6 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&pace=quick&mode=raid&boss=tiger&power=hoops&clock=60&laststand=0");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /^Start with 1 player$/ }).click();
  for (let i = 0; i < 6; i++) {
    await yourMove(page);
    const s = await state(page);
    if (s.boss.powers.hoops) break;
    await submitMove(page, quiet(s.fen, s.allowed), s.fen);
    await expect.poll(() => page.evaluate(() => (window as any).match.phase.kind !== "play" || !!(window as any).match.boss?.powers?.hoops), { timeout: 60_000 }).toBe(true);
  }
  await yourMove(page);
  const hoops = (await state(page)).boss.powers.hoops;
  expect(hoops).toMatchObject({ left: 2 });
  await page.reload();
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await record(page);
  // (Then the match's screens in, as a player's board comes back: their code loads after the page does, and the phase above comes first.)
  await matchScreens(page);
  await page.waitForTimeout(2000);
  const rec = await recorded(page);
  expect(rec.every((r) => !r.cast && r.hoops === 0), "no cast again").toBe(true);
  expect(rec.at(-1)!.rings).toEqual(hoops.blocks.map((b: string) => `${b}:burn`).sort());
  expect(errors).toEqual([]);
});

// The pump on a phone (docs/decisions/2026-10-24-babur-bigger.md): 2x (68 × 72) in the bar's room at its right end, inside the bar, its
// balloon's top under the status (the phone's one bar, 99 px: the room is 72 px tall under the status).
test("Babur's pump on a phone at 390 × 844 and 428 × 777: 68 × 72 at the room's right end, inside the bar, its balloon's top under the status", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [w, h] of [
    [390, 844],
    [428, 777],
  ] as const) {
    await page.setViewportSize({ width: w, height: h });
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=queen&stage=3&seedspeed=12");
    await bossAloneFromHome(page);
    await yourMove(page);
    const first = await state(page);
    await submitMove(page, quiet(first.fen, first.allowed), first.fen);
    await yourMove(page);
    await expect(page.locator(".tg-pump-slot")).toHaveAttribute("data-anim", "readyQueen", { timeout: 10_000 });
    const pump = (await page.locator(".tg-pump").boundingBox())!;
    const bar = (await page.locator(".boss-bar").boundingBox())!;
    const room = (await page.locator(".boss-prop").boundingBox())!;
    const status = (await page.locator(".boss-next").boundingBox())!;
    expectSameBoxes(pump.width, 68, `${w} wide: the pump's width`);
    expectSameBoxes(pump.height, 72, `${w} wide: the pump's height`);
    expect(pump.y + pump.height, `${w} wide: inside the bar`).toBeLessThanOrEqual(bar.y + bar.height + 1);
    expect(pump.y, `${w} wide: inside the bar, top`).toBeGreaterThanOrEqual(bar.y);
    expect(room.x + room.width - (pump.x + pump.width), `${w} wide: at the room's right end`).toBeLessThan(6);
    expect(await pumpBalloonTop(page), `${w} wide: the balloon's top under the status`).toBeGreaterThanOrEqual(status.y + status.height);
  }
  expect(errors).toEqual([]);
});

test("Babur's balloon on the board is as tall as a queen piece on its square: its flight drawn within 10% of the piece's height", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(150_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=queen&stage=4");
  await bossAloneFromHome(page);
  await yourMove(page);
  // A queen piece on the board, drawn: its art's own height (the queen's silhouette, by its alpha) on its square.
  const queenH = await page.evaluate(async () => {
    const piece = document.querySelector<HTMLElement>(".hb-board piece.queen.white");
    const url = piece && getComputedStyle(piece).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
    if (!piece || !url) return 0;
    const img = new Image();
    img.src = url;
    await img.decode();
    const cv = document.createElement("canvas");
    cv.width = img.naturalWidth;
    cv.height = img.naturalHeight;
    const g = cv.getContext("2d")!;
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, cv.width, cv.height).data;
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < cv.height; y++)
      for (let x = 0; x < cv.width; x++)
        if (d[(y * cv.width + x) * 4 + 3]! > 8) {
          if (top < 0) top = y;
          bottom = y;
        }
    return ((bottom - top + 1) / cv.height) * piece.getBoundingClientRect().height;
  });
  expect(queenH, "a queen piece on the board").toBeGreaterThan(0);
  // (The flight is about half a second: its height kept by the page itself, from the first frame it's drawn.)
  await page.evaluate(() => {
    const look = () => {
      const height = document.querySelector(".tg-fly canvas")?.getBoundingClientRect().height;
      if (height) (window as any).__flyH = height;
      else requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await untilBalloonGoes(page);
  const flyH = () => page.evaluate(() => ((window as any).__flyH as number | undefined) ?? 0);
  await expect.poll(flyH, { timeout: 10_000 }).toBeGreaterThan(0);
  // The balloon's art is 20 rows tall (the stage-4 queen, tiger-bar.ts BALLOON_SHAPES) in its 32-row frame, drawn at the frame's scale.
  const balloonH = ((await flyH()) / 32) * 20;
  expect(Math.abs(balloonH - queenH) / queenH, `a balloon ${balloonH.toFixed(1)} px, a queen ${queenH.toFixed(1)} px`).toBeLessThan(0.1);
  expect(errors).toEqual([]);
});

// The pump on a computer (Eric, Oct 24: "the piece needs to be blown up the same size as it is on the board"; docs/decisions/
// 2026-10-24-babur-desktop-pump.md): a stage-4 queen on it as tall as the board's queen piece, beside his figure by the board where
// there's room (1100 px and up, the leaderboard short as in Boss alone), else in a taller bar (from 900 to 1099 px he's drawn at 1x by
// the window's edge); clear of the board, the eval bar, the leaderboard and the status, inside the window; a landing flies from it.
test("Babur's pump on a computer at 1280 × 800, 1440 × 900, 1920 × 1080 and 1024 × 768: a stage-4 queen as tall as the board's queen, beside him or in a taller bar, clear of everything, and a landing flies from it", async ({ page }) => {
  test.skip(!desktop(), "a computer's layout");
  test.setTimeout(300_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const [w, h, place] of [
    [1280, 800, "side"],
    [1440, 900, "side"],
    [1920, 1080, "side"],
    // (From 900 px with a mouse, his own column since Dec 8: beside him there too.)
    [1024, 768, "side"],
  ] as const) {
    const at = `${w} × ${h}`;
    await page.setViewportSize({ width: w, height: h });
    // (A queen put on at stage 3, the page's clock 12 times faster: ready a couple of seconds into your turn; it lands as his next turn ends.)
    await page.goto("/?debug&pace=quick&clock=60&laststand=0&brain=stockfish&boss=tiger&balloon=queen&stage=3&seedspeed=12");
    await bossAloneFromHome(page);
    await yourMove(page);
    const queenH = await queenPieceHeight(page);
    expect(queenH, `${at}: a queen piece on the board`).toBeGreaterThan(0);
    const first = await state(page);
    await submitMove(page, quiet(first.fen, first.allowed), first.fen);
    await yourMove(page);
    await expect(page.locator(".tg-pump-slot")).toHaveAttribute("data-anim", "readyQueen", { timeout: 10_000 });
    await expect(page.locator(".tg-pump-slot"), `${at}: its place`).toHaveAttribute("data-place", place);
    // The size: the stage-4 queen's 20 rows of the pump's 36, drawn at the pump's scale, within 10% of the queen piece.
    const pump = (await page.locator(".tg-pump").boundingBox())!;
    const balloonH = (pump.height / 36) * 20;
    expect(Math.abs(balloonH - queenH) / queenH, `${at}: a balloon ${balloonH.toFixed(1)} px, a queen ${queenH.toFixed(1)} px`).toBeLessThan(0.1);
    expect(pump.width / 34, `${at}: pixels square`).toBeCloseTo(pump.height / 36, 2);
    // The place: inside the window, over none of the board, the eval bar, the leaderboard or the status.
    expect(pump.x, `${at}: inside the window`).toBeGreaterThanOrEqual(0);
    expect(pump.y).toBeGreaterThanOrEqual(0);
    expect(pump.x + pump.width).toBeLessThanOrEqual(w);
    expect(pump.y + pump.height).toBeLessThanOrEqual(h);
    const clear = await page.evaluate((p) => {
      const hit: string[] = [];
      for (const sel of [".hb-board", ".board-wrap", ".eval-bar", ".tower-side", ".mini-tower", ".under-board", ".mv-side", ".boss-dock-status", ".boss-next"])
        for (const e of document.querySelectorAll(sel)) {
          const r = e.getBoundingClientRect();
          if (r.width && r.height && r.left < p.x + p.width && p.x < r.right && r.top < p.y + p.height && p.y < r.bottom) hit.push(sel);
        }
      return hit;
    }, pump);
    expect(clear, `${at}: over nothing`).toEqual([]);
    if (place === "side") {
      // (His baseline: his box's bottom, where his feet are, by the board's bottom; the board's row can be a few px taller than the board.)
      const feet = (await page.locator(".boss-char.place-side").boundingBox())!;
      const board = (await page.locator(".hb-board").boundingBox())!;
      await inFrontOfHim(page, pump, at);
      expect(Math.abs(pump.y + pump.height - (feet.y + feet.height)), `${at}: on his baseline`).toBeLessThan(1.5);
      expect(Math.abs(pump.y + pump.height - (board.y + board.height)), `${at}: by the board's bottom`).toBeLessThan(6);
      await expect(page.locator(".boss-bar .tg-pump")).toHaveCount(0);
      // His place and his pump's measured while his toss turns him to it (`.bc-flip`) are those at rest (Nov 17: a screen drawn
      // mid-toss stood him 13 px over at 1440 × 900, and from the next turn the pump was in the taller bar).
      const placed = () => page.evaluate(() => [(document.querySelector(".arena") as HTMLElement).style.getPropertyValue("--side-d"), document.querySelector(".tg-side-pump")?.getAttribute("style")]);
      const frames = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const atRest = await placed();
      for (const turned of [true, false]) {
        await page.evaluate((t) => {
          document.querySelector(".boss-char.place-side")!.classList.toggle("bc-flip", t);
          dispatchEvent(new Event("resize"));
        }, turned);
        await frames();
        expect(await placed(), `${at}: measured ${turned ? "mid-toss" : "at rest again"}`).toEqual(atRest);
      }
    } else {
      const bar = (await page.locator(".boss-bar").boundingBox())!;
      expect(pump.y, `${at}: inside the bar`).toBeGreaterThanOrEqual(bar.y);
      expect(pump.y + pump.height).toBeLessThanOrEqual(bar.y + bar.height + 1);
    }
    expect(await page.evaluate(() => document.documentElement.scrollHeight - innerHeight), `${at}: no scrolling`).toBeLessThanOrEqual(0);
    // A landing (at the end of a turn of his, as your next begins: his next, or a later one if no square passed): the flight starts at
    // the pump's knot, where the release leaves it, and comes down on its square. (Watched every frame from before it can start.)
    await page.evaluate(() => {
      const wd = window as any;
      wd.__fly = [] as unknown[];
      wd.__landed = null;
      wd.__flyFrom = null;
      const look = () => {
        // (The flight's start as it declares it: its frame's rest box, in layout px, moved by --dx and --dy of its own size. Its sizes and
        // place as computed, in fractions of a px: offsetWidth and offsetLeft round to whole px, and --dx is several frames, so half a
        // px rounded came to 4.6 px off at 1024 × 768, Dec 8.)
        const el = document.querySelector<HTMLElement>(".tg-fly");
        if (el && !wd.__flyFrom) {
          const parent = (el.offsetParent as HTMLElement).getBoundingClientRect();
          const cs = getComputedStyle(el);
          const w = parseFloat(cs.width);
          const h = parseFloat(cs.height);
          wd.__flyFrom = { x: parent.left + parseFloat(cs.left) + (16 / 32) * w + Number(cs.getPropertyValue("--dx")) * w, y: parent.top + parseFloat(cs.top) + (22 / 32) * h + Number(cs.getPropertyValue("--dy")) * h };
        }
        const fly = document.querySelector(".tg-fly canvas")?.getBoundingClientRect();
        const pump = document.querySelector(".tg-pump")?.getBoundingClientRect();
        if (fly && fly.width) wd.__fly.push({ fly: { x: fly.x, y: fly.y, w: fly.width, h: fly.height }, pump: pump && pump.width ? { x: pump.x, y: pump.y, w: pump.width } : null, square: document.querySelector(".tg-fly")?.getAttribute("data-square") });
        wd.__landed = document.querySelector(".tg-land")?.getAttribute("data-square") ?? null;
        if (!wd.__landed) requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    for (let i = 0; i < 3; i++) {
      const st = await state(page);
      await submitMove(page, quiet(st.fen, st.allowed), st.fen);
      await expect.poll(() => phase(page), { timeout: 10_000 }).not.toBe("play");
      await yourMove(page);
      const landed = await page.waitForFunction(() => !!(window as any).__landed, null, { timeout: 4000, polling: 20 }).then(
        () => true,
        () => false,
      );
      if (landed) break;
    }
    const fly = (await page.evaluate(() => (window as any).__fly)) as { fly: { x: number; y: number; w: number; h: number }; pump: { x: number; y: number; w: number } | null; square: string }[];
    expect(fly.length, `${at}: the flight`).toBeGreaterThan(3);
    // (The fly sprite's knot is at 16, 22 of its 32; the pump's release knot at 11, 21 of its 34 wide frame.)
    const knot = (f: (typeof fly)[number]) => ({ x: f.fly.x + (16 / 32) * f.fly.w, y: f.fly.y + (22 / 32) * f.fly.h });
    const from = fly[0]!.pump ?? { x: pump.x, y: pump.y, w: pump.width };
    const s = from.w / 34;
    const release = { x: from.x + 11 * s, y: from.y + 21 * s };
    const end = knot(fly.at(-1)!);
    const dist = Math.hypot(end.x - release.x, end.y - release.y);
    const declared = (await page.evaluate(() => (window as any).__flyFrom)) as { x: number; y: number };
    // (The start as the flight declares it, not its first sampled frame: the flight mounts on a timer at its time, 20 to 35 ms late on a
    // quiet machine, and a loaded runner's first sample can come most of the way along; the fallback start is hundreds of px off.)
    expect(Math.hypot(declared.x - release.x, declared.y - release.y), `${at}: it starts at the pump's release knot (${dist.toFixed(0)} px of flight)`).toBeLessThan(4);
    const square = await page.evaluate(() => (window as any).__landed as string);
    expect(fly.at(-1)!.square, `${at}: to its square`).toBe(square);
  }
  expect(errors).toEqual([]);
});

/** The screen y (CSS px) of the top of the pump's balloon: its first drawn row, from the pump's own pixels. */
async function pumpBalloonTop(page: Page): Promise<number> {
  return page.evaluate(() => {
    const cv = document.querySelector<HTMLCanvasElement>(".tg-pump")!;
    const r = cv.getBoundingClientRect();
    const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
    for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]! > 0) return r.top + (y * r.height) / cv.height;
    return r.bottom;
  });
}

/** The board's queen piece's drawn height (CSS px): the queen's art by its alpha, drawn 400 px tall for a fine measure. */
async function queenPieceHeight(page: Page): Promise<number> {
  return page.evaluate(async () => {
    const piece = document.querySelector<HTMLElement>(".hb-board piece.queen.white");
    const url = piece && getComputedStyle(piece).backgroundImage.match(/url\("?(.*?)"?\)/)?.[1];
    if (!piece || !url) return 0;
    const img = new Image();
    img.src = url;
    await img.decode();
    const n = 400;
    const cv = document.createElement("canvas");
    cv.width = n;
    cv.height = n;
    const g = cv.getContext("2d")!;
    g.drawImage(img, 0, 0, n, n);
    const d = g.getImageData(0, 0, n, n).data;
    let top = -1;
    let bottom = -1;
    for (let y = 0; y < n; y++)
      for (let x = 0; x < n; x++)
        if (d[(y * n + x) * 4 + 3]! > 8) {
          if (top < 0) top = y;
          bottom = y;
        }
    return ((bottom - top + 1) / n) * piece.getBoundingClientRect().height;
  });
}
