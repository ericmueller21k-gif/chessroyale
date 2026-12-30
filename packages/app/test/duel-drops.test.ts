import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DUEL_LINK, RANKED_1V1, rankView } from "@chessroyale/core";
import { DUEL_PING, DUEL_PONG, type Color, type DuelPlayerView } from "@chessroyale/chess/duel";
import { DuelCore, newDuelRecord, type DuelRecord } from "../../server/src/duel-room.ts";
import type { NetDuel as NetDuelType } from "../src/duel.ts";

/**
 * A 1 v 1 on a bad connection (Dec 24): the app's own game (`NetDuel`) for both players against the server's own room (`DuelCore`), over
 * a wire that is cut or goes silent for 1, 10, 30 and 120 s. Whatever a player pressed meanwhile counts once they're back, or was too
 * late by the server's clock, and both see the game as it is.
 */

const T0 = 1_800_000_000_000;
const LAG = 40;
/** One way, now: a slow line's in its own test. */
let lag = LAG;
const player = (uid: string, name: string): DuelPlayerView => ({ uid, name, look: null, rank: rankView(null) });

type Wire = { held: (() => void)[]; side: Color; readyState: number; heard: boolean; onopen: (() => void) | null; onmessage: ((e: { data: string }) => void) | null; onclose: ((e: { code: number; reason: string }) => void) | null };

/** The network between the two apps and the room. `down`: a side's phone has no way through; `quiet`: and nobody has been told. */
function world() {
  const down: Record<Color, boolean> = { w: false, b: false };
  let making: Color = "w";
  const wires: Wire[] = [];
  const opened: Record<Color, number> = { w: 0, b: 0 };
  const record: DuelRecord = newDuelRecord("ABCDE", Date.now(), { w: player("uw", "Wendy"), b: player("ub", "Bo") });
  const hello = (c: Color) => wires.filter((x) => x.side === c && x.heard);
  /** Over the wire now; one that is only silent holds what was said (TCP does), for the end of the silence if the socket still lives then. */
  const through = (x: Wire, f: () => void) => (down[x.side] ? void x.held.push(f) : f());
  const room = () =>
    new DuelCore(record, {
      now: () => Date.now(),
      send: (c, msg) => {
        const data = JSON.stringify({ ...msg, now: Date.now() });
        for (const x of hello(c)) setTimeout(() => through(x, () => x.readyState === 1 && x.onmessage?.({ data })), lag);
      },
      connected: (c) => hello(c).length > 0,
    });
  let alarm: ReturnType<typeof setTimeout> | null = null;
  const after = () => {
    if (alarm) clearTimeout(alarm);
    const at = room().nextAlarm;
    alarm = at === null ? null : setTimeout(() => (room().alarm(), after()), Math.max(0, at - Date.now()));
  };
  const forget = (x: Wire) => {
    if (!wires.includes(x)) return;
    wires.splice(wires.indexOf(x), 1);
    if (x.heard && !hello(x.side).length) room().disconnect(x.side);
    after();
  };
  vi.stubGlobal(
    "WebSocket",
    class {
      static CONNECTING = 0;
      static OPEN = 1;
      side = making;
      readyState = 0;
      heard = false;
      held: Wire["held"] = [];
      onopen: Wire["onopen"] = null;
      onmessage: Wire["onmessage"] = null;
      onclose: Wire["onclose"] = null;
      constructor() {
        wires.push(this);
        opened[this.side]++;
        setTimeout(() => {
          if (down[this.side]) return this.fail();
          this.readyState = 1;
          this.onopen?.();
        }, lag);
      }
      fail() {
        if (this.readyState === 3) return;
        this.readyState = 3;
        forget(this);
        this.onclose?.({ code: 1006, reason: "" });
      }
      send(m: string) {
        const heard = () => {
          if (!wires.includes(this) || this.readyState !== 1) return;
          if (m === DUEL_PING) return void setTimeout(() => through(this, () => this.readyState === 1 && this.onmessage?.({ data: DUEL_PONG })), lag);
          const msg = JSON.parse(m);
          if (msg.t === "hello") {
            this.heard = true;
            room().connect(this.side);
          } else room().message(this.side, msg);
          after();
        };
        setTimeout(() => through(this, heard), lag);
      }
      close() {
        // (Put down by the app: the room hears of it only if the wire still works.)
        this.readyState = 3;
        if (!down[this.side]) setTimeout(() => forget(this), lag);
      }
    },
  );
  const apps = {} as Record<Color, NetDuelType>;
  after();
  return {
    record,
    room,
    apps,
    down,
    /** How many sockets each side has opened. */
    opened,
    /** Every socket this side opens from here on is theirs (the two apps share one page here). */
    as<T>(c: Color, f: () => T): T {
      making = c;
      return f();
    },
    /** No way through for this side: told at once ("cut"), or nobody is ("silent": a phone that changed networks). */
    drop(c: Color, how: "cut" | "silent") {
      down[c] = true;
      if (how === "cut") for (const x of [...wires]) if (x.side === c) (x as unknown as { fail(): void }).fail();
    },
    back(c: Color) {
      down[c] = false;
      for (const x of wires) if (x.side === c) for (const f of x.held.splice(0)) f();
    },
  };
}

