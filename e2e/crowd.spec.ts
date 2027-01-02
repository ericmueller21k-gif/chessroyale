import { devices, expect, type Page } from "@playwright/test";
import { BOT_NAMES } from "@chessroyale/chess";
import KEY_SIZES from "../packages/app/src/sizes/key-sizes.json" with { type: "json" };
import { createLobbyFromHome, engineTop, named, openBossRaid, soloFromHome, pickMove, submitMove, test, expectSameBoxes } from "./helpers.ts";

/** (Crowd's specs: this file and crowd-play.spec.ts, split Nov 10 so neither runs over about 6 minutes a project.) */
const phase = (p: any) => p.evaluate(() => (window as any).match?.phase.kind ?? "none");

test("narrow phones: the top bar's numbers stay clear of the options button, and the cut piles every name out in whole rows, then slashes them, moving nothing", async ({ browser }) => {
  test.setTimeout(5 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // 360 px and 375 px wide (the layout is the same in both schemes; one of each).
  for (const [device, colorScheme] of [["Galaxy S24", "light"], ["iPhone SE (3rd gen)", "dark"]] as const) {
    const page = await (await browser.newContext({ ...devices[device], browserName: undefined, colorScheme } as any)).newPage();
    await named(page, "Maximilian Wolfe");
    await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=30&augments=0");
    await soloFromHome(page);
    await expect.poll(() => phase(page), { timeout: 30_000 }).toMatch(/play|watching/);
    // The longest real names (a 100-player lobby numbers them: "… 2") and the widest numbers, late in a game:
    // move 34, you at −112.5, the cut line around −121. The scores are set within each team, as the cut is a team's line
    // and the sides are drawn at random: on each team the first 24 bots score above you and the rest score below −119.
    // That puts you 25th of your 50, with 34 going through, and 8.5 points above the line, more than one move can
    // change at the first cut (a ±2 cap, a miss at −4).
    // (Dec 2: the scores were set by place in the whole lobby; a draw that put 34 of the high ones on your team
    // started you below your line, and you went out though you played the engine's best move.)
    await page.evaluate(() => {
      const m = (window as any).match;
      const long = ["Queen's Gambit Quinn", "Trompowsky Trina", "Prophylaxis Pia", "King's Indian Kip", "Bishop Pair Paul", "Zwischenzug Zak"];
      const seen: Record<string, number> = {};
      m.runner.state.players.forEach((p: any, i: number) => {
        if (p.isBot) p.name = `${long[i % long.length]} 2`;
        const j = p.id === "you" ? -1 : (seen[p.colour] = (seen[p.colour] ?? -1) + 1);
        p.stageScore = j < 0 ? -112.5 : j < 24 ? -100 - j * 0.45 : -119 - (j - 24) * 0.25;
      });
      m.phase = { ...m.phase, board: { ...m.phase.board, fen: m.phase.board.fen.replace(/\d+$/, "34") } };
      m.emit();
    });
    await expect(page.locator(".hud-row .hud-cut")).toContainText("−1");
    await page.waitForTimeout(1200); // (the numbers count to their new values)
    const bar = await page.evaluate(() => {
      const hud = document.querySelector(".hud-row .hud")!;
      const cut = document.querySelector(".hud-row .hud-cut")!.getBoundingClientRect();
      // (On a phone the top line ends in the gear, the match's options: Sound, Resign and more.)
      const mute = document.querySelector(".hud-row .mm-more")!.getBoundingClientRect();
      const label = [...document.querySelectorAll(".hud-row .hud-stage-text > span")];
      return {
        text: (hud as HTMLElement).innerText,
        spill: hud.scrollWidth - hud.clientWidth,
        clear: mute.left - cut.right,
        labelCut: label.some((e) => e.scrollWidth > e.clientWidth),
      };
    });
    expect(bar.spill, `${device}: ${bar.text}`).toBeLessThanOrEqual(0);
    expect(bar.clear, `${device}: the cut pill runs under the options button`).toBeGreaterThanOrEqual(0);
    expect(bar.labelCut, `${device}: "Move 34 · to 34v34" is cut short`).toBe(false);
    // The countdown is in moves, as the board counts them (Nov 1): with ?rounds=2 a stage is one move, so this one is the
    // cut's, which says what it leaves since the 50 v 50 rework (C3; "cut now" before it): "34 v 34 next", on a narrow phone "to 34v34".
    expect(bar.text, device).toContain("to 34v34");
    // Play to the first cut (up to 32 go out: ties at the line go through) and hold it there. You start well above your
    // team's line (above) and play the engine's best move, so you go through. (A bot's pick, which this copied before, is
    // now and then a random legal move, `botRandomMoveChance`; one put you out, and then the first name listed is yours,
    // "You" in red and not struck through, by design.)
    const stopAt = Date.now() + 120_000;
    while ((await phase(page)) !== "stageBreak" && Date.now() < stopAt) {
      if ((await phase(page)) === "play") {
        const { fen, top } = await engineTop(page);
        await submitMove(page, top[0]?.move, fen);
      }
      await page.waitForTimeout(250);
    }
    expect(await phase(page)).toBe("stageBreak");
    await page.evaluate(() => clearTimeout((window as any).match.timer));
    expect(await page.evaluate(() => (window as any).match.phase.youOut), `${device}: you went through`).toBe(false);
    // The cut's names as a pile (Dec 12, Eric: "The cut is slick yea, good to go"): the verdict's line, the pawn grid and the pile's
    // box keep their places from the screen's first moment through the slash, so nothing moves.
    const pile = page.locator(".crowd-cut .cut-pile");
    await expect(pile).toBeVisible({ timeout: 5000 });
    const boxes = () =>
      page.evaluate(() =>
        // (Layout boxes: the gavel's shake and the slash's are transforms on top, on purpose.)
        [".crowd-cut .pawn-grid", ".crowd-cut .cut-verdict", ".crowd-cut .cut-pile"].map((sel) => {
          const b = document.querySelector<HTMLElement>(sel)!;
          return [b.offsetLeft, b.offsetTop, b.offsetWidth, b.offsetHeight].join(",");
        }),
      );
    const first = await boxes();
    // The line when everyone at the cut was tied (once you're out) is centered under the lines above it (Dec 23, the layout audit's 78).
    const off = await page.locator(".crowd-cut").evaluate((cut) => {
      cut.insertAdjacentHTML("beforeend", '<div class="cut-outview on" style="position:absolute;left:0;right:0"><div class="cut-pile"><p class="muted small cut-tied">Tied.</p></div></div>');
      const view = cut.lastElementChild!;
      const words = document.createRange();
      words.selectNodeContents(view.querySelector(".cut-tied")!);
      const [a, b] = [words.getBoundingClientRect(), view.querySelector(".cut-pile")!.getBoundingClientRect()];
      view.remove();
      return Math.abs(a.left + a.right - b.left - b.right) / 2;
    });
    expect(off, `${device}: the tied line off center (px)`).toBeLessThanOrEqual(1);
    // In dark mode a black pawn's light edge is a sliver of its width, so the black team still looks black (Dec 22: at 1.5 px it looked cream).
    if (colorScheme === "dark") {
      const edge = await page.locator(".crowd-cut .grid-pawn .dark-edge").first().evaluate((e) => {
        const { strokeWidth, vectorEffect } = getComputedStyle(e);
        const box = (e as SVGPathElement).getBBox();
        const px = (e as SVGPathElement).getScreenCTM()!.a;
        return (parseFloat(strokeWidth) * (vectorEffect === "none" ? px : 1)) / (box.width * px);
      });
      expect(edge, "the edge, as a share of the pawn's width").toBeGreaterThan(0.02);
      expect(edge, "the edge, as a share of the pawn's width").toBeLessThan(0.07);
    }
    // Every name out is on the pile (one slab each, the names as the cut has them), each whole inside the pile's box, and the
    // rows clear of each other, so every name reads (a 32-name pile on a 360 px phone: nine rows of four).
    const out: string[] = await page.evaluate(() => (window as any).match.phase.knockedOut.map((k: any) => (k.isYou ? "You" : k.name)));
    await expect(page.locator(".crowd-cut .cut-head")).toContainText(`${out.length} out`);
    await expect(pile.locator(".cut-slab")).toHaveCount(out.length);
    const laid = await pile.evaluate((box) => {
      const slabs = [...box.querySelectorAll<HTMLElement>(".cut-slab")];
      return {
        w: box.clientWidth,
        h: box.clientHeight,
        names: slabs.map((s) => s.querySelector(".cut-tile.whole")!.textContent),
        // (Layout boxes: the drop and the slight tilt are transforms on top.)
        slabs: slabs.map((s) => ({ x: s.offsetLeft, y: s.offsetTop, w: s.offsetWidth, h: s.offsetHeight })),
      };
    });
    expect([...laid.names].sort(), device).toEqual([...out].sort());
    for (const s of laid.slabs) {
      expect(s.x, `${device}: a slab off the pile's left`).toBeGreaterThanOrEqual(-2);
      expect(s.x + s.w, `${device}: a slab off the pile's right`).toBeLessThanOrEqual(laid.w + 2);
      expect(s.y, `${device}: a slab above the pile's box`).toBeGreaterThanOrEqual(0);
      expect(s.y + s.h, `${device}: a slab below the pile's box`).toBeLessThanOrEqual(laid.h);
      expect(s.w, `${device}: a slab too narrow to read`).toBeGreaterThanOrEqual(60);
    }
    const rows = [...new Set(laid.slabs.map((s) => s.y))].sort((a, b) => a - b);
    for (let i = 1; i < rows.length; i++) expect(rows[i]! - rows[i - 1]!, `${device}: two rows of names overlap`).toBeGreaterThanOrEqual(laid.slabs[0]!.h);
    // Then the slash (about 6 s in, for the biggest cut): every name is cut and gone, and nothing has moved.
    await expect(pile.locator(".cut-tile.whole").first()).toBeHidden({ timeout: 10_000 });
    await expect.poll(() => pile.locator(".cut-tile.whole").evaluateAll((els) => els.filter((e) => getComputedStyle(e).visibility !== "hidden").length), { timeout: 10_000 }).toBe(0);
    expect(await boxes(), `${device}: the cut screen moved`).toEqual(first);
  }
});

test("the cut at 360 px (Dec 31): its headline on one line in every language, and a long name in the pile gets smaller letters before it's cut", { tag: "@phone-only" }, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  let line = 0;
  for (const lang of ["en", "ru", "fr", "de", "es", "pt-BR"]) {
    await page.goto(`/?scene=crowd-cut&lang=${lang}`);
    await expect(page.locator(".cut-tile.whole").first()).toBeAttached({ timeout: 20_000 });
    const at = await page.evaluate(() => {
      const names = [...document.querySelectorAll<HTMLElement>(".cut-tile.whole span")];
      return {
        head: document.querySelector(".cut-head")!.getBoundingClientRect().height,
        names: names.length,
        cut: names.filter((n) => n.scrollWidth > n.clientWidth).map((n) => n.textContent),
        px: Math.min(...names.map((n) => parseFloat(getComputedStyle(n).fontSize))),
      };
    });
    line ||= at.head;
    expect(at.head, `${lang}: the headline's height, as English's`).toBeCloseTo(line, 0);
    expect(at.names, "names in the pile").toBeGreaterThan(20);
    expect(at.cut, `${lang}: names cut with dots`).toEqual([]);
    expect(at.px, "the smallest letters").toBeGreaterThanOrEqual(7);
  }
});

