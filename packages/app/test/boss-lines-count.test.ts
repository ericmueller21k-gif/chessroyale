import { describe, expect, it } from "vitest";
import { ALFIL_LINES } from "../src/characters/alfil.ts";
import { BIGBOY_LINES } from "../src/characters/bigboy.ts";
import { BIRDIE_LINES } from "../src/characters/birdie-lines.ts";
import { CHANDY_LINES, CHANDY_MATE_LINES, CHANDY_SHOT_LINES } from "../src/characters/chandy-lines.ts";
import { CLOWN_LINES } from "../src/characters/clown.ts";
import { STACK_START_LINES } from "../src/components/BoingoStack.tsx";
import { STACK_LINES } from "../src/components/Boingo.tsx";
import { DASH_FIT_LINES, DASH_HANG_ON_LINES, DASH_LINES, DASH_LOVE_LINES, DASH_POPOFF_LINES, DASH_RUSH_LINES, DASH_STALL_LINES, DASH_TAP_BORED_LINES, DASH_TAP_JOKE_LINES, DASH_TAP_LINES } from "../src/characters/dash-lines.ts";
import { FOLIO_LINES } from "../src/characters/folio-lines.ts";
import { GARDENER_LINES } from "../src/characters/gardener-lines.ts";
import { GINGER_LINES } from "../src/characters/gingerbread.ts";
import { GREX_LINES } from "../src/characters/grex.ts";
import { HOLLOW_LINES } from "../src/characters/hollow.ts";
import { HOPPER_LINES } from "../src/characters/hopper.ts";
import { MOO_LINES } from "../src/characters/moo.ts";
import { PIG_LINES } from "../src/characters/pig.ts";
import { RECLUSE_CHILD_LINES, RECLUSE_LINES } from "../src/characters/recluse-lines.ts";
import { SAWYER_LINES } from "../src/characters/sawyer.ts";
import { SMUDGY_LINES } from "../src/characters/smudgy.ts";
import { STRANGER_BLADE_FALL_LINES, STRANGER_BLADE_LINES, STRANGER_CYCLONE_LINES, STRANGER_LINES, STRANGER_POOF_LINES, STRANGER_WELL_LINES } from "../src/characters/stranger-lines.ts";
import { TIGER_LINES } from "../src/characters/tiger-lines.ts";
import { TIMBER_LINES } from "../src/characters/timber-lines.ts";
import { ZEBRA_LINES } from "../src/characters/zebra-lines.ts";
import { GOODBYE_LINES, SELECT_LINES } from "../src/characters/boss-select.ts";
import { KING_LINES } from "../src/godKing.ts";
import { FREEZE_LINES } from "../src/components/dice-lines.ts";
import { HOLLOW_BULB_LINES } from "../src/components/Hollow.tsx";

/**
 * Eric, Dec 13: "every boss needs multiple lines for ults and stuff, because otherwise it gets stale." Every boss moment that
 * speaks has several lines: at least 4 for an ultimate's announce (`ultimate`) and a power's announce (`power`), at least 3 for
 * every other moment. Exempt by design (not counted here): the Battle Tower's boss-to-boss banter (TOWER_BANTER), the tower clerk
 * (CLERK_LINES), Zebra's opening by name (OPENING_LINES), the Stranger's floor greeting and farewell (one pair per meeting), and
 * Recluse's 1.e4 line (`introE4`, one verified quote). Guard for docs/rules/eric.md, "Every boss moment has several lines (Eric, Dec 13)".
 */
const ANNOUNCE = new Set(["power", "ultimate"]);
const min = (beat: string) => (ANNOUNCE.has(beat) ? 4 : 3);

const BEAT_OBJECTS: [string, Record<string, unknown>][] = [
  ["Alfil", ALFIL_LINES], ["Big Boy", BIGBOY_LINES], ["Birdie", BIRDIE_LINES], ["Chandy", CHANDY_LINES], ["Clown", CLOWN_LINES],
  ["Dash", DASH_LINES], ["Folio", FOLIO_LINES], ["Gardener", GARDENER_LINES], ["Gingerbread", GINGER_LINES], ["Grex", GREX_LINES],
  ["Hollow", HOLLOW_LINES], ["Hopper", HOPPER_LINES], ["Moo", MOO_LINES], ["Pig", PIG_LINES], ["Recluse", RECLUSE_LINES],
  ["Recluse's child", RECLUSE_CHILD_LINES], ["Sawyer", SAWYER_LINES], ["Smudgy", SMUDGY_LINES], ["Stranger", STRANGER_LINES],
  ["Tiger", TIGER_LINES], ["Timber", TIMBER_LINES], ["Zebra", ZEBRA_LINES],
];

