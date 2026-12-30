import { afterEach, describe, expect, it, vi } from "vitest";
import { TOWN_FEEL } from "../src/town/feel.ts";
import { coverTags, type TagBox, NAMES_CHOICE, NAMES_KEY, NAMES_LABEL, NAMES_MODES, TAG_STYLE, easeTag, loadNamesMode, nameAlpha, namesMode, namesNote, onNamesMode, saveNamesMode, setNamesMode, nearestMade, tagAlpha, tagKey, type TagKind } from "../src/town/tags.ts";

/**
 * The people's name tags (Eric, Oct 28, after trying 50 bots; docs/areas/town-square.md, "Name tags"): tags show only near you by default
 * and fade in and out at the edge of a radius of 5 squares; your own tag, a figure whose card is open and one at a table with you always
 * show; "Everyone" is every tag as before; the choice is remembered on this device; a boss's sidekick wears a blue tag with white
 * text (WCAG AA: 4.5:1), pawns white and you gold. (Their pictures: the picture service's, town-picture-service.test.ts.)
 */

describe("the near rule: a tag's alpha by its figure's distance from you (squares, the larger of the two directions)", () => {
  it("is the numbers in feel.ts: a radius of 5 squares (about a 10 × 10 area), fading over the last square", () => {
    expect(TOWN_FEEL.nameRadius).toBe(5);
    expect(TOWN_FEEL.nameFadeSquares).toBe(1);
  });

  it("is 1 at 4 and 4.5 squares, falls in a straight line to 0 at 5.5, and is 0 at 6 (alpha 1 at 4.5, 0 at 5.5)", () => {
    expect(nameAlpha(0)).toBe(1);
    expect(nameAlpha(4)).toBe(1);
    expect(nameAlpha(4.5)).toBe(1);
    expect(nameAlpha(5)).toBeCloseTo(0.5, 10);
    expect(nameAlpha(5.5)).toBe(0);
    expect(nameAlpha(6)).toBe(0);
    expect(nameAlpha(40)).toBe(0);
    // Straight line between: a quarter of the way is three quarters, three quarters is a quarter.
    expect(nameAlpha(4.75)).toBeCloseTo(0.75, 10);
    expect(nameAlpha(5.25)).toBeCloseTo(0.25, 10);
  });

  it("only ever falls as the distance grows, within 0 and 1 (no pop: it fades)", () => {
    let last = 1;
    for (let d = 0; d <= 8; d += 0.05) {
      const a = nameAlpha(d);
      expect(a).toBeGreaterThanOrEqual(0);
      expect(a).toBeLessThanOrEqual(1);
      expect(a).toBeLessThanOrEqual(last + 1e-12);
      last = a;
    }
  });

  it("takes its numbers from its arguments too (the radius and the fade are settings, never in the drawing code)", () => {
    expect(nameAlpha(7, 8, 2)).toBe(1); // (full to radius − fade / 2)
    expect(nameAlpha(8, 8, 2)).toBeCloseTo(0.5, 10);
    expect(nameAlpha(9, 8, 2)).toBe(0); // (gone at radius + fade / 2)
  });
});

describe("a tag's drawn alpha eases toward its target over about 150 ms (Nov 6: a slow frame popped the fade)", () => {
  it("goes from 1 to 0 in a straight line over 150 ms at 60 fps, and back; it never passes its target", () => {
    expect(TOWN_FEEL.nameEaseMs).toBe(150);
    let a = 1;
    const seen: number[] = [];
    for (let t = 0; t < 300; t += 1000 / 60) seen.push((a = easeTag(a, 0, 1000 / 60)));
    expect(seen[0]).toBeCloseTo(1 - 1000 / 60 / 150, 10);
    expect(seen.findIndex((x) => x === 0), "gone after about 150 ms (9 frames)").toBe(8);
    expect(easeTag(0.2, 1, 75)).toBeCloseTo(0.7, 10);
    expect(easeTag(0.9, 1, 75), "never past it").toBe(1);
    expect(easeTag(0.4, 0.4, 500)).toBe(0.4);
    expect(easeTag(0.4, 0, 0), "no time, no change").toBe(0.4);
  });

  it("a slow frame (a square walked at once: the distance target from 1 to 0) still shows a step between, never a pop", () => {
    for (const dt of [100, 250, 1000]) {
      const mid = easeTag(1, 0, dt);
      expect(mid, `${dt} ms`).toBeGreaterThan(0.02);
      expect(mid, `${dt} ms`).toBeLessThan(0.98);
      expect(easeTag(mid, 0, dt)).toBe(0);
    }
  });
});

