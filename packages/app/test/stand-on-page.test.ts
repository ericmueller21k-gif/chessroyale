import { describe, expect, it } from "vitest";
import { ART_KITS, BOSS_KITS, RECLUSE_CHILD_KIT, artOf, placeFacing, type KingAttackKit } from "../src/characters/kits.ts";
import { frameKeys, isGroundShadow, type Character } from "../src/characters/sprite.ts";
import { GOD_KING } from "../src/characters/god-king.ts";
import { STRANGER } from "../src/characters/stranger.ts";
import { BOSS_ART } from "../src/town/pictures.ts";
import { BOSS_ZEBRA } from "../src/town/shops/zebra-don.ts";
import { FOOT_AT, bodyOf, placeOnStage } from "../src/characters/stand.ts";

/** Every module under characters/, loaded with the file (a second and more of loading: no one check is timed on it). */
const MODULES = import.meta.glob<Record<string, unknown>>("../src/characters/*.ts", { eager: true });

/** Every Character a module exports (a table of them too, one level down). */
function charactersIn(mod: Record<string, unknown>): Character[] {
  const out: Character[] = [];
  const isChar = (v: unknown): v is Character => !!v && typeof v === "object" && typeof (v as Character).id === "string" && !!(v as Character).parts && !!(v as Character).anims;
  for (const v of Object.values(mod)) {
    if (isChar(v)) out.push(v);
    else if (v && typeof v === "object") for (const w of Object.values(v as object)) if (isChar(w)) out.push(w);
  }
  return out;
}
/** Whether any frame of any of its animations lays its ground shadow (sprite.ts `isGroundShadow`). */
const laysShadow = (ch: Character) => Object.values(ch.anims).some((a) => a.frames.some((f) => f.layers.some((l) => isGroundShadow(ch, l.part))));
/**
 * The drawings under characters/ that keep a ground shadow of their own, each for its reason: none is a boss's figure.
 * (Effects drawn on the board, and Folio's intro, whose own warm see-through shadow is its paper room's: intro-fx/folio.ts.)
 */
const KEEP_SHADOW: Record<string, string> = {
  balloonLand: "an effect: Babur's balloon on the board",
  "zebra-dough": "an effect: Don Dough's lump on its square",
  "recluse-book": "an effect: the Hidden Boss's book on the board",
  "folio-intro": "its room's own shadow, warm and see-through on the paper floor (no town shadow is drawn under it)",
  "sidekick-tower-shopkeeper": "a sidekick, the town's",
};

/**
 * Every boss stands on the page (Eric, Dec 4): no drawn ground shadow under him wherever the page draws him, and on the select's stage his
 * body's middle over the platform's middle, his soles on one line. docs/decisions/2026-12-04-boss-stage-center.md. And nowhere else either
 * (Eric, Dec 13, the Stranger out of the tower's elevator: "a pure black shadow that's drawn underneath him"): the rule is in the one
 * function every drawing of a frame goes through (sprite.ts `frameKeys`), for every drawing marked a boss's. 2026-12-13-no-boss-black-shadow.md.
 */
