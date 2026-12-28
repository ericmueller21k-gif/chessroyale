/**
 * No boss ever plays another boss's sound (Eric, Nov 18: "I think I noticed a big boy sound reused in chandy, can't do that"; .claude/LESSONS.md,
 * "A boss's sounds are its own"). Chandy shipped with 23 placeholders borrowed from other packs, and Dodge's four "own" names were other
 * packs' sounds under his name. The cause: a placeholder from another pack looked like a sound. So every place a boss maps a sound is
 * checked here, by what the sound is made from, not only its name:
 *
 * - its kit's `sounds` (and any part's own `sounds`, e.g. its king attack), its select sound, its intro's cues, and every power-art
 *   effect drawn in its own effects file;
 * - each sound is either the app's (no boss's name, made from no boss's pack: the app's soft `pop`) or its own: named after its pack
 *   and, when synthesized, made from its own module (sound.ts's MAKE table).
 *
 * A new boss adds its line to PACKS (and its effects file to FX_FILES).
 */
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BOSS_ROSTER, MENU_SOUND } from "@chessroyale/core";
import { makeBossSound } from "../src/characters/boss-sounds.ts";
import { MOVE_MEAN_DB, MOVE_PEAK } from "../src/characters/synth.ts";
import { MENU_CLOSE, MENU_OPEN, MENU_SELECT, MENU_SOUNDS, menuSound } from "../src/menu-sounds.ts";
import { BOSS_KITS, RECLUSE_CHILD_KIT, type BossKit } from "../src/characters/kits.ts";
import { EFFECTS } from "../src/characters/power-art.ts";
import { SELECT_SOUND } from "../src/characters/boss-select.ts";
import { BOSS_INTROS } from "../src/town/shops/challenge.ts";
import * as fxAlfil from "../src/characters/effects/alfil.ts";
import * as fxBigboy from "../src/characters/effects/bigboy.ts";
import * as fxBigboyTower from "../src/characters/effects/bigboy-tower.ts";
import * as fxBoingo from "../src/characters/effects/boingo.ts";
import * as fxBramble from "../src/characters/effects/bramble.ts";
import * as fxBrambleTrap from "../src/characters/effects/bramble-trap.ts";
import * as fxChandy from "../src/characters/effects/chandy.ts";
import * as fxBirdie from "../src/characters/effects/birdie.ts";
import * as fxStranger from "../src/characters/effects/stranger.ts";
import * as fxGingerSuper from "../src/characters/effects/ginger-superice.ts";
import * as fxDash from "../src/characters/effects/dash.ts";
import * as fxFolio from "../src/characters/effects/folio.ts";
import * as fxGardener from "../src/characters/effects/gardener.ts";
import * as fxGinger from "../src/characters/effects/ginger.ts";
import * as fxGrex from "../src/characters/effects/grex.ts";
import * as fxHollow from "../src/characters/effects/hollow.ts";
import * as fxHopper from "../src/characters/effects/hopper.ts";
import * as fxMoo from "../src/characters/effects/moo.ts";
import * as fxPig from "../src/characters/effects/pig.ts";
import * as fxRecluse from "../src/characters/effects/recluse.ts";
import * as fxSawyer from "../src/characters/effects/sawyer.ts";
import * as fxSmudgy from "../src/characters/effects/smudgy.ts";
import * as fxTiger from "../src/characters/effects/tiger.ts";
import * as fxTimber from "../src/characters/effects/timber.ts";
import * as fxZebra from "../src/characters/effects/zebra.ts";
import * as zebraDough from "../src/characters/zebra-dough.ts";
import * as zebraGold from "../src/characters/zebra-gold.ts";