describe("every boss moment has several lines (Eric, Dec 13)", () => {
  for (const [name, obj] of BEAT_OBJECTS) {
    it(`${name}: each moment with lines has at least 4 (ultimate, power) or 3`, () => {
      for (const [beat, lines] of Object.entries(obj)) {
        // Recluse's chant is two sets of two boxes, in turn (Eric's final lines, Nov 13): not padded here.
        if (beat === "chantSay") continue;
        if (!Array.isArray(lines)) continue; // nested sets (Recluse's forms, slash, talk) are counted in their own object
        expect(lines.length, `${name} ${beat}`).toBeGreaterThanOrEqual(min(beat));
      }
    });
  }

  it("the Dash clock lines, the stall, the tap and the hang on, rush and pop-off lines each have 3", () => {
    const sets: [string, readonly unknown[]][] = [
      ["DASH_RUSH.warn", DASH_RUSH_LINES.warn], ["DASH_RUSH.done", DASH_RUSH_LINES.done], ["DASH_RUSH.close", DASH_RUSH_LINES.close],
      ["DASH_RUSH.far", DASH_RUSH_LINES.far], ["DASH_RUSH.fail", DASH_RUSH_LINES.fail], ["DASH_STALL.slam", DASH_STALL_LINES.slam],
      ["DASH_STALL.brag", DASH_STALL_LINES.brag], ["DASH_STALL.jk", DASH_STALL_LINES.jk], ["DASH_HANG_ON.start", DASH_HANG_ON_LINES.start],
      ["DASH_HANG_ON.cheetah", DASH_HANG_ON_LINES.cheetah], ["DASH_HANG_ON.almost", DASH_HANG_ON_LINES.almost],
      ["DASH_HANG_ON.sorry", DASH_HANG_ON_LINES.sorry], ["DASH_TAP", DASH_TAP_LINES], ["DASH_TAP_JOKE", DASH_TAP_JOKE_LINES],
      ["DASH_TAP_BORED", DASH_TAP_BORED_LINES], ["DASH_FIT", DASH_FIT_LINES], ["DASH_POPOFF", DASH_POPOFF_LINES], ["DASH_LOVE", DASH_LOVE_LINES],
    ];
    for (const [name, lines] of sets) expect(lines.length, name).toBeGreaterThanOrEqual(3);
  });

  it("Boingo's tower (Dec 14): its start, an ultimate's announce, has 4; each verdict's lines 3", () => {
    expect(STACK_START_LINES.length, "STACK_START").toBeGreaterThanOrEqual(4);
    for (const [outcome, lines] of Object.entries(STACK_LINES)) expect(lines.length, `STACK.${outcome}`).toBeGreaterThanOrEqual(3);
  });

  it("the God King's cues: his announces (Last Stand, blizzard, funhouse, full moon, fire tile, thaw) have 4, every other cue 3", () => {
    const announce = new Set(["lastStand", "blizzard", "funhouse", "fullMoon", "fireTile", "thaw"]);
    for (const [cue, lines] of Object.entries(KING_LINES)) {
      expect(lines.length, `King ${cue}`).toBeGreaterThanOrEqual(announce.has(cue) ? 4 : 3);
    }
  });

  it("the other boss sets: chandy's shot and mate, the Stranger's well, Cyclone and poof, Hollow's bulbs, the dice freeze, goodbyes and select lines have 3", () => {
    const sets: [string, readonly unknown[]][] = [
      ["CHANDY_SHOT", CHANDY_SHOT_LINES], ["CHANDY_MATE", CHANDY_MATE_LINES], ["STRANGER_WELL", STRANGER_WELL_LINES], ["STRANGER_CYCLONE", STRANGER_CYCLONE_LINES], ["STRANGER_POOF", STRANGER_POOF_LINES],
      ["HOLLOW_BULB.forced", HOLLOW_BULB_LINES.forced], ["HOLLOW_BULB.blackout", HOLLOW_BULB_LINES.blackout],
      ["FREEZE.king", FREEZE_LINES.king], ["FREEZE.boss", FREEZE_LINES.boss],
    ];
    for (const [name, lines] of sets) expect(lines.length, name).toBeGreaterThanOrEqual(3);
    for (const [id, lines] of Object.entries(GOODBYE_LINES)) expect(lines.length, `goodbye ${id}`).toBeGreaterThanOrEqual(3);
    for (const [id, lines] of Object.entries(SELECT_LINES)) expect(lines.length, `select ${id}`).toBeGreaterThanOrEqual(3);
  });

  it("the Stranger's Soul Blade: at least 4 as it begins (an ultimate's announce) and 3 as your rook falls (Dec 14)", () => {
    expect(STRANGER_BLADE_LINES.length).toBeGreaterThanOrEqual(4);
    expect(STRANGER_BLADE_FALL_LINES.length).toBeGreaterThanOrEqual(3);
  });
});
