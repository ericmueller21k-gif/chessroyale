import { devices, expect, type Browser, type Page } from "@playwright/test";
import { TOWN_AFK } from "@chessroyale/core";
import { asSignedIn, chatOnFor, giveItems, test, wearItem, townReady } from "./helpers.ts";

/**
 * Away in the town square (Eric, Nov 7: "after a few min put zzz with no text box… then boot after 10 min of not moving or in the
 * background either one"; town/afk.ts, town/here-net.ts, server/src/town-here.ts), on a phone and a computer, with the numbers
 * shortened by the test switch `?townafk=zzz,boot,hidden` (seconds) and each test in a town of its own (`?townroom=`), so other
 * tests' players never walk in it. Number checks through `__townHere()`: who's in the town, their "zzz" as the server told it and
 * whether the last frame drew it, what they wear and whether they were drawn dressed, and whether their name tag was drawn. Eric, on
 * #542: 1 and 5 minutes; "You've been dropped from the town" as a pop-up; guests get 30 s (`?townguest=` shortens it), watch the
 * town (everyone dressed, no names) and read its chat, but can't type.
 */
test.use({ actionTimeout: 15_000 });

const canvas = (p: Page) => p.locator("canvas.town-canvas");
type Here = { uid: string | null; you: boolean; name: string; at: [number, number]; here: boolean; zzz: boolean; drawn: boolean; look: Record<string, string> | null; pawn: "white" | "black" | null; dressed: boolean; tag: boolean; pics: number };
const hereOf = (p: Page) => p.evaluate(() => (window as any).__townHere() as Here[]);
const them = async (p: Page, uid: string) => (await hereOf(p)).find((h) => h.uid === uid) ?? null;
const me = async (p: Page) => (await hereOf(p)).find((h) => h.you)!;
/** `uid` as `p`'s town has them in the first read (one every few ms, in the page) that has them gone; null if they're still there after `ms`. */
const leftIn = (p: Page, uid: string, ms: number) =>
  p.evaluate(({ uid, ms }) => new Promise<Here | null>((done) => {
    const end = performance.now() + ms;
    const read = () => {
      const h = ((window as any).__townHere() as Here[]).find((x) => x.uid === uid);
      if (h && !h.here) return done(h);
      if (performance.now() > end) return done(null);
      setTimeout(read, 0);
    };
    read();
  }), { uid, ms });
/** `n` more of the page's frames drawn (the town draws one every animation frame, and makes what was asked for after each). */
const frames = (p: Page, n: number) =>
  p.evaluate((n) => new Promise<void>((done) => {
    let k = 0;
    const f = () => (++k >= n ? done() : void requestAnimationFrame(f));
    requestAnimationFrame(f);
  }), n);

/** The town, open as a signed-in player (other players are signed-in players'), in this test's room, the away numbers as given. */
async function openIn(page: Page, room: string, afk: string, before?: () => Promise<unknown>) {
  // (The account made and signed in before the town opens, by the page's own first /api/me (helpers.ts pageAccountId): until Nov 16 the
  // town opened first as a guest's, a whole town load for nothing. `before` fetches from the page: home first, no town.)
  if (before) await page.goto("/");
  const id = await asSignedIn(page, "afk");
  // (With chat on: the town honors it since Dec 3, as every chat does.)
  await chatOnFor(page, id);
  // (Before the town has a beat of theirs: what they wear is read once a minute.)
  await before?.();
  await page.goto(`/town?sky=day&townroom=${room}&townafk=${afk}`);
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function" && typeof (window as any).__townChatter === "function");
  // (The bosses' own chatter stopped: the log holds only what this test makes.)
  await page.evaluate(() => (window as any).__townChatter(false));
  await expect(page.locator(".tc-form input")).toBeEnabled();
  return id;
}

/** Another player on a device like this project's. */
async function another(browser: Browser, phone: boolean) {
  const ctx = await browser.newContext(phone ? { ...devices["iPhone 13"] } : { viewport: { width: 1280, height: 800 } });
  return ctx.newPage();
}

/** The page to the background, or back (as a phone's tab switch: `document.hidden` and the event; nothing else changes). */
const setHidden = (p: Page, on: boolean) =>
  p.evaluate((on) => {
    Object.defineProperty(document, "hidden", { configurable: true, get: () => on });
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (on ? "hidden" : "visible") });
    document.dispatchEvent(new Event("visibilitychange"));
  }, on);

