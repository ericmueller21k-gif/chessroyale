import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LAST_STAND } from "@chessroyale/chess";
import { CHROMAS, ITEM_COLORS, SHOP, WELCOME_GIFT, bossDef, towerItem, type ChromaId } from "@chessroyale/core";
import { KING_LINES, REACT_CUES, kingLines } from "../src/godKing.ts";
import { championChroma, championId, championWords, setChampion, setChampionChroma, setChampionColors } from "../src/champion-on.ts";
import { chromaLook, chromaLooks, oklab } from "../src/characters/champion-chromas.ts";
import { BUNNY_BLACK, BUNNY_PALETTE } from "../src/characters/bunny.ts";
import { CHAMPIONS } from "../src/characters/champions-all.ts";
import { LIT_ROOM, championLook, championOn, withChampion } from "../src/characters/champions.ts";
import { CHAMPION_VOICES, DEFAULT_CHAMPION, KING_FILE_S, championSound, isChampion, type ChampionCue, type ChampionId } from "../src/characters/champion-voices.ts";
import { GOD_KING, GOD_KING_BOX, GOD_KING_PORTRAIT, KING_TIP, type GodKingAnim } from "../src/characters/god-king.ts";
import { GOD_KING_SOUNDS, godKingSound } from "../src/characters/god-king-sounds.ts";
import { KING_REACH } from "../src/characters/side-size.ts";
import { frameKeys, renderFrame, type Anim, type Frame } from "../src/characters/sprite.ts";
import { LEAD, glassCloth } from "../src/characters/stained-glass.ts";
import { powersLine } from "../src/power-words.ts";
import { SEAL_BUY_ITEM, SEAL_HINT } from "../src/town/seal-lines.ts";
import { TWO_BOARD_LINES } from "../src/two-boards-lines.ts";

