import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAST_STAND } from "@chessroyale/chess";
import { KING_LINES, kingLines } from "../src/godKing.ts";
import { championId, setChampion } from "../src/champion-on.ts";
import { CHAMPIONS, championOn, withChampion } from "../src/characters/champions.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, KING_FILE_S, championSound, type ChampionCue, type ChampionId } from "../src/characters/champion-voices.ts";
import { GOD_KING, GOD_KING_PORTRAIT, KING_TIP, type GodKingAnim } from "../src/characters/god-king.ts";
import { GOD_KING_SOUNDS, godKingSound } from "../src/characters/god-king-sounds.ts";
import { KING_REACH } from "../src/characters/side-size.ts";
import { frameKeys, renderFrame, type Anim } from "../src/characters/sprite.ts";

const NAMES = Object.keys(GOD_KING.anims) as GodKingAnim[];
const ms = (a: Anim) => a.frames.reduce((t, f) => t + f.ms, 0);
/** Every cue of an animation and when it comes. */
const cues = (a: Anim) => {
  let t = 0;
  return a.frames.flatMap((f) => {
    const at = t;
    t += f.ms;
    return f.cue ? [`${f.cue}@${at}`] : [];
  });
};
afterEach(() => setChampion(DEFAULT_CHAMPION));

describe("the God King, everyone's champion, is unchanged", () => {
  // (Each animation's frames, times, cues and pixels, white and black, as main drew them on Dec 21, 2026, before champions. A change here
  // is a change to the God King himself.)
  const DRAWN: Record<GodKingAnim, string> = {
    idle: "66cb044959d39b8b",
    appear: "33c30ef86359d903",
    raise: "58c65d6502fd756a",
    raised: "fafe2fc453b43590",
    point: "493c9e2c11421434",
    slash: "315a2d5546dc255f",
    lower: "2547cda386fe6d4f",
    leap: "00620e7a2751ae8a",
    lastStand: "8d3ff5457df3a92d",
    lastStandAttacked: "107dd966428db23a",
    fallen: "16af8b74bf923409",
    rise: "d0692d298a4f5b70",
    portrait: "a484f40ec7a3984a",
    portraitHurt: "0bd1e1341dd8acaa",
  };
  it("is who's on by default, his own drawing, tip, portrait, lines and sounds", () => {
    expect(championId()).toBe("god-king");
    const c = championOn();
    expect([c.ch, c.tip, c.portrait]).toEqual([GOD_KING, KING_TIP, GOD_KING_PORTRAIT]);
    expect(c.ch).toBe(GOD_KING);
    expect(kingLines()).toBe(KING_LINES);
    expect(CHAMPION_VOICES["god-king"]).toEqual({ title: "God King", name: "God King", lines: null, sounds: null });
  });
  it("draws every frame of every animation, through the champion path, pixel for pixel as main did", () => {
    withChampion(({ ch }) => {
      expect(Object.keys(ch.anims)).toEqual(Object.keys(DRAWN));
      for (const name of NAMES) {
        const h = createHash("sha256");
        for (const f of ch.anims[name]!.frames) {
          h.update(`${f.ms}|${f.cue ?? ""}|`);
          for (const look of [undefined, "black"]) h.update(renderFrame(ch, f, { look }).data);
        }
        expect(h.digest("hex").slice(0, 16), name).toBe(DRAWN[name]);
      }
    });
  });
});

