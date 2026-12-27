import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ART, ART_H, ART_W } from "../src/dungeon-tokens/art.ts";
import { seenBox } from "../src/dungeon-tokens/BigMap.tsx";
import { HOLIDAY_MAZE } from "../src/dungeon-tokens/maze.ts";
import { Kind, kindAt, lastOpen, placeOf, reachable, walkable, type MazeData, type Tile } from "../src/dungeon-tokens/rules.ts";
import { loadRun, newRun, saveRun, settle, type Run } from "../src/dungeon-tokens/state.ts";
import { OX, OY, worldOf } from "../src/dungeon-tokens/world.ts";

/**
 * The maze's last stretch (Eric, Dec 19; docs/areas/dungeon-tokens.md, "The last stretch"): the path from Holly straight north to
 * Santa's workshop. It is part of the place only once Holly is beaten, so the screen builds and draws nothing of it before; no tile
 * changes its coordinates when it opens; a run kept before it existed still loads; and Holly's win gives the tokens for the walk.
 */
const WHOLE = placeOf(HOLIDAY_MAZE);
const SHUT = placeOf(HOLIDAY_MAZE, false);
const LAST = HOLIDAY_MAZE.last!;
const HOLLY = WHOLE.minions.find((m) => m.id === "holly")!;
const SRC = join(dirname(fileURLToPath(import.meta.url)), "../src/dungeon-tokens");

/** Every tile you can walk to from the start, four ways, never through a tile in `blocked`. */
function walked(p: typeof WHOLE, blocked: readonly Tile[]): Set<string> {
  const seen = new Set<string>([`${p.start.c},${p.start.r}`]);
  const todo = [p.start];
  while (todo.length) {
    const t = todo.pop()!;
    for (const [dc, dr] of [[0, 1], [1, 0], [0, -1], [-1, 0]] as const) {
      const n = { c: t.c + dc, r: t.r + dr };
      const k = `${n.c},${n.r}`;
      if (seen.has(k) || !walkable(p, n.c, n.r) || blocked.some((b) => b.c === n.c && b.r === n.r)) continue;
      seen.add(k);
      todo.push(n);
    }
  }
  return seen;
}

describe("the last stretch in the map", () => {
  it("opens on Holly: closed until she is beaten, and a maze with no stretch is always open", () => {
    expect(LAST.after).toBe("holly");
    expect(lastOpen(HOLIDAY_MAZE, [])).toBe(false);
    expect(lastOpen(HOLIDAY_MAZE, ["jingle", "tinsel", "sprout"])).toBe(false);
    expect(lastOpen(HOLIDAY_MAZE, ["jingle", "holly"])).toBe(true);
    const { last: _l, ...plain } = HOLIDAY_MAZE;
    expect(lastOpen(plain as MazeData, [])).toBe(true);
    expect(placeOf(plain as MazeData, false).d).toBe(HOLIDAY_MAZE.rows.length);
  });

  it("runs straight north from Holly for 20 tiles to the goal at the workshop's door", () => {
    const col = HOLLY.c;
    const tiles = Array.from({ length: 20 }, (_, i) => ({ c: col, r: HOLLY.r + 1 + i }));
    for (const t of tiles) expect(walkable(WHOLE, t.c, t.r), `${t.c},${t.r}`).toBe(true);
    expect(WHOLE.goal).toEqual([tiles[19]]);
    // The workshop stands across the path's end, three tiles wide, and nothing walks onto it or past it.
    expect(WHOLE.workshop).toEqual({ c: col, r: HOLLY.r + 21 });
    for (const dc of [-1, 0, 1]) expect(kindAt(WHOLE, col + dc, HOLLY.r + 21)).toBe(Kind.Building);
    expect(reachable("rook", tiles[10]!, WHOLE, { beaten: new Set(["holly"]) }, null).some((t) => t.r > HOLLY.r + 20)).toBe(false);
    // In the stretch's own rows there is the one column of path and nothing else to stand on.
    for (let r = WHOLE.d - LAST.rows; r < WHOLE.d; r++) for (let c = 0; c < WHOLE.w; c++) expect(walkable(WHOLE, c, r), `${c},${r}`).toBe(c === col && r <= HOLLY.r + 20);
  });

  it("can't be reached while Holly stands, so leaving it out changes no rule", () => {
    const before = walked(WHOLE, [HOLLY]);
    for (const k of before) expect(Number(k.split(",")[1]), k).toBeLessThan(HOLLY.r);
    // With her beaten the goal is reached.
    expect(walked(WHOLE, []).has(`${WHOLE.goal[0]!.c},${WHOLE.goal[0]!.r}`)).toBe(true);
  });
});

