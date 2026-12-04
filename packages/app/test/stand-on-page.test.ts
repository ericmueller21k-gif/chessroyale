import { describe, expect, it } from "vitest";
import { ART_KITS, BOSS_KITS, RECLUSE_CHILD_KIT, artOf, placeFacing } from "../src/characters/kits.ts";
import { frameKeys, isGroundShadow, isOnPage, standing } from "../src/characters/sprite.ts";
import { GOD_KING } from "../src/characters/god-king.ts";
import { FOOT_AT, bodyOf, placeOnStage } from "../src/characters/stand.ts";

/**
 * Every boss stands on the page (Eric, Dec 4): no drawn ground shadow under him wherever the page draws him, and on the select's stage his
 * body's middle over the platform's middle, his soles on one line. docs/decisions/2026-12-04-boss-stage-center.md.
 */
describe("bosses standing on the page", () => {
  const kits = Object.entries({ ...BOSS_KITS, ...ART_KITS, child: RECLUSE_CHILD_KIT });
  const chars = [...kits.flatMap(([, k]) => [k.ch, k.sprite?.ch, k.bar]), GOD_KING].filter((c) => !!c).map((c) => c!);

  it("registers every boss's drawings, and draws each of their rest frames with no ground shadow left: none baked into another part", () => {
    for (const [name, k] of kits) for (const c of [k.ch, k.sprite?.ch, k.bar]) if (c) expect(isOnPage(c), name).toBe(true);
    for (const ch of chars) {
      const idle = ch.anims.idle ?? ch.anims[Object.keys(ch.anims)[0]!]!;
      const f = idle.frames[0]!;
      const shadowKeys = new Set(f.layers.filter((l) => isGroundShadow(ch, l.part)).flatMap((l) => ch.parts[l.part]!.grid.join("").replace(/[. ]/g, "").split("")));
      const drawn = standing(ch, f);
      expect(drawn.layers.some((l) => isGroundShadow(ch, l.part)), `${ch.id}: a shadow layer`).toBe(false);
      // (A shadow's own color nowhere in what's left: a shadow drawn into a body part would show here, Eric's "black bar".)
      const keys = frameKeys({ ...ch, halo: undefined }, { ...drawn, specks: undefined });
      const left = keys.flat().filter((k) => k !== null && shadowKeys.has(k)).length;
      expect(left, `${ch.id}: shadow pixels left`).toBe(0);
    }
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