/** Each boss's pack, by its roster id: its sounds' name prefix and its synthesized module (boss-sounds.ts MAKERS). */
const PACKS: Record<string, { prefix: string; module: string }> = {
  gingerbread: { prefix: "ginger", module: "ginger" },
  clown: { prefix: "clown", module: "clown" },
  grex: { prefix: "grex", module: "grex" },
  hollow: { prefix: "hollow", module: "hollow" },
  bigboy: { prefix: "bigboy", module: "bigBoy" },
  sawyer: { prefix: "sawyer", module: "sawyer" },
  pig: { prefix: "pig", module: "pig" },
  alfil: { prefix: "alfil", module: "alfil" },
  hopper: { prefix: "hopper", module: "hopper" },
  smudgy: { prefix: "smudgy", module: "smudgy" },
  moo: { prefix: "moo", module: "moo" },
  gardener: { prefix: "gardener", module: "gardener" },
  tiger: { prefix: "tiger", module: "tiger" },
  folio: { prefix: "folio", module: "folio" },
  timber: { prefix: "timber", module: "timber" },
  dash: { prefix: "dash", module: "dash" },
  zebra: { prefix: "zebra", module: "zebra" },
  chandy: { prefix: "chandy", module: "chandy" },
  birdie: { prefix: "birdie", module: "birdie" },
  stranger: { prefix: "stranger", module: "stranger" },
  bramble: { prefix: "bramble", module: "bramble" },
  recluse: { prefix: "recluse", module: "recluse" },
  // (The holiday dungeon's minions, Dec 17: no sounds yet. A sound of theirs would be named after these and made from its own module.)
  "gingerbread-man": { prefix: "gingerbreadMan", module: "gingerbreadMan" },
  "little-snowman": { prefix: "littleSnowman", module: "littleSnowman" },
  "little-reindeer": { prefix: "littleReindeer", module: "littleReindeer" },
  // (The Abominable Snowman, Dec 21: no sounds yet, as the minions.)
  "abominable-snowman": { prefix: "abominableSnowman", module: "abominableSnowman" },
  // (Santa, Dec 18: no sounds yet. His pack will be named after this and made from its own module.)
  santa: { prefix: "santa", module: "santa" },
};

/** Each boss's effects files (its board art), by roster id. */
const FX_FILES: Record<string, readonly object[]> = {
  alfil: [fxAlfil],
  bigboy: [fxBigboy, fxBigboyTower],
  clown: [fxBoingo],
  bramble: [fxBramble, fxBrambleTrap],
  chandy: [fxChandy],
  birdie: [fxBirdie],
  stranger: [fxStranger],
  dash: [fxDash],
  folio: [fxFolio],
  gardener: [fxGardener],
  gingerbread: [fxGinger, fxGingerSuper],
  grex: [fxGrex],
  hollow: [fxHollow],
  hopper: [fxHopper],
  moo: [fxMoo],
  pig: [fxPig],
  recluse: [fxRecluse],
  sawyer: [fxSawyer],
  smudgy: [fxSmudgy],
  tiger: [fxTiger],
  timber: [fxTimber],
  zebra: [fxZebra, zebraDough, zebraGold],
};

/** What each synthesized sound is made from, by name: sound.ts's MAKE table (read as boss-sounds-finite.test.ts does). */
const src = readFileSync(new URL("../src/sound.ts", import.meta.url), "utf8");
const start = src.indexOf("const MAKE:");
const table = src.slice(start, src.indexOf("\n};", start));
const MADE_FROM = new Map<string, string[]>();
for (const line of table.split("\n")) {
  const m = line.match(/^\s+(\w+): \[(.*)\],?$/);
  if (m) MADE_FROM.set(m[1]!, [...m[2]!.matchAll(/\["(\w+)", "\w+"\]/g)].map((x) => x[1]!));
}

const PREFIXES = Object.values(PACKS).map((p) => p.prefix);
const bossPrefixOf = (s: string) => PREFIXES.find((p) => s.startsWith(p) && /[A-Z]/.test(s[p.length] ?? ""));
const BOSS_MODULES = new Set(Object.values(PACKS).map((p) => p.module));

/** Why `id` may not play this sound ("" if it may: its own, or the app's). */
function borrowed(id: string, sound: string): string {
  const own = PACKS[id]!;
  const pre = bossPrefixOf(sound);
  if (pre && pre !== own.prefix) return `${sound} is ${pre}'s`;
  for (const mod of MADE_FROM.get(sound) ?? []) if (BOSS_MODULES.has(mod) && mod !== own.module) return `${sound} is made from ${mod}'s pack`;
  return "";
}

/** Every sound a kit maps: its own `sounds` and any part's (its king attack's). */
function kitSounds(kit: BossKit): string[] {
  const out = Object.values(kit.sounds) as string[];
  for (const v of Object.values(kit)) if (v && typeof v === "object" && "sounds" in v && v !== kit) out.push(...(Object.values((v as { sounds: Record<string, string> }).sounds ?? {}) as string[]));
  return out;
}

