import { expect, type Page } from "@playwright/test";
import { BOARD_SEL, engineTop, named, soloFromHome, submitMove, test, bossAloneFromHome, pickMode } from "./helpers.ts";
import { phase } from "./boss-battle.ts";

/** page.evaluate that shrugs off a dropped execution context (seen under heavy load while the page carries on). */
async function safely<T>(f: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await f();
  } catch (e) {
    if (/Execution context was destroyed/.test(String(e))) return fallback;
    throw e;
  }
}

/** Plays as a strong human (the engine's move, or a planned bot pick if the engine is slow) until the results. */
async function playToResults(page: Page, seen: Set<string>, minutes: number) {
  const stopAt = Date.now() + minutes * 60_000;
  while (Date.now() < stopAt) {
    const p = await phase(page);
    seen.add(p);
    if (p === "results") return;
    if (p === "play") {
      // Boss battle: call the King every move (he plays when more than half the crowd calls; against the Hidden Boss he
      // never comes, and each try spends a charge).
      await safely(() => page.evaluate(() => (window as any).match.phase.kind === "play" && (window as any).match.boss && (window as any).match.callKing()), undefined);
      // The engine's move, searched in the page and polled for (engineTop: no evaluate held open over a search), or a
      // planned bot pick if the engine is slow.
      const pick = await engineTop(page, "judged", 12_000).catch(() => null);
      const fallback = await safely(() => page.evaluate(() => {
        const r = (window as any).match.runner;
        return (r ? [...(r.planned?.values() ?? [])][0] : null) as string | null;
      }), null);
      await safely(() => submitMove(page, pick?.top[0]?.move ?? fallback, pick?.fen), undefined);
    }
    if (p === "boss") {
      const k = await safely(() => page.evaluate(() => ((window as any).match.phase.boss?.justKilled ? "bossKill" : (window as any).match.phase.thinking ? "bossThinking" : "bossMove")), "none");
      seen.add(k);
    }
    // (The Hidden Boss's phase 2, after the Crowd's final won solo: resign your board, then leave; the result comes.)
    if (p === "simul") await safely(() => page.evaluate(() => ((window as any).match.resign(), (window as any).match.resign())), undefined);
    await page.waitForTimeout(250);
  }
}

test("pre-game votes: the cards vote too; the winners set how moves are picked (the rework's first vote, C2) and the clock", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&mode=crowd&augments=1");
  await soloFromHome(page);
  await expect(page.locator(".vote-screen")).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("heading", { name: "How are moves picked?" })).toBeVisible();
  await expect(page.locator(".vote-zone")).toHaveCount(3);
  // Vote 1: tap the middle card (Majority). (Dragging your pawn is in votes.spec.ts.)
  await page.getByRole("radio", { name: /Majority/ }).click();
  await expect.poll(() => page.evaluate(() => (window as any).match.myVote)).toBe(1);
  await expect(page.locator(".vote-card.on")).toContainText("Majority");
  // Your pawn walks into that zone.
  await expect(page.locator(".vote-me.in")).toBeVisible();
  // Votes come in live; then the result.
  await expect.poll(async () => Number(await page.locator(".vote-zone-count").nth(1).textContent())).toBeGreaterThan(1);
  await expect(page.locator(".vote-banner")).toBeVisible({ timeout: 15_000 });
  const pick = await page.evaluate(() => (window as any).match.settings.crowdPick);
  expect(["strong", "majority", "chaos"]).toContain(pick);
  // Vote 2, how it starts (e2e/opening-vote.spec.ts); then vote 3: tap the Bullet card.
  await expect(page.getByRole("heading", { name: "How does it start?" })).toBeVisible({ timeout: 10_000 });
  await expect(page.getByRole("heading", { name: "How fast?" })).toBeVisible({ timeout: 20_000 });
  await page.getByRole("radio", { name: /Bullet/ }).click();
  // (Bullet is the left-hand card: Bullet on the left, the longest on the right; Eric, Oct 16.)
  await expect.poll(() => page.evaluate(() => (window as any).match.myVote)).toBe(0);
  await expect.poll(() => page.evaluate(() => (window as any).match.phase.vote?.result ?? null), { timeout: 15_000 }).not.toBeNull();
  const result: number = await page.evaluate(() => (window as any).match.phase.vote.result);
  await expect.poll(() => phase(page), { timeout: 20_000 }).toMatch(/play|watching/);
  // The game's clock is the winning time control's (left to right): Bullet 3+2 (10 s a move at most), Blitz 5+3 (15 s),
  // Rapid 10+5 (20 s). Everyone's bank starts at its minutes (yours too, until your first move).
  const clock = await page.evaluate(() => {
    const r = (window as any).match.runner;
    const me = r.player("you");
    return { cap: r.moveClock(), bank: r.settings.timeBankSeconds, increment: r.settings.timeIncrementSeconds, mine: me.movesTimed ? null : me.bankMs };
  });
  expect(clock).toEqual([
    { cap: 10, bank: 180, increment: 2, mine: 180_000 },
    { cap: 15, bank: 300, increment: 3, mine: 300_000 },
    { cap: 20, bank: 600, increment: 5, mine: 600_000 },
  ][result]);
});

