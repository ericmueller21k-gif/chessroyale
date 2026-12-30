import { expect, type Page } from "@playwright/test";
import { pausedLine } from "@chessroyale/core";
import { asSignedIn, test, pageAccountId, puzzlesOn } from "./helpers.ts";
import { plainTag } from "./plain-tag.ts";

/**
 * Casual Auto Chess between two people on the real server (docs/areas/autochess.md, "Two players"): two signed-in players find each other,
 * and play two rounds with short steps over their sockets, until one leaves. The rules and what each may see: packages/server/test/autochess-room.test.ts.
 */

/** This page's player, signed in, on the site. */
async function comeIn(page: Page, name: string) {
  await asSignedIn(page, name);
  await page.goto("/");
}

/** Searches until this page's player has a game, and answers its code. */
const search = (page: Page, pool: string) =>
  page.evaluate(async (pool) => {
    let ticket = "";
    for (let i = 0; i < 20; i++) {
      const res = await fetch(`/api/autochess/play?quick=1&pool=${pool}${ticket && `&ticket=${ticket}`}`, { method: "POST" });
      const a = await res.json();
      if (a.code) return a.code as string;
      if (!res.ok) throw new Error(`${res.status} ${JSON.stringify(a)}`);
      ticket = a.ticket ?? "";
    }
    throw new Error("no game found");
  }, pool);

