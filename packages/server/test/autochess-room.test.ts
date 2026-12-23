import { describe, expect, it } from "vitest";
import { AUTOCHESS, AUTOCHESS_PVP, mulberry32 } from "@chessroyale/core";
import { adjustBlock, buyBlock, damageFor, playFight, revealTimes, starTargets, type AcClientMessage, type AcPlayer, type AcServerMessage, type AcView, type FightResult } from "@chessroyale/chess/autochess";
import { AcRoom, newAcRecord, type AcIO, type Seat } from "../src/autochess-room.ts";

/**
 * Auto Chess between two people, the pure room (autochess-room.ts): the steps and their times, each player's taps by the shared rules, what
 * each is (and is never) sent, leaving, dropping and coming back, and the meeting's chat limits.
 */

const T0 = 1_800_000_000_000;
const BUY = AUTOCHESS.buySeconds * 1000;
const GONE = AUTOCHESS_PVP.goneSeconds * 1000;
const player = (uid: string): AcPlayer => ({ uid, name: uid.toUpperCase(), look: null });

function table(seed = 1) {
  let now = T0;
  const rng = mulberry32(seed);
  const on: Record<Seat, boolean> = { a: false, b: false };
  const inbox: Record<Seat, AcServerMessage[]> = { a: [], b: [] };
  const io: AcIO = { now: () => now, random: () => Math.floor(rng() * 2 ** 32), connected: (s) => on[s], send: (s, m) => void inbox[s].push(m) };
  const room = new AcRoom(newAcRecord("ABCDE", now, { a: player("ann"), b: player("bob") }), io);
  const t = {
    room,
    inbox,
    now: () => now,
    /** Time goes on by `ms`, every alarm on the way firing as the object's would. */
    pass(ms: number) {
      const to = now + ms;
      for (let at = room.nextAlarm; at <= to && !room.r.end && !(room.fightWanted && at > to); at = room.nextAlarm) {
        now = Math.max(now, at);
        room.alarm();
      }
      now = to;
      room.alarm();
    },
    come: (s: Seat) => ((on[s] = true), room.connect(s)),
    go: (s: Seat) => ((on[s] = false), room.disconnect()),
    send: (s: Seat, m: AcClientMessage) => room.message(s, m),
    view: (s: Seat): AcView => room.view(s),
    /** What this player was last sent. */
    last: (s: Seat) => (inbox[s].filter((m) => m.t === "state").at(-1) as Extract<AcServerMessage, { t: "state" }>).game,
  };
  return t;
}

/** Both here, the meeting over: round 1's buying. */
function buying(seed = 1) {
  const t = table(seed);
  t.come("a");
  t.come("b");
  t.pass(AUTOCHESS.introSeconds * 1000);
  expect(t.view("a").phase).toBe("buy");
  return t;
}

/** Buys the first offer this player can, or null. */
function buyOne(t: ReturnType<typeof table>, s: Seat) {
  const { you, round } = t.view(s);
  const slot = you!.shop.slots.findIndex((o) => !buyBlock(you!.army, you!.gold, o, AUTOCHESS, you!.level));
  if (slot < 0) return null;
  const offer = you!.shop.slots[slot]!;
  t.send(s, { t: "buy", round, slot, ...offer });
  return offer;
}

/** The round's fight, with a quick made-up result. */
function fightOver(t: ReturnType<typeof table>, winner: "w" | "b" | null, over: Partial<FightResult> = {}) {
  expect(t.room.fightWanted).toBe(true);
  t.room.fightDone({ winner, end: winner ? "mate" : "stalemate", fen: t.room.r.fight!.fen, moves: [], cashIns: { w: 0, b: 0 }, ...over } as FightResult, 1000);
  t.pass(1000);
}

const toFight = (t: ReturnType<typeof table>) => {
  t.pass(BUY);
  expect(t.view("a").phase).toBe("move");
  t.pass(t.view("a").endsAt! - t.now() + AUTOCHESS_PVP.graceMs);
};

