import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { BOSS_POWERS, SAWYER_LOOKS } from "@chessroyale/core";
import { SAW_SWAP_TEST_CHECK, SAW_SWAP_TEST_MOVES, applyMove, chooseCut, fenAfter, fenAtPly, sawSwapFen } from "@chessroyale/chess";
import { BOARD_SEL, inText, test, watchFor, bossAloneFromHome, readsProfile } from "./helpers.ts";
import { SAWYER_LINES } from "../packages/app/src/characters/sawyer.ts";
import { TIPS } from "../packages/app/src/power-tips.ts";
import { engineMove, goesOn, phase, play, powers, squareAt, tap, yourMove } from "./boss-battle.ts";
import { REFUSED, REFUSED_MS, REFUSED_OTHER, SAW_SWAP_LINE, THROUGH } from "../packages/app/src/refused.ts";

/**
 * Sawyer, the raccoon with a saw, played alone on a phone and a computer with real taps: his first move a pawn's and
 * the split once there's room for another pawn of his (SPLIT PAWN!, he leaps onto the pawn, it cracks and morphs into
 * two small whole pawns that land and grow to a pawn's size, or with SAWYER_LOOKS.split "halves" the two halves come
 * apart and stay drawn as halves), your move's knock first, the board saw (?power=boardsaw: BOARD SAW!, he saws up the middle, the board jolts and splits
 * with a gap; no moves or move dots across it), a saw cut (SAW CUT!, the groove on its edge, no move across it), the
 * cut taped over and healing away and the halves rejoining (the admins' trigger), his sounds through the mute switch; and his Saw Swap
 * (?power=sawswap: your check on his king on his half, SAW SWAP!, the grooves, the blocks sliding past each other, then his move).
 */
const soundsHeard = (p: Page) => p.evaluate(() => ((window as any).__soundLog ?? []) as string[]);

/** A quiet move for his knock: no capture, no promotion, no castling (its knock is "castle"). */
const knockQuiet = (mv: string, fen: string) => new Chess(fen).moves({ verbose: true }).some((m) => m.lan === mv && !m.captured && !m.promotion && !/[kq]/.test(m.flags));
/**
 * engineMove's options here, once it's your move (a minute): the crowd's moves ranked as the judge ranks them (his cuts' limits kept),
 * within a tenth of the best's expected score (such a move never walks into a quick mate, which ended the battle early now and then,
 * Oct 15), never one that ends the battle (mate or stalemate: these tests need it to go on, and the engine's best moves mated him before
 * his split now and then, docs/decisions/2026-10-16-flaky-e2e-batch-3.md): `want`'s first, else the best quiet one, else the best.
 * `quiet`: a quiet move whatever (the knock test).
 */
const fine = (want: string[] = [], quiet = false) => ({
  wait: { timeout: 60_000 },
  keep: (mv: string, fen: string) => goesOn(fen, mv),
  within: 0.1,
  want,
  prefer: knockQuiet,
  ...(quiet ? { only: knockQuiet } : {}),
});
const file = (sq: string) => sq.charCodeAt(0) - 97;
const crossesMiddle = (m: string) => file(m.slice(0, 2)) <= 3 !== file(m.slice(2, 4)) <= 3;
/** How opaque a canvas over the board is at a point between two squares' middles (`k` of the way from a to b). */
const coveredBetween = (page: Page, a: string, b: string, canvas: string, k = 0.5) =>
  Promise.all([squareAt(page, a), squareAt(page, b)]).then(([qa, qb]) =>
    page
      .locator(canvas)
      .first()
      .evaluate((c: HTMLCanvasElement, [x, y]) => {
        const r = c.getBoundingClientRect();
        return c.getContext("2d")!.getImageData(Math.floor(((x! - r.left) / r.width) * c.width), Math.floor(((y! - r.top) / r.height) * c.height), 1, 1).data[3];
      }, [qa.x + (qb.x - qa.x) * k, qa.y + (qb.y - qa.y) * k]),
  );
/** The move dots on screen now, as squares (from their boxes). */
async function dotSquares(page: Page): Promise<string[]> {
  const board = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
  const boxes = await page.locator(`${BOARD_SEL.square}.move-dest`).evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }));
  return boxes.map(([x, y]) => `${"abcdefgh"[Math.floor(((x! - board.x) / board.width) * 8)]}${8 - Math.floor(((y! - board.y) / board.height) * 8)}`);
}

/** The split in the air (the morph's small whole pawns, two at once; or a half), and how the board draws the pair after. */
const morph = SAWYER_LOOKS.split === "morph";
const inAir = morph ? "piece.sw-mini:not(.saw-half-l):not(.saw-half-r) + piece.sw-mini:not(.saw-half-l):not(.saw-half-r)" : "piece.sw-half";
const pairLook = morph ? (SAWYER_LOOKS.settle === "small" ? "small" : null) : "halves";