/** Every object an effects file exports, a level down too (Chandy's are in one record): the sprites its effects are drawn from. */
function spritesOf(mod: object): Set<unknown> {
  const out = new Set<unknown>();
  for (const v of Object.values(mod)) {
    out.add(v);
    if (v && typeof v === "object") for (const w of Object.values(v)) out.add(w);
  }
  return out;
}

describe("no boss plays another boss's sound", () => {
  it("knows every boss with a kit, and reads sound.ts's table", () => {
    for (const b of BOSS_ROSTER) if (b.kit) expect(PACKS[b.id], `${b.id}: add its pack to PACKS`).toBeTruthy();
    for (const id of Object.keys(SELECT_SOUND)) expect(PACKS[id], `${id}: add its pack to PACKS`).toBeTruthy();
    expect(MADE_FROM.get("mooZap")).toEqual(["moo"]);
    expect(MADE_FROM.size).toBeGreaterThan(200);
  });

  it("its kit's sounds", () => {
    const bad: string[] = [];
    for (const b of BOSS_ROSTER) {
      if (!b.kit) continue;
      const kits = b.id === "recluse" ? [BOSS_KITS[b.kit]!, RECLUSE_CHILD_KIT] : [BOSS_KITS[b.kit]!];
      for (const k of kits) for (const s of kitSounds(k)) if (borrowed(b.id, s)) bad.push(`${b.name}: ${borrowed(b.id, s)}`);
    }
    expect(bad).toEqual([]);
  });

  it("its select sound and its intro's cues", () => {
    const bad: string[] = [];
    for (const [id, s] of Object.entries(SELECT_SOUND)) if (borrowed(id, s)) bad.push(`${id} select: ${borrowed(id, s)}`);
    for (const [id, intro] of Object.entries(BOSS_INTROS)) {
      const own = id === "blitz" ? "dash" : id;
      for (const [cue, s] of Object.entries(intro!.cues)) if (borrowed(own, s)) bad.push(`${id} intro ${cue}: ${borrowed(own, s)}`);
    }
    expect(bad).toEqual([]);
  });

  it("its board art's (each power-art effect, by the boss whose effects file draws it)", () => {
    const owner = new Map<unknown, string>();
    for (const [id, mods] of Object.entries(FX_FILES)) for (const m of mods) for (const s of spritesOf(m)) if (s && typeof s === "object") owner.set(s, id);
    const bad: string[] = [];
    for (const [name, fx] of Object.entries(EFFECTS)) {
      const sounds = Object.values(fx.sounds) as string[];
      if (!sounds.length) continue;
      const id = owner.get(fx.ch);
      expect(id, `${name}: whose effects file draws it? (FX_FILES)`).toBeTruthy();
      for (const s of sounds) if (borrowed(id!, s)) bad.push(`${name} (${id}): ${borrowed(id!, s)}`);
    }
    expect(bad).toEqual([]);
  });
});

/**
 * The menu sounds are ours too (Eric, Dec 2: "I don't think we made that sound, right? That was from the pack ... we just need to make
 * our own"): select, open and close are made in code (menu-sounds.ts), nothing of the 8-bit pack they replaced is left, and what made
 * that pack's select grate ("too obnoxious and sharp and loud") stays out: each is short, under a move's knock, and far lower in pitch.
 */
