import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Chess } from "chess.js";
import { BOSS_BRAIN, BOT_STAND_IN, QUICK_CHAT, RANKED_1V1 } from "@chessroyale/core";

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
/** Maia, loaded and ready, as a test sets her (null: she can't run here). */
let maia: { candidates: (fen: string) => Promise<{ best: string } | null> } | null = null;
vi.mock("../src/maia.ts", () => ({ startMaia: vi.fn(() => maia && { ...maia, ready: () => true, loaded: async () => true, close: () => undefined, error: null }), prefetchMaia: vi.fn() }));
/** What the bot's Stockfish was asked for its moves: a strength, or the stand-in's scored moves (lines and nodes). */
const asked: (string | number)[] = [];
// (A player who may chat: signed in, chat on, not too young. The start's lines in the bot game hold as any chat line: chat.ts typeLockNow.)
vi.mock("../src/chat.ts", async (orig) => ({ ...(await orig<typeof import("../src/chat.ts")>()), typeLockNow: () => null }));
vi.mock("../src/engine.ts", () => ({
  pauseEngines: vi.fn(),
  ownEngine: vi.fn(async () => ({
    playAtElo: (fen: string, elo: number) => (asked.push(elo), engine.move(fen)),
    // (Many lines: the stand-in's moves. One: the look at your draw offer.)
    topMovesAt: async (fen: string, n: number, nodes: number) => (n === 1 ? engine.look(fen) : (asked.push(`${n}@${nodes}`), [{ move: await engine.move(fen), expected: 0.5 }])),
  })),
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

describe("the page asleep during a bot's game (Dec 30)", () => {
  /** The page sleeps: the clock on the wall goes on, no timer runs until it's back. */
  const sleep = (ms: number) => vi.setSystemTime(Date.now() + ms);
  const HOUR = 3_600_000;
  const START = RANKED_1V1.overlayMs + RANKED_1V1.countdownMs;
  const quick = (fen: string) => Promise.resolve(firstMove(fen));

  it("on the bot's turn its clock doesn't run, and it plays its engine's move as you come back", async () => {
    engine.move = quick;
    const { BotDuel } = await import("../src/duel.ts");
    const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
    await toYourMove(g);
    // An engine that's still at work as the page goes to sleep, and needs half a second more once it's back.
    engine.move = (fen) => new Promise((r) => setTimeout(() => r(new Chess(fen).moves({ verbose: true }).at(-1)!.lan), 700));
    g.move(firstMove(g.snapshot().fen));
    const s = g.snapshot();
    const them = s.you === "w" ? "b" : "w";
    await vi.advanceTimersByTimeAsync(200);
    sleep(HOUR);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.thinkMs[1] + 300);
    const back = g.snapshot();
    expect(back.end).toBeNull();
    expect(back.moves.length).toBe(s.moves.length + 1);
    expect(back.moves.at(-1)).toBe(new Chess(s.fen).moves({ verbose: true }).at(-1)!.lan);
    expect(back.clocks[them]).toBeGreaterThan(s.clocks[them] - 4000);
    expect(back.clocks[back.you]).toBe(s.clocks[back.you]);
    g.dispose();
  });

  // (The review of Dec 30: whichever runs first as the page wakes, the ticker, the think's own timer or the engine's answer.)
  for (const [first, ms] of [["timer", 30_000], ["timer", HOUR], ["answer", 30_000], ["answer", HOUR]] as const)
    it(`its ${first} is the first thing to run after ${ms / 1000} s asleep: it moves, and isn't charged for the sleep`, async () => {
      engine.move = quick;
      const { BotDuel } = await import("../src/duel.ts");
      const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
      await toYourMove(g);
      let answer = (_: string) => {};
      if (first === "answer") engine.move = () => new Promise((r) => (answer = r));
      const random = vi.spyOn(Math, "random").mockReturnValue(0.33);
      try {
        g.move(firstMove(g.snapshot().fen));
        const s = g.snapshot();
        const them = s.you === "w" ? "b" : "w";
        const [lo, hi] = RANKED_1V1.bot.thinkMs;
        const think = Math.max(200, Math.min(lo + 0.33 * (hi - lo), s.clocks[them] * RANKED_1V1.bot.clockShare));
        // The ticker starts the think at a tenth of a second; asleep from 5 ms before the think ends.
        for (let i = 0; i < 200 && (g as unknown as { thinking: number | null }).thinking !== s.moves.length; i++) await vi.advanceTimersByTimeAsync(1);
        await vi.advanceTimersByTimeAsync(Math.floor(think) - 5);
        expect(g.snapshot().moves.length).toBe(s.moves.length);
        sleep(ms);
        answer(firstMove(s.fen));
        await vi.advanceTimersByTimeAsync(20);
        const back = g.snapshot();
        expect(back.end).toBeNull();
        expect(back.moves.length).toBe(s.moves.length + 1);
        expect(back.clocks[them]).toBeGreaterThan(s.clocks[them] - 4000);
      } finally {
        random.mockRestore();
        g.dispose();
      }
    });

  it("an engine cut off by the sleep gets its time again: no move at random the moment you're back", async () => {
    engine.move = quick;
    const { BotDuel } = await import("../src/duel.ts");
    const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
    await toYourMove(g);
    let answer = (_: string) => {};
    engine.move = () => new Promise((r) => (answer = r));
    g.move(firstMove(g.snapshot().fen));
    const s = g.snapshot();
    // (Its last awake moment just before it would be given up on.)
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.stallMs - 100);
    sleep(HOUR);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.stallMs - 200);
    expect(g.snapshot().moves.length).toBe(s.moves.length);
    answer(firstMove(s.fen));
    await vi.advanceTimersByTimeAsync(100);
    expect(g.snapshot().moves.at(-1)).toBe(firstMove(s.fen));
    g.dispose();
  });

  it("on your turn your clock runs through it: the time is gone, and a sleep longer than it loses on time", async () => {
    engine.move = quick;
    const { BotDuel } = await import("../src/duel.ts");
    const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
    await toYourMove(g);
    const s = g.snapshot();
    sleep(60_000);
    // (Your move before any timer has run: the sleep is still counted.)
    g.move(firstMove(s.fen));
    const inc = s.clock!.incrementSeconds * 1000;
    expect(g.snapshot().clocks[s.you]).toBeLessThanOrEqual(s.clocks[s.you] - 60_000 + inc);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.thinkMs[1] + 300);
    expect(g.snapshot().end).toBeNull();
    sleep(HOUR);
    await vi.advanceTimersByTimeAsync(200);
    expect(g.snapshot().end).toMatchObject({ reason: "timeout", by: s.you });
    g.dispose();
  });

  it("slept through the start: the bot to move still makes its first move; you to move, the game is called off as ever", async () => {
    engine.move = quick;
    const { BotDuel } = await import("../src/duel.ts");
    for (const [draw, you] of [[0.1, "w"], [0.9, "b"]] as const) {
      const random = vi.spyOn(Math, "random").mockReturnValue(draw);
      const g = new BotDuel(1400, { name: "Tempo Tess (bot)", look: null });
      expect(g.snapshot().you).toBe(you);
      random.mockRestore();
      await vi.advanceTimersByTimeAsync(500);
      sleep(RANKED_1V1.voteSeconds * 1000 + START + HOUR);
      await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.thinkMs[1] + 300);
      const s = g.snapshot();
      if (you === "b") expect(s).toMatchObject({ phase: "play", end: null, moves: [expect.any(String)] });
      else expect(s.end).toMatchObject({ result: "aborted", reason: "no_first_move" });
      g.dispose();
    }
  });
});

