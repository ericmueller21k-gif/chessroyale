import { describe, expect, it, vi } from "vitest";

// The world engine's data (Dec 6, docs/decisions/2026-12-06-world-engine.md): blocks closed, rows merged, step walls, the camera's
// numbers, and Chess Town (an admin's: every home) made a world from its plan.
vi.mock("../src/town/admin-town.ts", () => ({ ADMIN_TOWN: true }));

const { boundsOf, chunkSide, meshes, nearSide, packAtlas } = await import("../src/world/blocks.ts");
const { newLens, project, setLens, toGround, projectionMatrix, worldMatrix } = await import("../src/world/lens.ts");
import type { Block, P2, Pic, WorldData } from "../src/world/types.ts";

const PIC: Pic = { page: 0, x: 0, y: 0, w: 64, h: 64 };
const PAGES = packAtlas([{ w: 256, h: 256 }], 256);
/** A box on the ground from (x0, y0) to (x1, y1), `h` tall: its four walls pictures, running counter-clockwise from its south-west corner. */
const box = (id: string, x0: number, y0: number, x1: number, y1: number, h: number, o: Partial<Block> = {}): Block => {
  const foot: P2[] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  return { id, foot, height: h, walls: foot.map((p, i) => ({ pic: PIC, from: p, to: foot[(i + 1) % 4]!, h })), roof: [], ...o };
};
const world = (blocks: Block[]): WorldData => ({ ground: { w: 8, d: 8, kind: new Uint8Array(64), colors: [{ light: 0xffffff, dark: 0, seam: 1 }], beyond: 0, wrapX: false }, blocks, sprites: [], chunk: 8, fillColor: 0x112233 });
/** The triangles of a mesh as corner triples. */
const tris = (m: { position: Float32Array; index: Uint32Array }) => {
  const out: number[][][] = [];
  for (let i = 0; i < m.index.length; i += 3) out.push([0, 1, 2].map((k) => [...m.position.subarray(m.index[i + k]! * 3, m.index[i + k]! * 3 + 3)]));
  return out;
};

