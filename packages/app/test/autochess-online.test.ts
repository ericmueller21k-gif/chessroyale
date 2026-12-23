import { beforeAll, describe, expect, it, vi } from "vitest";
import { AUTOCHESS_PVP } from "@chessroyale/core";
import type { AcView } from "@chessroyale/chess/autochess";
import type { AcOnline } from "../src/autochess/online.ts";

/** A game against a person, this device's side (autochess/online.ts): what it tells the server of a tap, and what it says in the message's place. */

let Online: typeof AcOnline;
beforeAll(async () => {
  vi.stubGlobal("location", { protocol: "https:", host: "hunchess.test", search: "", pathname: "/autochess" });
  ({ AcOnline: Online } = await import("../src/autochess/online.ts"));
});

const view = (over: object = {}) => ({ round: 3, phase: "buy", phaseAt: 0, fight: null, themGoneUntil: null, end: null, you: {}, ...over }) as unknown as AcView;
function game(v: AcView) {
  const g = new Online("ABCDE");
  const sent: object[] = [];
  const inner = g as unknown as { view: AcView; link: { send(m: object): void; down: boolean; welcomed(): void }; onMessage(m: object): void };
  inner.view = v;
  inner.link = { send: (m) => void sent.push(m), down: false, welcomed: () => undefined };
  return { g, sent, inner };
}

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
    expect(g.notice("Bob")).toMatch(/^Bob is away\. They lose in 4[12] s if they don't come back\.$/);
    inner.link.down = true;
    expect(g.notice("Bob")).toBe("Reconnecting…");
    inner.view = view({ end: { winner: "you", why: "left" } });
    expect(g.notice("Bob")).toBe("");
  });
});
