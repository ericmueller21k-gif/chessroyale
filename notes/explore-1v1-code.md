# 1 v 1's code: what I found (Dec 30, 2026)

Read at main 9484bd02. Nothing was changed. Measured on the local server only, at normal CPU speed.

**In short:** the core is sound. Moves, results and recording hold up, and the page is almost idle during a game. Two faults showed up in runs and are worth fixing now: a clock that jumps back up as a
game ends (1), and coming back into a game waiting for the database while your clock runs (2). There are 8 findings, fewer than the 10 the brief hoped for, because nothing else I found would be felt.

"Seen" means I ran it and it happened. "Read only" means the code says so and I didn't make it happen.

## Findings, by how much a player would feel them

### 1. A player's clock jumps back up when they resign or agree to a draw
- **What happens:** the time spent on the last turn is given back, so the clock shows what it had when that turn began.
- **Seen** on a computer's end page: Black's clock said 0:40, Black resigned, and White's end page said 1:00. In the room's own test, 180 s became 300 s on a resignation and 210 s became 300 s on an agreed draw.
- **Where:** `packages/chess/src/duel/rules.ts:172` (`finish`) keeps `clocks` as stored at the turn's start, and `clockAt` (`packages/app/src/duel.ts:147`) stops subtracting once the game is over. The strips are drawn at
  `Duel.tsx:687-712` and `836-861`. By reading, a phone shows it too: in the bot's and the town's games, and while the winner's champion plays on the final board.
- **What I'd do:** in `resign` and `offerDraw`, take the thinking time off the side to move before `finish`. A flag already sets 0. Add the test in `duel-rules.test.ts`.
- **Size:** under an hour.

### 2. Coming back into a game waits for the database while your clock runs
- **What happens:** after a reload or a drop, the game is sent only once D1 has answered three reads that are about chat. If D1 is slow, you look at "Reconnecting…" as your time runs.
- **Seen** in a test with D1 silent: 9 s after the hello, nothing had been sent. The game came as soon as D1 answered, even with an error. The app drops a socket with no welcome after 10 s
  (`link.ts:197`) and starts over, so a D1 that stays slow could keep a player out until they lose on time. How often D1 is that slow live, I don't know.
- **Where:** `packages/server/src/duel-do.ts:498-504` (chat packs, chat ban, chat switch), before `core.connect`. The socket's opening also reads the account from D1 (`accountOr503` in `fetch`, line 393 on).
- **What I'd do:** connect and send the game first, then read the three and send the chat log again. Until they're in, typed chat has to stay closed, so a ban is never skipped. The account read has to stay.
- **Size:** an hour or two, with the review its chat-ban part deserves.

### 3. An opponent whose phone goes silent still looks present
- **What happens:** if their connection dies without closing (a tunnel, a dead battery), you see no "away" by their name and just watch their clock.
- **Read only.** `presence` changes only when a socket closes (`duel-room.ts:274`). The app has found its own silent sockets since Dec 18, but the server never looks at when it last heard a ping: `getWebSocketAutoResponseTimestamp`
  isn't used anywhere. How soon Cloudflare closes such a socket by itself, I didn't measure.
- **What I'd do:** once a turn has gone on for about 15 s, have the room look at the last ping of the side to move, and say "away" if it's older than that. One extra alarm for a long turn. A hidden page doesn't ping, so
  this must only change the word on screen and never count as leaving.
- **Size:** half a day. Measure Cloudflare's own close first: if it's quick, this isn't needed.

### 4. One slow message leaves the times on screen wrong until the next full one
- **What happens:** the app turns the server's times into its own as each message arrives, with the clock difference it knows then. When a quicker message corrects that difference, the times already on screen stay wrong.
- **Seen** in a test: with the first message 1.5 s late, the vote's end stayed 1.5 s late after a 40 ms message had corrected the difference. 0.7 s after the server had closed the vote, the app still showed it and took a pick that no longer counted.
  In a second test, a page reloaded mid-game still showed 1.5 s on the clock as the server's flag fell.
