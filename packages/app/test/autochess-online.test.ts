import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { AUTOCHESS_PVP } from "@chessroyale/core";
import type { AcView } from "@chessroyale/chess/autochess";
import type { AcOnline } from "../src/autochess/online.ts";

/** A game against a person, this device's side (autochess/online.ts): what it tells the server of a tap, and what it says in the message's place. */

let Online: typeof AcOnline;
let OFFSET_KEEP_MS: number;
beforeAll(async () => {
  vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "", pathname: "/autochess" });
  ({ AcOnline: Online } = await import("../src/autochess/online.ts"));
  ({ OFFSET_KEEP_MS } = await import("../src/duel.ts"));
  await (await import("../src/i18n/index.ts")).loadAllWords();
});

const view = (over: object = {}) => ({ round: 3, phase: "buy", phaseAt: 0, fight: null, themGoneUntil: null, end: null, you: {}, ...over }) as unknown as AcView;
interface Inner {
  view: AcView | null;
  link: { send(m: object): void; down: boolean; welcomed(): void; dispose(): void; closed: boolean };
  step: { at: number };
  film: object[];
  play(): void;
  serverNow(): number;
  onMessage(m: object): void;
}
function game(v: AcView | null) {
  const g = new Online("ABCDE");
  const sent: object[] = [];
  const inner = g as unknown as Inner;
  const { host } = inner.link as unknown as { host: { opened(): void; refused(): Promise<boolean> } };
  inner.view = v;
  inner.link = { send: (m) => void sent.push(m), down: false, welcomed: () => undefined, dispose: vi.fn(), closed: false };
  return { g, sent, inner, host };
}
afterEach(() => void vi.useRealTimers());