test("looking back in a 50 v 50 (Dec 31): « moves nothing at any key size in any language, the status box is the way back to live, and a tap on the old position lights it up", async ({ page }) => {
  test.setTimeout(4 * 60_000);
  const phone = test.info().project.name === "phone";
  const boxes = () =>
    page.evaluate(() =>
      [".history-nav", ".history-nav .nav-btn", ".pu-row", ".play-slot", ".board-wrap"].map((s) => {
        const r = document.querySelector(`.screen.game ${s}`)?.getBoundingClientRect();
        return r ? `${s} ${[r.left, r.top, r.width, r.height].map(Math.round).join()}` : s;
      }),
    );
  for (const { width: w, height: h } of KEY_SIZES.filter((k) => k.mobile === phone))
    for (const lang of ["en", "ru", "fr", "de", "es", "pt-BR"]) {
      await page.setViewportSize({ width: w, height: h });
      await page.goto(`/?scene=crowd-play&lang=${lang}`);
      const slot = page.locator(".screen.game .play-slot > .waiting-banner");
      await expect(slot).toBeVisible({ timeout: 20_000 });
      const live = await boxes();
      await page.locator(".screen.game .history-nav .nav-btn").first().click();
      const back = page.locator(".screen.game .play-slot > button.slot-back");
      expect(await boxes(), `${w} × ${h}, ${lang}: nothing moved`).toEqual(live);
      await expect(back).toBeVisible();
      expect(await back.evaluate((b) => b.scrollWidth <= b.clientWidth && b.scrollHeight <= b.clientHeight), `${w} × ${h}, ${lang}: its words whole`).toBe(true);
      expect(await back.evaluate((b) => b.getAnimations().length)).toBe(0);
      // (The tap and the count in one go: the light lasts 700 ms.)
      const lit = await back.evaluate((b) => (document.querySelector(".screen.game .board-wrap")!.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })), b.getAnimations().length));
      expect(lit, "a tap on the old position lights it up").toBe(1);
      await back.click();
      await expect(back).toHaveCount(0);
    }
});

test("a small computer window (900 × 700, Dec 17): no side menu, as home; beside the board the vote box's skeleton, then one box (the scoreboard or chat) the column's width, its names whole", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // (A mouse window: no touch. The playtest found the side menu here but not on home, and the scoreboard and chat side by side at 137 px.)
  const page = await (await browser.newContext({ viewport: { width: 900, height: 700 }, isMobile: false, hasTouch: false, deviceScaleFactor: 1 })).newPage();
  await named(page, "Maximilian Wolfe");
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=60&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  await expect(page.locator(".under-board.ub-tab .tower-row").first()).toBeVisible();
  const at = await page.evaluate(() => {
    const box = (q: string) => document.querySelector(q)?.getBoundingClientRect() ?? null;
    const names = [...document.querySelectorAll<HTMLElement>(".under-board .t-name-text")];
    return {
      menu: document.querySelectorAll(".fd-side").length,
      board: box(".board-area .board-wrap")!,
      kept: box(".under-board.ub-tab")!,
      skel: document.querySelectorAll(".play-footer .poll-skel .poll-row.skel").length,
      names: names.length,
      cut: names.filter((e) => e.scrollWidth > e.clientWidth).map((e) => e.innerText),
      page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
    };
  });
  expect(at.menu, "no side menu at 900 px, as home has none").toBe(0);
  expect(at.kept.left, "the box is beside the board").toBeGreaterThan(at.board.right);
  expect(at.kept.width, "the box is the column's width (it was two of 137 px)").toBeGreaterThanOrEqual(300);
  expect(at.kept.bottom, "the box ends inside the window").toBeLessThanOrEqual(700);
  expect(at.skel, "the slot's skeleton rows wait above it").toBeGreaterThanOrEqual(4);
  expect(at.names, "the scoreboard's rows fill the box").toBeGreaterThanOrEqual(8);
  expect(at.cut, "every name whole").toEqual([]);
  // (Bots are drawn at random, so the check above passed or failed by luck, Dec 18: every name in the pool, in a row's name cell.)
  const pool = await page.locator(".under-board .t-name-text").first().evaluate((el, all) => {
    const was = el.textContent;
    // (Each at its own size: a long name is drawn smaller, from `--ems`, its width: RaceTower. Dec 23.)
    const pen = document.createElement("canvas").getContext("2d")!;
    pen.font = `700 100px ${getComputedStyle(el).fontFamily}`;
    const cell = el.parentElement!;
    const ems = cell.style.getPropertyValue("--ems");
    const cut = all.filter((n) => (cell.style.setProperty("--ems", String(pen.measureText(n).width / 100)), (el.textContent = n), el.scrollWidth > el.clientWidth));
    cell.style.setProperty("--ems", ems);
    el.textContent = was;
    return cut;
  }, [...BOT_NAMES]);
  expect(pool, "every bot's name whole").toEqual([]);
  expect(at.page, "nothing scrolls").toEqual([900, 700]);
});