const NAMES = Object.keys(GOD_KING.anims) as GodKingAnim[];
/** The champions who keep some of the God King's own sounds (a cue of `null` in their table). */
const KEEPS_HIS_SOUNDS: readonly string[] = ["god-queen"];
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
afterEach(() => {
  setChampion(DEFAULT_CHAMPION);
  setChampionChroma(null);
  setChampionColors("primary");
});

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
    expect(CHAMPION_VOICES["god-king"]).toEqual({ title: "God King", name: "God King", pronoun: "he", line: "classic", lines: null, sounds: null });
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
      // (And if he likes, `cant`: below.)
      expect(Object.keys(ch.anims).filter((n) => n !== "cant").sort()).toEqual([...NAMES].sort());
      for (const name of NAMES) {
        const [mine, his] = [ch.anims[name]!, GOD_KING.anims[name]!];
        expect(mine.loop, name).toBe(his.loop);
        // (His standing loop may be several of the King's long, for something he does only now and then: the Turtle's look.)
        if (name === "idle") expect(ms(mine) % ms(his), name).toBe(0);
        else expect(ms(mine), name).toBe(ms(his));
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
    it("beside the board, no frame is wider than 101 columns: a window 900 x 700 cuts him after 102 (Dec 22; the Last Stand plays on the board)", () => {
      // (Counted from 1, from the drawing's left edge: the 101st column is x = 100.)
      const past = Object.entries(ch.anims).flatMap(([name, a]) =>
        /^(lastStand|portrait)/.test(name)
          ? []
          : a.frames.flatMap((f, i) => {
              const reach = Math.max(...frameKeys(ch, f).map((row) => row.findLastIndex(Boolean) + 1));
              return reach > 101 ? [`${name} frame ${i + 1}: ${reach}`] : [];
            }),
      );
      expect(past).toEqual([]);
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
    it.runIf(ch.anims.cant)("shows he can't act in the 400 ms of the God King's shake, inside the frame, ending within reach", () => {
      const cant = ch.anims.cant!;
      expect([cant.loop, ms(cant)]).toEqual([false, 400]);
      const [l, u, r, d] = KING_REACH;
      cant.frames.forEach((f, i) => {
        const last = i === cant.frames.length - 1;
        frameKeys(ch, f).forEach((row, y) =>
          row.forEach((k, x) => {
            if (!k) return;
            if (x === 0 || y === 0 || x === ch.w - 1 || y === ch.h - 1) expect.fail(`cant frame ${i + 1}: cut at ${x},${y}`);
            if (last && (x < ch.foot[0] - l || x >= ch.foot[0] + r || y < ch.foot[1] - u || y >= ch.foot[1] + d)) expect.fail(`cant: a pixel at ${x},${y}`);
          }),
        );
      });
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
      // (Its reactions, REACT_CUES, have rules of their own: champion-reacts.test.ts, "their lines".)
      const reacts: readonly string[] = REACT_CUES;
      expect(Object.keys(lines!).filter((c) => !reacts.includes(c)).sort()).toEqual(Object.keys(KING_LINES).filter((c) => !reacts.includes(c)).sort());
      for (const [cue, his] of Object.entries(KING_LINES)) {
        if (reacts.includes(cue)) continue;
        const mine = lines![cue as keyof typeof KING_LINES]!;
        expect(mine.length, cue).toBe(his.length);
        mine.forEach((line, i) => expect(Math.abs(line.length - his[i]!.length), `${cue} ${i + 1}: "${line}"`).toBeLessThanOrEqual(his[i]!.length * 0.25));
      }
    });
    it.runIf(sounds)("sounds every one of his cues, each within a tenth of his sound's length", () => {
      const RATE = 22050;
      const all = [...GOD_KING_SOUNDS.filter((c) => c !== "start"), ...Object.keys(KING_FILE_S)] as ChampionCue[];
      expect(Object.keys(sounds!).sort()).toEqual([...all].sort());
      // (A cue of `null` is the God King's own sound, kept: playKing plays his. Only the champions listed may, and only a cue he has.)
      const kept = Object.keys(sounds!).filter((c) => !sounds![c as ChampionCue]);
      if (!KEEPS_HIS_SOUNDS.includes(id)) expect(kept).toEqual([]);
      for (const cue of kept) expect((GOD_KING_SOUNDS as readonly string[]).includes(cue) || cue in KING_FILE_S, `${cue}: his own`).toBe(true);
      for (const cue of all.filter((c) => sounds![c])) {
        const s = championSound(`${id}:${cue}`, RATE);
        const his = cue in KING_FILE_S ? KING_FILE_S[cue as keyof typeof KING_FILE_S] : godKingSound(cue as "cant", RATE).length / RATE;
        expect(Math.abs(s.length / RATE - his), cue).toBeLessThanOrEqual(his * 0.1);
        expect(s.every(Number.isFinite), cue).toBe(true);
      }
    });
  });
}

