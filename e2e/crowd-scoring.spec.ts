import { expect, type Page } from "@playwright/test";
import { CROWD_SCORING } from "@chessroyale/core";
import { legalMoves } from "@chessroyale/chess";
import { BOARD_SEL, named, settled, soloFromHome, submitMove, test, watchFor, expectSameBoxes } from "./helpers.ts";

/**
 * 50 v 50's scoring on screen (docs/decisions/2026-10-24-crowd-scoring.md): the scoreboard's fire from 3 strong moves
 * in a row, a badge on the rank square (every tier, names as wide as without it, no row taller, nothing cut short, at
 * 320, 360, 390, 428 and 1280), still under reduced motion; the rare brilliant find's
 * shoutout naming you, with its bonus in your score; neither moves the board. A phone at 320 px and a computer at 1280.
 * Test switches: ?streaks=1 (everyone on a streak, 3 to 9 in a row by seat; yours 3) and ?shoutout=1 (your first move
 * gets a shoutout). SHOTS_DIR, when set, keeps a still of each for review.
 */

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none").catch(() => "none");
const shots = process.env.SHOTS_DIR;

/** A phone at its narrowest (320 px), or the computer project's own 1280 × 800. */
async function sized(page: Page) {
  if (test.info().project.name === "phone") await page.setViewportSize({ width: 320, height: 640 });
}

/** The board's box on screen. */
const boardBox = (page: Page) => page.locator(`.board-area ${BOARD_SEL.wrap}`).first().boundingBox();

/**
 * Every shown row of the list (your own row in its place), and apart from them the row pinned over row 1 in a 50 v 50
 * (RaceTower `pin`; null without one). Each row: its height, its name cell's width, the fire's box and tier on the rank square (inside the row,
 * clear of the rank and of the name's cell), and whether its points spill; and the header's gap between "Player" and "Pts".
 */
const rows = (page: Page, scope: string) =>
  page.evaluate((scope) => {
    const read = (row: HTMLElement) => {
      const r = row.getBoundingClientRect();
      const fire = row.querySelector<HTMLElement>(".streak-fire");
      const f = fire?.getBoundingClientRect();
      const n = row.querySelector<HTMLElement>(".t-name")!.getBoundingClientRect();
      const rank = row.querySelector<HTMLElement>(".t-rank")!.getBoundingClientRect();
      const pts = row.querySelector<HTMLElement>(".t-pts")!;
      return {
        id: row.querySelector(".t-name-text")?.textContent ?? "",
        you: row.classList.contains("you"),
        height: Math.round(r.height),
        name: n.width,
        fire:
          fire && f
            ? {
                count: fire.querySelector(".sf-count")!.textContent,
                tier: [...fire.classList].find((c) => /^t\d$/.test(c)) ?? null,
                onRank: !!fire.closest(".t-pos"),
                inRow: f.top >= r.top - 0.5 && f.bottom <= r.bottom + 0.5,
                clear: f.right <= n.left + 0.5 && f.left >= rank.right - 0.5,
                anim: getComputedStyle(fire.querySelector("svg")!).animationName,
              }
            : null,
        ptsSpill: pts.scrollWidth - pts.clientWidth,
      };
    };
    const list = [...document.querySelectorAll<HTMLElement>(`${scope} .tower-row:not(.out):not(.tower-pin)`)].map(read);
    const pinned = document.querySelector<HTMLElement>(`${scope} .tower-row.tower-pin:not(.empty)`);
    const [, player, pts] = [...document.querySelectorAll<HTMLElement>(`${scope} .tower-head span`)];
    const range = document.createRange();
    range.selectNodeContents(player!);
    const right = range.getBoundingClientRect().right;
    range.selectNodeContents(pts!);
    return { list, pin: pinned ? read(pinned) : null, headGap: range.getBoundingClientRect().left - right };
  }, scope);

/** The test switch's streaks (?streaks=1: 3 to 9 in a row by seat), on or off, and the scoreboard redrawn. */
const streaks = (page: Page, on: boolean) =>
  page.evaluate((on) => {
    const m = (window as any).match;
    m.runner.state.players.forEach((p: any, i: number) => (p.streak = on ? 3 + (i % 7) : undefined));
    m.emit();
  }, on);