/** Plays the game to its end by itself: buys what it can, presses Next round. In that round's buying: `dropAt`, its connection drops once; `leaveAt`, it leaves. */
const play = (page: Page, code: string, { dropAt = 0, leaveAt = 0 }) =>
  page.evaluate(
    ([code, dropAt, leaveAt]) =>
      new Promise<{ end: unknown; fights: string[]; hp: unknown; rounds: number; leaks: string[] }>((resolve, reject) => {
        const fights: string[] = [];
        const leaks: string[] = [];
        let drops = dropAt as number;
        let tried = "";
        const open = () => {
          const ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/autochess/game/${code}/ws`);
          ws.onopen = () => ws.send(JSON.stringify({ t: "hello", v: 1 }));
          ws.onmessage = (e) => {
            const m = JSON.parse(e.data);
            if (m.t !== "state") return;
            const g = m.game;
            if (g.phase === "buy" && (g.them.army || g.them.gold !== undefined || g.them.shop)) leaks.push(JSON.stringify(g.them));
            if (g.end) return resolve({ end: g.end, fights, hp: [g.you.hp, g.them.hp], rounds: g.round, leaks });
            if (g.phase === "buy" && drops === g.round) {
              drops = 0;
              ws.close();
              return void setTimeout(open, 500);
            }
            if (g.phase === "buy" && g.round === leaveAt) return ws.send(JSON.stringify({ t: "leave" }));
            const slot = g.phase === "buy" ? g.you.shop.slots.findIndex((o: { kind: string; square: string }) => !g.you.army.board[o.square] && o.kind === "p") : -1;
            const key = JSON.stringify([g.round, g.you?.shop, g.you?.gold]);
            if (slot >= 0 && key !== tried) {
              tried = key;
              ws.send(JSON.stringify({ t: "buy", round: g.round, slot, ...g.you.shop.slots[slot] }));
            }
            // (In the result too: a round that starts with both kings attacked is a draw at once, with no fight step.)
            if ((g.phase === "fight" || g.phase === "result") && g.fight.done && fights.length < g.round) fights.push(JSON.stringify(g.fight));
            if (g.phase === "result" && !g.ready.you) ws.send(JSON.stringify({ t: "next", round: g.round }));
          };
          ws.onerror = () => reject(new Error("socket error"));
        };
        open();
      }),
    [code, dropAt, leaveAt] as const,
  );

/** A long username (16 letters) nobody else in the run has: they're unique, whatever the case (Dec 24). */
const own = (name: string) => `${name}${plainTag(3, { names: [name] })}`;

test("two players find each other and play two rounds: the same fights for both, one dropping and coming back, one leaving @phone-only", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const other = await browser.newContext();
  const bob = await other.newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  const pool = `ac-${Date.now().toString(36)}`;
  const [code, his] = await Promise.all([search(page, pool), search(bob, pool)]);
  expect(his).toBe(code);
  const [a, b] = await Promise.all([play(page, code, { leaveAt: 3 }), play(bob, code, { dropAt: 2 })]);
  expect(a.leaks.concat(b.leaks)).toEqual([]);
  expect(a.fights).toHaveLength(2);
  expect(b.fights).toEqual(a.fights);
  expect(a.hp).toEqual([...(b.hp as number[])].reverse());
  expect([a.end, b.end]).toEqual([{ winner: "them", why: "left" }, { winner: "you", why: "left" }]);
  await other.close();
});

test("a game's socket is only for its two players @phone-only", async ({ page, browser }) => {
  const [two, three] = [await browser.newContext(), await browser.newContext()];
  const [bob, cy] = [await two.newPage(), await three.newPage()];
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  await comeIn(cy, "cy");
  const pool = `ac-${Date.now().toString(36)}`;
  const [code] = await Promise.all([search(page, pool), search(bob, pool)]);
  const closed = await cy.evaluate(
    (code) =>
      new Promise((resolve) => {
        const ws = new WebSocket(`${location.origin.replace(/^http/, "ws")}/api/autochess/game/${code}/ws`);
        ws.onopen = () => resolve("open");
        ws.onerror = () => resolve("refused");
      }),
    code,
  );
  expect(closed).toBe("refused");
  await Promise.all([two.close(), three.close()]);
});

test("the screen: both see the same fight and result, each their own side at the bottom, a reload comes back, and leaving asks first @phone-only", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const other = await browser.newContext({ viewport: { width: 1536, height: 730 } });
  const bob = await other.newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  const bobName = own("QueensideCast");
  expect((await bob.request.patch("/api/me", { data: { name: bobName } })).status()).toBe(200);
  const pool = `ac-${Date.now().toString(36)}`;
  const [code] = await Promise.all([search(page, pool), search(bob, pool)]);
  await Promise.all([page.goto(`/autochess?game=${code}`), bob.goto(`/autochess?game=${code}`)]);
  const roots = [page.locator(".ac-root"), bob.locator(".ac-root")] as const;
  await Promise.all(roots.map((r) => expect(r).toHaveAttribute("data-phase", "buy", { timeout: 25_000 })));
  expect((await Promise.all(roots.map((r) => r.getAttribute("data-you")))).sort()).toEqual(["b", "w"]);

  // A name of 16 letters shows whole.
  const name = page.locator(".ac-opp .ac-name");
  await expect(name).toHaveText(bobName);
  expect(await name.evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);

  // Ann buys a piece: it is hers from the server's answer, and Bob sees a circle there, or the piece once it is revealed.
  const card = page.locator(".ac-buy:not(.off)").first();
  const square = (await card.getAttribute("data-square"))!;
  await card.click();
  await expect(page.locator(".ac-me .ac-count")).toHaveAttribute("aria-label", "Your 1 of 4 pieces on the board");
  await expect(bob.locator(`.ac-circle[data-square="${square}"], .ac-ping[data-square="${square}"]`)).toHaveCount(1);

  // Bob reloads in the middle of the round, and is back in it.
  await bob.reload();
  await expect(roots[1]).toHaveAttribute("data-round", "1", { timeout: 15_000 });

  await Promise.all(roots.map((r) => expect(r).toHaveAttribute("data-phase", "result", { timeout: 40_000 })));
  const heads = await Promise.all([page, bob].map((p) => p.locator(".ac-card-head").innerText()));
  expect([["You win the round.", "You lose the round."], ["You lose the round.", "You win the round."], ["The round is a draw.", "The round is a draw."]]).toContainEqual(heads);
  await page.getByRole("button", { name: "Next round" }).click();
  await expect(page.getByRole("button", { name: "Waiting…" })).toBeDisabled();
  await bob.getByRole("button", { name: "Next round" }).click();
  await Promise.all(roots.map((r) => expect(r).toHaveAttribute("data-round", "2")));

  // Leaving asks first, then loses the game.
  await page.locator(".ac-head button").first().click();
  await page.getByRole("button", { name: "Leave", exact: true }).first().click();
  await expect(page.getByText("Leave this game?")).toBeVisible();
  await expect(roots[1]).toHaveAttribute("data-phase", /buy|adjust|fight/);
  await page.getByRole("button", { name: "Leave", exact: true }).last().click();
  await expect(bob.locator(".ac-card")).toContainText("You win the match!");
  await expect(bob.locator(".ac-card")).toContainText("left.");
  await other.close();
});

const startButton = (p: Page, name: string) => p.locator(".dv-wait-row").getByRole("button", { name });
/** Where everything on the start's stage is, to compare one step with another. */
const placesOf = (p: Page) => p.locator(".dv-st-head, .dv-st-spot, .dv-st-id, .dv-pz, .dv-wait-row .btn").evaluateAll((els) => els.map((e) => Object.values(e.getBoundingClientRect().toJSON()).map((n) => Math.round(n as number))));

test("the start: a bot or a player on one stage where nothing moves, a found game opens, and a match found just as you pick a bot never strands the other player @phone-only", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const other = await browser.newContext();
  const bob = await other.newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  await puzzlesOn(page);
  const start = `/autochess?start&quick=1&pool=ac-${Date.now().toString(36)}`;
  await Promise.all([page.goto(start), bob.goto(start)]);
  await expect(page.locator(".dv-st-them")).toContainText("Invite a friend");
  await expect(startButton(page, "Cancel")).toBeDisabled();
  await expect(page.locator(".dv-pz[data-puzzle]")).toBeVisible();
  const chosen = await placesOf(page);

  // Searching, then Cancel: the same places, and the buttons that don't apply are greyed.
  await startButton(page, "Find a player").click();
  await expect(page.locator(".dv-st-them")).toContainText("Finding opponent…");
  await expect(startButton(page, "Find a player")).toBeDisabled();
  await expect(startButton(page, "Play a bot")).toBeEnabled();
  expect(await placesOf(page)).toEqual(chosen);
  await startButton(page, "Cancel").click();
  await expect(startButton(page, "Find a player")).toBeEnabled();
  expect(await placesOf(page)).toEqual(chosen);

  // A refusal says why under "Invite a friend", and still nothing moves.
  await page.route("**/api/autochess/play*", (route) => route.fulfill({ status: 503, json: { message: pausedLine("autochess"), paused: "autochess" } }));
  await startButton(page, "Find a player").click();
  await expect(page.locator(".dv-st-them")).toContainText(pausedLine("autochess"));
  expect(await placesOf(page)).toEqual(chosen);
  await page.unroute("**/api/autochess/play*");

  // Bob is paired with Ann, but his answer is still on its way as he picks a bot: he gets the bot, and Ann goes back to searching.
  await startButton(page, "Find a player").click();
  let paired = () => {};
  const heard = new Promise<void>((r) => (paired = r));
  let release = () => {};
  const held = new Promise<void>((r) => (release = r));
  await bob.route("**/api/autochess/play*", async (route) => {
    const res = await route.fetch();
    if ((await res.text()).includes('"code"')) {
      paired();
      await held;
    }
    await route.fulfill({ response: res }).catch(() => undefined);
  });
  await startButton(bob, "Find a player").click();
  await heard;
  await expect(page.locator(".dv-st-them")).toContainText("Opponent found…");
  await startButton(bob, "Play a bot").click();
  release();
  await expect(bob.locator(".ac-root")).toBeVisible();
  await expect(page.locator(".dv-st-them")).toContainText("Finding opponent…", { timeout: 10_000 });
  expect(new URL(bob.url()).searchParams.get("game")).toBeNull();

  // Bob searches again: both land in the same game. Ann leaves it, and "Play again" is another search.
  await bob.unroute("**/api/autochess/play*");
  await bob.goto(start);
  await startButton(bob, "Find a player").click();
  await Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", /meet|buy/, { timeout: 20_000 })));
  expect(new URL(page.url()).searchParams.get("game")).toBe(new URL(bob.url()).searchParams.get("game"));
  await page.locator(".ac-head button").first().click();
  await page.getByRole("button", { name: "Leave", exact: true }).first().click();
  await page.getByRole("button", { name: "Leave", exact: true }).last().click();
  await expect(bob.locator(".ac-card")).toContainText("You win the match!");
  await bob.getByRole("button", { name: "Play again" }).click();
  await expect(bob.locator(".dv-st-them")).toContainText("Finding opponent…");
  await other.close();
});

test("a found game that doesn't open lets you go back, and the other player searches again; a name opens their profile over the game; a game that closes goes back to the start and says so @phone-only", async ({ page, browser }) => {
  test.setTimeout(120_000);
  const other = await browser.newContext();
  const bob = await other.newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  const start = `/autochess?start&quick=1&pool=ac-${Date.now().toString(36)}`;
  // Bob's hello is held back, so the game waits for him; Ann's socket can be closed as the server closes one.
  let hold = true;
  let release = () => {};
  await bob.routeWebSocket(/\/api\/autochess\/game\//, (ws) => {
    const server = ws.connectToServer();
    ws.onMessage((m) => {
      if (hold) release = () => server.send(m);
      else server.send(m);
    });
  });
  let close = () => {};
  await page.routeWebSocket(/\/api\/autochess\/game\//, (ws) => {
    ws.connectToServer();
    close = () => void ws.close({ code: 4000, reason: "Game closed" });
  });
  await Promise.all([page.goto(start), bob.goto(start)]);
  await startButton(page, "Find a player").click();
  await startButton(bob, "Find a player").click();
  await Promise.all([page, bob].map((p) => expect(p.locator(".dv-st-them")).toContainText("Opponent found…")));
  await expect(startButton(page, "Back")).toBeDisabled();
  await startButton(page, "Back").click({ timeout: 10_000 });
  await expect(page.locator(".dv-wait-row")).toHaveCount(0);
  hold = false;
  release();
  await expect(bob.locator(".dv-st-them")).toContainText("Finding opponent…", { timeout: 5_000 });

  await page.goto(start);
  await startButton(page, "Find a player").click();
  await Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", "buy", { timeout: 30_000 })));
  const code = new URL(page.url()).searchParams.get("game");
  await page.locator(".ac-opp .ac-name").click();
  await expect(page.locator(".fd-overlay")).toBeVisible();
  // (A challenge would make a new game and leave this one.)
  await expect(page.locator(".fd-overlay").getByRole("button", { name: "Challenge" })).toBeDisabled();
  await page.locator(".fd-overlay").getByRole("button", { name: /Back/ }).first().click();
  await expect(page.locator(".fd-overlay")).toHaveCount(0);
  await expect(page.locator(".ac-root")).toBeVisible();
  expect(new URL(page.url()).searchParams.get("game")).toBe(code);

  close();
  await expect(page.locator(".dv-st-them")).toContainText("That game has ended.");
  await expect(startButton(page, "Find a player")).toBeEnabled();

  // Someone else at the game's address is told, and can search.
  const cy = await (await browser.newContext()).newPage();
  await comeIn(cy, "cy");
  await cy.goto(`/autochess?game=${code}`);
  await expect(cy.locator(".dv-st-them")).toContainText("That game is between two other players.");
  await expect(startButton(cy, "Find a player")).toBeEnabled();
  await cy.context().close();
  await other.close();
});

test("Cancel, then Find a player again at once: the canceled search's late answer never ends the new game; a reload that hasn't heard from the server asks before it leaves; and so does joining a friend's invite, to a lobby or a Battle Tower party @phone-only", async ({ page, browser }) => {
  test.setTimeout(150_000);
  const [bob, cy] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  for (const [p, name] of [[page, "ann"], [bob, "bob"], [cy, "cy"]] as const) await comeIn(p, name);
  const ann = await pageAccountId(page);
  const start = `/autochess?start&quick=1&pool=ac-${Date.now().toString(36)}`;
  await Promise.all([page.goto(start), bob.goto(start)]);
  let late = () => {};
  const held = new Promise<void>((r) => (late = r));
  let asks = 0;
  await page.route("**/api/autochess/play*", async (route) => {
    const first = asks++ === 0;
    const res = await route.fetch();
    if (first) await held;
    await route.fulfill({ response: res }).catch(() => undefined);
  });
  await startButton(page, "Find a player").click();
  await expect.poll(() => asks).toBe(1);
  await startButton(page, "Cancel").click();
  await startButton(page, "Find a player").click();
  await expect.poll(() => asks).toBeGreaterThan(1);
  await startButton(bob, "Find a player").click();
  const inGame = (timeout: number) => Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", /meet|buy/, { timeout })));
  await inGame(20_000);
  const canceled = page.waitForResponse("**/api/autochess/cancel*");
  late();
  await canceled;
  // (A game canceled ends at once: a second is plenty for both to hear it.)
  await page.waitForTimeout(1000);
  await inGame(1000);

  // A reload whose connection hears nothing: Back asks, and staying keeps the game.
  let hold = true;
  await page.routeWebSocket(/\/api\/autochess\/game\//, (ws) => {
    const server = ws.connectToServer();
    server.onMessage((m) => {
      if (!hold) ws.send(m);
    });
  });
  await page.reload();
  await startButton(page, "Back").click({ timeout: 15_000 });
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("Leave this game? You lose this game and go home.");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  hold = false;
  await page.reload();
  await expect(page.locator(".ac-root")).toBeVisible({ timeout: 15_000 });
  await expect(bob.locator(".ac-card")).toHaveCount(0);

  // An invite to a Battle Tower party: Accept asks, and Cancel stays with the invite still there. (Bob's: Cy's next one, below, would wait 30 s after a decline.)
  const accept = page.locator(".fr-toast").getByRole("button", { name: "Accept" });
  const sent = await bob.evaluate(async (id) => {
    const post = (path: string, body: object) => fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
    const { code } = await (await post("/api/tower/party", {})).json();
    return (await post("/api/friends/invite", { id, kind: "tower", code })).status;
  }, ann);
  expect(sent).toBe(200);
  // (In a game news comes with the second heartbeat, up to a minute later; a page just loaded reads its invites at once.)
  await page.reload();
  await expect(page.locator(".fr-toast")).toContainText("Battle Tower", { timeout: 15_000 });
  await accept.click();
  await expect(ask).toContainText("Leave this game? You lose this game. It doesn't change your rank or coins.");
  await ask.getByRole("button", { name: "Cancel" }).click();
  expect(new URL(page.url()).pathname).toBe("/autochess");
  await expect(page.locator(".ac-root")).toBeVisible();
  await page.locator(".fr-toast").getByRole("button", { name: "Decline" }).click();
  await expect(page.locator(".fr-toast")).toHaveCount(0);

  // To their lobby: the same, and Leave goes there.
  await cy.goto(`/profile/${ann}?nolanding`);
  await cy.getByRole("button", { name: "Challenge" }).click();
  await expect(cy.getByRole("heading", { name: /^Lobby / })).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await accept.click({ timeout: 15_000 });
  await expect(ask).toContainText("Leave this game? You lose this game. It doesn't change your rank or coins.");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(page.locator(".ac-root")).toBeVisible();
  await accept.click();
  await ask.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Lobby / })).toBeVisible({ timeout: 15_000 });
  await expect(bob.locator(".ac-card")).toContainText("You win the match!");
  await Promise.all([bob, cy].map((p) => p.context().close()));
});

test("a computer's side menu, just after a reload in the middle of a game: it asks, Cancel stays with nothing told, and Leave leaves for the page", async ({ page }) => {
  test.skip(test.info().project.name !== "desktop", "a phone has no side menu");
  // (The game's server hears this page and says nothing: whether the game is running isn't known yet.)
  const sent: string[] = [];
  await page.routeWebSocket(/\/api\/autochess\/game\//, (ws) => ws.onMessage((m) => void sent.push(JSON.parse(String(m)).t)));
  await page.goto("/autochess?game=ABCDE");
  await expect.poll(() => sent, { timeout: 15_000 }).toEqual(["hello"]);
  const ladder = page.getByRole("button", { name: "Ladder", exact: true }).first();
  const ask = page.getByRole("alertdialog");
  await ladder.click();
  await expect(ask).toContainText("Leave this game?");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(ask).toHaveCount(0);
  expect(new URL(page.url()).pathname).toBe("/autochess");
  expect(sent).toEqual(["hello"]);
  await ladder.click();
  await ask.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page).toHaveURL(/\/ladder/);
  await expect.poll(() => sent).toEqual(["hello", "leave"]);
});

test("inviting a friend: the empty platform, their box, Decline, Accept and Play again, with nothing moving; what each way out does to the invite; a running game asks first @phone-only", async ({ page, browser }) => {
  test.setTimeout(180_000);
  const bob = await (await browser.newContext()).newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  const [annName, bobName] = [own("KingsideCastl"), own("QueensideCast")];
  for (const [p, name] of [[page, annName], [bob, bobName]] as const) expect((await p.request.patch("/api/me", { data: { name } })).status()).toBe(200);
  const [ann, his] = [await pageAccountId(page), await pageAccountId(bob)];
  expect((await page.request.post("/api/friends/request", { data: { id: his } })).status()).toBe(200);
  expect((await bob.request.post("/api/friends/answer", { data: { id: ann, accept: true } })).status()).toBe(200);
  const q = `quick=1&pool=ac-${Date.now().toString(36)}`;
  await puzzlesOn(page);
  await Promise.all([page.goto(`/autochess?start&${q}`), bob.goto(`/?nolanding&${q}`)]);
  const them = (p: Page) => p.locator(".dv-st-them");
  const box = (p: Page) => p.locator(".fr-toast");
  const answer = (p: Page, name: string) => box(p).getByRole("button", { name }).click();
  const invite = async (p: Page) => {
    await p.getByRole("button", { name: "Invite a friend" }).click();
    await p.locator(".fd-sheet").getByRole("button", { name: "Invite", exact: true }).click({ timeout: 15_000 });
  };
  await expect(page.locator(".dv-pz[data-puzzle]")).toBeVisible();
  const chosen = await placesOf(page);

  // Invited: the wait says who, their name whole at any width, and nothing has moved.
  await invite(page);
  await expect(them(page)).toHaveText(new RegExp(`Waiting for\\s*${bobName}(?!…)`));
  expect(await placesOf(page)).toEqual(chosen);
  await page.setViewportSize({ width: 320, height: 568 });
  await page.waitForTimeout(300);
  expect(await them(page).locator("[data-fit]").evaluate((e) => e.scrollWidth <= e.clientWidth)).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(box(bob)).toContainText(`${annName} invited you to play Auto chess`, { timeout: 15_000 });

  // Accept, from a bot game that isn't over: it asks first, and Cancel keeps the invite. Then both are in the same game.
  await bob.goto(`/autochess?start&${q}`);
  await startButton(bob, "Play a bot").click();
  await expect(bob.locator(".ac-root")).toBeVisible();
  await expect(box(bob)).toContainText("play Auto chess", { timeout: 70_000 });
  const ask = bob.getByRole("alertdialog");
  await answer(bob, "Accept");
  await expect(ask).toContainText("Leave this game? This game ends, and nothing from it is recorded.");
  await ask.getByRole("button", { name: "Cancel" }).click();
  await expect(bob.locator(".ac-root")).toBeVisible();
  await answer(bob, "Accept");
  await ask.getByRole("button", { name: "Leave", exact: true }).click();
  const inGame = () => Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", /meet|buy/, { timeout: 20_000 })));
  await inGame();
  const code = new URL(page.url()).searchParams.get("game");
  expect(new URL(bob.url()).searchParams.get("game")).toBe(code);

  // Bob leaves. Ann's Play again invites him, not a stranger, and he comes from home without a question.
  await bob.locator(".ac-head button").first().click();
  await bob.getByRole("button", { name: "Leave", exact: true }).first().click();
  await bob.getByRole("button", { name: "Leave", exact: true }).last().click();
  await page.getByRole("button", { name: "Play again" }).click({ timeout: 15_000 });
  await expect(them(page)).toHaveText(new RegExp(`Waiting for\\s*${bobName}(?!…)`));
  await expect(box(bob)).toBeVisible({ timeout: 15_000 });
  await answer(bob, "Accept");
  await inGame();
  expect(new URL(page.url()).searchParams.get("game")).not.toBe(code);

  // Ann leaves, Bob invites her back, then cancels: her box goes, an Accept already on its way opens nothing, and he can't invite her again yet.
  await page.locator(".ac-head button").first().click();
  await page.getByRole("button", { name: "Leave", exact: true }).first().click();
  await page.getByRole("button", { name: "Leave", exact: true }).last().click();
  await bob.getByRole("button", { name: "Play again" }).click({ timeout: 15_000 });
  await expect(box(page)).toBeVisible({ timeout: 15_000 });
  const late = (await (await page.request.get("/api/friends")).json()).state.invites[0].code;
  await startButton(bob, "Cancel").click();
  await expect(box(page)).toHaveCount(0, { timeout: 15_000 });
  expect(await (await page.request.post(`/api/autochess/play?${q}&invite=${late}`)).json()).toEqual({ ended: "ended" });
  await expect(them(bob)).toContainText("Invite a friend");
  await bob.getByRole("button", { name: "Invite a friend" }).click();
  await expect(bob.locator(".fd-sheet").getByRole("button", { name: "Invited" })).toBeDisabled();

  // Declined: Ann reads so, nothing has moved, and he's greyed as well. (She's at the start since she left the game.)
  await page.goto(`/autochess?start&${q}`);
  await bob.goto(`/?nolanding&${q}`);
  await invite(page);
  await expect(box(bob)).toBeVisible({ timeout: 15_000 });
  await answer(bob, "Decline");
  await expect(them(page)).toContainText(`${bobName} declined.`, { timeout: 15_000 });
  await page.getByRole("button", { name: "Invite a friend" }).click();
  await expect(page.locator(".fd-sheet").getByRole("button", { name: "Invited" })).toBeDisabled();
  await bob.goto(`/autochess?start&${q}`);

  // A page that goes takes its invite with it: Cy's, once Bob reloads.
  const cy = await (await browser.newContext()).newPage();
  await comeIn(cy, "cy");
  const hers = await pageAccountId(cy);
  expect((await bob.request.post("/api/friends/request", { data: { id: hers } })).status()).toBe(200);
  expect((await cy.request.post("/api/friends/answer", { data: { id: his, accept: true } })).status()).toBe(200);
  await bob.reload();
  await bob.getByRole("button", { name: "Invite a friend" }).click();
  await bob.locator(".fd-sheet .fr-row").filter({ hasNotText: annName }).getByRole("button", { name: "Invite", exact: true }).click({ timeout: 15_000 });
  await expect(them(bob)).toContainText("Waiting for");
  const open = async () => (await (await cy.request.get("/api/friends")).json()).state.invites.length;
  await expect.poll(open).toBe(1);
  await bob.reload();
  await expect.poll(open).toBe(0);
  await Promise.all([bob, cy].map((p) => p.context().close()));
});

test("inviting a friend with both first answers lost on the way: each app asks again, and the two are in the same game @phone-only", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const bob = await (await browser.newContext()).newPage();
  await comeIn(page, "ann");
  await comeIn(bob, "bob");
  const [ann, his] = [await pageAccountId(page), await pageAccountId(bob)];
  expect((await page.request.post("/api/friends/request", { data: { id: his } })).status()).toBe(200);
  expect((await bob.request.post("/api/friends/answer", { data: { id: ann, accept: true } })).status()).toBe(200);
  // (The server hears the first ask and answers; the app never gets it.)
  const lost: string[] = [];
  for (const [p, key] of [[page, "friend="], [bob, "invite="]] as const)
    await p.route((u) => u.pathname === "/api/autochess/play" && u.search.includes(key), async (r) => {
      if (lost.includes(key)) return r.continue();
      lost.push(key);
      await r.fetch();
      await r.abort();
    });
  const q = `quick=1&pool=ac-${Date.now().toString(36)}`;
  await Promise.all([page.goto(`/autochess?start&${q}`), bob.goto(`/?nolanding&${q}`)]);
  await page.getByRole("button", { name: "Invite a friend" }).click();
  await page.locator(".fd-sheet").getByRole("button", { name: "Invite", exact: true }).click({ timeout: 15_000 });
  await bob.locator(".fr-toast").getByRole("button", { name: "Accept" }).click({ timeout: 15_000 });
  await Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", /meet|buy/, { timeout: 25_000 })));
  expect(lost).toEqual(["friend=", "invite="]);
  expect(new URL(bob.url()).searchParams.get("game")).toBe(new URL(page.url()).searchParams.get("game"));
  await bob.context().close();
});

test("the question over a game, still open when the other player leaves: it no longer says you lose, and Leave joins the friend @phone-only", async ({ page, browser }) => {
  test.setTimeout(90_000);
  const [bob, cy] = [await (await browser.newContext()).newPage(), await (await browser.newContext()).newPage()];
  for (const [p, name] of [[page, "ann"], [bob, "bob"], [cy, "cy"]] as const) await comeIn(p, name);
  const ann = await pageAccountId(page);
  const start = `/autochess?start&quick=1&pool=ac-${Date.now().toString(36)}`;
  await Promise.all([page.goto(start), bob.goto(start)]);
  for (const p of [page, bob]) await startButton(p, "Find a player").click();
  await Promise.all([page, bob].map((p) => expect(p.locator(".ac-root")).toHaveAttribute("data-phase", /meet|buy/, { timeout: 20_000 })));
  await cy.goto(`/profile/${ann}?nolanding`);
  await cy.getByRole("button", { name: "Challenge" }).click();
  await expect(cy.getByRole("heading", { name: /^Lobby / })).toBeVisible({ timeout: 15_000 });
  await page.reload();
  await page.locator(".fr-toast").getByRole("button", { name: "Accept" }).click({ timeout: 15_000 });
  const ask = page.getByRole("alertdialog");
  await expect(ask).toContainText("You lose this game.");
  const box = await ask.boundingBox();
  await bob.locator(".ac-head button").first().click();
  await bob.getByRole("button", { name: "Leave", exact: true }).first().click();
  await bob.getByRole("button", { name: "Leave", exact: true }).last().click();
  await expect(page.locator(".ac-card")).toContainText("You win the match!", { timeout: 15_000 });
  await expect(ask).toContainText("Leave this game? This game is over, and nothing from it is recorded.");
  expect(await ask.boundingBox()).toEqual(box);
  await ask.getByRole("button", { name: "Leave", exact: true }).click();
  await expect(page.getByRole("heading", { name: /^Lobby / })).toBeVisible({ timeout: 15_000 });
  await Promise.all([bob, cy].map((p) => p.context().close()));
});