describe("a champion's chromas (Eric, Dec 21)", () => {
  /** How far apart two colors, or two looks, must be at least (OKLab): the crates' own closest pair is farther. */
  const FLOOR = 0.09;
  const apart = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]!));
  it("are the crates' nine colors, by name, hex and odds, and three of their own, which Red and Yellow make room for", () => {
    const own = CHROMAS.slice(ITEM_COLORS.length);
    expect(own.map((c) => [c.name, c.weight])).toEqual([["Inferno", 1], ["Royal", 2], ["Stained Glass", 0.5]]);
    for (const [i, c] of ITEM_COLORS.entries()) expect(CHROMAS[i]).toEqual({ ...c, weight: c.id === "red" || c.id === "yellow" ? 28.25 : c.weight });
    expect(CHROMAS.reduce((t, c) => t + c.weight, 0)).toBe(100);
    const closest = Math.min(...ITEM_COLORS.flatMap((a, i) => ITEM_COLORS.slice(i + 1).map((b) => apart(oklab(a.hex), oklab(b.hex)))));
    expect(closest).toBeGreaterThan(FLOOR);
  });
  it("glass is Stained Glass's alone: a champion may name more keys for its panes, and every other chroma paints as it did", () => {
    const dressed = (withGlass: boolean) =>
      Object.entries(
        chromaLooks(({ cloth: [a, b, c, d], trim: [e, f, g, h], cloak: [i, j, k, l], wraps, glass }) => ({
          ...{ a, b, c, d, e, f, g, h, i, j, k, l },
          ...(wraps && { m: wraps[0], n: wraps[1], o: wraps[2], p: wraps[3] }),
          ...(withGlass && glass && { P: glass[0], Q: glass[1], W: glass[2] }),
        })),
      ).map(([look, colors]) => [look, Object.entries(colors)] as const);
    // (Every chroma's colors as they were before `glass`, Dec 22: a color tuned on purpose changes this.)
    expect(createHash("sha256").update(JSON.stringify(dressed(false))).digest("hex").slice(0, 16)).toBe("ad644711d31424ff");
    const [before, after] = [dressed(false), dressed(true)];
    after.forEach(([look, colors], i) => {
      const more = colors.filter(([k]) => /^[PQW]/.test(k));
      expect(colors.filter((c) => !more.includes(c)), look).toEqual(before[i]![1]);
      if (!look.startsWith("stained-glass")) return expect(more, look).toEqual([]);
      const now = Object.fromEntries(colors);
      // Each key once plain, then in all five panes and the lines, as the cloth is.
      expect(more.length, look).toBe(3 * 7);
      for (let n = 0; n <= LEAD; n++) expect([now[`P${n}`], now[`Q${n}`], now[`W${n}`]], `${look} ${n}`).toEqual([now[`a${n}`], now[`b${n}`], now[`c${n}`]]);
    });
  });
  it("the God King has none", () => {
    expect(Object.keys(GOD_KING.looks ?? {})).toEqual(["black"]);
    setChampionChroma("opal");
    expect(championChroma()).toBeNull();
  });
  for (const { id, ch } of Object.values(CHAMPIONS).filter((c) => c.id !== DEFAULT_CHAMPION))
    it(`${CHAMPION_VOICES[id].title} has all ${CHROMAS.length}, primary and secondary, no two alike, and only colors changed`, () => {
      const frame = ch.anims.idle!.frames[0]!;
      const looks = CHROMAS.flatMap((c) => [chromaLook(c.id, "primary"), chromaLook(c.id, "secondary")]);
      const own = renderFrame(ch, frame).data;
      const drawn = looks.map((look) => {
        expect(ch.looks?.[look], look).toBeDefined();
        for (const [key, color] of Object.entries(ch.looks![look]!)) {
          // (Stained Glass's panes: a cloth key and its pane's number.)
          expect(ch.palette[key.replace(/^(.)[0-5]$/, "$1")], `${look} ${key}`).toBeDefined();
          expect(color, `${look} ${key}`).toMatch(/^#[0-9a-f]{6}$/);
        }
        return renderFrame(ch, frame, { look }).data;
      });
      const lab = new Map<string, readonly number[]>();
      const at = (data: Uint8ClampedArray, i: number) => {
        const hex = `#${[0, 1, 2].map((j) => data[i + j]!.toString(16).padStart(2, "0")).join("")}`;
        if (!lab.has(hex)) lab.set(hex, oklab(hex));
        return lab.get(hex)!;
      };
      const figure = Array.from({ length: own.length / 4 }, (_, i) => i * 4).filter((i) => own[i + 3]! > 127);
      /** Two looks are compared over the pixels their chromas color; two on the same side, over that side's: what a side always colors one way (the Bunny's black fur) says nothing of which chroma it is. */
      const colored = (of: readonly number[]) => figure.filter((i) => of.some((n) => [0, 1, 2].some((j) => drawn[n]![i + j] !== drawn[of[0]!]![i + j])));
      const every = looks.map((_, n) => n);
      const over = [colored(every.filter((n) => n % 2 === 0)), colored(every.filter((n) => n % 2 === 1)), colored(every)] as const;
      // Enough of him to see: never a few bright dots.
      for (const side of [0, 1] as const) expect(over[side].length / figure.length, `${side ? "secondary" : "primary"}: the share of him his chromas color`).toBeGreaterThan(0.1);
      looks.forEach((a, i) => {
        for (let j = i + 1; j < looks.length; j++) {
          const pixels = over[i % 2 === j % 2 ? ((i % 2) as 0 | 1) : 2];
          const mean = pixels.reduce((t, p) => t + apart(at(drawn[i]!, p), at(drawn[j]!, p)), 0) / pixels.length;
          expect(mean, `${a} and ${looks[j]}`).toBeGreaterThan(FLOOR);
        }
      });
    });
  for (const { id, ch } of Object.values(CHAMPIONS).filter((c) => c.id !== DEFAULT_CHAMPION))
    it(`${CHAMPION_VOICES[id].title}'s cloth, and only that, is cut into panes of Stained Glass, which hold still as he idles`, () => {
      const look = ch.looks![chromaLook("stained-glass", "primary")]!;
      const cloth = glassCloth(look)!;
      const idle = ch.anims.idle!.frames[0]!;
      const [plain, glass] = [frameKeys(ch, idle), frameKeys(ch, idle, cloth)];
      const seen = new Set<string>();
      plain.forEach((row, y) =>
        row.forEach((k, x) => {
          const g = glass[y]![x]!;
          if (!k || !cloth.has(k)) return expect(g).toBe(k);
          expect(g[0]).toBe(k);
          seen.add(g[1]!);
        }),
      );
      expect([...seen].sort()).toEqual(["0", "1", "2", "3", "4", `${LEAD}`]);
      // From one frame of his idle to the next no part's panes jump: laid middle on middle (2 pixels either way), at most 45% of it recolors (a quick swing of an arm is up to 41%; panes that jumped were 47 to 78%).
      const parts = (f: Frame) =>
        new Map(
          f.layers.flatMap((l, n) => {
            const cells = frameKeys({ ...ch, halo: undefined }, { ms: 0, layers: [l] }, cloth).flatMap((row, y) => row.flatMap((k, x) => (k?.length === 2 ? [[x, y, k[1]!] as const] : [])));
            if (cells.length < 25) return [];
            const [cx, cy] = [0, 1].map((i) => Math.round(cells.reduce((t, c) => t + (c[i] as number), 0) / cells.length)) as [number, number];
            return [[`${l.part.split(":")[0]}#${n}`, new Map(cells.map(([x, y, p]) => [(y - cy) * 1000 + x - cx, p]))] as const];
          }),
        );
      const drawn = ch.anims.idle!.frames.map(parts);
      drawn.slice(1).forEach((now, i) => {
        for (const [part, cells] of now) {
          const last = drawn[i]!.get(part);
          if (!last) continue;
          const shares = [-2, -1, 0, 1, 2].flatMap((dy) => [-2, -1, 0, 1, 2].map((dx) => {
            const both = [...cells].map(([at, p]) => [p, last.get(at + dy * 1000 + dx)]).filter(([a, b]) => b && a !== `${LEAD}` && b !== `${LEAD}`);
            return both.length > cells.size * 0.35 ? both.filter(([a, b]) => a !== b).length / both.length : 1;
          }));
          // (All 1: too unlike in shape to lay on each other.)
          const least = Math.min(...shares);
          if (least < 1) expect(least, `${part}, idle frame ${i + 1}`).toBeLessThanOrEqual(0.45);
        }
      });
      // A blow's flash covers the panes as it does plain cloth.
      const hit = Object.values(ch.anims).flatMap((a) => a.frames).find((f) => [...cloth].every((k) => f.pal?.[k]))!;
      const flashed = renderFrame(ch, hit, { look: chromaLook("stained-glass", "primary") }).data;
      expect(flashed).toEqual(renderFrame(ch, { ...hit, pal: { ...look, ...hit.pal } }).data);
    });
  it("the Bunny's fur is white in every chroma's primary look and black in every secondary", () => {
    for (const { id } of CHROMAS)
      for (const [side, fur] of [["primary", BUNNY_PALETTE], ["secondary", BUNNY_BLACK]] as const) {
        const colors: Record<string, string> = { ...BUNNY_PALETTE, ...CHAMPIONS.bunny.ch.looks![chromaLook(id, side)] };
        for (const key of ["a", "b", "c", "d", "n", "r"] as const) expect(colors[key], `${id} ${side} ${key}`).toBe(fur[key]);
      }
  });
  it("one is on when chosen with a champion, and one the game doesn't know is his own look", () => {
    setChampion("ninja");
    expect(championChroma()).toBeNull();
    setChampionChroma("opal");
    expect(championChroma()).toBe("opal");
    setChampionChroma("rainbow" as ChromaId);
    expect(championChroma()).toBeNull();
  });
  it("the player's choice of primary or secondary holds whichever side they play; the God King's armor follows the side", () => {
    const looks = () => (["w", "b"] as const).map((side) => championLook(side, championOn().ch));
    setChampion("ninja");
    expect(looks()).toEqual([undefined, undefined]);
    setChampionColors("secondary");
    expect(looks()).toEqual(["black", "black"]);
    setChampionChroma("opal");
    expect(looks()).toEqual(["opal-secondary", "opal-secondary"]);
    setChampionColors("primary");
    expect(looks()).toEqual(["opal-primary", "opal-primary"]);
    setChampionColors("secondary");
    setChampion(DEFAULT_CHAMPION);
    expect(looks()).toEqual([undefined, "black"]);
  });
});