describe("the world engine: blocks", () => {
  it("a filled block is closed from outside: a wall on every edge and a lid, each turned outward, and nothing inside", () => {
    // (One wall has no picture: a plain wall closes it.)
    const b = box("a", 0, 0, 2, 3, 4);
    const open = { ...b, walls: [b.walls[0]!, null, b.walls[2]!, b.walls[3]!] };
    const [m] = meshes(world([open]), PAGES);
    expect(m!.kind).toBe("block");
    const t = tris(m!);
    // Four walls and a lid, two triangles each. No floor and no inside faces: a block is seen from outside only.
    expect(t.length).toBe(4 * 2 + 2);
    // Every triangle faces away from the block's middle: drawn with the faces turned away left out, none of it is ever missing.
    const mid = [1, 1.5, 2];
    for (const [p, q, r] of t) {
      const u = [0, 1, 2].map((k) => q![k]! - p![k]!);
      const v = [0, 1, 2].map((k) => r![k]! - p![k]!);
      const n = [u[1]! * v[2]! - u[2]! * v[1]!, u[2]! * v[0]! - u[0]! * v[2]!, u[0]! * v[1]! - u[1]! * v[0]!];
      expect(n[0]! * (p![0]! - mid[0]!) + n[1]! * (p![1]! - mid[1]!) + n[2]! * (p![2]! - mid[2]!)).toBeGreaterThan(0);
    }
    // The walls and the lid meet all the way round: every edge but the open foot is shared by two triangles.
    const key = (p: number[]) => p.map((c) => c.toFixed(3)).join(",");
    const edges = new Map<string, number>();
    for (const tri of t)
      for (let k = 0; k < 3; k++) {
        const e = [key(tri[k]!), key(tri[(k + 1) % 3]!)].sort().join("|");
        edges.set(e, (edges.get(e) ?? 0) + 1);
      }
    expect([...edges.entries()].filter(([, n]) => n !== 2).every(([e]) => e.split("|").every((c) => c.endsWith(",0.000")))).toBe(true);
    // The plain wall and the lid are plain faces (mode 255); the pictured walls are shaded textures (mode 0).
    const modes = new Set<number>();
    for (let i = 3; i < m!.color.length; i += 4) modes.add(m!.color[i]!);
    expect([...modes].sort()).toEqual([0, 255]);
  });

  it("fill off: an open block has only its pictures, each seen from either side; no lid, no plain wall", () => {
    const b = box("pen", 0, 0, 2, 2, 1, { fill: false });
    const [m] = meshes(world([{ ...b, walls: [b.walls[0]!, null, null, b.walls[3]!] }]), PAGES);
    // Two fences, each two triangles, and the same again turned the other way.
    expect(tris(m!).length).toBe(2 * 2 * 2);
    expect(m!.position.length / 3).toBe(2 * 4);
  });

  it("touching blocks each keep all their walls: either can be left out and the other still stands closed", () => {
    const a = box("a", 0, 0, 2, 3, 4);
    const b = box("b", 2, 0, 5, 3, 2);
    // Each: four walls and a lid, whatever stands against it.
    expect(meshes(world([a, b]), PAGES).reduce((n, m) => n + tris(m).length, 0)).toBe(2 * (4 * 2 + 2));
    expect(meshes(world([a]), PAGES).reduce((n, m) => n + tris(m).length, 0)).toBe(4 * 2 + 2);
  });

  it("every corner of a block carries its block's bounds: its middle and half its size; a block that stays, a size past any world", () => {
    const [m] = meshes(world([box("a", 1, 2, 5, 4, 3)]), PAGES);
    expect(m!.box.length).toBe((m!.position.length / 3) * 4);
    for (let i = 0; i < m!.box.length; i += 4) expect([...m!.box.subarray(i, i + 4)]).toEqual([3, 3, 2, 1]);
    expect(boundsOf(box("h", 1, 2, 5, 4, 1, { stays: true })).slice(2)).toEqual([1e6, 1e6]);
  });

  it("the near side: a block is left out only when it stands across the line of sight; a row beside the way stands whole, however near the camera", () => {
    // The camera faces north (0, 1), its focus at (10, 10): the near side begins 0.9 squares south of the focus, at y = 9.1, and
    // the line of sight runs south from the focus along x = 10. The way kept clear: 0.4 squares to either side of it.
    const out = (b: Block) => nearSide(boundsOf(b), 10, 10, 0, 1, 0.9, 0.4);
    // Across the line of sight, on the near side: left out, whether all of it is there or it reaches over the line.
    expect(out(box("in-the-way", 8, 5, 12, 9, 3))).toBe(true);
    expect(out(box("reaching-over", 9, 6, 11, 9.5, 3))).toBe(true);
    // Within the way of it: left out. Just outside the way: whole.
    expect(out(box("grazing", 10.3, 5, 13, 9, 3))).toBe(true);
    expect(out(box("beside", 10.5, 5, 13, 9, 3))).toBe(false);
    // A row beside you, running on past the camera, and one wholly on the near side but off to the side: whole, to the screen's edge.
    expect(out(box("row-beside", 11, 2, 13, 20, 3))).toBe(false);
    expect(out(box("near-corner", 14, 3, 18, 8, 3))).toBe(false);
    // Past the line: never in the way, even right across the line of sight ahead of you.
    expect(out(box("ahead", 8, 9.2, 12, 12, 3))).toBe(false);
    // A block that stays is never left out.
    expect(out(box("hedge", 8, 5, 12, 9, 1, { stays: true }))).toBe(false);
    // Facing north-east the line of sight turns with the camera: a block south-west of the focus is across it, one south-east isn't.
    const k = Math.SQRT1_2;
    expect(nearSide(boundsOf(box("sw", 6, 6, 8, 8, 3)), 10, 10, k, k, 0.9, 0.4)).toBe(true);
    expect(nearSide(boundsOf(box("se", 13, 4, 15, 6, 3)), 10, 10, k, k, 0.9, 0.4)).toBe(false);
  });

  it("a wall may wear its picture mirrored: a covered side in its opposite side's picture", () => {
    const b = box("a", 0, 0, 2, 3, 4);
    const us = (flip: boolean) => {
      const [m] = meshes(world([{ ...b, walls: [{ ...b.walls[0]!, flip }, null, null, null] }]), PAGES);
      return [...m!.uv.subarray(0, 8)].filter((_, i) => i % 2 === 0);
    };
    expect(us(true)).toEqual([...us(false)].map((u, i, all) => all[i === 0 || i === 3 ? 1 : 0]!));
  });
  it("a block with `caps` (a town wall, the Colosseum's ring) marks its walls for snow on their tops (their color's blue 0); any other, none", () => {
    const b = box("a", 0, 0, 2, 3, 4);
    const blues = (o: Partial<Block>) => {
      const [m] = meshes(world([{ ...b, ...o, walls: [b.walls[0]!, null, null, null] }]), PAGES);
      return new Set([...m!.color.subarray(0, 16)].filter((_, i) => i % 4 === 2));
    };
    expect([...blues({ caps: true })]).toEqual([0]);
    expect([...blues({})].every((v) => v > 0)).toBe(true);
  });

  it("static geometry is cut into chunks, one mesh a chunk whatever pages its pictures are on", () => {
    const two = packAtlas([{ w: 256, h: 256 }, { w: 200, h: 100 }], 256);
    const other: Pic = { page: 1, x: 0, y: 0, w: 64, h: 64 };
    const a = box("a", 0, 0, 2, 2, 2);
    const w = world([{ ...a, walls: [a.walls[0]!, { ...a.walls[1]!, pic: other }, a.walls[2]!, a.walls[3]!] }, box("b", 20, 20, 22, 22, 2)]);
    const ms = meshes(w, two);
    expect(ms.map((m) => `${m.cx},${m.cy}`).sort()).toEqual(["0,0", "2,2"]);
    // The second page's picture is on its own layer of the atlas.
    expect(new Set(ms.find((m) => m.cx === 0)!.layer)).toEqual(new Set([0, 1]));
  });

  it("the sprites are one mesh a chunk four times the blocks' (Dec 7, the audit: a whole-world mesh was drawn in full, in every copy of the world): far apart, each in its own; near, together", () => {
    const sprite = (x: number, y: number) => ({ x, y, w: 1, h: 2, ax: 0.5, ay: 1, pic: PIC });
    const w = { ...world([box("a", 0, 0, 2, 2, 2), box("b", 20, 20, 22, 22, 2)]), sprites: [sprite(1, 3), sprite(21, 23), sprite(40, 40), sprite(70, 9)] };
    const ms = meshes(w, PAGES);
    expect(ms.filter((m) => m.kind === "block").map((m) => m.size)).toEqual([8, 8]);
    expect(chunkSide(w, "sprite")).toBe(32);
    const sprites = ms.filter((m) => m.kind === "sprite");
    expect(sprites.map((m) => [m.cx, m.cy, m.size, m.position.length / 12])).toEqual([[0, 0, 32, 2], [1, 1, 32, 1], [2, 0, 32, 1]]);
  });

  it("a sprite marked solid (a maze tree's middle, Dec 18) goes to its own mesh, drawn with no alpha test, and never to the soft pass", () => {
    const sprite = (x: number, solid?: boolean) => ({ x, y: 3, w: 1, h: 2, ax: 0.5, ay: 1, pic: PIC, ...(solid ? { solid } : {}) });
    const ms = meshes({ ...world([]), sprites: [sprite(1, true), sprite(2, true), sprite(3)] }, PAGES);
    expect(ms.map((m) => [m.kind, m.position.length / 12]).sort()).toEqual([["soft", 1], ["solid", 2], ["sprite", 1]]);
  });

  it("a moving picture: its rectangle's four corners get each frame's texture points, and nothing else of the mesh changes", () => {
    const second: Pic = { page: 0, x: 64, y: 128, w: 64, h: 64 };
    const a = box("a", 0, 0, 2, 2, 2);
    const w = world([{ ...a, walls: [{ ...a.walls[0]!, frames: { pics: [PIC, second], ms: [300, 10] } }, a.walls[1]!, a.walls[2]!, a.walls[3]!] }]);
    w.sprites = [{ x: 5, y: 5, w: 1, h: 2, ax: 0.5, ay: 1, pic: PIC, frames: { pics: [PIC, second, PIC], ms: [100, 100, 100] } }];
    const ms = meshes(w, PAGES);
    const blk = ms.find((m) => m.kind === "block")!;
    expect(blk.anims.length).toBe(1);
    const an = blk.anims[0]!;
    // Its first frame is what the mesh holds; its second is the other picture's corners, in the same order.
    expect([...an.uv[0]!]).toEqual([...blk.uv.subarray(an.first * 2, an.first * 2 + 8)]);
    expect([...an.uv[1]!]).toEqual([64, 192, 128, 192, 128, 128, 64, 128].map((v) => v / 256));
    // (A frame shows 16 ms at least; the loop is their sum.)
    expect(an.ends).toEqual([300, 316]);
    expect(an.loop).toBe(316);
    const spr = ms.find((m) => m.kind === "sprite")!;
    expect(spr.anims.length).toBe(1);
    expect(spr.anims[0]!.uv.length).toBe(3);
    // A picture with one frame doesn't move.
    expect(meshes(world([a]), PAGES).every((m) => m.anims.length === 0)).toBe(true);
  });

  it("the atlas lays every page on the layers of one texture in shelves: none overlaps another, none runs off its layer, a narrow page beside another (Dec 7, the audit)", () => {
    const sizes = [{ w: 2040, h: 979 }, { w: 158, h: 127 }, { w: 2040, h: 116 }, { w: 2044, h: 920 }, { w: 2033, h: 332 }, { w: 507, h: 112 }, { w: 2048, h: 600 }, { w: 900, h: 300 }, { w: 1000, h: 300 }, { w: 600, h: 90 }];
    const at = packAtlas(sizes);
    expect(at.W).toBe(2048);
    expect(at.H).toBe(1024);
    expect(at.at.length).toBe(sizes.length);
    sizes.forEach((p, i) => {
      const a = at.at[i]!;
      expect(a.layer).toBeLessThan(at.layers);
      expect(a.x + p.w).toBeLessThanOrEqual(at.W);
      expect(a.y + p.h).toBeLessThanOrEqual(at.H);
      sizes.forEach((q, j) => {
        const b = at.at[j]!;
        if (j <= i || b.layer !== a.layer) return;
        expect(a.y + p.h <= b.y || b.y + q.h <= a.y || a.x + p.w <= b.x || b.x + q.w <= a.x, `${i} and ${j}`).toBe(true);
      });
    });
    // (No more layers than stacking them would need; the two narrow pages of one height share a shelf.)
    expect(at.layers).toBeLessThanOrEqual(Math.ceil(sizes.reduce((n, p) => n + p.h, 0) / 1024));
    expect([at.at[7]!.layer, at.at[7]!.y]).toEqual([at.at[8]!.layer, at.at[8]!.y]);
    expect(at.at[7]!.x === 0 || at.at[8]!.x === 0).toBe(true);
    // A page taller than a layer's least height makes the layers that tall.
    expect(packAtlas([{ w: 100, h: 1500 }]).H).toBe(1500);
  });
});