/** The layout audit's 76 (Dec 23): a name of 13 letters or more was cut as soon as its player picked, the ✓ after it taking its room. */
test("the players' list keeps the ✓'s room: as you pick, your 16-letter name stays whole, the same size in the same place, 11 px or more", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  const sizes = test.info().project.name === "phone" ? ([[360, 640], [390, 844], [430, 932]] as const) : ([[1024, 768], [1366, 768], [1536, 730]] as const);
  await page.setViewportSize({ width: sizes[0][0], height: sizes[0][1] });
  await named(page, "Bartholomew Fox1");
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=6&clock=60&augments=0&format=majority");
  await soloFromHome(page);
  // Your row at every frame, whether your pick is in or not.
  await page.evaluate(() => {
    const w = window as any;
    w.__row = [];
    const look = () => {
      const row = [...document.querySelectorAll<HTMLElement>(".tower-rows .tower-row.you")].find((e) => e.getClientRects().length);
      const name = row?.querySelector<HTMLElement>(".t-name-text");
      if (row && name) {
        const words = document.createRange();
        words.selectNodeContents(name);
        const [at, box] = [row.getBoundingClientRect(), name.getBoundingClientRect()];
        const seen = JSON.stringify({ wide: innerWidth, picked: !!row.querySelector(".t-check"), over: +Math.max(0, words.getBoundingClientRect().width - box.width - 0.05).toFixed(1), px: +parseFloat(getComputedStyle(name).fontSize).toFixed(2), x: +(box.x - at.x).toFixed(1), w: +box.width.toFixed(1) });
        if (!w.__row.includes(seen)) w.__row.push(seen);
      }
      requestAnimationFrame(look);
    };
    look();
  });
  for (const [width, height] of sizes) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
    const seen = async () => ((await page.evaluate(() => (window as any).__row)) as string[]).map((x) => JSON.parse(x)).filter((r) => r.wide === width);
    await expect.poll(async () => (await seen()).some((r) => !r.picked), { timeout: 30_000 }).toBe(true);
    // (Picked on the board of the moment until the pick is in: the turn before can end between reading the board and the pick, which then goes
    // nowhere. It did once on #2001's run: "49/50 picked", all waiting for you.)
    const pick = async () => {
      if ((await seen()).some((r) => r.picked)) return true;
      const fen = await page.evaluate(() => ((window as any).match.phase.board?.fen ?? null) as string | null);
      if (fen) await submitMove(page, pickMove(fen), fen);
      return (await seen()).some((r) => r.picked);
    };
    await expect.poll(pick, { timeout: 30_000 }).toBe(true);
    const rows = await seen();
    const at = `${width} x ${height}: ${JSON.stringify(rows)}`;
    expect(new Set(rows.map(({ picked: _, ...r }) => JSON.stringify(r))).size, `the same before and after your pick: ${at}`).toBe(1);
    expect(rows[0].over, `whole: ${at}`).toBe(0);
    expect(rows[0].px, `its size: ${at}`).toBeGreaterThanOrEqual(11);
    // Nor as your score changes, up to the widest there is.
    const sizesByScore = await page.evaluate(() => {
      const row = [...document.querySelectorAll<HTMLElement>(".tower-rows .tower-row.you")].find((e) => e.getClientRects().length)!;
      const pts = row.querySelector<HTMLElement>(".t-pts")!;
      const was = pts.innerHTML;
      const out = ["+0.00", "−88.88"].map((n) => {
        pts.textContent = n;
        return `${row.querySelector(".t-name")!.getBoundingClientRect().width.toFixed(1)} px, spills ${pts.scrollWidth - pts.clientWidth}`;
      });
      pts.innerHTML = was;
      return out;
    });
    expect(sizesByScore[1], `the name's room at any score, ${width} x ${height}`).toBe(sizesByScore[0]);
  }
});

/** The layout audit's 77 (Dec 23): beside the champion, "Nimzo Nina" and "Bongcloud Bea" were cut before anyone had picked. */
test("a raid's players' list on a phone, as narrow as a tower party's: the bots' names whole beside their ✓, 11 px or more, and the widest numbers clear of it", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto("/?debug&clock=60");
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
  await expect(page.locator(".bp-tower .tower-row.you")).toBeVisible();
  // (Its box: a raid's at 360 px; a tower party's, narrower for your friends' pawns, at 390 and at 360, where a name of 13 letters or more can
  // still be cut.)
  for (const wide of [null, 244, 193]) {
    const seen = await page.locator(".bp-tower").evaluate((box, { names, wide }) => {
      (box as HTMLElement).style.width = wide ? `${wide}px` : "";
      const row = box.querySelector<HTMLElement>(".tower-row.you")!;
      const cell = row.querySelector<HTMLElement>(".t-name")!;
      const name = cell.querySelector<HTMLElement>(".t-name-text")!;
      const [pts, elo] = [row.querySelector<HTMLElement>(".t-pts")!, row.querySelector<HTMLElement>(".t-elo")!];
      const was = [name.textContent, cell.style.getPropertyValue("--ems"), pts.innerHTML, elo.innerHTML];
      const pen = document.createElement("canvas").getContext("2d")!;
      pen.font = `700 100px ${getComputedStyle(name).fontFamily}`;
      const words = (e: Element) => {
        const r = document.createRange();
        r.selectNodeContents(e);
        return r.getBoundingClientRect();
      };
      let px = 99;
      const cut = names.filter((n) => {
        cell.style.setProperty("--ems", String(pen.measureText(n).width / 100));
        name.textContent = n;
        px = Math.min(px, parseFloat(getComputedStyle(name).fontSize));
        return words(name).width > name.getBoundingClientRect().width + 0.05;
      });
      pts.textContent = "−88.88";
      elo.textContent = "2888";
      const clear = { pts: words(pts).left - cell.getBoundingClientRect().right, elo: elo.getClientRects().length ? words(elo).left - words(pts).right : 99 };
      name.textContent = was[0]!;
      cell.style.setProperty("--ems", was[1]!);
      pts.innerHTML = was[2]!;
      elo.innerHTML = was[3]!;
      return { cut, px, clear };
    }, { names: BOT_NAMES.filter((n) => wide !== 193 || n.length <= 12), wide });
    const at = `${wide ?? "a raid's"} px: ${JSON.stringify(seen)}`;
    expect(seen.cut, `names cut, ${at}`).toEqual([]);
    expect(seen.px, at).toBeGreaterThanOrEqual(11);
    expect(seen.clear.pts, `the points clear of the name's cell, ${at}`).toBeGreaterThanOrEqual(0);
    expect(seen.clear.elo, `the rating clear of the points, ${at}`).toBeGreaterThanOrEqual(3);
  }
});

test("the opening allowance on the reveal: a sound move off the engine's line isn't counted, said in plain words (Dec 3) in one line at 320 px", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // The narrowest phone we support (320 px).
  const page = await (await browser.newContext({ ...devices["iPhone SE"], browserName: undefined } as any)).newPage();
  await page.goto("/?debug&pace=quick&mode=crowd&format=team&rounds=2&clock=40&augments=0");
  // (A player's first 50 v 50: the coach's lines in the status box, Dec 3.)
  await page.evaluate(() => localStorage.setItem("hunchess.crowdCoached", "0"));
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  // A first 50 v 50 coaches in the status box that says "Waiting…" (Dec 3, the first-hour review): your first pick says how to pick.
  // Each of the three lines fits the box's one line at 320 px.
  const coach = page.locator(".slot-coach");
  await expect(coach).toHaveText("Tap a piece, then a square. Your team's picks decide.");
  for (const words of ["Tap a piece, then a square. Your team's picks decide.", "You score more the closer you get to the best move.", "The lowest 16 on each side are cut after move 14."]) {
    const fit = await coach.evaluate((el, w) => {
      const was = el.textContent;
      el.textContent = w;
      const over = el.scrollWidth - el.clientWidth;
      el.textContent = was;
      return over;
    }, words);
    expect(fit, words).toBeLessThanOrEqual(0);
  }
  // A move in the engine's top 8 that gives away a little (0.5 to 6 points): under the allowance, so it counts 0.
  const { fen, top } = await engineTop(page);
  const best = (top[0] as any).expected as number;
  const sound = top.find((m: any) => (best - m.expected) * 100 >= 0.5 && (best - m.expected) * 100 <= 6);
  test.skip(!sound, "no top move in the band in this position");
  await submitMove(page, sound!.move, fen);
  await expect.poll(() => phase(page), { timeout: 60_000, intervals: [50] }).toBe("reveal");
  // Hold the reveal (solo moves on by a timer).
  await page.evaluate(() => clearTimeout((window as any).match.timer));
  // (Nov 1: the reveal's one line; the allowance is a short number there: "8 not counted", plain words since Dec 3 (was "8 forgiven").)
  const line = page.locator(".poll-result .result-text");
  await expect(line).toContainText(/ · \d+(\.\d)? not counted$/);
  await expect(line).not.toContainText(/forgiven|allowance|capped/);
  const oneLine = () =>
    line.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { text: (el as HTMLElement).innerText, spill: el.scrollWidth - el.clientWidth, height: r.height, lineHeight: parseFloat(getComputedStyle(el).lineHeight), right: r.right, left: r.left, width: innerWidth };
    });
  const forgiven = await oneLine();
  expect(forgiven.spill).toBeLessThanOrEqual(0);
  expect(forgiven.height).toBeLessThan(forgiven.lineHeight * 1.5);
  // The widest notes a move can get (refused the allowance for material; partly forgiven on a loss of nearly 100): still
  // one line, on screen.
  const notes = [
    [{ loss: 100, material: "missed" }, "counted in full"],
    [{ loss: 100, material: "gave" }, "counted in full"],
    [{ loss: 99.9, counted: 91.9 }, "8 not counted"],
  ] as const;
  for (const [patch, words] of notes) {
    await page.evaluate((patch) => {
      const m = (window as any).match;
      const me = m.phase.mine.result.players.find((p: any) => m.isYou(p.playerId));
      delete me.counted;
      delete me.material;
      Object.assign(me, patch);
      m.emit();
    }, patch);
    await expect(line).toContainText(words);
    const wide = await oneLine();
    expect(wide.spill, wide.text).toBeLessThanOrEqual(0);
    expect(wide.height, wide.text).toBeLessThan(wide.lineHeight * 1.5);
    expect(wide.left, wide.text).toBeGreaterThanOrEqual(0);
    expect(wide.right, wide.text).toBeLessThanOrEqual(wide.width);
  }
});