const room = () => `afk${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

test("after the zzz wait with no input a \"zzz\" floats over your pawn, for you and another player (no bubble or words); your next input clears it for both", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const r = room();
  // (Ann: the zzz after 10 s; Bo watches, his own numbers long.)
  const bo = await another(browser, info.project.name === "phone");
  const boId = await openIn(bo, r, "600,900,900");
  const annId = await openIn(page, r, "10,600,600");
  // Both in the town for each other; Ann taps a key (her clock starts again) and Bo sees her not away.
  await expect.poll(async () => (await them(bo, annId))?.here, { timeout: 15_000 }).toBe(true);
  await expect.poll(async () => (await them(page, boId))?.here, { timeout: 15_000 }).toBe(true);
  await page.keyboard.press("ArrowRight");
  // ("zzz" is what the server said, set as its answer comes in; "drawn" is the last frame's, so the two are polled together: read
  // separately, the second read can come before the next frame. Main's run 45599472319, Nov 25: the zzz cleared, the read after it
  // still had the frame before; locally, with Bo's page slowed 6x, the read that first saw the zzz cleared still had it drawn 5 times
  // in 5, and the next read never did. Every frame draws the whole town again, so the next frame always shows it: no frame is skipped.)
  await expect.poll(async () => {
    const a = await them(bo, annId);
    return a ? [a.zzz, a.drawn] : null;
  }, { timeout: 8_000 }).toEqual([false, false]);
  // Ann leaves it alone: her zzz, on her screen (over her own pawn) and on Bo's (drawn over hers).
  await expect.poll(async () => (await me(page)).drawn, { timeout: 15_000 }).toBe(true);
  await expect.poll(async () => {
    const a = await them(bo, annId);
    return a ? [a.zzz, a.drawn] : null;
  }, { timeout: 15_000, message: "Bo sees Ann's zzz" }).toEqual([true, true]);
  // A signed-in viewer sees Ann's name tag. No text box or words with the zzz: no new element, the chat log has no line about it.
  expect((await them(bo, annId))!.tag).toBe(true);
  await expect(bo.locator(".town-card")).toBeHidden();
  // (The server's "entered the town" lines, Nov 12, are the only lines here: none about the zzz.)
  await expect(bo.locator(".tc-line:not(.tc-arrival)")).toHaveCount(0);
  // Ann presses an arrow key (her pawn moves): gone at once on hers, and on Bo's within a beat.
  await page.keyboard.press("ArrowLeft");
  await expect.poll(async () => (await me(page)).zzz, { timeout: 3_000 }).toBe(false);
  await expect.poll(async () => {
    const a = await them(bo, annId);
    return a ? [a.zzz, a.drawn] : null;
  }, { timeout: 12_000, message: "Ann's zzz cleared on Bo's screen" }).toEqual([false, false]);
  await bo.context().close();
});

const dialog = (p: Page) => p.getByRole("alertdialog");

test("no input for the limit: home with the pop-up \"You've been dropped from the town\" (one redirect, no reload), and your pawn leaves another player's town", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const r = room();
  const bo = await another(browser, info.project.name === "phone");
  await openIn(bo, r, "600,900,900");
  const annId = await openIn(page, r, "2,6,600");
  await expect.poll(async () => (await them(bo, annId))?.here, { timeout: 15_000 }).toBe(true);
  // (Nov 28) Her name tag's picture is made for Bo's town; it goes with her when she leaves (below).
  await expect.poll(async () => (await them(bo, annId))?.pics, { timeout: 10_000, message: "Ann's tag made in Bo's town" }).toBeGreaterThan(0);
  let loads = 0;
  page.on("load", () => loads++);
  // Ann idles past 6 s: home, the pop-up over it.
  await expect(page).toHaveURL(/\/$/, { timeout: 15_000 });
  await expect(canvas(page)).toHaveCount(0);
  await expect(dialog(page)).toBeVisible();
  await expect(dialog(page).locator("h2")).toHaveText("You've been dropped from the town");
  await expect(dialog(page).locator(".fd-sub")).toHaveText("You were away for a while. Come back any time.");
  await expect(dialog(page).getByRole("button")).toHaveText(["OK"]);
  // Bo's town: Ann has gone (the leave Ann's page sent, and the server's own drop), and the pictures made for her (her tag) went with
  // her in the same step: the answer that marks her gone lets hers go (here-net.ts `applyHere`, then Town.tsx `others`), so the first
  // read that has her gone has none of hers, and they stay gone once more frames have drawn and made whatever was asked for. (Nov 28:
  // until then nothing let a leaver's pictures go. Main runs 46190502120 and 46218396278 read 1 for good: a hook read between the
  // answer and Bo's next frame asked for the last frame's tags, hers among them, and made hers again; #1072 made the hooks read only.
  // Read here every few ms, between Bo's frames, where that read fell.)
  const gone = await leftIn(bo, annId, 12_000);
  expect(gone, "Ann leaves Bo's town").not.toBeNull();
  expect(gone!.pics, "the pictures made for her (her tag) are let go as she leaves").toBe(0);
  await frames(bo, 30);
  expect(await them(bo, annId), "and stay let go").toMatchObject({ here: false, pics: 0 });
  // It stays until OK; OK closes it; no reload or second redirect meanwhile.
  await page.waitForTimeout(2_000);
  await expect(dialog(page)).toBeVisible();
  await dialog(page).getByRole("button", { name: "OK" }).click();
  await expect(dialog(page)).toHaveCount(0);
  expect(loads).toBe(0);
  await expect(page).toHaveURL(/\/$/);
  await bo.context().close();
});

test("in the background for the limit: the server drops your pawn for another player while your page runs nothing, and back on it you're home with the pop-up", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const r = room();
  const bo = await another(browser, info.project.name === "phone");
  await openIn(bo, r, "600,900,900");
  // (Ann's clock is the test's: a phone in the background runs no timers, so hers stop while she's hidden.)
  await page.clock.install();
  const annId = await openIn(page, r, "600,600,4");
  await expect.poll(async () => (await them(bo, annId))?.here, { timeout: 15_000 }).toBe(true);
  // (Her page's clock stopped first, then she hides: from then on her page runs nothing, and her time in the background is exactly the
  // 5 s the clock is moved on below. The other way round failed on #1250 (Dec 4): Playwright's running clock ends each batch of the
  // page's timers at the time it began, however long they ran (clockSource `_runTo`), so after a long frame the page's Date.now() steps
  // back. Locally, the CPU slowed 6x, by up to 0.8 s; that run had a 2.9 s stall as she hid. She was hidden at a time seconds ahead of
  // the clock read for the pause, so the 5 s on left her under 4 s hidden: not out, and back on the page the hidden time was forgotten.
  // Her hidden beat isn't a timer: it goes as she hides, with the clock stopped. Paused 1 s on from her page's time as read: the read
  // and the pause are two round trips, and on a busy runner they took over 100 ms, the margin until Nov 16, so the pause fell in her
  // past: "Cannot fast-forward to the past", main's run 43743117092, desktop. Her page runs that second's timers at once as it pauses.)
  // Her clock really stopped before she hides (Dec 9, #1344's flaky, twice on CI's phone: "toHaveCount(1) got 0" below, her town gone
  // while her clock was meant to stand still). After a long task Playwright's running clock catches up by running the page's overdue
  // timers one by one, a real task between each, up to the time the catch-up began for (clockSource `_runTo`), and `pauseAt` doesn't end
  // a catch-up already under way: it goes on. Both failed tries had an 18 to 19 s stall on her page just before the pause (a busy
  // runner), so 18 s of timers were waiting, nearly all her town's frames, 16 ms of her clock each. The pause landed among them. She
  // hid, a hidden town draws no frames, and what was left, her away check once a second, ran through seconds of her clock in a few ms:
  // 4 s in the background by her own clock, so the away rule put her out (her leave beat, home with the pop-up) before the test moved
  // her clock at all. Reproduced with a 10 s long task before the pause, 2 tries of 3: her clock still moving after `pauseAt`, 8 s on
  // within half a second of hiding, her leave beat 18 ms after it, the town taken off the page for home. (A first reading, the town
  // loading again for a lost WebGL context, gave the same "got 0" when forced but wasn't what happened: its gate passed and the test
  // failed the same way.) So: her town's frames held first (nothing here needs her to draw, and frames are what make a catch-up slow),
  // then the pause, then her clock read until it stays put: no catch-up is left running. The pause is tried again while one runs: a
  // catch-up can carry her clock past the second's margin between the read and the pause ("Cannot fast-forward to the past", 2 tries
  // of 9 with that long task); it ends within moments once her frames are held.
  await page.evaluate(() => (window as any).__townHold(true));
  await expect(async () => {
    await page.clock.pauseAt(await page.evaluate(() => Date.now() + 1000));
    const reads: number[] = [];
    for (let n = 0; n < 4; n++) {
      reads.push(await page.evaluate(() => Date.now()));
      await new Promise((ok) => setTimeout(ok, 150));
    }
    expect(new Set(reads).size, `her clock stands still (read 150 ms apart: ${reads.map((t) => t - reads[0]!).join(", ")})`).toBe(1);
  }).toPass({ timeout: 60_000 });
  await setHidden(page, true);
  // The server drops her pawn by itself after 4 s in the background.
  await expect.poll(async () => (await them(bo, annId))?.here, { timeout: 15_000, message: "the server drops Ann for Bo" }).toBe(false);
  // Ann still shows the town (nothing ran) until she's back.
  await expect(canvas(page)).toHaveCount(1);
  await page.clock.fastForward(5_000);
  await setHidden(page, false);
  await page.clock.resume();
  await expect(page).toHaveURL(/\/$/, { timeout: 10_000 });
  await expect(dialog(page).locator("h2")).toHaveText("You've been dropped from the town");
  await bo.context().close();
});

test("a guest (Eric, on #542): the town's time runs out and \"Make an account to keep exploring\" stops it; Back goes home, coming back in shows it again at once; Sign up leaves for the sign-in; a signed-in player never sees it", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  await page.goto("/town?sky=day&townafk=off&townguest=3");
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function");
  const gate = dialog(page);
  await expect(gate).toBeVisible({ timeout: 8_000 });
  await expect(gate.locator("h2")).toHaveText("Make an account to keep exploring");
  await expect(gate.locator(".fd-sub")).toHaveText("It's free.");
  await expect(gate.getByRole("button")).toHaveText(["Sign up", "Back"]);
  await expect(gate.getByRole("button", { name: "Sign up" })).toBeEnabled();
  // No more walking: the arrow keys move nothing under it.
  const at = (await me(page)).at;
  for (const k of ["ArrowLeft", "ArrowUp", "ArrowRight"]) await page.keyboard.press(k);
  await page.waitForTimeout(1_200);
  expect((await me(page)).at).toEqual(at);
  // Back: home. In again (this page load): the pop-up at once, the time already used.
  await gate.getByRole("button", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(canvas(page)).toHaveCount(0);
  await page.getByRole("main").getByRole("button", { name: "Chess Town", exact: true }).click();
  await townReady(page);
  await expect(gate).toBeVisible({ timeout: 2_000 });
  // Sign up: out of the town to the app's sign-in (the landing page where signing in is set up; home here, where it isn't).
  await gate.getByRole("button", { name: "Sign up" }).click();
  await expect(canvas(page)).toHaveCount(0);
  await expect(page).toHaveURL(/\/$/);
  // A signed-in player: never.
  const bo = await another(browser, info.project.name === "phone");
  await openIn(bo, room(), "600,900,900");
  await bo.goto("/town?sky=day&townafk=off&townguest=2");
  await townReady(bo);
  await bo.waitForTimeout(4_000);
  await expect(dialog(bo)).toHaveCount(0);
  await bo.context().close();
});

test("a guest watches (Eric, on #542): another player in their outfit, no name tag over them, the town chat's lines, a greyed \"Make a free account to chat.\" in place of typing; the server refuses a guest's message; the guest is in nobody's town", async ({ page, browser }, info) => {
  test.setTimeout(120_000);
  const r = room();
  const run = r.slice(-6);
  // Bo, signed in, in a beanie.
  const bo = await another(browser, info.project.name === "phone");
  const boId = await openIn(bo, r, "600,900,900", async () => {
    const [beanie] = await giveItems(bo, [{ def: "beanie", color: "red" }]);
    await wearItem(bo, "head", beanie!);
  });
  // The guest, in Bo's town.
  const posts: string[] = [];
  page.on("request", (q) => void (q.url().includes("/api/town/here") && posts.push(q.postData() ?? "")));
  // (The guest's chat on, on its device: players' lines are read once chat is on, Dec 3.)
  await page.addInitScript(() => localStorage.setItem("brc.chatOn", "1"));
  await page.goto(`/town?sky=day&townroom=${r}&townafk=off`);
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function");
  // Bo, as the guest sees him: here, in his beanie, drawn dressed, no name and no tag.
  await expect.poll(async () => {
    const b = await them(page, boId);
    return b && [b.here, b.look, b.dressed, b.name, b.tag];
  }, { timeout: 15_000, message: "the guest sees Bo dressed, unnamed" }).toEqual([true, { head: "beanie" }, true, "", false]);
  // Bo says something; the guest reads it.
  const said = await bo.evaluate(async ([t, r]) => (await fetch("/api/town/chat", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: t, townroom: r }) })).status, [`hello guests ${run}`, r] as const);
  expect(said).toBe(200);
  await expect(page.locator(".tc-player", { hasText: `hello guests ${run}` })).toHaveCount(1, { timeout: 12_000 });
  // The guest can't type: the typing line is greyed with the way to an account, and nothing types into it.
  // (A tap on the box away from any name: its foot's right end.)
  const lg = (await page.locator(".tc-log").boundingBox())!;
  if (info.project.name === "phone") await page.touchscreen.tap(lg.x + lg.width - 8, lg.y + lg.height - 8);
  else await page.mouse.click(lg.x + lg.width - 8, lg.y + lg.height - 8);
  const field = page.locator(".tc-form input");
  await expect(field).toBeDisabled();
  await expect(field).toHaveAttribute("placeholder", "Make a free account to chat.");
  await expect(page.getByRole("button", { name: "Make a free account to chat." })).toHaveCount(1);
  // The server refuses a guest's message whatever the page does.
  expect((await page.request.post("/api/town/chat", { data: { text: `sneaky ${run}` } })).status()).toBe(401);
  // The guest only watched (no square sent: no pawn of theirs anywhere), and Bo's town has no one else in it.
  expect(posts.length).toBeGreaterThan(0);
  for (const b of posts) expect(JSON.parse(b)).toMatchObject({ watch: true });
  expect((await hereOf(bo)).filter((h) => !h.you && h.here)).toEqual([]);
  await bo.context().close();
});

test("your default pawn color goes with you (Eric, Nov 7): you're black in your town at once and Bo sees you black on your next beat; W switches it back for both", async ({ page, browser }, info) => {
  test.setTimeout(150_000);
  const r = room();
  // You, signed in: B in the locker makes your pawn black, saved on your account.
  const id = await asSignedIn(page, "pawn");
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click();
  await page.getByRole("button", { name: "Black", exact: true }).click();
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { user: { pawn: string } }).user.pawn).toBe("black");
  // Bo, signed in, in the same town (a room of this test's own).
  const bo = await another(browser, info.project.name === "phone");
  await openIn(bo, r, "600,900,900");
  await page.goto(`/town?sky=day&townroom=${r}&townafk=off`);
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function");
  // You're drawn black, and Bo sees you black (the server's next beat for you carries it).
  await expect.poll(async () => (await me(page)).pawn, { message: "you're black in your town" }).toBe("black");
  await expect.poll(async () => (await them(bo, id))?.pawn, { timeout: 20_000, message: "Bo sees you black" }).toBe("black");
  // W in the locker: white, for you and for Bo.
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker", exact: true }).click();
  await page.getByRole("button", { name: "White", exact: true }).click();
  await expect.poll(async () => ((await (await page.request.get("/api/me")).json()) as { user: { pawn: string } }).user.pawn).toBe("white");
  await page.goto(`/town?sky=day&townroom=${r}&townafk=off`);
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function");
  await expect.poll(async () => (await me(page)).pawn).toBe("white");
  await expect.poll(async () => (await them(bo, id))?.pawn, { timeout: 20_000, message: "Bo sees you white again" }).toBe("white");
  await bo.context().close();
});

test("the rule off with ?townafk=off: no zzz and no boot however long", { tag: "@phone-only" }, async ({ page }) => {
  // (The page's clock, jumped past the real rule's boot (TOWN_AFK.bootAfterSec) rather than 4 s of real waiting: the rule reads the
  // wall clock, Date.now().)
  await page.clock.install();
  await page.goto("/town?sky=day&townafk=off");
  await townReady(page);
  await page.waitForFunction(() => typeof (window as any).__townHere === "function");
  await page.clock.fastForward((TOWN_AFK.bootAfterSec + 60) * 1000);
  await page.clock.runFor(2_000); // (the away check's 1 s interval, twice past the jump)
  expect((await me(page)).zzz).toBe(false);
  await expect(canvas(page)).toHaveCount(1);
});