describe("a bot's moves without Maia (docs/decisions/2026-12-24-town-bots-no-maia.md)", () => {
  const { upTo, looks, nodes } = BOT_STAND_IN;
  const standIn = `${looks}@${nodes}`;
  /** A game to your move, the bot's moves its Stockfish's last legal one (never a random one by chance), and what it was asked. */
  async function played(rating: number) {
    asked.length = 0;
    engine.move = (fen) => {
      const m = new Chess(fen).moves({ verbose: true }).at(-1)!;
      return Promise.resolve(m.from + m.to + (m.promotion ?? ""));
    };
    const { BotDuel } = await import("../src/duel.ts");
    const g = new BotDuel(rating);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.versusMs);
    await toYourMove(g);
    const s = g.snapshot();
    const at = s.you === "w" ? 1 : 0;
    const before = new Chess();
    for (const m of s.moves.slice(0, at)) before.move(m);
    const own = before.moves({ verbose: true }).at(-1)!;
    g.dispose();
    return { asked: [...asked], first: s.moves[at], own: own.from + own.to + (own.promotion ?? "") };
  }

  it("rated BOT_STAND_IN.upTo or under, the stand-in; above it, Stockfish at the bot's strength", async () => {
    for (const rating of [600, upTo]) expect(new Set((await played(rating)).asked)).toEqual(new Set([standIn]));
    expect(new Set((await played(upTo + 100)).asked)).toEqual(new Set([upTo + 100]));
  });

  it("Maia ready but no answer: the same, never a random move; Maia answering plays her own", async () => {
    vi.stubGlobal("Worker", class {});
    try {
      maia = { candidates: () => new Promise(() => undefined) };
      for (const rating of [800, 2000]) {
        const r = await played(rating);
        expect(new Set(r.asked)).toEqual(new Set([standIn]));
        expect(r.first).toBe(r.own);
      }
      expect(BOSS_BRAIN.timeoutMs).toBeLessThan(RANKED_1V1.bot.stallMs);
      maia = { candidates: async (fen) => ({ best: await engine.move(fen) }) };
      const hers = await played(800);
      expect(hers.asked).toEqual([]);
      expect(hers.first).toBe(hers.own);
    } finally {
      maia = null;
      vi.unstubAllGlobals();
    }
  });
});