test("Sawyer: his first move a pawn's, then the split (two small whole pawns that grow; or halves) once there's room; your move's knock; his saw cuts", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (`?power=split`: a few real moves in, one of his pawns already taken (SPLIT_TEST_MOVES), so his first move splits. As the
  // game came, the split waited for room and then for his next pawn move, both up to his brain: main run 1199, Nov 10, took
  // his pawn on move 16 and saw no pawn move of his by move 21. The wait for room is the unit tests'.)
  await page.goto("/?debug&clock=60&boss=sawyer&laststand=0&power=split");
  await bossAloneFromHome(page);
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  expect(await page.evaluate(() => (window as any).match.boss.name)).toBe("Sawyer");

  // Move 1, after a real think: your move's knock is the first sound heard. His reply is a pawn move, and the split.
  await yourMove(page, { timeout: 60_000 });
  await page.waitForTimeout(2500);
  await page.evaluate(() => ((window as any).__soundLog = []));
  const before = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  const split = await watchFor(page, {
    banner: { selector: ".fight-banner.power-cut", text: /SPLIT PAWN!/ },
    boy: { selector: ".pm-split .sw-boy" },
    saw: { selector: '.sw-layer[data-split="saw"]' },
    crack: { selector: ".sw-layer .sw-crack" },
    apart: { selector: `.sw-layer[data-split="apart"] ${inAir}` },
    // (Or, in a first battle with the split, its power tip in his place (power-tips.ts, Nov 24).)
    line:{ selector: ".bc-bubble", text: inText([...SAWYER_LINES.split!, TIPS.find((t) => t.boss === "sawyer" && t.power === "split")!.lines[0]!.text]) },
  });
  // (A quiet move: its knock is the plain move's.)
  await play(page, await engineMove(page, fine(["g1f3", "b1c3", "g8f6", "b8c6", "h2h3", "h7h6"], true)), { timeout: 60_000 });
  await expect.poll(async () => (await soundsHeard(page)).map((s) => s.split(":")[0]), { timeout: 10_000 }).toContain("move");
  expect((await soundsHeard(page))[0]!.split(":")[0]).toBe("move");
  await yourMove(page, { timeout: 60_000 });
  const boss = await page.evaluate(() => (window as any).match.boss);
  const mine = boss.crowdSide === "w" ? "b" : "w";
  const mid = new Chess(before);
  mid.move({ from: boss.board.history.at(-2).slice(0, 2), to: boss.board.history.at(-2).slice(2, 4), promotion: "q" });
  expect(mid.get(boss.board.history.at(-1).slice(0, 2) as never)).toMatchObject({ type: "p", color: mine });

  const sp = boss.powers.split;
  expect(sp.square, "the split came").toBeTruthy();
  expect(await split.seen()).toEqual({ banner: true, boy: true, saw: true, crack: true, apart: true, line: true });
  // The new pawn beside his pawn, both his. The morph's "grow": drawn as ordinary pawns (nothing marked or clipped);
  // kept small: both marked small; halves: each drawn as its half (the one away from its partner).
  expect(sp.square[1]).toBe(sp.pawn[1]);
  expect(Math.abs(file(sp.square) - file(sp.pawn))).toBe(1);
  const pieces = new Chess(boss.board.fen);
  for (const h of sp.halves) expect(pieces.get(h.square)).toMatchObject({ type: "p", color: mine });
  const halves = await page.evaluate((pieces) => [...document.querySelectorAll<HTMLElement>(`${pieces}.saw-half-l, ${pieces}.saw-half-r`)].map((e) => `${e.dataset.square}:${e.classList.contains("saw-half-l") ? "l" : "r"}`).sort(), BOARD_SEL.piece);
  const small = await page.evaluate((pieces) => [...document.querySelectorAll<HTMLElement>(`${pieces}.saw-small`)].map((e) => e.dataset.square as string).sort(), BOARD_SEL.piece);
  const w = boss.crowdSide === "w";
  expect(halves).toEqual(pairLook === "halves" ? sp.halves.map((h: { square: string; side: string }) => `${h.square}:${(h.side === "a") === w ? "l" : "r"}`).sort() : []);
  expect(small).toEqual(pairLook === "small" ? sp.halves.map((h: { square: string }) => h.square).sort() : []);
  if (pairLook === "halves") {
    const clip = await page.locator(`${BOARD_SEL.piece}.saw-half-l, ${BOARD_SEL.piece}.saw-half-r`).first().evaluate((e) => getComputedStyle(e).clipPath);
    expect(clip).toContain("50%");
  }
  // (Never a ninth pawn: the engine plays every position.)
  expect([...boss.board.fen.split(" ")[0]].filter((c) => c === (mine === "w" ? "P" : "p")).length).toBeLessThanOrEqual(8);

  // His first saw cut (crowd turn BOSS_POWERS.sawFirst; a turn later when no edge fits): nothing crosses it, and its groove
  // is on its edge. Quiet moves until then.
  let cut: { a: string; b: string } | null = null;
  for (let i = 0; i < BOSS_POWERS.sawFirst + 3 && !cut; i++) {
    const p = await powers(page);
    if (p.cut) {
      cut = p.cut;
      await expect(page.locator(`.sw-cut[data-cut="${p.cut.a}-${p.cut.b}"]`)).toHaveCount(1);
      await expect.poll(() => coveredBetween(page, p.cut.a, p.cut.b, ".sw-cut-board", 0.47), { timeout: 5000 }).toBeGreaterThan(0);
      expect(await coveredBetween(page, p.cut.a, p.cut.b, ".sw-cut-board", 0)).toBe(0);
      for (const m of p.allowed ?? []) expect([`${p.cut.a}${p.cut.b}`, `${p.cut.b}${p.cut.a}`]).not.toContain(m);
    } else {
      await play(page, await engineMove(page, fine()), { timeout: 60_000 });
      await yourMove(page, { timeout: 60_000 });
    }
  }
  expect(cut, "his first saw cut came").not.toBeNull();
  expect(errors).toEqual([]);
});

