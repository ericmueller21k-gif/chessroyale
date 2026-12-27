import { expect, type Page } from "@playwright/test";
import { Chess } from "chess.js";
import { keepMazeRun, localSql, pageAccountId, test, tokenWalk } from "./helpers.ts";

test.beforeEach(({ context }) => tokenWalk(context));

/**
 * Santa's arrival at the end of the maze's last stretch (Eric, Dec 19; docs/areas/dungeon-tokens.md, "Santa's arrival"). Your walk north
 * stops where he sees you, two tiles from him, with the blizzard at its thickest. An "!" shows over him, the snow winds into his two
 * hands while the blizzard eases off, and he says his three lines in a bubble over his head (a tap moves on). Then the bosses' wipe
 * starts his fight: Santa himself, in the match the server makes for it (a one-seat lobby; the checks' server has no engine server, so
 * the match plays on the device and wins no crate). Left or resigned, it costs your extra life and you're back where the move
 * started, as with any minion.
 */
type State = { bossShown: boolean; stage: string; you: { c: number; r: number }; storm: number; flakes: number; said: number; swirl: number; act: string; bang: boolean; streams: boolean; fight: { minion: string } | null; lives: number; beaten: string[] };
const state = (page: Page) => page.evaluate(() => (window as any).__dungeonTokens() as State);
const LINES = [
  "The storm turns most people back. I let it, because I don't care for visitors.",
  "I have watched chess played in every home in the world, for longer than anyone has kept count.",
  "Very few walk back down this path with a win. Come closer and find out why.",
];