/**
 * One scoreboard checked: rows one height (the pinned row too, and it is your row with your fire), no points spilling, every fire on its rank square, inside its row and clear of
 * the rank and the name; the header's labels apart; and each name's cell as wide with the fires as without them.
 */
async function checkTower(page: Page, scope: string, label: string) {
  // (Read once the rows hold still: after a resize the phone's scoreboard picks how many rows fit from a ResizeObserver, a
  // frame or so later, so a read straight after it can catch the last width's rows (Nov 26: 3 with the fire, 2 without).)
  const { list, pin, headGap } = await settled(page, () => rows(page, scope));
  expect(new Set(list.map((r) => r.height)).size, label).toBe(1);
  expect(headGap, `${label}: "Player" runs into "Pts"`).toBeGreaterThanOrEqual(4);
  if (pin) {
    expect(pin.height, `${label}: the pinned row's height`).toBe(list[0]!.height);
    const mine = list.find((r) => r.you);
    if (mine) expect(pin, `${label}: the pinned row`).toMatchObject({ id: mine.id, you: true, fire: { count: mine.fire?.count, tier: mine.fire?.tier } });
  }
  for (const r of pin ? [...list, pin] : list) {
    expect(r.ptsSpill, label).toBeLessThanOrEqual(0);
    if (r.fire) expect(r.fire, `${label}: ${r.id}`).toMatchObject({ onRank: true, inRow: true, clear: true });
  }
  expect(list.filter((r) => r.fire).length, label).toBeGreaterThan(0);
  await streaks(page, false);
  await expect(page.locator(`${scope} .streak-fire`)).toHaveCount(0);
  const bare = await settled(page, () => rows(page, scope));
  expectSameBoxes(bare.list.map((r) => r.name), list.map((r) => r.name), `${label}: a name's room with and without the fire`);
  if (pin) expectSameBoxes([bare.pin!.name], [pin.name], `${label}: the pinned name's room with and without the fire`);
  await streaks(page, true);
  await expect(page.locator(`${scope} .streak-fire`).first()).toBeVisible();
  return list;
}

