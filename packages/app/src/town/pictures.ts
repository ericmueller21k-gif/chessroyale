/**
 * Chess Town's picture list (Nov 28, the town's structure, phase 1a: DESIGN.md §2, docs/decisions/2026-11-28-town-bake.md): every
 * picture the town draws that is the same for every player, each with its name, where it's drawn and how it's painted (paint-jobs.ts: pure
 * pixel work, no browser). One copy, read by both sides:
 * - the build (scripts/bake-town.ts) paints the list in Node and writes it as picture files with a manifest;
 * - the loading screen (render.ts `plan`) takes its jobs from `townWants`, in this order, and puts the build's picture of each name in
 *   its place (since phase 1c nothing of the list is painted on the device).
 * Until this, the list was the body of render.ts's `plan`: nothing outside a running town could say what the town draws.
 *
 * Not here: what a device must make for itself (names, tags, bubbles, outfits, rides, the tables' boards), and the sky. The sidekicks'
 * frames are the build's too (`townSheets`, `sidekickFrame`): cut from their sheets, not painted, so they aren't `Want`s.
 */
import type { Character } from "../characters/sprite.ts";
import { GINGERBREAD } from "../characters/gingerbread.ts";
import { GREX } from "../characters/grex.ts";
import { HOLLOW } from "../characters/hollow.ts";
import { MOO } from "../characters/moo.ts";
import { ALFIL } from "../characters/alfil.ts";
import { BIGBOY } from "../characters/bigboy.ts";
import { CLOWN } from "../characters/clown.ts";
import { GARDENER } from "../characters/gardener.ts";
import { HOPPER } from "../characters/hopper.ts";
import { PIG } from "../characters/pig.ts";
import { SAWYER } from "../characters/sawyer.ts";
import { SMUDGY } from "../characters/smudgy.ts";
import { TIGER_FIGURE } from "../characters/tiger-figure.ts";
import { FOLIO } from "../characters/folio.ts";
import { BOSS_BEAVER } from "../characters/timber.ts";
import { BOSS_BLITZ } from "../characters/boss-blitz.ts";
import { CHANDY_TOWN } from "../characters/chandy-figure.ts";
import { BRAMBLE_TOWN } from "../characters/bramble-circus.ts";
import { BIRDIE_TOWN } from "../characters/birdie-figure.ts";
import { NPC_ZEBRA_GUARD_A } from "./shops/zebra-crew.ts";
import { lotArt, streetBoxes, twinCh, type BoxInst } from "./boxes.ts";
import { TRAIL_ART, TRAIL_LINES } from "./candy-trail.ts";
import type { GateDress } from "./dungeon-gate.ts";
import { districtAt } from "./districts.ts";
import { COMMON } from "./manifest.ts";
import { bed, bush, hedgeFront, hedgeTop, shed } from "./dressing.ts";
import { PIECE_ART } from "./houses/coliseum.ts";
import { artOf } from "./houses/index.ts";
import type { LightPool, LightSpot } from "./houses/kit.ts";
import { PARK_BENCH, PARK_FOUNTAIN, PARK_LAMP, PARK_LAMP_LIGHTS, PARK_LAMP_POOLS, PARK_TABLE, PARK_TREES } from "./houses/park.ts";
import { SALE_SIGN } from "./houses/sale-sign.ts";
import { statueArt } from "./houses/statues.ts";
import type { PaintSpec } from "./paint-jobs.ts";
import { SIDEKICK_SHEETS, type SidekickSheet } from "./sidekick-sheets.ts";
import { STREET_BUILDINGS, STREET_LOTS, type StreetLot } from "./street.ts";
import { COLISEUM_PLACE, HOMES, PROPS, SHOP_PLACE, STATUES, TOWN_BOTS, hasFigure, hasTownBoss, isSprite, type Home, type HomeId, type IndoorId, type NoFigureId, type Place, type TownBossId } from "./world.ts";

// ---- The town's figures (here since Nov 28, from render.ts: the list names their frames).

