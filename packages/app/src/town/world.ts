/**
 * The town square's world: where the homes stand, who walks where, and the little lives of the bosses and bots (no
 * drawing, no DOM). Everyone in the square, you and the bots, is a Person in one list (`people`): the drawing and the
 * taps only read that list, so real players (a room of up to about a hundred, fed by a server, later) can replace the
 * bots without touching either. The bots are one source that moves its people. Ported from the prototype Eric tested (docs/mockups/town-square/prototype.html): the same
 * square-to-square walk, the same hobble, the same pauses. Every number that shapes the feel is in feel.ts.
 */
import { BOSS_ROSTER, adminFirst, type ItemLook } from "@chessroyale/core";
import { t } from "../i18n/index.ts";
import { GOODBYE_LINES, SELECT_LINES, goodbyeLine } from "../characters/boss-select.ts";
import { newVisit, noteSaid, unsaid } from "../characters/said.ts";
import { takeGoodbyeFrom } from "./goodbye.ts";
import { TOWN_D, TOWN_W, WRAP, colI, rowI, wrapF, wrapFX, wrapFY, wrapI } from "./camera.ts";
import { ADMIN_TOWN } from "./admin-town.ts";
import { PLAN_HOMES, STREET_BUILDINGS, STREET_COLISEUM, STREET_LOTS, STREET_FOUNTAIN, STREET_GROUND, STREET_HOMES, STREET_PARK, STREET_PROPS, STREET_START, STREET_TABLES, STREET_WRAP, type SqBox } from "./street.ts";
import { TOWN_FEEL } from "./feel.ts";
import { ROW_OVERLAP_PX, ROW_PX } from "./rows.ts";
import { DUNGEON_GATE } from "./dungeon-gate.ts";
import { SIDEKICK_SHEETS, type SidekickSheet } from "./sidekick-sheets.ts";

export interface Sq {
  c: number;
  r: number;
}

/**
 * The Colosseum's ground, at the street town's north edge (its plan's: solid, you walk round it). `c0`, `r0` its first column and row.
 * Its gate faces south onto the plaza.
 */
export const COLISEUM: { readonly c0: number; readonly r0: number; readonly size: number } = STREET_COLISEUM;
// The street town wraps east-west only (Nov 5, round 4: its plan's switch; the Colosseum at the north edge, nothing behind it).
((WRAP.ew = STREET_WRAP.ew), (WRAP.ns = STREET_WRAP.ns));
/** Whether (c, r) is the Colosseum's ground. */
export const onColiseum = (c: number, r: number): boolean => {
  const i = wrapI(c) - COLISEUM.c0;
  const j = rowI(r) - COLISEUM.r0;
  return i >= 0 && i < COLISEUM.size && j >= 0 && j < COLISEUM.size;
};
/** The middle of the gate's sill, on the Colosseum's front edge (between its two middle columns). */
const GATE_X = COLISEUM.c0 + (COLISEUM.size - 1) / 2;
const GATE_Y = COLISEUM.r0 - 0.5;
/**
 * The apron: the open squares in front of the Colosseum's gate, as wide as the Colosseum and two rows deep (the plaza's; the third is its
 * front wall's), where people gather. Nearest the gate first: a tap on the Colosseum ends you on the first free one (`destFor`), so a
 * crowd at the gate grows outward from it in a half ring.
 */
const APRON_DEEP = 2;
export const APRON: readonly Sq[] = Array.from({ length: COLISEUM.size * APRON_DEEP }, (_, i) => ({ c: COLISEUM.c0 + (i % COLISEUM.size), r: COLISEUM.r0 - 1 - Math.floor(i / COLISEUM.size) })).sort(
  (a, b) => Math.hypot(a.c - GATE_X, a.r - GATE_Y) - Math.hypot(b.c - GATE_X, b.r - GATE_Y),
);

/** The two statues on the Colosseum's front (houses/statues.ts draws them): the marble statue and the bronze statue. */
export type StatueId = "marble" | "bronze";
/**
 * A statue, and the apron square right in front of it (c, r) where you stand to look at it: stopping there (or where a
 * tap on the statue sent you) brings the camera in close on it, and its quote renders in on its pedestal.
 */
export interface Statue {
  id: StatueId;
  c: number;
  r: number;
  /** Its quote, word for word (no attribution: Eric). */
  quote: string;
}
/**
 * The marble statue (the Hidden Boss in stone) before the Colosseum ground's first column, on the gate's left; the bronze
 * statue before its last, on the gate's right (from the ground's size, so they follow it if it grows). Quotes: Eric's,
 * Oct 26.
 */
export const STATUES: readonly Statue[] = [
  { id: "marble", c: COLISEUM.c0, r: COLISEUM.r0 - 1, quote: "Nothing is so healing as the human touch" },
  { id: "bronze", c: COLISEUM.c0 + COLISEUM.size - 1, r: COLISEUM.r0 - 1, quote: "Concrete considerations always take precedence over general principles" },
];
/** The statue whose viewing square (c, r) is, or null. */
export const statueAt = (c: number, r: number): Statue | null => STATUES.find((s) => s.c === wrapI(c) && s.r === wrapI(r)) ?? null;

// ---- The park (slice 6; Eric, Oct 26: "a little park… filled with chess boards on little tables where you can walk up
// and sit… benches, sidewalks, even a water fountain in the middle, trees… a very cozy city park feel. I'd say 10 chess
// boards to start with… open up the space in front of the coliseum and it can go there").

/** The park (the street town's plus-shaped one): `c0` its first column, `r1` its row nearest the Colosseum, `w` across, `d` deep. */
export const PARK: { readonly c0: number; readonly r1: number; readonly w: number; readonly d: number } = STREET_PARK;
/**
 * What a square of ground is (the street town, Nov 5): the board (the streets), paving (their sidewalks, the park's walks, the plaza), the
 * park's grass, back gardens (and the Colosseum's grove), the lots under its buildings and the Colosseum's own ground.
 */
export const BOARD_GROUND = 0;
export const PAVING = 1;
export const GRASS = 2;
export const GARDEN = 3;
export const LOT = 4;
export const ARENA = 5;
/** (The street town, the north edge round) A wall's or a plinth's square on the plaza: paved, not walked on. */
export const WALL = 6;
/** Each square's ground (index r * TOWN_W + c). */
export const groundAt = new Uint8Array(TOWN_W * TOWN_D);

/** A chess table: its square (solid) and its two stools (walkable), west and east of it, facing each other across it. */
export interface Table {
  i: number;
  c: number;
  r: number;
  stools: readonly [Sq, Sq];
}
/**
 * Something standing in the park: a tree, a bench, the fountain, a chess table (with its stools) or a lamp. In the street town
 * (Nov 5) also the back gardens' hedges, bushes, flower beds and sheds, and every everyday building's front (`front`: its lot is
 * STREET_BUILDINGS[lot]).
 */
export interface Prop {
  kind: "tree" | "bench" | "fountain" | "table" | "lamp" | "hedge" | "bush" | "bed" | "shed" | "front" | "piece" | "statue" | "sign";
  /** Its square (the fountain's: its front left one). */
  c: number;
  r: number;
  /** Where its picture's foot stands (the fountain's: the middle of its front edge). */
  x: number;
  y: number;
  /** Its variant (the trees differ a little: 0 to 2). */
  v: number;
  /** A table's index in TABLES (-1: not a table). */
  table: number;
  /** A front's building, its index in STREET_BUILDINGS (street.ts); -1 for anything else. */
  lot?: number;
  /** (The test plan: plan.ts `doublePlan`) A plan's prop of a later copy: its picture goes under that copy's name (pictures.ts). */
  copy?: number;
}
const tables: Table[] = [];
const props: Prop[] = [];
/** Squares something in the park stands on (walked round). */
const parkSolid = new Uint8Array(TOWN_W * TOWN_D);
/** The street town's lamps' squares: a boss passes one in its own wander box (round it, in front), never stopping there. */
const lampSq = new Uint8Array(TOWN_W * TOWN_D);
/**
 * The street town (Nov 5): its ground, its park's tables, the fountain and every prop (trees, benches, lamps, the gardens' hedges,
 * bushes, beds and sheds) as the plan has them (street.ts). Walked round: the trees, benches, lamps, tables, sheds and the
 * fountain's four squares where they stand on walkable ground (a stool is a square you stand on). The everyday buildings' fronts
 * (props too, `front`) come after, from STREET_BUILDINGS.
 */
{
  groundAt.set(STREET_GROUND);
  for (const t of STREET_TABLES) tables.push({ i: tables.length, c: t.c, r: t.r, stools: [{ c: t.c - 1, r: t.r }, { c: t.c + 1, r: t.r }] });
  for (const f of STREET_FOUNTAIN) parkSolid[f.r * TOWN_W + f.c] = 1;
  for (const p of STREET_PROPS) {
    const c = wrapI(Math.round(p.x));
    const r = wrapI(Math.round(p.y));
    // (The fountain's square is its front left one, as in today's park.)
    const sq = p.kind === "fountain" ? { c: Math.floor(p.x), r: Math.ceil(p.y) } : { c, r };
    const table = p.kind === "table" ? tables.findIndex((t) => t.c === c && t.r === r) : -1;
    if (p.kind === "tree" || p.kind === "bench" || p.kind === "lamp" || p.kind === "table" || p.kind === "shed") parkSolid[sq.r * TOWN_W + sq.c] = 1;
    if (p.kind === "lamp") lampSq[sq.r * TOWN_W + sq.c] = 1;
    props.push({ kind: p.kind, c: sq.c, r: sq.r, x: p.x, y: p.y, v: p.v, table, ...(p.copy ? { copy: p.copy } : {}) });
  }
  // The everyday buildings' fronts, each on its lot's front line, centred on the lot. Seam Avenue's own (facing west) need round 3's
  // turn of the camera: till then each stands in facing the camera as every other front does, on its lot's south edge
  // (docs/decisions/2026-11-05-street-town-layout.md).
  STREET_BUILDINGS.forEach((b, lot) => {
    // (A row's look-alike, round 4: where the row put it.)
    const x = b.at ? b.at.x : b.facing === "S" ? b.c0 + (b.w - 1) / 2 : b.c0 + (b.d - 1) / 2;
    const y = b.at ? b.at.y : b.r0 - 0.5 + b.inset;
    props.push({ kind: "front", c: wrapI(Math.round(x)), r: b.at ? wrapI(Math.round(y)) : b.r0, x, y, v: b.v, table: -1, lot });
  });
}

/** The park's and the streets' lamps (lit at dusk and night), each on a square of its own, solid (walked round). */
export const LAMPS: readonly Sq[] = props.filter((p) => p.kind === "lamp").map((p) => ({ c: p.c, r: p.r }));
/** The street town's park's twelve chess tables, in the plan's order. */
export const TABLES: readonly Table[] = tables;
/** Everything standing in the park. */
export const PROPS: readonly Prop[] = props;

/**
 * The town's shop (Dec 2; shop-front.ts): the look-alike on Colosseum Row that the row draws as the storefront (rows.ts `shop`). A place
 * with no boss and no lot of its own: a tap on its front (or the ground before it) walks you to its door and opens its card, "Shop" and
 * "Go in"; Go in opens Shop & crates, as the town's bar does. (The test plan's copy of it is a front like any other.)
 * `prop`: its front's index in PROPS; `lot`: its index in STREET_LOTS (its box's); `x`: its front's middle; `half`: half its width
 * (squares); `door`: the sidewalk square before its middle; `r0`, `r1`: its lot's rows.
 */
export interface ShopPlace {
  prop: number;
  lot: number;
  x: number;
  half: number;
  door: Sq;
  r0: number;
  r1: number;
}
export const SHOP_PLACE: ShopPlace | null = (() => {
  const b = STREET_BUILDINGS.findIndex((l) => l.look?.store && !l.copy);
  if (b < 0) return null;
  const l = STREET_BUILDINGS[b]!;
  const x = l.at!.x;
  return {
    prop: props.findIndex((p) => p.kind === "front" && p.lot === b),
    lot: STREET_LOTS.indexOf(l),
    x,
    half: (l.look!.w - 2 * ROW_OVERLAP_PX) / ROW_PX / 2,
    door: { c: wrapI(Math.round(x)), r: l.r0 - 1 },
    r0: l.r0,
    r1: l.r0 + l.d - 1,
  };
})();
/**
 * The shop's sidewalk sign (Dec 17, Eric: "a sign out front ... it says like big sale"; houses/sale-sign.ts): an A-frame on the sidewalk
 * before the shop's front, west of its door, between the door and the street lamp. Walked round, as a lamp is. Its index in PROPS (-1:
 * no shop in this town).
 */