test("online, once you're out, a later cut says so (not \"You're through\") and the gavel strikes again", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // A lobby of one (and 99 bots) where you never pick: -25 a move puts you at the bottom of your team. (?afk=0: the miss
  // as before Nov 4, CrowdMisses off; since then a miss scores the team's lowest, and the 4th takes you out of the match.)
  await page.goto("/?debug&pace=quick&mode=crowd&format=team&rounds=1&clock=4&afk=0");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /Start with 1 player/ }).click();
  const cut = () => page.evaluate(() => {
    const p = (window as any).match?.phase;
    return p?.kind === "stageBreak" ? { stage: p.stage as number, youOut: p.youOut as boolean, out: p.knockedOut.length as number } : null;
  });
  let outAt: number | null = null;
  await expect
    .poll(async () => {
      const c = await cut();
      if (c?.youOut) outAt = c.stage;
      return outAt;
    }, { timeout: 3 * 60_000, intervals: [200] })
    .not.toBeNull();
  // The cut you went out at (the 50 v 50 rework's cut screen, C3; mockup crowd-cut): your place, the gap to the last one
  // through, why, who's still in, and at its foot Spectate and Leave the match side by side.
  await expect(page.locator(".crowd-cut .co-title")).toHaveText(/^You're out: \d+(st|nd|rd|th) of 100$/, { timeout: 5000 });
  await expect(page.locator(".crowd-cut .co-sub")).toHaveText(/^Cut at move \d+ · \d+\.\d\d behind the last one through$/);
  await expect(page.getByRole("button", { name: /Why was I cut\?/ })).toBeEnabled();
  await expect(page.locator(".crowd-cut .co-still")).toContainText("Still in:");
  const foot = () =>
    page.evaluate(() => {
      const r = (sel: string) => {
        const b = document.querySelector(sel)!.getBoundingClientRect();
        return { x: Math.round(b.x), y: Math.round(b.y + scrollY), w: Math.round(b.width), h: Math.round(b.height) };
      };
      return { spectate: r(".crowd-cut .co-spectate"), leave: r(".crowd-cut .co-leave"), still: r(".crowd-cut .co-still") };
    });
  // (The headline counts who's really left, both sides, ties at the line included: Dec 21.)
  await expect(page.locator(".crowd-cut .cut-head")).toContainText(
    await page.evaluate(() => {
      const ph = (window as any).match.phase;
      const cut = new Set(ph.knockedOut.map((p: any) => p.id));
      const left = ph.standings.filter((p: any) => !p.out && !cut.has(p.id));
      const black = left.filter((p: any) => p.team === "b").length;
      return `${left.length - black} v ${black} next`;
    }),
  );
  const first = await foot();
  // Side by side, Spectate on the left, both whole on the screen.
  expectSameBoxes(first.spectate.y, first.leave.y);
  expect(first.spectate.x + first.spectate.w).toBeLessThanOrEqual(first.leave.x);
  expect(first.leave.x + first.leave.w).toBeLessThanOrEqual(page.viewportSize()!.width);
  // "Why was I cut?" stays open until you close it, though the break ends meanwhile (Dec 31: it went with the cut's screen, mid-read).
  await page.getByRole("button", { name: /Why was I cut\?/ }).click();
  // Not tapping either is spectating: once the break ends, the live board as the team not picking sees it (the server's watching
  // rounds go to those cut too).
  await expect.poll(() => phase(page), { timeout: 60_000, intervals: [200] }).toMatch(/^(watching|scoring|reveal)$/);
  await expect(page.locator(".breakdown h2")).toHaveText("Why you went out");
  await page.locator(".breakdown").getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".breakdown")).toHaveCount(0);
  await expect(page.locator(".opening-name")).toContainText("You're watching", { timeout: 30_000 });
  // A later cut that puts players out, watched from the sidelines: a new judgment (the doomed pawns glow before the
  // gavel lands). (Ties at the line go through, so a cut early on, when the opening allowance leaves many level, may put
  // nobody out and strike nothing: docs/decisions/2026-10-15-flaky-e2e-batch.md.)
  await expect
    .poll(async () => {
      const c = await cut();
      return c && c.stage > outAt! && c.out > 0 ? c.stage : -1;
    }, { timeout: 90_000, intervals: [100] })
    .toBeGreaterThan(outAt!);
  await expect(page.locator(".crowd-cut .grid-pawn.doomed").first()).toBeVisible({ timeout: 1000 });
  await expect(page.locator(".crowd-cut .grid-pawn.cut-now").first()).toBeVisible({ timeout: 5000 });
  // It says you went out before, not that you're through; the two buttons are where they were (Eric, Nov 16: always both,
  // never moving), and the still-in box keeps its size.
  await expect(page.locator(".crowd-cut .co-sub")).toHaveText(/^You went out earlier · /);
  await expect(page.locator(".crowd-cut .safe-msg")).toHaveCount(0);
  await expect(page.locator(".crowd-cut")).not.toContainText("You're through");
  const later = await foot();
  for (const k of ["spectate", "leave", "still"] as const) for (const d of ["x", "y", "w", "h"] as const) expect(Math.abs(later[k][d] - first[k][d]), `${k}.${d}`).toBeLessThanOrEqual(1);
});

/** Dec 23, the fresh-eyes report: it said "A draw", with no place. */
test("cut from a bots' 50 v 50, \"Why was I cut?\" closed, then Skip to your result: \"Out at move N\" over your place, never a draw", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  // You never pick (?afk=0: a miss sinks you, and never removes you), so the first cut takes you. (?rounds=1 cuts before the
  // schedule's move, which the end names: solo-cut-out.test.ts holds the two together in a real schedule.)
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=1&clock=3&afk=0&augments=0");
  await soloFromHome(page);
  await expect(page.locator(".crowd-cut .co-title")).toHaveText(/^You're out: \d+(st|nd|rd|th) of 100$/, { timeout: 2 * 60_000 });
  const place = (await page.locator(".crowd-cut .co-title").textContent())!.replace("You're out: ", "");
  await page.getByRole("button", { name: /Why was I cut\?/ }).click();
  await page.locator(".breakdown").getByRole("button", { name: "Close" }).click();
  await page.getByRole("button", { name: "Skip to your result" }).click({ timeout: 60_000 });
  await expect(page.getByTestId("es-title")).toHaveText(/^Out at move \d+$/);
  await expect(page.getByTestId("es-line")).toHaveText(place);
  // (Those two say it all: no line under them.)
  await expect(page.locator(".results .left-line")).toHaveCount(0);
});

