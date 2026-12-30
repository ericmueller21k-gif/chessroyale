import { describe, expect, it } from "vitest";
import { coverTags, type TagBox } from "../src/town/tags.ts";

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