describe("the menu sounds are made in code", () => {
  const RATE = 44100;
  /** A sound's peak, its mean level, its loudest 30 ms (dBFS), its length, and its pitch by zero crossings over the part that sounds. */
  function measure(s: Float32Array) {
    let peak = 0;
    let sum = 0;
    const win = Math.round(RATE * 0.03);
    let run = 0;
    let loudest = 0;
    s.forEach((v, i) => {
      peak = Math.max(peak, Math.abs(v));
      sum += v * v;
      run += v * v - (i >= win ? s[i - win]! ** 2 : 0);
      loudest = Math.max(loudest, run / win);
    });
    let first = -1;
    let last = 0;
    let crossings = 0;
    s.forEach((v, i) => {
      if (Math.abs(v) < peak * 0.05) return;
      if (first < 0) first = i;
      last = i;
    });
    for (let i = first + 1; i <= last; i++) if (s[i]! * s[i - 1]! < 0) crossings++;
    return { peak, db: 10 * Math.log10(sum / s.length), loud30: 10 * Math.log10(loudest), hz: crossings / 2 / ((last - first) / RATE), ms: (s.length / RATE) * 1000 };
  }

  it("select, open and close play no file: each is made by menu-sounds.ts, through the same table as the bosses' sounds", () => {
    for (const [name, made] of [["menuSelect", "select"], ["menuOpen", "open"], ["menuClose", "close"]] as const) {
      expect(MADE_FROM.get(name), name).toEqual(["menu"]);
      expect(src, name).toMatch(new RegExp(`\\n  ${name}: menuPlay\\("${made}"\\),`));
      expect(makeBossSound(["menu", made], RATE)).toBe(menuSound(made, RATE));
    }
    expect(src).not.toContain("/sounds/menu/");
    expect(existsSync(new URL("../public/sounds/menu", import.meta.url))).toBe(false);
  });

  it("the settings pick D for select (Eric, Dec 2: \"I think D is good for the select\") and one of the pairs G, H and I for open and close", () => {
    expect(MENU_SOUND.select).toBe("D");
    expect(MENU_SELECT).toBe("selectD");
    expect(["G", "H", "I"]).toContain(MENU_SOUND.openClose);
    expect([MENU_OPEN, MENU_CLOSE]).toEqual([`open${MENU_SOUND.openClose}`, `close${MENU_SOUND.openClose}`]);
    expect(menuSound("select", RATE)).toBe(menuSound(MENU_SELECT, RATE));
    expect(menuSound("open", RATE)).toBe(menuSound(MENU_OPEN, RATE));
    expect(menuSound("close", RATE)).toBe(menuSound(MENU_CLOSE, RATE));
    expect([...MENU_SOUNDS].sort()).toEqual(["closeG", "closeH", "closeI", "openG", "openH", "openI", "selectD"]);
    // (Each pair is its own: no two opens, and no two closes, much alike.)
    const alike = (x: Float32Array, y: Float32Array) => {
      let [xy, xx, yy] = [0, 0, 0];
      for (let i = 0; i < Math.min(x.length, y.length); i++) [xy, xx, yy] = [xy + x[i]! * y[i]!, xx + x[i]! ** 2, yy + y[i]! ** 2];
      return Math.abs(xy) / Math.sqrt(xx * yy);
    };
    for (const kind of ["open", "close"] as const) {
      const [g, h, i] = (["G", "H", "I"] as const).map((l) => menuSound(`${kind}${l}`, RATE));
      for (const [x, y] of [[g, h], [g, i], [h, i]] as const) expect(alike(x!, y!), kind).toBeLessThan(0.5);
    }
  });

  it("each is short and under a move's knock (its peak under a third of a move's, its loudest 30 ms and its mean level under a move's), its pitch far under the pack's", () => {
    for (const rate of [24000, 44100, 48000]) for (const name of MENU_SOUNDS) for (const v of menuSound(name, rate)) expect(Number.isFinite(v)).toBe(true);
    for (const name of MENU_SOUNDS) {
      const m = measure(menuSound(name, RATE));
      expect(m.peak, `${name} is audible`).toBeGreaterThan(0.05 * MENU_SOUND.level);
      expect(m.peak, `${name} peak`).toBeLessThan(MOVE_PEAK / 3);
      // (A move's mean level is its loudest 30 ms, near enough: the knock is 22 ms long. -19.9 dB against -21.3.)
      expect(m.loud30, `${name} loudest 30 ms`).toBeLessThan(MOVE_MEAN_DB - 1);
      expect(m.db, `${name} mean`).toBeLessThan(MOVE_MEAN_DB - 4);
      // (A bright synth note, never sharp: the pack's select crossed zero like a 4 kHz note.)
      expect(m.hz, `${name} pitch`).toBeGreaterThan(400);
      expect(m.hz, `${name} pitch`).toBeLessThan(2400);
      // (Under 90 ms; the pack's select rang for 283, its open and close about 50.)
      expect(m.ms, `${name} length`).toBeLessThan(90);
    }
    // Every pair is softer than select (its loudest 30 ms), and its close is no louder than its open.
    for (const l of ["G", "H", "I"] as const) {
      expect(measure(menuSound(`open${l}`, RATE)).loud30, l).toBeLessThan(measure(menuSound("selectD", RATE)).loud30);
      expect(measure(menuSound(`close${l}`, RATE)).loud30, l).toBeCloseTo(measure(menuSound(`open${l}`, RATE)).loud30, 0);
    }
  });
});