test("\"Why was I cut?\" still open as the match ends goes, so the results aren't under it (Dec 31)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=1&clock=3&afk=0&augments=0");
  await soloFromHome(page);
  await page.getByRole("button", { name: /Why was I cut\?/ }).click({ timeout: 2 * 60_000 });
  await expect(page.locator(".breakdown h2")).toHaveText("Why you went out");
  await page.evaluate(() => (window as any).match.resign());
  await expect(page.getByTestId("es-title")).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".breakdown h2")).toHaveCount(0);
});

test("\"Turn on chat?\" opened in a match stays open as the match moves on, until you answer it (Dec 31)", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "desktop", "a computer's column shows the chat's field");
  await page.goto("/?debug&pace=quick&mode=crowd&format=team&rounds=1&clock=6&augments=0");
  await createLobbyFromHome(page);
  await page.getByRole("button", { name: /Start with 1 player/ }).click();
  const phase = () => page.evaluate(() => String((window as any).match?.phase.kind));
  await expect.poll(phase, { timeout: 90_000 }).toBe("play");
  await page.locator(".qtype-lock:visible").first().click();
  const ask = page.getByRole("dialog", { name: "Turn on chat?" });
  await expect(ask).toBeVisible();
  // (Each phase's screen has a chat of its own, and the window went with the one it was opened from.)
  const seen = [await phase()];
  while (seen.length < 6) {
    await expect.poll(phase, { timeout: 30_000, intervals: [100] }).not.toBe(seen.at(-1));
    seen.push(await phase());
    await expect(ask, seen.join(" → ")).toBeVisible();
  }
  await ask.getByRole("button", { name: "Not now" }).click();
  await expect(ask).toBeHidden();
  // (The screen between stages, "You're out", has no chat: answered there, the field is back with the next board. Jan 2.)
  await expect(page.locator(".qtype-lock:visible").first()).toBeVisible({ timeout: 30_000 });
});

test("a miss's words on a computer: whole on one line, above the chat (Dec 24)", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a computer's column");
  await page.goto("/?debug&pace=quick&mode=crowd&clock=6&augments=0");
  await soloFromHome(page);
  const line = page.locator(".poll-result", { hasText: "Missed" }).locator(".result-text");
  await expect(line).toBeVisible({ timeout: 60_000 });
  // (One line is 18 to 20 px, by the machine's fonts; two are 36 or more.)
  const seen = await line.evaluate((el) => ({ words: (el as HTMLElement).innerText.trim(), high: el.getBoundingClientRect().height }));
  expect(seen.words).toBe("Missed: a safe pick (1 of 3)");
  expect(seen.high).toBeLessThan(30);
});

