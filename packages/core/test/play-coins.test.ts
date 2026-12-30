import { describe, expect, it } from "vitest";
import { PLAY_COINS, SOLO_PAY, XP } from "../src/settings.ts";
import { COIN_NONE_LINES, SOLO_COIN_LINES, bonusEarnedAt, bonusFor, bonusMax, bonusPaidAt, bonusStep, coinParts, coinStripView, gameCoins, playCoinsFor, readPlayCoins, soloCoinInfo, splitBonus, type CoinDay, type CoinPart, type PlayCoins, type SoloPay } from "../src/play-coins.ts";
import { XP_NONE_LINES, gameXp, type XpFacts, type XpGrant, type XpNone } from "../src/xp.ts";

const min = 60_000;
const fresh: CoinDay = { play: 0, bonus: 0 };
/** A counted game of `m` minutes (the server's facts), and its XP. */
const facts = (m: number, f: Partial<XpFacts> = {}): XpFacts => ({ ms: m * min, moves: XP.minMoves, won: false, ...f });
const xp = (m: number, f: Partial<XpFacts> = {}) => gameXp(facts(m, f));

describe("play coins (PLAY_COINS, Nov 25; the payments design's section 6)", () => {
  it("the settings are the design's block", () => {
    expect(PLAY_COINS.perMinute).toBe(1.8);
    expect(PLAY_COINS.perDay).toBe(300);
    expect(PLAY_COINS.bonus).toEqual({ win: 15, draw: 5, crowdTop3: 10, squads: { 1: 40, 2: 25, 3: 15, 5: 5 } });
    expect(PLAY_COINS.bonusSteps).toEqual([
      { upTo: 150, rate: 1 },
      { upTo: 350, rate: 0.5 },
      { upTo: 550, rate: 0.25 },
    ]);
    // (600 a day at most: 300 play coins and 300 bonus.)
    expect(PLAY_COINS.perDay + bonusMax()).toBe(600);
  });

  it("play coins: 1.8 of XP's minutes, rounded, at least 1 online; XP's 30-minute cap applies", () => {
    expect(gameCoins({ xp: xp(15) }, fresh)).toMatchObject({ play: 27, bonus: 0, parts: [], step: null, today: { play: 27, bonus: 0 } });
    expect(gameCoins({ xp: xp(30) }, fresh).play).toBe(54);
    expect(gameCoins({ xp: xp(95) }, fresh).play).toBe(54);
    expect(gameCoins({ xp: xp(1) }, fresh).play).toBe(2);
    // (A counted game under a minute: XP's minutes are 0, the online minimum pays 1.)
    expect(gameCoins({ xp: xp(0.5) }, fresh).play).toBe(1);
    expect(playCoinsFor(7)).toBe(13);
  });

  it("the same eligibility as XP's minutes: under 10 moves, a leaver, a test game, a guest or a banned account pay nothing; nor a player fair play holds", () => {
    expect(gameCoins({ xp: xp(15, { moves: XP.minMoves - 1 }) }, fresh)).toMatchObject({ play: 0, bonus: 0, none: "short" });
    expect(gameCoins({ xp: xp(15, { moves: 3, resigned: true }) }, fresh).none).toBe("resigned");
    expect(gameCoins({ xp: xp(15, { abandoned: true, won: true }), result: { won: true } }, fresh)).toMatchObject({ play: 0, bonus: 0, none: "left" });
    expect(gameCoins({ xp: xp(15, { test: true }) }, fresh).none).toBe("test");
    expect(gameCoins({ xp: xp(15, { guest: true }) }, fresh).none).toBe("guest");
    expect(gameCoins({ xp: xp(15, { banned: true }) }, fresh).none).toBe("banned");
    // (Cut from a 50 v 50, Dec 30: its coins as its XP.)
    expect(gameCoins({ xp: xp(8, { moves: 6, cutTurns: 6 }) }, fresh).play).toBeGreaterThan(0);
    expect(gameCoins({ xp: xp(8, { moves: 2, cutTurns: 5 }) }, fresh).none).toBe("missed");
    expect([COIN_NONE_LINES.missed, COIN_NONE_LINES.few]).toEqual(["No coins: you missed most of your turns.", "No coins: under 10 moves."]);
    const held = gameCoins({ xp: xp(15, { won: true }), held: true, result: { won: true } }, { play: 40, bonus: 20 });
    expect(held).toEqual({ play: 0, bonus: 0, parts: [], step: null, today: { play: 40, bonus: 20 }, none: "held" });
  });

  it("a game whose pay rests on one device's word (SOLO_PAY, Dec 5: up to 30 coins a day): every kind the same, by the solo rule (no bonus, no minimum of 1), from one allowance apart from the day's 300; XP's reason and fair play's hold first; kept as stored", () => {
    expect(SOLO_PAY.coinsPerDay).toBe(30);
    for (const kind of ["device", "party", "alone", "room", "tower"] as const) {
      // (30 minutes and a win: 54 by the minutes, held to the day's 30; no win bonus; the day's play and bonus untouched.)
      expect(gameCoins({ xp: xp(30, { won: true }), solo: true, paidMinutes: 30, soloPay: kind, result: { won: true } }, { play: 40, bonus: 15 })).toEqual({
        play: 30,
        bonus: 0,
        parts: [],
        step: null,
        today: { play: 40, bonus: 15, solo: 30 },
        soloPay: kind,
      });
      // (What's left of the day's 30, then none.)
      expect(gameCoins({ xp: xp(10), soloPay: kind }, { play: 0, bonus: 0, solo: 20 })).toMatchObject({ play: 10, today: { solo: 30 }, soloPay: kind });
      expect(gameCoins({ xp: xp(10), soloPay: kind }, { play: 0, bonus: 0, solo: 30 })).toEqual({ play: 0, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0, solo: 30 }, soloPay: kind });
      const stored = readPlayCoins(JSON.stringify(gameCoins({ xp: xp(5), soloPay: kind }, fresh)));
      expect(stored).toEqual({ play: 9, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0, solo: 9 }, soloPay: kind });
      // (0 turns it off: none, the kind the reason, as from Dec 3.)
      expect(gameCoins({ xp: xp(30), soloPay: kind }, fresh, PLAY_COINS, { coinsPerDay: 0 })).toEqual({ play: 0, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0, solo: 0 }, none: kind });
    }
    // (The solo rule: the minutes XP paid, under a minute none.)
    expect(gameCoins({ xp: xp(20), solo: true, paidMinutes: 4, soloPay: "device" }, fresh).play).toBe(7);
    expect(gameCoins({ xp: xp(0.5), soloPay: "party" }, fresh).play).toBe(0);
    expect(gameCoins({ xp: xp(15, { moves: 3 }), soloPay: "device" }, fresh).none).toBe("short");
    expect(gameCoins({ xp: xp(15), soloPay: "device", held: true }, fresh).none).toBe("held");
    // (A row from Dec 3 to 5 reads as it was.)
    expect(readPlayCoins(JSON.stringify({ play: 0, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0 }, none: "device" }))?.none).toBe("device");
    expect([COIN_NONE_LINES.device, COIN_NONE_LINES.party, COIN_NONE_LINES.alone, COIN_NONE_LINES.room, COIN_NONE_LINES.tower]).toEqual(["Games on your device don't earn coins.", "Boss battles with friends don't earn coins.", "Boss raids on your own don't earn coins.", "This boss fight doesn't earn coins.", "Battle Tower floors don't earn coins."]);
  });

  it("the day's 300 play coins: a game past it pays what's left, then none; the bonus still pays past it", () => {
    expect(gameCoins({ xp: xp(30) }, { play: 280, bonus: 0 }).play).toBe(20);
    expect(gameCoins({ xp: xp(30), result: { won: true } }, { play: 300, bonus: 0 })).toMatchObject({ play: 0, bonus: 15, today: { play: 300, bonus: 15 } });
    expect(gameCoins({ xp: xp(30) }, { play: 320, bonus: 0 }).play).toBe(0);
  });

  it("the bonus: a win 15, a ranked draw 5, 50 v 50 top 3 +10, Squads 40/25/15/5 (Squads' 1st is its placement, never a win too)", () => {
    expect(gameCoins({ xp: xp(15, { won: true }), result: { won: true } }, fresh)).toMatchObject({ play: 27, bonus: 15, parts: [{ label: "Win", coins: 15 }], step: 0 });
    expect(gameCoins({ xp: xp(15), result: { draw: true } }, fresh)).toMatchObject({ bonus: 5, parts: [{ label: "Draw", coins: 5 }] });
    expect(gameCoins({ xp: xp(15, { won: true }), result: { won: true, crowdTop: true } }, fresh)).toMatchObject({
      bonus: 25,
      parts: [
        { label: "Win", coins: 15 },
        { label: "Top 3", coins: 10 },
      ],
    });
    expect(gameCoins({ xp: xp(15), result: { crowdTop: true } }, fresh).bonus).toBe(10);
    expect(gameCoins({ xp: xp(30, { won: true }), result: { won: true, squads: 1 } }, fresh)).toMatchObject({ play: 54, bonus: 40, parts: [{ label: "1st place", coins: 40 }] });
    expect(gameCoins({ xp: xp(30), result: { squads: 2 } }, fresh).bonus).toBe(25);
    expect(gameCoins({ xp: xp(30), result: { squads: 3 } }, fresh).bonus).toBe(15);
    expect(gameCoins({ xp: xp(30), result: { squads: 5 } }, fresh).bonus).toBe(5);
    // (A loss: play coins only.)
    expect(gameCoins({ xp: xp(15), result: {} }, fresh)).toMatchObject({ play: 27, bonus: 0, step: null });
  });

  it("the design's examples: a 15-minute ranked win 42, a loss 27; a 30-minute Squads lobby 1st 94, last 59", () => {
    const total = (c: { play: number; bonus: number }) => c.play + c.bonus;
    expect(total(gameCoins({ xp: xp(15, { won: true }), result: { won: true } }, fresh))).toBe(42);
    expect(total(gameCoins({ xp: xp(15), result: {} }, fresh))).toBe(27);
    expect(total(gameCoins({ xp: xp(30, { won: true }), result: { won: true, squads: 1 } }, fresh))).toBe(94);
    expect(total(gameCoins({ xp: xp(30), result: { squads: 5 } }, fresh))).toBe(59);
  });

  it("solo: only the minutes XP paid under its daily solo cap, no minimum, no bonus (the device's word)", () => {
    expect(gameCoins({ xp: xp(15, { won: true }), solo: true, result: { won: true } }, fresh)).toMatchObject({ play: 27, bonus: 0, parts: [], step: null });
    // (XP's solo cap left 4 of the game's 15 minutes.)
    expect(gameCoins({ xp: xp(15), solo: true, paidMinutes: 4 }, fresh).play).toBe(7);
    expect(gameCoins({ xp: xp(15), solo: true, paidMinutes: 0 }, fresh).play).toBe(0);
    expect(gameCoins({ xp: xp(0.5), solo: true }, fresh).play).toBe(0);
    // (So solo never pays more than XP's 120 minutes a day: 216.)
    expect(playCoinsFor(XP.soloMinutesPerDay, true)).toBe(216);
    expect(coinParts({ won: true, crowdTop: true }, true)).toEqual([]);
  });

  it("diminishing steps: the first 150 in full, the next 200 at half, the next 200 at a quarter, none past: a win pays 15, then 8, then 4, then 0", () => {
    const win = (bonus: number) => gameCoins({ xp: xp(15, { won: true }), result: { won: true } }, { play: 300, bonus });
    expect(win(0)).toMatchObject({ bonus: 15, step: 0 });
    expect(win(150)).toMatchObject({ bonus: 8, step: 1 });
    expect(win(250)).toMatchObject({ bonus: 4, step: 2 });
    expect(win(300)).toMatchObject({ bonus: 0, step: 3, today: { play: 300, bonus: 300 } });
    // (A game across a step's line: its part in each step at that step's rate.)
    expect(win(140)).toMatchObject({ bonus: 13, step: 0 });
    expect(bonusPaidAt(150)).toBe(150);
    expect(bonusPaidAt(350)).toBe(250);
    expect(bonusPaidAt(550)).toBe(300);
    expect(bonusPaidAt(9_999)).toBe(300);
    expect(bonusEarnedAt(250)).toBe(350);
    expect(bonusEarnedAt(300)).toBe(Infinity);
    expect(bonusStep(149)).toBe(0);
    expect(bonusStep(150)).toBe(1);
    expect(bonusStep(299)).toBe(2);
  });

  it("the day's ceiling: 40+ wins in a day pay 300 bonus and 300 play coins, never more (600 a day)", () => {
    let day: CoinDay = fresh;
    let paid = 0;
    for (let i = 0; i < 80; i++) {
      const c = gameCoins({ xp: xp(30, { won: true }), result: { won: true, crowdTop: true } }, day);
      paid += c.play + c.bonus;
      day = c.today;
    }
    expect(day).toEqual({ play: 300, bonus: 300 });
    expect(paid).toBe(600);
  });

  it("a game's share is its bonus at the steps' rates from where the day stands, within half a coin; the rounding isn't carried, so a day can run a few coins off the exact curve, never past 300", () => {
    const wins = Array<number>(45).fill(15);
    const draws = Array<number>(120).fill(5);
    const mixed = [5, 5, 5, 5, 5, 40, 25, 5, 10, 15, 5, 5, 5, 5, 25, ...Array<number[]>(30).fill([15, 10, 5]).flat()];
    const runs = [wins, draws, mixed, Array<number>(40).fill(40), Array<number>(45).fill(25)].map((seq) => {
      let p = 0;
      let e = 0;
      let ahead = 0;
      let full = 0;
      for (const [i, b] of seq.entries()) {
        const got = bonusFor(p, b);
        // (Its share: the steps' value from the paid total's place on the curve, rounded: within half a coin, never past the bonus.)
        if (p < 300) expect(Math.abs(got - (bonusPaidAt(bonusEarnedAt(p) + b) - p))).toBeLessThanOrEqual(0.5);
        expect(got).toBeGreaterThanOrEqual(0);
        expect(got).toBeLessThanOrEqual(b);
        p += got;
        e += b;
        ahead = Math.max(ahead, p - bonusPaidAt(e));
        expect(p).toBeLessThanOrEqual(300);
        if (p === 300 && !full) full = i + 1;
      }
      expect(p).toBe(300);
      return { full, ahead };
    });
    // (Only wins: 15, 8 for each 7.5, 4 for each 3.75: the 300 at the 35th win, where the exact curve (550 earned) takes 37; 6.25 ahead
    // at most. Only draws: 3 for each 2.5, 1 for each 1.25: up to 16.5 ahead midway, and the 300 at the 113th, the curve's 110th.)
    expect(runs[0]).toEqual({ full: 35, ahead: 6.25 });
    expect(runs[1]).toEqual({ full: 113, ahead: 16.5 });
    expect(bonusFor(0, 0)).toBe(0);
    expect(bonusFor(-5, 15)).toBe(15);
  });

  it("stored and read back (the result row's JSON); anything unreadable reads as none", () => {
    const c = gameCoins({ xp: xp(15, { won: true }), result: { won: true, crowdTop: true } }, { play: 290, bonus: 150 });
    expect(readPlayCoins(JSON.stringify(c))).toEqual(c);
    const none = gameCoins({ xp: xp(15), held: true }, fresh);
    expect(readPlayCoins(JSON.stringify(none))).toEqual(none);
    expect(readPlayCoins("{bad")).toBeUndefined();
    expect(readPlayCoins(null)).toBeUndefined();
    expect(readPlayCoins({ play: -3, bonus: 1.5, none: "nope" })).toEqual({ play: 0, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0 } });
  });
});