test("the scoreboard's fire from 3 in a row on the rank square: every tier, names keep their room, steady rows, nothing cut short; still under reduced motion", async ({ page, browser }) => {
  test.setTimeout(4 * 60_000);
  await sized(page);
  await named(page, "Maximilian Wolfe");
  await page.goto("/?debug&pace=quick&mode=crowd&augments=0&streaks=1");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/play|watching/);
  // The longest real names (a 100-player lobby numbers them) and the widest scores the scoreboard shows (2 decimals).
  await page.evaluate(() => {
    const m = (window as any).match;
    m.runner.state.players.forEach((p: any, i: number) => {
      if (p.isBot) p.name = "Queen's Gambit Quinn 2";
      p.stageScore = -45.67 + (i % 50) * 1.73;
    });
    m.emit();
  });
  const phone = test.info().project.name === "phone";
  // A phone: the scoreboard under the board, then all of it in the leaderboard sheet. A computer: the tower beside it.
  const scope = phone ? ".mini-tower" : ".tower-side";
  await expect(page.locator(`${scope} .tower-row.you:not(.tower-pin) .streak-fire`)).toBeVisible();
  const mine = (await rows(page, scope)).list.find((r) => r.you)!;
  expect(mine.fire).toMatchObject({ count: String(CROWD_SCORING.streakFrom), tier: "t1", onRank: true, anim: "sf-flicker" });
  for (const width of phone ? [320, 360, 390, 428] : [1280]) {
    if (phone) await page.setViewportSize({ width, height: 640 });
    await checkTower(page, scope, `${width}px, scoreboard`);
    if (shots && width === (phone ? 320 : 1280)) await page.locator(scope).first().screenshot({ path: `${shots}/tower-${test.info().project.name}.png` });
    if (!phone) {
      const all = (await rows(page, scope)).list;
      expect(new Set(all.map((r) => r.fire?.tier))).toEqual(new Set(["t1", "t2", "t3"]));
      if (shots) await page.locator(scope).first().screenshot({ path: `${shots}/tiers-${test.info().project.name}.png` });
      continue;
    }
    await page.locator(".mini-tower-title").click();
    await expect(page.locator(".tower-sheet")).toBeVisible();
    const all = await checkTower(page, ".tower-sheet", `${width}px, the leaderboard sheet`);
    expect(new Set(all.map((r) => r.fire?.tier))).toEqual(new Set(["t1", "t2", "t3"]));
    if (shots && width === 320) await page.locator(".tower-sheet").first().screenshot({ path: `${shots}/tiers-${test.info().project.name}.png` });
    await page.locator(".tower-close").click();
    await expect(page.locator(".tower-sheet")).toHaveCount(0);
  }

  // Ten in a row and more, beside two-digit ranks too: still clear of the rank (Dec 21: it lay up to 6 px over it).
  await page.evaluate(() => {
    const m = (window as any).match;
    m.runner.state.players.forEach((p: any, i: number) => (p.streak = 10 + (i % 7)));
    m.emit();
  });
  await expect(page.locator(`${scope} .streak-fire.two`).first()).toBeVisible();
  const long = (await settled(page, () => rows(page, scope))).list.filter((r) => r.fire);
  for (const r of long) expect(r.fire, `two digits: ${r.id}`).toMatchObject({ onRank: true, inRow: true, clear: true });

  // A first game's coach line, whole in a computer's status box at every width, never under 12 px (Dec 22: cut off after "Your te"), and
  // the other team's turn with its count (three rows at 16 px, past the box).
  if (!phone)
    for (const [width, height] of [[900, 700], [1100, 700], [1280, 800], [1366, 768], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const fits = await page.evaluate(() => {
        const real = document.querySelector<HTMLElement>(".screen.game .play-slot, .screen.game > .poll")!;
        const slot = document.createElement("div");
        const box = document.createElement("div");
        slot.className = "play-slot";
        slot.style.cssText = `position:absolute;width:${real.getBoundingClientRect().width}px`;
        box.className = "waiting-banner slot-idle slot-coach";
        slot.append(box);
        document.querySelector(".screen.game.crowd-50")!.append(slot);
        const cut = ["Tap a piece, then a square. Your team's picks decide.", "You score more the closer you get to the best move.", "The lowest 16 on each side are cut after move 14."].filter((words) => {
          box.textContent = words;
          return box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight;
        });
        box.className = "waiting-banner";
        box.innerHTML = '<span class="waiting-dots"><i></i><i></i><i></i></span><span><strong>White is choosing.</strong> Your team moves next.</span><span class="waiting-count">50/50</span>';
        if (box.scrollWidth > box.clientWidth || box.scrollHeight > box.clientHeight) cut.push("White is choosing.");
        const out = { cut, height: box.offsetHeight, type: parseFloat(getComputedStyle(box).fontSize) };
        slot.remove();
        return out;
      });
      expect(fits.cut, `${width} px: lines cut off`).toEqual([]);
      expect(fits.height, `${width} px: the box's height`).toBe(56);
      expect(fits.type, `${width} px`).toBeGreaterThanOrEqual(12);
    }

  // A computer's top row and power-ups (Dec 21): the labels level (YOUR POINTS' was 2 to 3 px higher), and the five ⚡ clear of « and » (they
  // lay 1 to 5 px over them; each at rest, as one just given back swells for a moment about its own middle).
  if (!phone)
    for (const [width, height] of [[1280, 800], [1440, 900], [1920, 1080]] as const) {
      await page.setViewportSize({ width, height });
      await page.waitForTimeout(400);
      const g = await page.evaluate(() => {
        const at = (e: HTMLElement) => {
          const b = e.getBoundingClientRect();
          const mid = b.left + b.width / 2;
          return { left: mid - e.offsetWidth / 2, right: mid + e.offsetWidth / 2, top: b.top };
        };
        const all = (s: string) => [...document.querySelectorAll<HTMLElement>(s)].map(at);
        return { labels: all(".screen.game > .hud-row .cf-stat > i").map((x) => x.top), dots: all(".history-nav .pu-dot"), arrows: all(".history-nav > .nav-btn") };
      });
      expect(g.labels.length).toBeGreaterThanOrEqual(5);
      expect(Math.max(...g.labels) - Math.min(...g.labels), `${width} px: the labels level`).toBeLessThanOrEqual(0.5);
      expect(g.dots[0]!.left - g.arrows[0]!.right, `${width} px: the first power-up clear of «`).toBeGreaterThanOrEqual(0);
      expect(g.arrows[1]!.left - g.dots.at(-1)!.right, `${width} px: the last power-up clear of »`).toBeGreaterThanOrEqual(0);
    }

  // A name over the board, on a small phone: a six-letter word isn't broken in two (Dec 21: "Skewe/r Sue"). A tag as the board draws one.
  if (phone) {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.waitForTimeout(400);
    const broken = await page.evaluate(() => {
      const tag = document.createElement("div");
      tag.className = "shade-tag crowd-tag";
      document.querySelector(".board-wrap .hb-container")!.append(tag);
      const range = document.createRange();
      const out = ["Skewer Sue", "Rookie", "Bishop Bea"].filter((name) => {
        tag.innerHTML = "<span></span>";
        tag.firstElementChild!.textContent = name;
        range.setStart(tag.firstElementChild!.firstChild!, 0);
        range.setEnd(tag.firstElementChild!.firstChild!, 6);
        return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size > 1;
      });
      tag.remove();
      return out;
    });
    expect(broken, "names broken inside a word").toEqual([]);
  }

  // The 1 v 1 (one a side left, as the page's own standings would say it): no "P1/1" and no "0/1 picked" (Dec 21).
  const words = page.locator(".screen.game .hud-rank, .screen.game .pick-count");
  await expect(words.first()).toBeAttached();
  await page.evaluate(() => {
    const m = (window as any).match;
    const real = m.standings.bind(m);
    m.standings = () => {
      const all = real();
      const you = all.find((s: any) => s.isYou);
      const them = all.find((s: any) => s.team !== you.team);
      return all.map((s: any) => (s === you || s === them ? s : { ...s, out: true }));
    };
    m.emit();
  });
  await expect(words).toHaveCount(0);
  // Nor "Black team is choosing", nor "1 vote", over a phone's board or in the vote box, through a move of each side (each reveal with
  // one pick, the played one, as the 1 v 1's has: the phase it starts in too, and a reveal it starts in isn't noted, as its 50 votes are
  // already on the page).
  if (phone) {
    await page.evaluate(() => {
      const w = window as any;
      const onePick = (p: any) => {
        const r = p.kind === "reveal" ? p.mine?.result : null;
        const one = r?.players.find((x: any) => x.move === r.playedMove);
        return one ? { ...p, mine: { ...p.mine, result: { ...r, players: r.players.map((x: any) => (x === one ? x : { ...x, move: null })) } } } : p;
      };
      let phase = onePick(w.match.phase);
      let startedInReveal = phase.kind === "reveal";
      Object.defineProperty(w.match, "phase", {
        configurable: true,
        get: () => phase,
        set: (p: any) => {
          phase = onePick(p);
          if (phase.kind !== "reveal") startedInReveal = false;
        },
      });
      w.match.emit();
      w.__said = { watching: [], reveal: [] };
      const look = () => {
        const kind = w.match?.phase.kind;
        const text = [...document.querySelectorAll(".board-area > .opening-name, .screen.game .poll, .screen.game .waiting-banner")].map((e) => (e as HTMLElement).innerText).join(" | ");
        if (!startedInReveal && w.__said[kind] && text && !w.__said[kind].includes(text)) w.__said[kind].push(text);
        requestAnimationFrame(look);
      };
      look();
    });
    await expect
      .poll(
        async () => {
          const fen = await page.evaluate(() => ((window as any).match.phase.kind === "play" ? ((window as any).match.phase.board.fen as string) : null));
          if (fen) await submitMove(page, legalMoves(fen)[0], fen).catch(() => undefined);
          return page.evaluate(() => (window as any).__said.watching.length > 0 && (window as any).__said.reveal.length > 1);
        },
        { timeout: 90_000, intervals: [500] },
      )
      .toBe(true);
    const said = (await page.evaluate(() => (window as any).__said)) as { watching: string[]; reveal: string[] };
    expect(said.watching.join("\n")).toMatch(/(White|Black) is choosing/);
    expect(said.watching.join("\n")).toContain("You move next.");
    expect([...said.watching, ...said.reveal].filter((x) => /team is choosing|is voting|Your team|\d\/1\b|\d votes?\b/.test(x))).toEqual([]);
  }

  // Reduced motion (and the dark theme): the same fire, standing still.
  const still = await (await browser.newContext({ ...test.info().project.use, reducedMotion: "reduce", colorScheme: "dark" } as any)).newPage();
  await sized(still);
  await named(still, "Maximilian Wolfe");
  await still.goto("/?debug&pace=quick&mode=crowd&augments=0&streaks=1");
  await soloFromHome(still);
  await expect(still.locator(`${scope} .tower-row.you:not(.tower-pin) .streak-fire`)).toBeVisible({ timeout: 60_000 });
  expect((await rows(still, scope)).list.find((r) => r.you)!.fire?.anim).toBe("none");
  if (shots) await still.locator(scope).first().screenshot({ path: `${shots}/tower-dark-${test.info().project.name}.png` });
});