describe("the place without its last stretch (what the screen builds before Holly is beaten)", () => {
  it("is the same maze, that many rows shorter, every tile at the same coordinates", () => {
    expect(SHUT.d).toBe(WHOLE.d - LAST.rows);
    expect([SHUT.w, SHUT.full, WHOLE.full]).toEqual([WHOLE.w, WHOLE.d, WHOLE.d]);
    for (let r = 0; r < SHUT.d; r++) for (let c = 0; c < SHUT.w; c++) expect(kindAt(SHUT, c, r), `${c},${r}`).toBe(kindAt(WHOLE, c, r));
    expect(SHUT.start).toEqual(WHOLE.start);
    // (All but the boss, who stands on the stretch.)
    expect(SHUT.minions).toEqual(WHOLE.minions.filter((m) => !m.boss));
    expect(WHOLE.minions.filter((m) => m.boss).map((m) => m.id)).toEqual(["santa"]);
    expect(SHUT.presents).toEqual(WHOLE.presents);
    expect(SHUT.pickups).toEqual(WHOLE.pickups);
    expect(SHUT.golden).toEqual(WHOLE.golden);
  });

  it("has no goal, no workshop and nothing past its rows", () => {
    expect(SHUT.goal).toEqual([]);
    expect(SHUT.workshop).toBeNull();
    expect(kindAt(SHUT, HOLLY.c, SHUT.d)).toBe(Kind.Wall);
    expect(walkable(SHUT, HOLLY.c, SHUT.d - 1)).toBe(true);
  });

  it("its world holds nothing of the stretch: no workshop, no tree or tile north of its rows' own edge", () => {
    const shut = worldOf(SHUT);
    const whole = worldOf(WHOLE);
    expect(shut.sprites.some((s) => s.pic === ART.workshop)).toBe(false);
    expect(shut.sprites.some((s) => s.pic === ART.bigTree)).toBe(false);
    expect(shut.ground.d).toBe(SHUT.d + 2 * OY);
    expect(whole.ground.d).toBe(WHOLE.d + 2 * OY);
    expect(shut.sprites.length).toBeLessThan(whole.sprites.length);
    expect(Math.max(...shut.sprites.map((s) => s.y))).toBeLessThan(SHUT.d + 2 * OY);
    // Open, the workshop is one picture at the path's end, in place of the big tree a goal has elsewhere.
    const shops = whole.sprites.filter((s) => s.pic === ART.workshop);
    expect(shops).toHaveLength(1);
    expect(Math.round(shops[0]!.x - OX)).toBe(HOLLY.c);
    expect(shops[0]!.cut).toBe(false);
    expect(whole.sprites.some((s) => s.pic === ART.bigTree)).toBe(false);
    // (A maze whose goal has no building keeps its big tree.)
    const tree = worldOf(placeOf({ id: "t", music: "x", rows: ["#####", "#.G.#", "#.S.#", "#####"], minions: {} }));
    expect(tree.sprites.some((s) => s.pic === ART.bigTree)).toBe(true);
  });

  it("the workshop's picture has its own room on the art page", () => {
    const w = ART.workshop;
    expect(w.x >= 0 && w.y >= 0 && w.x + w.w <= ART_W && w.y + w.h <= ART_H).toBe(true);
    for (const [name, o] of Object.entries(ART)) {
      if (o === w) continue;
      const apart = o.x + o.w <= w.x || w.x + w.w <= o.x || o.y + o.h <= w.y || w.y + w.h <= o.y;
      expect(apart, name).toBe(true);
    }
  });
});