export const BOSS_ART: Record<TownBossId, Character> = {
  tiger: TIGER_FIGURE,
  gingerbread: GINGERBREAD,
  grex: GREX,
  hollow: HOLLOW,
  moo: MOO,
  clown: CLOWN,
  bigboy: BIGBOY,
  sawyer: SAWYER,
  pig: PIG,
  smudgy: SMUDGY,
  hopper: HOPPER,
  gardener: GARDENER,
  alfil: ALFIL,
  folio: FOLIO,
  // (His approved drawing, without the room his game figure keeps over his head for his entrance's drop: timber-figure.ts.)
  timber: BOSS_BEAVER,
  // (Dash as drawn, without the room his game figure keeps on its right for his entrance's zip-in: dash-figure.ts.)
  dash: BOSS_BLITZ,
  // (Chandy at rest, his rifle slung, without the room his board figure keeps for it held out: chandy-figure.ts.)
  chandy: CHANDY_TOWN,
  // (Young Birdie on his toy diesel, as drawn: birdie-figure.ts.)
  birdie: BIRDIE_TOWN,
  // (On his unicycle, one breath of his long idle: bramble-circus.ts.)
  bramble: BRAMBLE_TOWN,
};
/** A home whose boss is inside: its stand-in's sprite out front (world.ts STAND_IN). Rolling Dough's guard (Nov 11): the front room's
 * flat-cap door guard, his roll at port arms; Don's size, as drawn. */
const STAND_IN_ART: Record<Exclude<IndoorId, NoFigureId>, Character> = { zebra: NPC_ZEBRA_GUARD_A };
/** The town figure's sprite for a home: its boss's, or its stand-in's (a home with nobody out front, world.ts hasFigure, has none). */
export const figureArt = (id: HomeId): Character => (id === "zebra" ? STAND_IN_ART[id] : BOSS_ART[id as TownBossId]);

// ---- The town's art, by where the renderer keeps it.

/** One of the renderer's frame caches (render.ts FrameCache): a character whose idle frames are each painted once. */
export interface ArtCache {
  readonly ch: Character;
}
/** What a town draws from: its places, its boxes, and the character behind every frame cache the renderer keeps. */
export interface TownArt {
  /** Every place the town names: the homes (in the bosses' order), then the Colosseum. */
  readonly places: readonly Place[];
  /** The homes with someone out front (world.ts hasFigure), in the town's bosses' order. */
  readonly figures: readonly HomeId[];
  /** The street town's boxes (boxes.ts): each lot's, shed's and hedge's. */
  readonly boxes: BoxInst[];
  /** Each place's box and each prop's (null: none). */
  readonly homeBox: readonly (BoxInst | null)[];
  readonly propBox: readonly (BoxInst | null)[];
  /** Each prop's picture (PROPS' order; one cache a picture, shared by every prop that shows it), the hedges' tops (0..2), each place's
   * picture and each figure's. */
  readonly props: readonly ArtCache[];
  readonly hedgeTops: readonly ArtCache[];
  readonly houses: readonly ArtCache[];
  readonly bosses: readonly ArtCache[];
  /** A side's or back's picture: one cache a character. */
  wall(ch: Character): ArtCache;
  /** (Dec 18) The west gate's dress in this art (dungeon-gate.ts): none, or the holidays'. */
  readonly dress: GateDress;
}

/**
 * The art of the town of `homes` (this town's: world.ts HOMES), its figures out front `figures` (the town's bosses' homes, in order).
 * `dress` (Dec 18): the west gate's dress, decided once as the town loads (dungeon-gate.ts `gateDress`); both its pictures are baked.
 */