describe("the world engine: the figures' meshes (Dec 7, the audit)", async () => {
  const THREE = await import("three");
  const { Batch } = await import("../src/world/engine.ts");
  it("a crowd never loses a shadow: a mesh of figures grows as a frame needs, keeps what it holds, and uploads only what the frame wrote", () => {
    const b = new Batch(new THREE.MeshBasicMaterial(), 0, 4);
    const mesh = b.mesh;
    for (let i = 0; i < 300; i++) b.addShadow(i, 2 * i, 0.5, 0.2, 1);
    expect(b.n).toBe(300);
    expect(b.room).toBeGreaterThanOrEqual(300);
    // (The same mesh, on its new geometry: every shadow where it was put, the first as the last.)
    expect(mesh.geometry).toBe(b.geo);
    const pos = b.geo.getAttribute("position");
    expect([pos.getX(0), pos.getY(0), pos.getX(299 * 4), pos.getY(299 * 4)]).toEqual([0, 0, 299, 598]);
    expect(b.geo.getIndex()!.count).toBeGreaterThanOrEqual(300 * 6);
    b.end();
    expect(b.geo.drawRange.count).toBe(300 * 6);
    expect(pos.updateRanges).toEqual([{ start: 0, count: 300 * 4 * 3 }]);
    // A later, smaller frame uploads only its own.
    b.n = 0;
    b.addShadow(1, 1, 0.5, 0.2, 1);
    b.end();
    expect(b.geo.getAttribute("aColor").updateRanges).toEqual([{ start: 0, count: 4 * 4 }]);
    expect(b.room).toBe(512);
  });

  it("smooth figures sharing a picture are written the farthest first (Dec 8, the audit's section 6), whatever order they came in; one alone after gets its own indices back", () => {
    const b = new Batch(new THREE.MeshBasicMaterial(), 0, 2, true);
    // (Three pawns of one picture: the nearest handed over first. Depth: how far along the view.)
    for (const [x, depth] of [[1, 3], [2, 9], [3, 5]] as const) b.add(x, 0, 0, -0.5, 0.5, 0, 1, 0, 0, 1, 1, 1, 0, 0, depth);
    b.end();
    const idx = b.geo.getIndex()!;
    const drawn = [0, 1, 2].map((k) => (b.geo.getAttribute("position").getX(idx.getX(k * 6)!) as number));
    expect(drawn, "the farthest (x 2), then x 3, then the nearest (x 1)").toEqual([2, 3, 1]);
    expect(idx.updateRanges).toEqual([{ start: 0, count: 18 }]);
    b.n = 0;
    b.add(7, 0, 0, -0.5, 0.5, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1);
    b.end();
    expect(b.geo.getAttribute("position").getX(idx.getX(0)!)).toBe(7);
    // (Not sorted: the order they came in, and the indices never uploaded again.)
    const plain = new Batch(new THREE.MeshBasicMaterial(), 0, 4);
    for (const [x, depth] of [[1, 3], [2, 9]] as const) plain.add(x, 0, 0, -0.5, 0.5, 0, 1, 0, 0, 1, 1, 1, 0, 0, depth);
    plain.end();
    expect(plain.geo.getAttribute("position").getX(plain.geo.getIndex()!.getX(0)!)).toBe(1);
    expect(plain.geo.getIndex()!.updateRanges).toEqual([]);
  });
});

describe("the world engine: labels in a crowd", async () => {
  const THREE = await import("three");
  const { Batch, Engine, newLabel } = await import("../src/world/engine.ts");
  it("a nearer pawn's name tag is drawn over a farther one's, and yours (depth 0) over all of them, whatever order they came in", () => {
    const b = new Batch(new THREE.MeshBasicMaterial(), 0, 4, true);
    const on = { spotOf: () => null, ownTexture: () => null, labelBatch: () => b, near: (x: number) => x, DPR: 1 };
    // (You first, as the people are listed; then others who came in no order of depth.)
    for (const [x, depth] of [[1, 0], [2, 4], [3, 9], [4, 6]] as const) Engine.prototype.label.call(on as never, { ...newLabel({} as TexImageSource), x, depth });
    expect(b.near).toBe(0);
    b.end();
    const at = b.geo.getAttribute("position");
    expect([0, 1, 2, 3].map((k) => at.getX(b.geo.getIndex()!.getX(k * 6)!))).toEqual([3, 4, 2, 1]);
  });
});

describe("the world engine: nothing piles up off the screen (Dec 8, neon's second audit, #1)", async () => {
  const THREE = await import("three");
  const { Anims, OwnSet, RANGES, upload } = await import("../src/world/engine.ts");
  it("a moving picture on a mesh off the screen writes nothing however many frames pass, and catches up in one write the frame it's drawn again", () => {
    const uv = new THREE.BufferAttribute(new Float32Array(40), 2);
    const layer = new THREE.BufferAttribute(new Float32Array(20), 1);
    const mesh = { visible: false };
    const anims = new Anims();
    // (Two pictures on one mesh, each 4 frames of 100 ms.)
    for (const first of [0, 8]) anims.add({ first, uv: [0, 1, 2, 3].map((k) => new Float32Array(8).fill(k)), layer: [0, 1, 2, 3], ends: [100, 200, 300, 400], loop: 400 }, uv, layer, [mesh]);
    for (let ms = 0; ms < 600_000; ms += 16) anims.step(ms);
    expect([uv.updateRanges.length, layer.updateRanges.length, uv.version, layer.version]).toEqual([0, 0, 0, 0]);
    mesh.visible = true;
    anims.step(600_000 + 150);
    expect(uv.updateRanges).toEqual([{ start: 0, count: 8 }, { start: 16, count: 8 }]);
    expect(layer.getX(8)).toBe(1);
  });
  it("a set of the game's own sprites off the screen keeps what's written and sends it as one part when it's drawn; no buffer ever waits on more than RANGES parts", () => {
    const pos = new THREE.BufferAttribute(new Float32Array(100 * 12), 3);
    const writes: number[] = [];
    const set = new OwnSet(100, [pos], (i) => void writes.push(i));
    const mesh = { visible: false };
    set.on = [mesh];
    for (let f = 0; f < 10_000; f++) {
      set.put((f * 7) % 40, null);
      set.flush();
    }
    expect(pos.updateRanges).toEqual([]);
    expect(set.seen).toBe(false);
    mesh.visible = true;
    set.flush();
    expect(pos.updateRanges).toEqual([{ start: 0, count: 40 * 4 * 3 }]);
    expect(writes.length).toBe(10_000);
    // (Asked for over and over with nothing drawing it: never more than RANGES parts, together covering all of them.)
    const a = new THREE.BufferAttribute(new Float32Array(1000), 1);
    for (let i = 0; i < 500; i++) upload(a, (i * 37) % 900, 4);
    expect(a.updateRanges.length).toBeLessThanOrEqual(RANGES);
    expect(Math.min(...a.updateRanges.map((r) => r.start))).toBe(0);
    expect(Math.max(...a.updateRanges.map((r) => r.start + r.count))).toBe(Math.max(...Array.from({ length: 500 }, (_, i) => ((i * 37) % 900) + 4)));
  });
});

