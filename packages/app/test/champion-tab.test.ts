import { describe, expect, it, vi } from "vitest";
import { CHAMPIONS } from "../src/characters/champions-all.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION } from "../src/characters/champion-voices.ts";
import { Pictures } from "../src/champion-tab/figures.ts";
import { FX_MS } from "../src/characters/champion-fx.tsx";
import { renderFrame } from "../src/characters/sprite.ts";
import { beatAt, clipOf, HEADROOM, MOVES, msOf } from "../src/champion-tab/moves.ts";
import { SHOP, SNOWMAN_PRIZE, capsuleRoll } from "@chessroyale/core";
import { ON_SHOW, onShow } from "../src/champion-tab/odds.ts";

/** The shop's Champions tab (Eric, Dec 21): who is on it, and each move of the preview, from the champions' own lists and animations. */
describe("the champions shown", () => {
  it("every champion but the God King and the prize, the classics first", () => {
    expect([...ON_SHOW].sort()).toEqual(Object.keys(CHAMPIONS).filter((id) => id !== DEFAULT_CHAMPION && id !== SNOWMAN_PRIZE.champion).sort());
    const lines = onShow([], true).map((id) => CHAMPION_VOICES[id].line);
    expect(lines).toEqual([...lines].sort());
  });
  it("the prize only to an account that has him, in any color, or an admin; and he's never on sale or in the capsule (Eric, Dec 27)", () => {
    const him = SNOWMAN_PRIZE.champion;
    expect(onShow([], false)).toEqual(ON_SHOW);
    expect(onShow([{ champion: "ninja", chroma: "red" }], false)).toEqual(ON_SHOW);
    expect([...onShow([{ champion: him, chroma: "red", noTrade: true }], false)].sort()).toEqual([...ON_SHOW, him].sort());
    expect([...onShow([], true)].sort()).toEqual([...ON_SHOW, him].sort());
    expect([...SHOP.champions.roll, ...capsuleRoll()]).not.toContain(him);
  });
});

for (const id of onShow([], true))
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
      expect(Math.max(...Array.from({ length: 60 }, (_, i) => leap!.up((i * leap!.until) / 60)))).toBeGreaterThan(8);
      expect(leap!.up(leap!.until)).toBeCloseTo(0);
      expect(sounds.find((s) => s.name === "gkLastCrash")!.at).toBe(leap!.until);
    });
    it("his leap stays in the room the stage keeps over his frame, what he holds too", () => {
      const { beats, leap } = clips.lastStand!;
      let at = 0;
      for (const { frame, ms } of beats) {
        const { w, data } = renderFrame(ch, frame, {});
        const top = Math.floor(data.findIndex((v, i) => i % 4 === 3 && v > 0) / 4 / w);
        for (const t of [at, at + ms - 1]) if (t < leap!.until) expect(top - leap!.up(t), `${t} ms`).toBeGreaterThanOrEqual(-HEADROOM);
        at += ms;
      }
    });
    it("a strike and a played move show his own effect, over before the move is, and no other move does", () => {
      expect(clips.strike!.fx!.at).toHaveLength(3);
      expect(clips.play!.fx!.at).toHaveLength(1);
      expect(clips.strike!.fx!.at.at(-1)! + FX_MS.strike).toBeLessThan(clips.strike!.ms);
      expect(clips.play!.fx!.at[0]! + FX_MS.move).toBeLessThan(clips.play!.ms);
      for (const m of ["lastStand", "blows", "fall", "rise"]) expect(clips[m]!.fx, m).toBeUndefined();
    });
  });

it("a color's pictures are kept until its look is dropped, and the others stay", () => {
  vi.stubGlobal("ImageData", class {});
  const { ch } = CHAMPIONS[ON_SHOW[0]!];
  const frame = ch.anims.idle!.frames[0]!;
  const pictures = new Pictures();
  const [own, black] = [pictures.of(ch, frame, undefined), pictures.of(ch, frame, "black")];
  expect(pictures.of(ch, frame, "black")).toBe(black);
  pictures.keep((_, look) => look === undefined);
  expect(pictures.of(ch, frame, undefined)).toBe(own);
  expect(pictures.of(ch, frame, "black")).not.toBe(black);
  vi.unstubAllGlobals();
});