describe("a game against a person, on this device", () => {
  it("a tap says you're there, once a round, and not at all when an action has said it", () => {
    const { g, sent, inner } = game(view());
    g.here();
    g.here();
    expect(sent).toEqual([{ t: "here", round: 3 }]);
    inner.view = view({ round: 4 });
    g.act({ t: "next" });
    g.here();
    expect(sent.slice(1)).toEqual([{ t: "next", round: 4 }]);
    inner.view = view({ round: 5, end: { winner: "you", why: "hp" } });
    g.here();
    expect(sent).toHaveLength(2);
  });

  it("a tap that reaches the server just after the round turned says nothing, and the next tap tells it again; a refused action says so", () => {
    const { g, sent, inner } = game(view());
    const told: string[] = [];
    g.heard = { tell: (t) => void told.push(t), said: () => undefined, cashIn: () => undefined };
    g.here();
    inner.onMessage({ t: "state", no: true, game: view({ round: 4 }) });
    expect(told).toEqual([]);
    g.here();
    expect(sent).toEqual([{ t: "here", round: 3 }, { t: "here", round: 4 }]);
    g.act({ t: "sell", square: "a2", kind: "p" });
    inner.onMessage({ t: "state", no: true, game: view({ round: 4 }) });
    expect(told).toEqual(["That didn't go through."]);
  });

  it("a second tap on Buy XP or Reroll waits for the first one's answer", () => {
    const { g, sent, inner } = game(view());
    for (let i = 0; i < 3; i++) g.act({ t: "xp", level: 4, xp: 0 });
    g.act({ t: "reroll", done: 0 });
    expect(sent).toHaveLength(1);
    inner.onMessage({ t: "state", game: view() });
    g.act({ t: "reroll", done: 0 });
    expect(sent).toHaveLength(2);
  });

  it("the message's place: reconnecting, the other player away, or your last round before you count as gone", () => {
    const { g, inner } = game(view());
    expect(g.notice("Bob")).toBe("");
    inner.view = view({ you: { idle: AUTOCHESS_PVP.idleRounds - 2 } });
    expect(g.notice("Bob")).toBe("");
    inner.view = view({ you: { idle: AUTOCHESS_PVP.idleRounds - 1 } });
    expect(g.notice("Bob")).toBe("Tap anything to stay in the game.");
    inner.view = view({ themGoneUntil: Date.now() + 41_500 });
    expect(g.notice("Bob")).toMatch(/^Bob is away and loses in 4[12] s\.$/);
    // (Your own last round first: doing nothing loses even to someone who is away.)
    inner.view = view({ themGoneUntil: Date.now() + 41_500, you: { idle: AUTOCHESS_PVP.idleRounds - 1 } });
    expect(g.notice("Bob")).toBe("Tap anything to stay in the game.");
    inner.link.down = true;
    expect(g.notice("Bob")).toBe("Reconnecting…");
    inner.view = view({ end: { winner: "you", why: "left" } });
    expect(g.notice("Bob")).toBe("");
  });

  it("the same tap twice within its round trip goes once; another one goes at once, and the same again after the answer", () => {
    const { g, sent, inner } = game(view());
    const buy = (slot: number) => g.act({ t: "buy", slot, kind: "p", square: "a2" });
    buy(0);
    buy(0);
    buy(1);
    expect(sent).toHaveLength(2);
    inner.onMessage({ t: "state", game: view() });
    buy(1);
    expect(sent).toHaveLength(3);
  });

  it("Leave with no connection goes once there is one, though the screen has gone; then the link is put down", () => {
    vi.useFakeTimers();
    const { g, sent, inner, host } = game(view());
    inner.link.down = true;
    g.leave();
    g.dispose();
    expect(inner.link.dispose).not.toHaveBeenCalled();
    sent.length = 0;
    host.opened();
    expect(sent.map((m) => (m as { t: string }).t)).toEqual(["hello", "leave"]);
    inner.onMessage({ t: "state", game: view() });
    expect(inner.link.dispose).not.toHaveBeenCalled();
    inner.onMessage({ t: "state", game: view({ end: { winner: "them", why: "left" } }) });
    expect(inner.link.dispose).toHaveBeenCalledTimes(1);
    expect(vi.getTimerCount()).toBe(0);

    // Never back: it's let go once the absence has lost the game by itself. Before the first word of the game, Leave goes too.
    const early = game(null);
    early.g.leave();
    early.g.dispose();
    expect(early.sent).toEqual([{ t: "leave" }]);
    vi.advanceTimersByTime(AUTOCHESS_PVP.goneSeconds * 1000);
    expect(early.inner.link.dispose).toHaveBeenCalledTimes(1);
  });

  it("refused: a game that isn't yours or has closed stops the tries; no answer doesn't", async () => {
    const answer = vi.fn();
    vi.stubGlobal("fetch", answer);
    const { g, host } = game(null);
    answer.mockRejectedValueOnce(new Error("offline"));
    expect(await host.refused()).toBe(false);
    answer.mockResolvedValueOnce({ status: 200, json: async () => ({ open: true, phase: "buy" }) });
    expect(await host.refused()).toBe(false);
    expect(g.gone).toBeNull();
    answer.mockResolvedValueOnce({ status: 500, json: async () => ({ message: "Something went wrong. Try again." }) });
    expect(await host.refused()).toBe(false);
    expect(g.gone).toBeNull();
    answer.mockResolvedValueOnce({ status: 404, json: async () => ({ open: false, message: "That game has ended." }) });
    expect(await host.refused()).toBe(true);
    expect(g.gone).toBe("That game has ended.");
    // (Signed out since: the site's own refusal, which says nothing of the game.)
    const out = game(null);
    answer.mockResolvedValueOnce({ status: 403, json: async () => ({ message: "Sign up to play this.", signUp: true }) });
    expect(await out.host.refused()).toBe(true);
    expect(out.g.gone).toBe("Sign up to play this.");
  });

  it("the clock: the quickest message's sample, a new one once it is old or the connection is; and a new connection sets the step's start again", () => {
    vi.useFakeTimers({ now: 1_800_000_000_000, toFake: ["Date", "performance", "setTimeout", "clearTimeout"] });
    const { inner, host } = game(null);
    const say = (ahead: number, v: AcView) => inner.onMessage({ t: "state", game: v, now: Date.now() + ahead });
    const buying = view({ phaseAt: Date.now() });
    const ahead = () => inner.serverNow() - Date.now();
    say(-300, buying);
    say(-100, buying);
    say(-900, buying);
    expect(ahead()).toBe(-100);
    vi.advanceTimersByTime(OFFSET_KEEP_MS + 1);
    say(-200, buying);
    expect(ahead()).toBe(-200);
    host.opened();
    say(-500, buying);
    expect(ahead()).toBe(-500);

    // A phone sleeps for 15 s, its page's clock (performance.now) stopped: the step's age is right again with the new connection.
    const step = view({ phaseAt: Date.now() });
    host.opened();
    say(0, step);
    const age = () => Math.round(performance.now() - inner.step.at);
    vi.advanceTimersByTime(5000);
    const asleep = performance.now();
    vi.setSystemTime(Date.now() + 15_000);
    expect(performance.now()).toBe(asleep);
    say(0, step);
    expect(age()).toBe(5000);
    host.opened();
    say(0, step);
    expect(age()).toBe(20_000);
  });

  it("the fight's film stops with the screen", () => {
    vi.useFakeTimers();
    const { g, inner } = game(view({ phase: "fight", fight: { moves: [] } }));
    inner.film = [{ at: 0 }, { at: 1e9 }];
    inner.play();
    expect(vi.getTimerCount()).toBe(1);
    g.dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("a new connection tells the server again that you're there: the last one may have lost it", () => {
    const { g, sent, host, inner } = game(view());
    g.here();
    inner.onMessage({ t: "state", game: view() });
    g.here();
    host.opened();
    g.here();
    expect(sent.map((m) => (m as { t: string }).t)).toEqual(["here", "hello", "here"]);
  });

  it("a muted player's line isn't shown; yours and anyone else's are", async () => {
    const { mutes } = await import("../src/chat-mod.ts");
    const { g, inner } = game(view({ players: { them: { uid: "bob" } } }));
    const said = vi.fn();
    g.heard = { said, tell: vi.fn(), cashIn: vi.fn() };
    const has = vi.spyOn(mutes, "has").mockImplementation((uid) => uid === "bob");
    inner.onMessage({ t: "said", from: "them", line: 1 });
    inner.onMessage({ t: "said", from: "you", line: 2 });
    has.mockReturnValue(false);
    inner.onMessage({ t: "said", from: "them", line: 3 });
    has.mockRestore();
    expect(said.mock.calls).toEqual([["you", 2], ["them", 3]]);
  });

  it("the fight over, its film is at its last frame at once, and nothing is left to play", () => {
    vi.useFakeTimers();
    const { inner } = game(view({ phase: "result", fight: { moves: [] } }));
    inner.film = [{ at: 0 }, { at: 1e9 }, { at: 2e9 }];
    inner.play();
    expect((inner as unknown as { frame: number }).frame).toBe(2);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("the last round's result shows when it ended the game, never one abandoned in its middle", async () => {
    const { gameOf } = await import("../src/autochess/online.ts");
    const outcome = { result: { outcome: "you", damage: 1 }, end: null, next: null, winner: "w" };
    const shown = (end: object | null) => gameOf(view({ color: "w", phase: "over", you: null, them: null, outcome, end }), 0, null).outcome;
    for (const why of ["left", "gone"]) expect(shown({ winner: "you", why })).toBeNull();
    for (const end of [null, { winner: "you", why: "hp" }, { winner: "you", why: "rounds" }]) expect(shown(end)).not.toBeNull();
  });
});
