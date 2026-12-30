import { devices, expect, type Page } from "@playwright/test";
import { BUY_LINES, ITEM_DEFS, PAYMENTS, rankView } from "@chessroyale/core";
import { asServerAdmin, asSignedIn, giveCrates, giveItems, localSql, named, pageAccountId, setCoins, soloFromHome, switchesOff, test, openBossRaid, wearItem, expectSameBoxes } from "./helpers.ts";
import { VIEWPORTS, viewportContext } from "./viewports.ts";

const phase = (p: Page) => p.evaluate(() => (window as any).match?.phase.kind ?? "none");

test("your profile: tap your pawn; the same structure as anyone's, with your own actions", async ({ page }) => {
  await named(page, "Eric");
  // A player (this server has TEST_SWITCHES on, which gives home an admin's test level and lets `?rank=` count: the app is
  // told otherwise, as hunchess.com tells a player), so home shows the rank line a player sees.
  await switchesOff(page);
  await page.goto("/");
  // (Once this device's account exists.)
  await expect(page.locator(".fd-hero-name")).toHaveText("Eric");
  // Something to show: a result with a rating, recorded the way a solo match records it.
  await page.evaluate(() =>
    fetch("/api/results", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ mode: "crowd", placement: 3, players: 100, team: "w", rating: 1612, brilliant: 1, bestMove: "Nxe5", cuts: 11, cutsSurvived: 11 }),
    }),
  );
  // Something to wear: a crate item, worn in its slot. (Crates need a key since Nov 9: one crate and one key to open.)
  await giveCrates(page, "winter-1", 1);
  await page.evaluate(async () => {
    const post = (path: string, body: object) =>
      fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    await post("/api/locker/open", { crate: "winter-1" });
    const { items } = await fetch("/api/locker").then((r) => r.json());
    for (const slot of ["head", "face", "skin", "weapon"]) if ((await post("/api/locker/equip", { slot, item: items[0].id })).ok) break;
  });
  await page.reload();
  // A solo game counts in your stats, never your ranking: that takes a match with 30% real players. Home's line is your
  // 1 v 1 rank (Oct 28): none played yet.
  await expect(page.locator(".fd-hero-sub")).toHaveText("Unranked");
  // A rating, as a ranked match would leave it, and a 1 v 1 rank (an e2e can't seat 30 people nor play hundreds of ranked
  // games, so from here the server's answers carry them; the server's side is in its unit tests, live.test.ts and
  // ranked-store.test.ts).
  const rank = rankView({ games: 40, ladder: 1245 });
  const ranked = { rating: 1612, ranked1v1: { rank, games: 40, wins: 22, losses: 17, draws: 1, peak: rank, streak: 2, recent: [] } };
  for (const url of [/\/api\/me(\?|$)/, /\/api\/profile\/[\w-]+$/]) {
    await page.route(url, async (route) => {
      const res = await route.fetch();
      await route.fulfill({ response: res, json: { ...(await res.json()), ...ranked } });
    });
  }
  await page.reload();
  // Home names your 1 v 1 rank under your name, the tier in its color; no rating rank's name (retired Oct 28).
  await expect(page.locator(".fd-hero-sub")).toHaveText("Paragon V – 45");
  await expect(page.locator(".fd-hero-sub .fd-rank")).toHaveText("Paragon V");
  // (Your profile: "View profile" on your card on a phone, the side menu's Profile on a computer.)
  await page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  await expect(page.getByRole("heading", { name: "Eric" })).toBeVisible();
  await expect(page.getByText("Online now")).toBeVisible();
  // The card: the 1 v 1 rank's pill, then the rating's number alone.
  await expect(page.locator(".fd-pills .fd-card-rank")).toHaveText("Paragon V – 45");
  await expect(page.locator(".fd-pills")).toContainText("Rating 1612");
  await expect(page.locator(".fd-pills")).not.toContainText(/Weighty|Novice|Expert/);
  // No coins pill in that row (Eric, Nov 17: "a random coin thing in the profile… just remove that"): the shop shows them.
  await expect(page.locator(".fd-pills")).not.toContainText(/coins/);
  await expect(page.getByRole("button", { name: "Edit name & icon" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Open locker" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Report", exact: true })).toHaveCount(0);
  // Wearing shows the item itself (its drawing, in its color), not a color swatch.
  await expect(page.locator(".fd-item .fd-thumb .item-art svg")).toHaveCount(1);
  // Stats: Crowd and Boss raid tabs, real numbers.
  const tiles = page.locator(".fd-stat");
  await expect(tiles.filter({ hasText: "games" })).toContainText("1");
  await expect(tiles.filter({ hasText: "best finish" })).toContainText("3rd");
  await expect(tiles.filter({ hasText: "cuts survived" })).toContainText("100%");
  await page.getByRole("tab", { name: "Boss Battle" }).click();
  await expect(tiles.filter({ hasText: "battles" })).toContainText("0");
  await expect(page.getByText("BOSS TIERS BEATEN · 0 / 10")).toBeVisible();
  await expect(page.locator(".fd-match")).toContainText("Best move Nxe5");
  // Rename.
  await page.getByRole("button", { name: "Edit name & icon" }).click();
  await page.getByLabel("Your name").fill("Hunter");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { name: "Hunter" })).toBeVisible();
  // Settings from here: its Back returns to the profile (Dec 3, one history step per page), and the profile's Back goes home.
  await page.getByRole("button", { name: "Settings" }).first().click();
  await expect(page.getByRole("heading", { name: "Settings" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Hunter" })).toBeVisible();
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(page.locator(".fd-hero-name")).toHaveText("Hunter");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("an admin's locker has one of every item, each tagged Admin, worn like any item and never deleted; a player's only theirs", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Eric");
  const crate = page.locator(".locker-grid").first();
  // A player: only what they own (nothing yet). (The God King's effects are hidden from the locker: GOD_KING_SHOP, Nov 8.)
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker" }).click();
  await expect(page.getByText("No crate items here yet. Open a crate!")).toBeVisible();
  await expect(page.locator(".locker-item")).toHaveCount(0);
  await expect(page.locator(".locker-admin")).toHaveCount(0);
  // (The Outfit slot is secret, Nov 10: no tab without an outfit; the tabs as before.)
  await expect(page.getByRole("tab", { name: "Outfit" })).toHaveCount(0);
  await expect(page.locator(".locker-tabs.with-outfit")).toHaveCount(0);
  // An admin (ADMIN_EMAILS, docs/decisions/2026-10-31-admin-owns-all.md): one of every crate item and God King effect.
  const id = await asServerAdmin(page);
  await page.reload();
  await page.getByRole("tab", { name: "Locker" }).click();
  await expect(crate.locator(".locker-item")).toHaveCount(ITEM_DEFS.length);
  await expect(crate.locator(".locker-admin")).toHaveCount(ITEM_DEFS.length);
  // Every drawing fills in (those in view before the first paint, the rest a slice a frame after; Nov 27), each cell where it stood
  // from the start; opened again, from the session's kept drawings, no two cells share an id.
  const cells = () => crate.locator(".locker-item").evaluateAll((els) => els.map((e) => [Math.round(e.getBoundingClientRect().x), Math.round(e.getBoundingClientRect().y + scrollY)].join(",")));
  const drawn = () => crate.locator(".item-art svg").evaluateAll((els) => els.filter((e) => e.childElementCount).length);
  const before = await cells();
  await expect.poll(drawn, { message: "every cell's drawing" }).toBe(ITEM_DEFS.length);
  expect(await cells()).toEqual(before);
  await page.getByRole("tab", { name: "Crates" }).click();
  await page.getByRole("tab", { name: "Locker" }).click();
  await expect.poll(drawn, { message: "every cell's drawing, again" }).toBe(ITEM_DEFS.length);
  const shared = await crate.locator(".item-art").evaluateAll((arts) => {
    const ids = arts.flatMap((a) => [...new Set([...a.querySelectorAll("[id]")].map((e) => e.id))]);
    return ids.length - new Set(ids).size;
  });
  expect(shared).toBe(0);
  // (The "From the shop" God King effects are hidden, GOD_KING_SHOP: the admin's are not shown, and their data stays.)
  await expect(page.getByText("From the shop")).toHaveCount(0);
  // Worn like any item, and others see it.
  const crown = crate.getByRole("button", { name: /^Fire & Ice Crown, / });
  await crown.click();
  await expect(crown.locator(".locker-worn")).toHaveText("Worn");
  await expect.poll(async () => ((await (await page.request.get(`/api/profile/${id}`)).json()) as { look: { head?: { def: string } } }).look.head?.def).toBe("fire-ice-crown");
  // Never deleted: holding (or right-clicking) an admin copy opens nothing, and letting go after a hold isn't a tap.
  await crown.click({ button: "right" });
  await page.waitForTimeout(700);
  await expect(page.locator(".locker-dialog")).toHaveCount(0);
  await expect(crown.locator(".locker-worn")).toHaveText("Worn");
  await crown.hover();
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(500);
  await expect(page.locator(".locker-dialog")).toHaveCount(0);
  await expect(crown.locator(".locker-worn")).toHaveText("Worn");
  // An outfit (Nov 10; an admin owns a copy, so its tab shows): the Banana Suit over the rest; the crown stays worn underneath, greyed (shown, not hidden), goggles not;
  // the preview is the suit; off again, the crown is back.
  await expect(page.getByRole("tab", { name: "Outfit" })).toBeVisible();
  const banana = crate.getByRole("button", { name: /^Banana Suit, / });
  await banana.click();
  await expect(banana.locator(".locker-worn")).toHaveText("Worn");
  await expect(page.locator(".locker-avatar .avatar.riding")).toHaveAttribute("data-ride", "banana-suit");
  await expect(crown.locator(".locker-covered")).toHaveText("Hidden by your outfit");
  await expect(crown.locator(".locker-worn")).toHaveText("Worn");
  await expect(crate.getByRole("button", { name: /^Ski Goggles, / }).locator(".locker-covered")).toHaveCount(0);
  await banana.click();
  await expect(page.locator(".locker-covered")).toHaveCount(0);
  await expect(crown.locator(".locker-worn")).toHaveText("Worn");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
});

test("home → queue → match, then tap a name for that player's profile (phone and computer)", async ({ browser }) => {
  test.setTimeout(4 * 60_000);
  test.skip(test.info().project.name !== "desktop", "one run plays both a phone and a computer");
  const desk = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  const phone = await (await browser.newContext({ ...devices["iPhone 13"], browserName: undefined } as any)).newPage();
  await named(desk, "Desky");
  await named(phone, "Phoney");
  // A boss raid's queue: no teams, so each sees the other on the leaderboard.
  for (const p of [desk, phone]) {
    // (A queue of its own, so other tests' players don't land in it.)
    await p.goto("/?debug&pool=profile");
    await openBossRaid(p);
  }
  // Both join back to back: here bots fill the raid 8 s after its first join (MATCH_FILL_SECONDS), and a page load in
  // between can outlast that.
  for (const p of [desk, phone]) {
    await p.getByRole("button", { name: /^Join a Boss Battle/ }).click();
    await expect(p.locator(".fd-seats")).toBeVisible();
  }
  await expect(desk.locator(".fd-seats .fd-seat")).toHaveCount(50);
  await expect(desk.locator(".fd-seat:not(.empty)")).toHaveCount(2);
  // (A Default raid: bots fill the crowd when its minute is up.)
  await expect(desk.locator(".fd-queue-line")).toContainText("then bots fill the rest");
  // A pawn in the queue opens that player's profile too.
  await desk.getByRole("button", { name: "Phoney's profile" }).click();
  await expect(desk.locator(".fd-overlay").getByRole("heading", { name: "Phoney" })).toBeVisible();
  await desk.locator(".fd-overlay").getByRole("button", { name: "Back", exact: true }).click();
  // Into the raid (8 s locally, then the boss's intro).
  for (const p of [desk, phone]) await expect.poll(() => phase(p), { timeout: 60_000 }).toMatch(/boss|play/);
  // Computer: the leaderboard beside the board; tap the other player's name.
  await desk.locator(".tower-side").getByRole("button", { name: "Phoney's profile" }).click();
  const sheet = desk.locator(".fd-overlay");
  await expect(sheet.getByRole("heading", { name: "Phoney" })).toBeVisible();
  // (Oct 28: another player's page is the public profile: Block and Report are in its ••• menu.)
  await expect(sheet.getByRole("button", { name: "More options" })).toBeEnabled();
  await expect(sheet.getByRole("button", { name: "Add Friend" })).toBeEnabled();
  // (Mid-match there's no game of yours to invite them to: Challenge is greyed, not gone.)
  await expect(sheet.getByRole("button", { name: "Challenge" })).toBeDisabled();
  await expect(sheet.getByRole("button", { name: "Edit name & icon" })).toHaveCount(0);
  await expect(sheet).not.toContainText(/@|Google|email/i);
  await sheet.getByRole("button", { name: "Back", exact: true }).click();
  await expect(sheet).toHaveCount(0);
  // Phone: open the leaderboard, tap the other player's name.
  await expect.poll(() => phase(phone), { timeout: 30_000 }).toBe("play");
  // (A boss screen's scoreboard on a phone: the panel beside the God King, opened full size by a tap, since Oct 25.)
  await phone.locator(".dk-panel .bp-tower").click();
  await phone.getByRole("dialog", { name: "Leaderboard" }).getByRole("button", { name: "Desky's profile" }).click();
  await expect(phone.locator(".fd-overlay").getByRole("heading", { name: "Desky" })).toBeVisible();
  await expect(phone.locator(".fd-overlay")).toContainText("Online now");
  // Report them (from the ••• menu): a reason, then the thanks. The report is about this match: a second one in it isn't counted again.
  await phone.locator(".fd-overlay").getByRole("button", { name: "More options" }).click();
  await phone.getByRole("menuitem", { name: "Report", exact: true }).click();
  for (const reason of ["Cheating", "Offensive name or icon", "Something else"]) await expect(phone.getByRole("button", { name: reason, exact: true })).toBeVisible();
  await phone.getByRole("button", { name: "Cheating", exact: true }).click();
  await expect(phone.getByText("Thanks, we'll look into it.")).toBeVisible();
  await phone.getByRole("dialog", { name: "Report Desky" }).getByRole("button", { name: "Close" }).click();
  await phone.locator(".fd-overlay").getByRole("button", { name: "More options" }).click();
  await phone.getByRole("menuitem", { name: "Report", exact: true }).click();
  await phone.getByRole("button", { name: "Something else", exact: true }).click();
  await expect(phone.getByText("You've already reported this player in this match.")).toBeVisible();
});

test("in a match: a bot's name opens a bot's card, yours opens your profile", { tag: "@phone-only" }, async ({ page }) => {
  test.setTimeout(2 * 60_000);
  await named(page, "Solo");
  await page.goto("/?debug&pace=quick&mode=crowd&augments=0");
  await soloFromHome(page);
  await expect.poll(() => phase(page), { timeout: 60_000 }).toMatch(/play|watching/);
  const board = test.info().project.name === "desktop" ? page.locator(".tower-side") : page.getByRole("dialog", { name: "Leaderboard" });
  if (test.info().project.name !== "desktop") await page.locator(".mini-tower-title").click();
  await board.locator(".tower-row:not(.you) .player-name").first().click();
  await expect(page.locator(".fd-overlay")).toContainText("Bots fill the empty seats in a match");
  await page.locator(".fd-overlay").getByRole("button", { name: "Back", exact: true }).click();
  // Your row shows twice in a pinned table (pinned over row 1 and in its place, Dec 3): tap the pinned one.
  await board.getByRole("button", { name: "Your profile", exact: true }).first().click();
  await expect(page.locator(".fd-overlay").getByRole("heading", { name: "Solo" })).toBeVisible();
  await expect(page.locator(".fd-overlay").getByRole("button", { name: "Edit name & icon" })).toBeVisible();
});

test("rides (Oct 31): the locker's Ride tab wears one; the preview's pawns ride it, in its idle, in boxes that don't move or grow; your profile's pawn rides it and Wearing lists it; off again, the pawn alone", async ({ page }) => {
  await named(page, "Rider");
  await page.goto("/");
  await expect(page.locator(".fd-hero-name")).toHaveText("Rider");
  // (No crate holds a ride yet; only admins have them. Given straight, as admins will own them.)
  await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 40 }]);
  await page.reload();
  await page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
  await page.getByRole("button", { name: "Open locker" }).click();
  const previews = page.locator(".locker-preview .locker-avatar");
  // (One pawn in the preview since Nov 7, in your default color; it was two, white and black.)
  await expect(previews).toHaveCount(1);
  const boxes = () => page.locator(".locker-preview, .locker-preview .locker-avatar, .locker-tabs").evaluateAll((els) => els.map((e) => [...Object.values(e.getBoundingClientRect().toJSON())]));
  const before = await boxes();
  await expect(page.locator(".locker-preview .avatar.riding")).toHaveCount(0);
  await page.getByRole("tab", { name: "Ride", exact: true }).click();
  const tile = page.getByRole("button", { name: /^Riding Chirp, Cobalt, purity 60\.0%/ });
  // Its tile: the ride with a pawn on it, drawn (not a stand-in).
  await expect(tile.locator(".item-art svg path")).not.toHaveCount(0);
  await tile.click();
  await expect(tile).toContainText("Worn");
  const riding = page.locator('.locker-preview .avatar.riding[data-ride="riding-chirp"]');
  await expect(riding).toHaveCount(1);
  // The pawn rides it inside the same box: nothing moved or grew (Eric's "nothing shifts").
  expectSameBoxes(await boxes(), before);
  for (const r of await riding.all()) {
    const a = (await r.boundingBox())!;
    const box = (await r.locator("xpath=..").boundingBox())!;
    expectSameBoxes([a.x, a.y, a.width, a.height], [box.x, box.y, box.width, box.height]);
  }
  // Its idle plays: the drawing changes over a couple of seconds.
  const pic = () => riding.first().innerHTML();
  const first = await pic();
  await expect.poll(pic, { timeout: 5_000 }).not.toBe(first);
  // Your profile: your pawn rides it, and Wearing lists it with its slot. (The locker's Back returns to the profile it was opened from, Dec 3.)
  await page.getByRole("button", { name: "Back", exact: true }).first().click();
  await expect(page.locator('.fd-card .avatar.riding[data-ride="riding-chirp"]')).toHaveCount(1);
  await expect(page.locator(".fd-item").filter({ hasText: "Riding Chirp" })).toContainText("Ride · Cobalt · 60% pure");
  // Off again: the pawn alone, in the same boxes.
  await page.getByRole("button", { name: "Open locker" }).click();
  await page.getByRole("tab", { name: "Ride", exact: true }).click();
  await page.getByRole("button", { name: /^Riding Chirp, Cobalt/ }).click();
  await expect(page.locator(".locker-preview .avatar.riding")).toHaveCount(0);
  await expect(page.locator(".locker-preview .avatar")).toHaveCount(1);
  expectSameBoxes(await boxes(), before);
});