describe("bosses standing on the page", () => {
  const kits = Object.entries({ ...BOSS_KITS, ...ART_KITS, child: RECLUSE_CHILD_KIT });
  const attacks = (ka: KingAttackKit | undefined): Character[] => (ka ? [ka.ch, ...(ka.stages ?? []).map((s) => s.ch)] : []);
  const chars = [
    ...kits.flatMap(([, k]) => [k.ch, k.sprite?.ch, k.bar, ...attacks(k.kingAttack)]),
    GOD_KING,
    STRANGER,
    BOSS_ZEBRA,
    ...Object.values(BOSS_ART),
  ]
    .filter((c) => !!c)
    .map((c) => c!);

  // (A test a drawing, each drawn once however many places show it: drawing them all is seconds, and every champion adds to it. Dec 22.)
  it.each([...new Set(chars)].map((ch) => [ch.id, ch] as const))("marks every boss's drawing (the battle's, the bar's, his attack's, the town's, the tower's) and draws none of its ground shadow: %s", (_, ch) => {
    expect(ch.boss, `${ch.id}: marked a boss's`).toBe(true);
    const idle = ch.anims.idle ?? ch.anims[Object.keys(ch.anims)[0]!]!;
    for (const f of idle.frames) {
      const shadowKeys = new Set(f.layers.filter((l) => isGroundShadow(ch, l.part)).flatMap((l) => ch.parts[l.part]!.grid.join("").replace(/[. ]/g, "").split("")));
      // (As every place draws it, the frame as it is: a shadow's own color nowhere in what's drawn. A shadow drawn into a body part would
      // show here too, Eric's "black bar".)
      const keys = frameKeys({ ...ch, halo: undefined }, { ...f, specks: undefined });
      let left = 0;
      for (const row of keys) for (const k of row) if (k !== null && shadowKeys.has(k)) left++;
      expect(left, `${ch.id}: shadow pixels left`).toBe(0);
    }
  });

  it("marks every drawing under characters/ that lays a ground shadow a boss's, but the effects and rooms that keep their own", () => {
    const unmarked = new Set<string>();
    // (Its marks first: only a drawing with neither is drawn to look for a shadow.)
    for (const mod of Object.values(MODULES)) for (const ch of charactersIn(mod)) if (!ch.boss && !KEEP_SHADOW[ch.id] && laysShadow(ch)) unmarked.add(ch.id);
    expect([...unmarked]).toEqual([]);
  });

  it("names each kit's props by parts its idle draws", () => {
    for (const [name, k] of kits) {
      const art = artOf(k);
      const f = art.anims[k.anims.idle ?? "idle"]!.frames[0]!;
      for (const p of k.props ?? []) expect(f.layers.some((l) => l.part.startsWith(p)), `${name}: ${p}`).toBe(true);
    }
  });

  it("stands every boss on the select's stage by his body's middle, his soles on the platform's line, whole on the spot", () => {
    for (const [name, k] of Object.entries(BOSS_KITS)) {
      const art = artOf(k);
      const idle = k.anims.idle ?? "idle";
      const props = [...(k.barProps ?? []), ...(k.props ?? [])];
      const { mirror } = placeFacing(k, art, "stage");
      const body = bodyOf(art, art.anims[idle]!.frames[0]!, props);
      for (const rise of [false, true]) {
        const p = placeOnStage(art, idle, rise, mirror, props);
        const px = p.width / art.w;
        // (His body's middle on the platform's middle, mirrored with him.)
        expect(p.mid, name).toBeCloseTo(mirror ? art.w - body.mid : body.mid, 6);
        expect(p.left + p.mid * px, `${name}: body's middle`).toBeCloseTo(FOOT_AT, 6);
        // (His soles' row's foot on the canvas's bottom less `bottom`: the line the canvas's bottom is set from.)
        expect(p.bottom + (art.h - body.sole - 1) * px, `${name}: soles on the line`).toBeCloseTo(0, 6);
        // (What he draws, props too, inside the spot.)
        // (Every frame of his idle.)
        const frames = art.anims[idle]!.frames.map((f) => bodyOf(art, f, props));
        const [a, b] = [Math.min(...frames.map((f) => f.x0)), Math.max(...frames.map((f) => f.x1))];
        const [x0, x1] = mirror ? [art.w - 1 - b, art.w - 1 - a] : [a, b];
        expect(p.left + x0 * px, `${name}: left edge`).toBeGreaterThanOrEqual(-1e-6);
        expect(p.left + (x1 + 1) * px, `${name}: right edge`).toBeLessThanOrEqual(100 + 1e-6);
      }
    }
  });

  it("measures the body without what he holds: Big Boy's lollipop and Moo's moon left out, his feet's middle near it", () => {
    for (const name of ["Big Boy", "Moo"]) {
      const k = BOSS_KITS[name]!;
      const art = artOf(k);
      const f = art.anims[k.anims.idle ?? "idle"]!.frames[0]!;
      const withProps = bodyOf(art, f);
      const without = bodyOf(art, f, k.props);
      // (The prop is to his left as drawn: leaving it out moves his middle right.)
      expect(without.mid, name).toBeGreaterThan(withProps.mid);
    }
  });
});