test("50 v 50's AFK rule (Eric, Nov 4): each miss says the move picked for you (a safe one (1 of 3), from the 3rd a random one: the timeout limit, Dec 3), whole on one line at 390 and 320 px, scores your team's lowest and never counts in the vote; the 4th removes you", async ({ page }) => {
  test.setTimeout(5 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const stills = process.env.CROWD_AFK_STILLS;
  // You never pick (bots fill the other 99 seats, and they always do).
  await page.goto("/?debug&pace=quick&mode=crowd&clock=6&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toMatch(/play|watching/);
  // Every frame from here: each miss's reveal, as the screen and the match have it.
  await page.evaluate(() => {
    const w = window as any;
    w.__misses = [];
    const tick = () => {
      const m = w.match;
      const ph = m?.phase;
      const el = document.querySelector(".poll-result") as HTMLElement | null;
      if (ph?.kind === "reveal" && el && /Missed/.test(el.textContent ?? "")) {
        const me = ph.mine.result.players.find((p: any) => m.isYou(p.playerId));
        if (me?.missNo && !w.__misses.some((x: any) => x.n === me.missNo)) {
          const real = ph.mine.result.players.filter((p: any) => p.move !== null);
          const shown = [...el.querySelectorAll(".result-text > span")].filter((s) => getComputedStyle(s).display !== "none");
          w.__misses.push({
            n: me.missNo,
            width: innerWidth,
            line: shown.map((s) => s.textContent).join(""),
            clip: el.scrollWidth - el.clientWidth,
            move: me.move,
            defaultMove: me.defaultMove,
            score: me.roundScore,
            low: Math.min(...real.map((p: any) => p.roundScore - (p.brilliantBonus ?? 0))),
            votes: document.querySelector(".opening-name")?.textContent ?? "",
            real: real.length,
            team: ph.mine.playerIds.length,
          });
        }
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  });
  const misses = () => page.evaluate(() => (window as any).__misses as any[]);
  // The first at 390 px, the second at 320 (the short words), the third at 390 again.
  await expect.poll(async () => (await misses()).length, { timeout: 90_000 }).toBe(1);
  await page.setViewportSize({ width: 320, height: 700 });
  await expect.poll(async () => (await misses()).length, { timeout: 90_000 }).toBe(2);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".poll-result")).toContainText("(3 of 3)", { timeout: 90_000 });
  if (stills) await page.screenshot({ path: `${stills}/miss-line-phone.png` });
  await expect.poll(async () => (await misses()).length, { timeout: 10_000 }).toBe(3);
  const seen = await misses();
  expect(seen.map((x) => x.n)).toEqual([1, 2, 3]);
  expect(seen.map((x) => x.line)).toEqual(["Missed: a safe move was picked (1 of 3)", "Missed: a safe pick (2 of 3)", "Missed: a random move was picked (3 of 3)"]);
  for (const x of seen) {
    // Whole on its one line.
    expect(x.clip, `${x.width} px: ${x.line}`).toBeLessThanOrEqual(0);
    // A move was picked for you, but your move is none: it never counts in the vote (the line over the board counts the
    // real picks: everyone on the team but you).
    expect(x.move).toBeNull();
    expect(x.defaultMove).toBeTruthy();
    expect(x.real).toBe(x.team - 1);
    expect(x.votes).toContain(`${x.real} votes`);
    // Your score: the lowest of your team's real picks.
    expect(x.score).toBe(x.low);
  }
  // The 4th: removed for being away, as resigning (out in the last place still open; solo, the match stops there).
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("results");
  await expect(page.getByRole("heading", { name: "Removed for being away" })).toBeVisible();
  await expect(page.locator(".left-line")).toHaveText(/^You missed 4 moves\. Out in \d+(st|nd|rd|th) place of 100\.$/);
  expect(await page.evaluate(() => (window as any).match.phase.left)).toMatchObject({ how: "afk", misses: 4 });
  if (stills) await page.screenshot({ path: `${stills}/removed-phone.png` });
});

test("Crowd 50 v 50: plays your team's turns, watches the other team's, survives cuts, to the game's end (the 1 v 1, the move limit) and results", async ({ page }) => {
  test.setTimeout(10 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  // Two rounds a stage (one move: one ply for each team; a real match's are longer, CROWD_STAGE_ROUNDS). With one, a stage is a
  // single ply, so at the first cut the team that hasn't moved yet is all tied on 0 and its cut is a coin flip: you
  // could go out before ever playing. Since the rework (C2): 8 cuts by move 8, then the 1 v 1 to a test's move limit (?limit=12).
  await page.goto("/?debug&pace=quick&mode=crowd&rounds=2&clock=20&augments=0&limit=12");
  await soloFromHome(page);
  const seen = new Set<string>();
  const stopAt = Date.now() + 9 * 60_000;
  while (Date.now() < stopAt) {
    const p = await phase(page);
    seen.add(p);
    if (p === "results") break;
    if (p === "play") {
      // The game starts from the initial position, with no other boards beside it.
      await expect(page.locator(".boards-strip")).toHaveCount(0);
      // The best move if the engine answers within 12 s, searched in the page and polled for (engineTop: no evaluate
      // held open over a search, .claude/LESSONS.md "A navigation that never happened"); any legal move otherwise (a
      // busy test machine mustn't miss the clock).
      const best = await engineTop(page, "judged", 12_000).catch(() => null);
      const pick = best?.top[0]
        ? { fen: best.fen, move: best.top[0].move }
        : await page.evaluate(() => {
            const m = (window as any).match;
            if (m.phase.kind !== "play") return null;
            // (A teammate bot's planned pick is a legal move in the same position.)
            return { fen: m.phase.board.fen as string, move: [...(m.runner.planned?.values() ?? [])][0] as string };
          });
      await submitMove(page, pick?.move, pick?.fen);
    } else if (p === "reveal") {
      // The live poll shows (unless the short quick-pace reveal has already moved on).
      await expect.poll(async () => (await phase(page)) !== "reveal" || (await page.locator(".poll-row").first().isVisible())).toBe(true);
      if (await page.locator(".poll-row").count()) seen.add("poll");
      // (Your row's mark is a straight bar at its left edge: round corners bent it into your move, "(Nd4". Dec 31.)
      const corner = await page.evaluate(() => { const r = document.querySelector(".poll-row.you"); return r && getComputedStyle(r).borderTopLeftRadius; });
      if (corner !== null) expect(corner, "your row's mark is straight").toBe("0px");
    }
    await page.waitForTimeout(250);
  }
  expect(await phase(page)).toBe("results");
  for (const k of ["play", "watching", "reveal", "poll", "stageBreak"]) expect(seen.has(k)).toBe(true);
  // The headline (Dec 3, the first-hour review): out at a cut, "Out at move N" over your place; in at the end, your team's result. A gold
  // Play again between your row and the table of everyone, the only one on the page (Home is under the rewards).
  const out = await page.evaluate(() => ((window as any).match.standings().find((s: any) => s.isYou)?.outAtMove ?? null) as number | null);
  await expect(page.getByTestId("es-title")).toHaveText(out === null ? /^(Victory!|Defeat|A draw)$/ : `Out at move ${out}`);
  if (out !== null) await expect(page.getByTestId("es-line")).toHaveText(/^\d+(st|nd|rd|th) of 100$/);
  // (How the game ended, in a line of its own only where the headline is where you went out.)
  await expect(page.locator(".team-result")).toHaveCount(out === null ? 0 : 1);
  await expect(page.getByRole("button", { name: "Play again" })).toHaveCount(1);
  const [yourRow, again, chart] = await Promise.all([".pod-you", ".pod-again", ".pod-chart"].map(async (sel) => (await page.locator(sel).boundingBox())!));
  expect(again!.y).toBeGreaterThanOrEqual(yourRow!.y + yourRow!.height);
  expect(again!.y + again!.height).toBeLessThanOrEqual(chart!.y);
  // Everyone placed 1-100.
  const places = await page.evaluate(() => (window as any).match.runner.state.players.map((p: any) => p.placement).sort((a: number, b: number) => a - b));
  expect(places).toEqual(Array.from({ length: 100 }, (_, i) => i + 1));
  // The sizes below: a phone's at this project's 3 real pixels to one, a computer's window at 1. (At 3, 2000 × 1100 was a page of
  // 6000 × 3300, a size no device has, and a click right after it once never came back: Dec 22. Every size goes this way, never by
  // setViewportSize too, which skips a size it set last.)
  const cdp = await page.context().newCDPSession(page);
  const showAt = (w: number, h: number) =>
    cdp.send("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: w >= 1280 ? 1 : 3, mobile: true, screenWidth: w, screenHeight: h, screenOrientation: w > h ? { angle: 90, type: "landscapePrimary" } : { angle: 0, type: "portraitPrimary" } });
  // The podium results (the rework, C3; mockup crowd-podium) at 320, 390 and 1280: 2nd left, 1st (tallest) in the middle, 3rd
  // right, each a dressed pawn with name and points a move; the best player's line on one line; your row; the chart of all 100 in
  // a fixed box, your row pinned in view at its foot; nothing past the screen's edge.
  for (const [w, h] of [[320, 568], [390, 844], [1280, 800]] as const) {
    await showAt(w, h);
    // (A frame or two for what lays itself out on a resize; once, at 320, the page was 19 px wide just after it.)
    await page.waitForTimeout(400);
    // (A pawn is its svg, or for an undressed white pawn its <piece>: since Dec 11 an empty item layer isn't drawn, #1367.)
    const pod = await page.evaluate(() => {
      const r = (el: Element | null) => (el ? el.getBoundingClientRect() : null);
      const steps = [...document.querySelectorAll(".pod-steps .pod-step")].map((s) => ({ cls: s.className, x: r(s)!.x, block: r(s.querySelector(".pod-block"))!.height, pawn: !!s.querySelector(".pod-pawn svg, .pod-pawn piece"), name: (s.querySelector(".pod-name") as HTMLElement).innerText, pts: (s.querySelector(".pod-pts") as HTMLElement).innerText, ptsClip: s.querySelector(".pod-pts")!.scrollWidth > s.querySelector(".pod-pts")!.clientWidth + 1 || s.querySelector(".pod-pts")!.getBoundingClientRect().height > 24, nameClip: s.querySelector(".pod-name")!.scrollWidth > s.querySelector(".pod-name")!.clientWidth + 1 }));
      const chart = r(document.querySelector(".pod-chart"))!;
      const you = r(document.querySelector(".pod-chart .pod-row.you"))!;
      const best = document.querySelector(".pod-best") as HTMLElement;
      const pageBox = r(document.querySelector(".podium"))!;
      return { steps, chart: { top: chart.top, bottom: chart.bottom, h: chart.height }, you: { top: you.top, bottom: you.bottom }, rows: document.querySelectorAll(".pod-chart .pod-row:not(.pod-title):not(.pod-cols)").length, bestText: best.innerText, bestH: best.getBoundingClientRect().height, bestLine: parseFloat(getComputedStyle(best).lineHeight) || 20, bestClip: best.scrollWidth > best.clientWidth + 1, spill: document.documentElement.scrollWidth - innerWidth, wide: [...document.querySelectorAll("body *")].filter((e) => {
        if (e.getBoundingClientRect().right <= innerWidth + 0.5) return false;
        for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) if (getComputedStyle(p).overflowX !== "visible") return false;
        return true;
      }).slice(0, 5).map((e) => `${e.tagName}.${e.className} ${Math.round(e.getBoundingClientRect().right)}`), podRight: pageBox.right, podLeft: pageBox.left, youRow: (document.querySelector(".pod-you") as HTMLElement).innerText, midClip: (() => {
        const mid = document.querySelector(".pod-you-mid > span") as HTMLElement;
        return mid.scrollWidth > mid.clientWidth + 1;
      })() };
    });
    const at = `${w} px`;
    expect(pod.steps.map((s) => s.cls.match(/pod-(\d)/)![1]), at).toEqual(["2", "1", "3"]);
    expect(pod.steps[1]!.block, at).toBeGreaterThan(pod.steps[0]!.block);
    expect(pod.steps[0]!.block, at).toBeGreaterThan(pod.steps[2]!.block);
    for (const s of pod.steps) {
      expect(s.pawn, `${at}: ${s.name}'s pawn`).toBe(true);
      expect(s.pts, at).toMatch(/^lost \d+\.\d\d a move$/);
      expect(s.ptsClip, `${at}: "${s.pts}" whole`).toBe(false);
    }
    expect(pod.bestText, at).toMatch(/Best player: /);
    expect(pod.bestH, `${at}: the best player's line is one line`).toBeLessThan(pod.bestLine * 1.6);
    expect(pod.youRow, at).toMatch(/^\d+(st|nd|rd|th)/);
    // (No rank box in your row since Dec 14: the rewards' rank row under the podium shows your RP once. Your row's middle is whole.)
    expect(pod.youRow, at).not.toContain("RP");
    expect(pod.midClip, `${at}: "You · out at move N" whole`).toBe(false);
    expect(pod.rows, at).toBe(100);
    expect(Math.round(pod.chart.h), `${at}: the chart's box`).toBe(330);
    expect(pod.you.top, `${at}: your row in the chart's view`).toBeGreaterThanOrEqual(pod.chart.top - 0.5);
    expect(pod.you.bottom, `${at}: your row in the chart's view`).toBeLessThanOrEqual(pod.chart.bottom + 0.5);
    expect(pod.spill, `${at}: no sideways scroll (${pod.wide.join(", ")})`).toBeLessThanOrEqual(0);
    expect(pod.podLeft, at).toBeGreaterThanOrEqual(0);
    expect(pod.podRight, at).toBeLessThanOrEqual(w);
  }
  // "Your game, move by move" (Eric, Dec 2: on a 2000 px window the 640 px panel let the end screen's boards show cut off either side of
  // it): the panel covers the whole window, its column in the middle; every point of the window is the panel's.
  for (const [w, h] of [[2000, 1100], [390, 844]] as const) {
    await showAt(w, h);
    await page.getByRole("button", { name: /^(Your game, move by move|Why you went out)$/ }).click();
    const panel = page.getByRole("dialog", { name: "Your game, move by move" });
    await expect(panel).toBeVisible();
    const leaks = await page.evaluate(() => {
      const out: string[] = [];
      for (let i = 0; i <= 10; i++)
        for (let j = 0; j <= 10; j++) {
          const x = Math.min(innerWidth - 1, (innerWidth * i) / 10);
          const y = Math.min(innerHeight - 1, (innerHeight * j) / 10);
          const el = document.elementFromPoint(x, y);
          if (!el?.closest(".breakdown")) out.push(`${Math.round(x)},${Math.round(y)}: ${el?.tagName}.${el?.className}`);
        }
      return out.slice(0, 5);
    });
    expect(leaks, `${w} px: nothing of the end screen beside the panel`).toEqual([]);
    const col = await panel.locator(".breakdown-head").boundingBox();
    expect(col!.width, `${w} px: the panel's column`).toBeLessThanOrEqual(608.5);
    await panel.getByRole("button", { name: "Close" }).click();
  }
});

test("50 v 50's vote box is a standing skeleton (Eric, Nov 25): its cap's rows wait gray, the reveal fills them in place, nothing moves", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.goto("/?debug&pace=quick&mode=crowd&clock=6&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 30_000 }).toMatch(/play|watching/);
  const computer = test.info().project.name === "desktop";
  // The slot, the board, the rows (s: skeleton, f: filled) and their tops, in the screen's middle box whichever phase has it.
  const geo = () =>
    page.evaluate(() => {
      const box = document.querySelector(".screen.game > .poll, .screen.game > .play-footer") as HTMLElement;
      const rect = (e: Element | null) => (e ? Math.round(e.getBoundingClientRect().top) + "/" + Math.round(e.getBoundingClientRect().height) : "");
      const rows = [...box.querySelectorAll(".poll-row")];
      return { kind: box.className, box: rect(box), nav: rect(box.querySelector(".history-nav")), board: rect(document.querySelector(".board-row")), under: rect(document.querySelector(".screen.game > .under-board")), rows: rows.map((r) => (r.classList.contains("skel") ? "s" : "f") + rect(r)) };
    });
  // The box waits in the slot as its cap's skeleton rows (four to six by the screen's height; a phone's under the power-up row,
  // round 2), the status line under them.
  await expect.poll(async () => (await geo()).rows.join(" "), { timeout: 10_000 }).toMatch(/^(s\S+ ){3,5}s\S+$/);
  const before = await geo();
  await expect.poll(() => phase(page), { timeout: 60_000, intervals: [50] }).toBe("reveal");
  const after = await geo();
  expect(after.kind).toBe("poll");
  // The cap's rows, as many as before, filled top down, the rest skeleton; the box, the board and the scoreboard where they were.
  expect(after.rows).toHaveLength(before.rows.length);
  expect(after.rows.join(" ")).toMatch(/^f\S+( f\S+)*( s\S+)*$/);
  expectSameBoxes([after.box, after.board, after.under], [before.box, before.board, before.under]);
  // The rows at the same places, and the power-up row on top through the reveal (a phone's; a computer's too since its frame, Nov 26).
  expect(after.rows.map((r) => r.slice(1))).toEqual(before.rows.map((r) => r.slice(1)));
  expect(after.nav, computer ? "a computer: the power-ups row atop the column" : "a phone").toBe(before.nav);
  expect(after.nav).not.toBe("");
});

test("a long move in the 50 v 50's votes (Dec 31: \"axb1=Q+\" ran up to its bar) is whole, 5 px clear of its bar and never under 11 px, at every key size; the others keep their size", async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await page.goto("/?debug&mode=crowd&clock=20&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("play");
  // A position with the longest moves in it (a capture that promotes with check, castling long with check, two knights to one square),
  // put on the board as the other team's turn ends, and your teammates' picks spread over them.
  const at = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  await submitMove(page, pickMove(at, { byName: true }), at);
  const long = await page.waitForFunction(
    (was) => {
      const m = (window as any).match;
      const board = [...m.runner.boards.values()][0] as any;
      const [, side, , , , n] = board.fen.split(" ");
      if (m.phase.kind !== "reveal" || side !== was.split(" ")[1]) return null;
      board.fen = side === "w" ? `1n1k4/P5pp/2p5/4N3/1N6/8/5PPP/R3K3 w Q - 0 ${n}` : `r3k3/5ppp/8/1n6/4n3/2P5/p5PP/1N1K4 b q - 0 ${n}`;
      board.bases = [{ ply: board.history.length, fen: board.fen }];
      board.captures = [];
      board.lastMove = null;
      return { fen: board.fen as string, moves: side === "w" ? ["a7b8q", "e1c1", "b4c6", "a7a8q"] : ["a2b1q", "e8c8", "b5c3", "a2a1q"] };
    },
    at,
    { timeout: 60_000, polling: 30 },
  );
  const { fen, moves } = (await long.jsonValue())!;
  await expect.poll(() => phase(page), { timeout: 60_000, intervals: [30] }).toBe("play");
  await page.evaluate((moves) => {
    const planned = (window as any).match.runner.planned as Map<string, string>;
    [...planned.keys()].forEach((id, i) => planned.set(id, moves[i % moves.length]!));
  }, moves);
  await submitMove(page, moves[0], fen);
  await expect(page.locator(".poll-row.you")).toBeVisible({ timeout: 60_000 });
  const phone = test.info().project.name === "phone";
  for (const { width, height } of KEY_SIZES.filter((k) => k.mobile === phone)) {
    await page.setViewportSize({ width, height });
    // (Read once, a few frames after the resize: a retry would run past the reveal.)
    const seen = await page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
      return [...document.querySelectorAll<HTMLElement>(".poll-row:not(.skel)")].map((row) => {
        const move = row.querySelector<HTMLElement>(".poll-move")!;
        const words = document.createRange();
        words.selectNodeContents(move);
        const clear = row.querySelector(".poll-bar")!.getBoundingClientRect().left - words.getBoundingClientRect().right;
        return { move: move.textContent!, clear, lines: words.getClientRects().length, px: parseFloat(getComputedStyle(move).fontSize), full: parseFloat(getComputedStyle(row).fontSize) };
      });
    });
    expect(seen.map((r) => r.move).join(" "), `${width}x${height}`).toMatch(/axb[18]=Q\+/);
    for (const r of seen) expect(r.lines, `${width}x${height}: ${r.move} on one line`).toBe(1);
    for (const r of seen) expect(r.clear, `${width}x${height}: ${r.move}, px clear of its bar`).toBeGreaterThanOrEqual(5);
    for (const r of seen) expect(r.px, `${width}x${height}: ${r.move}`).toBeGreaterThanOrEqual(11);
    // (Up to five letters always fit; "Nbxc3+" is a hair too wide for a computer's column.)
    for (const r of seen.filter((r) => r.move.length < 6)) expect(r.px, `${width}x${height}: ${r.move} keeps its size`).toBe(r.full);
    if (process.env.LONG_STILLS) await page.locator(".poll").screenshot({ path: `${process.env.LONG_STILLS}/${width}x${height}.png` });
  }
});

test("the 50 v 50's ghosts (Dec 23): different moves to one square share one name and one +N, so no name or count lies on another, at every key size", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  await page.goto("/?debug&pace=quick&mode=crowd&augments=0");
  await soloFromHome(page);
  await expect.poll(() => page.evaluate(() => !!(window as any).match?.standings?.().length), { timeout: 60_000 }).toBe(true);
  // The live picks from here on: two moves to d4 by five players, and one each to the squares beside and above it.
  await page.evaluate(() => {
    const m = (window as any).match;
    const ids = m.standings().filter((s: any) => !s.isYou).slice(0, 9).map((s: any) => s.id);
    const moves = ["d2d4", "d2d4", "e2d4", "e2d4", "e2d4", "c2c4", "c2c4", "e2d5", "e2d5"];
    m.livePicks = () => (m.phase.kind === "play" ? null : ids.map((playerId: string, i: number) => ({ playerId, move: moves[i], at: 0 })));
    m.emit();
  });
  for (const { name, width, height } of KEY_SIZES) {
    await page.setViewportSize({ width, height });
    // (The ghosts show while the other team chooses, or once your own move is in.)
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const box = (e: Element) => ({ text: e.textContent, r: e.getBoundingClientRect() });
            const tags = [...document.querySelectorAll(".crowd-layer.faint .crowd-tag")].map(box);
            const all = [...tags, ...[...document.querySelectorAll(".crowd-layer.faint .crowd-count")].map(box)];
            const over = all.flatMap((a, i) => all.slice(i + 1).filter((b) => Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0.5 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0.5).map((b) => `${a.text} over ${b.text}`));
            return { names: tags.length, counts: all.slice(tags.length).map((c) => c.text).sort(), over };
          }),
        { timeout: 40_000, intervals: [100], message: name },
      )
      .toEqual({ names: 3, counts: ["+1", "+1", "+4"], over: [] });
  }
});