export function makeTownArt(homes: readonly Home[] = HOMES, figures: readonly HomeId[] = homes.filter(hasFigure).map((h) => h.id), dress: GateDress = null): TownArt {
  const places: readonly Place[] = [...homes, COLISEUM_PLACE];
  const boxes = streetBoxes(PROPS, dress);
  const homeBox = places.map((h) => boxes.find((b) => b.home === h.id) ?? null);
  const propBox = PROPS.map((pr, i) => (pr.kind === "front" ? boxes.find((b) => b.kind !== "home" && b.lot === STREET_LOTS.indexOf(STREET_BUILDINGS[pr.lot!]!)) : boxes.find((b) => b.prop === i || b.props.includes(i))) ?? null);
  const cache = (ch: Character): ArtCache => ({ ch });
  const trees = PARK_TREES.map(cache);
  const bench = cache(PARK_BENCH);
  const table = cache(PARK_TABLE);
  const fountain = cache(PARK_FOUNTAIN);
  const lamp = cache(PARK_LAMP);
  // (The street town's, Nov 5: the gardens' hedges, bushes, beds and sheds, and the everyday buildings' fronts, one cache a picture.)
  const street = new Map<string, ArtCache>();
  const art = (key: string, ch: () => Character) => street.get(key) ?? street.set(key, cache(ch())).get(key)!;
  // (The test plan: a later copy's prop's picture is that copy's own, boxes.ts `twinCh`. A front's box is its lot's, a copy's already.)
  const copies = new Map<ArtCache, ArtCache[]>();
  const copyOf = (c: ArtCache, copy = 0): ArtCache => {
    if (!copy) return c;
    let all = copies.get(c);
    if (!all) copies.set(c, (all = []));
    return (all[copy] ??= cache(twinCh(c.ch, copy)));
  };
  const props = PROPS.map((p) => copyOf(propArt(p), p.copy));
  function propArt(p: (typeof PROPS)[number]): ArtCache {
    // (The street town's plaza, the north edge round: the chess pieces on their plinths and the statues stand on it as figures.)
    if (p.kind === "piece") return art(`piece${p.v}`, () => PIECE_ART[p.v]!);
    if (p.kind === "statue") return art(`statue${p.v}`, () => statueArt(STATUES[p.v]!.id, 1));
    if (p.kind === "hedge") return art(`hedge${p.v}`, () => hedgeFront(p.v));
    if (p.kind === "bush") return art(`bush${p.v}`, () => bush(p.v));
    if (p.kind === "bed") return art(`bed${p.v}`, () => bed(p.v));
    if (p.kind === "shed") return art(`shed${p.v}`, () => shed(p.v).front);
    if (p.kind === "sign") return art("sale-sign", () => SALE_SIGN);
    if (p.kind === "front") {
      const box = lotArt(STREET_BUILDINGS[p.lot!]!, dress);
      // (One cache a picture: the Colosseum's stretches share theirs.)
      return art(box.front.id, () => box.front);
    }
    return p.kind === "tree" ? trees[p.v]! : p.kind === "bench" ? bench : p.kind === "table" ? table : p.kind === "lamp" ? lamp : fountain;
  }
  const walls = new Map<Character, ArtCache>();
  return {
    places,
    figures,
    boxes,
    homeBox,
    propBox,
    props,
    hedgeTops: [0, 1, 2].map((v) => cache(hedgeTop(v))),
    houses: places.map((h) => cache(artOf(h).ch)),
    bosses: figures.map((id) => cache(figureArt(id))),
    wall: (ch) => walls.get(ch) ?? walls.set(ch, cache(ch)).get(ch)!,
    dress,
  };
}

/**
 * Whose first frame is place `i`'s face (render.ts `chipFace`: the box round its head): its boss's out front, or, with nobody or a
 * stand-in there, its own picture's. Null: the Colosseum's (its crown is a picture of its own, made on the device).
 */
export function faceArt(art: TownArt, i: number): ArtCache | null {
  const pl = art.places[i]!;
  if (pl.id === COLISEUM_PLACE.id) return null;
  const b = art.figures.indexOf(pl.id as HomeId);
  return b >= 0 && hasTownBoss(pl as Home) ? art.bosses[b]! : art.houses[i]!;
}

// ---- The list.

/** Whose a glow is: a place's (its index), a front's (its prop's index), the park's lamps', or a side's (its character). */
export type GlowOf = { of: "place"; i: number } | { of: "front"; i: number } | { of: "lamp" } | { of: "side"; ch: Character };

/**
 * One thing the loading screen makes ready, in its order: a picture (a frame, a statue), or a roof's or a glow's (its sheets). `name`:
 * the picture's own, the same in every town and build that draws it (a frame's `<art>#<frame>`; `roof:<box>`, its faces' one painting;
 * `glow:<art>`; `statue:<id>`): two wants of one name are one picture's pixels.
 * `spec`: how it's painted (paint-jobs.ts `paintSpec`). `at`: every district this town draws the picture in (districts.ts; phase 4: the
 * build's bake files it under its one district, or under `common`), whole once the list is made: the wants of one name share it.
 */
export type Want = { name: string; spec: PaintSpec; at: ReadonlySet<string> } & (
  | {
      kind: "frame";
      cache: ArtCache;
      k: number;
      /** The first want of this frame in this cache: the renderer paints it then; a later one finds it there. */
      fresh: boolean;
    }
  | {
      kind: "roof";
      b: BoxInst;
      /** The first want of this box's art's roof (every box of one art shares its painting). */
      fresh: boolean;
    }
  | { kind: "glow"; ch: Character; spots: readonly LightSpot[]; pools: readonly LightPool[]; to: GlowOf }
  | { kind: "statue"; i: number }
);