describe("a tag's alpha: the near rule and today's far-distance fade, the smaller of them; some always show", () => {
  it("near you, all of it; at the edge, the near rule's fade; past it, none", () => {
    expect(tagAlpha("near", 3, false, 1)).toBe(1);
    expect(tagAlpha("near", 5, false, 1)).toBeCloseTo(0.5, 10);
    expect(tagAlpha("near", 5.5, false, 1)).toBe(0);
    expect(tagAlpha("near", 20, false, 1)).toBe(0);
  });

  it("takes the smaller alpha of the near rule and the far-distance fade (toward the rim)", () => {
    expect(tagAlpha("near", 3, false, 0.4)).toBeCloseTo(0.4, 10);
    expect(tagAlpha("near", 5, false, 0.9)).toBeCloseTo(0.5, 10);
    expect(tagAlpha("near", 5, false, 0.3)).toBeCloseTo(0.3, 10);
    expect(tagAlpha("near", 3, false, 0)).toBe(0);
  });

  it("is always shown, whatever the distance, for your own tag, an open card's figure and a table partner (the far fade still applies)", () => {
    for (const d of [0, 5, 6, 30, 200]) expect(tagAlpha("near", d, true, 1), `always, ${d} squares`).toBe(1);
    expect(tagAlpha("near", 30, true, 0.5), "the far fade still applies").toBe(0.5);
  });

  it("is every tag as before in Everyone: no near rule at any distance; only the far fade", () => {
    for (const d of [0, 5, 6, 30, 200]) expect(tagAlpha("everyone", d, false, 1), `everyone, ${d} squares`).toBe(1);
    expect(tagAlpha("everyone", 30, false, 0.25)).toBe(0.25);
    expect(tagAlpha("everyone", 30, false, 0)).toBe(0);
  });
});

describe("the Names setting (Town settings, under Chat): Near you (the default) and Everyone", () => {
  afterEach(() => vi.unstubAllGlobals());
  const stub = (store: Map<string, string>) => vi.stubGlobal("localStorage", { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) });

  it("is named in Eric's words, in this order, with the line under it", () => {
    expect(NAMES_MODES).toEqual(["near", "everyone"]);
    expect(NAMES_LABEL).toBe("Names");
    expect(NAMES_CHOICE).toEqual({ near: "Near you", everyone: "Everyone" });
    expect(namesNote()).toBe("Near you: names show within 5 squares of you.");
    expect(namesNote(7)).toBe("Near you: names show within 7 squares of you.");
  });

  it("is near to begin with and remembered on this device once set: a reload asks again and gets the one stored; a stranger or a storage that won't answer is near", async () => {
    const store = new Map<string, string>();
    stub(store);
    vi.resetModules();
    const first = await import("../src/town/tags.ts");
    expect(first.namesMode()).toBe("near");
    const seen = vi.fn();
    const off = first.onNamesMode(seen);
    first.setNamesMode("everyone");
    first.setNamesMode("everyone"); // (nothing changed: nobody is told twice)
    expect(first.namesMode()).toBe("everyone");
    expect(seen).toHaveBeenCalledTimes(1);
    expect(store.get(NAMES_KEY)).toBe("everyone");
    off();
    first.setNamesMode("near");
    expect(seen).toHaveBeenCalledTimes(1); // (let go: not told)
    first.setNamesMode("everyone");
    // A reload: the page asks again and gets the one stored.
    vi.resetModules();
    const again = await import("../src/town/tags.ts");
    expect(again.namesMode()).toBe("everyone");
    store.set(NAMES_KEY, "nobody");
    expect(loadNamesMode()).toBe("near");
    store.delete(NAMES_KEY);
    expect(loadNamesMode()).toBe("near");
    for (const m of NAMES_MODES) {
      saveNamesMode(m);
      expect(loadNamesMode()).toBe(m);
    }
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
      setItem: () => {
        throw new Error("blocked");
      },
    });
    expect(loadNamesMode()).toBe("near");
    expect(() => saveNamesMode("everyone")).not.toThrow();
    // ... and it still works, for as long as the page lives.
    vi.resetModules();
    const blocked = await import("../src/town/tags.ts");
    blocked.setNamesMode("everyone");
    expect(blocked.namesMode()).toBe("everyone");
  });

  it("the module's setting tells whoever shows it when it changes", () => {
    setNamesMode("near");
    const seen = vi.fn();
    const off = onNamesMode(seen);
    setNamesMode("everyone");
    expect(namesMode()).toBe("everyone");
    expect(seen).toHaveBeenCalledTimes(1);
    setNamesMode("near");
    off();
  });
});