describe("the steps", () => {
  it("waiting, the meeting, buying, the moves, the fight, the result and the next round, each at its time and the same for both", () => {
    const t = table();
    t.come("a");
    expect(t.last("a")).toMatchObject({ phase: "waiting", round: 0, you: null, them: null, players: { you: { name: "ANN" }, them: { name: "BOB" } } });
    t.come("b");
    expect(t.last("a").phase).toBe("meet");
    t.pass(AUTOCHESS.introSeconds * 1000);
    const [a, b] = [t.last("a"), t.last("b")];
    expect(a).toMatchObject({ phase: "buy", round: 1, color: "w", endsAt: t.now() + BUY });
    expect(b).toMatchObject({ phase: "buy", round: 1, color: "b", endsAt: a.endsAt });
    expect(a.you!.gold).toBe(AUTOCHESS.income.first);
    toFight(t);
    expect(t.last("a").phase).toBe("fight");
    fightOver(t, "w");
    expect(t.last("a")).toMatchObject({ phase: "result", outcome: { result: { outcome: "you", damage: 1 } }, them: { hp: AUTOCHESS.hp - 1 } });
    expect(t.last("b")).toMatchObject({ phase: "result", outcome: { result: { outcome: "bot", damage: 1 } }, you: { hp: AUTOCHESS.hp - 1 } });
    // One presses Next round: the other still has their time. Both: at once.
    t.send("a", { t: "next", round: 1 });
    expect(t.last("b")).toMatchObject({ phase: "result", ready: { you: false, them: true } });
    t.send("b", { t: "next", round: 1 });
    expect(t.last("a")).toMatchObject({ phase: "buy", round: 2, color: "b" });
    toFight(t);
    fightOver(t, null);
    t.pass(AUTOCHESS_PVP.resultSeconds * 1000);
    expect(t.last("a")).toMatchObject({ phase: "buy", round: 3, color: "w" });
  });

  it("nothing can be bought in the meeting, though round 1 is dealt; and its reveals count from the buying's start", () => {
    const t = table(3);
    t.come("a");
    t.come("b");
    expect(t.view("a")).toMatchObject({ phase: "meet", round: 1 });
    const before = JSON.stringify([t.room.r.match, t.room.r.round]);
    const { slots } = t.view("a").you!.shop;
    slots.forEach((o, slot) => (["buy", "hold"] as const).forEach((what) => t.send("a", { t: what, round: 1, slot, ...o })));
    t.send("a", { t: "reroll", round: 1, done: 0 });
    t.send("a", { t: "xp", round: 1, level: t.view("a").you!.level, xp: t.view("a").you!.xp });
    t.send("a", { t: "next", round: 1 });
    expect(JSON.stringify([t.room.r.match, t.room.r.round])).toBe(before);

    t.pass(AUTOCHESS.introSeconds * 1000);
    const start = t.now();
    for (const s of ["a", "b"] as const) while (buyOne(t, s));
    const first = revealTimes()[0]! * 1000;
    t.pass(start + first - 1 - t.now());
    expect([...t.last("a").them!.revealed!, ...t.last("b").them!.revealed!]).toEqual([]);
    t.pass(1);
    expect([...t.last("a").them!.revealed!, ...t.last("b").them!.revealed!].map((r) => r.at)).toContain(first / 1000);
  });

  it("a game stored in its meeting with no round dealt (the version before) deals it when the meeting ends", () => {
    const t = table();
    t.come("a");
    t.come("b");
    Object.assign(t.room.r, { round: null, match: newAcRecord("ABCDE", T0, { a: player("ann"), b: player("bob") }).match });
    t.pass(AUTOCHESS.introSeconds * 1000);
    expect(t.last("a")).toMatchObject({ phase: "buy", round: 1, endsAt: t.now() + BUY });
    expect(buyOne(t, "a")).not.toBeNull();
  });

  it("goes on until a side has no HP left, then keeps the result and closes keepMinutes later", () => {
    const t = buying(4);
    for (let round = 1; !t.room.r.end; round++) {
      for (const s of ["a", "b"] as const) t.send(s, { t: "reroll", round, done: 0 });
      toFight(t);
      fightOver(t, t.view("a").color);
      if (!t.room.r.end) t.pass(AUTOCHESS_PVP.resultSeconds * 1000);
      expect(round).toBeLessThan(12);
    }
    expect(t.last("a")).toMatchObject({ phase: "over", end: { winner: "you", why: "hp" }, them: { hp: 0 } });
    expect(t.last("b")).toMatchObject({ phase: "over", end: { winner: "them", why: "hp" }, outcome: { next: null } });
    expect(t.room.nextAlarm).toBe(t.room.r.end!.at + AUTOCHESS_PVP.keepMinutes * 60_000);
  });

  it("the survivors, cash-ins and stars pay each side its own refund", () => {
    const t = buying(9);
    t.room.r.round!.a.army = { ...t.room.r.round!.a.army, board: { a2: "r", b2: "n" }, stars: { b2: 3 } };
    toFight(t);
    const fen = "4k3/8/8/8/8/8/RN6/4K3 w - - 0 1";
    fightOver(t, "w", { fen, cashIns: { w: 0, b: 1 } });
    const paid = AUTOCHESS.prices.r + AUTOCHESS.prices.n + 2 * AUTOCHESS.starUpCost;
    const refund = { survivors: Math.round(paid * AUTOCHESS.survivorRefund) };
    expect(t.last("a").outcome!.result.refund).toEqual({ you: refund, bot: { survivors: 0, cashIns: AUTOCHESS.cashInGold } });
    expect(t.last("b").outcome!.result.refund.you).toEqual({ survivors: 0, cashIns: AUTOCHESS.cashInGold });
    expect(t.last("a").outcome!.result.damage).toBe(damageFor(1, 2));
  });
});