describe("the bot game's start (Dec 13): your lines from your pawn, kept on the device; the bot greets as a resident does", () => {
  it("your line shows from your pawn in the start, within QUICK_CHAT's limits; the bot says \"Good luck!\" or \"Have fun!\" from its pawn now and then", async () => {
    vi.spyOn(Math, "random").mockReturnValue(0.1);
    const { BotDuel } = await import("../src/duel.ts");
    const g = new BotDuel(1500);
    const you = g.snapshot().you;
    // The vote: nothing said yet.
    expect(g.talk.lines().map((l) => l.id)).toEqual([...QUICK_CHAT.defaultLines]);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.versusMs + 100);
    g.pick("rapid");
    // (The bot picks a moment in; the vote closes a beat after: the result, then the countdown.)
    for (let i = 0; i < 200 && g.snapshot().phase !== "overlay"; i++) await vi.advanceTimersByTimeAsync(100);
    const s = g.snapshot();
    expect(s.phase).toBe("overlay");
    const since = s.voteEndsAt!;
    expect(g.talk.lock()).toBeNull();
    expect(g.talk.canSay("good-luck")).toBe(true);
    g.talk.say("good-luck");
    // One line every QUICK_CHAT.minGapMs, and a line you don't have never goes.
    expect(g.talk.canSay("have-fun")).toBe(false);
    expect(g.talk.canSay("push-pawns")).toBe(false);
    await vi.advanceTimersByTimeAsync(RANKED_1V1.bot.greetMs[1]);
    const said = g.talk.said(since);
    expect(said.find((l) => l.from === you)).toMatchObject({ text: "Good luck!" });
    expect(said.find((l) => l.from !== you)).toMatchObject({ text: "Good luck!" });
    // Once: never again in the game.
    await vi.advanceTimersByTimeAsync(RANKED_1V1.countdownMs);
    expect(g.talk.said(since).filter((l) => l.from !== you)).toHaveLength(1);
    g.dispose();
    vi.restoreAllMocks();
  });
});