describe("the kinds of tag: yours gold, a pawn's white, a boss's sidekick's blue with white text", () => {
  /** WCAG's relative luminance and contrast ratio of two sRGB colors (0 to 255). */
  const lin = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (c: readonly number[]) => 0.2126 * lin(c[0]!) + 0.7152 * lin(c[1]!) + 0.0722 * lin(c[2]!);
  const ratio = (a: readonly number[], b: readonly number[]) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
  const parse = (css: string): { rgb: number[]; a: number } => {
    const m = css.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/) ?? css.match(/^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
    if (!m) throw new Error(css);
    const hex = css.startsWith("#");
    return { rgb: [1, 2, 3].map((i) => (hex ? parseInt(m[i]!, 16) : Number(m[i]))), a: hex || m[4] === undefined ? 1 : Number(m[4]) };
  };
  const over = (c: { rgb: number[]; a: number }, bg: readonly number[]) => c.rgb.map((v, i) => v * c.a + bg[i]! * (1 - c.a));

  it("keeps white and gold exactly as they were (the drawing is pixel for pixel the same: the cache's #399 check)", () => {
    expect(TAG_STYLE.bot).toEqual({ pill: "rgba(255,255,255,.92)", ink: "#1f2530" });
    expect(TAG_STYLE.you).toEqual({ pill: "rgba(255,215,106,.96)", ink: "#1f2530" });
  });

  it("makes a sidekick's a blue pill with white text", () => {
    const pill = parse(TAG_STYLE.sidekick.pill);
    expect(TAG_STYLE.sidekick.ink.toLowerCase()).toBe("#ffffff");
    const [r, g, b] = pill.rgb as [number, number, number];
    expect(b, "blue").toBeGreaterThan(r + 80);
    expect(b).toBeGreaterThan(g + 80);
  });

  it("reads: white text on the blue pill is at least 4.5:1, over the lightest thing it could lie on (a white sky) and the darkest", () => {
    const pill = parse(TAG_STYLE.sidekick.pill);
    for (const bg of [[255, 255, 255], [0, 0, 0], [232, 200, 150], [106, 168, 79], [9, 18, 40]]) {
      expect(ratio([255, 255, 255], over(pill, bg)), `white on the pill over ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
    // And the dark ink the pawns' pills carry would not have: the blue is for white text.
    expect(ratio(parse(TAG_STYLE.bot.ink).rgb, over(parse(TAG_STYLE.sidekick.pill), [255, 255, 255]))).toBeLessThan(4.5);
  });

  it("tells the three kinds apart", () => {
    const kinds: TagKind[] = ["you", "bot", "sidekick"];
    expect(new Set(kinds.map((k) => TAG_STYLE[k].pill)).size).toBe(3);
  });

  it("a tag's picture's key (the picture service's, render.ts `tagPic`) has its kind in it: the same name is three pictures, a sidekick's never a pawn's white one (#399); another size or name is another too", () => {
    const kinds: TagKind[] = ["you", "bot", "sidekick"];
    expect(new Set(kinds.map((k) => tagKey(k, 12, "Squirt"))).size).toBe(3);
    expect(tagKey("bot", 12, "Squirt")).toBe("tag|bot|12|Squirt");
    expect(new Set([tagKey("bot", 12, "Squirt"), tagKey("bot", 9, "Squirt"), tagKey("bot", 12, "Tex")]).size).toBe(3);
    // (A name with the key's own separator in it can't pass for another kind's or size's.)
    expect(tagKey("bot", 12, "sidekick|12|Squirt")).not.toBe(tagKey("sidekick", 12, "Squirt"));
  });

  it("while the size asked for isn't made yet (the screen's pixel ratio just changed), the nearest size that is gets drawn: of this kind only, and none if none is made", () => {
    // A name's keys as render.ts keeps them: 16 a kind, by size (you, then a pawn's, then a sidekick's).
    const keys: string[] = [];
    for (const [k, kind] of (["you", "bot", "sidekick"] as const).entries()) for (const S of [8, 9, 10, 11, 12]) keys[k * 16 + S] = tagKey(kind, S, "Squirt");
    const made = new Set<string>();
    const get = (key: string) => (made.has(key) ? key : null);
    expect(nearestMade(keys, 16, 16, 9, get), "nothing made yet: nothing to draw").toBeNull();
    // From a 2x screen (one picture, at 12 px) to a 1x one, which asks for the 9 px picture: the 12 px one stands in.
    made.add(tagKey("bot", 12, "Squirt"));
    expect(nearestMade(keys, 16, 16, 9, get)).toBe("tag|bot|12|Squirt");
    made.add(tagKey("bot", 8, "Squirt"));
    expect(nearestMade(keys, 16, 16, 9, get), "the nearest of those made").toBe("tag|bot|8|Squirt");
    expect(nearestMade(keys, 16, 16, 11, get)).toBe("tag|bot|12|Squirt");
    expect(nearestMade(keys, 0, 16, 9, get), "never another kind's (yours isn't made: a pawn's white tag doesn't stand in for your gold one)").toBeNull();
  });
});

describe("tags in a crowd (Dec 30): one mostly covered by nearer ones fades", () => {
  const tag = (x: number, y: number, depth: number, o: Partial<TagBox> = {}): TagBox => ({ x, y, w: 100, h: 20, depth, alpha: 1, keep: false, covered: false, ...o });
  const covered = (tags: TagBox[]) => (coverTags(tags, tags.length, [], 0.5, 0.3), tags.map((t) => t.covered));

  it("by the nearer ones together, whatever order they came in; the nearer one stays", () => {
    expect(covered([tag(0, 0, 9), tag(30, 0, 5)])).toEqual([true, false]);
    expect(covered([tag(30, 0, 5), tag(0, 0, 9)])).toEqual([false, true]);
    expect(covered([tag(0, 0, 9), tag(70, 0, 5)]), "30% of it").toEqual([false, false]);
    expect(covered([tag(0, 0, 9), tag(70, 0, 5), tag(-70, 0, 6)]), "30% on each side").toEqual([true, false, false]);
  });

  it("one that's covered, or mostly faded by distance, hides nothing behind it", () => {
    expect(covered([tag(0, 0, 1), tag(40, 0, 2), tag(80, 0, 3)])).toEqual([false, true, false]);
    expect(covered([tag(0, 0, 1, { alpha: 0.2 }), tag(0, 0, 2)])).toEqual([false, false]);
  });

  it("yours, an open card's and everyone's with Everyone on never fade, and still cover others", () => {
    expect(covered([tag(0, 0, 0, { keep: true }), tag(10, 0, 5, { keep: true }), tag(5, 0, 6)])).toEqual([false, false, true]);
  });

  it("a walk past never blinks: covered at half, back only under 30%", () => {
    const [near, far] = [tag(0, 0, 1), tag(0, 0, 2)];
    const at = (x: number) => ((near.x = x), covered([near, far])[1]);
    expect([60, 48, 55, 60, 65, 72, 65, 55, 48].map(at)).toEqual([false, true, true, true, true, false, false, false, true]);
  });
});