export const SALE_SIGN_PROP: number = (() => {
  const s = SHOP_PLACE;
  if (!s) return -1;
  const x = s.x - s.half + TOWN_FEEL.saleSignIn;
  const sq = { c: wrapI(Math.round(x)), r: s.door.r };
  parkSolid[sq.r * TOWN_W + sq.c] = 1;
  return props.push({ kind: "sign", ...sq, x: ((x % TOWN_W) + TOWN_W) % TOWN_W, y: s.door.r + TOWN_FEEL.saleSignBack, v: 0, table: -1 }) - 1;
})();
/** Whether a tap on square (c, r) means the shop: a square of its lot under its front, or its door's row across its width. */
export function onShop(c: number, r: number): boolean {
  const s = SHOP_PLACE;
  if (!s) return false;
  const cc = colI(c);
  const rr = rowI(r);
  if (cc < 0 || rr < 0 || (rr !== s.door.r && (rr < s.r0 || rr > s.r1))) return false;
  return Math.abs(wrapFX(cc - s.x)) <= s.half;
}
/**
 * The Holiday Dungeon's way in (Dec 18; dungeon-gate.ts): the west gate's lot, its front's prop, its middle, half its width (squares),
 * and the square before it you walk to (the plaza's, under its arch). Null: a plan with no such gate. Whether it's the dungeon's way in
 * now is the town's to say as it loads (`gateDress`): this is only where.
 */
export const DUNGEON_PLACE: { prop: number; lot: number; x: number; half: number; door: Sq; r0: number; r1: number } | null = (() => {
  const b = STREET_BUILDINGS.findIndex((l) => l.name === DUNGEON_GATE && !l.copy);
  if (b < 0) return null;
  const l = STREET_BUILDINGS[b]!;
  const x = l.at?.x ?? l.c0 + (l.w - 1) / 2;
  return { prop: props.findIndex((p) => p.kind === "front" && p.lot === b), lot: STREET_LOTS.indexOf(l), x, half: l.w / 2, door: { c: wrapI(Math.round(x)), r: l.r0 - 1 }, r0: l.r0, r1: l.r0 + l.d - 1 };
})();
/** Whether square (c, r) is the dungeon's gate: a square of its lot (the wall's own squares, which nobody walks). */
export function onDungeonGate(c: number, r: number): boolean {
  const s = DUNGEON_PLACE;
  if (!s) return false;
  const cc = colI(c);
  const rr = rowI(r);
  return cc >= 0 && rr >= s.r0 && rr <= s.r1 && Math.abs(wrapFX(cc - s.x)) <= s.half;
}
/** The table whose stool (c, r) is, or null. */
export const stoolAt = (c: number, r: number): Table | null => {
  const wc = wrapI(c);
  const wr = wrapI(r);
  return TABLES.find((t) => t.stools.some((s) => s.c === wc && s.r === wr)) ?? null;
};
/** The table on square (c, r), or null. */
export const tableAt = (c: number, r: number): Table | null => TABLES.find((t) => t.c === wrapI(c) && t.r === wrapI(r)) ?? null;

/** Your square when the page opens: the street town's start (its plan's). */
export const START: Sq = STREET_START;

export type HomeId = "tiger" | "gingerbread" | "grex" | "hollow" | "moo" | "clown" | "bigboy" | "sawyer" | "pig" | "smudgy" | "hopper" | "gardener" | "alfil" | "folio" | "timber" | "dash" | "zebra" | "recluse" | "chandy" | "birdie" | "bramble" | "tower";
/**
 * The homes whose boss isn't out in the town: Rolling Dough (Nov 11, Eric's design: Don Dough is the kingpin "in the back room (not
 * out in the town)"; you meet him in his bakery's back room). They're last in ALL_HOMES, so the town's bosses keep the homes' order.
 */
export type IndoorId = "zebra" | "recluse" | "tower";
/** The Hidden Boss's name: core's one string (Eric names him later; the real one never appears anywhere). */
const RECLUSE_NAME: string = BOSS_ROSTER.find((b) => b.id === "recluse")!.name;
/** A home whose boss roams the town round it. */
export type TownBossId = Exclude<HomeId, IndoorId>;
export const hasTownBoss = <H extends { id: HomeId }>(h: H): h is H & { id: TownBossId } => h.id !== "zebra" && h.id !== "recluse" && h.id !== "tower";
/**
 * The homes with nobody out front (Nov 13: the Hidden Boss's walk-up; he's upstairs, and no stand-in waits at its door). They're last in
 * ALL_HOMES, so the town's figures (its bosses and stand-ins, `Town.bosses`) keep the homes' order, each at its home's index.
 */
export type NoFigureId = "recluse" | "tower";
/** A home with someone out front: its boss, or its stand-in. */
export const hasFigure = (h: { id: HomeId }): boolean => h.id !== "recluse" && h.id !== "tower";
/**
 * A home whose boss is inside has a stand-in out front, where the others' bosses stand (Eric, Nov 11: "people are going to be used to
 * seeing a guy out front"): Rolling Dough's guard. He stands still on its rest square, says nothing on his own, and his card's Talk says
 * the boss is inside (`ZEBRA_OUTSIDE_LINES`). His name here; his drawing is render.ts's BOSS_ART.
 */
export const STAND_IN: Readonly<Record<Exclude<IndoorId, NoFigureId>, string>> = { zebra: "Bakery guard" };
/** The name a town figure goes by: its boss's, or its stand-in's. */
export const figureName = (h: Home): string => (hasTownBoss(h) ? h.boss : STAND_IN[h.id as Exclude<IndoorId, NoFigureId>]);

/**
 * A place with a picture, a name (floating over it and on its sign) and an edge chip: a boss's home, or the Colosseum.
 * (cx, cy) is its ground's middle.
 */
export interface Place {
  id: HomeId | "coliseum";
  /** Its name: written by the game (floating over it, and on its sign), never drawn into the art. */
  name: string;
  /** The chip's ring color. */
  color: string;
  cx: number;
  cy: number;
  /** Half its ground's side, in squares (a home's 3 x 3 plot: 1.5). */
  half: number;
  /** Where its picture's foot stands, in squares in front of (cx, cy) (a home's: half a square). */
  foot: number;
}

/**
 * A boss's home: a 3 x 3 plot, (cx, cy) its middle square. In the street town (Nov 5) its lot, 4 squares across (Alfil's 6) and 3
 * deep, (cx, cy) its middle (cx a half square for an even width), its picture's foot on its front line.
 */
export interface Home extends Place {
  id: HomeId;
  /** The boss's name. */
  boss: string;
  /** Half its plot's width and depth less half a square (a 3 x 3 plot: 1, 1; a street lot 4 across: 1.5, 1): `plotDist`'s. */
  hw: number;
  hd: number;
  /** The square before its door, where a tap on it (its card's Go in, a challenge) walks you; today's town, the one before its plot's middle. */
  door: Sq;
  /** The square of its plot behind its door: where a sidekick fades out going home and in coming out, and the door the town zooms into. */
  entry: Sq;
  /** Where its boss first stands, and (the street town) stands whenever it stops. */
  rest: Sq;
  /** The street town: the box its boss wanders (its yard and the sidewalk before it); null in today's town (it roams round its plot). */
  wander: SqBox | null;
}

/**
 * The Colosseum as a place: its name, its chip's ring (the game's navy), its ground's middle; its picture's foot (the
 * gate's sill) stands on its ground's front edge.
 */
export const COLISEUM_PLACE: Place = { id: "coliseum", name: "The Colosseum", color: "#1f2530", cx: GATE_X, cy: COLISEUM.r0 + (COLISEUM.size - 1) / 2, half: COLISEUM.size / 2, foot: COLISEUM.size / 2 };

/**
 * The homes (sixteen since Nov 3), spread evenly round the middle (the Colosseum and its park) over the 46 x 46 world that wraps: every
 * home's nearest neighbor is 8 to 10 squares away, as on slice 3's smaller map, and no home's roaming ground reaches the
 * park or the Colosseum (docs/decisions/2026-10-26-town-square-slice-6.md has the map). Pairs that play off each other
 * stand side by side: Ginger Igloo and Grex's Fireworks (ice and fire), Hollow Peak and Moo & Moon Meadow (dark and
 * night). Names: "Ginger Igloo", "Hollow Peak" and "Moo & Moon Meadow" are Eric's; the rest the director's.
 */
export const ALL_HOMES: readonly Home[] = (
  [
    { id: "gingerbread", boss: "Ginger", name: "Ginger Igloo", color: "#3fae4f", cx: 39, cy: 11 },
    { id: "grex", boss: "Grex", name: "Grex's Fireworks", color: "#e5566a", cx: 39, cy: 3 },
    { id: "tiger", boss: "Babur", name: "Babur's Circus", color: "#2f7fe0", cx: 28, cy: 4 },
    { id: "bigboy", boss: "Big Boy", name: "Big Boy's Crib", color: "#23a8a8", cx: 43, cy: 31 },
    { id: "hollow", boss: "Hollow", name: "Hollow Peak", color: "#7a4fd0", cx: 0, cy: 43 },
    { id: "moo", boss: "Moo & Moon", name: "Moo & Moon Meadow", color: "#5d7ad8", cx: 8, cy: 40 },
    { id: "alfil", boss: "Alfil", name: "Alfil's Pyramid", color: "#b4840f", cx: 23, cy: 43 },
    { id: "smudgy", boss: "Smudgy", name: "Smudgy's Art Gallery", color: "#f5832d", cx: 35, cy: 40 },
    { id: "clown", boss: "Boingo", name: "Boingo's Funhouse", color: "#7d3b93", cx: 5, cy: 27 },
    { id: "hopper", boss: "Chub & Chirp", name: "Chub & Chirp's Grassland", color: "#447a1f", cx: 6, cy: 8 },
    { id: "gardener", boss: "Puddles", name: "Puddles' Botanical Garden", color: "#d6747b", cx: 16, cy: 2 },
    { id: "sawyer", boss: "Sawyer", name: "Sawyer's Woodshed", color: "#d39a0b", cx: 40, cy: 23 },
    { id: "pig", boss: "Wrangler", name: "Wrangler's Stall", color: "#8f5629", cx: 4, cy: 17 },
    // (Oct 27: Folio's, east of the Colosseum, the gap between Big Boy's Crib, Sawyer's Woodshed and Smudgy's Gallery; its ring
    // the vermilion of its seal. docs/decisions/2026-10-27-folio-wired.md. Oct 28: two squares further east, from 33 to 35, so
    // 5 squares of open ground lie between it and the Colosseum, as between Smudgy's Gallery and the Colosseum (Eric: "2 inches
    // from the colosseum it's gotta get moved a bit"); 35 is as far as the 8 to 10 squares between neighbors allows, Big Boy's
    // Crib being at 43. docs/decisions/2026-10-28-town-chat-v2.md.)
    { id: "folio", boss: "Folio", name: "Folio's Folded House", color: "#d8432a", cx: 35, cy: 30 },
    // (Nov 3: Timber's, west of the Colosseum, in the one open ground left: between Boingo's Funhouse (south-west), Moo & Moon
    // Meadow (north-west) and the Colosseum's west wall, 4 squares of open ground between them, a square more than Folio's first
    // place that Eric moved; its door faces the park. 7.8 squares from Boingo's and 8.5 from Moo's. Its ring Timber's hard-hat
    // orange. In an admin's town only while he's in the game for admins first: ADMIN_TOWN. docs/decisions/2026-11-03-timber-home.md.)
    { id: "timber", boss: "Timber", name: "Timber's Lumber Lodge", color: "#ea7816", cx: 11, cy: 32 },
    // (Nov 3: Dash's, beside Timber's lodge in the west, on the best of the little open ground left: (4, 34), between Boingo's
    // Funhouse (north), Timber's Lumber Lodge (east), Moo & Moon Meadow (south-east) and Big Boy's Crib (west, across the wrap),
    // 7.1 to 7.6 squares from each (the map's 8 to 10 no longer fits anywhere; every other free plot has a neighbor nearer). The
    // hanging sneakers' pole on its right stays on its plot, four open columns from the lodge's. Its ring his jacket's teal. In an
    // admin's town only while he's in the game for admins first: ADMIN_TOWN. docs/decisions/2026-11-03-dash-home.md.)
    { id: "dash", boss: "Dash", name: "Dash's Kicks", color: "#137a7a", cx: 4, cy: 34 },
    // (Nov 16: Chandy's Swamp, the special ops alligator's: no building, cypresses ringing a swamp. The street town: its lot on Meadow
    // Street between Wrangler's Stall and Moo & Moon Meadow (street-plan.json). He roams out front as any boss; before the homes whose boss isn't out (their figures keep the homes' order). Its ring his green. In an
    // admin's town only while he's in the game for admins first (core's BOSS_ADMIN_FIRST). docs/decisions/2026-11-16-chandy-home.md.)
    { id: "chandy", boss: "Chandy", name: "Chandy's Swamp", color: "#4f8a3c", cx: 28, cy: 9 },
    // (Nov 23: Birdie's Station, the young mourning dove's: a little train station, a big nest on its roof. The street town: its lot on
    // Meadow Street between Wrangler's Stall and Chandy's Swamp (street-plan.json). He roams out front as any boss. Its ring his train's
    // yellow. In an admin's town only while he's in the game for admins first (core's BOSS_ADMIN_FIRST). docs/decisions/2026-11-23-birdie-home.md.)
    { id: "birdie", boss: "Birdie", name: "Birdie's Station", color: "#e0a81c", cx: 17, cy: 9 },
    // (Dec 28: Bramble's Honey Tree, the honey bear's: a hollow oak, honey running out of its knothole. The street town: its lot on
    // Meadow Street between Hollow Peak and Seam Avenue (street-plan.json). He roams out front as any boss. Its ring his honey. In an
    // admin's town only while he's in the game for admins first (core's BOSS_ADMIN_FIRST). docs/decisions/2026-12-28-bramble-home.md.)
    { id: "bramble", boss: "Bramble", name: "Bramble's Honey Tree", color: "#f0a011", cx: 46, cy: 9 },
    // (Nov 11: Rolling Dough, Don Dough's bakery, Big Boy's size (Eric: "the total size will be like the other ones"). Today's town:
    // (9, 1), in the north-west between Puddles' Garden, Moo & Moon Meadow (across the wrap) and Chub & Chirp's, 7.1 to 7.6 squares
    // from each, the best open ground left, as Dash's. The street town: its lot on South Street between Puddles' Garden and Smudgy's
    // Gallery (street-plan.json). No boss roams it: Don stays in his back room (hasTownBoss); his guard stands out front (STAND_IN, Nov 11). Last of the homes, so the town's bosses
    // keep the homes' order. Its ring the awning's burgundy. In an admin's town only while he's in the game for admins first.
    // docs/decisions/2026-11-11-zebra-home.md.)
    { id: "zebra", boss: "Don Dough", name: "Rolling Dough", color: "#8e2b3a", cx: 9, cy: 1 },
    // (Nov 13: the Hidden Boss's walk-up, an old Brooklyn corner apartment building (Eric's photo). The street town: the corner lot of
    // Fountain Street and Seam Avenue (street-plan.json, 47-50; the row shifts it onto the corner). Today's town: (45, 7) on the east edge,
    // the most open ground left (7.1 squares from its nearest neighbor). Nobody out front (hasFigure): he's upstairs, the child on the
    // top floor; inside, a hall, a landing and his room (shops/shops.ts RECLUSE_ROOMS). Last of the homes. Its ring the brick's red-brown.
    // In an admin's town only while he's in the game for admins first (core's BOSS_ADMIN_FIRST; his Boss Battle tile stays locked:
    // adminOnly). His name is core's one string. docs/decisions/2026-11-13-hidden-boss-building.md.)
    { id: "recluse", boss: RECLUSE_NAME, name: "The Walk-up", color: "#8a3b2a", cx: 45, cy: 7 },
    // (Nov 19: the Battle Tower, Chess Town's skyscraper, no boss's (Eric: "go into the town and then going into the big building in
    // there ... talk to the guy at the front"). The street town: Colosseum Row's north side, columns 45-48, between Dash's Kicks and
    // Seam Avenue (street-plan.json). Nobody out front (hasFigure): its clerk is at the lobby's counter (shops/shops.ts). Last of the
    // homes. Its ring the app's deep gold. In everyone's town. docs/decisions/2026-11-19-tower-building.md.)
    { id: "tower", boss: "Battle Tower", name: "Battle Tower", color: "#c8860d", cx: 47, cy: 2 },
  ] satisfies Omit<Home, "half" | "foot" | "hw" | "hd" | "door" | "entry" | "rest" | "wander">[]
).map(streetHome);
/**
 * A home where the street town's plan has it (Nov 5, street.ts): on its lot (the art calls Dash's "blitz"), its picture's foot on
 * its front line, its door square, its boss's rest square and wander box as the plan says.
 */