describe("buying", () => {
  it("a bought piece lands on its square for its price; the same tap sent twice buys once", () => {
    const t = buying();
    const before = t.view("a");
    const offer = before.you!.shop.slots[0]!;
    const tap: AcClientMessage = { t: "buy", round: 1, slot: 0, ...offer };
    t.send("a", tap);
    expect(t.last("a").you).toMatchObject({ gold: before.you!.gold - AUTOCHESS.prices[offer.kind], army: { board: { [offer.square]: offer.kind } } });
    t.send("a", tap);
    expect(t.inbox.a.at(-1)).toMatchObject({ t: "state", no: true });
    expect(Object.keys(t.view("a").you!.army.board)).toEqual([offer.square]);
  });

  it("nothing is taken in the lock (a tap just before it still counts), in another round, or in another step", () => {
    const t = buying();
    const lock = (AUTOCHESS.buySeconds - AUTOCHESS.lockSeconds) * 1000;
    t.pass(lock + AUTOCHESS_PVP.graceMs - 1);
    expect(buyOne(t, "a")).toBeTruthy();
    const gold = t.view("a").you!.gold;
    t.pass(1);
    buyOne(t, "a");
    t.send("a", { t: "xp", round: 1, level: 4, xp: t.view("a").you!.xp });
    t.send("a", { t: "reroll", round: 1, done: 0 });
    expect(t.view("a").you).toMatchObject({ gold, shop: { rerolls: 0 } });
    const u = buying();
    u.send("a", { t: "xp", round: 2, level: 4, xp: u.view("a").you!.xp });
    u.send("a", { t: "next", round: 1 });
    expect(u.view("a")).toMatchObject({ you: { gold: AUTOCHESS.income.first }, ready: { you: false } });
  });

  it("holds an offer, places it, sells from the board and the bench, rerolls and buys XP, each for its price", () => {
    const t = buying(2);
    t.room.r.match.you.gold = 50;
    const at = () => t.view("a").you!;
    const [first] = at().shop.slots;
    t.send("a", { t: "hold", round: 1, slot: 0, ...first! });
    expect(at().army.bench).toEqual([first]);
    expect(t.view("b").them!.bench).toEqual([first]);
    const gold = at().gold;
    expect(gold).toBe(50 - AUTOCHESS.prices[first!.kind]);
    t.send("a", { t: "place", round: 1, index: 0, ...first! });
    expect(at().army).toMatchObject({ bench: [], board: { [first!.square]: first!.kind } });
    t.send("a", { t: "sell", round: 1, ...first! });
    expect(at().army.board).toEqual({});
    const sold = at().gold;
    t.send("a", { t: "reroll", round: 1, done: 0 });
    t.send("a", { t: "reroll", round: 1, done: 0 });
    expect(at().shop.rerolls).toBe(1);
    t.send("a", { t: "reroll", round: 1, done: 1 });
    expect(at().gold).toBe(sold - 1);
    // (Buy XP sent twice buys once.)
    const { level, xp } = at();
    for (let i = 0; i < 2; i++) t.send("a", { t: "xp", round: 1, level, xp });
    expect(at()).toMatchObject({ gold: sold - 1 - AUTOCHESS.levels.buyXpCost, level: 5 });
    const next = at().shop.slots[1]!;
    t.send("a", { t: "hold", round: 1, slot: 1, ...next });
    t.send("a", { t: "sellHeld", round: 1, index: 0, ...next });
    expect(at().army.bench).toEqual([]);
  });

  it("refuses made-up messages and changes nothing", () => {
    const t = buying();
    const before = JSON.stringify(t.room.r);
    const bad = [
      { t: "buy", round: 1, slot: 0, kind: "q", square: "a1" },
      { t: "buy", round: 1, slot: "length", kind: "p", square: "a2" },
      { t: "buy", round: 1, slot: 99, kind: "p", square: "a2" },
      { t: "sell", round: 1, square: "constructor", kind: "p" },
      { t: "sell", round: 1, square: "a2", kind: "k" },
      { t: "place", round: 1, index: -1, kind: "p", square: "a2" },
      { t: "sellHeld", round: 1, index: null, kind: "p", square: "a2" },
      { t: "move", round: 1, from: "a2", to: "a3" },
      { t: "undo", round: 1, at: {} },
      { t: "reroll", round: 1 },
      { t: "gold", round: 1 },
      { t: "xp" },
    ];
    for (const m of bad) t.send("a", m as unknown as AcClientMessage);
    // (But that this player is there: any message for this round says so.)
    expect(t.room.r.acted).toEqual({ a: true });
    expect(JSON.stringify({ ...t.room.r, acted: {} })).toBe(before);
    expect(t.inbox.a.slice(-bad.length).every((m) => m.t === "state" && m.no)).toBe(true);
  });

  it("the two shops are rolled apart, and no message holds a seed", () => {
    let same = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const t = buying(seed);
      const kinds = (s: Seat) => t.view(s).you!.shop.slots.map((o) => o.kind + o.square[0]).join();
      if (kinds("a") === kinds("b")) same++;
      expect(JSON.stringify(t.inbox)).not.toMatch(/seed/i);
    }
    expect(same).toBeLessThan(3);
  });
});