test("boss raid (solo): you against a boss from the starting position (Eric, Oct 21); the King can strike it", async ({ page }) => {
  test.setTimeout(8 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=6");
  // Boss Battle's tile for the boss, then START: the battle at once (Oct 29; the tiles' own checks are boss-select.spec.ts).
  await bossAloneFromHome(page, "Boingo the Clown");
  await expect(page.locator(".boss-intro")).toBeVisible({ timeout: 30_000 });
  // No opening to name, and no line under the name (Eric, Dec 10: "delete the line that says like \"a fresh game\"").
  await expect(page.locator(".boss-intro")).not.toContainText("fresh game");
  await expect(page.locator(".opening-roulette")).toHaveCount(0);
  const boss = await page.evaluate(() => (window as any).match.boss);
  expect(boss.raid).toBe(true);
  expect(boss.name).toBe("Boingo the Clown");
  expect(boss.board.ply).toBe(0);
  // On your first move, strike the boss (alone, you're the whole crowd): its next move is staggered.
  await expect.poll(() => phase(page), { timeout: 20_000 }).toBe("play");
  // He stands by the board and introduces himself. Tap him: his commands open above his head; tap again to close.
  await expect(page.locator(".gk-bubble")).toBeVisible({ timeout: 5_000 });
  const king = page.getByRole("button", { name: /God King: tap to summon/ });
  await king.click();
  await expect(page.getByRole("menu", { name: "God King commands" })).toBeVisible();
  await king.click();
  await expect(page.getByRole("menu", { name: "God King commands" })).toHaveCount(0);
  await king.click();
  // A strike isn't your turn: the clock stops while he strikes, then you pick.
  await page.getByRole("menuitem", { name: /Strike/ }).click();
  // Alone you're the whole crowd, so he strikes at once, during your move, from his spot by the board.
  await expect(page.getByLabel("The God King strikes the boss")).toBeVisible({ timeout: 5_000 });
  expect(await phase(page)).toBe("play");
  // One strike a move: Strike is grayed out now.
  await expect(page.locator(".king-summon, .king-command")).toHaveCount(0, { timeout: 8_000 });
  await king.click();
  await expect(page.getByRole("menuitem", { name: /Strike/ })).toBeDisabled();
  await king.click();
  // Then he's gone and the move goes on: still yours to pick.
  await expect(page.locator(".king-summon, .king-command")).toHaveCount(0, { timeout: 8_000 });
  expect(await phase(page)).toBe("play");
  const seen = new Set<string>();
  await playToResults(page, seen, 7);
  expect(await phase(page)).toBe("results");
  const end = await page.evaluate(() => (window as any).match.runner.state.boss);
  expect(end.kingStrikes).toEqual([1]);
  expect(["crowd", "boss", "draw"]).toContain(end.result);
  // (The end screen, Nov 20: the result in the headline's line, "Ginger defeated!", "Ginger wins", "A draw with Ginger".)
  await expect(page.getByTestId("es-line")).toHaveText(/ defeated!$| wins$|^A draw with /);
  // Alone, the headline is the result against the boss, never "1st of 1 · You won the match!" after a loss.
  await expect(page.locator(".results h1")).toHaveText({ crowd: "Victory!", boss: "Defeat", draw: "A draw" }[end.result as "crowd" | "boss" | "draw"]);
});

test("the God King plays a move on a computer: the side menu, the board and the dock keep their boxes through his cut-in, no page scrollbar (Eric, Dec 2)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "desktop", "a computer's frame (the side menu beside the match)");
  // (Eric's window, about 2000 px wide: the side menu's labels show, so its column is the widest it gets.)
  await page.setViewportSize({ width: 1920, height: 1080 });
  await page.goto("/?debug&clock=60&boss=1600");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe("play");
  const king = page.getByRole("button", { name: /God King: tap to summon/ });
  await expect(king).toBeEnabled({ timeout: 10_000 });
  // Every frame from here: the boxes, the page's scroll size, and whether his cut-in shows.
  await page.evaluate(() => {
    const w = window as any;
    const box = (sel: string) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return r ? `${Math.round(r.x)},${Math.round(r.y)},${Math.round(r.width)},${Math.round(r.height)}` : "none";
    };
    w.__shift = [];
    const tick = () => {
      const de = document.documentElement;
      const scroll = de.scrollWidth > de.clientWidth || de.scrollHeight > de.clientHeight;
      // (When the page scrolls, which elements reach past it, for the error: Dec 4.)
      let past = "";
      if (scroll) {
        const cw = de.clientWidth;
        const ch = de.clientHeight;
        past = `${de.scrollWidth}x${de.scrollHeight} in ${cw}x${ch}: ` + [...document.body.querySelectorAll("*")]
          .map((e) => [e, e.getBoundingClientRect()] as const)
          .filter(([, r]) => r.width > 0 && (r.right > cw + 0.5 || r.bottom > ch + 0.5))
          .slice(-4)
          .map(([e, r]) => `${e.tagName.toLowerCase()}.${[...e.classList].join(".")} ${Math.round(r.right)},${Math.round(r.bottom)}`)
          .join("; ");
      }
      w.__shift.push({
        boxes: `menu ${box(".gm-frame > .fd-side")} board ${box(".hb-board")} dock ${box(".boss-dock")}`,
        scroll,
        past,
        cut: !!document.querySelector(".king-cut"),
        kind: w.match?.phase.kind,
      });
      if (w.__shift.length < 3000) requestAnimationFrame(tick);
    };
    tick();
  });
  await king.click();
  await page.getByRole("menuitem", { name: /Play move/ }).click();
  // (His cut-in banner itself: his sword in the dock is labeled "The God King plays the move" too, and on a busy machine both show at once.)
  await expect(page.getByRole("alert", { name: /^The God King plays / })).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".king-cut")).toHaveCount(0, { timeout: 10_000 });
  // Through the boss's reply, back to your move.
  await expect.poll(() => phase(page), { timeout: 30_000 }).toBe("play");
  await page.waitForTimeout(300);
  const s: { boxes: string; scroll: boolean; past: string; cut: boolean; kind: string }[] = await page.evaluate(() => (window as any).__shift);
  expect(s.some((x) => x.cut)).toBe(true);
  const before = s[0]!.boxes;
  expect(before).not.toContain("none");
  // (The reveal his move plays in drew other columns than the battle's other screens, Dec 2: the whole page moved as it came in.)
  expect([...new Set(s.filter((x) => x.boxes !== before).map((x) => `${x.kind}${x.cut ? " (cut-in)" : ""}: ${x.boxes}`))]).toEqual([]);
  expect(s.filter((x) => x.scroll).length, [...new Set(s.filter((x) => x.scroll).map((x) => `${x.kind}${x.cut ? " (cut-in)" : ""}: ${x.past}`))].join(" | ")).toBe(0);
});