function streetHome(h: Omit<Home, "half" | "foot" | "hw" | "hd" | "door" | "entry" | "rest" | "wander">): Home {
  const id = h.id === "dash" ? "blitz" : h.id;
  // (A home not in this town, street.ts lotHere: its plan's lot, never drawn or walked to.)
  const lot = STREET_HOMES.find((l) => l.id === id) ?? PLAN_HOMES.find((l) => l.id === id)!;
  const cy = lot.r0 + (lot.d - 1) / 2;
  return { ...h, cx: lot.c0 + (lot.w - 1) / 2, cy, half: 1.5, foot: cy - (lot.r0 - 0.5 + lot.inset), hw: (lot.w - 1) / 2, hd: (lot.d - 1) / 2, door: { ...lot.door }, entry: { c: lot.door.c, r: lot.r0 }, rest: { ...lot.rest }, wander: { ...lot.wander } };
}
/**
 * Every home in this town: all of them in an admin's (ADMIN_TOWN), and none of a boss in the game for admins first (core's
 * BOSS_ADMIN_FIRST: Timber's, Dash's, Rolling Dough) in anyone else's, where its row's look-alike fronts fill its place (street.ts lotHere).
 */
export const HOMES: readonly Home[] = ALL_HOMES.filter((h) => ADMIN_TOWN || !adminFirst(h));
/** Every place: the homes (in the bosses' order), then the Colosseum. */
export const PLACES: readonly Place[] = [...HOMES, COLISEUM_PLACE];

/**
 * What a home's card says, in turn, the next line each time it opens (a tap on the boss or on its home). Only Hollow's
 * (Eric, Oct 28: his sidekick is stronger than he is, "his boss says something about it … something eerie"; these three
 * approved word for word, "lol perfect").
 */
export const TOWN_LINES: Readonly<Partial<Record<HomeId, readonly string[]>>> = {
  hollow: [
    "The little one plays in the dark. Even I don't sit across from him.",
    "Don't let the eyes fool you. He's stronger than I ever was.",
    "I found him in the dark. The dark had been teaching him.",
  ],
};
/** The line a home's card shows the `n`th time it opens (from 0), or null: none for this home. */
export const townLine = (id: HomeId, n: number): string | null => {
  const own = TOWN_LINES[id];
  return own?.length ? own[n % own.length]! : null;
};

/**
 * How a person looks: a pawn (its side, white or black, a tint for a few, and what it wears: crate items, as your own
 * pawn wears them; null, nothing), or a sprite (a boss's sidekick: its `idle`, `walk`, `sit` and `wave`, baked from its
 * art into a sheet: `scripts/bake-sidekicks.ts`). One field on a person, so anything that reads people never asks which.
 */
export type Look = PawnLook | SpriteLook;
export interface PawnLook {
  side: "light" | "dark";
  tint: string | null;
  wear: ItemLook | null;
}
export interface SpriteLook {
  sprite: SidekickSheet;
}
/** Whether a look is a sprite's (a sidekick), not a pawn's. */
export const isSprite = (l: Look): l is SpriteLook => "sprite" in l;

/** A crate item a bot wears (a color from the crates' palette, clean: no blemish, never shiny). */
const item = (def: string, color: string, seed: number, color2?: string) => ({ def, color, ...(color2 ? { color2 } : {}), blemish: 0, seed });

/** A town bot: its short name, its fixed rating (Maia plays it at this rating), its look and, a sidekick, whose. */
export interface TownBot {
  name: string;
  rating: number;
  look: Look;
  /** A boss's sidekick: that boss's home (its card says "<Boss>'s sidekick"). */
  boss?: HomeId;
}

/**
 * The town's bots: a ladder from 600 to 2500 in steps of 100 (Eric, Oct 28: "from the lowest to the highest and just up
 * each … bot by 100"). The six pawns of Oct 27 keep their names and clothes, one every three rungs; the bosses' fourteen
 * sidekicks take the rest, an easier boss's kid lower (the crowd's score against its boss in that boss's latest sim:
 * docs/decisions/2026-10-28-sidekicks-in-town.md), and Hollow's on top, stronger than Hollow (Eric's twist). Names and
 * ratings live here and nowhere else: the tags, the cards and the game all read this table. Names at most 10
 * characters. Shown everywhere as "<name> (bot)" (`botLabel`).
 */
export const BOTS: readonly TownBot[] = [
  { name: "Pin Pete", rating: 600, look: { side: "dark", tint: null, wear: { head: item("beanie", "red", 11) } } },
  { name: "Squirt", rating: 700, look: { sprite: SIDEKICK_SHEETS.boingo }, boss: "clown" },
  { name: "Tex", rating: 800, look: { sprite: SIDEKICK_SHEETS.wrangler }, boss: "pig" },
  { name: "Rook Rita", rating: 900, look: { side: "light", tint: "#ffb3c6", wear: { head: item("party-hat", "cobalt", 12), face: item("scarf", "yellow", 13) } } },
  { name: "Dabble", rating: 1000, look: { sprite: SIDEKICK_SHEETS.smudgy }, boss: "smudgy" },
  { name: "Blocky", rating: 1100, look: { sprite: SIDEKICK_SHEETS.bigboy }, boss: "bigboy" },
  { name: "Fork Frank", rating: 1200, look: { side: "light", tint: "#9fd3ff", wear: { head: item("bandana", "red", 14), face: item("fake-mustache", "midnight", 15) } } },
  { name: "Bun & Bug", rating: 1300, look: { sprite: SIDEKICK_SHEETS.chubchirp }, boss: "hopper" },
  { name: "Pleat", rating: 1400, look: { sprite: SIDEKICK_SHEETS.folio }, boss: "folio" },
  { name: "Tempo Tess", rating: 1500, look: { side: "dark", tint: "#3c6e5a", wear: { head: item("wizard-hat", "sage", 16) } } },
  { name: "Twinkle", rating: 1600, look: { sprite: SIDEKICK_SHEETS.moo }, boss: "moo" },
  { name: "Drizzle", rating: 1700, look: { sprite: SIDEKICK_SHEETS.puddles }, boss: "gardener" },
  { name: "Bishop Bo", rating: 1800, look: { side: "light", tint: null, wear: { head: item("fedora", "midnight", 17), face: item("dark-shades", "midnight", 18) } } },
  { name: "Chip", rating: 1900, look: { sprite: SIDEKICK_SHEETS.sawyer }, boss: "sawyer" },
  { name: "Stripes", rating: 2000, look: { sprite: SIDEKICK_SHEETS.babur }, boss: "tiger" },
  { name: "Gambit Gus", rating: 2100, look: { side: "dark", tint: null, wear: { head: item("little-crown", "yellow", 19) } } },
  { name: "Woolly", rating: 2200, look: { sprite: SIDEKICK_SHEETS.alfil }, boss: "alfil" },
  { name: "Crumb", rating: 2300, look: { sprite: SIDEKICK_SHEETS.ginger }, boss: "gingerbread" },
  { name: "Sparky", rating: 2400, look: { sprite: SIDEKICK_SHEETS.jefferson }, boss: "grex" },
  { name: "Glim", rating: 2500, look: { sprite: SIDEKICK_SHEETS.hollow }, boss: "hollow" },
];
/**
 * The kids of bosses in the game for admins first (core's BOSS_ADMIN_FIRST), in an admin's town only, after the ladder: Rivet,
 * Timber's woodpecker foreman (Nov 3), at 1650, between Twinkle and Drizzle as Timber's sim puts him (the crowd scores 0.18
 * against him: reports/timber-sim.md; Moo & Moon 0.21, Puddles 0.17). Off the ladder's rungs of 100 while he's a guest there.
 * Tick, Dash's sleepy tortoise (Nov 3), at 1850, between Bishop Bo and Chip: Dash's sim (the crowd 0.15: reports/dash-sim.md) ties
 * Sawyer's (0.15, Chip 1900) and sits under Puddles' (0.17, Drizzle 1700), so just under Chip, off the rungs.
 */
export const ADMIN_BOTS: readonly TownBot[] = [
  { name: "Rivet", rating: 1650, look: { sprite: SIDEKICK_SHEETS.timber }, boss: "timber" },
  { name: "Tick", rating: 1850, look: { sprite: SIDEKICK_SHEETS.blitz }, boss: "dash" },
];
/**
 * The town's bots: the ladder (BOTS), then the admins-first kids whose home is in this town (an admin's). A bot's index here is
 * its index in BOTS for the ladder's twenty, so a seat ("6.0.3") means the same bot in anyone's town. The Colosseum's crowd is
 * the ladder's alone.
 */
export const TOWN_BOTS: readonly TownBot[] = [...BOTS, ...ADMIN_BOTS.filter((b) => HOMES.some((h) => h.id === b.boss))];
/** A bot's name as the town and the game show it: "Pin Pete (bot)" (Eric: "in parentheses like bot after their name"). */
export const botLabel = (b: TownBot): string => `${b.name} (bot)`;
/** A rating as a card's line says it ("Rating 2200"). */
export const ratingLine = (rating: number): string => t("town.rating", { rating });
/** A bot's rating as its card says it. */
export const ratingText = (b: TownBot): string => ratingLine(b.rating);
/** A sidekick's line on its card, under its name: "Hollow's sidekick" ("Puddles' sidekick", as his home's sign has it); null for a pawn. */
export const sidekickText = (b: TownBot): string | null => {
  const boss = b.boss && HOMES.find((h) => h.id === b.boss)?.boss;
  return boss ? t(boss.endsWith("s") ? "town.sidekickS" : "town.sidekick", { boss }) : null;
};