const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);
const VOTE_AT = RANKED_1V1.versusMs;
const PLAY_AT = RANKED_1V1.voteSeconds * 1000 + RANKED_1V1.overlayMs + RANKED_1V1.countdownMs;
/** The longest a link that went silent can take to be back once the way is clear: found by its ping, then its next try. */
const BACK = DUEL_LINK.pingEveryMs * 2 + DUEL_LINK.deadAfterMs + DUEL_LINK.reconnectMaxMs + 500;

describe("a 1 v 1 whose connection drops", () => {
  let NetDuel: typeof NetDuelType;
  let clockAt: typeof import("../src/duel.ts").clockAt;
  beforeEach(async () => {
    vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "" });
    vi.stubGlobal("document", { addEventListener() {}, removeEventListener() {}, visibilityState: "visible" });
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}", { status: 503 })));
    ({ NetDuel, clockAt } = await import("../src/duel.ts"));
    vi.useFakeTimers({ now: T0 });
  });
  afterEach(() => {
    lag = LAG;
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  /** Both in, at the vote's opening. */
  async function voting() {
    const w = world();
    for (const c of ["w", "b"] as const) {
      const app = (w.apps[c] = new NetDuel("ABCDE"));
      // (Each side's later sockets are its own too.)
      const link = (app as unknown as { link: { connect(): void } }).link;
      const connect = link.connect.bind(link);
      link.connect = () => w.as(c, connect);
      app.connect();
    }
    await wait(lag * 4 + VOTE_AT + 50);
    expect(w.apps.w.snapshot().phase).toBe("vote");
    return w;
  }
  async function playing(moves = ["e2e4", "e7e5"]) {
    const w = await voting();
    await wait(PLAY_AT + 200);
    expect(w.apps.b.snapshot().phase).toBe("play");
    for (const [i, m] of moves.entries()) {
      w.apps[i % 2 ? "b" : "w"].move(m);
      await wait(200);
    }
    expect(w.record.game!.moves).toEqual(moves);
    return w;
  }
  /** Both see the room's game, its clocks too. */
  function same(w: ReturnType<typeof world>) {
    const g = w.record.game!;
    for (const c of ["w", "b"] as const) {
      const s = w.apps[c].snapshot();
      expect(s.reconnecting, c).toBeUndefined();
      expect(s.moves, c).toEqual(g.moves);
      expect(s.end?.reason, c).toBe(g.end?.reason);
      expect(s.picks, c).toEqual(g.picks);
      expect(s.drawOffer, c).toBe(g.drawOffer);
      if (!g.end && g.phase === "play") expect(Math.abs(clockAt(s, "w", Date.now()) - clockAt({ ...g, running: g.moves.length > 1 } as never, "w", Date.now())), c).toBeLessThan(150);
    }
  }

  for (const how of ["cut", "silent"] as const)
    for (const secs of [1, 10, 30, 120]) {
      const away = secs * 1000;
      it(`${how} for ${secs} s: a vote pressed meanwhile counts, if the vote is still open`, async () => {
        const w = await voting();
        w.drop("w", how);
        w.apps.w.pick("bullet");
        await wait(away);
        w.back("w");
        await wait(BACK);
        if (how === "cut" && secs === 1) expect(w.record.game!.picks.w).toBe("bullet");
        if (w.record.game!.end || w.record.noShow) return;
        same(w);
      });
      it(`${how} for ${secs} s: Resign pressed meanwhile ends the game`, async () => {
        const w = await playing();
        w.drop("w", how);
        w.apps.w.resign();
        await wait(away);
        w.back("w");
        await wait(BACK);
        expect(w.record.game!.end).toMatchObject({ reason: "resign", by: "w" });
        same(w);
      });
      it(`${how} for ${secs} s: a draw offered, accepted or declined meanwhile goes through`, async () => {
        for (const act of ["offer", "accept", "decline"] as const) {
          const w = await playing(["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "f8c5", "c2c3", "g8f6", "d2d3", "d7d6", "e1g1", "e8g8", "b1d2", "a7a6", "a2a4", "c5a7", "f1e1", "h7h6", "h2h3", "f8e8"]);
          if (act !== "offer") {
            w.apps.b.draw();
            await wait(200);
            expect(w.apps.w.snapshot().drawOffer).toBe("b");
          }
          w.drop("w", how);
          if (act === "decline") w.apps.w.drawNo();
          else w.apps.w.draw();
          await wait(away);
          w.back("w");
          await wait(BACK);
          const g = w.record.game!;
          if (act === "offer") expect(g.drawOffer).toBe("w");
          else if (act === "accept") expect(g.end?.reason).toBe("agreement");
          else expect(g.drawOffer).toBeNull();
          same(w);
        }
      });
      it(`${how} for ${secs} s, both at once, a move pressed meanwhile: played, the clocks right`, async () => {
        const w = await playing();
        w.drop("w", how);
        w.drop("b", how);
        w.apps.w.move("g1f3");
        await wait(away);
        w.back("w");
        w.back("b");
        await wait(BACK);
        if (!w.record.game!.end) expect(w.record.game!.moves[2]).toBe("g1f3");
        same(w);
      });
    }

  /** Dec 30: a move was sent into a socket that had died without a word, and waited up to 15 s for its pings to say so, a quarter of a Bullet clock. */
  it("a move into a silent socket: Reconnecting… after answerMs, and played as soon as there's a way through", async () => {
    const w = await playing();
    w.drop("w", "silent");
    w.apps.w.move("g1f3");
    await wait(DUEL_LINK.answerMs - 100);
    expect(w.apps.w.snapshot().reconnecting).toBeUndefined();
    await wait(200);
    expect(w.apps.w.snapshot().reconnecting).toBe(true);
    w.back("w");
    await wait(DUEL_LINK.reconnectMaxMs + 500);
    expect(w.record.game!.moves).toEqual(["e2e4", "e7e5", "g1f3"]);
    same(w);
  });

  it("a move the server had, only its answer lost, is never played twice: not sent again after the reconnect, and one that comes late changes nothing", async () => {
    const w = await playing();
    w.apps.w.move("g1f3");
    await wait(LAG + 10);
    expect(w.record.game!.moves).toHaveLength(3);
    w.drop("w", "silent");
    await wait(DUEL_LINK.answerMs + 100);
    expect(w.apps.w.snapshot().reconnecting).toBe(true);
    w.back("w");
    await wait(DUEL_LINK.reconnectMaxMs + 500);
    same(w);
    w.apps.b.move("b8c6");
    await wait(200);
    // (The old socket's copy, out of the network at last: with White to move again, and with Black to.)
    const clocks = { ...w.record.game!.clocks };
    w.room().message("w", { t: "move", uci: "g1f3", ply: 2 });
    expect(w.record.game!.moves).toEqual(["e2e4", "e7e5", "g1f3", "b8c6"]);
    expect(w.record.game!.clocks).toEqual(clocks);
    await wait(200);
    same(w);
  });

  /** Dec 30, the code report's 5: a move the server swallowed on a line that lived was never sent again. */
  it("a move the server never acts on, on a line that lives: said again by a reconnect, and played once", async () => {
    const w = await playing();
    const lost = vi.spyOn(Object.getPrototypeOf(w.room()), "message").mockImplementationOnce(() => undefined);
    w.apps.w.move("g1f3");
    await wait(DUEL_LINK.answerMs - 100);
    expect(lost).toHaveBeenCalledTimes(1);
    expect(w.apps.w.snapshot()).toMatchObject({ pending: { move: "g1f3" } });
    await wait(DUEL_LINK.reconnectMaxMs + 500);
    expect(w.record.game!.moves).toEqual(["e2e4", "e7e5", "g1f3"]);
    expect(w.apps.w.snapshot().pending).toBeUndefined();
    expect(w.opened.w).toBe(2);
    lost.mockRestore();
    same(w);
  });

  it("a move the server never acts on at all: each reconnect waits twice as long as the last, 24 s at most, and it's played once the server does", async () => {
    const w = await playing();
    const lost = vi.spyOn(Object.getPrototypeOf(w.room()), "message").mockImplementation(() => undefined);
    const began = Date.now();
    const at: number[] = [];
    w.apps.w.move("g1f3");
    for (let sockets = w.opened.w; Date.now() - began < 100_000; await wait(100)) if (w.opened.w > sockets) (sockets = w.opened.w), at.push(Date.now() - began);
    const gaps = at.map((x, i) => x - (at[i - 1] ?? 0));
    expect(gaps).toHaveLength(6);
    for (const [i, ms] of [3_000, 6_000, 12_000, 24_000, 24_000, 24_000].entries()) {
      expect(gaps[i]).toBeGreaterThanOrEqual(ms);
      expect(gaps[i]).toBeLessThan(ms + 1_000);
    }
    lost.mockRestore();
    await wait(DUEL_LINK.askMaxMs + DUEL_LINK.reconnectMaxMs);
    expect(w.record.game!.moves).toEqual(["e2e4", "e7e5", "g1f3"]);
    same(w);
  });

  for (const trip of [800, 2000, 4000])
    it(`a slow line that lives (${trip} ms there and back) is never dropped: its moves play on the one socket`, async () => {
      lag = trip / 2;
      const w = await voting();
      await wait(PLAY_AT + trip * 2);
      for (const [i, m] of ["e2e4", "e7e5", "g1f3", "b8c6", "f1c4", "g8f6"].entries()) {
        const app = w.apps[i % 2 ? "b" : "w"];
        app.move(m);
        for (let t = 0; t < trip + 200; t += 100) {
          await wait(100);
          expect(app.snapshot().reconnecting).toBeUndefined();
        }
      }
      expect(w.record.game!.moves).toHaveLength(6);
      expect(w.opened).toEqual({ w: 1, b: 1 });
    });
});