test("boss raid alone flows like a chess site: your move is played, the boss replies, your turn (no reveal, no ring, no countdown)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&clock=30&boss=1600");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe("play");
  // The engine's best move (never a blunder, so no Last Stand), then every phase on the way back to your move, and
  // any ring or countdown seen meanwhile.
  const seen = await page.evaluate(
    async () => {
      const m = (window as any).match;
      const [top] = await m.runner.topMovesFor(m.phase.board.fen);
      return new Promise<{ phases: string[]; ring: boolean; countdown: boolean; ms: number }>((resolve) => {
        const t0 = Date.now();
        const phases: string[] = [];
        let ring = false;
        let countdown = false;
        const tick = () => {
          const k = m.phase.kind;
          if (phases[phases.length - 1] !== k) phases.push(k);
          ring ||= !!document.querySelector(".square-ring");
          countdown ||= /Your move in|Get ready/.test(document.body.innerText);
          if (k === "play" && phases.length > 1) return resolve({ phases, ring, countdown, ms: Date.now() - t0 });
          if (Date.now() - t0 > 60_000) return resolve({ phases, ring, countdown, ms: -1 });
          requestAnimationFrame(tick);
        };
        m.submit(top.move);
        tick();
      });
    },
  );
  expect(seen.phases).toEqual(["scoring", "boss", "play"]);
  expect(seen.ring).toBe(false);
  expect(seen.countdown).toBe(false);
  // Your clock starts as the boss's move lands.
  expect(await page.evaluate(() => (window as any).match.phase.startsAt <= Date.now())).toBe(true);
});