/** What a sidekick shows now: sitting at a table, its wave (once, from a tap), walking, or standing. */
export type SpriteAnim = "idle" | "walk" | "sit" | "wave";
/** How long a sprite's wave lasts (ms: its frames once through). */
export function waveMs(sheet: SidekickSheet): number {
  let t = 0;
  for (const ms of sheet.ms.wave) t += Math.max(16, ms);
  return t;
}
/**
 * Which of its animations a sidekick plays at `now`: `sit` on a stool, else its `wave` for one time through after a tap
 * (`Person.waved`), else `walk` while it walks, else `idle`. (Sitting wins: it waves on its feet, not off its stool.)
 */
export function spriteAnim(p: Person, now: number): SpriteAnim {
  if (seated(p)) return "sit";
  if (isSprite(p.look) && now - p.waved < waveMs(p.look.sprite)) return "wave";
  return p.walker.moving() ? "walk" : "idle";
}

/** Which home stands on each square (index r * TOWN_W + c), or null. */
export const plotAt: (Home | null)[] = new Array(TOWN_W * TOWN_D).fill(null);
for (const h of HOMES) for (let dr = -h.hd; dr <= h.hd; dr++) for (let dc = -h.hw; dc <= h.hw; dc++) plotAt[wrapI(h.cy + dr) * TOWN_W + wrapI(h.cx + dc)] = h;

/**
 * A square you can stand on: not a home's plot, not the Colosseum's ground, nothing in the park standing on it (a stool is a square
 * you stand on). The street town (Nov 5): the streets, the sidewalks and the park's walks and lawns, with nothing standing there;
 * never a lot, a garden, the grove or the Colosseum's ground.
 */
export const walkable = (c: number, r: number): boolean => {
  const rr = rowI(r);
  const cc = colI(c);
  // (Off the world: past the street town's north or south edge.)
  if (rr < 0 || cc < 0) return false;
  const k = rr * TOWN_W + cc;
  return groundAt[k]! <= GRASS && !parkSolid[k];
};
/** Whether square (c, r) is in a boss's wander box (the street town: its square's middle inside; its foot stays inside). */
export const inWander = (h: Home, c: number, r: number): boolean => {
  const b = h.wander;
  if (!b) return false;
  const x = b.x0 + wrapI(c - b.x0);
  const y = WRAP.ns ? b.y0 + wrapI(r - b.y0) : r;
  if (y < b.y0) return false;
  return x <= b.x1 && y <= b.y1;
};
/**
 * The ground a home's boss roams (today's town: within `bossRoam` of its plot; the street town: its wander box). The bots never stop
 * on any boss's ground, so a boss's door, and the boss, stay free (Nov 5: and a home's door square is in its wander box).
 */
export const bossGround = (h: Home, c: number, r: number): boolean => (h.wander ? inWander(h, c, r) : plotDist(h, c, r) <= TOWN_FEEL.bossRoam);
/** Steps between two squares, the short way round. */
export const tdist = (a: Sq, b: Sq): number => Math.abs(wrapFX(a.c - b.c)) + Math.abs(wrapFY(a.r - b.r));
/** How far a square is from a home's plot (0 on it, 1 on the ring around it). */
export const plotDist = (h: Home, c: number, r: number): number => Math.max(0, Math.abs(wrapFX(c - h.cx)) - h.hw, Math.abs(wrapFY(r - h.cy)) - h.hd);
/**
 * The home a tap on square (c, r) means, or null (Nov 12, Eric: "more grace where you can click anywhere near or on the building"):
 * a square of its plot (its picture's foot and the half-hidden squares under it), or its foot's row, the one row right in front of its
 * front edge (its door square's row) across the plot's width, the squares before its door among them. Never a corner square beside
 * it, nor anything two rows out. Of two homes, the nearer door wins.
 */
export function homeNear(c: number, r: number): Home | null {
  const cc = colI(c);
  const rr = rowI(r);
  if (cc < 0 || rr < 0) return null;
  const on = plotAt[rr * TOWN_W + cc];
  if (on) return on;
  let best: Home | null = null;
  let bestD = Infinity;
  for (const h of HOMES) {
    if (rr !== h.door.r || Math.abs(wrapFX(cc - h.cx)) > h.hw) continue;
    const d = Math.abs(wrapFX(cc - h.door.c));
    if (d < bestD) {
      best = h;
      bestD = d;
    }
  }
  return best;
}

const DIRS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
] as const;

/**
 * The shortest path (4 ways, wrapping the ways the world wraps: the street town east-west only, never over its north or south edge) from
 * `from` to the nearest square that `isGoal` takes, through squares `ok` takes.
 */
export function findPath(from: Sq, isGoal: (c: number, r: number) => boolean, ok: (c: number, r: number) => boolean): Sq[] | null {
  const start = from.r * TOWN_W + from.c;
  const prev = new Int32Array(TOWN_W * TOWN_D).fill(-1);
  prev[start] = start;
  const q = [start];
  let found = -1;
  for (let qi = 0; qi < q.length; qi++) {
    const k = q[qi]!;
    const c = k % TOWN_W;
    const r = (k - c) / TOWN_W;
    if (k !== start && isGoal(c, r)) {
      found = k;
      break;
    }
    for (const [dc, dr] of DIRS) {
      const nc = colI(c + dc);
      const nr = rowI(r + dr);
      if (nc < 0 || nr < 0) continue;
      const nk = nr * TOWN_W + nc;
      if (prev[nk] !== -1 || !ok(nc, nr)) continue;
      prev[nk] = k;
      q.push(nk);
    }
  }
  if (found < 0) return null;
  const path: Sq[] = [];
  for (let k = found; k !== start; k = prev[k]!) path.push({ c: k % TOWN_W, r: (k - (k % TOWN_W)) / TOWN_W });
  return path.reverse();
}

/** Where a walker is this frame: its position in squares (unwrapped near its square) and the hobble. (A class, made by `newPose`: an
 * object literal's `x` and `y` box every fraction stored, camera.ts `Pt`, Dec 6.) */
export class Pose {
  x = 0;
  y = 0;
  /** 0 to 1 to 0 over a step. */
  hop = 0;
  /** -1 to 1 over a step. */
  tilt = 0;
  /** Taking a step, and how far through it (0 to 1, even in time; 0 standing): a ride's move plays one cycle a step (Oct 31). */
  step = false;
  t = 0;
}
export const newPose = (): Pose => new Pose();

/**
 * Where you stood in the town when you challenged a boss (its square, the way you faced): the battle's "Back to town" puts you
 * back here, Pokémon-gym style (Eric, Nov 2; shops/challenge.ts). Plain data, carried by the app while you're in the battle.
 */
export interface Stand {
  c: number;
  r: number;
  facing: 1 | -1;
  view: 0 | 1 | 2;
  /** Not on this square but beside it, turned to who's there (a friend's: the friends list's Visit, Jan 1). */
  beside?: true;
}
/** The square beside a friend's you come to: free ground next to it (no stool, no way in), else theirs. */
export function besideStand(s: Stand): Stand {
  for (const [dc, dr] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    const c = wrapI(s.c + dc);
    const r = wrapI(s.r + dr);
    if (walkable(c, r) && !stoolAt(c, r) && !onShop(c, r)) return { c, r, facing: dc > 0 ? -1 : 1, view: 0 };
  }
  return { c: s.c, r: s.r, facing: 1, view: 0 };
}
/** Where `w` stands now (the square it's on or stepping onto) and the way it faces. */
export const standOf = (w: Walker): Stand => ({ c: w.hereC(), r: w.hereR(), facing: w.facing, view: w.view });

/**
 * A step along the rows as the screen sees it, or back (the same flip both ways): `dr` rows, where `rowsUp` (Walker.rowsUp) is the
 * way along them that's up the screen; positive is up the screen. The arrow keys' up (+1 up the screen) is `screenRow(1, rowsUp)` rows.
 */
export const screenRow = (dr: number, rowsUp: 1 | -1): number => dr * rowsUp;

/** Claims are numbered in the order they're made: the earlier claim on a square keeps it (keepApart). */
let claims = 0;

/** Someone who walks square to square: you, a bot or a boss. */
export class Walker {
  c: number;
  r: number;
  facing: 1 | -1 = 1;
  /**
   * The way it last walked, for a ride's views (Nov 1, rides v2): 0 left or right (its side; `facing` says which), 1 up the
   * screen (away: its back), 2 down (toward you: its front). Standing, the one it last walked in. Up the screen is `rowsUp`'s way.
   */
  view: 0 | 1 | 2 = 0;
  /** The way it last walked on the world's squares (east, north): the street town's chase camera turns it into a view (engine3d.ts). */
  wdc = 0;
  wdr = 1;
  /**
   * Which way along its rows is up the screen (Eric, Nov 5: "if you hold up in one of the rooms… it's flipped"): 1 in the town (its
   * rows run away from the camera: a row more is up), -1 in a shop's room (its rows run toward the camera: a row less is up). Its
   * `view` and the arrow keys (arrows.ts `keyWalk`) both read it, so up is up the screen wherever it walks: `screenRow`.
   */
  rowsUp: 1 | -1 = 1;
  /** When it claimed the square it will end on (its goal): the order of `go`s, 0 for where it first stood. */
  claim = 0;
  private queue: Sq[] = [];
  /**
   * The step being taken: from, to, when it began, whether it eases off from standing and eases into a stop, and from how far through
   * (`from`, 0 to 1) it eases into that stop. `held`: the square queued after it is the keys' (`run`), kept only while they're held.
   */
  private step: { fc: number; fr: number; to: Sq; dc: number; dr: number; t0: number; first: boolean; last: boolean; from: number; held: boolean } | null = null;
  constructor(
    sq: Sq,
    /** How long a step takes (ms): a ride may make it shorter (RIDES.speed: Town.tsx sets it as the look is put on). */
    public stepMs: number,
    readonly hobble: boolean,
    /** How much the walk eases into its first step and out of its last (TOWN_FEEL.walkEase; 0 = even steps). */
    readonly ease = 0,
  ) {
    this.c = sq.c;
    this.r = sq.r;
  }
  /** The square it's on, or stepping onto. */
  here(): Sq {
    return this.step ? this.step.to : { c: this.c, r: this.r };
  }
  hereC(): number {
    return this.step ? this.step.to.c : this.c;
  }
  hereR(): number {
    return this.step ? this.step.to.r : this.r;
  }
  moving(): boolean {
    return !!this.step || this.queue.length > 0;
  }
  /** The square it will end on: its path's last, or where it's stepping, or where it stands. */
  goalC(): number {
    return this.queue.length ? this.queue[this.queue.length - 1]!.c : this.hereC();
  }
  goalR(): number {
    return this.queue.length ? this.queue[this.queue.length - 1]!.r : this.hereR();
  }
  goal(): Sq {
    return { c: this.goalC(), r: this.goalR() };
  }
  /** The next square of its path, after the step it's on (null: none). */
  peek(): Sq | null {
    return this.queue[0] ?? null;
  }
  /** The step being taken (dc, dr) into `out`, and how many steps its leg runs that way from here (this one and the queued ones after it); 0: standing. */
  leg(out: { dc: number; dr: number; last: boolean }): number {
    const s = this.step;
    if (!s) return 0;
    out.dc = Math.sign(s.dc);
    out.dr = Math.sign(s.dr);
    let n = 1;
    let pc = s.to.c;
    let pr = s.to.r;
    for (const q of this.queue) {
      if (Math.sign(wrapFX(q.c - pc)) !== out.dc || Math.sign(wrapFY(q.r - pr)) !== out.dr) break;
      n++;
      pc = q.c;
      pr = q.r;
    }
    // (The last leg: nothing queued after it turns.)
    out.last = n === this.queue.length + 1;
    return n;
  }
  /** Stands it on `sq` at once, its path and the step it's on dropped (a run taken back: a pinch's first finger, Dec 5, Town.tsx). */
  standOn(sq: Sq): void {
    this.step = null;
    this.queue = [];
    this.c = sq.c;
    this.r = sq.r;
  }
  /** Drops the rest of its path: it stops once the step it's on ends (Grex's crew in the way, Nov 4). */
  halt(): void {
    this.queue = [];
    if (this.step) this.step.held = false;
  }
  /** Walk this path (after the step it's on), claiming its last square. */
  go(path: Sq[]): void {
    this.queue = path.slice();
    this.claim = ++claims;
    if (this.step) this.step.held = false;
  }
  /**
   * Asked (with the square it's beginning from) when a step begins and nothing is queued after it: the square to walk to next, or
   * null to stop after this step (the keys' walk: arrows.ts). Asked before the step's ease is set, so a held key runs on with no stop.
   * `holding`, asked each frame of that step: false (the key let go before the step ends) drops the square it gave and the step
   * eases into a stop from there, so a tap walks one square, not two (Eric, Nov 17).
   */
  private runner: ((fc: number, fr: number) => Sq | null) | null = null;
  private holding: (() => boolean) | null = null;
  run(next: ((fc: number, fr: number) => Sq | null) | null, holding: (() => boolean) | null = null): void {
    this.runner = next;
    this.holding = holding;
  }
  /**
   * Told as each step begins (when, on the frame clock, and how long it takes), from `update`, so inside the frame loop that moves it
   * and never on a frame without a step: your ride's boings (ride-sound.ts `rideStep`).
   */
  onStep: ((t0: number, stepMs: number) => void) | null = null;
  update(now: number): void {
    for (let g = 0; g < 64; g++) {
      if (this.step) {
        const end = this.step.t0 + this.stepMs;
        const s = this.step;
        // (Let go before the step ends: no next square; it eases into a stop from where it is now, at the speed it has.)
        if (s.held && this.holding && !this.holding()) {
          this.queue.length = 0;
          s.held = false;
          s.last = true;
          s.from = Math.max(0, Math.min(1, (now - s.t0) / this.stepMs));
        }
        if (now < end) return;
        this.c = this.step.to.c;
        this.r = this.step.to.r;
        // (A step that eased into a stop, then got a new path, sets off again as from standing: no jolt.)
        const stopped = this.step.last;
        this.step = null;
        if (!this.queue.length) return;
        this.begin(this.queue.shift()!, end, stopped);
      } else {
        if (!this.queue.length) return;
        this.begin(this.queue.shift()!, now, true);
      }
    }
  }
  /** `first`: a step off from standing still. Whether it's the last is known now (a new path later doesn't change it). */
  private begin(to: Sq, t0: number, first: boolean): void {
    const dc = wrapFX(to.c - this.c);
    const dr = wrapFY(to.r - this.r);
    if (dc || dr) ((this.wdc = Math.sign(dc)), (this.wdr = Math.sign(dr)));
    if (dc) this.facing = dc < 0 ? -1 : 1;
    if (dc) this.view = 0;
    else if (dr) this.view = screenRow(dr, this.rowsUp) > 0 ? 1 : 2;
    let held = false;
    if (!this.queue.length && this.runner) {
      const n = this.runner(to.c, to.r);
      if (n) (this.queue.push(n), (held = true));
    }
    this.step = { fc: this.c, fr: this.r, to, dc, dr, t0, first, last: this.queue.length === 0, from: 0, held };
    this.onStep?.(t0, this.stepMs);
  }
  /** Its pose at `now`, into `out`. */
  pose(now: number, out: Pose): Pose {
    const s = this.step;
    if (!s) {
      out.x = this.c;
      out.y = this.r;
      out.hop = 0;
      out.tilt = 0;
      out.step = false;
      out.t = 0;
      return out;
    }
    const t = Math.max(0, Math.min(1, (now - s.t0) / this.stepMs));
    const e = this.ease ? ease(t, s.first, s.last, this.ease, s.from) : t;
    out.x = s.fc + s.dc * e;
    out.y = s.fr + s.dr * e;
    out.step = true;
    out.t = t;
    out.hop = this.hobble ? Math.sin(Math.PI * t) : 0;
    out.tilt = this.hobble ? Math.sin(2 * Math.PI * t) : 0;
    return out;
  }
}