describe("the world engine: the game's own pictures share pages (Dec 8, neon's second audit, section 2 #1)", async () => {
  const { Shelves } = await import("../src/world/engine.ts");
  it("a page's shelves place each picture a whole number of gaps in, a gap clear of every other, and say when it's full", () => {
    const sh = new Shelves(256, 8);
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    // (Name tags and pawns of many sizes, until the page is full.)
    for (let k = 0; ; k++) {
      const w = 10 + ((k * 37) % 70);
      const h = 9 + ((k * 23) % 40);
      const at = sh.fit(w, h);
      if (!at) break;
      placed.push({ ...at, w, h });
    }
    expect(placed.length).toBeGreaterThan(10);
    for (const a of placed) {
      expect([a.x % 8, a.y % 8]).toEqual([0, 0]);
      expect(a.x + a.w <= 256 && a.y + a.h <= 256).toBe(true);
      for (const b of placed) if (a !== b) expect(a.x + a.w + 8 <= b.x || b.x + b.w + 8 <= a.x || a.y + a.h + 8 <= b.y || b.y + b.h + 8 <= a.y).toBe(true);
    }
    // (Bigger than the page: none. Cleared: room again from the top left.)
    expect(sh.fit(300, 10)).toBeNull();
    sh.clear();
    expect(sh.fit(40, 40)).toEqual({ x: 0, y: 0 });
  });
});

describe("the world engine: a world's blocks found by where they stand (Dec 8, neon's second audit, section 2 #5: world/index.ts)", async () => {
  const { WorldIndex } = await import("../src/world/index.ts");
  // (The camera 3 squares behind (10, 10), facing north. A: a building ahead; B: a hedge (no tap, hides nothing); C: one between the
  // camera and the focus.)
  const FLAT = { W: 800, H: 600, F: 500, cx: 400, cy: 240, h: 4, back: 3, pitch: 20, heading: 0, x: 10, y: 10, near: 0.1, far: 60, curve: 0, curveX: 1, upright: true };
  const box = (x0: number, y0: number, x1: number, y1: number, height: number): Block => ({ foot: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], height, walls: [], roof: [] }) as unknown as Block;
  const world = { ground: { w: 30, d: 30, kind: new Uint8Array(900), colors: [], beyond: 0, wrapX: false }, blocks: [box(9, 13, 11, 14, 3), box(5, 12, 6, 13, 1), box(9.6, 8, 10.4, 8.6, 2)], sprites: [], chunk: 8, fillColor: 0 } as unknown as WorldData;
  const ix = new WorldIndex(world, { solid: (i) => i !== 1 });
  const l = setLens(newLens(), FLAT);
  const near = { cut: 1, way: 0.4 };
  const none = { cut: null, way: 0 };
  const at = (x: number, y: number, z: number) => {
    const p = { x: 0, y: 0, depth: 0, k: 0 };
    project(l, x, y, z, p);
    return p;
  };
  it("finds the block on a ground point, as tall as asked; a hedge is never found", () => {
    expect(ix.at(10, 13.5, 0, l, near)).toBe(0);
    expect(ix.at(10, 13.5, 4, l, near)).toBe(-1);
    expect(ix.at(5.5, 12.5, 0, l, near)).toBe(-1);
    expect(ix.at(2, 2, 0, l, near)).toBe(-1);
  });
  it("a tap finds a building on its drawn outline, its foot to its top, the nearest first; one left out on the near side isn't tapped", () => {
    const wall = at(10, 13, 1.5);
    expect(ix.pick(wall.x, wall.y, l, near, 30)).toBe(0);
    expect(ix.depth).toBeCloseTo(at(10, 13, 0).depth, 1);
    const sky = at(10, 13, 3.5);
    expect(ix.pick(sky.x, sky.y, l, near, 30)).toBe(-1);
    const c = at(10, 8, 0.5);
    expect(ix.pick(c.x, c.y, l, none, 30)).toBe(2);
    expect(ix.pick(c.x, c.y, l, near, 30)).not.toBe(2);
    // (Past the reach, nothing is drawn.)
    expect(ix.pick(wall.x, wall.y, l, near, 1)).toBe(-1);
  });
  it("where the ground wraps, a block is tapped whole in one copy: one across the line opposite the focus doesn't take the screen's taps; one across the seam is tapped (Dec 12, #1381)", () => {
    const wrapped = { ...world, ground: { ...world.ground, wrapX: true }, blocks: [box(23.5, 14, 26.5, 15, 3), box(28.5, 13, 31.5, 14, 3)] } as unknown as WorldData;
    const wx = new WorldIndex(wrapped);
    // (The focus at x 10 of 30: x 25 is opposite it. Straight ahead, between the far block's rows, there's nothing.)
    const ahead = at(10, 14.5, 1.5);
    expect(wx.pick(ahead.x, ahead.y, l, near, 30)).toBe(-1);
    // (Focused at x 1: the second block, from x 28.5 round the seam to 1.5, stands ahead, its wall tapped at x 0.)
    const l1 = setLens(newLens(), { ...FLAT, x: 1 });
    const p = { x: 0, y: 0, depth: 0, k: 0 };
    project(l1, 0, 13, 1.5, p);
    expect(wx.pick(p.x, p.y, l1, near, 30)).toBe(1);
  });
  it("a point behind a building whose top is drawn over it is hidden; one beside it isn't", () => {
    const head = at(10, 16, 1);
    expect(ix.hides(10, 16, head.y, head.depth, l, near)).toBe(true);
    const side = at(14, 16, 1);
    expect(ix.hides(14, 16, side.y, side.depth, l, near)).toBe(false);
  });
});