describe("a text about the champion in play says who that is", () => {
  const said = () => [
    `tap to summon ${championWords().him}`,
    TWO_BOARD_LINES.pickMove,
    TWO_BOARD_LINES.pickStrike,
    towerItem("extra-strike").line,
    powersLine(bossDef("recluse")),
    ...SEAL_BUY_ITEM["extra-strike"]!,
    SEAL_HINT,
  ];
  it("the God Queen's, by her name and she and her", () => {
    setChampion("god-queen");
    expect(said()).toEqual([
      "tap to summon her",
      "Tap the board she plays on.",
      "Tap the board she strikes.",
      "Your champion gets one more Strike this floor.",
      powersLine(bossDef("recluse")),
      "One more Strike for your champion. She'll be pleased.",
      "Tap your champion in a match to use it.",
    ]);
  });
});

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
    await import("../src/characters/champions-all.ts");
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

describe("the Shop's roll (SHOP.champions.roll) and the Welcome Champion Capsule's (WELCOME_GIFT.championCapsule)", () => {
  it("have only champions this app can draw, each once, and never the God King, who is everyone's", () => {
    expect(new Set(WELCOME_GIFT.championCapsule).size).toBe(WELCOME_GIFT.championCapsule.length);
    for (const id of [...SHOP.champions.roll, ...WELCOME_GIFT.championCapsule]) expect(id !== DEFAULT_CHAMPION && isChampion(id), id).toBe(true);
  });
});

