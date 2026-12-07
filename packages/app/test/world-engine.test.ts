import { describe, expect, it, vi } from "vitest";

// The world engine's data (Dec 6, docs/decisions/2026-12-06-world-engine.md): blocks closed, rows merged, step walls, the camera's
// numbers, and Chess Town (an admin's: every home) made a world from its plan.
vi.mock("../src/town/admin-town.ts", () => ({ ADMIN_TOWN: true }));

const { boundsOf, meshes, nearSide, packAtlas } = await import("../src/world/blocks.ts");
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

  it("the near side: a block is left out only when all of it is nearer the camera than the line behind the focus; one that reaches past the line stands whole", () => {
    // The camera faces north (0, 1), its focus at (10, 10): the line is 0.9 squares south of the focus, at y = 9.1.
    const near = (b: Block) => nearSide(boundsOf(b), 10, 10, 0, 1, 0.9);
    // Wholly south of the line: left out, however far to the side it stands.
    expect(near(box("a", 8, 5, 12, 9, 3))).toBe(true);
    expect(near(box("far-east", 30, 5, 34, 9, 3))).toBe(true);
    // Reaching past the line, or beyond it: whole. (A row beside you, running past the camera, is never sliced.)
    expect(near(box("b", 8, 5, 12, 9.5, 3))).toBe(false);
    expect(near(box("row-beside", 6, 2, 8, 20, 3))).toBe(false);
    expect(near(box("c", 8, 11, 12, 14, 3))).toBe(false);
    // A block that stays is never left out.
    expect(near(box("hedge", 8, 5, 12, 9, 1, { stays: true }))).toBe(false);
    // The way kept clear (2 squares to either side of the line of sight): a block reaching over the line to the near side is left
    // out when it comes that near the way, and stands when it's farther to the side (a row beside the street).
    const way = (b: Block) => nearSide(boundsOf(b), 10, 10, 0, 1, 0.9, 2);
    expect(way(box("beside-the-way", 11, 6, 14, 10, 3))).toBe(true);
    expect(way(box("row-beside", 12.5, 2, 15, 20, 3))).toBe(false);
    expect(way(box("ahead", 9, 9.2, 11, 12, 3))).toBe(false);
    expect(way(box("hedge", 9, 6, 11, 10, 1, { stays: true }))).toBe(false);
    // Facing north-east the line turns with the camera: a block south-west of it is on the near side, one north-east isn't.
    const k = Math.SQRT1_2;
    expect(nearSide(boundsOf(box("sw", 5, 5, 8, 8, 3)), 10, 10, k, k, 0.9)).toBe(true);
    expect(nearSide(boundsOf(box("ne", 11, 11, 14, 14, 3)), 10, 10, k, k, 0.9)).toBe(false);
  });

  it("a wall may wear its picture mirrored: a covered side in its opposite side's picture", () => {
    const b = box("a", 0, 0, 2, 3, 4);
    const us = (flip: boolean) => {
      const [m] = meshes(world([{ ...b, walls: [{ ...b.walls[0]!, flip }, null, null, null] }]), PAGES);
      return [...m!.uv.subarray(0, 8)].filter((_, i) => i % 2 === 0);
    };
    expect(us(true)).toEqual([...us(false)].map((u, i, all) => all[i === 0 || i === 3 ? 1 : 0]!));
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

  it("the sprites are one mesh for the whole world, however far apart they stand: one draw, not one a chunk", () => {
    const sprite = (x: number, y: number) => ({ x, y, w: 1, h: 2, ax: 0.5, ay: 1, pic: PIC });
    const w = { ...world([box("a", 0, 0, 2, 2, 2), box("b", 20, 20, 22, 22, 2)]), sprites: [sprite(1, 3), sprite(21, 23), sprite(40, 40)] };
    const ms = meshes(w, PAGES);
    expect(ms.filter((m) => m.kind === "block").map((m) => m.whole)).toEqual([false, false]);
    const sprites = ms.filter((m) => m.kind === "sprite");
    expect(sprites.length).toBe(1);
    expect(sprites[0]!.whole).toBe(true);
    expect(sprites[0]!.position.length / 12).toBe(3);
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

  it("the atlas stacks every page on the layers of one texture: none overlaps another, none runs off its layer", () => {
    const sizes = [{ w: 2040, h: 979 }, { w: 158, h: 127 }, { w: 2040, h: 116 }, { w: 2044, h: 920 }, { w: 2033, h: 332 }, { w: 507, h: 112 }, { w: 2048, h: 600 }];
    const at = packAtlas(sizes);
    expect(at.W).toBe(2048);
    expect(at.H).toBe(1024);
    expect(at.at.length).toBe(sizes.length);
    sizes.forEach((p, i) => {
      const a = at.at[i]!;
      expect(a.layer).toBeLessThan(at.layers);
      expect(a.y + p.h).toBeLessThanOrEqual(at.H);
      sizes.forEach((q, j) => {
        const b = at.at[j]!;
        if (j <= i || b.layer !== a.layer) return;
        expect(a.y + p.h <= b.y || b.y + q.h <= a.y).toBe(true);
      });
    });
    // (Packed tight: the fewest layers their heights need.)
    expect(at.layers).toBe(Math.ceil(sizes.reduce((n, p) => n + p.h, 0) / 1024));
    // A page taller than a layer's least height makes the layers that tall.
    expect(packAtlas([{ w: 100, h: 1500 }]).H).toBe(1500);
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
    // The hedges and the Colosseum's ring and portal stay, whatever side they're on.
    art.boxes.forEach((b, i) => expect(!!w.blocks[i]!.stays, b.kind).toBe(b.kind === "hedge" || b.kind === "ring" || b.kind === "portal"));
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