/**
 * Everything the loading screen makes ready for the town of `art`, in its order (render.ts `plan` runs one job a want): the lights'
 * glows first (every home's, front's, lamp's and side's), then each box's sides, back and front (each frame) and its roof, then every
 * frame of the hedges' tops, the props, the places and the figures, then the statues. (Until Nov 28, phase 3, each wall also came a
 * step darker and each roof once a camera quarter: the shader takes that step now, paint.ts `Ctx.step`.)
 * `count`: how many frames a character's idle has (the device, with the build's manifest in hand, reads it there: a character's
 * animation is then never built just to count its frames; by default its animation's own).
 */
export function townWants(art: TownArt, count: (ch: Character) => number = (ch) => ch.anims.idle!.frames.length): Want[] {
  const out: Want[] = [];
  // Where each stands (phase 4): a place's ground's middle, a lot's, a prop's square. A home's box stands where its place does.
  const lotAt = (l: StreetLot) => districtAt(l.c0 + (l.w - 1) / 2, l.r0 + (l.d - 1) / 2);
  const placeAt = (i: number) => {
    const pl = art.places[i];
    if (!pl) throw new Error("town pictures: a figure's home isn't one of this town's places");
    return districtAt(pl.cx, pl.cy);
  };
  const propAt = (i: number) => (PROPS[i]!.kind === "front" ? lotAt(STREET_BUILDINGS[PROPS[i]!.lot!]!) : districtAt(PROPS[i]!.c, PROPS[i]!.r));
  const boxAt = (b: BoxInst) => {
    const hi = b.home ? art.places.findIndex((h) => h.id === b.home) : -1;
    return hi >= 0 ? placeAt(hi) : b.lot >= 0 ? lotAt(STREET_LOTS[b.lot]!) : b.prop >= 0 ? propAt(b.prop) : districtAt(b.fx, b.fy);
  };
  const where = new Map<string, Set<string>>();
  /** `name` is drawn in `district` too: its districts so far. */
  const drawn = (name: string, district: string) => {
    let s = where.get(name);
    if (!s) where.set(name, (s = new Set()));
    return s.add(district);
  };

  const glowSeen = new Set<object>();
  const glow = (key: object, d: string, ch: Character, spots: readonly LightSpot[], pools: readonly LightPool[], to: GlowOf) => {
    const at = drawn(`glow:${ch.id}`, d);
    if (glowSeen.has(key)) return;
    glowSeen.add(key);
    out.push({ kind: "glow", name: `glow:${ch.id}`, spec: { kind: "glow", ch, spots, pools }, at, ch, spots, pools, to });
  };
  const framesOf = new Map<ArtCache, Set<number>>();
  const frame = (cache: ArtCache, k: number, d: string) => {
    let m = framesOf.get(cache);
    if (!m) framesOf.set(cache, (m = new Set()));
    const fresh = !m.has(k);
    m.add(k);
    out.push({ kind: "frame", name: `${cache.ch.id}#${k}`, spec: { kind: "frame", ch: cache.ch, k }, at: drawn(`${cache.ch.id}#${k}`, d), cache, k, fresh });
  };
  const whole = new Set<ArtCache>();
  const frames = (cache: ArtCache, d: string) => {
    const n = count(cache.ch);
    if (whole.has(cache)) {
      // (Listed already, by the first to show it: drawn here too.)
      for (let k = 0; k < n; k++) drawn(`${cache.ch.id}#${k}`, d);
      return;
    }
    whole.add(cache);
    for (let k = 0; k < n; k++) frame(cache, k, d);
  };
  const roofed = new Set<object>();
  const roof = (b: BoxInst) => {
    const fresh = !roofed.has(b.box);
    roofed.add(b.box);
    out.push({ kind: "roof", name: `roof:${b.box.id}`, spec: { kind: "roof", b }, at: drawn(`roof:${b.box.id}`, boxAt(b)), b, fresh });
  };

  // The lights (Nov 26): every home's, front's, side's and lamp's glow, whatever the sky now (the clock brings dusk as you play).
  art.places.forEach((pl, i) => {
    const a = artOf(pl);
    if (a.lights.length || a.pools.length) glow(a, placeAt(i), a.ch, a.lights, a.pools, { of: "place", i });
  });
  PROPS.forEach((pr, i) => {
    if (pr.lot !== undefined) {
      const box = lotArt(STREET_BUILDINGS[pr.lot]!, art.dress);
      if (box.lights.length) glow(art.props[i]!, propAt(i), box.front, box.lights, [], { of: "front", i });
    }
    if (pr.kind === "lamp") glow(PARK_LAMP, propAt(i), PARK_LAMP, PARK_LAMP_LIGHTS, PARK_LAMP_POOLS, { of: "lamp" });
  });
  for (const b of art.boxes)
    for (const side of [b.box.left, b.box.right, b.box.back ?? b.box.rear])
      if (side?.lights.length) glow(side.ch, boxAt(b), side.ch, side.lights, [], { of: "side", ch: side.ch });
  // Each box: its sides' and back's, its front's frames, its roof.
  for (const b of art.boxes) {
    const B = b.box;
    const d = boxAt(b);
    for (const side of [b.hideL ? null : B.left, b.hideR ? null : B.right, B.back ?? B.rear]) {
      if (!side) continue;
      frame(art.wall(side.ch), 0, d);
    }
    const hi = b.home ? art.places.findIndex((h) => h.id === b.home) : -1;
    const pi = hi < 0 ? art.propBox.indexOf(b) : -1;
    const front = hi >= 0 ? art.houses[hi] : pi >= 0 ? art.props[pi] : undefined;
    if (front) for (let k = 0, n = count(front.ch); k < n; k++) frame(front, k, d);
    roof(b);
  }
  // (The hedges' tops: wherever a run of hedge stands.)
  const hedgesAt = new Set(art.boxes.filter((b) => b.tile).map(boxAt));
  for (const c of art.hedgeTops) for (const d of hedgesAt.size ? hedgesAt : [COMMON]) frames(c, d);
  art.props.forEach((c, i) => frames(c, propAt(i)));
  // (Dec 20) The candy-cane trail to the west gate, with its dress (candy-trail.ts): its pole and its string of lights, wherever a pole stands.
  if (art.dress) for (const c of TRAIL_CACHES) for (const line of TRAIL_LINES) for (const [x, y] of line) frames(c, districtAt(x, y));
  art.houses.forEach((c, i) => frames(c, placeAt(i)));
  art.bosses.forEach((c, i) => frames(c, placeAt(art.places.findIndex((h) => h.id === art.figures[i]))));
  // (Phase 4, job C: a place's face, read by a 2D context wherever you stand (its chip, the large map, its card), is `common`'s: in
  // whole however far its district is.)
  art.places.forEach((_, i) => {
    const face = faceArt(art, i);
    if (face) drawn(`${face.ch.id}#0`, COMMON);
  });
  STATUES.forEach((s, i) => {
    const name = `statue:${s.id}`;
    out.push({ kind: "statue", name, spec: { kind: "frame", ch: statueArt(s.id, 1), k: 0 }, at: drawn(name, districtAt(s.c, s.r)), i });
  });
  return out;
}

