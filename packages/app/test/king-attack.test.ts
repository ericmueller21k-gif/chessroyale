import { afterEach, describe, expect, it } from "vitest";
import { BOSS_ROSTER } from "@chessroyale/core";
import { KING_ATTACK, KING_ATTACKERS, LAST_STAND, kingAttackHits, lastStandAttackHits } from "@chessroyale/chess";
import { readFileSync } from "node:fs";
import { BOSS_KITS, bossKit, bossKitOf, kingAttacks, liveKingAttack } from "../src/characters/kits.ts";
import { CHANDY_MUZZLES, RECLUSE_ATTACK, chandyMuzzle } from "../src/characters/king-strikes.ts";
import { HOLLOW, HOLLOW_ATTACK, HOLLOW_LINES } from "../src/characters/hollow.ts";
import { ALFIL_LINES } from "../src/characters/alfil.ts";
import { GOD_KING } from "../src/characters/god-king.ts";
import { EFFECTS, animLength, bonkItem, bumpItem, carrotItem, chipItem, cutItem, frostItem, lashItem, lassoItem, moonItem, pageItem, paintItem, pieItem, popItem, sawItem, waterItem, zapItem } from "../src/characters/power-art.ts";
import { chandySound, type ChandySound } from "../src/characters/chandy-sounds.ts";
import { birdieSound, type BirdieSound } from "../src/characters/birdie-sounds.ts";
import { strangerSound, type StrangerSound } from "../src/characters/stranger-sounds.ts";
import { recluseSound, type RecluseSound } from "../src/characters/recluse-sounds.ts";
import { CLOWN_LINES } from "../src/characters/clown.ts";
import { SAWYER_LINES } from "../src/characters/sawyer.ts";
import { PIG_LINES } from "../src/characters/pig.ts";
import { clownSound, type ClownSound } from "../src/characters/clown-sounds.ts";
import { sawyerSound, type SawyerSound } from "../src/characters/sawyer-sounds.ts";
import { pigSound, type PigSound } from "../src/characters/pig-sounds.ts";
import { BIGBOY_LINES } from "../src/characters/bigboy.ts";
import { GINGER_LINES } from "../src/characters/gingerbread.ts";
import { GREX_LINES } from "../src/characters/grex.ts";
import { bigBoySound, type BigBoySound } from "../src/characters/bigboy-sounds.ts";
import { gingerSound, type GingerSound } from "../src/characters/gingerbread-sounds.ts";
import { grexSound, type GrexSound } from "../src/characters/grex-sounds.ts";
import { HOPPER_LINES } from "../src/characters/hopper.ts";
import { hopperSound, type HopperSound } from "../src/characters/hopper-sounds.ts";
import { SMUDGY_LINES } from "../src/characters/smudgy.ts";
import { MOO_LINES } from "../src/characters/moo.ts";
import { GARDENER_LINES } from "../src/characters/gardener-lines.ts";
import { gardenerSound, type GardenerSound } from "../src/characters/gardener-sounds.ts";
import { mooSound, type MooSound } from "../src/characters/moo-sounds.ts";
import { smudgySound, type SmudgySound } from "../src/characters/smudgy-sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import type { KingAttackKit } from "../src/characters/kits.ts";
import { frameKeys, renderFrame, type Anim } from "../src/characters/sprite.ts";
import { ATTACK_ROOM_ABOVE, KING_MIDDLE, attackTop, kingAttackBeat, kingAttackPlace, mateItems } from "../src/components/KingAttack.tsx";
import { evalBarOn } from "../src/prefs.ts";
import { timberSound, type TimberSound } from "../src/characters/timber-sounds.ts";
import { DASH_LINES } from "../src/characters/dash-lines.ts";

// A boss's attack on a king (Eric, Oct 10: Hollow first): the kit's `kingAttack`, his frames on the shared beats, the
// God King's blows on its lashes in his Last Stand, and the hits on the king's square.

/** When each frame starts, ms from the animation's start. */
const starts = (a: Anim) => {
  let t = 0;
  return a.frames.map((f) => {
    const s = t;
    t += f.ms;
    return s;
  });
};