test("Santa's arrival: your walk stops in the blizzard, the snow is drawn into his hands, he says three lines and his fight starts", async ({ page }) => {
  test.setTimeout(240_000);
  // A run with Holly beaten, standing four tiles short of Santa (kept as the device keeps a run).
  await page.goto("/dungeon-tokens?allpieces");
  await keepMazeRun(page, { at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false });
  await page.reload();
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  const s0 = await state(page);
  expect(s0).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, said: 0, swirl: 0, act: "", bang: false, bossShown: false });
  // (The picture of the snow's streams loaded with the stretch.)
  expect(s0.streams).toBe(true);
  await expect(page.getByTestId("dt-say")).toHaveCount(0);

  // (The checks' machine draws the blizzard a few frames a second, so a look or a tap from outside the page can land a second late and
  // miss the "!" or a line. The arrival is watched from inside the page instead, once a frame, and its one tap is made there.)
  await page.evaluate(() => {
    const w = window as any;
    const seen = {
      bang: null as null | { storm: number; flakes: number; you: unknown; fight: unknown },
      draw: false,
      swirl: 0,
      spoke: null as null | { said: number; swirl: number; act: string; bang: boolean; storm: number; flakes: number; box: { x: number; y: number; w: number; h: number }; pawnY: number },
      lines: [] as { n: number; text: string; at: number }[],
      tap: null as null | { at: number; hit: boolean },
      wipe: false,
      // (Whether he was drawn in any frame before the snow started into his hands, and in the first frame it did.)
      early: false,
      shownAtDraw: null as null | boolean,
      // (His "!" itself: an element of the page over the veil, where it stood and how white the veil was under it; whether any frame
      // of his "!" had it hidden; and whether it was gone by his first line.)
      mark: null as null | { over: boolean; opacity: string; veil: number; box: { x: number; y: number; w: number; h: number }; head: { x: number; y: number } },
      markMissed: 0,
      markAtSpeak: null as null | boolean,
      // (The maze's line at the top, under his "!" and as he speaks.)
      noteAtBang: "",
      noteAtSpeak: "",
    };
    w.__arrival = seen;
    const t0 = performance.now();
    const look = () => {
      const s = w.__dungeonTokens?.();
      const el = document.querySelector<HTMLElement>('[data-testid="dt-say"]');
      if (s) {
        // The "!" before his arms go out: the blizzard at its thickest while it shows.
        if (s.bang && s.act === "") seen.bang = { storm: Math.max(s.storm, seen.bang?.storm ?? 0), flakes: Math.max(s.flakes, seen.bang?.flakes ?? 0), you: s.you, fight: s.fight?.minion };
        if (s.bang) {
          const mark = document.querySelector<HTMLElement>('[data-testid="dt-bang"]');
          const veil = document.querySelector<HTMLElement>(".dt-storm");
          if (!mark || mark.hidden) seen.markMissed++;
          else if (veil && s.act === "") {
            const b = mark.firstElementChild!.getBoundingClientRect();
            seen.mark = { over: !!(veil.compareDocumentPosition(mark) & Node.DOCUMENT_POSITION_FOLLOWING), opacity: getComputedStyle(mark).opacity, veil: Number(veil.style.opacity), box: { x: b.left, y: b.top, w: b.width, h: b.height }, head: w.__dungeonTile(17, 44) };
          }
        }
        if (s.act === "draw") seen.draw = true;
        if (s.act === "draw" && seen.shownAtDraw === null) seen.shownAtDraw = s.bossShown;
        if (!seen.draw && s.bossShown) seen.early = true;
        const note = document.querySelector('[data-testid="dt-line"]')?.textContent ?? "";
        if (s.bang && s.act === "") seen.noteAtBang = note;
        if (s.act === "speak") seen.noteAtSpeak = note;
        seen.swirl = Math.max(seen.swirl, s.swirl);
        if (el && !seen.spoke && s.act === "speak") {
          const b = el.getBoundingClientRect();
          seen.markAtSpeak = !document.querySelector<HTMLElement>('[data-testid="dt-bang"]')?.hidden;
          seen.spoke = { said: s.said, swirl: s.swirl, act: s.act, bang: s.bang, storm: s.storm, flakes: s.flakes, box: { x: b.left, y: b.top, w: b.width, h: b.height }, pawnY: w.__dungeonTile(17, 42).y };
        }
      }
      const n = el ? Number(el.dataset.line) : 0;
      if (el && !seen.lines.some((l) => l.n === n)) {
        seen.lines.push({ n, text: el.textContent ?? "", at: performance.now() });
        // His second line is tapped the moment it shows, where the bubble is (and the bubble is what's there to take the tap).
        if (n === 2) {
          const b = el.getBoundingClientRect();
          seen.tap = { at: performance.now(), hit: document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2) === el };
          el.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
        }
      }
      if (document.querySelector('.boss-wipe[data-boss="dungeon-boss"]')) seen.wipe = true;
      if (!seen.wipe && performance.now() - t0 < 120_000) requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });

  // The rook toward him: the walk ends on the further of the two tiles he sees, and he doesn't walk up. Then nothing is touched from
  // here: the "!", the snow drawn in, his three lines and the bosses' wipe that starts his fight.
  // (The maze asks the server for his match as he sees you, at his "!", and keeps the answer for his fight.)
  const asked = page.waitForResponse((r) => r.url().endsWith("/api/dungeon/santa") && r.request().method() === "POST", { timeout: 120_000 }).catch(() => null);
  await page.locator('[data-piece="rook"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  await expect.poll(() => page.evaluate(() => (window as any).__arrival.wipe as boolean), { timeout: 90_000 }).toBe(true);
  const seen = await page.evaluate(() => (window as any).__arrival);
  // The "!" over him, with the blizzard at its thickest (every flake), you two tiles off and his fight set.
  expect(seen.bang).toEqual({ storm: 1, flakes: 2400, you: { c: 17, r: 42 }, fight: "santa" });
  // The "!" is the page's, after the veil and so over it, at full strength while the veil under it is at its whitest; it stands
  // over his tile inside the screen, in every frame of it, and is gone when he speaks. (Drawn under the veil it was washed out to
  // near white: the director's second browser check, Dec 19.)
  expect(seen.mark).toMatchObject({ over: true, opacity: "1" });
  expect(seen.mark.veil).toBeGreaterThan(0.8);
  expect(seen.markMissed).toBe(0);
  const mk = seen.mark.box as { x: number; y: number; w: number; h: number };
  const size = page.viewportSize()!;
  expect(mk.x >= 0 && mk.y >= 0 && mk.x + mk.w <= size.width && mk.y + mk.h <= size.height, JSON.stringify(mk)).toBe(true);
  expect(Math.round(mk.w)).toBe(30);
  expect(Math.abs(mk.x + mk.w / 2 - seen.mark.head.x), JSON.stringify(seen.mark)).toBeLessThan(8);
  expect(mk.y + mk.h).toBeLessThan(seen.mark.head.y);
  expect(seen.markAtSpeak).toBe(false);
  // His arms went out and the two streams of snow showed while the blizzard eased off.
  expect(seen.draw).toBe(true);
  // He wasn't drawn in any frame before the snow started into his hands (he showed faintly through the blizzard: the director's look
  // at the game, Dec 19), and he was from the first frame it did. The maze's line at the top had words all the while.
  expect(seen.early).toBe(false);
  expect(seen.shownAtDraw).toBe(true);
  expect(seen.noteAtBang).toBe("Someone is standing in the snow ahead.");
  expect(seen.noteAtSpeak).toBe("Santa Claus has been waiting at the end of this path.");
  expect(seen.swirl).toBeGreaterThan(0.5);
  // Then he spoke: the blizzard down to almost nothing, the streams gone, his first line in a bubble inside the screen, clear of your pawn.
  expect(seen.spoke).toMatchObject({ said: 1, swirl: 0, act: "speak", bang: false });
  expect(seen.spoke.storm).toBeLessThan(0.1);
  expect(seen.spoke.flakes).toBeLessThan(700);
  const vp = page.viewportSize()!;
  const box = seen.spoke.box as { x: number; y: number; w: number; h: number };
  expect(box.x >= 0 && box.y >= 0 && box.x + box.w <= vp.width && box.y + box.h <= vp.height, JSON.stringify(box)).toBe(true);
  expect(box.y + box.h).toBeLessThan(seen.spoke.pawnY);
  // His three lines, in order. The first moved on by the clock; the second, tapped as it showed, moved on at once; the third started
  // his fight by the clock.
  const lines = seen.lines as { n: number; text: string; at: number }[];
  expect(lines.map((l) => [l.n, l.text])).toEqual(LINES.map((t, i) => [i + 1, t]));
  expect(lines[1]!.at - lines[0]!.at).toBeGreaterThan(2800);
  expect(seen.tap.hit).toBe(true);
  expect(lines[2]!.at - seen.tap.at).toBeLessThan(2400);

  // His fight: after the bosses' wipe, the match against Santa himself, in the lobby the server made for it.
  const answer = await asked;
  expect(answer, "the maze asked the server for Santa's match").not.toBeNull();
  const seat = (await answer!.json()) as { lobby?: string; seat?: number };
  expect(seat.lobby).toMatch(/^[A-Z0-9]+$/);
  expect(seat.seat).toBe(0);
  await expect(page).toHaveURL(new RegExp(`/lobby/${seat.lobby}`), { timeout: 20_000 });
  await expect(page.getByRole("status", { name: /Santa, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
  // (A match of one seat: no chat in it, nobody else is there. Eric, Dec 20: "Is this chat supposed to be above the back to dungeon?")
  await expect(page.locator(".qchat")).toHaveCount(0);
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  // (Nobody else is in it, so nothing "goes on without you": Dec 22.)
  await expect(page.getByRole("alertdialog")).toContainText(/(You'll go back to the maze, and Santa wins this fight\. )?It counts as a loss\.(?! It goes)/);
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) {
    // (Its result: no chat and no word on ranking above its one button.)
    await expect(page.locator(".qchat")).toHaveCount(0);
    await expect(page.locator(".results-unranked")).toHaveCount(0);
    await back.click();
  }
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0, { timeout: 10_000 });
  // A loss to him costs what a minion's does: the extra life, and you're back where the move started, in the blizzard again.
  const s3 = await state(page);
  expect(s3).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, fight: null, lives: 0, said: 0 });
  expect(s3.beaten).not.toContain("santa");
  await expect(page.getByTestId("dt-line")).toContainText("Santa Claus won. You get your move back");
  await expect.poll(async () => (await state(page)).storm).toBeCloseTo(15 / 17, 5);
});