/** The candy-cane trail's pictures (candy-trail.ts), one cache each: listed only with the gate's holiday dress (`townWants`). */
const TRAIL_CACHES: readonly ArtCache[] = TRAIL_ART.map((ch) => ({ ch }));

/** A sheet's animations, in its rows' order (scripts/bake-sidekicks.ts). */
export const SHEET_ANIMS = ["idle", "walk", "sit", "wave"] as const;
/** A sidekick's sheet's name in SIDEKICK_SHEETS: its picture file's too (sidekicks/<name>.png), and what its baked frames are named by. */
export const sheetName = (sheet: SidekickSheet): string => Object.keys(SIDEKICK_SHEETS).find((k) => (SIDEKICK_SHEETS as Record<string, SidekickSheet>)[k] === sheet)!;
/** A sidekick's frame's picture's name: its sheet's name, the animation, the frame. A sidekick's frames are a file of their own. */
export const sidekickFrame = (sheet: string, anim: (typeof SHEET_ANIMS)[number], k: number): string => `sidekick:${sheet}:${anim}#${k}`;

/**
 * The sidekicks' sheets this town shows, each once, by its name in SIDEKICK_SHEETS (made by scripts/bake-sidekicks.ts). The build
 * bakes each frame of each as a picture of its own (Nov 28, phase 1c: `sidekickFrame`; scripts/bake-town.ts), a file a sidekick.
 */
export function townSheets(): string[] {
  const out = new Set<string>();
  for (const b of TOWN_BOTS) if (isSprite(b.look)) out.add(sheetName(b.look.sprite));
  // (The shop's sign pawn, out front wherever the shop is: Dec 17, shop-penguin.ts.)
  if (SHOP_PLACE) (out.add("shoppenguin"), out.add("shoppenguinleft"));
  return [...out];
}
