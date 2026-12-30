import { expect, type Page } from "@playwright/test";
import { BOSS_CRATES, bossCrateOf, clawWins, mulberry32 } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, localSql, pageAccountId, tapInTown, test } from "./helpers.ts";

/**
 * Boingo's claw machine (Nov 6; docs/decisions/2026-11-06-claw-machine.md and -boingo-home.md), on a phone and a computer: the machine
 * is a cabinet in his Funhouse (Eric, Nov 6: "the real claw machine in the room … not a separate 2D overlay screen"). An admin walks in
 * and up to it (the camera glides in on it), taps its coin slot (the controls open, small, at the bottom), gives himself test tokens
 * (the machine's own "Admin: +3 of each token", the admins' grant), and plays Folio's token to a forced win and a forced loss with the
 * e2e's seed hook (`?clawSeed=`, honored only where TEST_SWITCHES is on). The cabinet's own claw shows the server's answer: a win drops
 * the crate out into the prize door's tray, Open now opens it with the Crates tab's own opening; a loss never does. One token a play.
 * CLAW_SHOTS=<dir>: the stills (and the frames of a play, for its GIF).
 */
test.use({ actionTimeout: 15_000 });
const SHOTS = process.env.CLAW_SHOTS;

// (The chat log's box lies over a corner of the map and takes taps there: these tests aim at the room, as e2e/shop.spec.ts does.)
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    document.addEventListener("DOMContentLoaded", () => {
      const s = document.createElement("style");
      s.textContent = ".town-chat,.town-chat *{pointer-events:none!important}";
      document.head.append(s);
    });
  });
});

/** A seed whose roll wins (or loses): the server's roll with the seed hook is mulberry32(seed)'s first number. */
const seedFor = (win: boolean) => {
  for (let s = 1; ; s++) if (clawWins(mulberry32(s)()) === win) return s;
};
const folio = bossCrateOf("folio")!;

type Hooks = {
  __shopAt?: (k: string, sq?: readonly [number, number]) => { x: number; y: number } | null;
  __shopCam?: () => { focus: [number, number]; claw: number; clawPlay: { stage: string; held: boolean; fall: string | null; inTray: boolean; down: number } | null } | null;
};
const town = (p: Page) => p.locator("canvas.town-canvas");
const room = (p: Page) => p.locator("canvas.town-shop-canvas");
const locker = (page: Page) =>
  page.evaluate(async () => (await (await fetch("/api/locker")).json()) as { tokens: Record<string, number>; bossCrates: Record<string, number> });
const cam = (p: Page) => p.evaluate(() => (window as unknown as Hooks).__shopCam?.() ?? null);

/** Where to tap in the room (page coordinates), or null while it isn't drawn. */
async function shopAt(p: Page, kind: "square" | "slot", sq?: readonly [number, number]) {
  const xy = await p.evaluate(([k, s]) => (window as unknown as Hooks).__shopAt?.(k as string, s as [number, number] | undefined) ?? null, [kind, sq] as const);
  if (!xy) return null;
  const cv = (await room(p).boundingBox())!;
  return { x: cv.x + xy.x, y: cv.y + xy.y };
}
/** Waits until you've stopped and the view rests on you (a tap is aimed then: docs/decisions/2026-11-05-ginger-steps.md). */
const viewOnYou = (p: Page) =>
  expect
    .poll(
      () =>
        p.evaluate(() => {
          const c = (window as unknown as Hooks).__shopCam?.();
          const you = document.querySelector<HTMLCanvasElement>("canvas.town-shop-canvas")?.dataset.you;
          if (!c || !you) return false;
          const [x, y] = you.split(",").map(Number);
          return Math.hypot(c.focus[0] - x!, c.focus[1] - y!) < 0.01;
        }),
      { message: "you've stopped and the view rests on you", timeout: 10_000, intervals: [50] },
    )
    .toBe(true);