describe("the world engine owns what it draws (Dec 8, Eric: \"let's build a new building, or this new dungeon, and it gets built, and it doesn't have sloppy, slow code\")", async () => {
  const { readdirSync, readFileSync, statSync } = await import("node:fs");
  const { join, relative } = await import("node:path");
  it("no file of the game but world/engine.ts uses Three.js: a world (a town, a dungeon) makes nothing drawn itself; it hands the engine data", () => {
    const root = join(__dirname, "../src");
    const files: string[] = [];
    const walk = (d: string) => {
      for (const n of readdirSync(d)) {
        const p = join(d, n);
        if (statSync(p).isDirectory()) walk(p);
        else if (/\.(ts|tsx)$/.test(n)) files.push(p);
      }
    };
    walk(root);
    expect(files.length).toBeGreaterThan(100);
    const users = files.filter((f) => /from ["']three["']|import\(["']three["']\)|\bTHREE\./.test(readFileSync(f, "utf8"))).map((f) => relative(root, f));
    expect(users).toEqual(["world/engine.ts"]);
  });
});

describe("the world engine: the look pass (Dec 7)", async () => {
  const { bakePools, lampsOf } = await import("../src/world/lightmap.ts");
  const { NO_LOOK } = await import("../src/world/types.ts");
  const { glideAt, glideSpeed, Turn, LookAround, lockIn } = await import("../src/town/turn.ts");
  const { StreetZoom } = await import("../src/town/zoom-steps.ts");
  const { TOWN_FEEL } = await import("../src/town/feel.ts");
  const { lookOn, townLook } = await import("../src/town/engine3d.ts");
  const SET = { texels: 4, lampReach: 6, lampK: 1, doorReach: 6, doorK: 1, windowReach: 1, windowK: 0.5, windowTop: 3, color: 0xff8000, strength: 1, wallFrom: 1, wallTo: 3 };
  const LOOK = { ...NO_LOOK, pools: SET, halo: { reach: 0.5, strength: 0.2 } };
  /** A 32 px picture a square: a lamp one square wide and two tall, its pool drawn round its foot and its glass up its post. */
  const lamp = (x: number, y: number) => ({ x, y, w: 1, h: 2, ax: 0.5, ay: 1, pic: PIC, px: 32, glows: [{ pic: PIC, x: 0, y: 56, w: 32, h: 16 }, { pic: PIC, x: 12, y: 4, w: 8, h: 8 }] });
  /** The pools' light at a ground point (0 to 255, red). */
  const at = (m: { w: number; data: Uint8Array }, x: number, y: number) => m.data[(Math.floor((y + 0.5) * 4) * m.w + Math.floor((x + 0.5) * 4)) * 4]!;

  it("a glow at a sprite's foot is a pool on the ground; one up a wall is a window, weaker the higher it is; one under a wall's foot lies out in front", () => {
    const b = box("a", 2, 2, 4, 4, 4);
    // (Its south wall, 32 px a square: a window a square up, one three squares up, and a door's pool drawn under its foot.)
    const south = { ...b.walls[0]!, px: 32, glows: [{ pic: PIC, x: 16, y: 80, w: 32, h: 32 }, { pic: PIC, x: 16, y: 16, w: 32, h: 32 }, { pic: PIC, x: 0, y: 128, w: 64, h: 16, tone: 0x00ff00 }] };
    const w = { ...world([{ ...b, walls: [south, ...b.walls.slice(1)] }]), sprites: [lamp(6, 6)] };
    const lamps = lampsOf(w, SET);
    // The lamp's pool (its glass, up the post, is no light on the ground); the low window; the door's pool. The high window lights nothing.
    expect(lamps.map((l) => [l.x, +l.y.toFixed(2), +l.r.toFixed(2), l.shadows])).toEqual([[6, 6, 3, true], [3, 1.55, 1.5, false], [3, 1, 6, true]]);
    expect(lamps[1]!.k).toBeCloseTo(0.5 * (1 - 1 / 3));
    expect(lamps.map((l) => l.color)).toEqual([0xff8000, 0xff8000, 0x00ff00]);
  });

  it("the pools: a lamp lights the ground round it and nothing past its reach; a building shadows it; a wall's foot reads the ground's light", () => {
    const w = { ...world([box("a", 3, 0, 4, 4, 3)]), sprites: [lamp(2, 2)] };
    const m = bakePools(w, lampsOf(w, SET), 4);
    expect([m.w, m.h]).toEqual([32, 32]);
    // Brightest at its foot, less a square out, none past its reach of three squares.
    expect(at(m, 2, 2)).toBeGreaterThan(at(m, 1, 2));
    expect(at(m, 1, 2)).toBeGreaterThan(40);
    expect(at(m, 2, 5.6)).toBe(0);
    // In its own color (orange: red, half as much green, no blue).
    const i = (10 * m.w + 10) * 4;
    expect(m.data[i + 1]! / m.data[i]!).toBeCloseTo(0.5, 0);
    expect(m.data[i + 2]).toBe(0);
    // The block stands from x 3 to 4: the ground east of it, within the lamp's reach, is in its shadow.
    expect(at(m, 4.4, 2)).toBe(0);
    // Just inside its west wall the picture holds the light of the ground the wall stands on, so the wall's foot is lit; deeper in, nothing.
    expect(at(m, 3.1, 2)).toBeGreaterThan(40);
    expect(at(m, 3.6, 2)).toBe(0);
    // A hedge (under a square tall) shadows nothing.
    const low = { ...world([box("hedge", 3, 0, 4, 4, 0.5)]), sprites: [lamp(2, 2)] };
    expect(at(bakePools(low, lampsOf(low, SET), 4), 3.4, 2)).toBeGreaterThan(0);
  });

  it("where the ground wraps, a lamp at its edge lights the other side", () => {
    const w = { ...world([]), sprites: [lamp(0, 4)] };
    w.ground = { ...w.ground, wrapX: true };
    const m = bakePools(w, lampsOf(w, SET), 4);
    expect(at(m, 7, 4)).toBeGreaterThan(40);
    expect(at({ ...m, data: bakePools({ ...w, ground: { ...w.ground, wrapX: false } }, lampsOf(w, SET), 4).data }, 7, 4)).toBe(0);
  });

  it("with the pools on, a pool drawn at a foot isn't drawn as a picture too; a light of its own gets its soft glow, never under the ground; a window none (Dec 8)", () => {
    const b = box("a", 2, 2, 4, 4, 4);
    // (A lantern low on the wall, a window up it, a door's pool drawn under its foot.)
    const south = { ...b.walls[0]!, px: 32, glows: [{ pic: PIC, x: 16, y: 104, w: 32, h: 16, flicker: true, light: true }, { pic: PIC, x: 16, y: 16, w: 16, h: 16 }, { pic: PIC, x: 0, y: 128, w: 64, h: 16 }] };
    const w = { ...world([{ ...b, walls: [south, ...b.walls.slice(1)] }]), sprites: [lamp(6, 6)] };
    const kinds = (look?: typeof LOOK) => Object.fromEntries(meshes(w, PAGES, look).map((m) => [m.kind, m.position.length / 12]));
    // Before: the wall's three glows and the lamp's two, as pictures. With the look: the lantern, the window and the lamp's glass, and
    // the lantern's halo alone (Eric, Dec 7: a soft glow in the air round every window was "way too many lights").
    expect(kinds()).toMatchObject({ glow: 3, spriteGlow: 2 });
    expect(kinds().halo).toBeUndefined();
    expect(kinds(LOOK)).toMatchObject({ glow: 2, spriteGlow: 1, halo: 1 });
    const halo = meshes(w, PAGES, LOOK).find((m) => m.kind === "halo")!;
    // Half a square wider than the light all round, cut at the ground; each corner knows the light's half size; it sways with its light.
    expect([...halo.position].filter((_, k) => k % 3 === 2).map((z) => +z.toFixed(3))).toEqual([0, 0, 1.25, 1.25]);
    expect([...halo.corner]).toEqual([0.5, 0.25, 0.5, 0.25, 0.5, 0.25, 0.5, 0.25]);
    expect(halo.color[3]).toBeGreaterThanOrEqual(128);
    expect(meshes(w, PAGES, LOOK).find((m) => m.kind === "glow")!.color[3]).toBe(halo.color[3]);
  });

  it("a lamp's flame flickers (Dec 8, the audit's section 6 #3): a sprite's light marked to sway carries its sway, as a wall's does; one not marked, none", () => {
    const steady = lamp(6, 6);
    const lit = { ...steady, glows: steady.glows.map((g) => ({ ...g, flicker: true })) };
    const sw = (sp: typeof steady) => meshes({ ...world([]), sprites: [sp] }, PAGES, LOOK).find((m) => m.kind === "spriteGlow")!.color[3];
    expect(sw(lit)).toBeGreaterThanOrEqual(128);
    expect(sw(steady)).toBe(0);
  });

  it("a handful of windows lit (Eric, Dec 7: \"a couple windows in a couple of the buildings lit is plenty\"): the share of them, two to a building at most, the same every time; the lights of their own and the pools at a foot all stay", async () => {
    const { litWindows } = await import("../src/town/world-town.ts");
    // (Forty buildings, each with ten windows up its front, a lantern by its door and a door's pool drawn under its foot.)
    const blocks = Array.from({ length: 40 }, (_, i) => {
      const b = box(`b${i}`, i * 3, 0, i * 3 + 2, 2, 4);
      const glows = [...Array.from({ length: 10 }, (_, k) => ({ pic: PIC, x: 4 + k * 6, y: 56, w: 16, h: 16 })), { pic: PIC, x: 2, y: 100, w: 6, h: 6, light: true, flicker: true }, { pic: PIC, x: 0, y: 128, w: 64, h: 16 }];
      return { ...b, walls: [{ ...b.walls[0]!, px: 32, glows }, ...b.walls.slice(1)] };
    });
    const count = (bl: Block[]) => {
      const per = bl.map((b) => b.walls[0]!.glows!.filter((g) => !g.light && g.y < 100).length);
      return { windows: per.reduce((a, n) => a + n, 0), buildings: per.filter((n) => n > 0).length, most: Math.max(...per), lights: bl.reduce((a, b) => a + b.walls[0]!.glows!.filter((g) => g.light || g.y >= 100).length, 0) };
    };
    const lit = litWindows(blocks, 0.05);
    expect(count(lit)).toEqual({ windows: 20, buildings: 10, most: 2, lights: 80 });
    expect(litWindows(blocks, 0.05).map((b) => b.walls[0]!.glows!.map((g) => g.x))).toEqual(lit.map((b) => b.walls[0]!.glows!.map((g) => g.x)));
    expect(count(litWindows(blocks, 0))).toMatchObject({ windows: 0, lights: 80 });
    // (A window left dark has no light at all: no picture, no pool on the ground. Each building's lantern and its door's pool light it.)
    expect(lampsOf(world(litWindows(blocks, 0)), SET).length).toBe(80);
    expect(lampsOf(world(blocks), SET).length).toBe(80 + 400);
    // (Dec 8: a boss's home keeps every light of its own, its lit doorway too, and isn't counted among the windows.)
    const own = litWindows(blocks, 0.05, (b) => b.id === "b0");
    expect(own[0]!.walls[0]!.glows).toHaveLength(12);
    expect(count(own.slice(1)).windows).toBe(Math.round(390 * 0.05));
  });

  it("a light past the fog's end is left out whole, never half (Dec 7, the audit): wherever the focus, one with any corner past the fog's end and its mesh's span has every corner past the fog's end", () => {
    const b = box("a", 2, 2, 6, 4, 4);
    // (A wide lit doorway and a small window.)
    const south = { ...b.walls[0]!, px: 32, glows: [{ pic: PIC, x: 0, y: 64, w: 96, h: 64, light: true }, { pic: PIC, x: 100, y: 16, w: 8, h: 8, light: true }] };
    const w = { ...world([{ ...b, walls: [south, ...b.walls.slice(1)] }]), sprites: [lamp(9, 9)] };
    const lights = meshes(w, PAGES, LOOK).filter((m) => m.kind === "glow" || m.kind === "halo");
    const span = Math.max(...lights.map((m) => m.span));
    expect(span).toBeGreaterThan(3);
    // (The engine's own margin, `uGlowSpan`: the span and half a square.)
    const margin = span + 0.5;
    const fog = 10;
    for (const m of lights)
      for (let q = 0; q < m.position.length / 12; q++)
        for (const [fx, fy] of [[-8, 3], [0, 20], [16, 4], [4, -9.3], [20, 20]] as const) {
          const d = [0, 1, 2, 3].map((k) => Math.hypot(m.position[q * 12 + k * 3]! - fx, m.position[q * 12 + k * 3 + 1]! - fy));
          if (d.some((v) => v >= fog + margin)) expect(d.every((v) => v >= fog), `${m.kind} ${q} from ${fx},${fy}`).toBe(true);
        }
  });

  it("the sun's side: a pictured wall's green says how far it's turned to the sun; without it, every channel is its shade as before", () => {
    const b = box("a", 0, 0, 2, 2, 2);
    const greens = (look = NO_LOOK) => {
      const m = meshes(world([b]), PAGES, look).find((x) => x.kind === "block")!;
      return [0, 4, 8, 12].map((v) => m.color[v * 4 + 1]!);
    };
    // (Its walls run south, east, north, west. The sun in the west: the west wall full, the east none, the others half.)
    expect(greens({ ...NO_LOOK, sun: [-1, 0] })).toEqual([128, 0, 128, 255]);
    expect(greens()).toEqual([255, 255, 255, 255]);
  });

  it("a glide never bumps before it starts, and a speed handed over with a placed heading is spent by the next aim, turn or not (Dec 7, the audit)", () => {
    for (const t of [-0.5, -0.01, 0]) expect(glideAt(10, 100, 3, 500, t)).toBe(10);
    // Placed at 90 with a speed, then aimed at 90 (no turn): a later turn starts from rest.
    const t = new Turn(0, true);
    t.set(90, 0.5);
    t.aim(90, 0);
    t.aim(180, 1000);
    expect(t.at(1001) - t.at(1000)).toBeLessThan(0.05);
  });

  it("a move from rest is the old curve exactly; one caught midway goes on at the speed it had", () => {
    const old = (t: number) => t * t * (3 - 2 * t);
    for (const t of [0, 0.1, 0.37, 0.5, 0.9, 1]) expect(glideAt(10, 100, 0, 500, t)).toBeCloseTo(10 + 90 * old(t), 9);
    // The camera's turn: a quarter turn, re-aimed halfway at a half turn.
    const run = (carry: boolean) => {
      const t = new Turn(0, carry);
      t.aim(90, 0);
      const ms = TOWN_FEEL.streetTurnMs;
      const before = (t.at(ms / 2) - t.at(ms / 2 - 1)) / 1;
      t.aim(180, ms / 2);
      const after = (t.at(ms / 2 + 1) - t.at(ms / 2)) / 1;
      return { before, after, end: t.at(ms / 2 + t.ms), mid: t.at(ms / 2), ms: t.ms };
    };
    const plain = run(false);
    const carried = run(true);
    // Without the switch it stops dead and starts again, as ever; with it, the speed carries through. Either way it takes as long and ends there.
    expect(plain.after).toBeLessThan(plain.before * 0.05);
    expect(carried.after).toBeGreaterThan(carried.before * 0.9);
    expect(carried.after).toBeLessThan(carried.before * 1.1);
    expect([carried.mid, carried.end, carried.ms]).toEqual([plain.mid, 180, plain.ms]);
    expect(glideSpeed(0, 90, 0, 500, 0)).toBe(0);
    // The zoom: a second press of − while the first glides.
    const z = new StreetZoom(1, false, 4, true);
    z.press(true, 0);
    const half = TOWN_FEEL.streetZoomMs / 2;
    const v0 = z.at(half) - z.at(half - 1);
    z.press(true, half);
    expect(z.at(half + 1) - z.at(half)).toBeGreaterThan(v0 * 0.9);
    expect(z.at(half + TOWN_FEEL.streetZoomMs)).toBe(3);
    // A snap still easing as you set off is handed to the turn at the pace it had.
    const turn = new Turn(0, true);
    const look = new LookAround(true);
    look.grab(0);
    look.drag(-200, 600);
    expect(look.release(0, 0)).toBe(90);
    const s = TOWN_FEEL.streetSnapMs / 2;
    const pace = look.at(s) - look.at(s - 1);
    const h = turn.at(s) + look.at(s);
    expect(lockIn(turn, look, s)).toBe(90);
    expect(turn.at(s)).toBeCloseTo(h, 9);
    expect(Math.abs(turn.at(s + 1) - h)).toBeGreaterThan(Math.abs(pace) * 0.9);
    expect(turn.at(s + 5000)).toBe(90);
  });

  it("each switch of the look is its own: the settings', or the ones `?look=` keeps on", () => {
    expect(lookOn(null)).toEqual(TOWN_FEEL.look3d);
    // (Eric, Dec 7: "go keep all five": each on by default.)
    expect(TOWN_FEEL.look3d).toEqual({ pools: true, glow: true, skyEase: true, camEase: true, sunSide: true });
    expect(lookOn("none")).toEqual({ pools: false, glow: false, skyEase: false, camEase: false, sunSide: false });
    expect(lookOn("pools+glow")).toEqual({ pools: true, glow: true, skyEase: false, camEase: false, sunSide: false });
    expect(townLook(lookOn("none"))).toEqual(NO_LOOK);
    const all = townLook(lookOn("pools+glow+skyEase+camEase+sunSide"));
    expect(all.pools).toBe(TOWN_FEEL.look3dPools);
    expect(all.easeS).toBe(TOWN_FEEL.skyCheckMs / 1000);
    expect(Math.hypot(...all.sun!)).toBeCloseTo(1);
  });
});

describe("the world engine: the camera", () => {
  const FLAT = { W: 800, H: 600, F: 500, cx: 400, cy: 240, h: 4, back: 3, pitch: 20, heading: 0, x: 10, y: 10, near: 0.1, far: 60, curve: 0, curveX: 1, upright: false };
  const lens = () => setLens(newLens(), FLAT);

  it("stands behind and above the focus, and the focus projects under the lens center", () => {
    const l = lens();
    expect([...l.pos]).toEqual([10, 7, 4]);
    const p = { x: 0, y: 0, depth: 0, k: 0 };
    expect(project(l, 10, 10, 0, p)).toBe(true);
    expect(p.x).toBeCloseTo(400);
    expect(p.y).toBeGreaterThan(240);
    // East of the focus is right of it on the screen; north of it is higher up.
    const q = { x: 0, y: 0, depth: 0, k: 0 };
    project(l, 12, 10, 0, q);
    expect(q.x).toBeGreaterThan(p.x);
    project(l, 10, 13, 0, q);
    expect(q.y).toBeLessThan(p.y);
    // Behind the camera: nothing.
    expect(project(l, 10, 0, 0, q)).toBe(false);
  });

  it("a screen point goes back to the ground point it shows, at any heading, on flat and on curved ground", () => {
    for (const curve of [0, 0.004]) {
      for (const heading of [0, 90, 180, 270, 37]) {
        const l = setLens(newLens(), { ...FLAT, heading, curve, curveX: 0.6 });
        const p = { x: 0, y: 0, depth: 0, k: 0 };
        const g = { x: 0, y: 0 };
        for (const [x, y] of [[10, 10], [11.5, 12], [8, 14]] as const) {
          if (!project(l, x, y, 0, p)) continue;
          expect(toGround(l, p.x, p.y, g)).toBe(true);
          expect(g.x).toBeCloseTo(x, 3);
          expect(g.y).toBeCloseTo(y, 3);
        }
        // Above the horizon: the sky.
        expect(toGround(l, 400, 0, g)).toBe(false);
      }
    }
  });

  it("facing east, the camera stands west of the focus and east is right ahead", () => {
    const l = setLens(newLens(), { ...FLAT, heading: 90 });
    expect([...l.pos]).toEqual([7, 10, 4]);
    expect([...l.ahead]).toEqual([1, 0]);
  });

  it("its matrices put a point where `project` does (true perspective)", () => {
    const l = lens();
    const view: number[] = [];
    const P: number[] = [];
    worldMatrix(l, view);
    projectionMatrix(l, P);
    const pt = [11.5, 12, 1.5];
    // Into the camera's space (the world matrix is a turn and a move: its inverse by hand).
    const d = [pt[0]! - view[12]!, pt[1]! - view[13]!, pt[2]! - view[14]!];
    const cam = [0, 1, 2].map((c) => d[0]! * view[c * 4]! + d[1]! * view[c * 4 + 1]! + d[2]! * view[c * 4 + 2]!);
    const clip = [0, 1, 2, 3].map((r) => P[r]! * cam[0]! + P[4 + r]! * cam[1]! + P[8 + r]! * cam[2]! + P[12 + r]!);
    const sx = ((clip[0]! / clip[3]! + 1) / 2) * l.W;
    const sy = ((1 - clip[1]! / clip[3]!) / 2) * l.H;
    const p = { x: 0, y: 0, depth: 0, k: 0 };
    project(l, pt[0]!, pt[1]!, pt[2]!, p);
    expect(sx).toBeCloseTo(p.x, 6);
    expect(sy).toBeCloseTo(p.y, 6);
    expect(clip[3]).toBeCloseTo(p.depth, 6);
  });

  it("heights parallel to the screen: a point up a wall is straight above its foot, at its foot's size and depth", () => {
    const l = setLens(newLens(), { ...FLAT, curve: 0.004, curveX: 0.6, upright: true });
    const foot = { x: 0, y: 0, depth: 0, k: 0 };
    const top = { x: 0, y: 0, depth: 0, k: 0 };
    project(l, 12, 15, 0, foot);
    project(l, 12, 15, 2.5, top);
    expect(top.x).toBeCloseTo(foot.x, 9);
    expect(top.y).toBeCloseTo(foot.y - 2.5 * foot.k, 9);
    expect(top.depth).toBe(foot.depth);
    expect(top.k).toBe(foot.k);
  });
});

// Eric, Dec 7: "the viewing angles should have not changed". The 3D town looks through the old camera's own numbers.
describe("the town's camera through the engine's lens", async () => {
  const cam = await import("../src/town/camera.ts");
  const { TOWN_FEEL } = await import("../src/town/feel.ts");

  it("puts every ground point where the old camera does: every zoom step, a phone and a computer, any heading", () => {
    const steps = TOWN_FEEL.streetZoomSteps;
    const v = cam.newView();
    const pair = { tall: { ...steps[0]!.tall }, wide: { ...steps[0]!.wide } };
    const old = { x: 0, y: 0, k: 0, depth: 0 } as Parameters<typeof cam.proj>[4];
    const p = { x: 0, y: 0, depth: 0, k: 0 };
    const at = { dx: 0, dz: 0 };
    let seen = 0;
    for (const [W, H] of [[390, 700], [1360, 948], [844, 390]] as const) {
      for (let step = 0; step < steps.length; step++) {
        for (const heading of [0, 90, 213]) {
          cam.stepCams(steps, step, pair);
          cam.setView(v, W, H, 0, 1, 0, 0, pair, step);
          cam.setHeading(v, heading);
          const l = setLens(newLens(), { W, H, F: v.F, cx: W / 2, cy: v.cy, h: v.h, back: v.back, pitch: v.P.th, heading, x: 31, y: 17, near: 0.5, far: 200, curve: v.c, curveX: v.kx, upright: true });
          for (const [x, y] of [[31, 17], [33.5, 20], [27, 25], [31, 16], [40, 30], [31, 45]] as const) {
            cam.rel(v, 31, 17, x, y, at);
            const a = cam.proj(v, at.dx, at.dz, 0, old);
            expect(project(l, x, y, 0, p)).toBe(a);
            if (!a) continue;
            seen++;
            expect(p.x).toBeCloseTo(old.x, 6);
            expect(p.y).toBeCloseTo(old.y, 6);
            expect(p.k).toBeCloseTo(old.k, 6);
            expect(p.depth).toBeCloseTo(old.depth, 6);
          }
        }
      }
    }
    expect(seen).toBeGreaterThan(steps.length * 9 * 4);
  });
});

describe("Chess Town as a world", async () => {
  const { townPics, townWorld, groundKind, groundColors } = await import("../src/town/world-town.ts");
  const { makeTownArt } = await import("../src/town/pictures.ts");
  const { townWants } = await import("../src/town/pictures.ts");
  const { geomOf } = await import("../src/town/box-geom.ts");
  const { TOWN_W, TOWN_D } = await import("../src/town/camera.ts");
  type TownManifest = import("../src/town/manifest.ts").TownManifest;

  /** A manifest with a place for every picture the town asks the bake for (each a square on one page), and every roof's and glow's pieces. */
  const art = makeTownArt();
  const pictures: TownManifest["pictures"] = {};
  const roofs: TownManifest["roofs"] = {};
  let n = 0;
  const place = (name: string) => (pictures[name] ??= [0, (n % 60) * 32, Math.floor(n++ / 60) * 32, 32, 32]);
  for (const w of townWants(art)) {
    if (w.kind === "roof") {
      const faces = geomOf(w.b.box).faces;
      place(`${w.name}/0`);
      roofs[w.name] = faces.flatMap(() => [0, 1, 1, 30, 30, 2, 2]);
    } else place(w.name);
  }
  const manifest: TownManifest = { v: 5, start: "x", files: [{ name: "p", group: "full", district: "x", towns: ["player", "admin"], w: 2048, h: 2048, bytes: 1 }], pictures, roofs, glows: {}, anims: {}, tops: {}, rows: {} };
  const pics = townPics(manifest, "admin");
  const { world: w, gaps } = townWorld(pics, art);

  it("every box of the town is a block, and every picture it needs is one the bake makes", () => {
    expect(w.blocks.length).toBe(art.boxes.length);
    expect(w.blocks.length).toBeGreaterThan(150);
    expect(gaps).toEqual({ pictures: [], roofs: [] });
  });

  it("every building is solid by construction: filled, a wall on all four edges, but for the open pens", () => {
    let open = 0;
    art.boxes.forEach((b, i) => {
      const blk = w.blocks[i]!;
      expect(blk.foot.length).toBe(4);
      if (b.box.back) {
        open++;
        expect(blk.fill).toBe(false);
        return;
      }
      expect(blk.fill).not.toBe(false);
      // (A side its neighbor covers has no picture: it's a plain wall, never a missing one.)
      for (const side of [1, 3]) if (b.box[side === 1 ? "right" : "left"]) expect(blk.walls[side]).not.toBeNull();
    });
    expect(open).toBeGreaterThan(0);
    expect(open).toBeLessThan(10);
  });

  it("a covered side wears a picture: its own where the bake has it, else its opposite side's mirrored, else its own front's", () => {
    let n = 0;
    let pictured = 0;
    art.boxes.forEach((b, i) => {
      for (const [hidden, side, other, k] of [[b.hideR, b.box.right, b.box.left, 1], [b.hideL, b.box.left, b.box.right, 3]] as const) {
        const wall = w.blocks[i]!.walls[k];
        if (!hidden || !side || !wall) continue;
        n++;
        const own = !!pics.pic(`${side.ch.id}#0`);
        const opposite = !!other && !!pics.pic(`${other.ch.id}#0`);
        // (Neither: its own front's picture, which every box has; plain only for a box with no front picture, a hedge.)
        expect(wall.pic !== null, w.blocks[i]!.id).toBe(own || opposite || (b.kind !== "hedge" && !!pics.pic(`${b.box.front.id}#0`)));
        expect(!!wall.flip, w.blocks[i]!.id).toBe(!own && opposite);
        if (wall.pic) pictured++;
      }
    });
    expect(n).toBeGreaterThan(20);
    expect(pictured).toBeGreaterThan(0);
    // Only the hedges stay, whatever side they're on: the Colosseum is left out between the camera and you as any building (Dec 24).
    art.boxes.forEach((b, i) => expect(!!w.blocks[i]!.stays, b.kind).toBe(b.kind === "hedge"));
  });

  it("the ground is the plan's: a kind a square, five kinds, lighter under snow", () => {
    expect(w.ground.kind.length).toBe(TOWN_W * TOWN_D);
    const kinds = new Set(w.ground.kind);
    for (const k of kinds) expect(k).toBeLessThan(5);
    expect(kinds.size).toBeGreaterThanOrEqual(4);
    expect(groundKind(0)).toBe(w.ground.kind[0]);
    const dry = groundColors(false);
    const snow = groundColors(true);
    expect(dry.length).toBe(5);
    for (let i = 0; i < 5; i++) expect(snow[i]!.light & 255).toBeGreaterThan(dry[i]!.light & 255);
  });

  it("the props that aren't boxes are sprites standing on their feet", () => {
    expect(w.sprites.length).toBeGreaterThan(50);
    for (const s of w.sprites) {
      expect(s.w).toBeGreaterThan(0);
      expect(s.h).toBeGreaterThan(0);
      expect(s.ay).toBeGreaterThan(0.4);
    }
  });
});

describe("the world engine: the unpack settings Three.js reads back before each copy (Dec 8, #1333's full run)", async () => {
  const { keepUnpackState } = await import("../src/world/engine.ts");
  it("UNPACK_ROW_LENGTH and UNPACK_IMAGE_HEIGHT are answered from what was set, never asked of the GPU; everything else as ever", () => {
    const set: [number, unknown][] = [];
    const asked: number[] = [];
    const gl = {
      UNPACK_ROW_LENGTH: 0x0cf2,
      UNPACK_IMAGE_HEIGHT: 0x806e,
      UNPACK_ALIGNMENT: 0x0cf5,
      pixelStorei(p: number, v: unknown) {
        set.push([p, v]);
      },
      getParameter(p: number) {
        asked.push(p);
        return 4;
      },
    } as unknown as WebGL2RenderingContext;
    keepUnpackState(gl);
    expect([gl.getParameter(0x0cf2), gl.getParameter(0x806e)]).toEqual([0, 0]);
    gl.pixelStorei(0x0cf2, 638);
    gl.pixelStorei(0x806e, 150);
    expect([gl.getParameter(0x0cf2), gl.getParameter(0x806e)]).toEqual([638, 150]);
    gl.pixelStorei(0x0cf2, 0);
    expect(gl.getParameter(0x0cf2)).toBe(0);
    expect(asked).toEqual([]);
    // (Every setting still reaches the context; any other is read from it.)
    gl.pixelStorei(0x0cf5, 1);
    expect(set).toEqual([[0x0cf2, 638], [0x806e, 150], [0x0cf2, 0], [0x0cf5, 1]]);
    expect(gl.getParameter(0x0cf5)).toBe(4);
    expect(asked).toEqual([0x0cf5]);
  });
});

describe("waiting for the shaders (Dec 24)", async () => {
  const { programsReady } = await import("../src/world/engine.ts");
  /** A renderer with two programs, linked once `linked` says so; let go, it knows nothing about them (as Three.js's `dispose` leaves it). */
  const renderer = (linked: () => boolean) => {
    const known = new Map<object, object>([{}, {}].map((m) => [m, { currentProgram: { isReady: linked } }]));
    const r = { compile: () => new Set(known.keys()), extensions: { has: () => true }, properties: { get: (m: object) => known.get(m) ?? {} } };
    return { r: r as unknown as Parameters<typeof programsReady>[0], dispose: () => known.clear() };
  };
  const [scene, camera] = [{} as never, {} as never];

  it("ends once every program is linked", async () => {
    let asked = 0;
    await programsReady(renderer(() => ++asked > 5).r, scene, camera, () => false);
    expect(asked).toBeGreaterThan(5);
  });

  it("ends quietly when the engine is let go meanwhile (the town left as it loads)", async () => {
    const { r, dispose } = renderer(() => false);
    let gone = false;
    const wait = programsReady(r, scene, camera, () => gone);
    gone = true;
    dispose();
    await expect(wait).resolves.toBeUndefined();
  });
});