- **How big in real life:** as big as the first message is slow, so usually a fraction of a second. On one machine it was 0 to 1 ms. It matters most in Bullet.
- **Where:** `duel.ts:402` (`localView`) and the `move` case. The comment on `ServerClock` in `link.ts` says the next quicker message "puts it right", which isn't true for times already converted.
- **What I'd do:** keep the view in the server's time and convert once, in `snapshot()`. It's less code than now and removes this kind of mistake.
- **Size:** about an hour. The 50 v 50 and Squads also convert as messages arrive (I didn't test them).

### 5. A move the server never answers is never sent again while the connection looks fine
- **What happens:** your move stays drawn as waiting ("Sending your move…") and your clock runs out.
- **Seen** in a test: one send in 30 s, still waiting. **I found no ordinary way to lose a move like this,** so it's unlikely. It would take an error on the server or the message limit.
- **Why it's here:** November's unexplained flake had the same look: a first move sent, never heard by the other side, no cause found in about 330 runs (`docs/decisions/2026-11-20-duel-flake-diagnostics.md`). I can't show that they're the same.
- **What I'd do:** send it again after 3 s unanswered. The move carries its number, so the server never plays it twice.
- **Size:** under an hour, with its test.

### 6. Every 1 v 1 browser test waits through the whole start of a game
- **What happens:** the versus moment (2.5 s), the vote (1 s after both picks, else 10 s), its result (1.5 s) and the countdown (5 s) run in real time: 10 to 19 s before a first move. `ranked-1v1.spec.ts` and `finisher-1v1.spec.ts` start games in about 21 places.
- **What I'd do:** a test switch that shortens the start, as Auto chess has (`quick`), for the tests that aren't about the start. My estimate is 3 to 5 minutes less machine time a run. The tests of the start itself stay at real speed.
- **Size:** two hours. Some of these are guard tests, so Eric's OK comes first for those.

### 7. The behaviors above have no test
- A clock's value after a resignation or an agreed draw. D1 silent as a player comes back. Times after a late first message. A move with no answer on a live connection. An opponent who goes silent, seen from the other side.
- **What I'd do:** each comes with its fix. The throwaway tests below are a start.

### 8. The two player strips are written out four times over
- **What happens:** `Duel.tsx` writes out the same pair for a computer in play (687, 689), a phone in play (710, 712) and each of the two computer end pages (836, 861 on), and the draw buttons twice.
- **What I'd do:** make the pair once in `DuelBoard` and place it in both layouts, and the same for the draw buttons. I can't name a past bug it would have prevented, so do it only when that part is being changed anyway.
- **Size:** an hour or two.

## What I'd leave alone
- **Splitting `duel.ts`:** it holds three separate things (your game online, the bot's game, the search). Moving them to three files would be tidier, but I found no past bug it would have prevented. The change that pays is finding 4's.
- **`duel-room.ts`, `rules.ts` and `queue.ts`:** long, but each does one job and is well tested.

## Small ones
- In the bot's game, a phone locked on the bot's turn can win you the game: the bot's clock runs while the page sleeps. Seen in a test with the bot's engine held back. Unranked.
- A search answered with something that isn't JSON (a hotel's sign-in page) asks again with no pause: 201 asks in 10 s in a test with 50 ms answers. Wait 2 s, as after an error.
- An Accept that reaches the server after the offer has lapsed becomes an offer of your own. Seen in the rules. The app hides Accept once you've moved, so it would take a second tab.
- `NetDuel.move` returning early tells the board nothing, while the bot's game does (`duel.ts:594`). Read only, a very small window.
- `BotDuel.next()` in `duel.ts` is used nowhere: delete it.
- `ranked-1v1.spec.ts` has 3 fixed waits, `ranked-1v1-browse.spec.ts` 4 and `finisher-1v1.spec.ts` 9. Some prove that nothing happens, which needs a wait. I didn't sort them.

## Measured, and good

| | Phone | Computer |
|---|---|---|
| Main thread while a player thinks | 1.1% | 1.5% |
| Main thread over 12 quick moves | 2.8% | 4.9% |
| Tasks over 50 ms during play | none | none |
| Memory after game 1, after cleanup | 16.2 MB | 16.6 MB |
| Memory after the last game | 17.5 MB (game 20) | 17.3 MB (game 3) |
| Page elements, first and last game | 699, 706 | 641, 642 |

- **Memory over 20 games in a row (phone):** it levels off near 17.8 MB from game 11. Elements and listeners don't grow.
- **The clock's redraw,** ten times a second, costs next to nothing: the page was idle for 4.95 of 5.05 s in a profile.
- **The computer's only long tasks** were 63 and 64 ms while loading, and 120 and 59 ms around the first game's end. The next two games had none.
- **Before the first move,** six small requests go out once a match is found. The engine loads only after the game. I couldn't measure their size here.
- **A saved game** is 21 KB at 300 plies and 26 KB at 400 (the game's state, written at every move). That's fine.

## Checked by reading, and good
- A move twice or out of step: numbered, never played twice. A move as the flag falls: the flag is checked first.
- Recording: one at a time, tried again for 24 hours, and a game can't be counted twice (its nonce).
- A drop: a move, a pick, a draw answer and a resignation made while down are said again, only if they still apply.
- The search: one ticket for each account. Cancel is safe while a game is being made, and a late cancel can't end the next game.
- Timers: the redraw, the ping and the bot's ticker all stop as the game is left.

## Already known, so not counted
A page reloaded while searching starts its minute again (STATUS). The languages guard's wait on the 1 v 1 end page (waiting for Eric). The Rapid names test measured before a resize was drawn (fixed in #1876). No "claim victory" button, and no allowance for lag (both decided).

## Questions for Eric
None.

## The throwaway tests
They print what happens and assert nothing. All were deleted from the checkout.

<details><summary>Findings 1 and the late Accept: packages/server/test</summary>

```ts
import { describe, expect, it } from "vitest";
import { DuelCore, newDuelRecord, type DuelIO } from "../src/duel-room.ts";
import { rankView } from "@chessroyale/core";
import { clockLeft } from "@chessroyale/chess/duel";
const P = (uid: string) => ({ uid, name: uid, look: null, rank: rankView(null) });
function room() {
  let now = 1_800_000_000_000;
  const on = { w: true, b: true };
  const sent: { to: string; m: any }[] = [];
  const io: DuelIO = { now: () => now, send: (c, m) => void sent.push({ to: c, m }), connected: (c) => on[c] };
  const core = new DuelCore(newDuelRecord("AAAAA", now, { w: P("a"), b: P("b") }), io);
  core.connect("w"); core.connect("b");
  const go = (ms: number) => { now += ms; core.advance(); };
  go(2500); core.message("w", { t: "pick", zone: "blitz" }); core.message("b", { t: "pick", zone: "blitz" });
  go(1000); go(6500);
  return { core, sent, on, go, get now() { return now; } };
}
const play = (r: ReturnType<typeof room>, uci: string) => r.core.message(r.core.r.game!.moves.length % 2 ? "b" : "w", { t: "move", uci, ply: r.core.r.game!.moves.length });
describe("explore", () => {
  it("resign after a long think: the clock in the final view", () => {
    const r = room(); play(r, "e2e4"); play(r, "e7e5"); play(r, "g1f3");
    r.go(120_000);
    const left = clockLeft(r.core.r.game!, "b", r.now);
    r.core.message("b", { t: "resign" });
    const v = r.core.view();
    console.log("control", v.control, "black's clock just before resigning", left, "in the final view", v.clocks.b, "running", v.running);
  });
  it("accept a draw: same", () => {
    const r = room(); play(r, "e2e4"); play(r, "e7e5");
    r.go(90_000); const left = clockLeft(r.core.r.game!, "w", r.now);
    r.core.message("b", { t: "draw" }); r.core.message("w", { t: "draw" });
    console.log("white's clock before", left, "final view", r.core.view().clocks.w);
  });
  it("an offer made, the offerer's own move: does the offer stand, and can it be accepted 1 move later", () => {
    const r = room(); play(r, "e2e4"); play(r, "e7e5");
    r.core.message("w", { t: "draw" }); play(r, "d1h5");
    console.log("offer after the offerer moved:", r.core.r.game!.drawOffer);
    play(r, "e8e7"); console.log("after the receiver moved:", r.core.r.game!.drawOffer);
    // Black's Accept arrives just after his own move: becomes an offer
    r.core.message("b", { t: "draw" }); console.log("late accept becomes:", r.core.r.game!.drawOffer, r.core.r.game!.phase);
    play(r, "h5e5"); console.log("mate", r.core.r.game!.end);
  });
  it("record size at 300 moves a side", () => {
    const r = room(); const loop = ["g1f3","g8f6","f3g1","f6g8"];
    play(r, "e2e4"); play(r, "e7e5");
    console.log("bytes at 2 plies", JSON.stringify(r.core.r).length);
  });
});
```

</details>

<details><summary>Finding 2: at the end of packages/server/test/duel-do.test.ts (it uses that file's runtime)</summary>

```ts
describe("explore", () => {
  it("hello while D1 doesn't answer", async () => {
    const rt = await runtime();
    const g = await rt.make();
    const p = (u: { id: string; name: string }) => ({ uid: u.id, name: u.name, look: null, rank: null as never });
    await g.create("ABCDE", { w: p(rt.ann), b: p(rt.bob) });
    const w = rt.socket("w", rt.ann.id, { typer: true });
    const b = rt.socket("b", rt.bob.id, { typer: true });
    await g.webSocketMessage(w as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    await g.webSocketMessage(b as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL }));
    console.log("normally, welcomed:", !!w.last("welcome"), !!b.last("welcome"));
    rt.slow.hang = true;
    const back = rt.socket("w", rt.ann.id, { typer: true });
    let done = false;
    void g.webSocketMessage(back as never, JSON.stringify({ t: "hello", v: DUEL_PROTOCOL })).then(() => (done = true));
    await vi.advanceTimersByTimeAsync(9_000);
    console.log("9 s after the hello, D1 silent: welcomed", !!back.last("welcome"), "anything heard", back.sent.length, "done", done);
    rt.slow.fail?.(new Error("late"));
    await vi.advanceTimersByTimeAsync(10);
    console.log("once D1 answers (an error):", !!back.last("welcome"));
  });
});
```

</details>

<details><summary>Findings 4 and 5: packages/app/test</summary>

```ts
import { afterEach, beforeEach, describe, it, vi } from "vitest";
import { rankView } from "@chessroyale/core";
const T0 = 1_800_000_000_000;
const P = (uid: string) => ({ uid, name: uid, look: null, rank: rankView(null) });
const base = (over = {}) => ({ code: "ABCDE", phase: "vote", players: { w: P("a"), b: P("b") }, versusAt: T0 - 2500, voteAt: T0, voteEndsAt: T0 + 10_000, picks: { w: null, b: null }, control: null, clock: null, startsAt: null, fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1", moves: [], sans: [], clocks: { w: 0, b: 0 }, turnAt: T0, running: false, firstMoveBy: null, drawOffer: null, canOffer: { w: false, b: false }, connected: { w: true, b: true }, end: null, ...over });
describe("explore", () => {
  let NetDuel: any, clockAt: any;
  beforeEach(async () => {
    vi.stubGlobal("location", { protocol: "https:", host: "x", search: "" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }));
    ({ NetDuel, clockAt } = await import("../src/duel.ts"));
    vi.useFakeTimers({ now: T0 });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it("a slow first message, then quick ones: are the times put right?", () => {
    const d = new NetDuel("ABCDE");
    // The welcome was 1,500 ms on its way; everything after takes 40 ms.
    vi.setSystemTime(T0 + 1500);
    d.onMessage({ t: "welcome", you: "w", game: base(), v: 1, now: T0 });
    console.log("vote end shown vs true (ms late):", d.snapshot().voteEndsAt - (T0 + 10_000));
    vi.setSystemTime(T0 + 3040);
    d.onMessage({ t: "presence", connected: { w: true, b: true }, now: T0 + 3000 });
    d.onMessage({ t: "picks", picks: { w: null, b: "blitz" }, now: T0 + 3000 });
    console.log("after a 40 ms message: offset", d.clock.offset, "vote end still late by", d.snapshot().voteEndsAt - (T0 + 10_000));
    vi.setSystemTime(T0 + 10_700);
    console.log("0.7 s after the server closed the vote, phase here:", d.snapshot().phase, "- a pick is taken here:", (d.pick("rapid"), d.snapshot().picks.w));
  });
  it("mid-game: back after a slow welcome on your turn", () => {
    const d = new NetDuel("ABCDE");
    const g = base({ phase: "play", control: "bullet", clock: { baseSeconds: 60, incrementSeconds: 1 }, moves: ["e2e4", "e7e5"], sans: ["e4", "e5"], clocks: { w: 5000, b: 60000 }, turnAt: T0, running: true, startsAt: T0 - 5000 });
    vi.setSystemTime(T0 + 1500);
    d.onMessage({ t: "welcome", you: "w", game: g, v: 1, now: T0 });
    vi.setSystemTime(T0 + 2040);
    d.onMessage({ t: "presence", connected: { w: true, b: true }, now: T0 + 2000 });
    vi.setSystemTime(T0 + 5000);
    console.log("the server's flag falls now; my clock shows", clockAt(d.snapshot(), "w", Date.now()), "ms");
  });
  it("a move the server never answers on a healthy link", async () => {
    const d = new NetDuel("ABCDE"); const out: any[] = [];
    d.link.ws = { readyState: 1, send: (m: string) => out.push(m), close() {} }; vi.stubGlobal("WebSocket", { OPEN: 1, CONNECTING: 0 });
    d.onMessage({ t: "welcome", you: "w", game: base({ phase: "play", clocks: { w: 60000, b: 60000 }, moves: ["e2e4", "e7e5"], fen: "rnbqkbnr/pppp1ppp/8/4p3/4P3/8/PPPP1PPP/RNBQKBNR w KQkq - 0 2", running: true }), v: 1, now: T0 });
    d.move("g1f3");
    await vi.advanceTimersByTimeAsync(30_000);
    d.link.dispose?.(true);
    console.log("sent in 30 s:", out.filter((m) => m.includes("move")).length, "move; pending:", !!d.snapshot().pending);
  });
});
```

</details>

<details><summary>Two small ones (the search's answer, the bot's clock): packages/app/test</summary>

```ts
import { afterEach, beforeEach, describe, it, vi } from "vitest";
describe("explore 2", () => {
  beforeEach(() => {
    vi.stubGlobal("location", { protocol: "https:", host: "x", search: "" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
  });
  afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });
  it("a 200 answer that isn't JSON", async () => {
    let n = 0;
    vi.stubGlobal("fetch", async () => (n++, await new Promise((r) => setTimeout(r, 50)), new Response("<html>hi</html>", { status: 200 })));
    const { DuelQueue } = await import("../src/duel.ts");
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    const q = new DuelQueue();
    void q.start();
    await vi.advanceTimersByTimeAsync(10_000);
    console.log("asks in 10 s when each answers in 50 ms:", n, "state:", JSON.stringify(q.state));
    q.cancel();
  });
  it("the bot game: the page asleep on the bot's turn", async () => {
    vi.stubGlobal("fetch", async () => new Response("{}", { status: 503 }));
    const { BotDuel } = await import("../src/duel.ts");
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    vi.spyOn(Math, "random").mockReturnValue(0.1); // you are White
    const d: any = new BotDuel(1200);
    const { move } = await import("@chessroyale/chess/duel");
    d.think = async () => undefined; // (its engine asleep too)
    await vi.advanceTimersByTimeAsync(25_000);
    console.log("phase", d.snapshot().phase, "you", d.you);
    d.move("e2e4");
    d.state = move(d.state, "b", "e7e5", Date.now()).state;
    d.move("g1f3");
    vi.setSystemTime(Date.now() + 15 * 60_000); // the phone locked for 15 minutes on the bot's turn
    await vi.advanceTimersByTimeAsync(200);
    console.log("back:", JSON.stringify(d.snapshot().end));
    d.dispose();
    vi.restoreAllMocks();
  });
});
```

</details>

<details><summary>Finding 1 on a real screen: e2e</summary>

```ts
import { expect, type Page } from "@playwright/test";
import { named, test } from "./helpers.ts";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
const snap = (p: Page) => p.evaluate(() => { const s = (window as any).duel?.snapshot?.(); return s ? { phase: s.phase, n: s.moves.length, you: s.you } : null; }).catch(() => null);
test("the loser's clock at a resignation, on the winner's computer", async ({ browser }) => {
  test.setTimeout(3 * 60_000);
  const pool = `zz${Math.random().toString(36).slice(2, 9)}`;
  const mk = async (name: string) => { const p = await (await browser.newContext({ ...test.info().project.use })).newPage(); await named(p, name); await p.goto(`/1v1?nolanding&debug&pool=${pool}`); return p; };
  const a = await mk("Ann Zed"); await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  const b = await mk("Bo Zed");
  for (const p of [a, b]) await expect.poll(async () => (await snap(p))?.phase, { timeout: 60_000 }).toBe("vote");
  for (const p of [a, b]) await p.evaluate(() => (window as any).duel.pick("bullet"));
  for (const p of [a, b]) await expect.poll(async () => (await snap(p))?.phase, { timeout: 30_000 }).toBe("play");
  const [w, bl] = (await snap(a))!.you === "w" ? [a, b] : [b, a];
  for (const [p, u, n] of [[w, "e2e4", 1], [bl, "e7e5", 2], [w, "g1f3", 3]] as const) { await p.evaluate((u) => (window as any).duel.move(u), u); for (const q of [a, b]) await expect.poll(async () => (await snap(q))?.n).toBe(n); }
  const clock = w.locator(".dv-them .dv-clock");
  await w.waitForTimeout(20_000);
  const before = await clock.textContent();
  await bl.evaluate(() => (window as any).duel.resign());
  await expect.poll(async () => (await snap(w))?.phase).toBe("over");
  await expect(w.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 30_000 });
  console.log(`ZZ their clock just before they resign: ${before}; on the end page: ${await clock.textContent()}`);
});
```

</details>

<details><summary>Speed and memory: e2e (ZZ_OUT: the output file, ZZ_GAMES: how many)</summary>

```ts
import { expect, type Browser, type Page, type CDPSession } from "@playwright/test";
import { writeFileSync } from "node:fs";
import { named, test } from "./helpers.ts";
test.use({ launchOptions: { executablePath: "/opt/pw-browsers/chromium" } });
const OUT = process.env.ZZ_OUT!;
const GAMES = Number(process.env.ZZ_GAMES ?? 20);
type W = { duel?: any; __long?: { at: number; ms: number }[] };
const snap = (p: Page) => p.evaluate(() => { const s = (window as unknown as W).duel?.snapshot?.(); return s ? { phase: s.phase, n: s.moves.length, you: s.you, end: !!s.end, code: s.code, outcome: !!s.outcome } : null; }).catch(() => null);
async function metrics(c: CDPSession) {
  const { metrics } = await c.send("Performance.getMetrics");
  return Object.fromEntries(metrics.map((m) => [m.name, m.value])) as Record<string, number>;
}
const diff = (a: Record<string, number>, b: Record<string, number>, secs: number) => Object.fromEntries(["TaskDuration", "ScriptDuration", "LayoutDuration", "RecalcStyleDuration", "LayoutCount", "RecalcStyleCount"].map((k) => [k.endsWith("Count") ? `${k}/s` : `${k} ms/s`, +(((b[k]! - a[k]!) * (k.endsWith("Count") ? 1 : 1000)) / secs).toFixed(1)]));
test("explore", async ({ browser }) => {
  test.setTimeout(25 * 60_000);
  const log: any = { project: test.info().project.name, net: [], heap: [], games: [] };
  const pool = `zz${Math.random().toString(36).slice(2, 9)}`;
  const mk = async (name: string) => {
    const page = await (await browser.newContext({ ...test.info().project.use })).newPage();
    await page.addInitScript(() => {
      const w = window as unknown as W; w.__long = [];
      new PerformanceObserver((l) => { for (const e of l.getEntries()) w.__long!.push({ at: Math.round(e.startTime), ms: Math.round(e.duration) }); }).observe({ type: "longtask", buffered: true });
    });
    await named(page, name);
    await page.goto("/?nolanding");
    await expect(page.getByRole("button", { name: "PLAY", exact: true })).toBeVisible();
    return page;
  };
  const a = await mk("Ann Zed"); const b = await mk("Bo Zed");
  const ca = await a.context().newCDPSession(a);
  await ca.send("Performance.enable"); await ca.send("HeapProfiler.enable");
  let watch = false;
  a.on("response", async (r) => { if (!watch) return; const h = r.headers(); log.net.push([r.request().resourceType(), new URL(r.url()).pathname, Number(h["content-length"] ?? 0)]); });
  a.on("pageerror", (e) => (log.errors ??= []).push(String(e)));
  a.on("console", (m) => m.type() === "error" && (log.consoleErrors ??= []).push(m.text().slice(0, 200)));
  await a.goto(`/1v1?nolanding&debug&pool=${pool}`);
  await expect(a.locator(".dv-search")).toContainText("Finding opponent…");
  await b.goto(`/1v1?nolanding&debug&pool=${pool}`);
  watch = true;
  for (let g = 0; g < GAMES; g++) {
    const t0 = Date.now();
    await expect.poll(async () => (await snap(a))?.phase, { timeout: 60_000 }).toMatch(/versus|vote/);
    await expect.poll(async () => (await snap(b))?.phase, { timeout: 60_000 }).toBe("vote");
    await a.evaluate(() => (window as unknown as W).duel.pick("rapid")); await b.evaluate(() => (window as unknown as W).duel.pick("rapid"));
    // the app's offset against the true one (0: one machine)
    const off = await a.evaluate(() => (window as unknown as W).duel.clock.offset);
    await expect.poll(async () => (await snap(a))?.phase, { timeout: 30_000 }).toBe("play");
    await expect.poll(async () => (await snap(b))?.phase, { timeout: 30_000 }).toBe("play");
    const w = (await snap(a))!.you === "w" ? a : b; const bl = w === a ? b : a;
    const mv = async (p: Page, u: string) => { const n = (await snap(p))!.n; await p.evaluate((u) => (window as unknown as W).duel.move(u), u); for (const q of [a, b]) await expect.poll(async () => (await snap(q))?.n, { intervals: [20] }).toBe(n + 1); };
    if (g === 0) { log.netUntilPlay = log.net.length; log.longUntilPlay = await a.evaluate(() => (window as unknown as W).__long); }
    if (g === 0) {
      await mv(w, "e2e4"); await mv(bl, "e7e5");
      await a.waitForTimeout(1500);
      let m0 = await metrics(ca); await a.waitForTimeout(8000); let m1 = await metrics(ca);
      log.idleInPlay = diff(m0, m1, 8);
      await ca.send("Profiler.enable"); await ca.send("Profiler.start"); await a.waitForTimeout(5000);
      const { profile } = await ca.send("Profiler.stop"); writeFileSync(`${OUT}.cpuprofile`, JSON.stringify(profile));
      const mem0 = await metrics(ca);
      const seq = ["g1f3", "b8c6", "f1c4", "f8c5", "d2d3", "g8f6", "c1g5", "h7h6", "g5h4", "d7d6", "b1c3", "a7a6"];
      await a.evaluate(() => ((window as unknown as W).__long = []));
      const s = Date.now(); m0 = await metrics(ca);
      for (const [i, u] of seq.entries()) { await mv(i % 2 ? bl : w, u); await a.waitForTimeout(600); }
      m1 = await metrics(ca);
      const secs = (Date.now() - s) / 1000;
      log.moves = { secs, perSec: diff(m0, m1, secs), longTasks: await a.evaluate(() => (window as unknown as W).__long) };
      void mem0;
      await w.evaluate(() => (window as unknown as W).duel.resign());
    } else { await mv(w, "f2f3"); await mv(bl, "e7e5"); await mv(w, "g2g4"); await mv(bl, "d8h4"); }
    await a.evaluate(() => ((window as unknown as W).__long = []));
    for (const q of [a, b]) await expect.poll(async () => (await snap(q))?.outcome, { timeout: 40_000 }).toBe(true);
    for (const q of [a, b]) await expect(q.getByRole("button", { name: "Play again" })).toBeVisible({ timeout: 30_000 });
    await a.waitForTimeout(1500);
    await ca.send("HeapProfiler.collectGarbage"); await ca.send("HeapProfiler.collectGarbage");
    const m = await metrics(ca);
    log.heap.push({ g: g + 1, mb: +(m.JSHeapUsedSize! / 1e6).toFixed(2), nodes: m.Nodes, listeners: m.JSEventListeners, docs: m.Documents });
    log.games.push({ g: g + 1, offset: off, secs: Math.round((Date.now() - t0) / 1000), longEnd: await a.evaluate(() => (window as unknown as W).__long) });
    writeFileSync(OUT, JSON.stringify(log, null, 1));
    if (g + 1 < GAMES) for (const q of [a, b]) { await q.keyboard.press("Escape").catch(() => undefined); await q.getByRole("button", { name: "Play again" }).click({ timeout: 20_000 }); }
  }
});
```

</details>

<details><summary>A saved game's size: packages/server/test</summary>

```ts
import { it } from "vitest";
import { legalMoves } from "@chessroyale/chess";
import { newDuel, tick, move } from "@chessroyale/chess/duel";
it("size", () => {
  let best: any = null;
  for (let k = 0; k < 40; k++) {
    let x = k + 1; const r = () => ((x = (x * 16807) % 2147483647) / 2147483647);
    let g: any = newDuel(0); g = tick(g, 17_000); let now = 17_000; const at: any = {};
    while (!g.end && g.moves.length < 400) { const l = legalMoves(g.fen); const c = g.moves.length % 2 ? "b" : "w"; const m = move(g, c, l[Math.floor(r() * l.length)], (now += 100)); if (!m.ok) break; g = m.state; if (g.moves.length % 100 === 0) at[g.moves.length] = [JSON.stringify(g).length, JSON.stringify(g.reps).length]; }
    if (!best || g.moves.length > best.n) best = { n: g.moves.length, at };
  }
  console.log("ZZ", JSON.stringify(best));
});
```

</details>