/** The maze open on a run kept as the device keeps one (its place, who's beaten, whether it's done). */
async function openRun(page: Page, run: { at: { c: number; r: number }; beaten: string[]; done: boolean }) {
  await page.goto("/dungeon-tokens?allpieces");
  await keepMazeRun(page, { ...run, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48) });
  await page.reload();
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 15_000 });
  return root;
}

test("Santa's match that can't be joined: you're back in the maze with nothing lost, and never on a Can't join screen", async ({ page }) => {
  test.setTimeout(180_000);
  // (The server's answer stood in for, a seat in a lobby that isn't there: the join is refused. Before, the wipe sat out its whole wait
  // on a refusal, a Can't join screen came up, and its Home cost your extra life: the review of #1560, S4 and N4.)
  await page.route("**/api/dungeon/santa", (route) =>
    route.request().method() === "POST" ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ lobby: "ZZZZZ", pass: "0".repeat(24), seat: 0 }) }) : route.continue(),
  );
  const root = await openRun(page, { at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], done: false });
  // (Any screen but the maze, seen from inside the page once a frame: a Can't join screen under the wipe counts too.)
  await page.evaluate(() => {
    const w = window as any;
    w.__cantJoin = false;
    const look = () => {
      if ([...document.querySelectorAll("h1")].some((h) => h.textContent === "Can't join")) w.__cantJoin = true;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.locator('[data-piece="rook"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  // His arrival plays out by its own clock, his fight is asked for and refused, and the meeting is called off.
  await expect(page.getByTestId("dt-line")).toHaveText("Your match with Santa Claus couldn't start. Nothing was lost.", { timeout: 120_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens/);
  const s = await state(page);
  expect(s).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, fight: null, lives: 1 });
  expect(s.beaten).not.toContain("santa");
  expect(await page.evaluate(() => (window as any).__cantJoin as boolean)).toBe(false);
});

test("a match the server won't start is said at his \"!\", before his lines, in two rows of the maze's line", async ({ page }) => {
  test.setTimeout(180_000);
  // (The server's answer stood in for: one of the account's matches with him is still on. Before, the server was asked as his fight
  // started, so the refusal came after his whole arrival, about 17 s, and its line took three rows and grew the line's box over the
  // minimap: the director's second browser check, Dec 19.)
  let posts = 0;
  await page.route("**/api/dungeon/santa", (route) => {
    if (route.request().method() !== "POST") return route.continue();
    posts++;
    return route.fulfill({ status: 409, contentType: "application/json", body: JSON.stringify({ message: "Your match against Santa is still going.", limit: "on" }) });
  });
  const root = await openRun(page, { at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], done: false });
  // (Watched from inside the page once a frame: his "!", any line of his, the wipe, and when the maze's line said why.)
  await page.evaluate(() => {
    const w = window as any;
    const seen = { bang: 0, said: false, wipe: false, told: 0 };
    w.__refused = seen;
    const look = () => {
      const s = w.__dungeonTokens?.();
      const t = performance.now();
      if (s?.bang && !seen.bang) seen.bang = t;
      if (s?.said || document.querySelector('[data-testid="dt-say"]')) seen.said = true;
      if (document.querySelector(".boss-wipe")) seen.wipe = true;
      if (!seen.told && document.querySelector('[data-testid="dt-line"]')?.textContent === "Your last match with Santa is still closing. Try again soon.") seen.told = t;
      requestAnimationFrame(look);
    };
    requestAnimationFrame(look);
  });
  await page.locator('[data-piece="rook"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  const line = page.getByTestId("dt-line");
  await expect(line).toHaveText("Your last match with Santa is still closing. Try again soon.", { timeout: 60_000 });
  // The meeting is off: back where the move started, with your life, nobody shown, and the "!" gone.
  await expect(root).toHaveAttribute("data-stage", "idle");
  await expect(page.getByTestId("dt-bang")).toBeHidden();
  const s = await state(page);
  expect(s).toMatchObject({ stage: "idle", you: { c: 17, r: 40 }, fight: null, lives: 1, bossShown: false, bang: false, said: 0 });
  // He never spoke and no fight's wipe came up: the line came once his "!" had had its beat, while the snow was still to play (his
  // first line is 4.1 s after his "!").
  await page.waitForTimeout(1500);
  const seen = await page.evaluate(() => (window as any).__refused as { bang: number; said: boolean; wipe: boolean; told: number });
  expect(seen.said).toBe(false);
  expect(seen.wipe).toBe(false);
  // (His "!" has its beat first, 0.9 s; a machine drawing a frame or two a second can miss sampling it, so its time is used when seen.)
  if (seen.bang) expect(seen.told - seen.bang, JSON.stringify(seen)).toBeLessThan(4000);
  expect(posts).toBe(1);
  await expect(page).toHaveURL(/\/dungeon-tokens/);
  // Every line the maze says about his match, in the maze's own line: two rows (48 px) at this size and at a phone's narrowest,
  // never three (67 px). Measured in the real box and font; the line's own words put back after.
  const tall = () =>
    line.evaluate((el, lines) => {
      const own = el.textContent;
      const out = lines.map((l) => ((el.textContent = l), { line: l, h: Math.round(el.getBoundingClientRect().height) })).filter((m) => m.h > 49);
      el.textContent = own;
      return out;
    }, [
      "Your last match with Santa is still closing. Try again soon.",
      "Santa has no more matches today. Come back tomorrow.",
      "Your match with Santa Claus couldn't start. Nothing was lost.",
      "Your match with Santa Claus had no result. Nothing was lost.",
      "Someone is standing in the snow ahead.",
      "Santa Claus has been waiting at the end of this path.",
      // (A lost fight's line with the longest name, Dec 22: it took three rows on a phone, over the minimap.)
      "The Abominable Snowman won. You get your move back, with no extra lives left.",
      "The Abominable Snowman beat you with no extra lives left, so your run starts over.",
    ]);
  expect(await tall()).toEqual([]);
  if (test.info().project.name === "phone") {
    const size = page.viewportSize()!;
    for (const width of [360, 320]) {
      await page.setViewportSize({ width, height: size.height });
      expect(await tall(), `${width} px`).toEqual([]);
    }
    await page.setViewportSize(size);
  }
});

test("the end card with Santa beaten keeps its size and place when the Claus Crate's line arrives", async ({ page }) => {
  test.setTimeout(120_000);
  // (The server's answer is held back until the card has been measured without its line. Before, the line's arrival made the card
  // taller: the review of #1560, S5.)
  let release = () => {};
  const held = new Promise<void>((ok) => (release = ok));
  await page.route("**/api/dungeon/santa", async (route) => {
    if (route.request().method() === "GET") await held;
    await route.continue();
  });
  await openRun(page, { at: { c: 17, r: 42 }, beaten: ["jingle", "tinsel", "sprout", "holly", "santa"], done: true });
  const card = page.getByRole("dialog", { name: "The end of the dungeon" });
  await expect(card).toBeVisible({ timeout: 15_000 });
  await expect(card.getByRole("heading")).toHaveText("You beat Santa Claus!");
  const line = page.getByTestId("dt-prize");
  await expect(line).toHaveText("");
  const before = (await card.boundingBox())!;
  const button = (await card.getByRole("button", { name: "Start over" }).boundingBox())!;
  release();
  // (A fresh page hasn't fought him on the server: the device's line, the longest the card says.)
  await expect(line).toHaveText("Our server couldn't referee this match, so it didn't win the Claus Crate. Beat him again to win it.", { timeout: 20_000 });
  const after = (await card.boundingBox())!;
  expect(after, JSON.stringify({ before, after })).toEqual(before);
  expect((await card.getByRole("button", { name: "Start over" }).boundingBox())!).toEqual(button);
  const vp = page.viewportSize()!;
  expect(after.x >= 0 && after.y >= 0 && after.x + after.width <= vp.width && after.y + after.height <= vp.height, JSON.stringify(after)).toBe(true);
  // (The line shown lies inside the room kept for it.)
  const fits = await line.evaluate((el) => {
    const room = el.parentElement!.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    return own.top >= room.top - 0.5 && own.bottom <= room.bottom + 0.5 && own.height > 0;
  });
  expect(fits).toBe(true);
  // The run is finished, so nothing asks as you leave (Dec 22; any other time it does, dungeon-gate.spec.ts): Back, the back gesture and,
  // on a computer, the side menu.
  const maze = page.locator(".dt-root");
  const ways = [() => page.locator(".dt-top").getByRole("button", { name: "Back", exact: true }).click(), () => page.goBack()];
  if (test.info().project.name === "desktop") ways.push(() => page.locator(".fd-side").getByRole("button", { name: "Settings", exact: true }).click());
  for (const [i, leave] of ways.entries()) {
    if (i) {
      await page.goto("/dungeon-tokens");
      await expect(card).toBeVisible({ timeout: 30_000 });
    }
    await leave();
    await expect(maze, `way ${i + 1}`).toHaveCount(0);
    await expect(page.getByRole("alertdialog")).toHaveCount(0);
    expect(new URL(page.url()).pathname).not.toBe("/dungeon-tokens");
  }
});

/**
 * A loss to Santa the maze never heard of (Dec 21; docs/areas/santa-match.md): the server spends a life for every match lost, the device only
 * as you go back into the maze from its result. Closed before that, the fight still waits there on the life already lost, and a win on the
 * last one would have waited for its crate for good. Asked for his match, the server says how many are left, and the maze shows the loss.
 */
const WAY = ["jingle", "tinsel", "sprout", "cocoa", "nutmeg", "holly"];
/** A run saved on the server with his fight waiting on the device, opened: the fight starts by itself, in the server's match. */
async function facing(page: Page, lives: number) {
  // (Kept from home: a maze still loading here would take the server's copy, which never has a fight waiting.)
  await page.goto("/?nolanding");
  await keepMazeRun(page, { at: { c: 17, r: 40 }, beaten: WAY, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives, fight: { minion: "santa", from: { c: 17, r: 40 }, at: { c: 17, r: 42 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, id: 7 }, { onServer: true });
  await page.goto("/dungeon-tokens?debug");
  await expect(page).toHaveURL(/\/lobby\/[A-Z0-9]+/, { timeout: 60_000 });
  await expect(page.getByRole("status", { name: /Santa, threat/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
}
/** What the server holds: the lives left for him, and the matches made. */
async function counted(page: Page) {
  const me = await pageAccountId(page);
  const [run] = await localSql<{ santa_lives: number | null }>(page, "SELECT santa_lives FROM dungeon_runs WHERE user_id = ? AND dungeon = 'holiday'", me!);
  const [made] = await localSql<{ n: number }>(page, "SELECT COUNT(*) AS n FROM santa_matches WHERE user_id = ?", me!);
  return { left: run?.santa_lives ?? null, matches: made!.n };
}
/** The app opened again on the maze: the loss is shown by its usual line and nothing else starts. */
async function shown(page: Page, lives: number) {
  await page.goto("/dungeon-tokens");
  const root = page.locator(".dt-root");
  const line = page.getByTestId("dt-line");
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(line).toContainText(lives > 0 ? "Santa Claus won. You get your move back" : "so your run starts over", { timeout: 60_000 });
  await expect(page.locator(".boss-wipe")).toHaveCount(0, { timeout: 20_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens/);
  const s = await state(page);
  expect(s).toMatchObject(lives > 0 ? { stage: "idle", fight: null, lives: lives - 1, you: { c: 17, r: 40 }, beaten: WAY } : { stage: "idle", fight: null, you: { c: 10, r: 1 }, beaten: [] });
  // One match was made, the one lost: no second place claimed, no lobby left waiting. And the maze's save of it goes up.
  expect((await counted(page)).matches).toBe(1);
  await expect.poll(async () => ((await (await page.request.get("/api/dungeon/run?dungeon=holiday")).json()) as { run: { lives: number; beaten: string[] } }).run.beaten.length).toBe(lives > 0 ? WAY.length : 0);
}

/** Loses the match by fool's mate: your two moves here, and his two swapped into the device's answers for him (`matesYou`). */
async function mated(page: Page) {
  const fen = () => page.evaluate(() => ((window as any).match?.phase?.board?.fen ?? "") as string);
  for (const [n, move] of [[1, "f2f3"], [2, "g2g4"]] as const) {
    await expect.poll(fen, { timeout: 60_000 }).toMatch(new RegExp(` w .* ${n}$`));
    // (Asked again until it's taken: his entrance may still be on.)
    await expect.poll(async () => (await page.evaluate((m) => (window as any).match.submit(m), move), await fen()), { timeout: 60_000 }).not.toMatch(new RegExp(` w .* ${n}$`));
  }
  await expect(page.getByRole("button", { name: "Back to the dungeon" })).toBeVisible({ timeout: 60_000 });
}
/** Whether he has a mate after your g4 from this position (his army has a different piece in it each match). */
function matesNext(fen: string, mate: (fen: string) => unknown): boolean {
  const game = new Chess(fen);
  try {
    game.move({ from: "g2", to: "g4" });
  } catch {
    return false;
  }
  return !!mate(game.fen());
}
/** The device hosts him here (no engine server in the checks): each answer it gives for him is the move that mates you, else one that will after your next. */
async function matesYou(page: Page) {
  let asked = "";
  await page.routeWebSocket(/\/api\//, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((raw) => {
      const m = typeof raw === "string" && raw.includes('"bossRequest"') ? (JSON.parse(raw) as { t: string; fen?: string }) : null;
      if (m?.t === "bossRequest" && m.fen) asked = m.fen;
      ws.send(raw);
    });
    ws.onMessage((raw) => {
      const m = typeof raw === "string" && raw.includes('"bossMove"') ? (JSON.parse(raw) as { t: string; move?: string }) : null;
      if (m?.t !== "bossMove" || !m.move || !asked) return server.send(raw);
      const mate = (fen: string) => new Chess(fen).moves({ verbose: true }).find((x) => x.san.endsWith("#"));
      const his = mate(asked) ?? new Chess(asked).moves({ verbose: true }).find((x) => matesNext(x.after, mate));
      server.send(JSON.stringify({ ...m, move: his?.lan ?? m.move }));
    });
  });
}

for (const lives of [2, 1, 0])
  test(`a loss to Santa closed on its result, ${lives} extra lives left: the maze shows it when it's opened again @phone-only`, async ({ page }) => {
    test.setTimeout(180_000);
    await matesYou(page);
    await facing(page, lives);
    await mated(page);
    await expect.poll(async () => (await counted(page)).left, { timeout: 30_000 }).toBe(lives - 1);
    await shown(page, lives);
  });

test("a loss to Santa missed on this device is told at his \"!\", before his lines, as you walk up to him @phone-only", async ({ page }) => {
  test.setTimeout(180_000);
  // (The same run on another device, say: no fight waits here, and the server counted a loss since this copy.)
  await page.goto("/?nolanding");
  await keepMazeRun(page, { at: { c: 17, r: 40 }, beaten: WAY, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 2, fight: null, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false, id: 7 }, { onServer: true });
  const me = await pageAccountId(page);
  await localSql(page, "UPDATE dungeon_runs SET santa_lives = 1 WHERE user_id = ? AND dungeon = 'holiday'", me);
  await page.goto("/dungeon-tokens?allpieces");
  const root = page.locator(".dt-root");
  await expect(root).toHaveAttribute("data-drawn", "1", { timeout: 30_000 });
  await page.locator('[data-piece="rook"]').click();
  await expect(root).toHaveAttribute("data-stage", "picked");
  await page.waitForTimeout(300);
  const at = await page.evaluate(() => (window as any).__dungeonTile(17, 43));
  await page.mouse.click(at.x, at.y);
  await expect(page.getByTestId("dt-line")).toContainText("Santa Claus won. You get your move back", { timeout: 60_000 });
  expect(await state(page)).toMatchObject({ stage: "idle", fight: null, lives: 1, said: 0, you: { c: 17, r: 40 }, beaten: WAY });
  await page.waitForTimeout(2_000);
  await expect(page.locator(".boss-wipe")).toHaveCount(0);
  expect((await counted(page)).matches).toBe(0);
});

test("the app closed during Santa's match for longer than the match waits: the maze shows the loss when it's opened again @phone-only", async ({ page }) => {
  test.setTimeout(330_000);
  await facing(page, 1);
  await page.goto("about:blank");
  // (LEAVING.awayMs, 2 minutes, then the match is over without you.)
  await page.waitForTimeout(115_000);
  await expect.poll(async () => (await counted(page)).left, { timeout: 60_000, intervals: [3_000] }).toBe(0);
  await shown(page, 1);
});

test("the win that gave the Claus Crate: the end card says so, then \"Santa is now available in Boss Battle\" shows over it, once", async ({ page }) => {
  test.setTimeout(120_000);
  await page.route("**/api/dungeon/santa", (route) => (route.request().method() === "GET" ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ prize: "granted" }) }) : route.continue()));
  await page.goto("/dungeon-tokens?allpieces");
  // (The maze open and the server's answer in first: as it opens it drops a result kept for the tab, this one too.)
  await expect(page.locator(".dt-root")).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page.getByRole("button", { name: "Start over" })).toBeEnabled({ timeout: 15_000 });
  // (Back from his refereed match, won: the run waiting on him and the fight's result kept for the tab, as a reload finds them.)
  await keepMazeRun(page, { at: { c: 17, r: 40 }, beaten: ["jingle", "tinsel", "sprout", "holly"], tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null }, lives: 1, fight: { minion: "santa", from: { c: 17, r: 40 }, at: { c: 17, r: 43 }, piece: "rook" }, opened: [], golden: false, seen: "1".repeat(21 * 48), done: false }, { onServer: true });
  await page.evaluate(() => sessionStorage.setItem("hunchess.tokenMaze.result.v1", JSON.stringify({ result: { won: true, n: 9, minion: "santa" }, fought: { refereed: true, had: false } })));
  await page.reload();
  await expect(page.getByTestId("dt-prize")).toHaveText("You won the Claus Crate. Each account can win it once.", { timeout: 60_000 });
  const notice = page.getByRole("dialog", { name: "Santa is now available in Boss Battle" });
  await expect(notice).toBeVisible({ timeout: 10_000 });
  await expect(page.locator(".dt-cover")).toHaveCount(0);
  const box = (await notice.boundingBox())!;
  const vp = page.viewportSize()!;
  expect(box.x >= 0 && box.y >= 0 && box.x + box.width <= vp.width && box.y + box.height <= vp.height, JSON.stringify(box)).toBe(true);
  await notice.getByRole("button", { name: /OK/ }).click();
  await expect(notice).toHaveCount(0);
  // Once: the end card is still there with its line, and loaded again it says the crate is yours and shows no notice.
  await expect(page.getByRole("dialog", { name: "The end of the dungeon" }).getByRole("button", { name: "Start over" })).toBeEnabled();
  await page.reload();
  await expect(page.getByTestId("dt-prize")).toHaveText("The Claus Crate is yours. Each account can win it once.", { timeout: 60_000 });
  await page.waitForTimeout(2500);
  await expect(page.locator(".unlock-notice")).toHaveCount(0);
});

test("the page loaded again during Santa's fight: leaving it goes back to the maze as a loss, not home (Dec 22) @phone-only", async ({ page }) => {
  test.setTimeout(180_000);
  await facing(page, 2);
  await page.reload();
  await expect(page).toHaveURL(/\/lobby\/[A-Z0-9]+/);
  await expect(page.getByRole("status", { name: /Santa, threat/ })).toBeVisible({ timeout: 60_000 });
  await page.getByRole("button", { name: "Match options" }).click();
  await page.getByRole("dialog", { name: "Match options" }).getByRole("button", { name: /^(Resign|Leave the match)$/ }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: /Resign|Leave/ }).click();
  const root = page.locator(".dt-root");
  const back = page.getByRole("button", { name: "Back to the dungeon" });
  await expect(back.or(root)).toBeVisible({ timeout: 30_000 });
  if (await back.isVisible()) await back.click();
  await expect(root).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  await expect(page).toHaveURL(/\/dungeon-tokens/);
  await expect(page.getByTestId("dt-line")).toContainText("Santa Claus won. You get your move back", { timeout: 30_000 });
  expect(await state(page)).toMatchObject({ stage: "idle", fight: null, lives: 1, you: { c: 17, r: 40 }, beaten: WAY });
});
