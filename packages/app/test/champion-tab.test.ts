import { describe, expect, it } from "vitest";
import { CHROMAS } from "@chessroyale/core";
import { CHAMPIONS } from "../src/characters/champions.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../src/characters/champion-voices.ts";
import { beatAt, clipOf, MOVES, msOf } from "../src/champion-tab/moves.ts";
import { championOdds, colorOdds, ON_SHOW } from "../src/champion-tab/odds.ts";

/** The shop's Champions tab (Eric, Dec 21): its odds, and each move of the preview, from the champions' own lists and animations. */
describe("the odds shown", () => {
  it("every champion but the God King, each as likely, the classics first", () => {
    expect([...ON_SHOW].sort()).toEqual(Object.keys(CHAMPIONS).filter((id) => id !== DEFAULT_CHAMPION).sort());
    const lines = ON_SHOW.map((id) => CHAMPION_VOICES[id].line);
    expect(lines).toEqual([...lines].sort());
    expect(championOdds()).toEqual(ON_SHOW.map((id) => ({ name: CHAMPION_VOICES[id].title, odds: `1 in ${ON_SHOW.length}` })));
  });
  it("every color, its weight's share, 100% in all", () => {
    expect(colorOdds().map((c) => c.name)).toEqual(CHROMAS.map((c) => c.name));
    const all = CHROMAS.reduce((t, c) => t + c.weight, 0);
    colorOdds().forEach((c, i) => expect(parseFloat(c.odds)).toBeCloseTo((100 * CHROMAS[i]!.weight) / all, 2));
    expect(colorOdds().reduce((t, c) => t + parseFloat(c.odds), 0)).toBeCloseTo(100, 5);
  });
});

for (const id of ON_SHOW)
  describe(`${CHAMPION_VOICES[id].title}'s moves`, () => {
    const { ch } = CHAMPIONS[id];
    const clips = Object.fromEntries(MOVES.map((m) => [m.id, clipOf(ch, m.id)]));
    it("each has its frames and its sounds, in order and inside it, and ends standing, but for the fall", () => {
      for (const { id: m } of MOVES) {
        const c = clips[m]!;
        expect(c.ms, m).toBe(msOf(c.beats));
        expect(c.ms, m).toBeGreaterThan(700);
        expect(c.ms, m).toBeLessThan(4000);
        expect(c.sounds.length, m).toBeGreaterThan(0);
        for (const s of c.sounds) expect(s.at >= 0 && s.at < c.ms, `${m} ${s.name}`).toBe(true);
        expect(c.sounds.map((s) => s.at), m).toEqual(c.sounds.map((s) => s.at).sort((a, b) => a - b));
        expect(c.then, m).toBe(m === "fall" ? "fallen" : "idle");
      }
    });
    it("the strike lands three cuts and playing a move sends one bolt, each heard as it shows", () => {
      const heard = (m: string, name: string) => clips[m]!.sounds.filter((s) => s.name === name).map((s) => beatAt(clips[m]!.beats, s.at).beat.frame.cue);
      expect(heard("strike", "gkSlash")).toEqual(["slash", "slash", "slash"]);
      expect(heard("strike", "gkHit")).toEqual(["slash"]);
      expect(heard("play", "gkBolt")).toEqual(["bolt"]);
      expect(heard("lastStand", "gkLastCrash")).toEqual(["crash"]);
      expect(heard("fall", "gkLastGroan")).toEqual(["collapse"]);
    });
    it("his Last Stand leaps and is back on the ground as he crashes down", () => {
      const { leap, sounds } = clips.lastStand!;
      expect(leap!.up(0)).toBe(0);
      expect(Math.max(...Array.from({ length: 60 }, (_, i) => leap!.up((i * leap!.until) / 60)))).toBeGreaterThan(15);
      expect(leap!.up(leap!.until)).toBeCloseTo(0);
      expect(sounds.find((s) => s.name === "gkLastCrash")!.at).toBe(leap!.until);
    });
  });
