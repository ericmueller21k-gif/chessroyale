import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { RANKED_1V1 } from "@chessroyale/core";

/**
 * A draw offered to a bot (Eric, Dec 2: "I'm completely locked out of the game while I wait for it to accept a draw that it can't
 * accept"; docs/decisions/2026-12-02-bot-draw-offer.md): the bot answers within about a second, from its Stockfish's look or the
 * material, and your game goes on. And a bot whose engine errs or hangs still moves (it never sits on its turn for good).
 */

/** The bot's Stockfish, as each test sets it: its move, and its look at a position (the mover's expected score). */
const engine = {
  move: (fen: string): Promise<string> => {
    const m = new Chess(fen).moves({ verbose: true })[0]!;
    return Promise.resolve(m.from + m.to + (m.promotion ?? ""));
  },
  look: (_fen: string): Promise<{ move: string; expected: number }[]> => Promise.resolve([{ move: "a2a3", expected: 0.5 }]),
};
vi.mock("../src/maia.ts", () => ({ startMaia: vi.fn(() => null), prefetchMaia: vi.fn() }));
vi.mock("../src/engine.ts", () => ({
  pauseEngines: vi.fn(),
  ownEngine: vi.fn(async () => ({ playAtElo: (fen: string) => engine.move(fen), topMovesAt: (fen: string) => engine.look(fen) })),
}));

const firstMove = (fen: string) => {
  const m = new Chess(fen).moves({ verbose: true })[0]!;
  return m.from + m.to + (m.promotion ?? "");
};
const toMove = (moves: readonly string[]) => (moves.length % 2 === 0 ? "w" : "b");

type Game = InstanceType<typeof import("../src/duel.ts").BotDuel>;
/** Past the vote and the overlay, both first moves made, your move. */
async function toYourMove(g: Game) {
  g.pick("rapid");
  await vi.advanceTimersByTimeAsync(RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 500);
  for (let i = 0; i < 20; i++) {
    const s = g.snapshot();
    if (s.phase === "play" && s.moves.length >= 2 && toMove(s.moves) === s.you) return;
    if (s.phase === "play" && toMove(s.moves) === s.you) g.move(firstMove(s.fen));
    await vi.advanceTimersByTimeAsync(1000);
  }
  throw new Error("never your move");
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("a draw offered to a bot", () => {
  for (const who of [
    { name: "Tempo Tess (bot)", rating: 1400, look: null },
    { name: "Glim (bot)", rating: 2500, look: null, face: "data:image/png;base64,AAAA" },
  ]) {
    it(`${who.name}: declined within about a second in the opening; then your move plays, and your clock never stopped`, async () => {
      const { BotDuel } = await import("../src/duel.ts");
      const g = new BotDuel(who.rating, who);
      await toYourMove(g);
      const before = g.snapshot();
      g.draw();
      expect(g.snapshot().drawOffer).toBe(before.you);
      // (While it stands, your move is still yours to make and your clock runs.)
      expect(g.snapshot().running).toBe(true);
      await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.draw.answerMs[1] + 150);
      const s = g.snapshot();
      expect(s.drawOffer).toBeNull();
      expect(s.end).toBeNull();
      expect(s.canOffer[s.you]).toBe(false);
      g.move(firstMove(s.fen));
      expect(g.snapshot().moves.length).toBe(before.moves.length + 1);
      g.dispose();
    });
  }

  it("a bot clearly worse by its look takes it; with no look back in time, a bot level on material plays on", async () => {
    const { BotDuel } = await import("../src/duel.ts");
    engine.look = () => Promise.resolve([{ move: "a2a3", expected: 0.5 }]);
    let g = new BotDuel(1400, { name: "Pin Pete (bot)", look: null });
    await toYourMove(g);
    // The bot isn't to move: its look's expected score is the mover's, yours: 0.95 for you is 0.05 for it.
    engine.look = () => Promise.resolve([{ move: "a2a3", expected: 0.95 }]);
    g.draw();
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.draw.answerMs[1] + 150);
    expect(g.snapshot().end).toMatchObject({ result: "1/2-1/2", reason: "agreement" });
    g.dispose();

    engine.look = () => Promise.resolve([{ move: "a2a3", expected: 0.5 }]);
    g = new BotDuel(1400, { name: "Pin Pete (bot)", look: null });
    await toYourMove(g);
    engine.look = () => new Promise(() => undefined);
    g.draw();
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.draw.answerMs[1] + 150);
    const s = g.snapshot();
    expect(s.drawOffer).toBeNull();
    expect(s.end).toBeNull();
    g.dispose();
  });

  it("a bot whose engine errs, or never answers, still moves (a legal move, at most its think plus stallMs)", async () => {
    const { BotDuel } = await import("../src/duel.ts");
    for (const broken of [() => Promise.reject(new Error("worker gone")), () => new Promise<string>(() => undefined)]) {
      engine.move = broken;
      const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
      g.pick("rapid");
      await vi.advanceTimersByTimeAsync(RANKED_1V1.voteSeconds * 1000 + (RANKED_1V1.overlayMs + RANKED_1V1.countdownMs) + 500);
      const you = g.snapshot().you;
      let made = 0;
      for (let i = 0; i < 30 && made < 3; i++) {
        const s = g.snapshot();
        if (s.phase === "play" && toMove(s.moves) === you) {
          g.move(firstMove(s.fen));
          made++;
        }
        await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.thinkMs[1] + RANKED_1V1.bot.stallMs + 200);
      }
      const s = g.snapshot();
      expect(s.end).toBeNull();
      expect(made).toBe(3);
      expect(toMove(s.moves)).toBe(you);
      g.dispose();
    }
  });
});