describe("the Turtle stands calmly (Eric, Dec 30)", () => {
  it("his head never moves more than 2 pixels, no wide eyes or open mouth; he lifts it to look once in a loop, about a minute long", () => {
    const { frames } = CHAMPIONS.turtle.ch.anims.idle!;
    const heads = frames.map((f) => f.layers.find((l) => l.part.startsWith("head:"))!);
    expect([...new Set(heads.map((h) => h.part))].sort()).toEqual(["head:bright,smile", "head:open,smile", "head:shut,smile"]);
    for (const k of ["x", "y"] as const) heads.forEach((h, i) => expect(Math.abs(h[k] - heads.at(i - 1)![k]), `${k}, frame ${i + 1}`).toBeLessThanOrEqual(2));
    const looks = heads.filter((h, i) => h.part.startsWith("head:open") && !heads.at(i - 1)!.part.startsWith("head:open"));
    expect(looks).toHaveLength(1);
    expect(ms(CHAMPIONS.turtle.ch.anims.idle!)).toBeGreaterThanOrEqual(50_000);
    expect(ms(CHAMPIONS.turtle.ch.anims.idle!)).toBeLessThanOrEqual(70_000);
  });
});

describe("a tutorial's light round your champion", () => {
  it.each(Object.values(CHAMPIONS))("holds all of $id as drawn, in every frame of the idle", ({ ch, lit }) => {
    const { left, over } = lit ?? LIT_ROOM;
    const { x, y, size } = GOD_KING_BOX;
    const [x0, y0, x1, y1] = [x - (left * size) / 100, y - (over * size) / 100, x + size * (1 + LIT_ROOM.right / 100), y + size * (1 + LIT_ROOM.under / 100)];
    const out = ch.anims.idle!.frames.flatMap((f, i) => {
      const { w, h, data } = renderFrame(ch, f);
      for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) if (data[(py * w + px) * 4 + 3]! > 20 && (px < x0 || px + 1 > x1 || py < y0 || py + 1 > y1)) return [`frame ${i} at ${px},${py}`];
      return [];
    });
    expect(out).toEqual([]);
  });
});