describe("what the other side sees", () => {
  it("their placed pieces are circles until revealed, piece for piece, and never their gold, shop or a hidden kind", () => {
    const t = buying(3);
    for (const s of ["a", "b"] as const) while (buyOne(t, s));
    const a = t.view("a").you!.army.board;
    const placed = Object.keys(a).sort();
    expect(placed.length).toBeGreaterThan(1);
    expect(t.last("b").them!.circles!.slice().sort()).toEqual(placed);
    expect(t.last("a").you!.unseen!.slice().sort()).toEqual(placed);
    for (const at of revealTimes()) {
      t.pass(T0 + AUTOCHESS.introSeconds * 1000 + at * 1000 - t.now());
      for (const [me, foe] of [["a", "b"], ["b", "a"]] as const) {
        const seen = t.last(me).them!;
        const theirs = t.view(foe).you!;
        expect(Object.keys(seen).sort()).toEqual(["bench", "circles", "hp", "king", "level", "revealed", "xp"]);
        expect([...seen.circles!, ...seen.revealed!.map((r) => r.square)].sort()).toEqual(Object.keys(theirs.army.board).sort());
        for (const r of seen.revealed!) expect(theirs.army.board[r.square]).toBe(r.kind);
        // (What they show me hidden is what I'm told they haven't seen.)
        expect(theirs.unseen!.slice().sort()).toEqual(seen.circles!.slice().sort());
      }
    }
    // One reveal a tick at most, a pair at a time: the two sides are never more than one apart.
    const [n, m] = [t.last("a").them!.revealed!.length, t.last("b").them!.revealed!.length];
    expect(n + m).toBeGreaterThan(0);
    expect(Math.abs(n - m)).toBeLessThanOrEqual(1);
  });

  it("each is sent their own streak and shop, in every step", () => {
    const t = buying(3);
    toFight(t);
    fightOver(t, "w");
    const check = () => {
      for (const [s, key] of [["a", "you"], ["b", "bot"]] as const) {
        const { wins, losses } = t.room.r.match[key];
        expect(t.view(s).you, `${s}, ${t.view(s).phase}`).toMatchObject({ wins, losses, shop: { slots: t.room.r.round![s].shop.slots } });
      }
    };
    expect([t.view("a").you!.wins, t.view("b").you!.wins, t.view("b").you!.losses]).toEqual([1, 0, 1]);
    check();
    t.pass(AUTOCHESS_PVP.resultSeconds * 1000);
    check();
    t.pass(BUY);
    expect(t.view("a").phase).toBe("move");
    check();
  });

  it("an unseen action of theirs (a reroll) sends the other nothing at all", () => {
    const t = buying();
    const n = t.inbox.b.length;
    t.send("a", { t: "reroll", round: 1, done: 0 });
    expect(t.inbox.b.length).toBe(n);
  });

  it("a finished game shows no more of the other side than it had: not later reveals, nor their moves of the move step", () => {
    const t = buying(3);
    for (const s of ["a", "b"] as const) while (buyOne(t, s));
    t.pass(1000);
    t.send("b", { t: "leave" });
    const hidden = t.last("a").them!.circles!;
    expect(hidden.length).toBeGreaterThan(1);
    t.pass(BUY);
    expect(t.view("a").them).toMatchObject({ circles: hidden, revealed: [] });

    const u = buying();
    const round = u.room.r.round!;
    round.b.army = { ...round.b.army, king: "h8", board: { b8: "n" }, stars: { b8: 2 } };
    round.a.army = { ...round.a.army, king: "h1" };
    u.pass(BUY);
    u.send("b", { t: "move", round: 1, from: "b8", to: starTargets(round.b.adj!, "b8")[0]! });
    expect(u.view("b").you!.moves).toHaveLength(1);
    u.send("b", { t: "leave" });
    expect(u.last("a").them!.army!.board).toEqual({ b8: "n" });
  });

  it("the armies open in the move step, but a move made in it stays hidden until the fight", () => {
    const t = buying();
    const round = t.room.r.round!;
    round.a.army = { ...round.a.army, king: "h1", board: { b1: "n" }, stars: { b1: 2 } };
    round.b.army = { ...round.b.army, king: "h8" };
    t.pass(BUY);
    expect(t.last("b").them!.army!.board).toEqual({ b1: "n" });
    expect(t.last("a").endsAt! - t.last("a").phaseAt).toBe((AUTOCHESS.moveBase + AUTOCHESS.movePerStar) * 1000);
    const [to] = starTargets(round.a.adj!, "b1");
    expect(adjustBlock(round.a.adj!, "b1", to!)).toBeNull();
    const n = t.inbox.b.length;
    t.send("a", { t: "move", round: 1, from: "b1", to: to! });
    expect(t.last("a").you).toMatchObject({ army: { board: { [to!]: "n" } }, moves: [{ from: "b1", to }] });
    expect(t.inbox.b.length).toBe(n);
    t.send("a", { t: "undo", round: 1, at: to! });
    expect(t.last("a").you!.army.board).toEqual({ b1: "n" });
    t.send("a", { t: "move", round: 1, from: "b1", to: to! });
    t.pass(t.view("a").endsAt! - t.now() + AUTOCHESS_PVP.graceMs);
    expect(t.last("b")).toMatchObject({ phase: "fight", them: { army: { board: { [to!]: "n" }, stars: { [to!]: 2 } } } });
    expect(t.last("a").fight).toEqual(t.last("b").fight);
  });
});