describe("a run and the stretch", () => {
  afterEach(() => vi.unstubAllGlobals());
  const store = () => {
    const m = new Map<string, string>();
    vi.stubGlobal("localStorage", { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) });
    return m;
  };
  const KEY = "hunchess.tokenMaze.holiday.v1";

  it("is sized by the whole maze whichever place made it, so opening the stretch never resizes it", () => {
    const a = newRun(SHUT, 3);
    const b = newRun(WHOLE, 3);
    expect(a.seen.length).toBe(WHOLE.w * WHOLE.d);
    expect(a.trail.length).toBe(WHOLE.w * WHOLE.d);
    expect(a).toEqual(b);
  });

  it("a run kept before the maze had its stretch loads where it was, the new rows unseen", () => {
    const m = store();
    const before = WHOLE.w * (WHOLE.d - LAST.rows);
    const old: Run = { ...newRun(WHOLE, 5), at: { c: 17, r: 20 }, beaten: ["jingle"], seen: "1".repeat(before), trail: "01".repeat(before / 2) + "0".repeat(before % 2) };
    m.set(KEY, JSON.stringify(old));
    const r = loadRun(WHOLE);
    expect(r.at).toEqual({ c: 17, r: 20 });
    expect(r.beaten).toEqual(["jingle"]);
    expect(r.seen.length).toBe(WHOLE.w * WHOLE.d);
    expect(r.seen.slice(0, before)).toBe(old.seen);
    expect(r.seen.slice(before)).toBe("0".repeat(WHOLE.w * LAST.rows));
    expect(r.trail.length).toBe(WHOLE.w * WHOLE.d);
    expect(r.trail.slice(before)).toBe("0".repeat(WHOLE.w * LAST.rows));
    // A run of today's size loads as it is; one of any other size isn't this maze's, and a new run starts.
    saveRun(WHOLE, r);
    expect(loadRun(WHOLE)).toEqual(r);
    m.set(KEY, JSON.stringify({ ...old, seen: "1".repeat(before - 1) }));
    expect(loadRun(WHOLE).at).toEqual(WHOLE.start);
  });

  it("Holly's win gives the pawn tokens for the walk and more, once, and leaves an unlimited count alone", () => {
    expect(HOLLY.gives).toEqual({ pawn: 25 });
    expect(HOLLY.gives!.pawn!).toBeGreaterThan(20);
    const fight = { minion: "holly", from: { c: 17, r: 21 }, at: { c: 17, r: 22 }, piece: "pawn" as const, dir: "N" as const };
    const counted: Run = { ...newRun(WHOLE, 1), at: fight.from, tokens: { pawn: 2, knight: 1, bishop: 0, rook: 0, queen: 0 }, fight };
    const won = settle(counted, WHOLE, true).run;
    expect(won.tokens).toEqual({ pawn: 27, knight: 1, bishop: 0, rook: 0, queen: 0 });
    expect(won.beaten).toContain("holly");
    // (A loss gives nothing but the move's token back.)
    expect(settle(counted, WHOLE, false).run.tokens.pawn).toBe(3);
    // Unlimited stays unlimited, and a minion that gives nothing changes nothing.
    expect(settle({ ...counted, tokens: { pawn: null, knight: null, bishop: null, rook: null, queen: null } }, WHOLE, true).run.tokens.pawn).toBeNull();
    expect(settle({ ...counted, fight: { ...fight, minion: "jingle" } }, WHOLE, true).run.tokens).toEqual(counted.tokens);
    // (Already beaten, as a kept run settled twice would be: no second gift.)
    expect(settle({ ...counted, beaten: ["holly"] }, WHOLE, true).run.tokens).toEqual(counted.tokens);
  });
});