async function walkTo(p: Page, sq: readonly [number, number]) {
  await viewOnYou(p);
  await expect.poll(() => shopAt(p, "square", sq), { message: `square ${sq} drawn` }).not.toBeNull();
  const at = (await shopAt(p, "square", sq))!;
  await p.mouse.click(at.x, at.y);
  await expect(room(p)).toHaveAttribute("data-you", `${sq[0]},${sq[1]}`, { timeout: 20_000 });
}

/**
 * STOP once the claw has roamed `ms` since `roamed` (when the test saw the roam), so the claw is out over the pile. The pause counts
 * from the roam, not from the step before: a slow step in between can't use up the roam's own CLAW.roamSeconds, after which the claw
 * drops by itself and STOP is greyed (Dec 12, main's first try).
 */
async function stopAfter(p: Page, roamed: number, ms: number) {
  await p.waitForTimeout(Math.max(0, ms - (Date.now() - roamed)));
  await p.locator(".claw-machine").getByRole("button", { name: "STOP" }).click();
}

/** Into Boingo's Funhouse from the town: his home's card, Go in. */
async function intoFunhouse(p: Page) {
  await expect(town(p)).toHaveAttribute("data-ready", "1", { timeout: 30_000 });
  const card = p.getByRole("dialog", { name: "Boingo's Funhouse", exact: true });
  // (The tap on the frame its point came from, after its own glide to the home: `tapInTown`, Nov 14. Dec 8: no glide of ours first, which
  // waited only the default 5 s; zebra-home:297 failed that way on #1333.)
  await tapInTown(p, "home", "clown", card);
  await card.getByRole("button", { name: "Go in" }).click();
  await expect(room(p)).toHaveAttribute("data-ready", "1", { timeout: 20_000 });
  await expect(room(p)).toHaveAttribute("data-room", "clown");
}