describe("every game ends", () => {
  /** Plays the round out, a draw unless `winner`, and on to the next. */
  const round = (t: ReturnType<typeof table>, winner: "w" | "b" | null = null) => {
    toFight(t);
    fightOver(t, winner);
    if (!t.room.r.end) t.pass(AUTOCHESS_PVP.resultSeconds * 1000);
  };

  it("someone who does nothing for idleRounds rounds in a row counts as gone; doing one thing starts the count again", () => {
    const t = buying();
    for (let n = 1; n <= AUTOCHESS_PVP.idleRounds + 2; n++) {
      expect(t.room.r.end).toBeNull();
      t.send("a", { t: "reroll", round: n, done: 0 });
      if (n === 2) t.send("b", { t: "reroll", round: n, done: 0 });
      round(t);
    }
    expect(t.last("a").end).toEqual({ winner: "you", why: "gone" });
  });

  it("nobody who is there loses as gone: a refused tap counts, and so does one that does nothing (here); one for another round doesn't", () => {
    for (const [msg, there] of [[{ t: "sell", square: "a1", kind: "p" }, true], [{ t: "here" }, true], [{ t: "here", late: true }, false]] as const) {
      const t = buying();
      for (let n = 1; n <= AUTOCHESS_PVP.idleRounds && !t.room.r.end; n++) {
        t.send("b", { t: "reroll", round: n, done: 0 });
        t.send("a", { ...msg, round: "late" in msg ? n - 1 : n } as AcClientMessage);
        round(t);
      }
      expect(t.room.r.end, JSON.stringify(msg)).toEqual(there ? null : { winner: "b", why: "gone", at: expect.any(Number) });
    }
  });

  it("a player who has done nothing is told for how many rounds, and only them, until they do anything", () => {
    const t = buying();
    const other = (n: number) => t.send("b", { t: "reroll", round: n, done: 0 });
    for (let n = 1; n < AUTOCHESS_PVP.idleRounds; n++) {
      expect(t.view("a").you!.idle).toBe(n > 1 ? n - 1 : undefined);
      other(n);
      round(t);
    }
    expect(t.last("a").you!.idle).toBe(AUTOCHESS_PVP.idleRounds - 1);
    expect(t.last("b").you!.idle).toBeUndefined();
    expect(JSON.stringify(t.last("b"))).not.toContain("idle");
    const sent = t.inbox.b.length;
    t.send("a", { t: "here", round: AUTOCHESS_PVP.idleRounds });
    expect(t.last("a").you!.idle).toBeUndefined();
    expect(t.inbox.b.length).toBe(sent);
    expect(t.inbox.a.at(-1)).not.toHaveProperty("no");
    // (And with nothing to warn of, it is answered with nothing.)
    const mine = t.inbox.a.length;
    t.send("a", { t: "here", round: AUTOCHESS_PVP.idleRounds });
    expect(t.inbox.a.length).toBe(mine);
    other(AUTOCHESS_PVP.idleRounds);
    round(t);
    expect(t.room.r.end).toBeNull();
    expect(t.last("a").you!.idle).toBeUndefined();
  });

  it("two people who do nothing: nobody wins", () => {
    const t = buying();
    for (let n = 1; n <= AUTOCHESS_PVP.idleRounds; n++) round(t);
    expect(t.last("a")).toMatchObject({ phase: "over", round: AUTOCHESS_PVP.idleRounds, end: { winner: null, why: "both_gone" } });
  });

  it("the last round: more HP wins, the same HP is a tie, and the round's result still shows", () => {
    for (const lead of [false, true]) {
      const t = buying();
      for (let n = 1; !t.room.r.end; n++) {
        for (const s of ["a", "b"] as const) t.send(s, { t: "reroll", round: n, done: 0 });
        round(t, lead && n === 2 ? t.view("b").color : null);
        expect(n).toBeLessThanOrEqual(AUTOCHESS_PVP.maxRounds);
      }
      expect(t.last("a")).toMatchObject({ phase: "over", round: AUTOCHESS_PVP.maxRounds, end: { winner: lead ? "them" : null, why: "rounds" }, outcome: { next: null } });
    }
  });
});