/**
 * Where a step has got to at t (0 to 1): even, or eased into a first step from standing and out of a last one by
 * `amount`. The eased curves meet the even steps at the same speed, so a walk never jolts between squares. A last step eases out
 * from `from` (0: the whole step; later: a key let go mid-step, Nov 17): the ease-out is added from there on, starting at nothing
 * and at no speed, so the place and the speed carry on unbroken, and it ends at the same speed as a whole step's.
 */
export function ease(t: number, first: boolean, last: boolean, amount: number, from = 0): number {
  let e = first ? t * t * (2 - t) : t;
  if (last && t > from && from < 1) {
    const u = (t - from) / (1 - from);
    e += (1 - from) * u * u * (1 - u);
  }
  return t + amount * (e - t);
}

/**
 * Someone in the square: you, a bot, later a real player. Their square and the path they're walking are their walker's.
 * The drawing and the taps read only this.
 */
export interface Person {
  id: string;
  name: string;
  look: Look;
  /** This device's player (a gold tag; the camera follows them). */
  you: boolean;
  walker: Walker;
  /**
   * Sits down when it stops on a chess table's stool (`seated`): a bot always does; you do when a tap on a table sent you
   * there, until you walk on or its card closes.
   */
  sit: boolean;
  /** A town bot's entry in BOTS (its name, rating and look); null for you (and, later, real players). */
  bot: TownBot | null;
  /** When it last waved (a sidekick, as you tap it: its `wave` plays once from then); -Infinity: never. */
  waved: number;
  /**
   * A bot at home (Oct 28: `botsOut` are in the world at once, the others take turns): not drawn, not tapped, on no
   * square (its walker isn't among the town's). `came`: when it last came out (it fades in at its door); `leaves`: when
   * it's home (it fades out at its door until then; Infinity: it stays).
   */
  home: boolean;
  came: number;
  leaves: number;
  /**
   * The bots' turns (Oct 28, `takeTurns`): `going`, it's on its way home (to its door: `homeDoor`); `trip`, the square it's
   * walking to, its door or (just out) its spot in the square (null: none, it wanders); `due`, it's still to go home in
   * this round of turns (every bot out goes once before any goes twice).
   */
  going: boolean;
  trip: Sq | null;
  due: boolean;
  /**
   * A real player's account id (Oct 28: no real players walk in the town yet; only the e2e test player, `addTestPlayer`, has one).
   * A person with one gets the player's card: its picture is their profile icon (`icon`), a button for their profile.
   * Absent for you, the bots and the testers' crowd.
   */
  uid?: string;
  /** A real player's profile icon (the drawing's data address, or an emoji of an older account), as `UserIcon` draws it. */
  icon?: string;
  /** A real player's rating, as their card shows it. */
  rating?: number;
  /** A real player in the town, from the server's list (here-net.ts `applyHere`): `home` once they've left. */
  remote?: boolean;
  /** Away (no input for TOWN_AFK.zzzAfterSec): a "zzz" floats over the pawn (engine3d.ts). Yours too. */
  zzz?: boolean;
  /**
   * Playing a ranked 1 v 1 at a park table (the server's: here-net.ts `applyTables`, Nov 27): its game's code. Seated on its stool for as
   * long as the game lasts, whether or not they're in the town; a tap on them is a tap on their table (its card offers to watch).
   */
  match?: string;
}

/** Whether a person sits at a chess table now: stopped on one of its stools, meaning to sit. Its table, or null. */
export function seated(p: Person): Table | null {
  const w = p.walker;
  return p.sit && !w.moving() ? stoolAt(w.c, w.r) : null;
}

/**
 * A chess table's state, from who sits at it (Eric, Oct 27): two people, neither of them you, play (its pieces move, its
 * clock above it runs); one, not you, waits for a game (a soft green ring under the free stool: `free`, the stool's index);
 * otherwise its pieces stand set up. You at a table aren't playing or searching yet: Casual and Ranked come with the
 * tables' matchmaking, and then you searching shows the ring too.
 */
export type TableState = { kind: "still" } | { kind: "waiting"; free: 0 | 1 } | { kind: "playing" };

/** Every table's state now (TABLES' order), from the people sitting. */
export function tableStates(people: readonly Person[]): TableState[] {
  const seats = TABLES.map(() => [false, false]);
  const yours = TABLES.map(() => false);
  for (const p of people) {
    const t = seated(p);
    if (!t) continue;
    const w = p.walker;
    const k = t.stools.findIndex((s) => s.c === wrapI(w.c) && s.r === wrapI(w.r));
    if (k < 0) continue;
    seats[t.i]![k] = true;
    if (p.you) yours[t.i] = true;
  }
  return seats.map(([a, b], i): TableState => {
    if (yours[i]) return { kind: "still" };
    if (a && b) return { kind: "playing" };
    if (a !== b) return { kind: "waiting", free: a ? 1 : 0 };
    return { kind: "still" };
  });
}

export interface Boss {
  /** Its home (a home with its boss inside, Rolling Dough: its stand-in, STAND_IN, standing still out front). */
  home: Home;
  walker: Walker;
  /** When it next walks (null: pick a pause). */
  nextAt: number | null;
  /** Whether it was drawn on screen, near enough to talk, last frame (engine3d.ts sets it). */
  onScreen: boolean;
  /** Held where it is (its card is open): it doesn't roam off. */
  held: boolean;
  lastLine: string | null;
  /**
   * The line it says next, as the bubble shows it (`pickLines`: picked ahead, Nov 28, so its bubble's picture is made before the
   * line starts); null: not picked yet.
   */
  nextLine: string | null;
  /** Whether that line's bubble is made (false as the line is picked; engine3d.ts sets it as it draws the boss on screen): it talks only then. */
  lineReady: boolean;
}

export interface Town {
  /** Everyone in the square, you first. */
  people: Person[];
  you: Person;
  /** The people the bot source moves (a part of `people`). */
  bots: Person[];
  bosses: Boss[];
  all: Walker[];
  rnd: () => number;
  /** The line being said now: who, what, until when; and when the next may start. */
  speech: { boss: Boss | null; line: string; until: number; next: number };
  nextBotAt: number;
  /** A bot held where it is (its card is open, or its table's card with you across): it doesn't wander off. */
  hold: Person | null;
  /** You and a bot on your way to a table for a game (its card's Play); the game opens once both sit (`meetReady`). */
  meet: Meeting | null;
  /** Back from a game: the bot across gets up and wanders off at `at`. */
  leave: { bot: Person; at: number } | null;
  /** When a bot out next goes home (every `turnMs`: `botTurnMs`, a test hook may speed it). */
  nextTurnAt: number;
  turnMs: number;
  /** How many bots are out (in the world, near the square or on their way: `botsOut`). */
  outN: number;
  /** The bots at home, the one home longest first: the next to come out. */
  homeQueue: Person[];
  /** Extra figures for measuring the frame rate only (the testers' `?crowd=N`): pawns with names that wander the square. */
  crowd: Person[];
}