test("the 50 v 50's names on the top row (Dec 23): each inside the board and its own square, clear of its +N and of the names under it, corners and g and h files too, at every key size, and a raid's on the small window's board", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  test.skip(test.info().project.name !== "phone", "one run is enough");
  const bad: string[] = [];
  // (A computer's sizes in a mouse window: as a touch tablet, 900 x 700 is laid out 1366 px wide. The raid's board there has 50 px squares, a
  // phone's, in a window that isn't one.)
  await Promise.all(
    [
      { raid: false, mobile: true, sizes: KEY_SIZES.filter((z) => z.mobile) },
      { raid: false, mobile: false, sizes: KEY_SIZES.filter((z) => !z.mobile) },
      { raid: true, mobile: false, sizes: KEY_SIZES.filter((z) => z.name === "small window") },
    ].map(async ({ raid, mobile, sizes }) => {
      const { width, height } = sizes[0]!;
      const page = await (await browser.newContext({ viewport: { width, height }, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 })).newPage();
      if (raid) {
        await page.goto("/?debug&pace=quick&clock=60&laststand=0&boss=gingerbread");
        await openBossRaid(page);
        await page.getByRole("button", { name: /^Play with bots/ }).click();
      } else {
        await page.goto("/?debug&pace=quick&mode=crowd&augments=0");
        await soloFromHome(page);
      }
      bad.push(...(await topNames(page, sizes, raid ? "raid, " : "")));
    }),
  );
  expect(bad).toEqual([]);
});