test("a rare brilliant find: the shoutout names you, its bonus is in your score, and the board doesn't move", async ({ page }) => {
  test.setTimeout(3 * 60_000);
  await sized(page);
  await named(page, "Maximilian Wolfe");
  await page.goto("/?debug&pace=quick&mode=crowd&augments=0&shoutout=1");
  await soloFromHome(page);
  // Your first move (the other team's comes first when you play Black).
  await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind === "play" && Date.now() > (window as any).match.phase.startsAt + 200).catch(() => false), { timeout: 90_000 }).toBe(true);
  const fen = await page.evaluate(() => (window as any).match.phase.board.fen as string);
  const before = await boardBox(page);
  // (Nov 1: the brilliant find is a mark on its bar, "!! +1": its text is that, and the .you class says it names you.)
  const seen = await watchFor(page, { shout: { selector: ".brilliant-line.shoutout.you", text: /!!\s*\+1/ } });
  await submitMove(page, legalMoves(fen)[0], fen);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toBe("reveal");
  await expect.poll(async () => (await seen.seen()).shout, { timeout: 20_000 }).toBe(true);
  const you = await page.evaluate(() => {
    const m = (window as any).match;
    const r = m.phase.mine.result;
    return { bonus: r.players.find((p: any) => m.isYou(p.playerId))?.brilliantBonus, named: r.brilliant?.players.some((id: string) => m.isYou(id)) };
  });
  expect(you).toEqual({ bonus: CROWD_SCORING.brilliantBonus, named: true });
  // (The banner's whole line shows: the mark, the names, the bonus, inside the panel, all through its entrance.)
  const entrance = await page.evaluate(
    () =>
      new Promise<number[]>((done) => {
        const lefts: number[] = [];
        const t0 = performance.now();
        const look = () => {
          const line = document.querySelector(".brilliant-line.shoutout");
          if (line) lefts.push(line.getBoundingClientRect().left - line.closest(".poll")!.getBoundingClientRect().left);
          if (performance.now() - t0 < 400 && line) requestAnimationFrame(look);
          else done(lefts);
        };
        look();
      }),
  );
  expect(Math.min(...entrance), entrance.join(" ")).toBeGreaterThanOrEqual(-0.5);
  const banner = await page.evaluate(() => {
    const line = document.querySelector(".brilliant-line.shoutout");
    if (!line) return null;
    const mark = line.querySelector(".brilliant-mark")!.getBoundingClientRect();
    const box = line.getBoundingClientRect();
    const poll = line.closest(".poll")!.getBoundingClientRect();
    return { mark: Math.round(mark.width), spill: line.scrollWidth - line.clientWidth, inside: box.left >= poll.left - 0.5 && box.right <= poll.right + 0.5 && mark.left >= box.left, onScreen: box.left >= 0 && box.right <= window.innerWidth + 0.5, box: [box.left, box.right, poll.left, poll.right, mark.left] };
  });
  if (banner) expect(banner, JSON.stringify(banner?.box)).toMatchObject({ spill: 0, inside: true, onScreen: true });
  if (banner) expect(banner.mark).toBeGreaterThan(0);
  if (shots && (await page.locator(".brilliant-line.shoutout").isVisible())) await page.locator(".poll").first().screenshot({ path: `${shots}/shoutout-${test.info().project.name}.png` }).catch(() => undefined);
  const after = await boardBox(page);
  expectSameBoxes(after, before);
});