test("the claw machine in Boingo's Funhouse: walk up (the camera closes in), the coin slot, an admin's test tokens, a forced win (the crate out into the tray, Open now) and a forced loss, one token each", async ({ page }) => {
  test.setTimeout(180_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  const name = test.info().project.name;
  const shot = async (what: string) => SHOTS && (await page.screenshot({ path: `${SHOTS}/${what}-${name}.png` }));
  await asServerAdmin(page);
  await page.goto(`/town?sky=day&clawSeed=${seedFor(true)}`);
  await intoFunhouse(page);
  // Walk up to the cabinet: standing at its spot, in front of its coin slot, the camera glides in on it.
  await walkTo(page, [14, 16]);
  await walkTo(page, [18, 10]);
  expect((await cam(page))!.claw).toBe(0);
  await walkTo(page, [19, 7]);
  await expect.poll(async () => (await cam(page))?.claw, { message: "the camera closes in on the cabinet" }).toBe(1);
  await page.waitForTimeout(300);
  await shot("claw-zoomed");
  // The coin slot: the controls open, small, at the bottom, the cabinet still in view above them.
  const slot = (await shopAt(page, "slot"))!;
  expect(slot).not.toBeNull();
  await page.mouse.click(slot.x, slot.y);
  const machine = page.locator(".claw-machine");
  await expect(machine).toBeVisible({ timeout: 15_000 });
  await expect(machine.locator(".claw-screen")).toHaveText("Insert one boss token");
  const box = (await machine.boundingBox())!;
  const vh = page.viewportSize()!.height;
  expect(box.y + box.height).toBeLessThanOrEqual(vh + 1);
  expect(box.height).toBeLessThan(vh * 0.4);
  expect(slot.y).toBeLessThan(box.y);
  // No tokens yet: the friendly line, every token greyed (shown, not hidden).
  await expect(machine.getByText("You have no boss tokens yet.")).toBeVisible();
  const token = machine.locator('.claw-token[data-boss="folio"]');
  await expect(token).toBeDisabled();
  // Eric's testing: the admins' grant, from the machine.
  await machine.getByRole("button", { name: "Admin: +3 of each token" }).click();
  await expect(token).toHaveAttribute("data-count", "3", { timeout: 20_000 });
  await shot("claw-picker");

  // A forced win: the coin, the cabinet's own claw roams (STOP), drops, grabs, lifts and carries the crate to the chute, out into the tray.
  await token.click();
  await expect(machine).toHaveAttribute("data-stage", "roam", { timeout: 10_000 });
  const roamed = Date.now();
  // (The locker as the claw roams, read beside it and awaited once the play is watched. Dec 12: on main's first try one read took 6 s
  // on a busy runner, the roam's own CLAW.roamSeconds (8 s) ran out, the claw dropped by itself and STOP was greyed at the test's tap.)
  const lockerInRoam = locker(page);
  await expect.poll(async () => (await cam(page))?.clawPlay?.stage).toBe("roam");
  // (The frames of a play for its GIF, as fast as screenshots come, for `ms`.)
  const frames = async (tag: string, ms: number) => {
    if (!SHOTS) return;
    for (let i = 0, t0 = Date.now(); Date.now() - t0 < ms; i++) await page.screenshot({ path: `${SHOTS}/frames/${tag}-${name}-${String(i).padStart(3, "0")}.png` });
  };
  await stopAfter(page, roamed, 1200);
  let held = false;
  const watchWin = page.evaluate(
    () =>
      new Promise<boolean>((done) => {
        let h = false;
        const t0 = performance.now();
        const look = () => {
          const c = (window as unknown as Hooks).__shopCam?.()?.clawPlay;
          h ||= !!c?.held;
          if (c?.inTray || performance.now() - t0 > 12_000) return done(h);
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await frames("win", 4200);
  held = await watchWin;
  expect(held, "the claw held the crate").toBe(true);
  // (Only now, after the play is watched from its STOP: the read can be slow.)
  const inRoam = await lockerInRoam;
  expect([inRoam.tokens.folio, inRoam.bossCrates[folio.id]]).toEqual([2, 1]);
  await expect.poll(async () => (await cam(page))?.clawPlay?.inTray, { timeout: 10_000 }).toBe(true);
  await expect(machine).toHaveAttribute("data-stage", "won");
  await expect(machine.locator(".claw-screen")).toHaveText("You won Folio's Boss Crate!");
  await shot("claw-won");
  // Open now: the Crates tab's own opening, to its reveal; the crate is gone from the inventory.
  await machine.getByRole("button", { name: "Open now" }).click();
  // (Nov 19: once on main's first try the reveal never came in 30 s, and CI keeps no trace of a first try; it didn't happen again
  // in 14 runs here, Fischer Random's longer opening included. If it does, the failure says what the panel showed: "Opening…"
  // (no answer), an error line, or no opening at all (closed or reset), and any page error. Since Nov 24 the opening is its own layer.)
  await expect(page.locator(".crate-opening .reveal-card"))
    .toBeVisible({ timeout: 30_000 })
    .catch(async (e: Error) => {
      const shown = await page.locator(".crate-opening").innerText({ timeout: 1000 }).catch(() => "(no opening)");
      throw new Error(`no reveal; the panel showed: ${JSON.stringify(shown.slice(0, 300))}; page errors: ${JSON.stringify(errors)}`, { cause: e });
    });
  expect((await locker(page)).bossCrates[folio.id] ?? 0).toBe(0);
  await page.getByRole("button", { name: /Done/ }).click();
  await expect(machine.locator(".claw-screen")).toHaveText("Insert one boss token");

  // A forced loss: the same, and the crate never reaches the chute (watched every frame). One more token gone, no crate.
  await page.evaluate((s) => history.replaceState(history.state, "", location.pathname + `?sky=day&clawSeed=${s}`), seedFor(false));
  await expect(token).toHaveAttribute("data-count", "2");
  await token.click();
  await expect(machine).toHaveAttribute("data-stage", "roam", { timeout: 10_000 });
  await stopAfter(page, Date.now(), 800);
  const watchLoss = page.evaluate(
    () =>
      new Promise<boolean>((done) => {
        let tray = false;
        const t0 = performance.now();
        const look = () => {
          const c = (window as unknown as Hooks).__shopCam?.()?.clawPlay;
          tray ||= !!c?.inTray || c?.fall === "chute";
          if (c?.stage === "lost" || performance.now() - t0 > 12_000) return done(tray);
          requestAnimationFrame(look);
        };
        look();
      }),
  );
  await frames("loss", 3600);
  expect(await watchLoss, "a loss never reaches the chute").toBe(false);
  await expect(machine).toHaveAttribute("data-stage", "lost", { timeout: 10_000 });
  await expect(machine.locator(".claw-screen")).toHaveText("So close! Try again?");
  const after = await locker(page);
  expect([after.tokens.folio, after.bossCrates[folio.id] ?? 0]).toEqual([1, 0]);
  // Try again: back to the picker, the count down by one.
  await machine.getByRole("button", { name: "Try again" }).click();
  await expect(token).toHaveAttribute("data-count", "1");
  // Closing is safe: the controls go; nothing more is spent. Walking off, the camera glides back out.
  await machine.getByRole("button", { name: "Close" }).click();
  await expect(machine).toHaveCount(0);
  expect((await locker(page)).tokens.folio).toBe(1);
  // (Zoomed in, the view rests on the cabinet; the down arrow walks you a square back from it.)
  await page.keyboard.down("ArrowDown");
  await expect(room(page)).not.toHaveAttribute("data-you", "19,7", { timeout: 20_000 });
  await page.keyboard.up("ArrowDown");
  await expect.poll(async () => (await cam(page))?.claw).toBe(0);
  expect(errors).toEqual([]);
});

test("the claw's token row (Dec 24): the tokens you hold come first, in the crates' order, and keep their place as you spend them; a mouse's wheel moves the row", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto("/");
  await asSignedIn(page);
  const id = await pageAccountId(page);
  for (const boss of ["clown", "gardener"]) await localSql(page, "INSERT INTO boss_tokens (user_id, boss, n) VALUES (?, ?, 1)", id, boss);
  await page.goto(`/town?sky=day&clawSeed=${seedFor(false)}`);
  await intoFunhouse(page);
  for (const sq of [[14, 16], [18, 10], [19, 7]] as const) await walkTo(page, sq);
  await expect.poll(async () => (await cam(page))?.claw).toBe(1);
  await page.waitForTimeout(300);
  const slot = (await shopAt(page, "slot"))!;
  await page.mouse.click(slot.x, slot.y);
  const machine = page.locator(".claw-machine");
  const row = machine.locator(".claw-picker");
  const order = () => row.locator(".claw-token").evaluateAll((all) => all.map((e) => (e as HTMLElement).dataset.boss!));
  await expect(row).toBeVisible({ timeout: 15_000 });
  const crates: string[] = BOSS_CRATES.map((c) => c.boss);
  const first: string[] = crates.filter((b) => b === "clown" || b === "gardener");
  const shown = await order();
  expect(shown.slice(0, 2)).toEqual(first);
  expect(shown.slice(2), "the others after them, as the crates are listed").toEqual(crates.filter((b) => shown.includes(b) && !first.includes(b)));
  if (test.info().project.name === "desktop") {
    // (Over a greyed token, as the first ones past yours are.)
    await row.locator(".claw-token").nth(2).hover({ force: true });
    await page.mouse.wheel(0, 200);
    await expect.poll(() => row.evaluate((r) => r.scrollLeft)).toBeGreaterThan(100);
  }
  // Spent: "× 0", in the same place.
  await row.locator(".claw-token").first().click();
  await expect(machine).toHaveAttribute("data-stage", "roam", { timeout: 10_000 });
  await stopAfter(page, Date.now(), 300);
  await machine.getByRole("button", { name: "Try again" }).click({ timeout: 20_000 });
  await expect(row.locator(".claw-token").first()).toHaveAttribute("data-count", "0");
  expect(await order()).toEqual(shown);
  // Back closes the machine, and you're still in his room (Dec 30: it asked to leave Chess Town, under the machine).
  await page.evaluate(() => history.back());
  await expect(machine).toHaveCount(0);
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(await cam(page)).not.toBeNull();
});