test("a shiny ride's shine stays inside its own shapes (Eric, Nov 15: the pogo's slid across the preview as a rectangle): every shine's clip is its own region's, and no two clips on the page share an id with different shapes", async ({ page }) => {
  await named(page, "Shiny");
  await page.goto("/shop");
  // (Purity 98%: shiny. Boingo's Pogo has a region named "seat", the name that gave the rider cut's id; a shiny crown rides on it.)
  const [pogo, crown] = await giveItems(page, [
    { def: "boingo-pogo", color: "red", blemish: 2 },
    { def: "fire-ice-crown", color: "opal", blemish: 2 },
  ]);
  await wearItem(page, "ride", pogo!);
  await wearItem(page, "head", crown!);
  await page.reload();
  await page.getByRole("tab", { name: "Locker" }).click();
  await page.getByRole("tab", { name: "Ride", exact: true }).click();
  await expect(page.locator('.locker-preview .avatar.riding[data-ride="boingo-pogo"][data-drawn="1"]')).toHaveCount(1);
  await expect(page.locator(".locker-grid .item-art[data-drawn=\"1\"]").first()).toBeVisible();
  const clips = await page.evaluate(() => {
    // A shine's clip group is its Region's: the clipPath drawn beside it is the one its `url(#…)` must find on the page.
    const shines = [...document.querySelectorAll(".item-shine")].map((s) => {
      const g = s.parentElement!;
      const id = g.getAttribute("clip-path")!.match(/^url\(#(.+)\)$/)![1]!;
      return { id, own: document.getElementById(id) === g.parentElement!.querySelector(":scope > clipPath") };
    });
    const shapes = new Map<string, Set<string>>();
    for (const c of document.querySelectorAll("clipPath")) shapes.set(c.id, (shapes.get(c.id) ?? new Set()).add(c.innerHTML));
    return { shines, clashes: [...shapes].filter(([, s]) => s.size > 1).map(([id]) => id) };
  });
  // (The preview's pogo and crown, and the Ride tab's pogo tile: each region of each.)
  expect(clips.shines.length).toBeGreaterThan(5);
  expect(clips.shines.filter((s) => !s.own).map((s) => s.id), "shines whose clip is another shape's").toEqual([]);
  expect(clips.clashes, "clip ids drawn with two different shapes").toEqual([]);
});

test("rides on home (Nov 1): the big pawn and your ring ride Riding Chirp, its idle playing, in the same boxes (nothing grows or moves); off again, the pawn alone", async ({ page }) => {
  await named(page, "Rider");
  await page.goto("/");
  await expect(page.locator(".fd-hero-name")).toHaveText("Rider");
  const [ride] = await giveItems(page, [{ def: "riding-chirp", color: "cobalt", blemish: 40 }]);
  await page.reload();
  await expect(page.locator(".fd-hero-name")).toHaveText("Rider");
  // (The boxes the pawn is in: the card, the pawn, its box, and your ring; whatever it wears, they are these.)
  const boxes = () =>
    page.locator(".fd-hero, .fd-hero .fd-pawn-hero, .fd-hero .fd-pawn-box, .fd-ring, .fd-ring .fd-pawn-box, .fd-play-col").evaluateAll((els) => els.map((e) => Object.values(e.getBoundingClientRect().toJSON())));
  await expect(page.locator(".fd-hero .avatar")).toHaveCount(1);
  await expect(page.locator(".avatar.riding")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  const before = await boxes();
  await wearItem(page, "ride", ride!);
  await page.reload();
  await expect(page.locator(".fd-hero .avatar.riding[data-ride=\"riding-chirp\"]")).toHaveCount(1);
  // A computer's side menu's Profile item rides too (its top right ring went, Nov 7). A phone has no pawn up top since Nov 11
  // (its profile is the card's "View profile"): nothing of yours rides in the top bar.
  if (await page.locator(".fd-side .fd-menu-icon:visible").count()) await expect(page.locator(".fd-side .fd-menu-icon:visible .avatar.riding")).toHaveCount(1);
  else await expect(page.locator(".fd-top .avatar")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expectSameBoxes(await boxes(), before, "nothing grew or moved when the pawn mounted");
  // The ride fills the pawn's own box and its idle plays.
  const riding = page.locator(".fd-hero .avatar.riding");
  const a = (await riding.boundingBox())!;
  const box = (await riding.locator("xpath=..").boundingBox())!;
  expectSameBoxes([a.x, a.y, a.width, a.height], [box.x, box.y, box.width, box.height]);
  const pic = () => riding.innerHTML();
  const first = await pic();
  await expect.poll(pic, { timeout: 5_000 }).not.toBe(first);
  // At a size (Nov 1): every ride at 0.75 (RIDES.defaultScale, Eric: "0.75 is good"); an admin's `?rideScale=1` tries it as
  // drawn, the ride bigger under the same pawn, in the same boxes.
  expect(await riding.getAttribute("data-scale")).toBe("0.75");
  await page.goto("/?rideScale=1");
  await expect(page.locator('.fd-hero .avatar.riding[data-scale="1"]')).toHaveCount(1);
  await expect(page.locator(':is(.fd-ring, .fd-side .fd-menu-icon):visible .avatar.riding[data-scale="1"]')).toHaveCount((await page.locator(".fd-side .fd-menu-icon:visible").count()) ? 1 : 0);
  await page.evaluate(() => document.fonts.ready);
  expectSameBoxes(await boxes(), before, "nothing grew or moved at a bigger ride");
  // Off again: the pawn alone, in the same boxes.
  await wearItem(page, "ride", null);
  await page.reload();
  await expect(page.locator(".fd-hero .avatar")).toHaveCount(1);
  await expect(page.locator(".avatar.riding")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  expectSameBoxes(await boxes(), before);
});

/** Holds a ride's drawing's chunk (Nov 1, rides lazy: each its own, `/assets/<ride>-<hash>.js`) until the answer is called. */
async function holdDrawing(page: Page, ride: string): Promise<() => void> {
  let open!: () => void;
  const held = new Promise<void>((r) => (open = r));
  await page.route(new RegExp(`/assets/${ride}-[\\w-]{8}\\.js$`), async (route) => {
    await held;
    await route.continue();
  });
  return open;
}

test.describe("rides lazy", () => {
  // (No service worker: it would serve the ride's chunk from its cache, past the hold.)
  test.use({ serviceWorkers: "block" });
  test("rides lazy (Nov 1): each ride's drawing loads on its own; until it comes, home's pawn and ring, your profile's pawn and the locker's tile keep their boxes, the pawn sitting where it will ride; the ride appears under it and nothing moves", async ({ page }) => {
    // (Still: no hop on home, the idle on its first frame, so every box can be read twice.)
    await page.emulateMedia({ reducedMotion: "reduce" });
    await named(page, "Rider");
    await page.goto("/");
    await expect(page.locator(".fd-hero-name")).toHaveText("Rider");
    const [chirp] = await giveItems(page, [
      { def: "riding-chirp", color: "cobalt", blemish: 40 },
      { def: "moon-ride", color: "pearl", blemish: 40 },
    ]);
    await wearItem(page, "ride", chirp!);
    /** The boxes (each element's, rounded to a tenth of a pixel) and, in each, where the pawn sits (its top left and width). */
    const boxes = (sel: string) =>
      page.locator(sel).evaluateAll((els) =>
        els.map((e) => {
          const r = (b: DOMRect) => [b.x, b.y, b.width, b.height];
          const pawn = e.querySelector(".ride-pawn");
          return [...r(e.getBoundingClientRect()), ...(pawn ? r(pawn.getBoundingClientRect()).slice(0, 3) : [])];
        }),
      );
    /** The same once they've stopped moving (an overlay slides in as it opens). */
    const settled = async (sel: string) => {
      let prev = await boxes(sel);
      for (let i = 0; i < 40; i++) {
        await page.waitForTimeout(100);
        const now = await boxes(sel);
        if (now.length && JSON.stringify(now) === JSON.stringify(prev)) return now;
        prev = now;
      }
      throw new Error(`${sel}: never settled`);
    };
    // Home: your worn ride's drawing is asked for as the app starts; held back, the big pawn and your ring sit where they'll ride.
    let open = await holdDrawing(page, "riding-chirp");
    await page.reload();
    const home = ".fd-hero, .fd-hero .fd-pawn-box, .fd-hero .avatar.riding, .fd-ring:visible .fd-pawn-box, .fd-ring:visible .avatar.riding, .fd-side .fd-menu-icon:visible .avatar.riding";
    await expect(page.locator('.fd-hero .avatar.riding[data-ride="riding-chirp"][data-drawn="0"]')).toHaveCount(1);
    // (A computer's side menu's Profile item since Nov 7; a phone has no pawn up top since Nov 11: no ride to count.)
    const ringRides = (await page.locator(".fd-side .fd-menu-icon:visible").count()) ? 1 : 0;
    await expect(page.locator(':is(.fd-ring, .fd-side .fd-menu-icon):visible .avatar.riding[data-drawn="0"]')).toHaveCount(ringRides);
    await page.evaluate(() => document.fonts.ready);
    const homeBefore = await settled(home);
    open();
    await expect(page.locator('.fd-hero .avatar.riding[data-drawn="1"]')).toHaveCount(1);
    await expect(page.locator(':is(.fd-ring, .fd-side .fd-menu-icon):visible .avatar.riding[data-drawn="1"]')).toHaveCount(ringRides);
    expectSameBoxes(await boxes(home), homeBefore, "home: nothing moved when the ride came");
    // Your profile's pawn, the same.
    open = await holdDrawing(page, "riding-chirp");
    await page.reload();
    await page.getByRole("button", { name: "View profile", exact: true }).or(page.getByRole("navigation", { name: "Menu" }).getByRole("button", { name: "Profile" })).filter({ visible: true }).first().click();
    // (The profile itself first: until its data comes the page shows "Loading…" in a different layout, so a slow
    // server measured that one and then the loaded page, 255 px apart (CI, Nov 1). The ride is held either way.)
    await expect(page.locator(".fd-card .fd-seen")).toBeVisible();
    const card = ".fd-card .avatar.riding";
    await expect(page.locator(`${card}[data-drawn="0"]`)).toHaveCount(1);
    const cardBefore = await settled(`.fd-card .fd-pawn-box, ${card}`);
    open();
    await expect(page.locator(`${card}[data-drawn="1"]`)).toHaveCount(1);
    expectSameBoxes(await boxes(`.fd-card .fd-pawn-box, ${card}`), cardBefore, "your profile: nothing moved");
    // The locker's Ride tab: Moon's Ride's tile (its drawing not loaded on this page yet).
    open = await holdDrawing(page, "moon-ride");
    await page.getByRole("button", { name: "Open locker" }).click();
    await page.getByRole("tab", { name: "Ride", exact: true }).click();
    const tile = page.getByRole("button", { name: /^Moon's Ride, / });
    await expect(tile.locator('.item-art[data-drawn="0"]')).toHaveCount(1);
    const tileBoxes = () => tile.locator("xpath=.").evaluateAll((els) => els.map((e) => [e, e.querySelector(".item-art")!, e.querySelector(".ride-pawn")!].map((x) => Object.values(x.getBoundingClientRect().toJSON()))));
    await settled(".locker-grid");
    const tileBefore = await tileBoxes();
    open();
    await expect(tile.locator('.item-art[data-drawn="1"]')).toHaveCount(1);
    expectSameBoxes(await tileBoxes(), tileBefore, "the locker's tile: nothing moved");
  });
});

test("rides for an admin (Oct 31; admins own one of every item): the Ride tab has every ride's admin copy (Nov 1: every boss's); wearing Riding Chirp's, the preview rides it, and in the town square your pawn rides it, in its color", { tag: "@phone-only" }, async ({ page }) => {
  await named(page, "Eric");
  // (Once this page's account exists, as a player: no ride.)
  await page.goto("/shop");
  await page.getByRole("tab", { name: "Locker" }).click();
  await expect(page.getByText("No crate items here yet. Open a crate!")).toBeVisible();
  await asServerAdmin(page);
  await page.reload();
  await page.getByRole("tab", { name: "Locker" }).click();
  await page.getByRole("tab", { name: "Ride", exact: true }).click();
  const grid = page.locator(".locker-grid").first();
  const rides = ITEM_DEFS.filter((d) => d.slot === "ride").length;
  // (23 rides: 18 boss rides (Nov 23: Birdie's Train) and, since Nov 27, the 5 crate riders; plus each boss ride's HunChess colorway
  // since Nov 6 (18; the crate riders have none), the Welcome Crate's: an admin owns one of every item, an admins-first boss's too;
  // since Dec 17, Santa's Sleigh from the Claus Crate; since Dec 28, Bramble's Honey Wand and its HunChess colorway;
  // since Dec 30, his Circus Unicycle, which has no colorway.)
  expect(rides).toBe(45);
  await expect(grid.locator(".locker-item")).toHaveCount(rides);
  await expect(grid.locator(".locker-admin")).toHaveCount(rides);
  const chirp = grid.getByRole("button", { name: /^Riding Chirp, / });
  await chirp.click();
  await expect(chirp.locator(".locker-worn")).toHaveText("Worn");
  await expect(page.locator('.locker-preview .avatar.riding[data-ride="riding-chirp"]')).toHaveCount(1);
  // (Saved before leaving the page: "Worn" shows at the tap, before the server has it (Nov 30), and the page's load below cut the save
  // off, so the town read your old look and you walked on foot. Dec 5, #1257.)
  await expect(page.locator(".locker-saving")).toHaveText("");
  // In the town square, as the town reads anyone's look: your pawn on the admin copy's ride, in its red.
  await page.goto("/town?sky=day");
  await expect.poll(() => page.evaluate(() => (window as unknown as { __townRide?: () => { you: { ride: string | null; color: string | null; ready: boolean } } | null }).__townRide?.()?.you ?? null), { timeout: 20_000 }).toEqual(
    expect.objectContaining({ ride: "riding-chirp", color: "red", ready: true }),
  );
});

test.describe("your account not loading (Nov 20)", () => {
  // (No service worker: page.route sees every request the page makes.)
  test.use({ serviceWorkers: "block" });
  test("the shop (Dec 24): it says so with Try again, never \"0\" coins, and comes right by itself once the server's back", async ({ page }) => {
    await page.goto("/?nolanding");
    await asSignedIn(page);
    await setCoins(page, 45);
    let failing = true;
    await page.route("**/api/me*", (route) => (failing ? route.fulfill({ status: 500, json: { message: "down" } }) : route.fallback()));
    await page.goto("/shop?nolanding");
    await expect(page.getByText("HunChess couldn't load your account just now. Please try again.")).toBeVisible({ timeout: 10_000 });
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    const coins = page.locator(".shop-coins-buy");
    await expect(coins).toHaveText("…+");
    failing = false;
    // (Nobody taps: asked again 10 s on, a quarter random.)
    await expect(coins).toHaveText("45+", { timeout: 20_000 });
    await expect(page.getByRole("button", { name: "Try again" })).toHaveCount(0);
  });

  test("Profile never sits on \"Loading…\": the server failing, it says so, and Try again loads it; signed out of the site's gate (a 302 to its login), \"Sign in again\" there and in one notice over the app", async ({ page }) => {
    // The server failing your profile (twice: the load's own second try too).
    let failing = true;
    await page.route("**/api/me*", (route) => (failing ? route.fulfill({ status: 503, json: { message: "down" } }) : route.fallback()));
    await page.goto("/profile");
    const card = page.locator(".fd-card");
    await expect(card.getByText("HunChess couldn't load your account just now. Please try again.")).toBeVisible({ timeout: 5_000 });
    await expect(card.getByText("Loading…")).toHaveCount(0);
    // (Not the gate: no notice, no "Sign in again".)
    await expect(page.locator(".site-gate")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Sign in again" })).toHaveCount(0);
    failing = false;
    await card.getByRole("button", { name: "Try again" }).click();
    await expect(page.getByRole("button", { name: "Edit name & icon" })).toBeVisible({ timeout: 10_000 });

    // Signed out of the site's gate: every /api/* request answered with a redirect to its login, on another origin.
    await page.unroute("**/api/me*");
    await page.route("**/api/**", (route) =>
      route.fulfill({ status: 302, headers: { location: "https://hunchess-test.cloudflareaccess.com/cdn-cgi/access/login/hunchess.com" } }),
    );
    await page.reload();
    await expect(card.getByText("You've been signed out of the site, so your account, friends and chat can't load.")).toBeVisible({ timeout: 5_000 });
    await expect(card.getByText("Loading…")).toHaveCount(0);
    await expect(card.getByRole("button", { name: "Sign in again" })).toBeVisible();
    await expect(card.getByRole("button", { name: "Try again" })).toBeVisible();
    // The same, once, over the whole app (it stays on any screen): its own "Sign in again".
    const notice = page.locator(".site-gate");
    await expect(notice).toHaveCount(1);
    await expect(notice.getByRole("button", { name: "Sign in again" })).toBeVisible();
    // "Sign in again" loads the page again from the network (where the gate shows its login).
    const reloaded = page.waitForEvent("load");
    await notice.getByRole("button", { name: "Sign in again" }).click();
    await reloaded;
    await expect(notice).toHaveCount(1, { timeout: 5_000 });
  });
});

/**
 * The coin pop-up's heads-up stands in the middle of the window and nothing under it scrolls (layout audit item 11, Dec 2;
 * docs/decisions/2026-12-02-coin-headsup-centered.md): on the small phone, and on the upright tablet zoomed as the phone's layout is.
 */
test("the coin heads-up: centered in the window, the shop under it locked, scaled up on the upright tablet", { tag: "@phone-only" }, async ({ browser }) => {
  for (const v of [VIEWPORTS.smallPhone, VIEWPORTS.tablet]) {
    const page = await (await viewportContext(browser, v)).newPage();
    await named(page, "Heads Up");
    // (The small phone: the coin count tapped before this new device's account is in, its load held until the pop-up is up. The pop-up
    // asks once the account is in: main's run on Dec 4 had the tap win that race, the server's "No account on this device yet." for
    // good and no heads-up.)
    const early = v === VIEWPORTS.smallPhone;
    let letIn = () => {};
    if (early) {
      const held = new Promise<void>((f) => (letIn = f));
      await page.route(/\/api\/me\?/, async (r) => (await held, r.continue()));
    }
    // (As one who can buy: a guest reads why not instead, with no heads-up first, Dec 23. A refusal, as "No account", comes through as it is.)
    await page.route("**/api/buy", async (r) => {
      const res = await r.fetch();
      await (res.ok() ? r.fulfill({ response: res, json: { ...(await res.json()), line: null } }) : r.fulfill({ response: res }));
    });
    await page.goto("/shop");
    await page.locator(".shop-coins-buy").click();
    await expect(page.locator(".coins-pop")).toBeVisible();
    letIn();
    const box = page.locator(".coin-heads-up");
    await expect(box).toBeVisible();
    await expect(page.locator(".coins-lead")).not.toHaveText(/No account/);
    await box.evaluate((e) => Promise.all(e.getAnimations().map((a) => a.finished)));
    const b = (await box.boundingBox())!;
    expect(Math.abs(b.x + b.width / 2 - v.width / 2), v.id).toBeLessThan(2);
    expect(Math.abs(b.y + b.height / 2 - v.height / 2), v.id).toBeLessThan(2);
    // (The shop is taller than the window at both sizes; a swipe over the box doesn't move it.)
    expect(await page.evaluate(() => document.documentElement.scrollHeight > innerHeight), v.id).toBe(true);
    const y = await page.evaluate(() => scrollY);
    await page.mouse.move(b.x + b.width / 2, b.y + 20);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(300);
    expect(await page.evaluate(() => scrollY), v.id).toBe(y);
    // (The tablet: the card zoomed past its phone width, the coin card about 75% of the window, never edge to edge.)
    if (v === VIEWPORTS.tablet) {
      expect(b.width).toBeGreaterThan(500);
      const pop = (await page.locator(".coins-pop").boundingBox())!;
      expect(pop.width / v.width).toBeLessThan(0.8);
    }
    await page.context().close();
  }
});

/**
 * Buying coins (payments PR 7, Dec 2; screens/Coins.tsx, docs/decisions/2026-12-02-coin-screen.md, 2026-12-02-coin-shop-popup.md): the
 * coin count in the shop opens the coin pop-up over the shop (its ✕, Escape and Back close it; Best value on the computed pack; one bottom
 * line: the Handbook's Refunds and Purchases); its heads-up comes first each time until "Don't show this again" is ticked, then never; the packs greyed by the
 * server's lines (a tap shows the line); the band question at the first Buy, the stand-in checkout (Stripe's page until PR 8), the
 * first purchase's one-time pop-up; and your profile's "Total coins N · Refundable N", which opens Purchases with each order number.
 */
test("buying coins: the pop-up over the shop (✕, Escape, Back), Best value computed, the bottom line's two links, the heads-up until ticked away, packs greyed by the server's lines, the server's packs and prices, the band, the stand-in checkout, the first-purchase pop-up, the profile's line and Purchases", async ({ page }) => {
  test.setTimeout(90_000);
  await asSignedIn(page, "coins");
  await page.goto("/shop");
  const pill = page.locator(".shop-coins-buy");
  const before = Number((await pill.innerText()).replace(/\D/g, ""));
  const headsUp = page.locator(".coin-heads-up");
  const layer = page.getByTestId("coins-layer");
  // Not now: the pop-up closes, the shop as it was; asked again next time.
  await pill.click();
  await expect(headsUp).toContainText("Everything in HunChess can be earned by playing.");
  await headsUp.getByRole("button", { name: "Not now" }).click();
  await expect(layer).toHaveCount(0);
  await expect(page.locator(".screen.shop")).toBeVisible();
  await pill.click();
  await expect(headsUp).toBeVisible();
  // Ticked: never again (stored on the account: after a reload too).
  await headsUp.getByLabel("Don't show this again").check();
  await headsUp.getByRole("button", { name: "Continue" }).click();
  await expect(headsUp).toHaveCount(0);
  await page.reload();
  await pill.click();
  const packs = page.locator(".coins-pack");
  await expect(packs).toHaveCount(5);
  // (The answer is in once the packs are tappable: the band question due, every pack is.)
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(0);
  await expect(headsUp).toHaveCount(0);
  await expect(packs.first()).toContainText("or about 6 games of play");
  // A pop-up over the shop, never a page of its own (Eric, Dec 2): the shop stays under it, the address too.
  await expect(layer).toBeVisible();
  await expect(page.locator(".screen.shop")).toBeAttached();
  expect(new URL(page.url()).pathname).toBe("/shop");
  // Best value: the most coins per dollar (6,000 for $49.99 today), with its ribbon; the chips computed too.
  await expect(page.locator(".coins-pack.best")).toHaveCount(1);
  await expect(page.locator(".coins-pack.best")).toHaveAttribute("data-pack", "coins-6000");
  await expect(page.locator(".coins-pack.best .coins-ribbon")).toHaveText("BEST VALUE");
  await expect(page.locator(".coins-pack[data-pack='coins-520'] .coins-more")).toHaveText("+4%");
  await expect(page.locator(".coins-pack[data-pack='coins-200'] .coins-more")).toHaveCount(0);
  // Nothing overlaps on any phone width (320 to 430 px): each card's coins, words and price apart and inside its card.
  const size = page.viewportSize()!;
  for (const width of [320, 375, 430]) {
    await page.setViewportSize({ width, height: 844 });
    const clashes = await page.locator(".coins-pack").evaluateAll((cards) =>
      cards.flatMap((card) => {
        const c = card.getBoundingClientRect();
        const parts = [".coins-pile", ".coins-pack-text", ".coins-buy"].map((s) => card.querySelector(s)!.getBoundingClientRect());
        const apart = (a: DOMRect, b: DOMRect) => a.right <= b.left + 0.5 || b.right <= a.left + 0.5 || a.bottom <= b.top + 0.5 || b.bottom <= a.top + 0.5;
        const inside = (a: DOMRect) => a.left >= c.left - 0.5 && a.right <= c.right + 0.5 && a.top >= c.top - 0.5 && a.bottom <= c.bottom + 0.5;
        const bad = [!apart(parts[0]!, parts[1]!), !apart(parts[1]!, parts[2]!), !apart(parts[0]!, parts[2]!), ...parts.map((p) => !inside(p))];
        return bad.some(Boolean) ? [card.getAttribute("data-pack")] : [];
      }),
    );
    expect(clashes, `${width} px`).toEqual([]);
  }
  await page.setViewportSize(size);
  // ✕, Escape and the back gesture each close it, and the shop stays.
  await layer.getByRole("button", { name: "Close" }).click();
  await expect(layer).toHaveCount(0);
  await pill.click();
  await expect(layer).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(layer).toHaveCount(0);
  await pill.click();
  await expect(layer).toBeVisible();
  await page.goBack();
  await expect(layer).toHaveCount(0);
  await expect(page.locator(".screen.shop")).toBeVisible();
  expect(new URL(page.url()).pathname).toBe("/shop");
  // The bottom line's Your purchases: the Purchases sheet over the pop-up; its ✕ back to the pop-up.
  await pill.click();
  await layer.locator(".coins-purchases-link").click();
  await expect(page.locator(".purchases-sheet")).toBeVisible();
  await page.locator(".purchases-sheet").getByRole("button", { name: "Close" }).click();
  await expect(page.locator(".purchases-sheet")).toHaveCount(0);
  await expect(layer).toBeVisible();

  // The band question, then the stand-in checkout, then the one-time pop-up.
  await packs.first().locator(".coins-buy").click();
  const band = page.locator(".coin-band");
  await expect(band).toContainText("Before you buy coins: when were you born?");
  await band.getByLabel("Birth month", { exact: true }).selectOption("3");
  await band.getByLabel("Birth year", { exact: true }).selectOption(String(new Date().getFullYear() - 30));
  await band.getByRole("button", { name: "Continue" }).click();
  // (What was picked is asked back before it counts, Dec 24.)
  await band.getByRole("button", { name: "Yes" }).click();
  const checkout = page.locator(".coin-checkout");
  await expect(checkout).toContainText("200 coins for $1.99");
  await checkout.getByRole("button", { name: "Pay $1.99" }).click();
  await expect(page.locator(".coin-first")).toContainText("Your coins are in. Your refundable balance is always in your profile.");
  await page.locator(".coin-first").getByRole("button", { name: "OK" }).click();
  const shown = () => page.locator(".coins-count").innerText().then((t) => Number(t.replace(/\D/g, "")));
  await expect.poll(shown).toBe(before + 200);
  // A second purchase: no pop-up.
  await packs.nth(1).locator(".coins-buy").click();
  await page.locator(".coin-checkout").getByRole("button", { name: "Pay $4.99" }).click();
  await expect(page.locator(".coins-lead")).toHaveText("520 coins added.");
  await expect(page.locator(".coin-first")).toHaveCount(0);
  await expect.poll(shown).toBe(before + 720);

  // Packs greyed per the server's line (16-17 with $10 left this month: the three dearest), each still tappable for its line.
  const leftLine = "Monthly limit for players under 18: $10 left.";
  await page.route("**/api/buy", (route) =>
    route.fulfill({
      json: {
        line: null,
        askBand: false,
        held: false,
        leftCents: 1000,
        headsUp: false,
        packs: [
          { id: "coins-200", coins: 200, cents: 199, line: null },
          { id: "coins-520", coins: 520, cents: 499, line: null },
          { id: "coins-1100", coins: 1100, cents: 999, line: null },
          { id: "coins-2300", coins: 2300, cents: 1999, line: leftLine },
          { id: "coins-6000", coins: 6000, cents: 4999, line: leftLine },
        ],
      },
    }),
  );
  const box = await page.locator(".coins-packs").boundingBox();
  await layer.getByRole("button", { name: "Close" }).click();
  await pill.click();
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(2);
  await expect(page.locator(".coins-pack.greyed[data-pack='coins-2300']")).toBeVisible();
  // (Greyed, never removed: the packs keep their box.)
  expectSameBoxes((await page.locator(".coins-packs").boundingBox())?.height, box?.height);
  // (aria-disabled, so Playwright won't tap it unforced; a finger can, and the tap shows why.)
  await page.locator(".coins-pack[data-pack='coins-6000'] .coins-buy").click({ force: true });
  await expect(page.locator(".coins-lead")).toHaveText(leftLine);
  await expect(page.locator(".coin-checkout")).toHaveCount(0);
  await page.unroute("**/api/buy");

  // Not on sale (PAYMENTS.live off, the server's switch, Dec 3; production's answer until purchases open): every pack drawn and greyed,
  // never hidden, its line in the box, and a tap shows it with no band question and no checkout.
  const notOnSale = "Coin packs aren't on sale yet. You can earn coins by playing.";
  await page.route("**/api/buy", (route) =>
    route.fulfill({
      json: { line: notOnSale, askBand: false, held: false, leftCents: null, headsUp: false, packs: PAYMENTS.packs.map((p) => ({ ...p, line: notOnSale })) },
    }),
  );
  await layer.getByRole("button", { name: "Close" }).click();
  await pill.click();
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(PAYMENTS.packs.length);
  expect((await page.locator(".coins-packs").boundingBox())?.height).toBe(box?.height);
  await expect(page.locator(".coins-lead")).toHaveText(notOnSale);
  await page.locator(".coins-pack[data-pack='coins-520'] .coins-buy").click({ force: true });
  await expect(page.locator(".coins-lead")).toHaveText(notOnSale);
  await expect(page.locator(".coin-checkout, .coin-band")).toHaveCount(0);
  await page.unroute("**/api/buy");

  // The server's packs, never the app's (review M2): a deploy changed the first pack (250 coins for $2.49) and dropped the last; this
  // app is older. The screen draws the server's coins and price, the checkout too, and the dropped pack stays in its place, greyed.
  const changed = { line: null, askBand: false, held: false, leftCents: null, headsUp: false };
  await page.route("**/api/buy", (route) =>
    route.fulfill({
      json: {
        ...changed,
        packs: [
          { id: "coins-200", coins: 250, cents: 249, line: null },
          { id: "coins-520", coins: 520, cents: 499, line: null },
          { id: "coins-1100", coins: 1100, cents: 999, line: null },
          { id: "coins-2300", coins: 2300, cents: 1999, line: null },
        ],
      },
    }),
  );
  await layer.getByRole("button", { name: "Close" }).click();
  await pill.click();
  const firstPack = page.locator(".coins-pack[data-pack='coins-200']");
  await expect(firstPack).toContainText("250 coins");
  await expect(firstPack.locator(".coins-buy")).toHaveText("$2.49");
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(1);
  await expect(page.locator(".coins-pack.greyed[data-pack='coins-6000']")).toBeVisible();
  // (Best value from the packs on sale: the server dropped 6,000, so it's the 2,300.)
  await expect(page.locator(".coins-pack.best")).toHaveAttribute("data-pack", "coins-2300");
  expectSameBoxes((await page.locator(".coins-packs").boundingBox())?.height, box?.height);
  await firstPack.locator(".coins-buy").click();
  await expect(page.locator(".coin-checkout")).toContainText("250 coins for $2.49");
  await expect(page.locator(".coin-checkout").getByRole("button", { name: "Pay $2.49" })).toBeVisible();
  await page.locator(".coin-checkout").getByRole("button", { name: "Cancel" }).click();
  await page.locator(".coins-pack[data-pack='coins-6000'] .coins-buy").click({ force: true });
  await expect(page.locator(".coins-lead")).toHaveText("That coin pack isn't sold.");
  await page.unroute("**/api/buy");
  // The bottom line's Refunds and chargebacks: the Handbook at its Refunds chapter.
  await layer.locator(".coins-refunds-link").click();
  await expect(layer).toHaveCount(0);
  await expect(page.locator("#hb-refunds")).toBeInViewport();

  // The profile's line, and Purchases with each order number.
  await page.goto("/profile");
  const line = page.locator(".profile-coin-line");
  await expect(line).toContainText(`Total coins ${(before + 720).toLocaleString("en-US")} · Refundable 720`);
  await line.click();
  const rows = page.locator(".purchases-sheet .purchase-row");
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toContainText("520 coins");
  await expect(rows.first()).toContainText("$4.99");
  await expect(rows.first()).toContainText("Paid");
  await expect(rows.first().locator(".purchase-order code")).toHaveText(/^[0-9A-F]{4}(-[0-9A-F]{4}){5}$/);
  // The line's numbers come from one read; when it fails, both show "…", never a made-up 0 (review m3).
  await page.route("**/api/buy/purchases", (route) => route.fulfill({ status: 500, json: { message: "Something went wrong." } }));
  await page.reload();
  await expect(line).toContainText("Total coins … · Refundable …");
  await page.unroute("**/api/buy/purchases");
});

/**
 * Buying coins through Stripe (payments PR 8, Dec 13; checkout.ts, Coins.tsx StripeCheckout): this server has no Stripe key, so the
 * answers a server with Stripe's test key gives an admin are stood in here (`/api/buy` saying Stripe and test mode, the checkout's
 * address, Stripe's page, the way back's answer). The app's side: the test-mode line, the checkout card with the test card, Pay posting
 * the pack, the price shown and a request id and opening Stripe's page in a new tab (Dec 30; e2e/pay-tab.spec.ts has the two tabs); back at /shop?paid=… the coin pop-up opens and says how it went
 * (left without paying; paid, with the first purchase's pop-up), and the address is tidied.
 */
test("buying coins through Stripe (PR 8): the test-mode line and card, Pay opens Stripe's page in a new tab; back at /shop?paid=… the pop-up says how it went, the coin reveal plays once (Dec 13), the best-value pack's bonus pile matching its +30%", async ({ page }) => {
  test.setTimeout(60_000);
  await asSignedIn(page, "stripe");
  await page.route("**/api/buy", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), headsUp: false, checkout: "stripe", testMode: true } });
  });
  let posted: unknown = null;
  await page.route("**/api/buy/checkout", async (route) => {
    posted = route.request().postDataJSON();
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_e2e", session: "cs_test_e2e" } });
  });
  await page.context().route("https://checkout.stripe.com/**", (route) => route.fulfill({ contentType: "text/html", body: "<title>Stripe</title><p>Stripe's page</p>" }));
  await page.goto("/shop");
  await page.locator(".shop-coins-buy").click();
  const lead = page.locator(".coins-lead");
  await expect(lead).toHaveText("Test mode: no real money.");
  await page.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
  // A first purchase: the birthday question, then Stripe's card (Dec 26: its answer lost how this server takes payment).
  const band = page.locator(".coin-band");
  await band.getByLabel("Birth month", { exact: true }).selectOption("3");
  await band.getByLabel("Birth year", { exact: true }).selectOption("1990");
  await band.getByRole("button", { name: "Continue" }).click();
  await band.getByRole("button", { name: "Yes" }).click();
  const card = page.locator(".coin-checkout");
  await expect(card).toContainText("Test mode: no real money. Pay with Stripe's test card, 4242 4242 4242 4242");
  await expect(card).toContainText("200 coins for $1.99");
  // Right under Pay, in test mode too (Eric, Dec 13).
  const under = card.locator(".coin-checkout-redirect");
  await expect(under).toHaveText("Stripe opens in a new tab.");
  // (Once the card's slide-in (fd-sheet-in, 220 ms) is over: the two boxes are read one after the other, and mid-slide the card moved
  // between them, the line reading above Pay's foot. Dec 19.)
  await card.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const payBox = (await card.getByRole("button", { name: "Pay $1.99" }).boundingBox())!;
  const underBox = (await under.boundingBox())!;
  expect(underBox.y).toBeGreaterThanOrEqual(payBox.y + payBox.height);
  expect(underBox.y - (payBox.y + payBox.height)).toBeLessThan(16);
  const opened = page.waitForEvent("popup");
  await card.getByRole("button", { name: "Pay $1.99" }).click();
  const tab = await opened;
  await tab.waitForURL("https://checkout.stripe.com/**");
  await tab.close();
  expect(posted).toMatchObject({ pack: "coins-200", cents: 199, request: expect.stringMatching(/^[A-Za-z0-9_-]{8,64}$/) });
  // Back after leaving Stripe's page without paying: the shop, the coin pop-up and its line; the address tidied.
  await page.goto("/shop?paid=canceled");
  await expect(page.getByTestId("coins-layer")).toBeVisible();
  await expect(lead).toHaveText("You left the checkout, so no money was taken.");
  expect(new URL(page.url()).search).toBe("");
  // Back after paying: the server's word (stood in) says the coins are in, and this was the first purchase.
  let asked: unknown = null;
  await page.route("**/api/buy/paid", async (route) => {
    asked = route.request().postDataJSON();
    await route.fulfill({ json: { status: "paid", coins: 200, first: true } });
  });
  await page.goto("/shop?paid=cs_test_e2e");
  await expect(lead).toHaveText("200 coins added.");
  // The coin reveal first (Dec 13): the 200 pack has no bonus, so one pile; then the first purchase's pop-up.
  const reveal = page.getByTestId("coin-reveal");
  await expect(reveal).toHaveAttribute("data-total", "200");
  await expect(reveal).toHaveAttribute("data-bonus", "0");
  await expect(page.getByTestId("coin-reveal-bonus")).toHaveCount(0);
  await reveal.getByRole("button", { name: "OK" }).click();
  await expect(reveal).toHaveCount(0);
  await expect(page.locator(".coin-first")).toContainText("Your coins are in.");
  expect(asked).toEqual({ session: "cs_test_e2e" });
  expect(new URL(page.url()).search).toBe("");
  await page.locator(".coin-first").getByRole("button", { name: "OK" }).click();

  // The best-value pack (Eric, Dec 13: "your normal pile, and then it adds next to it your little bit of bonus"): its card's chip says
  // +30%, and the reveal's two piles are what $49.99 buys at the 200 pack's rate and the bonus, adding up to the coins credited, with the
  // same +30%. The box keeps one size from its first frame to its last; a reload of the same address doesn't play it again.
  await expect(page.locator(".coins-pack[data-pack='coins-6000'] .coins-more")).toHaveText("+30%");
  await page.unroute("**/api/buy/paid");
  await page.route("**/api/buy/paid", (route) => route.fulfill({ json: { status: "paid", coins: 6550, first: false } }));
  await page.goto("/shop?paid=cs_test_best");
  await expect(reveal).toHaveAttribute("data-cr", "run");
  // (Its laid-out box: the pop-in scale aside.)
  const size = async () => reveal.evaluate((el: HTMLElement) => `${el.offsetWidth}x${el.offsetHeight}`);
  const first = await size();
  await expect(reveal).toHaveAttribute("data-base", "5024");
  await expect(reveal).toHaveAttribute("data-bonus", "1526");
  await expect(reveal).toHaveAttribute("data-total", "6550");
  await expect(reveal).toContainText("+30% BONUS");
  await expect(reveal).toHaveAttribute("data-cr", "done", { timeout: 10_000 });
  expect(await size()).toBe(first);
  await expect(page.getByTestId("coin-reveal-base")).toHaveText("5,024");
  await expect(page.getByTestId("coin-reveal-bonus")).toHaveText("+1,526");
  await expect(page.getByTestId("coin-reveal-total")).toHaveText("6,550");
  await page.keyboard.press("Escape");
  await expect(reveal).toHaveCount(0);
  await expect(page.getByTestId("coins-layer")).toBeVisible();
  await page.goto("/shop?paid=cs_test_best");
  await expect(lead).toHaveText("6,550 coins added.");
  await expect(reveal).toHaveCount(0);
});

/**
 * What a player sees when buying goes wrong (Dec 23, the payments audit): Stripe's answers stood in, as above. A dropped connection says so in
 * our words; where the browser refuses the new tab (Dec 30), Stripe's page opens in this one, and the browser's back to the page as it was left (kept whole: `pageshow`, persisted) frees Pay and Cancel; coins that come late
 * show when the page is looked at again; an account below zero reads why at once, with no heads-up card first, and its count has its comma.
 */
test("buying coins when something goes wrong (Dec 23): a dropped connection, the browser's back from Stripe, coins that come late, and a balance below zero", async ({ page }) => {
  await asSignedIn(page, "late");
  await page.route("**/api/buy", async (route) => {
    const res = await route.fetch();
    await route.fulfill({ response: res, json: { ...(await res.json()), headsUp: false, askBand: false, line: null, checkout: "stripe", testMode: true } });
  });
  const requests: { request: string; after?: string }[] = [];
  let answer: "down" | "page" | "paid" = "down";
  await page.route("**/api/buy/checkout", async (route) => {
    requests.push(route.request().postDataJSON() as { request: string });
    if (answer === "down") return route.abort();
    if (answer === "paid") return route.fulfill({ status: 409, json: { message: BUY_LINES.wentThrough, ended: true } });
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_back0001", session: "cs_test_back0001" } });
  });
  // (No new tab here, as a browser that blocks it: Stripe's page opens in this one.)
  await page.addInitScript(() => (window.open = () => null));
  // (Stripe's page never answers, so the card stays as it was left, busy.)
  await page.route("https://checkout.stripe.com/**", (route) => route.fulfill({ status: 204 }));
  await page.goto("/shop");
  await page.locator(".shop-coins-buy").click();
  await page.locator(".coins-pack[data-pack='coins-200'] .coins-buy").click();
  const card = page.locator(".coin-checkout");
  const [pay, cancel, msg] = [card.getByRole("button", { name: "Pay $1.99" }), card.getByRole("button", { name: "Cancel" }), card.locator(".coin-dialog-msg")];
  await pay.click();
  await expect(msg).toHaveText("HunChess didn't answer. Check your connection and try again.");
  await expect(pay).toBeEnabled();
  answer = "page";
  await pay.click();
  await expect.poll(() => requests.length).toBe(2);
  await expect(pay).toBeDisabled();
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
  await expect(pay).toBeEnabled();
  await expect(cancel).toBeEnabled();
  // (That payment had gone through: Pay says so, on the card. Then Pay again is a new Buy.)
  answer = "paid";
  const tall = (await card.boundingBox())!.height;
  await pay.click();
  await expect(msg).toHaveText(BUY_LINES.wentThrough);
  await expect(pay).toBeEnabled();
  expect((await card.boundingBox())!.height).toBe(tall);
  // (No answer to that one, so no page is on its way when the test goes on.)
  answer = "down";
  await pay.click();
  await expect(msg).toHaveText("HunChess didn't answer. Check your connection and try again.");
  // (Closed before the answer came: the page stays where it is.)
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  let sent = 0;
  await page.route("https://checkout.stripe.com/**", (route) => (sent++, route.fulfill({ status: 204 })));
  await page.route("**/api/buy/checkout", async (route) => {
    await held;
    await route.fulfill({ json: { url: "https://checkout.stripe.com/c/pay/cs_test_back0002", session: "cs_test_back0002" } });
  });
  await pay.click();
  await page.keyboard.press("Escape");
  await expect(card).toHaveCount(0);
  const answered = page.waitForResponse("**/api/buy/checkout");
  release();
  await answered;
  await page.waitForTimeout(300);
  expect(sent).toBe(0);
  const id = requests[0]!.request;
  expect(requests.map((r) => [r.request === id, r.after])).toEqual([[true, undefined], [true, undefined], [true, "cs_test_back0001"], [false, undefined]]);

  // Back from paying, with no answer, then still being confirmed: looked at again, the coins are in.
  let paid: "down" | "pending" | "paid" = "down";
  await page.route("**/api/buy/paid", (route) =>
    paid === "down" ? route.abort() : route.fulfill({ json: paid === "paid" ? { status: "paid", coins: 200, first: false } : { status: "pending", message: BUY_LINES.paidPending } }),
  );
  await page.goto("/shop?paid=cs_test_late");
  const lead = page.locator(".coins-lead");
  await expect(lead).toHaveText("HunChess didn't answer. If you paid, your coins will still arrive. We'll keep checking.");
  paid = "pending";
  await expect(lead).toHaveText(BUY_LINES.paidPending);
  paid = "paid";
  await page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
  await expect(lead).toHaveText("200 coins added.");
  await page.unroute("**/api/buy/paid");

  // Below zero (the server's own answer): the line at once, and the count's comma.
  await page.unroute("**/api/buy");
  await localSql(page, "INSERT INTO wallets (user_id, coins) VALUES (?, -1050) ON CONFLICT (user_id) DO UPDATE SET coins = -1050", await pageAccountId(page));
  await page.goto("/shop");
  await expect(page.locator(".shop-coins-buy")).toHaveText("-1,050+");
  await page.locator(".shop-coins-buy").click();
  await expect(lead).toHaveText(BUY_LINES.belowZero);
  await expect(page.locator(".coin-heads-up")).toHaveCount(0);
  await expect(page.locator(".coins-pack.greyed")).toHaveCount(5);
});

test("refunds (payments PR 9): from your profile's coin line, a purchase's Refund, its confirmation, the message with its optional comment (Submit greyed until there's text), then the row greyed with its line; the item returns; the app's own card and buttons (Eric, Dec 2: no FF blue box); every row one height, 320 px too; held, Refund greyed; nothing moves", async ({ page }) => {
  test.setTimeout(90_000);
  const me = await asSignedIn(page, "refund");
  await page.goto("/profile");
  // Two purchases, through the stand-in checkout (the real rule and credit): the band answered first, as the coin screen does. The first
  // aged past the 14 days, so its Refund is greyed with the longest reason (three lines at 320 px: the review's finding 8).
  const origin = new URL(page.url()).origin;
  const post = (path: string, data: unknown) => page.request.post(path, { headers: { origin, "content-type": "application/json" }, data });
  expect((await post("/api/buy/band", { band: "18+" })).ok()).toBe(true);
  expect((await post("/api/buy/fake", { pack: "coins-200" })).ok()).toBe(true);
  const days15 = 15 * 86_400_000;
  await localSql(page, "UPDATE purchases SET paid_at = paid_at - ?, created_at = created_at - ? WHERE user_id = ?", days15, days15, me);
  expect((await post("/api/buy/fake", { pack: "coins-200" })).ok()).toBe(true);
  await page.reload();
  const line = page.locator(".profile-coin-line");
  await expect(line).toContainText("Refundable 200");
  await line.click();
  const sheet = page.locator(".purchases-sheet");
  const row = sheet.locator(".purchase-row").first();
  const refund = row.locator(".purchase-refund");
  await expect(refund).toHaveText("Refund $1.99 (200 coins)");
  await expect(row.locator(".purchase-refund-line")).toContainText("You can refund the coins you haven't spent until");
  const old = sheet.locator(".purchase-row").nth(1);
  await expect(old.locator(".purchase-refund")).toHaveAttribute("aria-disabled", "true");
  await expect(old.locator(".purchase-refund-line")).toHaveText("Coins can be refunded for 14 days after you buy them. For anything else, email support@hunchess.com.");
  const rowBox = await row.boundingBox();
  // Every row one height, refundable or not, at this width and at 320 px (where the past-14-days line takes three lines).
  const heights = () => sheet.locator(".purchase-row").evaluateAll((rows) => rows.map((r) => r.getBoundingClientRect().height));
  const oneHeight = async () => {
    // (Once the sheet's own slide-in has ended: rows read mid-slide differ by a fraction of a pixel.)
    await sheet.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
    const at = page.viewportSize()!;
    for (const width of [at.width, 320]) {
      await page.setViewportSize({ width, height: at.height });
      const h = await heights();
      expect(new Set(h).size, `rows at ${width} px: ${h.join(", ")}`).toBe(1);
    }
    await page.setViewportSize(at);
  };
  await oneHeight();
  // The item returns: none bought with coins yet (the coin shop is free while testing), and both returns left.
  await expect(sheet.locator(".purchases-returns-line")).toHaveText("You can return 2 more items that you bought with coins, and get those coins back. Crates, crate keys and random champions can't be returned.");
  await expect(sheet.locator(".purchases-returns-empty")).toHaveText("Items you buy with coins show here.");

  // The confirmation: Cancel changes nothing.
  await refund.click();
  const ask = page.locator(".purchase-refund-ask");
  await expect(ask).toContainText("Refund this purchase?");
  await expect(ask).toContainText("You'll get $1.99 back the way you paid, and 200 coins come off your balance.");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  await expect(sheet).toBeVisible();
  await refund.click();
  // The app's own card and buttons (Eric, Dec 2: "keep our normal color scheme ... we don't want the blue there"): no FF window, no ▶,
  // each button in the app's font with no hard pixel shadow (finding 5's doubled labels).
  const plain = async (moment: typeof ask) => {
    await expect(moment).toHaveClass(/\bfd-sheet\b/);
    await expect(moment.locator(".ff-window, .ff-button")).toHaveCount(0);
    await expect(moment).not.toContainText("▶");
    for (const b of await moment.getByRole("button").all()) {
      const look = await b.evaluate((el) => ({ font: getComputedStyle(el).fontFamily, shadow: getComputedStyle(el).textShadow }));
      expect(look.font).toMatch(/^"?Archivo/);
      expect(look.shadow).toBe("none");
    }
  };
  await plain(ask);
  await ask.getByRole("button", { name: "Refund" }).click();

  // The message, Eric's words; Submit greyed until there's text; then the thanks.
  const done = page.locator(".purchase-refunded");
  await expect(done).toContainText("$1.99 is on its way back to you.");
  await expect(done).toContainText(
    "Sorry you weren't happy. Please keep your items as a thanks for trying HunChess. If there's something we could be doing better, tell us below (optional).",
  );
  const submit = done.getByRole("button", { name: "Submit" });
  await expect(submit).toBeDisabled();
  await plain(done);
  // (Measured once its entrance, the app sheet's slide-in, has ended: a box read mid-slide is off by a fraction of a pixel.)
  await done.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)));
  const doneBox = await done.boundingBox();
  await done.getByLabel("Your comment (optional)").fill("More bosses, please.");
  await expect(submit).toBeEnabled();
  await submit.click();
  await expect(done.locator(".coin-dialog-msg")).toHaveText("Thanks! We read every one.");
  await expect(submit).toBeDisabled();
  expectSameBoxes((await done.boundingBox())?.height, doneBox?.height);
  await done.getByRole("button", { name: "Close" }).click();
  await expect(done).toHaveCount(0);

  // The row: refunded, its Refund greyed with the reason under it, the same height; the line's refundable is 0.
  await expect(row.locator(".purchase-status")).toHaveText("Refunded");
  await expect(refund).toHaveText("Refund");
  await expect(refund).toHaveAttribute("aria-disabled", "true");
  await expect(row.locator(".purchase-refund-line")).toHaveText("This purchase has been refunded.");
  await expect(sheet.locator(".purchases-line")).toContainText("Refundable 0");
  expectSameBoxes((await row.boundingBox())?.height, rowBox?.height);
  await oneHeight();
  // A greyed Refund's tap opens nothing.
  await refund.click({ force: true });
  await expect(ask).toHaveCount(0);
  // Escape closes the sheet (no moment over it).
  await page.keyboard.press("Escape");
  await expect(sheet).toHaveCount(0);
  await expect(line).toContainText("Refundable 0");

  // Held (the 3rd refund or a chargeback; Eric, Dec 2: "abuse quietly greys refunds"): a new purchase's Refund is greyed with the hold's
  // line, shown and never hidden, and its row keeps the one height.
  expect((await post("/api/buy/fake", { pack: "coins-200" })).ok()).toBe(true);
  await localSql(page, "UPDATE users SET hold_until = ? WHERE id = ?", Date.now() + 86_400_000, me);
  await page.reload();
  await line.click();
  const held = sheet.locator(".purchase-row").first();
  await expect(held.locator(".purchase-refund")).toHaveText("Refund");
  await expect(held.locator(".purchase-refund")).toHaveAttribute("aria-disabled", "true");
  await expect(held.locator(".purchase-refund-line")).toHaveText("Refunds aren't available on this account. Email support@hunchess.com with the order number.");
  // And the line counts none refundable while held (the 200 just bought are unspent), so it never points to a greyed Refund.
  await expect(sheet.locator(".purchases-line")).toContainText("Refundable 0");
  await oneHeight();
});