/** What's wrong with the names of picks on the board's top row, at each size (the picks are ours; the match is held just after your move). */
async function topNames(page: Page, sizes: typeof KEY_SIZES, of: string): Promise<string[]> {
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase?.kind), { timeout: 90_000 }).toBe("play");
  // The picks: on the top row two each to its corners, g and d, one to f, and two and one under g and d; names of one line and two.
  await page.evaluate(() => {
    const m = (window as any).match;
    const ids = m.standings().filter((s: any) => !s.isYou).slice(0, 12).map((s: any) => s.id);
    const to = () => {
      const [top, under] = document.querySelector(".hb.orientation-black") ? ["1", "2"] : ["8", "7"];
      return [`a${top}`, `h${top}`, `g${top}`, `d${top}`, `f${top}`, `g${under}`, `d${under}`].flatMap((sq, i) => (i === 4 || i === 6 ? [sq] : [sq, sq]));
    };
    const names = ["Skewer Sue", "Rookie", "Coffeehousewhale", "Zugzwang Zoe"];
    const real = m.nameOf.bind(m);
    m.nameOf = (id: string) => (ids.includes(id) ? names[ids.indexOf(id) % 4] : real(id));
    m.livePicks = () => ids.map((playerId: string, i: number) => ({ playerId, move: `e2${to()[i]}`, at: 0 }));
    const held = { kind: "scoring", board: m.phase.board, move: null };
    Object.defineProperty(m, "phase", { get: () => held, set: () => {} });
    m.emit();
  });
  const bad: string[] = [];
  for (const { name, width, height } of sizes) {
    await page.setViewportSize({ width, height });
    let wrong: string[] = [];
    const look = () =>
      page.evaluate(() => {
        const board = document.querySelector(".crowd-layer.faint")?.getBoundingClientRect();
        const box = (e: Element) => ({ text: e.textContent!, r: e.getBoundingClientRect() });
        const tags = [...document.querySelectorAll(".crowd-layer.faint .crowd-tag")].map(box);
        const all = [...tags, ...[...document.querySelectorAll(".crowd-layer.faint .crowd-count")].map(box)];
        if (!board || tags.length !== 7 || all.length !== 12) return [`${tags.length} names and ${all.length - tags.length} counts`];
        const square = board.width / 8;
        return all.flatMap((a, i) => [
          ...(i < 5 && a.r.top > board.top + square ? [`${a.text} not on the top row`] : []),
          ...(a.r.top < board.top - 0.5 || a.r.left < board.left - 0.5 || a.r.right > board.right + 0.5 ? [`${a.text} off the board by ${Math.round(board.top - a.r.top)} px`] : []),
          ...(Math.floor((a.r.left + 0.5 - board.left) / square) !== Math.floor((a.r.right - 0.5 - board.left) / square) ? [`${a.text} wider than its square`] : []),
          ...all.slice(i + 1).flatMap((b) => (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 0.5 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 0.5 ? [`${a.text} over ${b.text}`] : [])),
        ]);
      });
    // (A count pops in a little larger.)
    await expect.poll(async () => !(wrong = await look())[0]?.endsWith("counts"), { timeout: 40_000, intervals: [100], message: name }).toBe(true);
    for (let i = 0; i < 8 && wrong.length; i++) {
      await page.waitForTimeout(100);
      const next = await look();
      if (!next[0]?.endsWith("counts")) wrong = next;
    }
    if (wrong.length) bad.push(`${of}${name}: ${wrong.join("; ")}`);
  }
  return bad;
}

/** Each players' list as it was painted in its first second: its height, and the height it's going to. */
async function recordLists(page: Page) {
  await page.addInitScript(() => {
    const since = new Map<Element, number>();
    const seen = ((window as any).__lists = [] as { at: number; tall: number; full: number }[]);
    // (A message right after the frame's own work reads what that frame painted; an animation frame reads the one before.)
    const painted = new MessageChannel();
    painted.port1.onmessage = () => {
      for (const e of document.querySelectorAll<HTMLElement>(".tower-rows")) {
        if (!e.getClientRects().length) continue;
        if (!since.has(e)) since.set(e, performance.now());
        const at = Math.round(performance.now() - since.get(e)!);
        if (at < 1000) seen.push({ at, tall: Math.round(e.getBoundingClientRect().height), full: Math.round(parseFloat(e.style.height)) });
      }
    };
    const frame = () => {
      painted.port2.postMessage(0);
      requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  });
  return async (what: string) => {
    await expect.poll(() => page.evaluate(() => (window as any).__lists.length), { message: `${what}: a list on the screen`, timeout: 30_000 }).toBeGreaterThan(5);
    // (Its first five frames: one row growing to its full height takes about 30.)
    const first = await page.evaluate(() => (window as any).__lists.splice(0).slice(0, 5));
    for (const f of first) expect(f.tall, `${what}: the list's height ${f.at} ms after it shows: ${JSON.stringify(first)}`).toBe(f.full);
  };
}

test("a phone's players' list has its full height from its first frame (Dec 24: it opened from one row in half a second): a raid beginning, reloaded, and back from Moves", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  const wholeAtOnce = await recordLists(page);
  await page.goto("/?debug&clock=60");
  await openBossRaid(page);
  await page.getByRole("main").getByRole("button", { name: /^Join a Boss Battle/ }).click();
  await expect.poll(() => phase(page), { timeout: 90_000 }).toBe("play");
  await wholeAtOnce("the raid begins");
  await page.reload();
  await wholeAtOnce("after a reload");
  const tabs = page.locator(".dk-panel").getByRole("tab");
  await tabs.filter({ hasText: "Moves" }).click();
  await expect(page.locator(".dk-panel .bp-tower")).toHaveCount(0);
  await page.evaluate(() => (window as any).__lists.splice(0));
  await tabs.filter({ hasText: "Players" }).click();
  await wholeAtOnce("back to Players");
});

test("a phone's 50 v 50 list has its full height from its first frame (Dec 24)", { tag: "@phone-only" }, async ({ page }) => {
  // (Room for a fourth row: before the box is measured there are three.)
  await page.setViewportSize({ width: 440, height: 786 });
  const wholeAtOnce = await recordLists(page);
  await page.goto("/?debug&pace=quick&mode=crowd&clock=30&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/play|watching/);
  await wholeAtOnce("the 50 v 50 begins");
});