test("the God King's Last Stand (solo raid, ?laststand=1): the ?? warning, he takes the blow, falls, leaves his charges as power-ups, and you pick again without that move", async ({ page }, testInfo) => {
  test.setTimeout(8 * 60_000);
  // (The computer runs too, since Dec 13: its end screen sits beside the review, where the Last Stand card's width was checked
  // (the end screen's boxes share one width, eric.md). Otherwise one run is enough: the phone's.)
  test.skip(test.info().project.name !== "phone" && test.info().project.name !== "desktop" && !process.env.RESULT_SHOTS, "one run is enough");
  // (?boss=1600 skips the boss menu. ?xp=990 and a counted game (?xpgame=12): a level is reached at the end, so your pawn hops in the
  // result row's checks below, its art box at its widest: Dec 5.)
  await page.goto("/?debug&pace=quick&clock=20&bossMoves=3&boss=1600&laststand=1&xp=990&xpgame=12");
  await bossAloneFromHome(page);
  await expect.poll(() => phase(page), { timeout: 40_000 }).toBe("play");
  const fen = await page.evaluate(() => (window as any).match.phase.board.fen);
  // Your move (the test switch makes this one call for him, whatever it is).
  const move: string = await page.evaluate(async () => {
    const m = (window as any).match;
    const top = await m.runner.topMovesFor(m.phase.board.fen);
    return top[top.length - 1].move;
  });
  await submitMove(page, move, fen);
  // On everyone's screen: first the warning (the ?? badge on the piece's square, the dock in plain words), then he
  // crashes onto the square, his banner, the blow, and he falls into the dock.
  await expect(page.getByRole("alert", { name: /The God King's Last Stand/ })).toBeVisible({ timeout: 30_000 });
  await expect(page.getByRole("img", { name: "Blunder" })).toBeVisible({ timeout: 2_000 });
  const san = await page.evaluate(() => {
    const m = (window as any).match;
    return m.phase.kind === "reveal" ? m.phase.mine.lastStand.move : null;
  });
  expect(san).toBe(move);
  await expect(page.locator(".boss-dock-status")).toContainText("?? Blunder:");
  await expect(page.locator(".boss-dock-status .blunder-words")).toHaveText(/^(Loses your (knight|bishop|rook|queen)|Allows mate|(Your c|C)hances \d+% → \d+%)/);
  // The eval bar plunges to your chances after the move while the warning is up; since Nov 1 the bar is off for everyone, so
  // nothing of it is drawn (its plunge isn't seen by anyone; the warning's own checks above and below stay).
  await expect(page.locator(".eval-bar")).toHaveCount(0);
  await expect(page.getByRole("alert", { name: /^Last stand:/ })).toBeVisible({ timeout: 8_000 });
  // (Each blow's "−N": the God King's own, or the boss's when it attacks him itself, like Hollow.)
  await expect(page.locator(".ls-dmg, .ka-hp").first()).toBeVisible({ timeout: 6_000 });
  await expect(page.getByRole("img", { name: "The God King has fallen" })).toBeVisible({ timeout: 8_000 });
  await expect(page.getByRole("status", { name: /^(Finish… it… for me\.|Tell the crown I held the line\.|Go on\. The throne is yours to win\.)$/ })).toBeVisible({ timeout: 3_000 });
  // Then the same position again, a full clock, his charges gone, the move he took back barred.
  await expect.poll(() => phase(page), { timeout: 15_000 }).toBe("play");
  const again = await page.evaluate(() => {
    const m = (window as any).match;
    return { fen: m.phase.board.fen, allowed: m.phase.allowedMs, barred: m.boss.barred, stand: m.boss.lastStand, charges: m.boss.kingCharges };
  });
  expect(again.fen).toBe(fen);
  expect(again.allowed).toBe(20_000);
  expect(again.barred).toBe(move);
  expect(again.charges).toBe(0);
  expect(again.stand).toMatchObject({ atMove: 1, move, charges: 3 });
  // He can't be called any more, and the barred move can't be played.
  await expect(page.getByRole("button", { name: /God King: tap to summon/ })).toHaveCount(0);
  await page.evaluate((mv) => (window as any).match.submit(mv), move);
  expect(await phase(page)).toBe("play");
  // He fell with his 3 charges: they're your power-ups, a ⚡ button beside his fallen figure. One shows the engine's
  // top 3 moves as arrows (and the barred move keeps its gray ✕ arrow).
  const power = page.getByRole("button", { name: /Use a power-up: the engine's top 3 moves \(3 left\)/ });
  await expect(power).toBeVisible();
  await power.click();
  await expect.poll(() => page.evaluate(() => (window as any).match.hint?.length ?? 0), { timeout: 15_000 }).toBe(3);
  await expect(page.getByRole("button", { name: /Power-up in use/ })).toBeVisible();
  await expect.poll(() => page.locator(`.board-row ${BOARD_SEL.arrowLine}`).count()).toBe(4);
  const seen = new Set<string>();
  await playToResults(page, seen, 5);
  expect(await phase(page)).toBe("results");
  const end = await page.evaluate(() => (window as any).match.runner.state.boss);
  expect(end.lastStand.atMove).toBe(1);
  expect(["crowd", "boss", "draw"]).toContain(end.result);
  // The power-up move counted as one (an ordinary pick, marked as a power-up move: never brilliant).
  const record = await page.evaluate(() => (window as any).match.moves.find((m: any) => m.usedPowerUp));
  expect(record).toBeTruthy();
  expect(record.brilliant).toBe(false);
  // The result screen: he rises if the crowd won, otherwise he stays down. Beside him, the Last Stand's card: one
  // line, and tapped open, your move, the best move, your chances and the position with both arrows.
  // The result screen (Eric, Nov 9): no God King, even after his Last Stand; one row, the boss on the left and your pawn on the right
  // (your XP under it). Sampled every frame for a few seconds: the boss's figure and your pawn never touch, 16 px apart (Eric's
  // rule), measured on what's painted: each canvas's opaque columns, mapped to the screen (mirrored
  // or not), against your pawn's art box (wider than the pawn); every figure, bubble and the pawn inside the screen's 16 px gutters.
  await expect(page.locator(".results .god-king, .results .gk-epilogue")).toHaveCount(0);
  await expect(page.locator(".results-duo .rd-you .you-pawn")).toBeVisible();
  type Sample = { t: number; boss: boolean; attacking: boolean; hop: boolean; gap: number | null; past: number | null; rects: Record<string, { x: number; r: number }> };
  const sampling: Promise<Sample[]> = page.evaluate(
    () =>
      new Promise<Sample[]>((resolve) => {
        const out: Sample[] = [];
        const t0 = performance.now();
        const span = (sel: string) => {
          const el = document.querySelector(sel);
          if (!el) return null;
          const b = el.getBoundingClientRect();
          return { x: b.left, r: b.right };
        };
        // (A canvas's painted columns on screen, left and right, mirrored or not.)
        const painted = (cv: HTMLCanvasElement) => {
          const d = cv.getContext("2d")!.getImageData(0, 0, cv.width, cv.height).data;
          let a = cv.width, z = -1;
          for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) if (d[(y * cv.width + x) * 4 + 3]) { if (x < a) a = x; if (x > z) z = x; }
          if (z < 0) return null;
          const r = cv.getBoundingClientRect();
          const k = r.width / cv.width;
          const flip = getComputedStyle(cv).transform !== "none" || getComputedStyle(cv.parentElement!).transform !== "none";
          // (On the layout's own grid, 1/64 px (Chromium's LayoutUnit): `a * k` is a float product, and art set exactly on the 16 px
          // gutter read 15.997 on main, Dec 6. Anything finer than 1/64 px is the same place on screen.)
          const g = (v: number) => Math.round(v * 64) / 64;
          return flip ? { x: g(r.right - (z + 1) * k), r: g(r.right - a * k) } : { x: g(r.left + a * k), r: g(r.left + (z + 1) * k) };
        };
        const tick = () => {
          const boss = !!document.querySelector(".results-duo .boss-char .bc-bubble");
          const rects: Record<string, { x: number; r: number }> = {};
          const put = (k: string, sel: string) => {
            const v = span(sel);
            if (v) rects[k] = v;
          };
          put("boss", ".results-duo .boss-char");
          // (A lost battle knocks your pawn over until your champion helps it up (Dec 28). Its art box is a square: tipped by 84 degrees, the
          // box's empty corners pass the gutter though the pawn doesn't (main, Dec 28: 376 of 374 px). Turned, it's its outline that's measured.)
          const turn = parseFloat(getComputedStyle(document.querySelector(".results-duo .rd-pawn")!).rotate) || 0;
          if (turn) {
            const el = document.querySelector<HTMLElement>(".results-duo .you-pawn-hop")!;
            const b = el.getBoundingClientRect();
            const a = (turn * Math.PI) / 180;
            // The row's own zoom, from the box as it lies: a square turned by `a` is this many times wider.
            const side = b.width / (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a)));
            // (The pawn's outline in its box, as shares of it: its head, collar and foot.)
            const xs = [[0.5, 0.183], [0.39, 0.24], [0.61, 0.24], [0.33, 0.42], [0.67, 0.42], [0.228, 0.8], [0.772, 0.8], [0.228, 0.894], [0.772, 0.894]].map(
              ([x, y]) => (b.left + b.right) / 2 + side * ((x! - 0.5) * Math.cos(a) - (y! - 0.5) * Math.sin(a)),
            );
            rects.pawnTurned = { x: Math.min(...xs), r: Math.max(...xs) };
          } else {
            put("pawn", ".results-duo .rd-you .you-pawn");
            // (Its art box as it hops, at the hop's widest 1.13 wide: inside the gutters too.)
            put("pawnHop", ".results-duo .rd-you .you-pawn-hop");
          }
          if (boss) put("bossBubble", ".results-duo .boss-char .bc-bubble");
          const cv = document.querySelector<HTMLCanvasElement>(".rd-attack canvas") ?? document.querySelector<HTMLCanvasElement>(".results-duo .boss-char-sprite");
          const p = cv ? painted(cv) : null;
          const right = p ? p.r : null;
          // (His painted pixels, not his box, inside the gutters at rest (Dec 5: Wrangler's taunt painted 14 px from the edge, his box at 16+).)
          if (p && cv?.classList.contains("boss-char-sprite")) rects.bossPainted = p;
          const pawn = document.querySelector(".results-duo .you-pawn-hop")?.getBoundingClientRect();
          const attacking = !!document.querySelector(".rd-attack canvas");
          // (The gap in the row's own px: a computer's short window zooms the result's column, Nov 25.)
          const z = parseFloat(getComputedStyle(document.querySelector(".results-top") ?? document.body).zoom) || 1;
          out.push({ t: performance.now() - t0, boss, attacking, hop: !!document.querySelector(".results-duo .you-pawn-hop.hop"), gap: right !== null && pawn ? (pawn.left - right) / z : null, past: right !== null && pawn ? right - pawn.right : null, rects });
          if (performance.now() - t0 < 6000) requestAnimationFrame(tick);
          else resolve(out);
        };
        tick();
      }),
  );
  if (process.env.RESULT_SHOTS) {
    await expect(page.locator(".results-duo .boss-char .bc-bubble")).toBeVisible({ timeout: 15_000 });
    await expect(page.locator(".results-duo .boss-char .speech-rest")).toHaveText("", { timeout: 15_000 });
    await page.screenshot({ path: `${process.env.RESULT_SHOTS}/last-stand-${testInfo.project.name}.png` });
  }
  const samples = await sampling;
  if (end.result !== "draw") expect(samples.some((x) => x.boss), "the boss's line shows").toBe(true);
  expect(samples.some((x) => x.hop), "your pawn's level-up hop is sampled").toBe(true);
  // (His attack, when he won, lands on your pawn but never passes it: ResultDuo, 2026-11-09-boss-result-v2.md.)
  for (const x of samples) {
    if (!x.attacking && x.gap !== null) expect(x.gap, "16 px between the boss and your pawn").toBeGreaterThanOrEqual(16);
    if (x.attacking && x.past !== null) expect(x.past, "his attack never passes your pawn").toBeLessThanOrEqual(0);
  }
  const vwNow = page.viewportSize()!.width;
  for (const x of samples) for (const [k, v] of Object.entries(x.rects)) {
    expect(v.x, `${k} left gutter`).toBeGreaterThanOrEqual(16);
    expect(v.r, `${k} right gutter`).toBeLessThanOrEqual(vwNow - 16);
  }
  const boss0 = samples.find((x) => x.rects.boss)!.rects.boss!;
  const pawn0 = samples.find((x) => x.rects.pawn)!.rects.pawn!;
  expect((boss0.x + boss0.r) / 2 < (pawn0.x + pawn0.r) / 2, "the boss on the left of your pawn").toBe(true);
  // Eric, Nov 11 (your pawn sat right of the column under it): at rest (his attack's knock is over, and the champion gone), your pawn's art box is centered
  // in its column within 2 px (the XP under it until the end screen, Nov 20, moved it to the bar under the row), on the phone (390)
  // and the computer (1440: its project's window is 1280, so it's set wider here).
  await page.waitForFunction(() => !["wait", "on"].includes(document.querySelector(".results-duo")?.getAttribute("data-attack") ?? "done"));
  await expect(page.getByTestId("finisher")).toHaveCount(0, { timeout: 20_000 });
  const vp = page.viewportSize()!;
  if (testInfo.project.name === "desktop") await page.setViewportSize({ width: 1440, height: 900 });
  const centers = await page.evaluate(() => {
    const cx = (sel: string) => {
      const b = document.querySelector(sel)!.getBoundingClientRect();
      return (b.left + b.right) / 2;
    };
    return { pawn: cx(".results-duo .rd-you .you-pawn-bob"), xp: cx(".results-duo .rd-you") };
  });
  await page.setViewportSize(vp);
  expect(Math.abs(centers.pawn - centers.xp), "your pawn's art centered in its column (2 px)").toBeLessThanOrEqual(2);
  const card = page.getByRole("button", { name: /The God King's Last Stand/ });
  await expect(card).toContainText(/Move \d+: \S+\?\? · /);
  // The card is the end screen's box width (eric.md, Dec 13): its left and right edges are the XP card's, within 1 px.
  await expect(page.locator('[data-testid="es-plate"]')).toBeVisible();
  const edges = await page.evaluate(() => {
    const e = (sel: string) => {
      const b = document.querySelector(sel)!.getBoundingClientRect();
      return { left: b.left, right: b.right };
    };
    return { card: e(".ls-card"), xp: e('[data-testid="es-plate"]') };
  });
  expect(Math.abs(edges.card.left - edges.xp.left), "the Last Stand card's left edge is the XP card's (1 px)").toBeLessThanOrEqual(1);
  expect(Math.abs(edges.card.right - edges.xp.right), "the Last Stand card's right edge is the XP card's (1 px)").toBeLessThanOrEqual(1);
  await card.click();
  await expect(card).toHaveAttribute("aria-expanded", "true");
  const facts = page.locator(".ls-card-facts");
  await expect(facts).toContainText("Your move");
  await expect(facts).toContainText("Your chances");
  await expect(page.locator(`.ls-card .mini ${BOARD_SEL.arrowLine}`).first()).toBeAttached();
});

test("Play now: players land in the same lobby, the count climbs, bots fill it and the votes begin", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "desktop", "one run is enough");
  const pages = await Promise.all([0, 1].map(async () => (await browser.newContext({ viewport: { width: 420, height: 860 } })).newPage()));
  // A pool of this run's own: the "late" player below leaves a lobby open in its pool, and a retry (or a repeat on another
  // worker) on the same server would otherwise join it (main's e2e, Nov 6: the retry's two players split across lobbies).
  const pool = `formats-${test.info().retry}-${test.info().repeatEachIndex}-${Date.now().toString(36)}`;
  // Both get ready first, then press PLAY together: the lobby fills with bots MATCH_FILL_SECONDS (8 s locally) after its first
  // player, so on a loaded runner a second player still signing in and picking the mode could arrive after the first lobby had
  // filled and started, and land in a new one (main's e2e, Nov 6: two lobby codes on both tries).
  for (const [i, p] of pages.entries()) {
    await named(p, `P${i}`);
    await p.goto(`/?debug&pool=${pool}`);
    await pickMode(p);
  }
  await Promise.all(pages.map((p) => p.getByRole("button", { name: "PLAY", exact: true }).click()));
  for (const p of pages) await expect(p.locator(".fd-seats")).toBeVisible();
  const codes = await Promise.all(pages.map((p) => p.evaluate(() => (window as any).match.code)));
  expect(codes[0]).toBe(codes[1]);
  await expect(pages[0]!.locator(".fd-count-n")).toHaveText("2");
  // MATCH_FILL_SECONDS is 8 locally: then bots fill the seats and the pre-game votes start.
  for (const p of pages) await expect(p.locator(".vote-screen")).toBeVisible({ timeout: 20_000 });
  expect(await pages[0]!.evaluate(() => (window as any).match.players.length)).toBe(100);
  // Online too: 8 seconds to vote. Neither of them votes, so when time's up both go with the crowd: counted with the
  // winner, their pawns in its zone, and a line above the board says so.
  expect(await pages[0]!.evaluate(() => (window as any).match.phase.vote.until - (window as any).match.phase.vote.startsAt)).toBe(8000);
  for (const p of pages) {
    await expect(p.locator(".vote-hint")).toHaveText("No vote: you're with the crowd.", { timeout: 15_000 });
    const end = await p.evaluate(() => {
      const m = (window as any).match;
      const v = m.phase.vote;
      return { result: v.result, mine: v.votes.find((x: any) => x.playerId === m.myId), all: new Set(v.votes.map((x: any) => x.playerId)).size };
    });
    expect(end.mine).toMatchObject({ option: end.result, joined: true });
    expect(end.all).toBe(100);
    await expect(p.locator(".vote-me.in")).toBeVisible();
  }
  // A new player now gets a new lobby.
  const late = await (await browser.newContext()).newPage();
  await late.goto(`/?debug&pool=${pool}`);
  await pickMode(late);
  await late.getByRole("button", { name: "PLAY", exact: true }).click();
  await expect(late.locator(".fd-seats")).toBeVisible();
  expect(await late.evaluate(() => (window as any).match.code)).not.toBe(codes[0]);
});