/** A small seeded generator (the prototype's), in [0, 1). */
function lcg(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/**
 * Where you land back in the town after a game at a table: the table (its index in TABLES), your stool (0 west, 1 east) and the bot
 * (its index in BOTS), who sits on the other; null after a ranked game found from the table (Nov 27): nobody across.
 */
export interface Seat {
  table: number;
  stool: 0 | 1;
  bot: number | null;
}
/** A seat as the address carries it ("6.0.3"; a ranked game's "6.0"), and back (null: not one). */
export const seatText = (s: Seat): string => `${s.table}.${s.stool}${s.bot === null ? "" : `.${s.bot}`}`;
export function seatOf(text: string | null | undefined): Seat | null {
  const m = /^(\d+)\.([01])(?:\.(\d+))?$/.exec(text ?? "");
  if (!m) return null;
  const table = Number(m[1]);
  const bot = m[3] === undefined ? null : Number(m[3]);
  return table < TABLES.length && (bot === null || bot < TOWN_BOTS.length) ? { table, stool: Number(m[2]) as 0 | 1, bot } : null;
}

/**
 * The town as the page opens. `now`: the clock the loop runs on (performance.now). `seat`: back from a game with a bot,
 * you sit on your stool at that table and the bot across (it gets up after `botLeaveAfterGameMs`). `outN`: how many bots
 * are out in the square (`botsOut`; the tests may have them all out).
 */
export function createTown(now: number, seed = 20261025, seat: Seat | null = null, outN = TOWN_FEEL.botsOut, stand: Stand | null = null): Town {
  // (The town opens: a new visit, nothing said yet. characters/said.ts.)
  newVisit();
  const rnd = lcg(seed);
  const f = TOWN_FEEL;
  const table = seat ? TABLES[seat.table]! : null;
  if (stand?.beside) stand = besideStand(stand);
  // (Back from a boss's challenge: where you stood as you challenged it, facing the way you faced: Pokémon-gym style.)
  const yours = table ? table.stools[seat!.stool]! : stand ? { c: wrapI(stand.c), r: wrapI(stand.r) } : START;
  const theirs = table && seat!.bot !== null ? table.stools[1 - seat!.stool]! : null;
  const you: Person = { id: "you", name: "", look: { side: "light", tint: null, wear: null }, you: true, walker: new Walker(yours, f.youStepMs, true, f.walkEase), sit: !!seat, bot: null, waved: -Infinity, home: false, came: -Infinity, leaves: Infinity, going: false, trip: null, due: false };
  if (stand && !table) {
    you.walker.facing = stand.facing;
    you.walker.view = stand.view;
  }
  // Each boss starts on the square in front of its home's middle (toward the camera); in the street town, on its rest square. (A home
  // whose boss is inside: its stand-in, there for good; in today's town, beside its door rather than on it, the others' start.)
  const bosses: Boss[] = HOMES.filter(hasFigure).map((home) => ({ home, walker: new Walker(hasTownBoss(home) || home.wander ? home.rest : { c: wrapI(home.cx + 1), r: home.rest.r }, f.bossStepMs, false), nextAt: null, onScreen: false, held: false, lastLine: null, nextLine: null, lineReady: true }));
  // Who's out (`botsOut` of them, shuffled by the town's seed, so the town opens the same way every time, as the tests
  // need; back from a game, the bot you played among them); the others are at home, and the turns change who's out.
  const order = TOWN_BOTS.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  if (seat && seat.bot !== null) order.unshift(...order.splice(order.indexOf(seat.bot), 1));
  const out = new Set(order.slice(0, outN));
  // The bots out stand around you in the park, apart (`freeSpot`).
  const bots: Person[] = [];
  for (const [i, b] of TOWN_BOTS.entries()) {
    // (Back from a game: the bot you played sits across from you.)
    const sq = seat && theirs && i === seat.bot ? theirs : out.has(i) ? freeSpot(rnd, yours, 3, [...(theirs ? [theirs] : []), ...bots.filter((o) => !o.home).map((o) => o.walker.here())]) : START;
    bots.push({ id: `bot:${bots.length}`, name: botLabel(b), look: b.look, you: false, walker: new Walker(sq, f.botStepMs, true), sit: true, bot: b, waved: -Infinity, home: !out.has(i), came: -Infinity, leaves: Infinity, going: false, trip: null, due: false });
  }
  const met = seat && seat.bot !== null ? bots[seat.bot]! : null;
  const t: Town = {
    people: [you, ...bots],
    you,
    bots,
    bosses,
    all: [you.walker, ...bots.filter((b) => !b.home).map((b) => b.walker), ...bosses.map((b) => b.walker)],
    rnd,
    speech: { boss: null, line: "", until: 0, next: now + f.speechFirstMs },
    nextBotAt: now + f.botFirstMs,
    hold: null,
    meet: null,
    leave: met ? { bot: met, at: now + f.botLeaveAfterGameMs } : null,
    nextTurnAt: now + f.botTurnMs,
    turnMs: f.botTurnMs,
    outN,
    // (The ones at home in the shuffle's order: the first comes out first.)
    homeQueue: order.filter((i) => !out.has(i)).map((i) => bots[i]!),
    crowd: [],
  };
  // (Its goodbye, in its bubble: the same bubble its own lines use, for the time they stay up.)
  const fromBoss = takeGoodbyeFrom();
  const bye = fromBoss ? bosses.find((b) => b.home.id === fromBoss) : undefined;
  const goodbye = bye ? goodbyeLine(bye.home.id, `goodbye:${fromBoss}:${seed}`) : null;
  if (bye && goodbye) {
    t.speech = { boss: bye, line: goodbye, until: now + f.speechMs, next: now + f.speechMs + f.speechGapMs[0] };
  }
  return t;
}

/** At most this many in the testers' crowd (`?crowd=N`). */
export const CROWD_MAX = 100;
/**
 * The testers' crowd (Oct 28, for measuring the frame rate with many figures, as real players will be one day; the
 * `?crowd=N` test switch, admins only): `n` plain pawns with names ("Guest 1"…) on free squares near the square, which
 * wander it like the bots. Never for players.
 */
export function addCrowd(t: Town, n: number): void {
  const at = t.you.walker.here();
  for (let i = t.crowd.length; i < Math.min(n, CROWD_MAX); i++) {
    const p: Person = { id: `crowd:${i}`, name: `Guest ${i + 1}`, look: { side: i % 2 ? "dark" : "light", tint: null, wear: null }, you: false, walker: new Walker(freeSpot(t.rnd, at, 2, [], t, 1), TOWN_FEEL.botStepMs, true), sit: false, bot: null, waved: -Infinity, home: false, came: -Infinity, leaves: Infinity, going: false, trip: null, due: false };
    t.crowd.push(p);
    t.people.push(p);
    t.all.push(p.walker);
  }
}

/**
 * A test player (the `__townPlayer` e2e hook, test switches only; never in the real town): a pawn with a name, an account
 * id, a profile icon and a rating, standing still on the free square nearest you, so a test can tap it and see the card a
 * real player will get (its picture opens their profile). Kept out of the crowd, which wanders. Answers its index in the people.
 */
export function addTestPlayer(t: Town, who: { uid: string; name: string; icon?: string; rating?: number; wear?: ItemLook | null }): number {
  const at = t.you.walker.here();
  // Beside you, right or left as the town opens (the camera faces north there): the nearest free square otherwise. (Nov 13: from the
  // street town's chase camera a square behind you is at the box's foot, where a figure fades out and a tap can't reach it.)
  const side = [1, -1].map((dc) => ({ c: colI(at.c + dc), r: at.r })).find((s) => walkable(s.c, s.r) && !taken(t, s.c, s.r, null));
  const sq = side ?? spotNear(t, t.you.walker, at, true) ?? freeSpot(t.rnd, at, 2, [], t, 1);
  const p: Person = {
    id: `player:${who.uid}`,
    name: who.name,
    look: { side: "light", tint: null, wear: who.wear ?? null },
    you: false,
    walker: new Walker(sq, TOWN_FEEL.botStepMs, true),
    sit: false,
    bot: null,
    waved: -Infinity,
    home: false,
    came: -Infinity,
    leaves: Infinity,
    going: false,
    trip: null,
    due: false,
    uid: who.uid,
    ...(who.icon ? { icon: who.icon } : {}),
    rating: who.rating ?? 1500,
  };
  t.people.push(p);
  t.all.push(p.walker);
  return t.people.length - 1;
}

/** The unseen walkers `fillTables` put on the stools, by town. */
const fillers = new WeakMap<Town, Walker[]>();
/**
 * A test hook's (`__townFull`, test switches only): `on`, someone unseen stands on the west stool of every table, so no table is free
 * for you and a bot (a bot's card greys its Play: "Tables are full"); off, they leave.
 */
export function fillTables(t: Town, on: boolean): void {
  for (const w of fillers.get(t) ?? []) t.all.splice(t.all.indexOf(w), 1);
  const ws = on ? TABLES.map((tb) => new Walker(tb.stools[0], 100, false)) : [];
  fillers.set(t, ws);
  t.all.push(...ws);
}

/**
 * A square for a bot to stand on in the park (16 x 14 squares round your start): walkable, off the statues' squares and
 * the tables' stools (bots sit down as they wander), off the bosses' roaming ground, at least `fromYou` steps from you and
 * 3 from anyone in `others`, and (`t`) on no one's square.
 */
function freeSpot(rnd: () => number, you: Sq, fromYou: number, others: readonly Sq[], t: Town | null = null, apart = 3): Sq {
  let c = 0;
  let r = 0;
  for (let tries = 0; tries < 800; tries++) {
    c = wrapI(START.c - 8 + Math.floor(rnd() * 16));
    r = wrapI(START.r - 4 + Math.floor(rnd() * 14));
    const sq = { c, r };
    if (walkable(c, r) && !statueAt(c, r) && !stoolAt(c, r) && tdist(sq, you) >= fromYou && !HOMES.some((h) => bossGround(h, c, r)) && !others.some((o) => tdist(sq, o) < apart) && !(t && taken(t, c, r, null))) break;
  }
  return { c, r };
}

const between = (t: Town, [a, b]: readonly [number, number]) => a + t.rnd() * (b - a);
const pick = <T>(t: Town, a: readonly T[]): T => a[Math.floor(t.rnd() * a.length)]!;

/**
 * Whether (c, r) is someone else's: the square another walker stands on or will end on (one pawn a square, like chess).
 * Passing over a square doesn't claim it: people walk through each other; only where they stop counts.
 */
export function taken(t: Town, c: number, r: number, except: Walker | null): boolean {
  for (const w of t.all) if (w !== except && w.goalC() === c && w.goalR() === r) return true;
  return false;
}

/** Steps from `from` to every square (-1: no way there), around the homes; people don't block. */
export function stepsFrom(from: Sq, ok: (c: number, r: number) => boolean = walkable): Int16Array {
  const d = new Int16Array(TOWN_W * TOWN_D).fill(-1);
  const start = from.r * TOWN_W + from.c;
  d[start] = 0;
  // (Dec 6, the render pass: the queue is one array made once, not one grown square by square on every walk; each square goes in once.)
  const q = (stepsQ.length < TOWN_W * TOWN_D ? (stepsQ = new Int32Array(TOWN_W * TOWN_D)) : stepsQ);
  q[0] = start;
  let n = 1;
  for (let qi = 0; qi < n; qi++) {
    const k = q[qi]!;
    const c = k % TOWN_W;
    const r = (k - c) / TOWN_W;
    for (const [dc, dr] of DIRS) {
      const nc = colI(c + dc);
      const nr = rowI(r + dr);
      if (nc < 0 || nr < 0) continue;
      const nk = nr * TOWN_W + nc;
      if (d[nk] !== -1 || !ok(nc, nr)) continue;
      d[nk] = d[k]! + 1;
      q[n++] = nk;
    }
  }
  return d;
}
let stepsQ = new Int32Array(0);

/** How far out a ring around a spot is looked for a free square (the rings fill nearest first). */
const RINGS = 6;

/**
 * Where `w` should end up to stand at `at` (`beside`: next to it), one pawn a square: `at` itself if it's free (and not
 * `beside`), else the nearest free square around it, ring by ring (the 8 squares touching it, then the 16 round those,
 * ...), and in a ring the one `w` reaches in fewest steps. Null if there's none (or no way there). `ok`: only the squares it passes
 * (the test hook's call: where the camera sees a bot whole, on its own).
 */
export function spotNear(t: Town, w: Walker, at: Sq, beside: boolean, ok?: (c: number, r: number) => boolean): Sq | null {
  const d = stepsFrom(w.here());
  for (let k = beside ? 1 : 0; k <= RINGS; k++) {
    let best: Sq | null = null;
    let bestD = Infinity;
    for (let dr = -k; dr <= k; dr++)
      for (let dc = -k; dc <= k; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== k) continue;
        const c = colI(at.c + dc);
        const r = rowI(at.r + dr);
        if (c < 0 || r < 0) continue;
        const s = d[r * TOWN_W + c]!;
        if (s < 0 || s >= bestD || !walkable(c, r) || taken(t, c, r, w) || (ok && !ok(c, r))) continue;
        best = { c, r };
        bestD = s;
      }
    if (best) return best;
  }
  return null;
}

/** What a tap asks for: a square, the squares beside someone, the ring around a home, the Colosseum's apron, a statue's square or a chess table's stool. */
export type Target = { kind: "square"; c: number; r: number } | { kind: "beside"; at: Sq } | { kind: "home"; home: Home } | { kind: "coliseum" } | { kind: "statue"; statue: Statue } | { kind: "table"; table: Table };

/**
 * The square `w` would end on for a target (null: none; where it stands already counts). A square: itself if free, else
 * the nearest free one next to it. Someone: the nearest free square beside them. A home: the nearest free square on the
 * ring around its plot. The Colosseum (or its ground): the free square of its apron nearest the gate (of two as near, the
 * one `w` reaches in fewer steps); a full apron, the nearest free square round the gate.
 */
export function destFor(t: Town, w: Walker, target: Target): Sq | null {
  if (target.kind === "coliseum" || (target.kind === "square" && onColiseum(target.c, target.r))) {
    const d = stepsFrom(w.here());
    let best: Sq | null = null;
    let bestK = Infinity;
    for (const s of APRON) {
      const k = Math.round(Math.hypot(s.c - GATE_X, s.r - GATE_Y) * 1000) * 1000 + d[s.r * TOWN_W + s.c]!;
      if (d[s.r * TOWN_W + s.c]! >= 0 && k < bestK && !taken(t, s.c, s.r, w)) {
        best = s;
        bestK = k;
      }
    }
    return best ?? spotNear(t, w, APRON[0]!, false);
  }
  if (target.kind === "home") {
    const h = target.home;
    const here = w.here();
    // In front of its door first (Eric, Nov 5: "it should be putting me as close to in front of his building as possible"): the
    // square before the plot's front row in its middle, then the one either side of it; else, as before, the nearest free square
    // on the ring round the plot.
    // (The street town, Nov 5: its door square, the plan's, then the sidewalk squares either side of it.)
    const front = (c: number, r: number, side: number) => wrapI(r) === h.door.r && Math.abs(wrapF(c - h.door.c)) <= side;
    for (const side of [0, 1]) {
      const goal = (c: number, r: number) => front(c, r, side) && walkable(c, r) && !taken(t, c, r, w);
      if (goal(here.c, here.r)) return here;
      const path = findPath(here, goal, walkable);
      if (path) return path[path.length - 1]!;
    }
    if (plotDist(h, here.c, here.r) === 1 && !taken(t, here.c, here.r, w)) return here;
    const path = findPath(here, (c, r) => plotDist(h, c, r) === 1 && walkable(c, r) && !taken(t, c, r, w), walkable);
    return path ? path[path.length - 1]! : null;
  }
  if (target.kind === "beside") return spotNear(t, w, target.at, true);
  // A chess table: its free stool `w` reaches in fewer steps (where it sits already counts); both taken, the nearest free
  // square beside the table.
  if (target.kind === "table") {
    const d = stepsFrom(w.here());
    let best: Sq | null = null;
    for (const s of target.table.stools) {
      const k = d[s.r * TOWN_W + s.c]!;
      if (k >= 0 && !taken(t, s.c, s.r, w) && (!best || k < d[best.r * TOWN_W + best.c]!)) best = s;
    }
    return best ?? spotNear(t, w, target.table, true);
  }
  // A statue: its viewing square, or (someone stands there) the nearest free square beside it.
  if (target.kind === "statue") return spotNear(t, w, target.statue, false);
  if (plotAt[target.r * TOWN_W + target.c]) {
    const h = plotAt[target.r * TOWN_W + target.c]!;
    return destFor(t, w, { kind: "home", home: h });
  }
  return spotNear(t, w, { c: target.c, r: target.r }, false);
}