describe("the screen builds the stretch only once it's open, and never in a frame", () => {
  const screen = readFileSync(join(SRC, "DungeonTokens.tsx"), "utf8");
  it("the place is the whole maze only when the stretch is open, counting a won fight about to be settled", () => {
    expect(screen).toMatch(/const open = opened\.current \|\| lastOpen\(maze, run\.beaten\) \|\| winning;/);
    expect(screen).toMatch(/const P = useMemo\(\(\) => \(open \? whole : placeOf\(maze, false, running\)\), \[whole, open\]\);/);
    expect(screen).toMatch(/const winning = !!maze\.last && !!result\?\.won && seenResult\.current !== result\.n && run\.fight\?\.minion === maze\.last\.after && result\.minion === maze\.last\.after;/);
  });
  it("the world is started once a place, not a frame, and the run is loaded against the whole maze", () => {
    expect(screen).toMatch(/TokenWorld\.start\(cv, P, /);
    expect(screen.match(/TokenWorld\.start\(/g)).toHaveLength(1);
    expect(screen).toMatch(/loadRun\(whole, testSeed\(\)\)/);
    const frame = screen.slice(screen.indexOf("const sceneAt = "), screen.indexOf("const arrive = "));
    expect(frame.length).toBeGreaterThan(500);
    expect(frame).not.toMatch(/placeOf\(|worldOf\(|new Minimap|TokenWorld\.start/);
  });
});

describe("the big map is cropped to what you've seen (the director, Dec 19)", () => {
  const map = readFileSync(join(SRC, "BigMap.tsx"), "utf8");
  it("a new run's box is the tiles round the start with a tile of margin, kept inside the maze", () => {
    const run = loadRun(SHUT, 1);
    const b = seenBox(SHUT, run.seen, run.at);
    const seen: Tile[] = [];
    for (let r = 0; r < SHUT.d; r++) for (let c = 0; c < SHUT.w; c++) if (run.seen[r * SHUT.w + c] === "1") seen.push({ c, r });
    expect(seen.length).toBeGreaterThan(1);
    expect(b.c0).toBe(Math.max(0, Math.min(...seen.map((t) => t.c)) - 1));
    expect(b.c1).toBe(Math.min(SHUT.w - 1, Math.max(...seen.map((t) => t.c)) + 1));
    expect(b.r0).toBe(Math.max(0, Math.min(...seen.map((t) => t.r)) - 1));
    expect(b.r1).toBe(Math.min(SHUT.d - 1, Math.max(...seen.map((t) => t.r)) + 1));
    // (Far smaller than the maze: what you've walked fills the map's box.)
    expect((b.c1 - b.c0 + 1) * (b.r1 - b.r0 + 1)).toBeLessThan((SHUT.w * SHUT.d) / 4);
  });
  it("with the whole maze seen the box is the whole maze, and with nothing seen it's the tiles round you", () => {
    expect(seenBox(WHOLE, "1".repeat(WHOLE.w * WHOLE.full), WHOLE.start)).toEqual({ c0: 0, r0: 0, c1: WHOLE.w - 1, r1: WHOLE.d - 1 });
    expect(seenBox(WHOLE, "0".repeat(WHOLE.w * WHOLE.full), { c: 17, r: 40 })).toEqual({ c0: 16, r0: 39, c1: 18, r1: 41 });
    expect(seenBox(WHOLE, "0".repeat(WHOLE.w * WHOLE.full), { c: 0, r: WHOLE.d - 1 })).toEqual({ c0: 0, r0: WHOLE.d - 2, c1: 1, r1: WHOLE.d - 1 });
  });
  it("a stretch seen from Holly to the door makes a tall, narrow box, not the whole maze's width", () => {
    const seen = "0".repeat(WHOLE.w * WHOLE.full).split("");
    const door = WHOLE.goal[0]!;
    for (let r = HOLLY.r; r <= door.r; r++) for (let c = 16; c <= 18; c++) seen[r * WHOLE.w + c] = "1";
    expect(seenBox(WHOLE, seen.join(""), door)).toEqual({ c0: 15, r0: HOLLY.r - 1, c1: 19, r1: door.r + 1 });
  });
  it("the map is drawn from its box, and still only when the run or the window changes", () => {
    expect(map).toMatch(/const b = seenBox\(p, run\.seen, at\);/);
    expect(map).toMatch(/Math\.min\(boxW \/ cols, boxH \/ rows\)/);
    expect(map).not.toMatch(/requestAnimationFrame|setInterval/);
    expect(map).toMatch(/\}, \[run\]\);/);
  });
});