describe("leaving and dropping", () => {
  it("one who never opens it: called off, nobody wins", () => {
    const t = table();
    t.come("a");
    t.pass(AUTOCHESS_PVP.joinSeconds * 1000);
    expect(t.last("a")).toMatchObject({ phase: "over", end: { winner: null, why: "noshow" } });
  });

  it("Leave loses at once", () => {
    const t = buying();
    t.send("a", { t: "leave" });
    expect(t.last("b").end).toEqual({ winner: "you", why: "left" });
    expect(t.last("a").end).toEqual({ winner: "them", why: "left" });
  });

  it("a dropped player comes back to the same game; the game went on, and the other saw them gone", () => {
    const t = buying();
    const offer = buyOne(t, "a")!;
    t.go("a");
    expect(t.last("b").themGoneUntil).toBe(t.now() + GONE);
    t.pass(GONE - 1000);
    expect(t.room.r.end).toBeNull();
    t.come("a");
    expect(t.last("b").themGoneUntil).toBeNull();
    expect(t.last("a")).toMatchObject({ phase: "fight", round: 1, you: { army: { board: { [offer.square]: offer.kind } } } });
  });

  it("gone for goneSeconds loses; both gone, nobody wins", () => {
    const t = buying();
    t.go("a");
    t.pass(GONE);
    expect(t.last("b").end).toEqual({ winner: "you", why: "gone" });
    const u = buying();
    u.go("a");
    u.pass(5000);
    u.go("b");
    u.pass(GONE);
    expect(u.view("a").end).toEqual({ winner: null, why: "both_gone" });
  });
});