/** `w` walks to `to` the shortest way round the homes (through people). False if there's no way. */
export function walkWalker(w: Walker, to: Sq): boolean {
  const h = w.here();
  if (h.c === to.c && h.r === to.r) {
    w.go([]);
    return true;
  }
  const path = findPath(h, (c, r) => c === to.c && r === to.r, walkable);
  if (!path) return false;
  w.go(path);
  return true;
}

/**
 * One pawn a square: when two walkers will end on the same square, the later claim gives way to the nearest free square
 * beside it (someone stepped onto your last square while you walked).
 */
export function keepApart(t: Town): void {
  const all = t.all;
  for (let i = 0; i < all.length; i++) {
    const w = all[i]!;
    const gc = w.goalC();
    const gr = w.goalR();
    for (let j = 0; j < all.length; j++) {
      const o = all[j]!;
      if (o === w || o.goalC() !== gc || o.goalR() !== gr || o.claim > w.claim || (o.claim === w.claim && j > i)) continue;
      // `o` was there first: `w` stops beside it instead.
      const to = spotNear(t, w, { c: gc, r: gr }, true);
      if (to) walkWalker(w, to);
      break;
    }
  }
}

/** One tick of the town's life: everyone steps, the bosses roam, a bot may walk, a boss may talk. */
export function tick(t: Town, now: number): void {
  pickLines(t);
  for (const w of t.all) w.update(now);
  keepApart(t);
  bossesRoam(t, now);
  botsWander(t, now);
  updateSpeech(t, now);
}

function bossesRoam(t: Town, now: number): void {
  const f = TOWN_FEEL;
  for (const b of t.bosses) {
    const w = b.walker;
    if (w.moving() || b.held || !hasTownBoss(b.home)) continue; // (a stand-in stays put)
    if (b.nextAt === null) {
      b.nextAt = now + between(t, f.bossPauseMs);
      continue;
    }
    if (now < b.nextAt) continue;
    b.nextAt = null;
    if (b.home.wander) {
      streetRoam(t, b);
      continue;
    }
    // A free square of its roaming ground (around its plot), one to a few steps away.
    const h = w.here();
    const near = (c: number, r: number) => walkable(c, r) && plotDist(b.home, c, r) <= f.bossRoam;
    const targets: Sq[] = [];
    const n = f.bossWalkSquares;
    for (let dc = -n; dc <= n; dc++)
      for (let dr = -n; dr <= n; dr++) {
        const d = Math.abs(dc) + Math.abs(dr);
        const c = colI(h.c + dc);
        const r = rowI(h.r + dr);
        if (c < 0 || r < 0) continue;
        if (d >= 1 && d <= n && near(c, r) && !taken(t, c, r, w)) targets.push({ c, r });
      }
    if (!targets.length) continue;
    const to = pick(t, targets);
    const path = findPath(h, (c, r) => c === to.c && r === to.r, (c, r) => near(c, r) && !taken(t, c, r, w));
    if (path && path.length <= n) w.go(path);
  }
}

/**
 * A boss's walk in the street town (Nov 5): from its rest square out to a free square of its wander box and back, so it stops only
 * on its rest square (the art's: the end of its box farther from its door, so its door, its sign and most of its home stay in view;
 * Bramble's is the nearer end, as his sign is low at the far one).
 * Away from its rest (held there while its card was open, or a test hook moved it), it walks back to it.
 */
function streetRoam(t: Town, b: Boss): void {
  const w = b.walker;
  const h = w.here();
  const rest = b.home.rest;
  // (Its box is one sidewalk row of whole squares: a lamp in it is passed, round it in front, as the art says: never stopped on.)
  const ok = (c: number, r: number) => bossWalks(b.home, c, r);
  const to = (sq: Sq) => (c: number, r: number) => c === sq.c && r === sq.r;
  if (h.c !== rest.c || h.r !== rest.r) {
    if (taken(t, rest.c, rest.r, w)) return;
    const back = findPath(h, to(rest), ok);
    if (back) w.go(back);
    return;
  }
  const d = stepsFrom(h, ok);
  const targets: Sq[] = [];
  const box = b.home.wander!;
  for (let x = Math.ceil(box.x0); x <= box.x1; x++)
    for (let y = Math.ceil(box.y0); y <= box.y1; y++) {
      const c = colI(x);
      const r = rowI(y);
      if (c < 0 || r < 0) continue;
      if ((c !== rest.c || r !== rest.r) && walkable(c, r) && d[r * TOWN_W + c]! > 0 && !taken(t, c, r, w)) targets.push({ c, r });
    }
  if (!targets.length) return;
  const far = pick(t, targets);
  const out = findPath(h, to(far), ok);
  const back = out && findPath(far, to(rest), ok);
  if (out && back) w.go([...out, ...back]);
}
/** A square a home's boss may walk over in the street town: its wander box's, walkable or a lamp's (it passes those, never stopping). */
export const bossWalks = (h: Home, c: number, r: number): boolean => inWander(h, c, r) && (walkable(c, r) || !!lampSq[wrapI(r) * TOWN_W + wrapI(c)]);

function botsWander(t: Town, now: number): void {
  const f = TOWN_FEEL;
  // Back from a game: the bot you played gets up and goes (not while held: its table's card is open with you across).
  const lv = t.leave;
  if (lv && now >= lv.at && t.hold !== lv.bot && t.meet?.bot !== lv.bot) {
    t.leave = null;
    if (!lv.bot.walker.moving()) wander(t, lv.bot, false);
  }
  // The bots on their way home or out (nothing allocated: a look at a few fields each, until one arrives).
  for (const b of t.bots) {
    if (b.home) continue;
    if (now >= b.leaves) reachHome(t, b, now);
    else if (b.trip && b.leaves === Infinity && b !== t.hold && b.walker.goalC() === b.walker.hereC() && b.walker.goalR() === b.walker.hereR()) arrive(t, b, now);
  }
  // (A paused bot source, `nextBotAt` Infinity: the test hooks' and the tests' still towns, pauses the turns too.)
  if (t.nextBotAt === Infinity) return;
  if (now >= t.nextTurnAt) takeTurns(t, now);
  if (now < t.nextBotAt) return;
  t.nextBotAt = now + between(t, f.botGapMs);
  // (Not one that's held, on its way to a game with you, or on its way home or out.)
  const free = t.bots.filter((b) => !b.home && !b.trip && b.leaves === Infinity && !b.walker.moving() && b !== t.hold && b !== t.meet?.bot);
  if (free.length) {
    const bot = pick(t, free);
    // Now and then one goes to sit at a chess table nearby (a free stool), and one sitting may stay a while longer.
    if (!(seated(bot) && t.rnd() < f.botStaySeated)) wander(t, bot, t.rnd() < f.botSitChance);
  }
  // The testers' crowd (`?crowd=N`): about one in ten of them walks each time.
  for (let k = Math.ceil(t.crowd.length / 10); k > 0; k--) {
    const p = pick(t, t.crowd);
    if (p && !p.walker.moving()) wander(t, p, false);
  }
}

/**
 * The square in the middle of town where the bots out stay (Oct 28, Eric: "They all walk near the town square area and
 * persist there"): the park with its tables, the walk and the Colosseum's apron, as wide as the park, off the bosses'
 * roaming ground.
 */
export const inSquare = (c: number, r: number): boolean => rowI(r) >= 0 && colI(c) >= 0 && SQUARE_AREA[rowI(r) * TOWN_W + colI(c)] === 1;
const SQUARE_AREA = new Uint8Array(TOWN_W * TOWN_D);
// The street town (Nov 5): the bots walk the streets, the sidewalks and the park, never a boss's wander box (so never a door square).
for (let k = 0; k < TOWN_W * TOWN_D; k++) if (groundAt[k]! <= GRASS && !HOMES.some((h) => bossGround(h, k % TOWN_W, Math.floor(k / TOWN_W)))) SQUARE_AREA[k] = 1;

/**
 * A bot's door: a sidekick's is its boss's home's (the middle of its front: its plot's front row, where the bosses start
 * in front of it); a pawn has no house, so the Colosseum's gate (the apron's square nearest it). Where it fades out going
 * home and in coming out.
 */
export function homeDoor(b: TownBot): Sq {
  const h = b.boss ? HOMES.find((x) => x.id === b.boss) : undefined;
  return h ? h.entry : APRON[0]!;
}

/**
 * Where a bot steps into its home or out of it (one pawn a square): a sidekick, its door's square, or one of the plot's
 * front row either side of it, whichever has the square in front free (the boss may stand there); a pawn, the apron's
 * free square nearest the gate. Null: none free.
 */
function doorway(t: Town, b: TownBot, w: Walker | null): Sq | null {
  const door = homeDoor(b);
  if (!b.boss) {
    for (const s of APRON) if (!taken(t, s.c, s.r, w)) return s;
    return null;
  }
  for (const dc of [0, -1, 1]) {
    const c = wrapI(door.c + dc);
    // (The street town: a lamp may stand on the sidewalk beside the door.)
    if (!taken(t, c, wrapI(door.r - 1), w) && walkable(c, door.r - 1)) return { c, r: door.r };
  }
  return null;
}

/** The way from `from` to `to` round the squares others stand on or are headed for (one pawn a square), else through them; [] already there; null no way. */
function routeAround(t: Town, w: Walker | null, from: Sq, to: Sq): Sq[] | null {
  if (from.c === to.c && from.r === to.r) return [];
  const goal = (c: number, r: number) => c === to.c && r === to.r;
  return findPath(from, goal, (c, r) => walkable(c, r) && (!taken(t, c, r, w) || goal(c, r))) ?? findPath(from, goal, walkable);
}

/** Whether a bot can be sent home now (Oct 28): not in a game, not seated, not held, not on its way to or from a game with you, not near you, not just out. */
export function canGoHome(t: Town, b: Person, now: number): boolean {
  const me = t.you.walker;
  return !b.home && !b.going && !seated(b) && b !== t.hold && b !== t.meet?.bot && b !== t.leave?.bot && tdist(b.walker.here(), { c: me.hereC(), r: me.hereR() }) >= TOWN_FEEL.botTurnAway && now - b.came >= TOWN_FEEL.botOutAtLeastMs;
}

/**
 * The bots take turns (Oct 28, Eric: "10 out at a time, randomly one each minute starts to head home, is replaced by
 * another and then that same one can't be replaced again until all the others have been"). Once a minute (`turnMs`) one
 * of the bots out that are still due this round, picked at random among those free (`canGoHome`), starts home; a busy one
 * is passed over and stays due (none free: the minute is skipped). When none out is due, a new round starts with every
 * bot out. The one that replaces it comes out when it's home (`reachHome`).
 */
function takeTurns(t: Town, now: number): void {
  t.nextTurnAt = now + t.turnMs;
  const out = t.bots.filter((b) => !b.home && !b.going);
  if (!out.some((b) => b.due)) for (const b of out) b.due = true;
  const free = out.filter((b) => b.due && canGoHome(t, b, now));
  if (free.length) sendHome(t, pick(t, free), now);
}

/** A bot starts home: it walks to its door (`homeDoor`), the town's own way round, and fades out there. */
export function sendHome(t: Town, b: Person, now: number): void {
  b.due = false;
  b.going = true;
  b.trip = null;
  headHome(t, b, now);
}

/**
 * A bot on its way home walks (on) to its door, the town's own way round: a sidekick to the square in front of its
 * doorway (`doorway`), then onto it; a pawn to the gate.
 */
function headHome(t: Town, b: Person, now: number): void {
  const w = b.walker;
  const at = doorway(t, b.bot!, w);
  // (A sidekick: to the square in front of its doorway, then onto it.)
  const to = at && b.bot!.boss ? { c: at.c, r: wrapI(at.r - 1) } : at;
  const path = to && routeAround(t, w, w.here(), to);
  if (at && path) {
    if (to !== at) path.push(at);
    w.go(path);
    b.trip = at;
    return;
  }
  // (No way there: it fades out where it stands.)
  b.leaves = now + TOWN_FEEL.botFadeMs;
}

/**
 * A bot on a trip has stepped onto its last square (or stopped). Going home: at its door (or beside it: someone was at the
 * gate first) it fades out (`botFadeMs`); stopped short (it was held while its card was open), it carries on. Just out:
 * at its spot it's back to wandering the square; stopped short, it carries on there.
 */