describe("the end screen's coin strip (Nov 25): its view of a game's grant", () => {
  const grant = (coins?: PlayCoins, none?: XpNone): XpGrant => ({ before: 0, after: 100, levelBefore: 1, levelAfter: 1, parts: [], ...(none ? { none } : {}), ...(coins ? { coins } : {}) });
  const pc = (play: number, bonus: number, parts: CoinPart[], todayPlay: number, step: number | null = parts.length ? 0 : null): PlayCoins => ({ play, bonus, parts, step, today: { play: todayPlay, bonus } });

  it("play coins first (never the minutes), then the bonus parts; the day's play; the total", () => {
    const v = coinStripView(grant(pc(27, 25, [{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], 186)));
    expect(v).toEqual({ total: 52, parts: [{ label: "Play", coins: 27 }, { label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], today: "PLAY TODAY 186/300", why: null });
    expect(v.parts.some((p) => /min/.test(p.label))).toBe(false);
  });

  it("the day's play coins full: '300/300 · FULL', the bonus still paid", () => {
    const v = coinStripView(grant(pc(0, 25, [{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], 300)));
    expect(v.today).toBe("PLAY TODAY 300/300 · FULL");
    expect(v.parts).toEqual([{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }]);
    expect(v.total).toBe(25);
    // (Nothing at all: greyed, with why.)
    expect(coinStripView(grant(pc(0, 0, [], 300))).why).toBe("No coins: today's 300 play coins are earned.");
  });

  it("a bonus the day's steps cut: split over its parts by their shares, adding up to what was paid", () => {
    expect(splitBonus([{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], 13)).toEqual([{ label: "Win", coins: 8 }, { label: "Top 3", coins: 5 }]);
    expect(splitBonus([{ label: "Win", coins: 15 }], 4)).toEqual([{ label: "Win", coins: 4 }]);
    expect(splitBonus([{ label: "Win", coins: 15 }], 0)).toEqual([]);
    for (let paid = 0; paid <= 25; paid++) expect(splitBonus([{ label: "Win", coins: 15 }, { label: "Top 3", coins: 10 }], paid).reduce((n, p) => n + p.coins, 0)).toBe(paid);
  });

  it("the strip for a game on one device's word (Eric, Dec 5): its coins and what such games earn, or the line that the day's are earned, or (switched off) that they don't earn coins; each with the (i) and its pop-up's words", () => {
    const sp = (play: number, solo: number, kind: SoloPay = "device"): PlayCoins => ({ play, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0, solo }, soloPay: kind });
    const dev = { kind: "device", pays: true };
    expect(coinStripView(grant(sp(18, 18)))).toEqual({ total: 18, parts: [], today: "", why: null, line: "Solo games earn up to 30 coins a day.", info: dev });
    expect(coinStripView(grant(sp(0, 30)))).toEqual({ total: 0, parts: [], today: "", why: "You've earned today's 30 coins from solo games.", info: dev });
    // (Under a counted minute, the day not full: a whole sentence, and no (i), as the allowance isn't why.)
    expect(coinStripView(grant(sp(0, 0)))).toEqual({ total: 0, parts: [], today: "", why: "This game was too short to earn coins." });
    expect(coinStripView(grant(sp(9, 9, "party")))).toMatchObject({ line: "Boss battles with friends earn up to 30 coins a day.", info: { kind: "party", pays: true } });
    expect(coinStripView(grant(sp(0, 30, "alone"))).why).toBe("You've earned today's 30 coins, shared with solo games.");
    // (A kind as the reason, a row saved Dec 3 to 5 or the allowance off: its card in the "don't earn coins" form, as its line.)
    expect(coinStripView(grant({ ...pc(0, 0, [], 40), none: "room" }))).toMatchObject({ why: COIN_NONE_LINES.room, info: { kind: "room", pays: false } });
    expect(coinStripView(grant({ ...pc(0, 0, [], 40), none: "device" }))).toMatchObject({ why: COIN_NONE_LINES.device, info: { kind: "device", pays: false } });
    // (XP's limit took the game's minutes: its own line, no (i).)
    expect(coinStripView(grant({ ...sp(0, 0), none: "limit" }))).toEqual({ total: 0, parts: [], today: "PLAY TODAY 0/300", why: COIN_NONE_LINES.limit });
    // (Two lines of the strip at most: the phone's narrowest takes about 30 of the line's letters a line, the why's 36.)
    for (const l of Object.values(SOLO_COIN_LINES)) {
      expect(l.earn.length, l.earn).toBeLessThanOrEqual(56);
      expect(l.full.length, l.full).toBeLessThanOrEqual(56);
    }
    expect(soloCoinInfo("device")).toEqual({
      title: "Coins from solo games",
      body: "Coins can also be bought with real money, and we can't check a game played only on your device, so solo games pay just a few coins a day.",
    });
    expect(soloCoinInfo("party").body).toBe(
      "Coins can also be bought with real money, and we can't check a boss whose moves come from one player's device, so games like this and solo games share up to 30 coins a day.",
    );
    expect(soloCoinInfo("device", { coinsPerDay: 0 }).body).toMatch(/so solo games don't earn coins\.$/);
  });

  it("the game that uses up the day's 30 (Eric, Dec 5: \"after that, it can just say you've reached your maximum\"): its coins with the 'earned' line in the same place", () => {
    const sp = (play: number, solo: number, kind: SoloPay = "device"): PlayCoins => ({ play, bonus: 0, parts: [], step: null, today: { play: 0, bonus: 0, solo }, soloPay: kind });
    expect(coinStripView(grant(sp(8, 30)))).toEqual({ total: 8, parts: [], today: "", why: null, line: "You've earned today's 30 coins from solo games.", info: { kind: "device", pays: true } });
    expect(coinStripView(grant(sp(8, 30, "tower"))).line).toBe("You've earned today's 30 coins, shared with solo games.");
    // (One short of it: still what such games earn.)
    expect(coinStripView(grant(sp(8, 29))).line).toBe("Solo games earn up to 30 coins a day.");
  });

  it("no coins: why, in the strip's words (the grant's reason, the coins' own, or the screen's XP line)", () => {
    expect(coinStripView(grant(pc(0, 0, [], 40), "short")).why).toBe(`No coins: under ${XP.minMoves} moves.`);
    expect(coinStripView(grant({ ...pc(0, 0, [], 40), none: "held" })).why).toBe(COIN_NONE_LINES.held);
    expect(coinStripView(grant(undefined, "guest")).why).toBe("Sign in to earn coins.");
    expect(coinStripView(null, XP_NONE_LINES.test).why).toBe("No coins: test game.");
    expect(coinStripView(null, "No XP for this game.").why).toBe("No coins for this game.");
    // (A grant from before coins.)
    expect(coinStripView(grant()).why).toBe("No coins for this game.");
    for (const line of Object.values(COIN_NONE_LINES)) expect(line.length, line).toBeLessThanOrEqual(44);
  });
});