describe("the kit's kingAttack", () => {
  it("is every playable boss's (Eric, Nov 28: no default slash in the God King's save; the Hidden Boss's too since Dec 17, for the loss screen: he blocks the God King); the server's list (KING_ATTACKERS, the mate) is the same but for Chandy, Birdie, the Stranger and the Hidden Boss", () => {
    const withAttack = Object.entries(BOSS_KITS)
      .filter(([, k]) => k.kingAttack)
      .map(([name]) => BOSS_ROSTER.find((b) => b.kit === name)!.id);
    expect(withAttack).toEqual(["clown", "gingerbread", "grex", "hollow", "bigboy", "sawyer", "pig", "alfil", "hopper", "smudgy", "moo", "gardener", "tiger", "folio", "timber", "dash", "zebra", "recluse", "chandy", "birdie", "bramble", "stranger", "gingerbread-man", "little-snowman", "little-reindeer", "abominable-snowman", "santa"]);
    // (Their mate is as it was: Chandy's is his Dodge; Birdie's and the Stranger's end the game at once; the Hidden Boss's has no attack.
    // Only the save and the loss screen.)
    expect(withAttack.filter((id) => !["chandy", "birdie", "stranger", "recluse"].includes(id))).toEqual([...KING_ATTACKERS]);
    // (Every roster boss: the God King's save never falls back to the default slashes.)
    const met = BOSS_ROSTER.filter((b) => b.kit).map((b) => b.id);
    expect(met.filter((id) => !withAttack.includes(id))).toEqual([]);
  });

  it("the Hidden Boss's child form has no attack of his own (the Last Stand's default slashes, none on his loss screen): read by the form he's in", () => {
    expect(bossKitOf({ name: "Hidden Boss" })?.kingAttack?.ch).toBe(RECLUSE_ATTACK);
    expect(bossKitOf({ name: "Hidden Boss", form: "child" })?.kingAttack).toBeUndefined();
    // (Dec 17 review: the Last Stand, the board's attack and the result screen read the adult's kit by name, so the man slammed his book in
    // the child's fight. Each reads the kit by the form now.)
    for (const file of ["LastStand.tsx", "KingAttack.tsx", "ResultDuo.tsx"]) {
      const src = readFileSync(new URL(`../src/components/${file}`, import.meta.url), "utf8");
      expect(src, file).not.toMatch(/bossKit\(boss\.name\)/);
      expect(src, file).toMatch(/bossKitOf\(boss\)/);
    }
  });

  it("Chandy's muzzle reach at each rifle stage, numbers so the app's load paints nothing, is his firing pose's", () => {
    expect(([0, 1, 2, 3, 4, 5] as const).map((st) => Math.round(chandyMuzzle(st)))).toEqual([...CHANDY_MUZZLES]);
  });

  it("is drawn as his figure is (Nov 28): Chandy's with the rifle he has now, Armored Birdie's from his fall on", () => {
    const chandy = bossKit("Chandy")!;
    const at = (upgrades: number) => liveKingAttack(chandy, { id: "chandy", startMove: 0, powers: { chandy: { upgrades } } } as never, 0)!;
    expect([0, 1, 3, 5, 9].map((u) => at(u).ch.id)).toEqual(["chandy-attack", "chandy-attack-s1", "chandy-attack-s3", "chandy-attack-s5", "chandy-attack-s5"]);
    // (He stands so his longer muzzle still lands on the king: further off with it.)
    expect(at(5).stand).toBeGreaterThan(at(1).stand);
    expect(at(1).stand).toBeGreaterThan(at(0).stand);
    const birdie = bossKit("Birdie")!;
    const as = (fell: number | null) => liveKingAttack(birdie, { id: "birdie", startMove: 0, powers: { birdie: { fell } } } as never, 0)!;
    expect([as(null).anim, as(3).anim]).toEqual(["kingAttack", "p_kingAttack"]);
    expect(as(3).ch).toBe(as(null).ch);
    // (The same one each time: its place is worked out once.)
    expect(as(3)).toBe(as(3));
  });

  it("each boss's mate on your king shows its own effects, never another boss's (Eric, Nov 11: Babur's mate showed Hollow's dark)", () => {
    const kits = Object.entries(BOSS_KITS).filter(([, k]) => k.kingAttack);
    // Its hits: an effect no other boss's attack uses (Dash's were Grex's fireball pops until Nov 11).
    const owner = new Map<string, string>();
    for (const [name, k] of kits)
      for (let i = 0; i < KING_ATTACK.lashes; i++) {
        const fx = k.kingAttack!.hit("e1", i, "L", 0).name;
        expect(owner.get(fx) ?? name, `${name}'s hit ${fx} is ${owner.get(fx)}'s`).toBe(name);
        owner.set(fx, name);
      }
    // What it leaves on the king's square: Hollow's dark for him alone, nothing for the rest; his violet flash his alone.
    const end = KING_ATTACK.ms + 5000;
    for (const [name, k] of kits) {
      const left = mateItems(k.kingAttack!, "e1", 0, end).map((it) => it.name);
      expect(left, name).toEqual(name === "Hollow" ? ["darkSquare"] : []);
      expect(k.kingAttack!.glow, name).toBe(name === "Hollow" ? "#9c6cff" : undefined);
    }
  });

  it("Alfil's: a `jab` cue on each of the shared hits, lasting the attack exactly, his ankus's tip in the king's square, a gold jab on it each hit", () => {
    const ka = bossKit("Alfil")!.kingAttack!;
    const a = ka.ch.anims[ka.anim]!;
    expect(a.loop).toBe(false);
    expect(animLength(a)).toBe(KING_ATTACK.ms);
    const s = starts(a);
    expect(a.frames.flatMap((f, i) => (f.cue === "jab" ? [s[i]] : []))).toEqual(kingAttackHits());
    expect(bossKit("Alfil")!.sounds.jab).toBe("alfilJab");
    const ch = ka.ch;
    for (const f of a.frames.filter((fr) => fr.cue === "jab")) {
      const img = renderFrame(ch, f);
      let right = 0;
      for (let y = 0; y < ch.h; y++) for (let x = 0; x < ch.w; x++) if (img.data[(y * ch.w + x) * 4 + 3]! > 0) right = Math.max(right, x);
      const reach = (right - ch.foot[0]) / ka.perSquare;
      expect(reach).toBeGreaterThan(ka.stand);
      expect(reach).toBeLessThan(ka.stand + 0.5);
    }
    // Each hit: a jab high then low, from his side, on the king's square (ankusHit, about 200 ms).
    const hits = [0, 1].map((i) => ka.hit("e1", i, "L", 1000));
    expect(hits.map((h) => [h.name, h.anim, h.square])).toEqual([["ankusHit", "hitHL", "e1"], ["ankusHit", "hitLL", "e1"]]);
    expect(ka.hit("e1", 0, "R", 0).anim).toBe("hitHR");
    expect(animLength(EFFECTS.ankusHit.ch.anims.hitHL!)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
    expect(ALFIL_LINES.kingAttack?.length).toBeGreaterThan(0);
    expect(bossKit("Alfil")!.chance.kingAttack).toBe(1);
  });

  it("names an animation that lands a `lash` cue on each of the shared hits, and lasts the attack exactly", () => {
    const ka = bossKit("Hollow")!.kingAttack!;
    const a = ka.ch.anims[ka.anim]!;
    expect(a.loop).toBe(false);
    expect(animLength(a)).toBe(KING_ATTACK.ms);
    const s = starts(a);
    const lashes = a.frames.flatMap((f, i) => (f.cue === "lash" ? [s[i]] : []));
    expect(lashes).toEqual(kingAttackHits());
    // He lands at landAt (a cue for it), and is gone at the end.
    expect(s[a.frames.findIndex((f) => f.cue === "land")]).toBe(KING_ATTACK.landAt - 110);
    expect(a.frames.at(-1)!.layers).toEqual([]);
    expect(bossKit("Hollow")!.sounds.lash).toBe("hollowLash");
  });

  it("is drawn from Hollow's own parts and palette, in a frame wider on the right, nothing cut off at its edge", () => {
    expect(HOLLOW_ATTACK.parts).toBe(HOLLOW.parts);
    expect(HOLLOW_ATTACK.palette).toBe(HOLLOW.palette);
    expect(HOLLOW_ATTACK.foot).toEqual(HOLLOW.foot);
    expect(HOLLOW_ATTACK.w).toBeGreaterThan(HOLLOW.w);
    HOLLOW_ATTACK.anims.kingAttack!.frames.forEach((f, i) => {
      expect(renderFrame(HOLLOW_ATTACK, f).data.length).toBe(HOLLOW_ATTACK.w * HOLLOW_ATTACK.h * 4);
      const keys = frameKeys(HOLLOW_ATTACK, f);
      const edge = [...keys[0]!, ...keys[HOLLOW_ATTACK.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[HOLLOW_ATTACK.w - 1])];
      expect(edge.filter(Boolean), `kingAttack frame ${i + 1}`).toEqual([]);
    });
  });

  it("reaches the king: the strand's tip at a crack lands in the king's square, a square and a half off", () => {
    const ka = bossKit("Hollow")!.kingAttack!;
    const a = ka.ch.anims[ka.anim]!;
    const ch = ka.ch;
    for (const i of [0, 1]) {
      const f = a.frames.filter((fr) => fr.cue === "lash")[i]!;
      const img = renderFrame(ch, f);
      let right = 0;
      for (let y = 0; y < ch.h; y++) for (let x = 0; x < ch.w; x++) if (img.data[(y * ch.w + x) * 4 + 3]! > 0) right = Math.max(right, x);
      // In squares from his feet: past the near edge of the king's square and short of its far edge.
      const reach = (right - ch.foot[0]) / ka.perSquare;
      expect(reach, `crack ${i}`).toBeGreaterThan(ka.stand);
      expect(reach, `crack ${i}`).toBeLessThan(ka.stand + 0.5);
    }
  });

  it("has his line for it, said every time", () => {
    expect(HOLLOW_LINES.kingAttack?.length).toBeGreaterThan(0);
    expect(bossKit("Hollow")!.chance.kingAttack).toBe(1);
  });

  it("hits the king's square back and forth: a forehand then a backhand, from his side, in the bulbs' colors", () => {
    expect(lashItem("e1", 0, "L", 5)).toEqual({ square: "e1", name: "lashHit", anim: "hitFL0", since: 5 });
    expect(lashItem("a3", 1, "R", 5).anim).toBe("hitBR1");
    expect(lashItem("a3", 5, "R", 5).anim).toBe("hitBR2");
    for (let i = 0; i < KING_ATTACK.lashes; i++)
      for (const side of ["L", "R"] as const) {
        const a = EFFECTS.lashHit.ch.anims[lashItem("e1", i, side, 0).anim!]!;
        expect(a.loop).toBe(false);
        expect(animLength(a)).toBeLessThanOrEqual(220);
        expect(a.frames.at(-1)!.specks ?? []).toEqual([]);
      }
  });
});

/**
 * Sawyer's, Wrangler's and Boingo's (Eric, Oct 18: "a relentless assault", a hit on every beat): for each, its kit,
 * the cues its hits fall on and the sounds they play, which part of the drawing reaches the king's square, its hit on
 * the square and its lines. Chandy's, Birdie's and the Stranger's too (Nov 28), each by its own rule: a cue on every hit (Chandy's shot
 * and its crackle by turns, the Stranger's slash) or on every third (Birdie's teeoo); and every attack each kit draws (Chandy's at each
 * rifle stage, Armored Birdie's).
 */
const ASSAULTS: {
  kit: string;
  item: KingAttackKit["hit"];
  effect: "sawHit" | "lassoHit" | "pieHit" | "bonkHit" | "frostHit" | "popHit" | "carrotHit" | "paintHit" | "moonHit" | "waterHit" | "zapHit" | "bumpHit" | "cutHit" | "pageHit";
  anims: [string, string];
  /** The cues on its hits, in turn (repeated: one for every hit, or one and then none twice for every third), and their sounds. */
  cues: readonly (string | undefined)[];
  sounds: readonly (string | undefined)[];
  /** The palette keys of its prop (and what flies off it): only these may be in the king's square's middle. */
  prop: string;
  /** Its lines; "later": none yet (Eric's call, Nov 28), so it lands in silence. */
  lines: readonly string[] | undefined | "later";
  wave: (name: string) => Float32Array;
}[] = [
  { kit: "Sawyer", item: sawItem, effect: "sawHit", anims: ["hitA", "hitB"], cues: ["cut", "swing"], sounds: ["sawyerCut", "sawyerSwing"], prop: "RrQBCDSsTUV", lines: SAWYER_LINES.kingAttack, wave: (n) => sawyerSound(n.replace(/^sawyer/, "").replace(/^./, (c) => c.toLowerCase()) as SawyerSound, 44100) },
  { kit: "Wrangler", item: lassoItem, effect: "lassoHit", anims: ["hitH", "hitL"], cues: ["crack", "lash"], sounds: ["pigYank", "pigCatch"], prop: "rRt", lines: PIG_LINES.kingAttack, wave: (n) => pigSound(n.replace(/^pig/, "").replace(/^./, (c) => c.toLowerCase()) as PigSound, 44100) },
  { kit: "Big Boy", item: bonkItem, effect: "bonkHit", anims: ["hitH", "hitL"], cues: ["bonk", "swing"], sounds: ["bigboyBonk", "bigboySwish"], prop: "123456vVF", lines: BIGBOY_LINES.kingAttack, wave: (n) => bigBoySound({ bigboyBonk: "bonk", bigboySwish: "swish" }[n] as BigBoySound, 44100) },
  { kit: "Ginger", item: frostItem, effect: "frostHit", anims: ["hitH", "hitL"], cues: ["crackle", "crunch"], sounds: ["gingerCrackle", "gingerCrunch"], prop: "sSvViIJfF", lines: GINGER_LINES.kingAttack, wave: (n) => gingerSound(n.replace(/^ginger/, "").replace(/^./, (c) => c.toLowerCase()) as GingerSound, 44100) },
  { kit: "Jefferson", item: popItem, effect: "popHit", anims: ["hitH", "hitL"], cues: ["pop", "sparkle"], sounds: ["grexPop", "grexSparkle"], prop: "qmtUvVwWBxyYfFR", lines: GREX_LINES.kingAttack, wave: (n) => grexSound(n.replace(/^grex/, "").replace(/^./, (c) => c.toLowerCase()) as GrexSound, 44100) },
  { kit: "Chub & Chirp", item: carrotItem, effect: "carrotHit", anims: ["hitH", "hitL"], cues: ["toss", "bonk"], sounds: ["hopperToss", "hopperBonk"], prop: "RKJPwbcd" /* (the carrot, its leaves in the grasshopper's greens, its speed lines) */, lines: HOPPER_LINES.kingAttack, wave: (n) => hopperSound(n.replace(/^hopper/, "").replace(/^./, (c) => c.toLowerCase()) as HopperSound, 44100) },
  { kit: "Smudgy", item: paintItem, effect: "paintHit", anims: ["hitH", "hitL"], cues: ["flick", "splat"], sounds: ["smudgySwish", "smudgySplash"], prop: "LMNQfgijUVWPRK12345678" /* (the brush: its handle, ferrule and bristles, the yellow paint on it and the flecks flying off) */, lines: SMUDGY_LINES.kingAttack, wave: (n) => smudgySound(n.replace(/^smudgy/, "").replace(/^./, (c) => c.toLowerCase()) as SmudgySound, 44100) },
  { kit: "Moo", item: moonItem, effect: "moonHit", anims: ["hitH", "hitL"], cues: ["beam", "shine"], sounds: ["mooBeam", "mooZap"], prop: "wKL" /* (the moon's small beam: its white core, pale shaft and rim) */, lines: MOO_LINES.kingAttack, wave: (n) => mooSound({ mooBeam: "beam", mooZap: "zap" }[n] as MooSound, 44100) },
  { kit: "Gardener", item: waterItem, effect: "waterHit", anims: ["hitH", "hitL"], cues: ["jet", "spurt"], sounds: ["gardenerJet", "gardenerSpurt"], prop: "JKLMk1234" /* (the brass nozzle, the water and the drops thrown off it) */, lines: GARDENER_LINES.kingAttack, wave: (n) => gardenerSound(n.replace(/^gardener/, "").replace(/^./, (c) => c.toLowerCase()) as GardenerSound, 44100) },
  { kit: "Boingo the Clown", item: pieItem, effect: "pieHit", anims: ["hitH", "hitL"], cues: ["splat", "squeak"], sounds: ["clownSplat", "clownSqueak"], prop: "wWXoOrSsE", lines: CLOWN_LINES.kingAttack, wave: (n) => clownSound(n.replace(/^clown/, "").replace(/^./, (c) => c.toLowerCase()) as ClownSound, 44100) },
  // (Chandy's rifle and its energy, and its burst: only they pass his snout. His shot, then its crackle.)
  { kit: "Chandy", item: zapItem, effect: "zapHit", anims: ["hitH", "hitL"], cues: ["fire", "spark"], sounds: ["chandyShot", "chandySpark"], prop: "LMNnGHIJjqFOQ", lines: "later", wave: (n) => chandySound(n.replace(/^chandy/, "").replace(/^./, (c) => c.toLowerCase()) as ChandySound, 44100) },
  // (Birdie's train, its nose's flash and its shadow, and Armored Birdie's plates, headlights and beam: he sits back, his head and wings
  // clear of the king. His teeoo every third hit, as on his check.)
  { kit: "Birdie", item: bumpItem, effect: "bumpHit", anims: ["hitH", "hitL"], cues: ["flash", undefined, undefined], sounds: ["birdieTeeoo", undefined, undefined], prop: "uvyYmnNOqjlJWzZGwVt", lines: "later", wave: (n) => birdieSound(n.replace(/^birdie/, "").replace(/^./, (c) => c.toLowerCase()) as BirdieSound, 44100) },
  // (The Stranger's blades, their guards, grips and auras (the ice's white edge too), and their arcs: his coat, hands and hair clear of
  // the king. A slash every hit.)
  { kit: "Stranger", item: cutItem, effect: "cutHit", anims: ["hitH", "hitL"], cues: ["slash"], sounds: ["strangerSlash"], prop: "pPqQysSvVWACDZ6789", lines: "later", wave: (n) => strangerSound(n.replace(/^stranger/, "").replace(/^./, (c) => c.toLowerCase()) as StrangerSound, 44100) },
  // (The Hidden Boss's red book, its gold bands, its pages and the page dust off it (Dec 17): his fist on its edge, his body clear of the
  // king. His slam, then a rustle, by turns. No lines yet: his are real quotes, docs/rules/eric.md.)
  { kit: "Hidden Boss", item: pageItem, effect: "pageHit", anims: ["hitH", "hitL"], cues: ["slam", "lift"], sounds: ["recluseShut", "recluseRustle"], prop: "1234567YOAC", lines: "later", wave: (n) => recluseSound(n.replace(/^recluse/, "").replace(/^./, (c) => c.toLowerCase()) as RecluseSound, 44100) },
];

/** How far the drawing reaches toward the king (squares from his feet), over the pixels whose key passes `keep`. */
function reach(ka: KingAttackKit, f: Anim["frames"][number], keep: (k: string) => boolean = () => true): number {
  const keys = frameKeys(ka.ch, f);
  let most = -Infinity;
  keys.forEach((row, y) =>
    row.forEach((k, x) => {
      if (!k || !keep(k) || y >= ka.ch.foot[1] + 1) return;
      most = Math.max(most, (ka.facesLeft ? ka.ch.foot[0] - x : x - ka.ch.foot[0]) / ka.perSquare);
    }),
  );
  return most;
}

describe("the relentless assaults: Sawyer saws, Wrangler cracks his lasso, Boingo pies, Big Boy bonks, Ginger jabs, Grex fires, Chub pelts carrots, Smudgy flicks paint (Eric, Oct 18-19); Chandy fires, Birdie rams, the Stranger cuts (Nov 28)", () => {
  for (const a of ASSAULTS)
    for (const ka of kingAttacks(bossKit(a.kit)!))
      describe(`${a.kit} (${ka.ch.id}: ${ka.anim})`, () => {
        const kit = bossKit(a.kit)!;
        const anim = ka.ch.anims[ka.anim]!;
        /** The cue on the i-th hit, by its rule. */
        const cueOf = (i: number) => a.cues[i % a.cues.length];

        it("lands a hit on each of the shared hits, its cues in turn, lasting the attack exactly, gone at the end", () => {
          expect(anim.loop).toBe(false);
          expect(animLength(anim)).toBe(KING_ATTACK.ms);
          const s = starts(anim);
          // A frame starts on each hit, its cue the rule's; the hits' cues fall on no other frame from the first hit on.
          expect(kingAttackHits().map((t) => anim.frames[s.indexOf(t)]?.cue)).toEqual(kingAttackHits().map((_, i) => cueOf(i)));
          const cued = anim.frames.flatMap((f, i) => (f.cue && a.cues.includes(f.cue) && s[i]! >= KING_ATTACK.lashAt ? [s[i]] : []));
          expect(cued).toEqual(kingAttackHits().filter((_, i) => cueOf(i)));
          expect(anim.frames[0]!.layers).toEqual([]);
          expect(anim.frames.at(-1)!.layers).toEqual([]);
        });

        it("plays his own sounds on its hits, never the same twice running, and all ten together stay under a move", () => {
          expect(a.cues.map((c) => c && kit.sounds[c])).toEqual(a.sounds);
          // (Two cues by turns: two sounds. One cue, or one every third: the same each time, by its rule.)
          if (a.cues.length === 2) expect(a.sounds[0]).not.toBe(a.sounds[1]);
          // Every cue in it has one of his sounds.
          for (const f of anim.frames) if (f.cue) expect(kit.sounds[f.cue], f.cue).toBeTruthy();
          const rate = 44100;
          const hits = kingAttackHits();
          const mix = new Float32Array(Math.ceil(((hits.at(-1)! - hits[0]! + 1000) / 1000) * rate));
          hits.forEach((t, i) => {
            const name = a.sounds[i % a.sounds.length];
            if (!name) return;
            const w = a.wave(name);
            const at = Math.round(((t - hits[0]!) / 1000) * rate);
            for (let j = 0; j < w.length && at + j < mix.length; j++) mix[at + j]! += w[j]!;
          });
          let peak = 0;
          let sum = 0;
          const span = Math.round(((hits.at(-1)! - hits[0]!) / 1000) * rate);
          for (let j = 0; j < span; j++) {
            peak = Math.max(peak, Math.abs(mix[j]!));
            sum += mix[j]! * mix[j]!;
          }
          expect(peak).toBeLessThan(MOVE_PEAK);
          expect(10 * Math.log10(sum / span)).toBeLessThan(MOVE_MEAN_DB);
        });

        /** Its frames that land the hits. */
        const hitFrames = () => {
          const s = starts(anim);
          return anim.frames.filter((_, i) => kingAttackHits().includes(s[i]!));
        };

        it("reaches past the middle of the king's square on each hit, his body clear of it (only his prop gets there)", () => {
          for (const f of hitFrames()) {
            const r = reach(ka, f);
            expect(r).toBeGreaterThan(ka.stand);
            expect(r).toBeLessThan(ka.stand + 0.5);
            // Nothing but the prop (and what flies off it) in the middle of the king's square, where the king is drawn.
            expect(reach(ka, f, (k) => !a.prop.includes(k) && k !== "k" && k !== "@")).toBeLessThanOrEqual(ka.stand - 0.35);
          }
        });

        it("draws in its palette, nothing cut off at its frame's edge, standing on its feet", () => {
          const ch = ka.ch;
          for (const [name, part] of Object.entries(ch.parts)) for (const row of part.grid) for (const k of row) if (k !== "." && k !== " " && k !== "@") expect(ch.palette, `${name}: "${k}"`).toHaveProperty(k);
          anim.frames.forEach((f, i) => {
            for (const fr of [f]) for (const [, , k] of fr.specks ?? []) expect(ch.palette, `frame ${i + 1}: speck "${k}"`).toHaveProperty(k);
            expect(renderFrame(ch, f).data.length).toBe(ch.w * ch.h * 4);
            const keys = frameKeys(ch, f);
            const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
            expect(edge.filter(Boolean), `kingAttack frame ${i + 1}`).toEqual([]);
          });
          const first = hitFrames()[0]!;
          const [fx, fy] = ch.foot;
          // (The art's ground point: its ground shadow, as its art draws it, lies on it. Where he's drawn the shadow is left out: sprite.ts `Character.boss`.)
          expect(frameKeys({ ...ch, boss: undefined }, first)[fy - 1]!.slice(fx - 10, fx + 10).some(Boolean)).toBe(true);
        });

        it("hits the king's square from his side, in turn, each about 200 ms and ending empty", () => {
          expect(ka.hit("e1", 0, "L", 7)).toEqual({ square: "e1", name: a.effect, anim: `${a.anims[0]}L`, since: 7 });
          expect(ka.hit("a3", 1, "R", 7).anim).toBe(`${a.anims[1]}R`);
          for (let i = 0; i < KING_ATTACK.lashes; i++)
            for (const side of ["L", "R"] as const) {
              const fx = EFFECTS[a.effect].ch.anims[ka.hit("e1", i, side, 0).anim!]!;
              expect(fx.loop).toBe(false);
              expect(animLength(fx)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
              expect(fx.frames.at(-1)!.specks ?? []).toEqual([]);
              for (const fr of fx.frames) for (const [x, y, k] of fr.specks ?? []) {
                expect(EFFECTS[a.effect].ch.palette).toHaveProperty(k);
                expect(x >= 0 && y >= 0 && x < 32 && y < 32).toBe(true);
              }
            }
        });

        it("has his lines for it, said every time (or none yet: Eric's call)", () => {
          if (a.lines === "later") {
            expect(kit.lines.kingAttack).toBeUndefined();
            expect(kit.chance.kingAttack).toBeUndefined();
            return;
          }
          expect(a.lines?.length).toBeGreaterThan(0);
          expect(kit.chance.kingAttack).toBe(1);
        });
      });
});

/**
 * Timber's (Nov 2: he was the one boss without one; the art's notes, scripts/boss-art/out/timber-king-attack-nov2.md on
 * claude/boss-art): his hammer's whacks and knocks in turn on the first eight hits, then the plank's bat and its smash; his own
 * wood sounds for every cue (his attack's own map: his kit's `whack` is the gnaw), wood chips off the king's square each hit.
 */
describe("Timber's attack on a king (Nov 2)", () => {
  const kit = bossKit("Timber")!;
  const ka = kit.kingAttack!;
  const anim = ka.ch.anims[ka.anim]!;
  const s = starts(anim);
  const hits = anim.frames.flatMap((f, i) => (kingAttackHits().includes(s[i]!) ? [f] : []));

  it("is his kit's, drawn facing our left, 40 frame pixels a square, 1.15 squares off; lasting the attack exactly, empty at both ends", () => {
    expect(ka).toMatchObject({ anim: "kingAttack", perSquare: 40, stand: 1.15, facesLeft: true });
    expect(anim.loop).toBe(false);
    expect(animLength(anim)).toBe(KING_ATTACK.ms);
    expect(anim.frames[0]!.layers).toEqual([]);
    expect(anim.frames.at(-1)!.layers).toEqual([]);
  });

  it("lands a hit on each of the shared hits: whack, knock four times (his hammer), then the plank's bat (a whack) and its smash (a thump)", () => {
    expect(hits).toHaveLength(KING_ATTACK.lashes);
    expect(hits.map((f) => f.cue)).toEqual(["whack", "knock", "whack", "knock", "whack", "knock", "whack", "knock", "whack", "thump"]);
  });

  it("has a sound for every cue in it, his own (timber-sounds.ts), as the art's notes map them", () => {
    const cues = [...new Set(anim.frames.flatMap((f) => (f.cue ? [f.cue] : [])))].sort();
    expect(cues).toEqual(["chitter", "hup", "knock", "slide", "swoosh", "thump", "whack"]);
    for (const c of cues) expect(ka.sounds?.[c], c).toMatch(/^timber[A-Z]/);
    expect(ka.sounds).toEqual({ swoosh: "timberSwoosh", thump: "timberThump", whack: "timberWhack", knock: "timberKnock", slide: "timberSlide", chitter: "timberChitter", hup: "timberHup" });
    // (His kit's own `whack` is still the gnaw as he takes a piece: the attack's map doesn't change it.)
    expect(kit.sounds.whack).toBe("timberGnaw");
    // All ten hits' sounds together stay under a move.
    const rate = 44100;
    const at0 = kingAttackHits()[0]!;
    const span = Math.round(((kingAttackHits().at(-1)! - at0) / 1000) * rate);
    const mix = new Float32Array(span + rate);
    hits.forEach((f, i) => {
      const w = timberSound(ka.sounds![f.cue!]!.replace(/^timber/, "").replace(/^./, (c) => c.toLowerCase()) as TimberSound, rate);
      const at = Math.round(((kingAttackHits()[i]! - at0) / 1000) * rate);
      for (let j = 0; j < w.length && at + j < mix.length; j++) mix[at + j]! += w[j]!;
    });
    let peak = 0;
    let sum = 0;
    for (let j = 0; j < span; j++) {
      peak = Math.max(peak, Math.abs(mix[j]!));
      sum += mix[j]! * mix[j]!;
    }
    expect(peak).toBeLessThan(MOVE_PEAK);
    expect(10 * Math.log10(sum / span)).toBeLessThan(MOVE_MEAN_DB);
  });

  it("reaches past the middle of the king's square on each hit (his hammer or plank), his body clear of it", () => {
    for (const f of hits) {
      expect(reach(ka, f)).toBeGreaterThan(ka.stand);
      // (His body (fur, muzzle, face, hat, vest, belt, tail) never over the king's middle: only the hammer, the plank and what flies off
      // them. His hammer is short (the art's kit, stand 1.15): his paw on its handle comes within a fifth of a square of it, the others'
      // bodies stay 0.35 off.)
      expect(reach(ka, f, (k) => "abcdemnNxvXwWoOLlEFGKYyZPBtuUViqQ".includes(k))).toBeLessThanOrEqual(ka.stand - 0.2);
    }
  });

  it("chips fly off the king's square each hit, from his side: up and out for a whack, sideways for a knock or the bat, a big burst for the smash", () => {
    expect(ka.hit).toBe(chipItem);
    expect(Array.from({ length: KING_ATTACK.lashes }, (_, i) => ka.hit("e1", i, "L", 0).anim)).toEqual(["hitUL", "hitSL", "hitUL", "hitSL", "hitUL", "hitSL", "hitUL", "hitSL", "hitSL", "hitXL"]);
    expect(ka.hit("a3", 9, "R", 7)).toEqual({ square: "a3", name: "chipHit", anim: "hitXR", since: 7 });
    for (let i = 0; i < KING_ATTACK.lashes; i++)
      for (const side of ["L", "R"] as const) {
        const fx = EFFECTS.chipHit.ch.anims[ka.hit("e1", i, side, 0).anim!]!;
        expect(fx.loop).toBe(false);
        expect(animLength(fx)).toBeLessThanOrEqual(KING_ATTACK.lashEveryMs + 50);
        expect(fx.frames.at(-1)!.specks ?? []).toEqual([]);
        expect(fx.frames[1]!.specks!.length).toBeGreaterThan(8);
        for (const fr of fx.frames)
          for (const [x, y, k] of fr.specks ?? []) {
            expect(EFFECTS.chipHit.ch.palette).toHaveProperty(k);
            expect(x >= 0 && y >= 0 && x < 32 && y < 32).toBe(true);
          }
      }
    // (The smash's burst is the biggest.)
    const n = (a: string) => EFFECTS.chipHit.ch.anims[a]!.frames[1]!.specks!.length;
    expect(n("hitXL")).toBeGreaterThan(n("hitUL"));
  });
});

/**
 * Dash's (Nov 6; Eric: "when you blunder, all bosses are supposed to jump on the board and attack; he never had that built"): he
 * dashes in from his side with his trail, swipes his claws at the king ten times, high and low, and dashes off; his whoosh and his
 * snap in turn, a pop on the king's square each hit.
 */
describe("Dash's attack on a king (Nov 6)", () => {
  const kit = bossKit("Dash")!;
  const ka = kit.kingAttack!;
  const anim = ka.ch.anims[ka.anim]!;
  const s = starts(anim);
  const hits = anim.frames.flatMap((f, i) => (kingAttackHits().includes(s[i]!) ? [f] : []));

  it("is his kit's, facing our left, 48 frame pixels a square, a square off; lasting the attack exactly, empty at both ends", () => {
    expect(ka).toMatchObject({ anim: "kingAttack", perSquare: 48, stand: 1, facesLeft: true });
    expect(animLength(anim)).toBe(KING_ATTACK.ms);
    expect(anim.frames[0]!.layers).toEqual([]);
    expect(anim.frames.at(-1)!.layers).toEqual([]);
    // (In by the time the attack lands; off by the time it leaves.)
    expect(s.findIndex((t) => t >= KING_ATTACK.landAt)).toBeGreaterThan(0);
  });

  it("swipes on each of the shared hits, a whoosh and a snap in turn (his own sounds), all ten under a move", () => {
    expect(hits).toHaveLength(KING_ATTACK.lashes);
    expect(hits.map((f) => f.cue)).toEqual(kingAttackHits().map((_, i) => (i % 2 ? "snap" : "whoosh")));
    expect([kit.sounds.whoosh, kit.sounds.snap, kit.sounds.zip, kit.sounds.skid]).toEqual(["dashWhoosh", "dashSnap", "dashZip", "dashSqueak"]);
    for (const f of anim.frames) if (f.cue) expect(kit.sounds[f.cue], f.cue).toBeTruthy();
    // (His own claw marks, high then low, from his side: Grex's fireball pops until Nov 11.)
    expect(ka.hit("e1", 0, "L", 7)).toEqual({ square: "e1", name: "clawHit", anim: "hitHL", since: 7 });
    for (const a of ["hitHL", "hitHR", "hitLL", "hitLR"]) expect(EFFECTS.clawHit.ch.anims[a]!.frames.some((f) => (f.specks?.length ?? 0) > 20), a).toBe(true);
    expect(kit.chance.kingAttack).toBe(1);
    expect(DASH_LINES.kingAttack?.length).toBeGreaterThan(0);
  });

  it("his claws' slash reaches past the middle of the king's square on each hit, his body clear of it; nothing cut off at the frame's edge", () => {
    for (const f of hits) {
      expect(reach(ka, f)).toBeGreaterThan(ka.stand);
      expect(reach(ka, f)).toBeLessThan(ka.stand + 0.5);
      // (Only the slash's white and orange streaks get there: his fur, jacket, cap and clock stay a fifth of a square off.)
      expect(reach(ka, f, (k) => !"OHN".includes(k))).toBeLessThanOrEqual(ka.stand - 0.2);
    }
    const ch = ka.ch;
    anim.frames.forEach((f, i) => {
      for (const [, , k] of f.specks ?? []) expect(ch.palette, `frame ${i + 1}: speck "${k}"`).toHaveProperty(k);
      const keys = frameKeys(ch, f);
      const edge = [...keys[0]!, ...keys[ch.h - 1]!, ...keys.map((r) => r[0]), ...keys.map((r) => r[ch.w - 1])];
      expect(edge.filter(Boolean), `kingAttack frame ${i + 1}`).toEqual([]);
    });
  });
});

/**
 * Where each attacker looks (Eric, Oct 18: Wrangler "looks like he's hitting him without looking"): in every hit frame,
 * the features of his face (the keys below, in his head part as drawn: flipped if its layer is) against the middle of
 * the whole head. A head turned to one side (Sawyer, Wrangler, Grex) or eyes glancing (Big Boy, Ginger) must point
 * the way his prop goes, toward the king (`facesLeft`: our left), by most of a pixel; a face drawn front on (Boingo,
 * Hollow, Alfil, as all their art) must be front on, so it can't be turned away either. Then, on the board, for a king
 * on every file: his drawing is mirrored exactly when that keeps his face and his prop toward the king.
 */
/** `face`: for a figure drawn in one part (the Stranger), the keys of his head (skin, hair) whose middle is his head's middle. */
const FACES: Record<string, { keys: string; front?: boolean; head?: string; gaze?: true; face?: string }> = {
  "Boingo the Clown": { keys: "eE", front: true },
  Ginger: { keys: "e" },
  Jefferson: { keys: "u" },
  Hollow: { keys: "eE", front: true },
  "Big Boy": { keys: "e" },
  Sawyer: { keys: "wx" },
  Wrangler: { keys: "we" },
  Alfil: { keys: "wx", front: true },
  // (Chub's eye, in his own head: the rabbit's, not Chirp's.)
  "Chub & Chirp": { keys: "xw", head: "rabbitHead" },
  // (Smudgy's eyes are layers of their own, each posed by where its pupil looks: toward the king, forward and down.)
  Smudgy: { keys: "", gaze: true },
  // (Moo's eyes are layers of their own too, each posed by where its pupil looks: toward the king, level.)
  Moo: { keys: "", gaze: true },
  // (Puddles' eyes are layers of their own, but his face is turned in three quarters: his nostrils, in his muzzle's end, are toward the king.)
  Gardener: { keys: "y" },
  // (Babur's face is turned toward the king as he bats each balloon: his amber eyes and his nose.)
  Tiger: { keys: "yYn" },
  // (Folio's head is a paper crane's in profile, its beak toward the king: its eye sits at the middle of its head, so it reads as
  // front on, never turned away.)
  Folio: { keys: "x", front: true },
  // (Timber's face is turned a little to our left, toward the board, as all his art is: his eyes, nose and mouth.)
  Timber: { keys: "xX" },
  // (Dash's face is turned to our left, toward the board, as all his art is: his nose.)
  Dash: { keys: "n" },
  // (Don Dough's face is turned to our right, toward the board, as all his art is: his nose at his muzzle's end.)
  "Don Dough": { keys: "nN", head: "zk:head" },
  // (Chandy in profile, facing our right as he fires: his teeth along his snout, toward the king.)
  Chandy: { keys: "wW" },
  // (Bramble's face is turned to our left, toward the board, as all his art is: his nose at his muzzle's end.)
  Bramble: { keys: "n" },
  // (Birdie in profile on his train, facing our left: his eye, toward the front of his head and body.)
  Birdie: { keys: "x", head: "bird:" },
  // (The Stranger faces front, as all his art does: his ember and ice eyes either side of his face.)
  Stranger: { keys: "ri", front: true, head: "fig:", face: "abcd" },
  // (The Hidden Boss faces front, as all his art does: his eyes either side of his face.)
  "Hidden Boss": { keys: "x", front: true, head: "head:" },
  // (The holiday dungeon's minions, Dec 18. The gingerbread man faces front, as all his art does: his icing eyes either side of his face.)
  "Gingerbread Man": { keys: "e", front: true },
  // (The little snowman's carrot nose points to our right, toward the king, as in all his art.)
  "Little Snowman": { keys: "c" },
  // (The little reindeer's head is turned to our right, toward the king, as in all his art: his nose at his muzzle's end.)
  "Little Reindeer": { keys: "nN" },
  // (Santa is turned to our right, toward the king, as in all his art: his eyes sit right of his head's middle.)
  Santa: { keys: "x" },
  // (The Abominable Snowman is turned to our right, toward the king, as in all his art: his eyes sit right of his head's middle.)
  "Abominable Snowman": { keys: "x" },
};
/** Where his eyes look in a frame (the mean of his two pupils' x, in eye pixels; - toward our left), from the eye layers' own poses. */
function gazeTurn(f: Anim["frames"][number]): number {
  const gaze = f.layers.flatMap((l) => {
    // (Smudgy's `eyeN:-1,0`; Moo's `eyeNopen-1,0`, the look of the eye then the pupil's x and y.)
    const m = /^eye[NF](?::|(?:open|half|shut|glow|joy))(-?[\d.]+),/.exec(l.part);
    return m ? [Number(m[1])] : [];
  });
  expect(gaze, "both eyes").toHaveLength(2);
  return gaze.reduce((a, b) => a + b, 0) / gaze.length;
}
/** His face's features' middle less his head's middle (head pixels; + to our right) in a frame. */
function faceTurn(ka: KingAttackKit, f: Anim["frames"][number], keys: string, head = "head", face?: string): number {
  const layer = f.layers.find((l) => l.part.startsWith(head));
  expect(layer, "a head").toBeTruthy();
  let grid = ka.ch.parts[layer!.part]!.grid.map((r) => [...r]);
  if (layer!.flipX) grid = grid.map((r) => r.reverse());
  let all = 0, n = 0, feat = 0, m = 0;
  grid.forEach((row) =>
    row.forEach((k, x) => {
      if (k === "." || k === " ") return;
      if (!face || face.includes(k)) {
        all += x;
        n++;
      }
      if (keys.includes(k)) {
        feat += x;
        m++;
      }
    }),
  );
  expect(m).toBeGreaterThan(0);
  return feat / m - all / n;
}

describe("each attacker looks at the king he hits (Eric, Oct 18)", () => {
  for (const [name, kit] of Object.entries(BOSS_KITS)) {
    const ka = kit.kingAttack;
    if (!ka) continue;
    it(`${name}: his face toward the king in every hit, on either side of the board`, () => {
      const face = FACES[name]!;
      const anim = ka.ch.anims[ka.anim]!;
      const s = starts(anim);
      const hits = anim.frames.filter((_, i) => kingAttackHits().includes(s[i]!));
      expect(hits).toHaveLength(KING_ATTACK.lashes);
      const toward = ka.facesLeft ? -1 : 1;
      for (const f of hits) {
        const d = face.gaze ? gazeTurn(f) : faceTurn(ka, f, face.keys, face.head, face.face);
        if (face.front) expect(Math.abs(d), `${name} front on`).toBeLessThan(0.75);
        else expect(d * toward, `${name} turned toward the king`).toBeGreaterThanOrEqual(0.75);
      }
      for (let col = 0; col < 8; col++) {
        const p = kingAttackPlace(ka, col, 4);
        // On screen: his drawing's way, mirrored or not, is the way to the king from where he stands.
        expect(toward * (p.mirrored ? -1 : 1)).toBe(p.left ? 1 : -1);
        expect(p.from).toBe(p.left ? "L" : "R");
      }
    });
  }
});

/**
 * Where an attack goes for a king on any square (Eric, Oct 18: "nothing gets smushed on a phone"), either way up: on
 * the side toward the board's middle, his prop on the king, his feet on the king's row, never rising more than
 * ATTACK_ROOM_ABOVE over the board's top (a phone's boss bar is above it), drawn smaller only near the top, and then
 * shrunk toward the edge of the king's middle (KING_MIDDLE): his body, outside it at full size (the test above), stays
 * outside it, and his prop still reaches the king (within a fifth of a square of his middle, or past it).
 */
describe("an attack's place on the board, at every square", () => {
  for (const [name, kit] of Object.entries(BOSS_KITS))
    for (const ka of kingAttacks(kit)) {
    it(`${name} (${ka.ch.id}: ${ka.anim}): on the board at all 64 squares, both ways up`, () => {
      const rise = (ka.ch.foot[1] - attackTop(ka)) / ka.perSquare;
      // His prop's reach past the king's middle (squares, at full size), from the reach test above.
      const anim = ka.ch.anims[ka.anim]!;
      const s = starts(anim);
      const hitFrame = anim.frames.find((_, i) => s[i] === KING_ATTACK.lashAt)!;
      const past = reach(ka, hitFrame) - ka.stand;
      expect(past).toBeGreaterThan(0);
      for (const orientation of ["white", "black"] as const)
        for (let f = 0; f < 8; f++)
          for (let r = 0; r < 8; r++) {
            const col = orientation === "white" ? f : 7 - f;
            const row = orientation === "white" ? 7 - r : r;
            const p = kingAttackPlace(ka, col, row);
            const at = `${"abcdefgh"[f]}${r + 1} ${orientation}`;
            expect(p.left, at).toBe(col >= 4);
            // Never more than the room above the board, landed (his drop-in and leap above it are clipped).
            const top = row + 0.96 - rise * p.scale;
            expect(top, at).toBeGreaterThanOrEqual(-ATTACK_ROOM_ABOVE - 1e-9);
            expect(p.clipTop, at).toBeGreaterThanOrEqual(0);
            expect(p.box.y + p.box.h * p.clipTop, at).toBeGreaterThanOrEqual(-ATTACK_ROOM_ABOVE - 1e-9);
            // Full size from the third row from the top down (a phone's bar is above the top two); never below half.
            if (row >= 2) expect(p.scale, at).toBe(1);
            expect(p.scale, at).toBeGreaterThanOrEqual(0.5);
            // Shrunk toward the edge of the king's middle: his feet on its row, his prop still on the king.
            const footX = p.box.x + p.box.w * (p.mirrored ? 1 - ka.ch.foot[0] / ka.ch.w : ka.ch.foot[0] / ka.ch.w);
            const footY = p.box.y + p.box.h * (ka.ch.foot[1] / ka.ch.h);
            expect(footY, at).toBeCloseTo(row + 0.96, 6);
            expect(Math.abs(footX - (col + 0.5)), at).toBeCloseTo(KING_MIDDLE + (ka.stand - KING_MIDDLE) * p.scale, 6);
            expect((past + KING_MIDDLE) * p.scale - KING_MIDDLE, at).toBeGreaterThan(-0.2);
            // Within the board's width, give or take half a square at its sides.
            expect(p.box.x, at).toBeGreaterThanOrEqual(-0.5);
            expect(p.box.x + p.box.w, at).toBeLessThanOrEqual(8.5);
          }
    });
  }
});

describe("the God King's Last Stand against a boss's attack", () => {
  it("lands his blows on its lashes (a jolt each), as long as his usual Last Stand", () => {
    const usual = GOD_KING.anims.lastStand!;
    const attacked = GOD_KING.anims.lastStandAttacked!;
    expect(animLength(attacked)).toBe(animLength(usual));
    const s = starts(attacked).map((t) => t + LAST_STAND.fallAt);
    const jolts = attacked.frames.flatMap((f, i) => (f.shake && s[i]! >= LAST_STAND.slideAt && s[i]! < LAST_STAND.staggerAt ? [s[i]] : []));
    expect(jolts).toEqual(lastStandAttackHits());
  });
});

describe("the attack on a king's moments (kingAttackBeat)", () => {
  it("counts the lashes, flashes on each, darkens, then topples and fades at the end", () => {
    expect(kingAttackBeat(0)).toMatchObject({ hit: -1, lit: false, dim: 0, topple: 0, gone: 0 });
    const hits = kingAttackHits();
    expect(kingAttackBeat(hits[0]!)).toMatchObject({ hit: 0, lit: true });
    expect(kingAttackBeat(hits[0]! + 100)).toMatchObject({ hit: 0, lit: false });
    expect(kingAttackBeat(hits[9]! + 10)).toMatchObject({ hit: 9, dim: 1, topple: 0 });
    expect(kingAttackBeat(KING_ATTACK.ms).topple).toBe(1);
    expect(kingAttackBeat(KING_ATTACK.ms + 400).gone).toBe(1);
  });
});

describe("the eval bar is off for everyone (prefs.ts)", () => {
  const store = new Map<string, string>();
  const g = globalThis as { localStorage?: unknown };
  afterEach(() => {
    store.clear();
    delete g.localStorage;
  });

  it("is off whatever a device stored: a stored choice of on is ignored, and nothing is written", () => {
    g.localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) };
    expect(evalBarOn()).toBe(false);
    store.set("brc.evalBar", "1");
    expect(evalBarOn()).toBe(false);
    expect(store.get("brc.evalBar")).toBe("1");
  });

  it("is off where the device keeps nothing too (private window, blocked storage)", () => {
    g.localStorage = {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    };
    expect(evalBarOn()).toBe(false);
  });
});