for (const { id, ch, tip, portrait } of Object.values(CHAMPIONS)) {
  describe(`${CHAMPION_VOICES[id].title} keeps the champions' contract`, () => {
    it("stands on the God King's frame: its size, his foot point, his portrait's size, a black look", () => {
      expect([ch.w, ch.h, ch.foot, portrait.w, portrait.h]).toEqual([GOD_KING.w, GOD_KING.h, GOD_KING.foot, GOD_KING_PORTRAIT.w, GOD_KING_PORTRAIT.h]);
      expect(portrait.x).toBeGreaterThanOrEqual(0);
      expect(portrait.y).toBeGreaterThanOrEqual(0);
      expect(portrait.x + portrait.w).toBeLessThanOrEqual(ch.w);
      expect(ch.boss).toBe(true);
      expect(Object.keys(ch.looks?.black ?? {}).length).toBeGreaterThan(0);
    });
    it("has every one of his animations, looping as his, as long as his, its cues at the same times", () => {
      expect(Object.keys(ch.anims).sort()).toEqual([...NAMES].sort());
      for (const name of NAMES) {
        const [mine, his] = [ch.anims[name]!, GOD_KING.anims[name]!];
        expect(mine.loop, name).toBe(his.loop);
        expect(ms(mine), name).toBe(ms(his));
        expect(cues(mine), name).toEqual(cues(his));
      }
    });
    it("draws every frame in both looks, nothing cut at the frame's edge", () => {
      for (const name of NAMES)
        ch.anims[name]!.frames.forEach((f, i) => {
          for (const look of [undefined, "black"]) renderFrame(ch, f, { look });
          const keys = frameKeys(ch, f);
          const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
          expect(edge.filter(Boolean), `${name} frame ${i + 1}`).toEqual([]);
        });
    });
    it("stays within the God King's reach at rest and where each beat ends (the dock sizes him by it), his feet on the ground", () => {
      const [l, u, r, d] = KING_REACH;
      for (const name of NAMES) {
        const a = ch.anims[name]!;
        for (const f of a.loop ? a.frames : a.frames.slice(-1))
          frameKeys(ch, f).forEach((row, y) =>
            row.forEach((k, x) => {
              if (k && (x < ch.foot[0] - l || x >= ch.foot[0] + r || y < ch.foot[1] - u || y >= ch.foot[1] + d)) expect.fail(`${name}: a pixel at ${x},${y}`);
            }),
          );
      }
      const [fx, fy] = ch.foot;
      expect(frameKeys(ch, ch.anims.idle!.frames[0]!).slice(fy - 3, fy + 1).some((row) => row.slice(fx - 14, fx + 14).some(Boolean))).toBe(true);
    });
    it("shows each blow of the Last Stand as it lands", () => {
      const a = ch.anims.lastStand!;
      let t = LAST_STAND.fallAt;
      const at = a.frames.map((f) => [t, (t += f.ms)] as const);
      for (let i = 0; i < LAST_STAND.slashes; i++) {
        const blow = LAST_STAND.slashAt + i * LAST_STAND.slashEveryMs;
        const n = at.findIndex(([from, to]) => blow + 10 >= from && blow + 10 < to);
        expect(renderFrame(ch, a.frames[n]!).data, `blow ${i + 1}`).not.toEqual(renderFrame(ch, a.frames[n + 1]!).data);
      }
    });
    it("throws from where the King does: off his side when pointing, above his square when raised", () => {
      expect(tip.point[0]).toBeLessThan(0);
      expect(tip.raised[1]).toBeLessThan(0);
      for (const p of [...tip.point, ...tip.raised]) expect(Math.abs(p)).toBeLessThan(0.6);
    });
    const { lines, sounds } = CHAMPION_VOICES[id];
    it.runIf(lines)("says the God King's cues, as many lines each, each within a quarter of his line's length", () => {
      expect(Object.keys(lines!).sort()).toEqual(Object.keys(KING_LINES).sort());
      for (const [cue, his] of Object.entries(KING_LINES)) {
        const mine = lines![cue as keyof typeof KING_LINES];
        expect(mine.length, cue).toBe(his.length);
        mine.forEach((line, i) => expect(Math.abs(line.length - his[i]!.length), `${cue} ${i + 1}: "${line}"`).toBeLessThanOrEqual(his[i]!.length * 0.25));
      }
    });
    it.runIf(sounds)("sounds every one of his cues, each within a tenth of his sound's length", () => {
      const RATE = 22050;
      const all = [...GOD_KING_SOUNDS.filter((c) => c !== "start"), ...Object.keys(KING_FILE_S)] as ChampionCue[];
      expect(Object.keys(sounds!).sort()).toEqual([...all].sort());
      for (const cue of all) {
        const s = championSound(`${id}:${cue}`, RATE);
        const his = cue in KING_FILE_S ? KING_FILE_S[cue as keyof typeof KING_FILE_S] : godKingSound(cue as "cant", RATE).length / RATE;
        expect(Math.abs(s.length / RATE - his), cue).toBeLessThanOrEqual(his * 0.1);
        expect(s.every(Number.isFinite), cue).toBe(true);
      }
    });
  });
}

describe("a champion never breaks a battle", () => {
  it("is on when chosen, and one the game doesn't know is the God King", () => {
    setChampion("storm-wizard");
    expect(championOn().id).toBe("storm-wizard");
    setChampion("nobody" as ChampionId);
    expect(championOn().id).toBe(DEFAULT_CHAMPION);
  });
  // (Last, and each on a fresh page: a retired champion stays off for the page.)
  it("one that throws as he's drawn ahead gives way to the God King without an error", async () => {
    vi.resetModules();
    const on = await import("../src/champion-on.ts");
    const { championSteps: steps } = await import("../src/characters/champions.ts");
    on.setChampion("storm-wizard");
    const broken = () => {
      throw new Error("no part");
    };
    const [step] = steps([() => [broken]]);
    const [inner] = (step as () => (() => void)[])();
    expect(on.championId()).toBe("storm-wizard");
    expect(inner).not.toThrow();
    expect(on.championId()).toBe("god-king");
  });
  it("one that throws as he's drawn gives way to the God King, for good and without an error", () => {
    setChampion("storm-wizard");
    const drawn = withChampion((c) => {
      if (c.id === "storm-wizard") throw new Error("no part");
      return c.id;
    });
    expect(drawn).toBe("god-king");
    expect(championId()).toBe("god-king");
    setChampion("storm-wizard");
    expect(championOn().ch).toBe(GOD_KING);
  });
});