describe("the meeting's chat", () => {
  it("a line reaches both, within the chat's limits, and only in the meeting", () => {
    const t = table();
    t.come("a");
    t.come("b");
    t.send("a", { t: "say", line: 1 });
    expect(t.inbox.b.at(-1)).toEqual({ t: "said", from: "them", line: 1 });
    expect(t.inbox.a.at(-1)).toEqual({ t: "said", from: "you", line: 1 });
    t.send("a", { t: "say", line: 0 });
    expect(t.inbox.a.at(-1)).toMatchObject({ t: "sayNo", reason: "gap" });
    t.send("b", { t: "say", line: 99 });
    t.pass(AUTOCHESS.introSeconds * 1000);
    t.send("b", { t: "say", line: 0 });
    expect(t.inbox.a.filter((m) => m.t === "said")).toHaveLength(1);
  });
});

it("a fight's watching time counts the pause for each pawn that cashes in", async () => {
  const { workOutFight } = await import("../src/autochess-fight.ts");
  // (White's one legal move is the pawn's last.)
  const fen = "8/P7/8/8/8/6k1/7p/7K w - - 0 1";
  const [plain, slow] = [(await workOutFight(fen, AUTOCHESS))!, (await workOutFight(fen, { ...AUTOCHESS, cashInMs: AUTOCHESS.cashInMs + 1000 }))!];
  expect(plain.result.cashIns.w).toBe(1);
  expect(slow.ms - plain.ms).toBe(1000);
}, 30_000);

it("a player's app replaying the moves by the shared fight ends where the server's did", async () => {
  const { workOutFight } = await import("../src/autochess-fight.ts");
  const fen = "4k3/pp6/8/8/8/8/1N6/R3K3 w - - 0 1";
  const heard: number[] = [];
  const one = (await workOutFight(fen, AUTOCHESS, { onMoves: (m) => heard.push(m.length) }))!;
  const two = (await workOutFight(fen, AUTOCHESS))!;
  expect(two).toEqual(one);
  expect(one.ms).toBeGreaterThanOrEqual(one.result.moves.length * AUTOCHESS.fightFastMoveMs);
  expect(heard).toEqual([...heard.keys()].map((i) => 4 * (i + 1)));
  let i = 0;
  const shown = await playFight(fen, { pick: async () => one.result.moves[i++] ?? null, wait: async () => {}, rng: () => 0 });
  expect(shown!.moves.slice(0, one.result.moves.length)).toEqual(one.result.moves.slice(0, shown!.moves.length));
}, 30_000);
