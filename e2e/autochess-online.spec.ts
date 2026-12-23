import { expect, type Page } from "@playwright/test";
import { asSignedIn, test } from "./helpers.ts";

/**
 * Casual Auto Chess between two people on the real server (docs/areas/autochess.md, "Two players"): two signed-in players find each other,
 * and play a whole game with short steps over their sockets. The rules and what each may see: packages/server/test/autochess-room.test.ts.
 */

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

/** Plays the game to its end by itself: buys what it can, presses Next round. `dropAt`: the round in which its connection drops once. */
const play = (page: Page, code: string, dropAt = 0) =>
  page.evaluate(
    ([code, dropAt]) =>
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
            const slot = g.phase === "buy" ? g.you.shop.slots.findIndex((o: { kind: string; square: string }) => !g.you.army.board[o.square] && o.kind === "p") : -1;
            const key = JSON.stringify([g.round, g.you?.shop, g.you?.gold]);
            if (slot >= 0 && key !== tried) {
              tried = key;
              ws.send(JSON.stringify({ t: "buy", round: g.round, slot, ...g.you.shop.slots[slot] }));
            }
            if (g.phase === "fight" && g.fight.done && fights.length < g.round) fights.push(JSON.stringify(g.fight));
            if (g.phase === "result" && !g.ready.you) ws.send(JSON.stringify({ t: "next", round: g.round }));
          };
          ws.onerror = () => reject(new Error("socket error"));
        };
        open();
      }),
    [code, dropAt] as const,
  );

test("two players find each other and play a whole game: the same fights for both, one dropping and coming back @phone-only", async ({ page, browser }) => {
  test.setTimeout(240_000);
  const other = await browser.newContext();
  const bob = await other.newPage();
  await asSignedIn(page, "ann");
  await asSignedIn(bob, "bob");
  const pool = `ac-${Date.now().toString(36)}`;
  const [code, his] = await Promise.all([search(page, pool), search(bob, pool)]);
  expect(his).toBe(code);
  const [a, b] = await Promise.all([play(page, code), play(bob, code, 2)]);
  expect(a.leaks.concat(b.leaks)).toEqual([]);
  expect(a.rounds).toBe(b.rounds);
  expect(a.fights.length).toBe(a.rounds);
  expect(b.fights).toEqual(a.fights);
  expect(a.hp).toEqual([...(b.hp as number[])].reverse());
  expect([a.end, b.end]).toContainEqual({ winner: "you", why: "hp" });
  expect([a.end, b.end]).toContainEqual({ winner: "them", why: "hp" });
  await other.close();
});

test("a game's socket is only for its two players @phone-only", async ({ page, browser }) => {
  const [two, three] = [await browser.newContext(), await browser.newContext()];
  const [bob, cy] = [await two.newPage(), await three.newPage()];
  await asSignedIn(page, "ann");
  await asSignedIn(bob, "bob");
  await asSignedIn(cy, "cy");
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