function arrive(t: Town, b: Person, now: number): void {
  const w = b.walker;
  const c = w.hereC();
  const r = w.hereR();
  const to = b.trip!;
  if (b.going) {
    const door = homeDoor(b.bot!);
    if ((c === to.c && r === to.r) || (Math.abs(wrapFX(c - door.c)) <= 1 && Math.abs(wrapFY(r - door.r)) <= 1)) b.leaves = now + TOWN_FEEL.botFadeMs;
    else headHome(t, b, now);
    return;
  }
  b.trip = null;
  if ((c !== to.c || r !== to.r) && !taken(t, to.c, to.r, w)) walkWalker(w, to);
}

/** A bot has faded out at its door: it's home (on no square). The bot home longest comes out in its place (never the same one). */
function reachHome(t: Town, b: Person, now: number): void {
  b.home = true;
  b.going = false;
  b.trip = null;
  b.leaves = Infinity;
  t.all.splice(t.all.indexOf(b.walker), 1);
  t.homeQueue.push(b);
  let out = 0;
  for (const o of t.bots) if (!o.home) out++;
  const next = t.homeQueue.find((o) => o !== b);
  if (out < t.outN && next) walkOut(t, next, now);
}

/**
 * A bot at home comes out (Oct 28): it fades in at its door (`homeDoor`) and walks to a free spot in the square, at
 * least `botTurnAway` steps from you.
 */
export function walkOut(t: Town, b: Person, now: number): void {
  if (!b.home) return;
  const start = doorway(t, b.bot!, null) ?? homeDoor(b.bot!);
  const spot = freeSpot(t.rnd, t.you.walker.here(), TOWN_FEEL.botTurnAway, t.bots.filter((o) => !o.home).map((o) => o.walker.goal()), t);
  const w = new Walker(start, TOWN_FEEL.botStepMs, true);
  const path = routeAround(t, w, start, spot);
  w.go(path ?? []);
  bringOut(t, b, w, now);
  b.trip = path ? spot : null;
  t.homeQueue.splice(t.homeQueue.indexOf(b), 1);
}

function bringOut(t: Town, b: Person, w: Walker, now: number): void {
  b.walker = w;
  b.home = false;
  b.came = now;
  b.leaves = Infinity;
  b.going = false;
  b.trip = null;
  b.due = false;
  t.all.push(w);
}

/** A bot at home comes out on a free square in the park, at least `fromYou` steps from you (it fades in): the test hooks' quick way out. */
export function comeOut(t: Town, b: Person, now: number, fromYou: number): void {
  if (!b.home) return;
  const at = freeSpot(t.rnd, t.you.walker.here(), fromYou, t.bots.filter((o) => !o.home).map((o) => o.walker.goal()), t);
  const w = new Walker(at, TOWN_FEEL.botStepMs, true);
  w.go([]); // (its claim the newest: anyone headed there already keeps it)
  bringOut(t, b, w, now);
  const k = t.homeQueue.indexOf(b);
  if (k >= 0) t.homeQueue.splice(k, 1);
}

/** A bot stays out (a test hook calls it to you): not on its way home, not fading. */
export function stayOut(b: Person): void {
  b.going = false;
  b.trip = null;
  b.leaves = Infinity;
}

/** A bot walks a few squares, or (`sitting`) to a free stool nearby. */
function wander(t: Town, bot: Person, sitting: boolean): void {
  const f = TOWN_FEEL;
  const w = bot.walker;
  const h = w.here();
  const [lo, hi] = f.botWalk;
  // Away from the square (a test hook called it elsewhere): back to a free spot in it.
  if (!inSquare(h.c, h.r)) {
    walkWalker(w, freeSpot(t.rnd, t.you.walker.here(), 2, [], t, 1));
    return;
  }
  // (Only in the square, Oct 28; never on a statue's viewing square: it's kept free for whoever comes to look.)
  // (The street town: inSquare already leaves out every boss's ground.)
  const ok = (c: number, r: number) => inSquare(c, r) && walkable(c, r) && !taken(t, c, r, w) && !statueAt(c, r);
  const targets: Sq[] = [];
  const reach = sitting ? f.botSitReach : hi;
  for (let dc = -reach; dc <= reach; dc++)
    for (let dr = -reach; dr <= reach; dr++) {
      const d = Math.abs(dc) + Math.abs(dr);
      const c = colI(h.c + dc);
      const r = rowI(h.r + dr);
      if (c < 0 || r < 0) continue;
      if (d >= lo && d <= reach && ok(c, r) && (!sitting || stoolAt(c, r)) && (sitting || d <= hi)) targets.push({ c, r });
    }
  if (!targets.length) return;
  const to = pick(t, targets);
  const path = findPath(h, (c, r) => c === to.c && r === to.r, ok);
  if (path) w.go(path);
}

function updateSpeech(t: Town, now: number): void {
  const f = TOWN_FEEL;
  const s = t.speech;
  if (s.boss && now >= s.until) {
    s.boss = null;
    s.next = now + between(t, f.speechGapMs);
  }
  if (s.boss || now < s.next) return;
  s.next = now + between(t, f.speechGapMs);
  // (Its next line picked ahead and its bubble made, Nov 28: `pickLines`, `lineReady`.)
  const cands = t.bosses.filter((b) => b.onScreen && b.lineReady && b.nextLine !== null);
  if (!cands.length) return;
  const b = pick(t, cands);
  s.boss = b;
  s.line = b.nextLine!;
  b.nextLine = null;
  s.until = now + f.speechMs;
}

/**
 * The line each boss on screen says next, as its bubble shows it, picked once its last is said (a stand-in has none: it talks only
 * when you Talk to him), never the one it said last. Known before it's said (Nov 28, the town's structure, phase 2), so the town
 * makes its bubble's picture ahead (engine3d.ts, which says once it's made: `lineBubble`) and the line starts with its bubble there.
 * Picked here, first thing in the tick, never in the draw (the review of phase 2: the draw took the town's random numbers, so a
 * warm-up frame more or less changed the bots' walks for a seed). With the bosses hushed (a test's switch) no line is coming: none.
 */
function pickLines(t: Town): void {
  if (t.speech.next === Infinity) return;
  for (const b of t.bosses) {
    if (!b.onScreen || b.nextLine !== null || !hasTownBoss(b.home)) continue;
    // (Only a line not yet said this visit, here, in its building or its battle (Eric, Dec 5: "he should only say that once"); once
    // its lines are all said it's quiet. characters/said.ts.)
    const pool = unsaid(SELECT_LINES[b.home.id] ?? []);
    if (!pool.length) continue;
    const line = pool.length > 1 ? pick(t, pool) : pool[0]!;
    noteSaid(line);
    b.lastLine = line;
    b.nextLine = line.replace("{heart}", "♥").replace("{question}", "?"); // (Moo's pixel icons, as plain characters here)
    b.lineReady = false;
  }
}

/**
 * One of the server's (a real player, or a ranked game's player at a table: `remote`) who has left the town: `home` until the server
 * lists them again. The pictures made for them go with them. A bot at home is only taking
 * its turn: it comes back out, and keeps its own.
 */
export const hasLeft = (p: Pick<Person, "remote" | "home">): boolean => !!p.remote && p.home;

/**
 * (engine3d.ts, each frame it draws a boss on screen with a line coming) Whether that line's bubble is made (`ready`), or can't be for
 * now (`failed`: its picture's maker threw). A failed one's line is given up: the next tick picks
 * the boss another, and it says that one once its bubble is made. Until Nov 28 a boss waited for a failed bubble for the rest of
 * the visit, saying nothing (the delta review of phase 2: a phone out of canvas memory for a moment).
 */
export function lineBubble(b: Boss, ready: boolean, failed: boolean): void {
  b.lineReady = ready;
  if (!ready && failed) b.nextLine = null;
}

/** You walk to a target (a square, someone, a home): to the square `destFor` gives. False if there's none. */
export function walkYou(t: Town, target: Target): boolean {
  const to = destFor(t, t.you.walker, target);
  return !!to && walkWalker(t.you.walker, to);
}

// ---- Playing a town bot (Oct 27, Eric: "if you tap them you can invite them to a game and then you both run over to the
// chessboard"). Pure: Town.tsx opens the cards and the game; this says where everyone goes and when both sit.

/** You and a bot on your way to a table: its stools, yours and theirs. */
export interface Meeting {
  bot: Person;
  table: Table;
  yours: Sq;
  theirs: Sq;
}

/** Holds a bot where it is (its card is open): it stops at the square it's stepping onto and doesn't wander off. Null lets it go. */
export function holdBot(t: Town, bot: Person | null): void {
  t.hold = bot;
  // (A bot fading out on its way home stays: its card is open.)
  if (bot && bot.leaves < Infinity) bot.leaves = Infinity;
  if (bot?.walker.moving()) bot.walker.go([]);
}

/** Whether nobody but `a` or `b` stands on or is headed for square `s`. */
function freeFor(t: Town, s: Sq, a: Walker, b: Walker): boolean {
  for (const w of t.all) if (w !== a && w !== b && w.goalC() === s.c && w.goalR() === s.r) return false;
  return true;
}

/** Whether some table has both stools free for you and `bot` (its card's Play; greyed with "Tables are full" when not). Cheap: no search. */
export function anyTableFree(t: Town, bot: Person): boolean {
  for (const tb of TABLES) if (freeFor(t, tb.stools[0], t.you.walker, bot.walker) && freeFor(t, tb.stools[1], t.you.walker, bot.walker)) return true;
  return false;
}

/**
 * The table you and `bot` play at: of the tables with both stools free (nobody else on them or headed there), the
 * nearest to the two of you (your steps to your stool plus its steps to its own); you take the stool nearer you, the bot
 * the other. Null: every table is taken.
 */
export function tableFor(t: Town, bot: Person): Meeting | null {
  const dy = stepsFrom(t.you.walker.here());
  const db = stepsFrom(bot.walker.here());
  let best: Meeting | null = null;
  let bestD = Infinity;
  for (const tb of TABLES) {
    const [s0, s1] = tb.stools;
    if (!freeFor(t, s0, t.you.walker, bot.walker) || !freeFor(t, s1, t.you.walker, bot.walker)) continue;
    const y0 = dy[s0.r * TOWN_W + s0.c]!;
    const y1 = dy[s1.r * TOWN_W + s1.c]!;
    const [yours, theirs] = y1 >= 0 && (y0 < 0 || y1 < y0) ? [s1, s0] : [s0, s1];
    const a = dy[yours.r * TOWN_W + yours.c]!;
    const b = db[theirs.r * TOWN_W + theirs.c]!;
    if (a < 0 || b < 0 || a + b >= bestD) continue;
    bestD = a + b;
    best = { bot, table: tb, yours, theirs };
  }
  return best;
}

/** You and the bot set off for the meeting's stools, to sit (the bot held on its way). */
export function meet(t: Town, m: Meeting): void {
  t.meet = m;
  // (A bot on its way home or out stays for the game: it's never sent home mid-game.)
  stayOut(m.bot);
  holdBot(t, m.bot);
  t.you.sit = true;
  m.bot.sit = true;
  walkWalker(t.you.walker, m.yours);
  walkWalker(m.bot.walker, m.theirs);
}

/** Calls the meeting off (you walked elsewhere): the bot is free again. */
export function cancelMeet(t: Town): void {
  if (t.meet && t.hold === t.meet.bot) t.hold = null;
  t.meet = null;
}

/** Whether you and the bot both sit at the meeting's table: the game opens. */
export function meetReady(t: Town): boolean {
  const m = t.meet;
  return !!m && seated(t.you) === m.table && seated(m.bot) === m.table;
}

/** The meeting as a seat to come back to after the game (null: none, or not seated yet). */
export function meetSeat(t: Town): Seat | null {
  const m = t.meet;
  if (!m || !m.bot.bot) return null;
  const h = t.you.walker.here();
  const stool = m.table.stools.findIndex((s) => s.c === h.c && s.r === h.r);
  return stool < 0 ? null : { table: m.table.i, stool: stool as 0 | 1, bot: TOWN_BOTS.indexOf(m.bot.bot) };
}

/**
 * The ranked game at a table now (Nov 27: its two players seated there, here-net.ts `applyTables`): its code and who's playing ("Ann vs
 * Bo", west stool first; a guest, told no names: "A ranked game"). Null: none.
 */
export function matchAt(town: Town, table: Table): { code: string; vs: string } | null {
  let code: string | null = null;
  const names = ["", ""];
  for (const p of town.people) {
    if (!p.match || p.home || stoolAt(p.walker.c, p.walker.r) !== table) continue;
    code = p.match;
    const k = table.stools.findIndex((s) => s.c === wrapI(p.walker.c) && s.r === wrapI(p.walker.r));
    if (k >= 0) names[k] = p.name;
  }
  return code ? { code, vs: names[0] && names[1] ? t("town.versus", { a: names[0], b: names[1] }) : t("town.aRankedGame") } : null;
}

/** The bot sitting at a table with nobody else there (but you, across from it), or null. */
export function waitingBot(t: Town, table: Table): Person | null {
  let found: Person | null = null;
  for (const p of t.people) {
    if (p.you || seated(p) !== table) continue;
    if (!p.bot || found) return null;
    found = p;
  }
  return found;
}