test("Sawyer's board saw (?power=boardsaw): he saws up the middle, the board splits with a gap, nothing crosses it; the cut waits out the quiet around it; his sounds through mute", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(6 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("brc.muted", "1"));
  await page.goto("/?debug&clock=60&boss=sawyer&power=boardsaw&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  await page.evaluate(() => ((window as any).__soundLog = []));
  await play(page, await engineMove(page, fine(["g1f3", "b1c3", "g8f6", "b8c6"])), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  // The test switch warned of it as the 2nd turn began; it comes as the 3rd begins.
  expect((await powers(page)).warned).toBe(true);
  const saw = await watchFor(page, {
    banner: { selector: ".fight-banner.power-cut", text: /BOARD SAW!/ },
    run: { selector: '.sw-layer[data-boardsaw="run"] .sw-boy' },
    groove: { selector: '.sw-gap[data-state="run"]' },
    part: { selector: '.sw-gap[data-state="part"]' },
    jolt: { selector: ".board-area.pw-crash" },
    line: { selector: ".bc-bubble", text: inText(SAWYER_LINES.ultimate!) },
  });
  await play(page, await engineMove(page, fine(["b1c3", "g1f3", "h2h3", "b8c6", "g8f6", "h7h6"])), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect(await saw.seen()).toEqual({ banner: true, run: true, groove: true, part: true, jolt: true, line: true });
  const p3 = await powers(page);
  expect(p3.boardSaw).toEqual({ at: 3, until: 7 });
  await expect(page.locator('.sw-gap[data-state="gap"]')).toBeVisible();
  // The gap sits on the line between the d and e files, the board's whole height.
  const gap = (await page.locator(".sw-gap").boundingBox())!;
  const board = (await page.locator(BOARD_SEL.squares).first().boundingBox())!;
  expect(Math.abs(gap.x + gap.width / 2 - (board.x + board.width / 2))).toBeLessThanOrEqual(1.5);
  expect(gap.height).toBeGreaterThan(board.height - 2);
  // (Eric, Nov 20: the square highlights go under it, "the green color on the tile should be behind the cut": the last move's tint at
  // z-index 0, the gap at 1, the pieces at 2, in the one stacking context.)
  const z = await page.evaluate(() => {
    const zi = (s: string) => {
      const e = document.querySelector(s);
      return e ? getComputedStyle(e).zIndex : null;
    };
    return { last: zi(".hb square.last-move"), gap: zi(".board-wrap > .sw-gap"), piece: zi(".hb piece") };
  });
  expect(z).toEqual({ last: "0", gap: "1", piece: "2" });
  if (process.env.STILLS) await page.locator(".board-wrap").first().screenshot({ path: `${process.env.STILLS}/sawyer-gap-over-highlight-${test.info().project.name}.png` });
  // Nothing crosses it: not in the allowed moves, no move dots across it. When it stops none of the crowd's legal moves
  // (his move gave check and every answer stays on its half: "Check! Shield the king." on CI, Oct 18) there are no
  // allowed moves (null: every legal move is); likewise when it would stop them all (a limit never leaves none).
  const fen3 = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  const legal3 = new Chess(fen3).moves({ verbose: true }).map((m) => m.from + m.to);
  if (p3.allowed) {
    expect(p3.allowed.length).toBeGreaterThan(0);
    for (const m of p3.allowed) expect(crossesMiddle(m)).toBe(false);
  } else expect([0, legal3.length], fen3).toContain(legal3.filter(crossesMiddle).length);
  // (A piece with moves both across and not: its dots stay on its half. Now and then the position has none.)
  const across = new Chess(fen3).moves({ verbose: true }).find((m) => crossesMiddle(m.from + m.to) && (p3.allowed ?? []).some((a: string) => a.startsWith(m.from)));
  if (across) {
    await tap(page, across.from);
    await expect(page.locator(`${BOARD_SEL.square}.move-dest`).first()).toBeVisible();
    // (The selection under the gap too; the move dots stay over it.)
    expect(await page.locator(`${BOARD_SEL.square}.selected`).first().evaluate((e) => getComputedStyle(e).zIndex)).toBe("0");
    expect(await page.locator(`${BOARD_SEL.square}.move-dest`).first().evaluate((e) => getComputedStyle(e).zIndex)).toBe("2");
    for (const sq of await dotSquares(page)) expect(file(sq) <= 3, `${across.from} → ${sq}`).toBe(file(across.from) <= 3);
    await tap(page, across.from);
  }
  // The cut due on the 3rd turn waits out the quiet around the saw (Eric, Dec 13: nothing the turn before an ultimate, while it lasts
  // or the turn after): none through the saw (turns 3 to 7) and the turn after (8). Then it comes on the first turn with an edge for it
  // (between two squares of the crowd's half, crossed by one of its legal moves: chooseCut), the 9th, unless his move left none (a
  // check answered only diagonally, by a knight or outside the crowd's half: "Your king's in check!" at move 4 on CI, Oct 18).
  // Then it waits a turn more.
  expect(p3.cut ?? null).toBeNull();
  const cutSeen = await watchFor(page, { banner: { selector: ".fight-banner.power-cut", text: /SAW CUT!/ }, caster: { selector: '.pm-cut .pm-caster, .screen:has(.pm-cut) .boss-char.place-side[data-anim="sawDown"]' } });
  const crowd = await page.evaluate(() => (window as any).match.boss.crowdSide as "w" | "b");
  for (;;) {
    await play(page, await engineMove(page, fine(["h2h3", "a2a3", "h7h6", "a7a6"])), { timeout: 60_000 });
    await yourMove(page, { timeout: 60_000 });
    const now = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, p: (window as any).match.boss.powers }));
    // (Whether there's an edge for it, not which: the seed only picks among them.)
    const quiet = now.p.turn <= p3.boardSaw.until + 1;
    if (!quiet && chooseCut(now.fen, crowd, 0, now.p.turn)) {
      expect(now.p.cut).toMatchObject({ at: now.p.turn, until: now.p.turn + BOSS_POWERS.sawTurns - 1 });
      break;
    }
    expect(now.p.cut ?? null, `turn ${now.p.turn}: ${quiet ? "the quiet around the saw" : `no edge for a cut in ${now.fen}`}`).toBeNull();
    expect(now.p.turn, "a cut within three turns of the quiet's end").toBeLessThan(11);
  }
  expect(await cutSeen.seen()).toEqual({ banner: true, caster: true });
  // His sounds came, and through the mute switch, silent.
  const heard = (await soundsHeard(page)).filter((x) => x.startsWith("sawyer"));
  expect(heard.map((x) => x.split(":")[0])).toEqual(expect.arrayContaining(["sawyerHop", "sawyerRev", "sawyerBigSaw", "sawyerCut"]));
  for (const x of heard) expect(x).toMatch(/:muted$/);
  expect(errors).toEqual([]);
});

