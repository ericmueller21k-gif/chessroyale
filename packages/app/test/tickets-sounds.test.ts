import { describe, expect, it } from "vitest";
import { TICKET_STACK } from "@chessroyale/core";
import { makeBossSound } from "../src/characters/boss-sounds.ts";
import { clawSound } from "../src/claw/sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import { TICKET_SOUNDS, ticketSound } from "../src/tickets-sounds.ts";

// The Battle Tower's ticket sounds (Dec 7): a buy at the seal's counter, and a pile's riffle on the result screen, the ticket twin of the
// coins' clink (the claw machine's coin), at its loudness.

const RATE = 44100;
const level = (s: Float32Array) => {
  let peak = 0;
  let sum = 0;
  let lastLoud = 0;
  s.forEach((v, i) => {
    peak = Math.max(peak, Math.abs(v));
    sum += v * v;
    if (Math.abs(v) > 0.01) lastLoud = i;
  });
  return { peak, db: 10 * Math.log10(sum / s.length), sounds: lastLoud / RATE };
};

describe("the ticket sounds (Dec 7)", () => {
  it("each is finite, the same every time, audible, under a move's peak, at the coins' clink's loudness, and made by the sound worker's table", () => {
    const coin = level(clawSound("coin", RATE));
    for (const name of TICKET_SOUNDS) {
      const s = ticketSound(name, RATE);
      for (const v of s) expect(Number.isFinite(v)).toBe(true);
      const m = level(s);
      expect(m.peak, `${name} audible`).toBeGreaterThan(0.1);
      expect(m.peak, `${name} under a move's peak`).toBeLessThan(MOVE_PEAK);
      expect(m.db, `${name} under a move's loudness`).toBeLessThan(MOVE_MEAN_DB);
      expect(Math.abs(m.db - coin.db), `${name} as loud as the coins' clink`).toBeLessThan(1);
      expect(makeBossSound(["tickets", name], RATE)).toEqual(s);
    }
  });

  it("the riffle lasts as long as a pile takes to land, one flick a ticket", () => {
    const m = level(ticketSound("riffle", RATE));
    const pile = (TICKET_STACK.pile * TICKET_STACK.gapMs) / 1000;
    expect(m.sounds).toBeGreaterThan(pile - 0.05);
    expect(m.sounds).toBeLessThan(pile + 0.15);
  });
});