/** Your profile says you're an admin (as /api/me does for an email in ADMIN_EMAILS). */
async function asAdmin(page: Page) {
  await page.route("**/api/me*", async (route) => {
    if (!readsProfile(route.request())) return route.continue();
    const res = await route.fetch();
    const body = await res.json().catch(() => null);
    await route.fulfill({ response: res, json: body ? { ...body, admin: true } : body });
  });
}

test("Sawyer's board saw on Maia (Eric, Oct 17): his moves never cross it while it's up; a move of yours across it stays put and the dock says why", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // (An admin: the boss on Maia, no guard, as Eric played him, and the brain's debug line to read.)
  await asAdmin(page);
  await page.addInitScript(() => localStorage.setItem("brc.muted", "1"));
  await page.goto("/?debug&clock=60&boss=sawyer&power=boardsaw&laststand=0");
  await bossAloneFromHome(page);
  // The test switch: warned as the 2nd turn begins, the saw as the 3rd, up to the 7th; it's gone as the 8th begins.
  await play(page, await engineMove(page, fine(["g1f3", "b1c3", "g8f6", "b8c6"])), { timeout: 60_000 });
  await play(page, await engineMove(page, fine(["b1c3", "g1f3", "h2h3", "b8c6", "g8f6", "h7h6"])), { timeout: 60_000 });
  let before: string | null = null;
  let tried = false;
  const brains: string[] = [];
  for (let turn = 3; turn <= 8; turn++) {
    await yourMove(page, { timeout: 60_000 });
    const now = await page.evaluate(() => {
      const m = (window as any).match;
      return { fen: m.phase.board.fen as string, lastMove: m.boss.lastMove as { move: string; through?: string } | null, powers: m.boss.powers, brain: (m.brainLine as string | null) ?? "" };
    });
    if (before) {
      // His reply from `before`, under the saw: never across it, unless every move he had crossed it (then the dock
      // says so).
      const his = now.lastMove!.move;
      brains.push(now.brain);
      if (crossesMiddle(his)) {
        expect(new Chess(before).moves({ verbose: true }).every((m) => crossesMiddle(m.from + m.to)), `${his} from ${before}`).toBe(true);
        expect(now.lastMove!.through).toBe("boardsaw");
        await expect(page.locator(".boss-dock .through-note")).toHaveText(THROUGH.boardsaw);
      } else expect(now.lastMove!.through, `${his} from ${before}`).toBeUndefined();
    }
    if (turn === 8) {
      expect(now.powers.boardSaw ?? null).toBeNull();
      break;
    }
    expect(now.powers.boardSaw).toEqual({ at: 3, until: 7 });
    if (!tried) {
      // A move of yours across the saw (legal in chess): tapped, it stays put, and the dock says why for a moment.
      const across = new Chess(now.fen).moves({ verbose: true }).find((m) => crossesMiddle(m.from + m.to) && !m.promotion);
      if (across) {
        await tap(page, across.from);
        await tap(page, across.to);
        await expect(page.locator(".boss-dock .refused-note")).toHaveText("The board saw blocks that move.");
        expect(await phase(page)).toBe("play");
        expect(await page.evaluate(() => (window as any).match.phase.board.fen)).toBe(now.fen);
        // Every one of these lines is whole in the dock's two lines (its box clamps and hides the rest), at this size
        // and on narrow phones (112 px of room at 320), measured in the real font and box, each in its own element.
        const lines = [...[...Object.values(REFUSED), REFUSED_OTHER].map((l) => ["refused-note", l]), ...Object.values(THROUGH).map((l) => ["through-note", l])];
        const cut = () =>
          page.evaluate((all) => {
            // (A stand-in for the line, as the dock's only child, as Play.tsx draws it; the dock's own put back after.)
            const dk = document.querySelector(".boss-dock .dk-text")!;
            const kids = [...dk.childNodes];
            const probe = document.createElement("span");
            dk.replaceChildren(probe);
            const out = all.filter(([cls, l]) => {
              probe.className = cls!;
              probe.textContent = l!;
              return probe.scrollHeight > probe.clientHeight + 1;
            });
            dk.replaceChildren(...kids);
            return out.map(([, l]) => l);
          }, lines);
        expect(await cut()).toEqual([]);
        if (test.info().project.name === "phone") {
          const size = page.viewportSize()!;
          for (const width of [360, 320]) {
            await page.setViewportSize({ width, height: 664 });
            await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
            expect(await cut(), `${width} px`).toEqual([]);
          }
          await page.setViewportSize(size);
        }
        // Then "Your move." again.
        await expect(page.locator(".boss-dock .dk-text")).toContainText("Your move.", { timeout: 5_000 });
        tried = true;
      }
    }
    const mine = await engineMove(page, fine(["h2h3", "a2a3", "h7h6", "a7a6", "g2g3", "b2b3", "g7g6", "b7b6"]));
    expect(crossesMiddle(mine)).toBe(false);
    const after = new Chess(now.fen);
    after.move({ from: mine.slice(0, 2), to: mine.slice(2, 4), promotion: mine[4] ?? "q" });
    before = after.fen();
    await play(page, mine, { timeout: 60_000 });
  }
  // Five replies of his under the saw, at least one of them Maia's own (the path Eric met: Maia, no guard).
  expect(brains.length).toBe(5);
  expect(brains.filter((l) => /Maia \d+ · no guard · Maia's/.test(l)).length, brains.join(" | ")).toBeGreaterThanOrEqual(1);
  expect(tried).toBe(true);
  expect(errors).toEqual([]);
});

/** Eric's position (Oct 17), the move before his Nh5-f6+: then the boss's only move is Qd8xf6, across the board saw. */
const ERIC_BEFORE = "3qk2r/1q4Q1/1p1p4/3PpP1N/4PP2/8/1p3K2/7R w - - 0 35";
/** A position with the colors swapped and the board turned top to bottom (the files, so the saw, stay put), and its moves. */
const mirror = (fen: string) => {
  const [rows, side, ...rest] = fen.split(" ");
  const swap = (c: string) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase());
  return [rows!.split("/").reverse().map((r) => [...r].map(swap).join("")).join("/"), side === "w" ? "b" : "w", ...rest].join(" ");
};
const mirrorMove = (m: string) => m[0]! + (9 - Number(m[1])) + m[2]! + (9 - Number(m[3])) + m.slice(4);

test("Sawyer's board saw lifted for his only move (Eric's position, Oct 17): Qxf6 across it, and the dock says so through your whole turn, whole at 320 px", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(5 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && /boss move refused/.test(m.text()) && errors.push(m.text()));
  await page.addInitScript(() => localStorage.setItem("brc.muted", "1"));
  await page.goto("/?debug&clock=60&boss=sawyer&power=boardsaw&laststand=0");
  await bossAloneFromHome(page);
  // The test switch: the saw from the 3rd turn to the 7th.
  await play(page, await engineMove(page, fine(["g1f3", "b1c3", "g8f6", "b8c6"])), { timeout: 60_000 });
  await play(page, await engineMove(page, fine(["b1c3", "g1f3", "h2h3", "b8c6", "g8f6", "h7h6"])), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect((await powers(page)).boardSaw).toEqual({ at: 3, until: 7 });
  // On the phone, a narrow one from here on (the dock's text has 112 px at 320).
  if (test.info().project.name === "phone") {
    await page.setViewportSize({ width: 320, height: 664 });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  }
  // (First the turn's own searches on the old position: the round's plan reads the board again after its search, so
  // a position changed under it would mix the two, which play never does: a move waits for the plan.)
  await page.evaluate(() => {
    const w = window as any;
    w.__planned = false;
    void Promise.resolve(w.match.runner.planning).then(() => (w.__planned = true), () => (w.__planned = "failed"));
  });
  await expect.poll(() => page.evaluate(() => (window as any).__planned), { timeout: 30_000 }).toBe(true);
  // Eric's position on the runner and the screen's board, as the unit test sets it (r.boards.set, r.state): his split
  // done, no cut. You White, as Eric was; when this battle made you Black, the same position with the colors swapped.
  const white = (await page.evaluate(() => (window as any).match.boss.crowdSide)) === "w";
  const mv = (m: string) => (white ? m : mirrorMove(m));
  const before = white ? ERIC_BEFORE : mirror(ERIC_BEFORE);
  await page.evaluate((fen) => {
    const m = (window as any).match;
    const r = m.runner;
    const id = r.state.boards[0];
    const b = r.boards.get(id);
    const ply = b.history.length;
    const bases = [...(b.bases ?? []).filter((x: { ply: number }) => x.ply !== ply), { ply, fen }];
    r.boards.set(id, { ...b, fen, bases, lastMove: null });
    const boss = r.state.boss;
    r.state = { ...r.state, boss: { ...boss, powers: { ...boss.powers, split: { turn: 2, pawn: null, square: null, halves: [] }, cut: null } } };
    m.phase = { ...m.phase, board: { ...m.phase.board, fen, bases, lastMove: null } };
    m.emit();
  }, before);
  // Your Qxb7 across the saw (the "glitch"): it stays put, and the dock says why.
  await tap(page, mv("g7b7").slice(0, 2));
  await tap(page, mv("g7b7").slice(2, 4));
  await expect(page.locator(".boss-dock .refused-note")).toHaveText(REFUSED.boardsaw);
  await expect(page.locator(".boss-dock .dk-text")).toContainText("Your move.", { timeout: 5_000 });
  // Every frame from here to your next move: the phase, the board, the dock's line, and whether it's whole.
  await page.evaluate(() => {
    const w = window as any;
    w.__dock = [];
    const step = () => {
      const note = document.querySelector<HTMLElement>(".boss-dock .through-note");
      w.__dock.push({ t: Date.now(), kind: w.match.phase.kind, fen: w.match.phase.board?.fen ?? "", text: document.querySelector(".boss-dock .dk-text")?.textContent ?? "", whole: note ? note.scrollHeight <= note.clientHeight + 1 : null });
      if (!w.__dockDone) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  // Nf6+: his only move is Qxf6, across the saw (the limit lifts for it).
  await play(page, mv("h5f6"), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  const his = await page.evaluate(() => (window as any).match.boss.lastMove as { move: string; through?: string });
  expect(his).toMatchObject({ move: mv("d8f6"), through: "boardsaw" });
  const after = new Chess(before);
  for (const m of [mv("h5f6"), mv("d8f6")]) after.move({ from: m.slice(0, 2), to: m.slice(2, 4) });
  const rows = after.fen().split(" ")[0]!;
  expect((await page.evaluate(() => (window as any).match.phase.board.fen as string)).split(" ")[0]).toBe(rows);
  // Your turn: the line stays (past a refusal's few seconds too), then your move, picked and tapped.
  await page.waitForTimeout(REFUSED_MS + 1000);
  const mine = await engineMove(page, fine());
  await play(page, mine, { timeout: 60_000 });
  const frames = (await page.evaluate(() => {
    const w = window as any;
    w.__dockDone = true;
    return w.__dock;
  })) as { t: number; kind: string; fen: string; text: string; whole: boolean | null }[];
  const turn = frames.filter((f) => f.kind === "play" && f.fen.split(" ")[0] === rows);
  expect(turn.length).toBeGreaterThan(0);
  expect(turn.at(-1)!.t - turn[0]!.t).toBeGreaterThan(REFUSED_MS + 1000);
  // (Only the line in the dock, whole in its two lines, on every frame of the turn.)
  expect([...new Set(turn.map((f) => `${f.text} · ${f.whole}`))]).toEqual([`${THROUGH.boardsaw} · true`]);
  // (And those frames are the whole turn, one run from the boss's move showing to your move going in.)
  const first = frames.indexOf(turn[0]!);
  const last = frames.indexOf(turn.at(-1)!);
  expect(frames[first - 1]?.kind).toBe("boss");
  expect(frames.slice(first, last + 1).every((f) => f.kind === "play")).toBe(true);
  expect(frames[last + 1]?.kind ?? "none").not.toBe("play");
  expect(errors).toEqual([]);
});

test("Sawyer: the board saw from the admins' trigger, a cut taped over and healing, the halves rejoining", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(8 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await asAdmin(page);
  await page.goto("/?debug&clock=60&boss=sawyer&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const btn = page.locator(".ult-test");
  await btn.click();
  await expect(btn).toHaveAccessibleName("Ultimate next turn (testing)");
  const both = await watchFor(page, { split: { selector: ".fight-banner.power-cut", text: /SPLIT PAWN!/ }, saw: { selector: ".fight-banner.power-cut", text: /BOARD SAW!/ } });
  await play(page, await engineMove(page, fine(["g1f3", "b1c3"])), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  // No split beside it (Eric, Dec 13: nothing the turn before an ultimate, while it lasts or the turn after).
  expect(await both.seen()).toEqual({ split: false, saw: true });
  expect((await powers(page)).split?.square ?? null).toBeNull();
  expect((await powers(page)).boardSaw).toEqual({ at: 2, until: 6 });
  // Under way while the halves are apart (no other can come meanwhile); the meter empty and held.
  await expect(btn).toHaveAccessibleName("Ultimate under way (testing)");
  await expect(btn).toBeDisabled();
  expect((await powers(page)).rage).toBe(1);

  // Turns 3 to 6: the saw goes on, and no cut beside it.
  for (let turn = 3; turn <= 6; turn++) {
    await play(page, await engineMove(page, fine(["h2h3", "a2a3", "h3h4", "a3a4"])), { timeout: 60_000 });
    await yourMove(page, { timeout: 60_000 });
    expect((await powers(page)).cut ?? null, `turn ${turn}`).toBeNull();
  }
  // Turn 7: the board saw is over: the halves close up and rejoin.
  expect((await powers(page)).boardSaw).toEqual({ at: 2, until: 6 });
  const close = await watchFor(page, { close: { selector: '.sw-gap[data-state="close"]' } });
  await play(page, await engineMove(page, fine(["a3a4", "h3h4", "a4a5", "h4h5"])), { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect((await powers(page)).boardSaw ?? null).toBeNull();
  expect((await close.seen()).close).toBe(true);
  await expect.poll(() => page.locator(".sw-gap").count(), { timeout: 5000 }).toBe(0);
  // Moves across the middle are back.
  const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  const allowed = (await powers(page)).allowed ?? new Chess(fen).moves({ verbose: true }).map((m) => m.from + m.to);
  expect(allowed.some(crossesMiddle)).toBe(new Chess(fen).moves({ verbose: true }).some((m) => crossesMiddle(m.from + m.to)));
  // The turn after the saw is quiet too: no cut.
  expect((await powers(page)).cut ?? null).toBeNull();

  // The cut after the quiet, on the first turn with an edge for it (the 8th, unless his move left none: chooseCut): raw, then taped
  // (stage 1), more tape (stage 2), then healing away.
  const crowd = await page.evaluate(() => (window as any).match.boss.crowdSide as "w" | "b");
  let cut: { a: string; b: string; at: number; until: number } | null = null;
  while (!cut) {
    await play(page, await engineMove(page, fine(["a4a5", "h4h5", "b2b3", "g2g3"])), { timeout: 60_000 });
    await yourMove(page, { timeout: 60_000 });
    const now = await page.evaluate(() => ({ fen: (window as any).match.phase.board.fen as string, p: (window as any).match.boss.powers }));
    // (Whether there's an edge for it, not which: the seed only picks among them.)
    if (chooseCut(now.fen, crowd, 0, now.p.turn)) {
      expect(now.p.cut).toMatchObject({ at: now.p.turn, until: now.p.turn + BOSS_POWERS.sawTurns - 1 });
      cut = now.p.cut;
    } else {
      expect(now.p.cut ?? null, `turn ${now.p.turn}: no edge for a cut in ${now.fen}`).toBeNull();
      expect(now.p.turn, "a cut within three turns of the quiet's end").toBeLessThan(10);
    }
  }
  for (const stage of [0, 1, 2]) {
    await expect(page.locator(`.sw-cut[data-cut="${cut.a}-${cut.b}"][data-stage="${stage}"]`)).toHaveCount(1);
    await expect.poll(() => coveredBetween(page, cut!.a, cut!.b, ".sw-cut-board", 0.47), { timeout: 5000 }).toBeGreaterThan(0);
    await play(page, await engineMove(page, fine(["a2a3", "h2h3", "a3a4", "h3h4"])), { timeout: 60_000 });
    await yourMove(page, { timeout: 60_000 });
  }
  // Three turns on: the cut is gone; its tape has faded away.
  expect((await powers(page)).cut ?? null).toBeNull();
  await expect(page.locator(".sw-cut")).toHaveCount(0);
  await expect.poll(() => page.locator(".sw-cut-board").count(), { timeout: 5000 }).toBe(0);
  expect(errors).toEqual([]);
});

test("Sawyer's Saw Swap (?power=sawswap, Eric, Nov 20): your check on his king on his half; he saws the board, swaps its two blocks out of check, then moves", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("brc.muted", "1"));
  await page.goto("/?debug&clock=60&boss=sawyer&power=sawswap&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  // (The switch's position, the crowd to move: Bb5+ checks his king on e8, and the swap takes it to a8.)
  const start = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  expect(start.split(" ")[0]).toBe(fenAfter([...SAW_SWAP_TEST_MOVES.w]).split(" ")[0]);
  const swapped = sawSwapFen(applyMove(start, SAW_SWAP_TEST_CHECK.w), "b")!;
  const swap = await watchFor(page, {
    banner: { selector: ".fight-banner", text: /SAW SWAP!/ },
    cross: { selector: ".sw-gap.sw-cross" },
    down: { selector: ".sw-gap.sw-down" },
    slide: { selector: '.pm-sawswap[data-swap="slide"] .sw-slab.sw-lifted' },
    line: { selector: ".bc-bubble", text: inText(SAWYER_LINES.sawSwap!) },
  });
  await play(page, SAW_SWAP_TEST_CHECK.w, { timeout: 60_000 });
  await yourMove(page, { timeout: 60_000 });
  expect(await swap.seen()).toEqual({ banner: true, cross: true, down: true, slide: true, line: true });
  expect((await powers(page)).sawSwap).toEqual({ at: 1, king: ["e8", "a8"] });
  // He moved after it, from the swapped position (a base at the check's ply: the history keeps every move).
  const board = await page.evaluate(() => {
    const b = (window as any).match.boss.board;
    return { history: b.history as string[], bases: b.bases, fen: b.fen as string };
  });
  expect(board.history.at(-2)).toBe(SAW_SWAP_TEST_CHECK.w);
  expect(fenAtPly(board.history, board.history.length - 1, board.bases)).toBe(swapped);
  // Every piece on screen where the game has it: his king on a8, the bishop that checked carried to f5 with its block.
  const drawn = await page.evaluate(() =>
    Object.fromEntries([...document.querySelectorAll(".hb-board > piece")].filter((e) => !e.classList.contains("fading")).map((e) => [(e as HTMLElement).dataset.square, e.className])),
  );
  const game = new Chess(board.fen);
  const want: Record<string, string> = {};
  for (const row of game.board()) for (const pc of row) if (pc) want[pc.square] = `${pc.color === "w" ? "white" : "black"} ${{ p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" }[pc.type]}`;
  expect(Object.keys(drawn).sort()).toEqual(Object.keys(want).sort());
  for (const [sq, name] of Object.entries(want)) for (const c of name.split(" ")) expect(drawn[sq], sq).toContain(c);
  expect(want.a8).toBe("black king");
  expect(want.f5).toBe("white bishop");
  // The dock says so through your turn, whole on a narrow phone (320 px: no "…"); nothing of the moment is left on the board.
  await expect(page.getByText(SAW_SWAP_LINE)).toBeVisible();
  await page.setViewportSize({ width: 320, height: 664 });
  const note = page.locator(".boss-dock .through-note");
  await expect(note).toHaveText(SAW_SWAP_LINE);
  await expect.poll(() => note.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);
  await expect(page.locator(".sw-slab, .sw-hole, .sw-gap")).toHaveCount(0);
  expect(errors).toEqual([]);
});

/**
 * Here because it showed here (Oct 15: "ExitStatus" page errors now and then in this spec's errors check): Stockfish 19
 * ends its process on a position it refuses, and in a browser that exit was thrown into the page. The game's engine
 * never sends such a position (stockfishRefuses), and a worker's error, whatever its cause, stays in the worker.
 */
test("Stockfish: a position it refuses is never sent, and a worker's exit never reaches the page as an error; the engine answers on", async ({ page }) => {
  test.skip(test.info().project.name !== "phone", "one run is enough: a phone");
  test.setTimeout(3 * 60_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/?debug&clock=60&boss=sawyer&laststand=0");
  await bossAloneFromHome(page);
  await yourMove(page, { timeout: 60_000 });
  const NINE_PAWNS = "4k3/8/8/8/8/P7/PPPPPPPP/4K3 w - - 0 1";
  const ask = (fen: string | null) =>
    page.evaluate((fen) => {
      const m = (window as any).match;
      (window as any).__answer = null;
      void m.engines[0].topMoves(fen ?? m.phase.board.fen, 1).then((t: unknown) => ((window as any).__answer = t));
    }, fen);
  const answer = () => page.evaluate(() => (window as any).__answer);
  // The game's engine doesn't send it: no lines, as for a position with no moves.
  await ask(NINE_PAWNS);
  await expect.poll(answer, { timeout: 30_000 }).toEqual([]);
  // Sent to its worker anyway (around the engine's check, in its turn), Stockfish refuses it and ends its process: its
  // error stays in the worker.
  await page.evaluate((fen) => {
    const e = (window as any).match.engines[0];
    void e.serial(async () => {
      e.transport.send(`position fen ${fen}`);
      e.transport.send("isready");
      await new Promise((r) => setTimeout(r, 1500));
    });
  }, NINE_PAWNS);
  // The engine answers on, for the position on the board.
  await ask(null);
  await expect.poll(async () => ((await answer()) as unknown[] | null)?.length ?? 0, { timeout: 30_000 }).toBe(1);
  expect(errors).toEqual([]);
});

