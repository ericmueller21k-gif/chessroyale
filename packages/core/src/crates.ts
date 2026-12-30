import { mulberry32, type Rng } from "./rng.ts";
import { BOSS_CRATE_RIDERS, CLAUS_CRATE_ODDS, MYTHIC_CRATE_ODDS, OUTFIT, PURITY_LOOK, SPRING_CRATE } from "./settings.ts";

/**
 * Crates: cosmetic items in stacked layers of rarity. Every drop rolls three things independently:
 *   1. its tier, which decides the item: the strip lands on a tier's box (Common to Epic: a present in Winter, a
 *      supply box in Beta), which opens to one of that tier's items evenly, or on Fischer Random (Legendary and
 *      Mythic items only),
 *   2. its color (red and yellow common, Pearl the rarest), and
 *   3. its purity: 100% minus a "blemish" of 0-100%. What a purity draws is `purityLook`: shiny at 90%+, a sparkle at 80%+,
 *      clean down to 25%, a small blemish below that, and at exactly 0% the whole item a darker shade of its color.
 * Nothing here changes how a match is played or scored. The tiers run Common to Mythic, the ladder players know (the
 * Puzzle Pirates names went to player ranks, Oct 6, 2026).
 */

export type ItemTier = "common" | "uncommon" | "rare" | "epic" | "legendary" | "mythic";

export const TIERS: readonly { id: ItemTier; name: string; color: string }[] = [
  { id: "common", name: "Common", color: "#9ca3af" },
  { id: "uncommon", name: "Uncommon", color: "#4ade80" },
  { id: "rare", name: "Rare", color: "#60a5fa" },
  { id: "epic", name: "Epic", color: "#c084fc" },
  { id: "legendary", name: "Legendary", color: "#fbbf24" },
  { id: "mythic", name: "Mythic", color: "#f43f5e" },
];

export const tierInfo = (id: ItemTier) => TIERS.find((t) => t.id === id)!;

/**
 * Where an item goes on your pawn. A skin replaces the pawn itself (votes and the cut screen, not the board). A ride (Oct 31)
 * is something your pawn sits on (a grasshopper, a moon): drawn under it in the town square, the locker and the profile. An
 * outfit (Nov 10: the Banana Suit) is worn over everything: while it's on, only it (and eyewear: `shownLook`) is drawn. A board (Dec 19:
 * Santa's Board) isn't worn at all: it colors your boards, picked in the locker's Boards tab (boards.ts `CRATE_BOARDS`), and only
 * you see it.
 */
export type ItemSlot = "head" | "face" | "skin" | "weapon" | "ride" | "outfit" | "board";
/** The slots worn on your pawn: every slot but "board" (a crate board goes on your boards instead: the shop's board, accounts.ts). */
export type WornSlot = Exclude<ItemSlot, "board">;

/**
 * Every slot worn on your pawn, in the locker's order: one item worn in each at most (the server checks a slot is one of these). Never
 * "board": a crate board is put on your boards (POST /api/shop/equip), so no look anyone else sees can carry one.
 */
export const ITEM_SLOTS: readonly WornSlot[] = ["head", "face", "skin", "weapon", "ride", "outfit"];

export const SLOT_NAMES: Record<ItemSlot, string> = { head: "Head", face: "Face", skin: "Skin", weapon: "Weapon", ride: "Ride", outfit: "Outfit", board: "Board" };

/**
 * Colors, commonest first: `weight` is the chance out of 100. `hex` paints the item; Opal, Oceanic and Pearl
 * also have a second tone for a sheen (`hex2`).
 */
export const ITEM_COLORS: readonly { id: string; name: string; hex: string; hex2?: string; weight: number }[] = [
  { id: "red", name: "Red", hex: "#d6342f", weight: 30 },
  { id: "yellow", name: "Yellow", hex: "#f2c14e", weight: 30 },
  { id: "sage", name: "Sage", hex: "#93a982", weight: 14 },
  { id: "opal", name: "Opal", hex: "#a7d8d0", hex2: "#f0c9de", weight: 9 },
  { id: "cobalt", name: "Cobalt", hex: "#2352c9", weight: 7 },
  { id: "midnight", name: "Midnight", hex: "#1e2748", weight: 4.5 },
  { id: "emerald", name: "Emerald", hex: "#0f9d58", weight: 3 },
  { id: "oceanic", name: "Oceanic", hex: "#0b7fa8", hex2: "#38d6c8", weight: 2 },
  { id: "pearl", name: "Pearl", hex: "#f5f2ec", hex2: "#d9c8f2", weight: 0.5 },
];

/**
 * The boss rides' exclusive colors (Eric, Dec 5: "the only way to unlock those color schemes is ... open a big boy crate, get into the
 * transcendent crate within it"; docs/decisions/2026-12-05-boss-crate-riders.md): a boss's own ride won from its own crate comes in
 * Pearl or one of these (BOSS_CRATE_RIDERS.exclusiveColors, rollCrate). They're kept out of ITEM_COLORS, so no other roll can give
 * them. `stops`: a banded fill, painted once across the whole item (item-paint.tsx). Rainbow is Eric's; he picked Galaxy, then all of the
 * mockup's five (Dec 5: "I kind of like all 5 of those color designs ... Why stop at 3?").
 */
export const EXCLUSIVE_COLORS: readonly { id: string; name: string; hex: string; hex2?: string; stops: readonly string[]; stars?: true; weight: 0 }[] = [
  { id: "rainbow", name: "Rainbow", hex: "#f2c14e", stops: ["#ff4d5e", "#ff9a3d", "#ffd84d", "#4fd67a", "#3fa9ff", "#8a63ff", "#e45cd0"], weight: 0 },
  { id: "gold-leaf", name: "Gold Leaf", hex: "#d9a520", stops: ["#9a6a08", "#f6d36a", "#fff4c4", "#d9a520", "#8a5c06", "#f3cf63", "#c48d12"], weight: 0 },
  { id: "aurora", name: "Aurora", hex: "#3fc9b0", stops: ["#1fd6a0", "#3fc9e8", "#5b7cff", "#a25cff", "#4fe0b8"], weight: 0 },
  { id: "galaxy", name: "Galaxy", hex: "#3a2a7a", stops: ["#120c35", "#3a2a8a", "#8a3fc8", "#e070d8", "#3a2a8a", "#120c35"], stars: true, weight: 0 },
];

/**
 * The Carrot sword's own colors (Eric, Dec 17: "always orange, except a 10% chance of yellow and 10% of a light-medium purple"; the odds
 * are SPRING_CRATE.carrot). Kept out of ITEM_COLORS, so no other item can roll them and the carrot rolls nothing else (OWN_COLORS).
 */
export const CARROT_COLORS: readonly { id: string; name: string; hex: string; weight: number }[] = [
  { id: "carrot-orange", name: "Orange", hex: "#f08a24", weight: SPRING_CRATE.carrot.orange },
  { id: "carrot-yellow", name: "Yellow", hex: "#f4cf45", weight: SPRING_CRATE.carrot.yellow },
  { id: "carrot-purple", name: "Purple", hex: "#8b5cc7", weight: SPRING_CRATE.carrot.purple },
];

/**
 * Santa's Board's one color (Dec 19): its squares are always red and green and its lights always lit, so it rolls no color; every
 * copy says "Red & Green". One entry, so no odds to disclose (ownColorsLine leaves it out).
 */
export const CHRISTMAS_BOARD_COLORS: readonly { id: string; name: string; hex: string; weight: number }[] = [{ id: "holly", name: "Red & Green", hex: "#c8362f", weight: 100 }];

/**
 * A champion's chromas (Eric, Dec 21: "10 chromas to each champion ... same rarities as crate color scheme", then two more): the crates'
 * nine colors, read from ITEM_COLORS so their names, hexes and odds never part, and three of the champions' own: Inferno,
 * Royal and Stained Glass, the rarest with Pearl. Red and Yellow, the likeliest, make room for the three evenly, so they total 100. One roll gives a chroma with both of its colorings (`ChampionColors`). How each colors a
 * champion: the app's characters/champion-chromas.ts.
 */
export type ChromaId = "red" | "yellow" | "sage" | "opal" | "cobalt" | "midnight" | "emerald" | "oceanic" | "pearl" | "inferno" | "royal" | "stained-glass";
export interface Chroma {
  id: ChromaId;
  name: string;
  hex: string;
  hex2?: string;
  weight: number;
}
const CHAMPIONS_OWN: readonly Chroma[] = [
  { id: "inferno", name: "Inferno", hex: "#241619", hex2: "#ff6a1a", weight: 1 },
  { id: "royal", name: "Royal", hex: "#5a1f9e", hex2: "#f0b73c", weight: 2 },
  { id: "stained-glass", name: "Stained Glass", hex: "#1f56c8", hex2: "#c9203f", weight: 0.5 },
];
const MAKE_ROOM: ReadonlySet<string> = new Set(["red", "yellow"]);
const room = CHAMPIONS_OWN.reduce((t, c) => t + c.weight, 0) / MAKE_ROOM.size;
export const CHROMAS: readonly Chroma[] = [
  ...ITEM_COLORS.map((c) => ({ ...c, id: c.id as ChromaId, weight: MAKE_ROOM.has(c.id) ? c.weight - room : c.weight })),
  ...CHAMPIONS_OWN,
];
/** Every look of a champion but the God King's comes in two colorings, and the player taps to swap them, whichever side they play (Eric, Dec 21). */
export type ChampionColors = "primary" | "secondary";
export const isChroma = (id: string | null | undefined): id is ChromaId => !!id && CHROMAS.some((c) => c.id === id);

/** Items that roll their color from a list of their own, by its weights, instead of ITEM_COLORS: the Carrot sword, and Santa's Board's one. */
const OWN_COLORS: Readonly<Record<string, readonly { id: string; name: string; hex: string; weight: number }[]>> = { "carrot-sword": CARROT_COLORS, "christmas-board": CHRISTMAS_BOARD_COLORS };
/** An item's own color list (the Carrot sword's), or undefined: it rolls the usual colors. */
export const ownColors = (def: string): readonly { id: string; name: string; hex: string; weight: number }[] | undefined =>
  Object.hasOwn(OWN_COLORS, def) ? OWN_COLORS[def] : undefined;

/**
 * A crate's items that roll colors of their own, in plain and exact words (an odds disclosure: the crate's odds panel and the Handbook
 * say it): "The Carrot Sword comes in its own colors: Orange 80%, Yellow 10% or Purple 10%." Null: the crate has none.
 */
export function ownColorsLine(crate: { items: readonly string[] }): string | null {
  const lines = crate.items.flatMap((id) => {
    const own = ownColors(id);
    // (One color is no roll: Santa's Board's.)
    if (!own || own.length < 2) return [];
    const total = own.reduce((s, c) => s + c.weight, 0);
    const odds = own.map((c) => `${c.name} ${Math.round((c.weight / total) * 1000) / 10}%`);
    return [`The ${itemDef(id)?.name ?? id} comes in its own colors: ${odds.slice(0, -1).join(", ")} or ${odds.at(-1)}.`];
  });
  return lines.length ? lines.join(" ") : null;
}

export const itemColor = (id: string): { id: string; name: string; hex: string; hex2?: string; stops?: readonly string[]; stars?: true } =>
  ITEM_COLORS.find((c) => c.id === id) ?? EXCLUSIVE_COLORS.find((c) => c.id === id) ?? CARROT_COLORS.find((c) => c.id === id) ?? CHRISTMAS_BOARD_COLORS.find((c) => c.id === id) ?? ITEM_COLORS[0]!;
/** A stored color's name for an admin's page ("Sage", "Rainbow", the carrot's "Orange"); an id nothing knows stays as it is. */
export const itemColorName = (id: string): string => [...ITEM_COLORS, ...EXCLUSIVE_COLORS, ...CARROT_COLORS, ...CHRISTMAS_BOARD_COLORS].find((c) => c.id === id)?.name ?? id;

/**
 * Items whose second color isn't stored but drawn from the item's own seed: the Gift-Wrap Tube's second stripe color
 * (Eric, Oct 15, 2026: white and two random colors). Every tube, old or new, keeps one look on every device, and no
 * stored data changes.
 */
const SEEDED_SECOND_COLOR: ReadonlySet<string> = new Set(["gift-tube"]);

/**
 * An item's second color: the stored one (two-color items), the one its seed gives (the tube: by the usual color
 * odds, never its first color), or none.
 */
export function secondColor(it: { def: string; color: string; color2?: string | null; seed: number }): string | undefined {
  if (it.color2) return it.color2;
  if (!SEEDED_SECOND_COLOR.has(it.def)) return undefined;
  const first = itemColor(it.color).id;
  // (Its own stream, apart from the blotches' (seeded by the same number), so the two don't line up.)
  return pick(mulberry32((it.seed ^ 0x5eed2c01) >>> 0), ITEM_COLORS.filter((c) => c.id !== first)).id;
}

/**
 * The Smiley Face's six expressions (Nov 25; Eric approved the mockup: "a few of them are different expressions"). Like the
 * tube's second color, a smiley's expression comes from its own seed: never stored, the same on every device, even odds.
 */
export const SMILEY_EXPRESSIONS = [
  { id: "smile", name: "Smile" },
  { id: "wink", name: "Wink" },
  { id: "tongue", name: "Tongue" },
  { id: "cool", name: "Cool" },
  { id: "surprised", name: "Surprised" },
  { id: "laughing", name: "Laughing" },
] as const;
export type SmileyExpression = (typeof SMILEY_EXPRESSIONS)[number]["id"];
/** A Smiley Face's expression, from its seed (its own stream, apart from the blotches' and the tube's); none for other items. */
export function smileyExpression(it: { def: string; seed: number }): (typeof SMILEY_EXPRESSIONS)[number] | undefined {
  if (it.def !== "smiley-face") return undefined;
  const r = mulberry32((it.seed ^ 0x5311e7a5) >>> 0)();
  return SMILEY_EXPRESSIONS[Math.floor(r * SMILEY_EXPRESSIONS.length)]!;
}
/** An item's name as its card and the locker show it: the Smiley Face with its expression ("Smiley Face · Wink"). */
export function itemName(it: { def: string; seed: number }): string {
  const name = itemDef(it.def)?.name ?? it.def;
  const face = smileyExpression(it);
  return face ? `${name} · ${face.name}` : name;
}

export interface ItemDef {
  id: string;
  name: string;
  tier: ItemTier;
  slot: ItemSlot;
  description: string;
  /**
   * Where it's drawn relative to the piece: in front (the default: hats, beards, weapons) or behind it ("back":
   * e.g. a cape or wings, seen around the piece).
   */
  layer?: "front" | "back";
  /**
   * Face items only (every one says): drawn above a hat ("above": goggles, shades) or below it ("below": a beard under a
   * present's box, a smiley under a pirate hat's brim). Eric, Oct 30: a tag on each item, not a list in the drawing code.
   */
  faceLayer?: "above" | "below";
  /** Face items over the eyes (goggles, shades): still shown over an outfit's face hole (OUTFIT.eyewear; Eric, Nov 10). */
  eyewear?: true;
  /** Rolls a second color too (both with the usual color odds), e.g. a present's box and its ribbon. */
  colors?: 2;
  /**
   * A HunChess-colored ride (the Welcome Crate's prize, Eric, Nov 6; welcome.ts): the ride it's drawn from (its base's drawing,
   * cells and size, in the HunChess gold-and-black colorway). Never tradeable, never listed, no purity shown.
   */
  hunchess?: string;
  /**
   * The one crate it comes from, in no other crate or pool (Dec 17: Santa's Sleigh, the Claus Crate's; Dec 30: a boss's second ride): no HunChess colorway (so never the
   * Welcome Crate's), never the Weekly Cup chest's, the Mythic Crate's or the Forge Crate's.
   */
  only?: string;
}

/** Whether an item is drawn behind the piece. */
export const behindPiece = (def: string) => itemDef(def)?.layer === "back";
/** Whether a face item is drawn above a hat (its `faceLayer`). */
export const aboveHat = (def: string) => itemDef(def)?.faceLayer === "above";

/**
 * Every ride (the items a pawn rides). Their ids are `RideId`, and RIDE_SOUND (settings.ts) is keyed by it, so a ride with no moving
 * sound fails the typecheck (Eric, Dec 17: "every riding thing has a sound"; docs/decisions/2026-12-17-ride-sounds-every.md). A ride is
 * added here, never in BASE_ITEM_DEFS itself: its type takes no other ride.
 */
const RIDE_ITEM_DEFS = [
  // Rides (Oct 31, Eric): your pawn rides one round the town square. In no crate yet (the crate comes later); for now only
  // admins have them. The saddle (Riding Chirp) and the moon (Moon's Ride) take the item's color. Nov 1 (Eric: "load them and
  // test the feel"): every boss's ride, the same way (docs/decisions/2026-11-01-rides-v2.md); names and lines are the drawings'.
  { id: "riding-chirp", name: "Riding Chirp", tier: "mythic", slot: "ride", description: "Chirp, Chub's trusty grasshopper. Goes one square per hop, and chirps about it the whole way." },
  { id: "moon-ride", name: "Moon's Ride", tier: "mythic", slot: "ride", description: "A sleepy crescent that gives rides on its way to bed. Watch the horns; nothing bothers it." },
  // (Nov 28, Eric: the bulb "looks really cheap"; now a small cloud of his dark smoke, its id kept: players own it.)
  { id: "hollow-bulb", name: "Hollow's Smog", tier: "mythic", slot: "ride", colors: 2, description: "A scrap of Hollow's own dark, rolled up and tamed. It goes where you go and leaves a little gloom behind." },
  { id: "smudgy-brush", name: "Brush Ride", tier: "mythic", slot: "ride", description: "Smudgy's spare brush. It flies fine; it just won't stop signing its work in the air." },
  { id: "alfil-howdah", name: "Alfil's Howdah", tier: "mythic", slot: "ride", description: "A baby mammoth with a tiny throne on its back. It plods, you reign, nobody hurries." },
  { id: "balloon-pup", name: "Balloon Pup", tier: "mythic", slot: "ride", description: "A very good boy, twisted from one very long balloon. Do not bring a pin to the park." },
  { id: "bigboy-buggy", name: "Big Boy's Buggy", tier: "mythic", slot: "ride", description: "Naptime on wheels. Big Boy swears he's too old for it, but it's his." },
  { id: "boingo-pogo", name: "Boingo's Pogo", tier: "mythic", slot: "ride", description: "A clown's pogo stick with a frilly seat. Every square is a BOING; your opponent's nerves are not included." },
  { id: "folio-crane", name: "Paper Crane", tier: "mythic", slot: "ride", description: "Folded from a page of someone's very serious notes. Flies fine, as long as nobody tries to read it." },
  { id: "ginger-sled", name: "Candy Cane Sled", tier: "mythic", slot: "ride", description: "Gingerbread hull, candy-cane runners. Steering is optional; nibbling the gumdrops is not." },
  { id: "jefferson-giraffe", name: "Giraffe Gallop", tier: "mythic", slot: "ride", description: "A young giraffe with a hot head, a hotter mane and no idea what a speed limit is. Careful, the horns are lit." },
  { id: "puddles-mower", name: "Puddles' Mower", tier: "mythic", slot: "ride", description: "Top speed: a brisk stroll. Puddles insists that's plenty for the lawn and for the war." },
  { id: "sawyer-dozer", name: "Sawyer's Dozer", tier: "mythic", slot: "ride", description: "Pushes dirt, pushes luck, never pushes the brake. Hard hat not included." },
  { id: "rodeo-bull", name: "Rodeo Bull", tier: "mythic", slot: "ride", description: "Eight seconds is the record. He's never once let anyone off early." },
  { id: "cheetah-shoes", name: "Cheetah Shoes", tier: "mythic", slot: "ride", description: "Spotted, laced and twice as fast. Dash says the spots are just for show; the speed is not." },
  { id: "log-roller", name: "The Log Roller", tier: "mythic", slot: "ride", description: "Timber's favorite commute. Keep your feet moving and never, ever look down." },
  // (Nov 4: Wrangler's, one of the pen knights in his barn, saddled; in his crate from the start. Its line is the drawing's.)
  { id: "pen-pony", name: "Pen Pony", tier: "mythic", slot: "ride", description: "One of Wrangler's pen knights, saddled up. It won't go straight, but it hops like nobody's business." },
  // (Nov 23: Birdie's, his little yellow diesel, long and low, its body the item's color (Yellow is his train's); in his crate from the
  // start. Its line is the drawing's.)
  { id: "birdie-train", name: "Birdie's Train", tier: "mythic", slot: "ride", description: "A little yellow diesel that always runs on time. The tracks are imaginary; the punctuality is not." },
  // (Dec 28: Bramble's, his bubble wand dipped in honey, the wand the item's color; in his crate from the start. Its line is the drawing's.)
  { id: "honey-wand", name: "Honey Wand", tier: "mythic", slot: "ride", description: "Fresh out of the honey jar, and it still drips." },
  // (Dec 30: Bramble's second ride, only from his crate, so in no other pool and with no HunChess colorway. Its frame is the item's color.)
  { id: "unicycle", name: "Circus Unicycle", tier: "mythic", slot: "ride", only: "boss-bramble", description: "One wheel, no brakes and a horn. Bramble makes it look easy." },
  // Crate riders (Nov 27; Eric, Nov 9-10: "a few riders that have nothing to do with the bosses"; "I want 5 riders... crate
  // exclusives"; he liked the shopping cart): since Dec 5 only from boss crates' rider tile (CRATE_RIDES), no HunChess colorway.
  // docs/decisions/2026-11-27-crate-riders.md, 2026-12-05-boss-crate-riders.md. Their names and lines are the drawings'.
  { id: "shopping-cart", name: "Shopping Cart", tier: "mythic", slot: "ride", description: "One wheel has a mind of its own. The other three have given up arguing." },
  { id: "robot-vacuum", name: "Robo Vac", tier: "mythic", slot: "ride", description: "Cleans the board as it goes. Has mapped every square and still bumps into the king." },
  { id: "magic-carpet", name: "Magic Carpet", tier: "mythic", slot: "ride", colors: 2, description: "Hand-woven, tassels and all, in two colors. Flies anywhere; still won't let you skip a square." },
  { id: "skateboard", name: "Skateboard", tier: "mythic", slot: "ride", description: "Kickflips not included. The pawn insists it can ollie a bishop." },
  { id: "rocket", name: "Rocket", tier: "mythic", slot: "ride", colors: 2, description: "Body in one color, fins and nose in another. Goes to the moon, one square at a time." },
  // (Dec 17, Eric: "we'll just make a secret one ... a variation ... his Santa's sleigh": the Candy Cane Sled's rig, drawn as Santa's sleigh,
  // its body always Santa's red, its runners and trim the rolled color (gold for Red or Yellow; Eric, Dec 18). Only from the Claus Crate (`only`): docs/decisions/2026-12-17-claus-crate.md.)
  { id: "santas-sleigh", name: "Santa's Sleigh", tier: "mythic", slot: "ride", only: "claus-1", description: "Santa's own red sleigh. The reindeer stayed home, so it runs on holiday cheer." },
] as const satisfies readonly (ItemDef & { slot: "ride" })[];
/** A ride's id (RIDE_ITEM_DEFS): RIDE_SOUND has one entry for each. */
export type RideId = (typeof RIDE_ITEM_DEFS)[number]["id"];

/** Every item but the HunChess colorways (which are made from its rides, below). */
const BASE_ITEM_DEFS: readonly ItemDef[] = [
  // Winter Crate · Series 1.
  { id: "santa-beard", name: "Santa Beard", tier: "common", slot: "face", faceLayer: "below", description: "Ho ho ho." },
  { id: "beanie", name: "Beanie", tier: "common", slot: "head", description: "A plain knit beanie. Keeps the thinking warm." },
  { id: "tree-tee", name: "Christmas Tree Tee", tier: "common", slot: "skin", description: "Your pawn in a festive T-shirt. The bulbs are the only part that's lit." },
  { id: "antlers", name: "Antlers", tier: "uncommon", slot: "head", description: "Guides the sleigh through the endgame." },
  { id: "scarf", name: "Scarf", tier: "uncommon", slot: "face", faceLayer: "below", description: "A long knit scarf. Your pawn's mom insisted." },
  { id: "santa-hat", name: "Santa Hat", tier: "rare", slot: "head", description: "Knows who's been naughty in the opening." },
  { id: "ski-goggles", name: "Ski Goggles", tier: "rare", slot: "face", faceLayer: "above", eyewear: true, colors: 2, description: "Frame in one color, see-through lenses in another. For black-diamond lines." },
  { id: "snowman", name: "Snowman", tier: "epic", slot: "skin", description: "Your pawn, built of snow, with a scarf." },
  { id: "present", name: "Present", tier: "epic", slot: "head", colors: 2, description: "Worn as a helmet. Box in one color, ribbon in another. Now with a visor, for peeking." },
  { id: "gingerbread", name: "Gingerbread Man", tier: "epic", slot: "skin", description: "Run, run, as fast as you can. Iced, with gumdrop buttons." },
  { id: "chimney", name: "Chimney", tier: "epic", slot: "skin", description: "Your pawn, sitting in a brick chimney, bricks and all in its color. Came down the wrong one." },
  { id: "gift-tube", name: "Gift-Wrap Tube", tier: "legendary", slot: "weapon", description: "Wrapping-paper tube, tri-blend stripes. Swing responsibly." },
  { id: "candy-cane", name: "Candy Cane", tier: "legendary", slot: "weapon", description: "White, striped in its color. Sharpened at one end (allegedly)." },
  { id: "fire-ice-crown", name: "Fire & Ice Crown", tier: "mythic", slot: "head", description: "A crown of winter ice, burning in its own color." },
  // Beta Crate · Series 001 (Eric, Oct 11): the old shop's pawn hats, then themes split across the tiers (secret agent,
  // pirate, ninja) and a one-off Smiley Face. The full plan is in DECISIONS.md; it ships in batches.
  { id: "party-hat", name: "Party Hat", tier: "common", slot: "head", description: "Every move is a celebration. Even the blunders." },
  { id: "wizard-hat", name: "Wizard Hat", tier: "common", slot: "head", description: "Knows things. Mostly opening theory." },
  { id: "top-hat", name: "Top Hat", tier: "common", slot: "head", description: "A pawn of means. Monocle sold separately." },
  { id: "viking-helm", name: "Viking Helm", tier: "uncommon", slot: "head", description: "Pushes into any zone. The horns are for show; so is the plan." },
  { id: "little-crown", name: "Little Crown", tier: "uncommon", slot: "head", description: "Dreaming of promotion." },
  { id: "eyepatch", name: "Eyepatch", tier: "uncommon", slot: "face", faceLayer: "below", description: "Half the vision, twice the swagger." },
  { id: "dark-shades", name: "Dark Shades", tier: "rare", slot: "face", faceLayer: "above", eyewear: true, description: "Can't see the board. Looks great, though." },
  { id: "suit-and-tie", name: "Suit and Tie", tier: "epic", slot: "skin", colors: 2, description: "A sharp suit in one color, the tie in another. License to promote." },
  { id: "smiley-face", name: "Smiley Face", tier: "legendary", slot: "face", faceLayer: "below", description: "Have a nice game." },
  { id: "tommy-gun", name: "Tommy Gun", tier: "mythic", slot: "weapon", colors: 2, description: "A classic drum-fed Tommy gun, metal in one color, wood in another. For settling the endgame." },
  // Batch 2 (Oct 14): the rest of the secret agent, and the pirate.
  { id: "fake-mustache", name: "Fake Mustache", tier: "common", slot: "face", faceLayer: "below", description: "A flawless disguise. Nobody will ever know it's you." },
  { id: "fedora", name: "Fedora", tier: "common", slot: "head", description: "For trench-coat weather and shadowy endgames." },
  { id: "briefcase", name: "Briefcase", tier: "uncommon", slot: "weapon", description: "Contents classified. Mostly sandwiches." },
  { id: "wire-earpiece", name: "Wire Earpiece", tier: "rare", slot: "head", description: "\"The pawn is moving. Repeat: the pawn is moving.\"" },
  { id: "bandana", name: "Bandana", tier: "common", slot: "head", description: "Tied tight for high seas and long games." },
  { id: "hook", name: "Hook", tier: "uncommon", slot: "weapon", description: "Terrible for moving pieces. Great for drama." },
  { id: "cutlass", name: "Cutlass", tier: "rare", slot: "weapon", description: "Curved, polished, and strictly for show." },
  { id: "spyglass", name: "Spyglass", tier: "rare", slot: "weapon", description: "Spots a fork from three boards away." },
  { id: "captains-coat", name: "Captain's Coat", tier: "epic", slot: "skin", description: "Long, gold-buttoned and made for shouting orders." },
  { id: "pirate-hat", name: "Pirate Hat", tier: "legendary", slot: "head", description: "A captain's tricorn, skull and all. Arr." },
  { id: "parrot", name: "Parrot", tier: "mythic", slot: "weapon", colors: 2, description: "Perches on your shoulder and repeats your moves back to you." },
  // Batch 3 (Oct 14): the ninja.
  { id: "ninja-headband", name: "Ninja Headband", tier: "common", slot: "head", description: "Long tails, for dramatic wind." },
  { id: "shuriken", name: "Shuriken", tier: "common", slot: "weapon", description: "A throwing star. Not for throwing at the board." },
  { id: "ninja-mask", name: "Ninja Mask", tier: "uncommon", slot: "face", faceLayer: "below", description: "Covers everything below the eyes, including your thinking face." },
  { id: "nunchucks", name: "Nunchucks", tier: "uncommon", slot: "weapon", description: "Two sticks, one chain, zero hand-eye coordination." },
  { id: "katana", name: "Katana", tier: "rare", slot: "weapon", description: "Folded a thousand times. Still can't cut through a fortress." },
  { id: "ninja-hood", name: "Ninja Hood", tier: "epic", slot: "head", description: "Only the eyes show, and they're calculating." },
  { id: "ninja-gi", name: "Ninja Gi", tier: "epic", slot: "skin", description: "A wrap-front gi. The belt is black; you've earned it." },
  // Spring Crate #1 (Eric, Dec 17; docs/decisions/2026-12-17-spring-crate.md): an Easter set, a magician set and a garden piece.
  // Helper A's: Easter and spring.
  { id: "bunny-ears", name: "Bunny Ears", tier: "common", slot: "head", description: "A headband with two tall ears. Hearing is not improved." },
  { id: "bunny-nose", name: "Bunny Nose", tier: "common", slot: "face", faceLayer: "below", description: "A button nose, whiskers and two big front teeth." },
  { id: "tulip", name: "Tulip", tier: "uncommon", slot: "weapon", description: "Picked fresh this morning. Please don't tell the gardener." },
  { id: "flower-crown", name: "Flower Crown", tier: "rare", slot: "head", description: "A ring of daisies. Promotion would only ruin it." },
  { id: "eggshell", name: "Eggshell Helmet", tier: "epic", slot: "head", colors: 2, description: "Half a painted eggshell, shell in one color and stripe in another. It hatched a plan." },
  { id: "umbrella", name: "Umbrella", tier: "epic", slot: "weapon", colors: 2, description: "For April showers, in two colors. It has never once been opened indoors." },
  { id: "easter-basket", name: "Easter Basket", tier: "legendary", slot: "weapon", colors: 2, description: "A basket full of painted eggs, the body in one color and the handle in another. Finders keepers." },
  { id: "carrot-sword", name: "Carrot Sword", tier: "legendary", slot: "weapon", description: "Freshly pulled and very pointy. Nearly always orange; now and then yellow or purple." },
  { id: "easter-bunny-hood", name: "Easter Bunny Hood", tier: "mythic", slot: "head", description: "A fuzzy white egg of a hood with big bunny ears. Your face pops out of the middle." },
  // The magician and the garden (docs/decisions/2026-12-17-spring-crate-magic.md).
  { id: "bow-tie", name: "Bow Tie", tier: "common", slot: "face", faceLayer: "below", description: "Every magician needs one. It's a clip-on, but that secret is safe." },
  { id: "sun-hat", name: "Sun Hat", tier: "uncommon", slot: "head", description: "A wide straw brim for long afternoons in the garden. The daisy came with it." },
  { id: "card-fan", name: "Card Fan", tier: "rare", slot: "weapon", description: "Pick a card, any card. They're all the same card." },
  { id: "magician-cape", name: "Magician's Cape", tier: "epic", slot: "skin", colors: 2, description: "Your pawn in a high-collared cape, the outside in one color and the lining in another. Nothing up the sleeves, because there aren't any." },
  { id: "garden-overalls", name: "Garden Overalls", tier: "epic", slot: "skin", colors: 2, description: "Overalls in one color over a shirt in another, with a fresh carrot in the pocket. The knees are already muddy." },
  { id: "rabbit-top-hat", name: "Rabbit in a Hat", tier: "legendary", slot: "head", description: "A magician's top hat with a rabbit who lives in it. He was supposed to stay hidden until the big finish." },
  { id: "magician-staff", name: "Magician's Staff", tier: "mythic", slot: "weapon", colors: 2, description: "A black staff with tips in one color and a twirl of light in another. The light is real magic; the rest is misdirection." },
  { id: "puddles-hose", name: "Puddles' Watering Hose", tier: "mythic", slot: "weapon", colors: 2, description: "Borrowed from Puddles' shed, nozzle in one color and hose in another. It only leaks a little." },
  ...RIDE_ITEM_DEFS,
  // A crate board (Dec 19, Eric: "there's a small chance from the same crate that you can actually open up the chessboard as one of the
  // items"): red and green squares in a frame of tiny Christmas lights (boards.ts CRATE_BOARDS). Only from the Claus Crate (`only`), and it
  // trades although the crate's other items don't (TRADES.lockedCratesExcept). docs/decisions/2026-12-19-boards-in-the-locker.md.
  { id: "christmas-board", name: "Santa's Board", tier: "mythic", slot: "board", only: "claus-1", description: "Red and green squares in a string of tiny lights. One bulb is always out, and nobody knows which." },
  // Outfits (Nov 10): worn over everything else, a secret slot (the locker shows it only to someone who owns one). The Banana
  // Suit is the Mythic Crate's secret item (MYTHIC_CRATE_ITEMS); no crate rolls it yet.
  { id: "banana-suit", name: "Banana Suit", tier: "mythic", slot: "outfit", description: "Fully committed to the bit. Opponents keep slipping up." },
  // (No ride is written here: each is in RIDE_ITEM_DEFS, so it has a RideId and a sound. This type takes only theirs.)
] satisfies readonly ((ItemDef & { slot: Exclude<ItemSlot, "ride"> }) | (typeof RIDE_ITEM_DEFS)[number])[];

/**
 * The crate riders (Nov 27; Eric, Nov 10: "crate exclusives"): rides with no boss. Since Dec 5 (Eric: "the five non-boss rides come only
 * from boss crates") they come only from a boss crate's rider tile (RIDER), one of them evenly, in no crate's `items`. No HunChess
 * colorway (so the Welcome Crate's odds stay as they are, and they stay the crates' own).
 */
export const CRATE_RIDES: readonly string[] = ["shopping-cart", "robot-vacuum", "magic-carpet", "skateboard", "rocket"];

/** A HunChess colorway's id: its ride's id and this ("balloon-pup-hunchess"), so it never collides with or stacks on the ride. */
export const HUNCHESS_SUFFIX = "-hunchess";

/**
 * The HunChess colorway of every ride (Eric, Nov 6: "a special HunChess-colored random rider"; docs/decisions/2026-11-06-welcome-crate.md):
 * an item of its own (`<ride>-hunchess`), drawn from its ride's drawing in gold and black (the app's `components/rides/hunchess.tsx`),
 * only ever from the Welcome Crate (welcome.ts), in no other crate. A new boss ride gets its colorway here with no change; the crate riders
 * (`CRATE_RIDES`, Nov 27) have none, and neither has a ride that comes from one crate only (`only`: Santa's Sleigh, Dec 17).
 */
export const HUNCHESS_RIDES: readonly ItemDef[] = BASE_ITEM_DEFS.filter((d) => d.slot === "ride" && !CRATE_RIDES.includes(d.id) && !d.only).map((d) => ({
  id: d.id + HUNCHESS_SUFFIX,
  name: `HunChess ${d.name}`,
  tier: d.tier,
  slot: "ride" as const,
  description: `${d.name} in HunChess gold and black, from the Welcome Crate. ${d.description}`,
  ...(d.colors ? { colors: d.colors } : {}),
  hunchess: d.id,
}));

export const ITEM_DEFS: readonly ItemDef[] = [...BASE_ITEM_DEFS, ...HUNCHESS_RIDES];

export const itemDef = (id: string) => ITEM_DEFS.find((d) => d.id === id);

/** Whether an item is a HunChess colorway (the Welcome Crate's). */
export const isHunchess = (def: string | undefined | null): boolean => !!def && !!itemDef(def)?.hunchess;
/** The ride a HunChess colorway is drawn from ("balloon-pup" for "balloon-pup-hunchess"), else undefined. */
export const hunchessBase = (def: string | undefined | null): string | undefined => (def ? itemDef(def)?.hunchess : undefined);

/** The strip's special slot: Fischer Random, a second spin for a Legendary or Mythic item. */
export const FISCHER = "fischer";
/** A boss crate's rider tile (Dec 5): one of the crate's `riders` (the crate riders), each as likely, with no second spin. */
export const RIDER = "rider";

/** The tiers that come in a crate's boxes (presents, supply boxes); Legendary and Mythic come only through Fischer Random. */
export type PresentTier = "common" | "uncommon" | "rare" | "epic";
export type FischerTier = "legendary" | "mythic";

/** How a crate looks in the app: its own box on the crate page, and the box each tier comes in on the strip. */
export type CrateLook = "winter" | "beta" | "hunchess" | "mythic" | "claus" | "spring";

export interface CrateDef {
  id: string;
  name: string;
  /** One line under its name, to tell crates apart. */
  blurb: string;
  look: CrateLook;
  /**
   * The strip's odds out of 100: a box for each tier, in its color, and Fischer Random. Each tier's box is rarer
   * than the one below. A box opens to one of its tier's items, evenly.
   */
  strip: readonly { tier: PresentTier | typeof FISCHER | typeof RIDER; weight: number }[];
  /**
   * Everything the crate holds. Each item's own tier says where it is: in that tier's box (Common to Epic) or behind
   * Fischer Random (Legendary, Mythic). So changing an item's tier is one field, in ITEM_DEFS.
   */
  items: readonly string[];
  /** Fischer Random's odds out of 100, by tier; a tier's items share its weight evenly. */
  fischer: readonly { tier: FischerTier; weight: number }[];
  /**
   * Its secret prizes (the Mythic Crate's Banana Suit, Nov 27): each one of its Legendary or Mythic items, with this weight out of Fischer
   * Random's 100, taken from its own tier's: the tier's other items share the rest evenly. (And the Claus Crate's Santa's Sleigh, Dec 17,
   * and its Santa's Board, Dec 19. A boss crate's second ride, Dec 30, no secret: its page shows its chance.)
   */
  prizes?: readonly { item: string; weight: number }[];
  /** The rides its rider tile (RIDER on the strip) gives, one evenly (a boss crate's: CRATE_RIDES). Not in `items`. */
  riders?: readonly string[];
  /** Opens with no crate key (Dec 17: the Claus Crate, Santa's prize, which is won and never bought). */
  keyless?: true;
  /**
   * Its items come from this crate only (Spring Crate #1; Eric, Dec 17: "the only place these items come from"): its Legendary and
   * Mythic items stay out of the Mythic Crate, and so out of the Forge Crate, which draws from the Mythic Crate's list.
   */
  only?: true;
}

export const CRATES: readonly CrateDef[] = [
  {
    id: "beta-001",
    name: "Beta Crate · Series 001",
    blurb: "Secret agents, pirates, ninjas, classic hats and a smile",
    look: "beta",
    // Eric (Oct 11): the same odds as Winter.
    strip: [
      { tier: "common", weight: 40 },
      { tier: "uncommon", weight: 26 },
      { tier: "rare", weight: 18 },
      { tier: "epic", weight: 14 },
      { tier: FISCHER, weight: 2 },
    ],
    items: [
      // The Classics (the old shop's hats).
      "party-hat",
      "wizard-hat",
      "top-hat",
      "viking-helm",
      "little-crown",
      // Secret agent.
      "fake-mustache",
      "fedora",
      "briefcase",
      "dark-shades",
      "wire-earpiece",
      "suit-and-tie",
      "tommy-gun",
      // Pirate.
      "bandana",
      "eyepatch",
      "hook",
      "cutlass",
      "spyglass",
      "captains-coat",
      "pirate-hat",
      "parrot",
      // Ninja.
      "ninja-headband",
      "shuriken",
      "ninja-mask",
      "nunchucks",
      "katana",
      "ninja-hood",
      "ninja-gi",
      // A one-off.
      "smiley-face",
    ],
    fischer: [
      { tier: "legendary", weight: 80 },
      { tier: "mythic", weight: 20 },
    ],
  },
  {
    id: "winter-1",
    name: "Winter Crate · Series 1",
    blurb: "Santa, snowmen and a crown of fire and ice",
    look: "winter",
    // Eric (Oct 6): the strip holds presents by tier, Fischer Random 2%. Epic stays at his 12-15% (14%).
    strip: [
      { tier: "common", weight: 40 },
      { tier: "uncommon", weight: 26 },
      { tier: "rare", weight: 18 },
      { tier: "epic", weight: 14 },
      { tier: FISCHER, weight: 2 },
    ],
    items: [
      "santa-beard",
      "beanie",
      "tree-tee",
      "antlers",
      "scarf",
      "santa-hat",
      "ski-goggles",
      "snowman",
      "present",
      "gingerbread",
      "chimney",
      "gift-tube",
      "candy-cane",
      "fire-ice-crown",
    ],
    // (The tube and the cane share Legendary's 80, 40 each; the crown has Mythic's 20.)
    fischer: [
      { tier: "legendary", weight: 80 },
      { tier: "mythic", weight: 20 },
    ],
  },
  {
    // Spring Crate #1 (Eric, Dec 17): the only place its items come from (`only`). Winter's strip and Transcendent odds, and Winter's
    // count per tier with three Legendary and three Mythic items (3, 2, 2, 4, 3, 3).
    id: "spring-1",
    // (Eric's name is "Spring Crate #1"; the " · " is where every crate's name splits from its series: crateName, the reveal.)
    name: "Spring Crate · #1",
    blurb: "Easter eggs, a magician's tricks and a garden hose",
    look: "spring",
    only: true,
    strip: [
      { tier: "common", weight: 40 },
      { tier: "uncommon", weight: 26 },
      { tier: "rare", weight: 18 },
      { tier: "epic", weight: 14 },
      { tier: FISCHER, weight: 2 },
    ],
    items: [
      // Easter and spring (Helper A).
      "bunny-ears",
      "bunny-nose",
      "tulip",
      "flower-crown",
      "eggshell",
      "umbrella",
      "easter-basket",
      "carrot-sword",
      "easter-bunny-hood",
      // Magician and garden (Helper B).
      "bow-tie",
      "sun-hat",
      "card-fan",
      "magician-cape",
      "garden-overalls",
      "rabbit-top-hat",
      "magician-staff",
      "puddles-hose",
    ],
    // (The three Legendary items share 80, about 26.7 each; the three Mythic share 20, about 6.7 each.)
    fischer: [
      { tier: "legendary", weight: 80 },
      { tier: "mythic", weight: 20 },
    ],
  },
];

/** A crate's items of one tier: what that tier's box holds, or (Legendary, Mythic) its share of Fischer Random. */
export const tierItems = (crate: CrateDef, tier: string) => crate.items.filter((id) => itemDef(id)?.tier === tier);
/** The items a tier's box can hold in a crate. */
export const presentItems = (crate: CrateDef, tier: string) => (tier === FISCHER || tier === RIDER ? [] : tierItems(crate, tier));

/**
 * Fischer Random's odds per item (out of 100): each tier's weight shared evenly by its items; empty tiers left out. A crate's prizes
 * (the Mythic Crate's, the Claus Crate's) each have their own weight, taken from its tier's; the tier's other items share what's left.
 */
export function fischerOdds(crate: CrateDef): { item: string; weight: number }[] {
  const live = crate.fischer.filter((f) => tierItems(crate, f.tier).length > 0);
  const total = live.reduce((s, f) => s + f.weight, 0);
  const prizes = (crate.prizes ?? []).filter((p) => crate.items.includes(p.item));
  return live.flatMap((f) => {
    const share = (100 * f.weight) / total;
    const list = tierItems(crate, f.tier);
    const won = prizes.filter((p) => list.includes(p.item));
    const others = list.filter((item) => !won.some((p) => p.item === item));
    if (!won.length || !others.length) return list.map((item) => ({ item, weight: share / list.length }));
    let left = share;
    const given = won.map((p) => {
      const w = Math.min(p.weight, left);
      left -= w;
      return { item: p.item, weight: w };
    });
    return [...others.map((item) => ({ item, weight: left / others.length })), ...given];
  });
}

/** Whether an item is one of a crate's secret prizes (its own odds: CrateDef.prizes). */
export const isPrize = (crate: Pick<CrateDef, "prizes">, def: string): boolean => !!crate.prizes?.some((p) => p.item === def);

/**
 * The strip as it rolls: a tier whose box holds nothing (or Fischer Random with nothing behind it) is left out, so a
 * crate that's still being filled can't land on an empty box. (A test keeps every live crate's tiers filled.)
 */
export const liveStrip = (crate: CrateDef) =>
  crate.strip.filter((x) => (x.tier === FISCHER ? fischerOdds(crate).length > 0 : x.tier === RIDER ? !!crate.riders?.length : presentItems(crate, x.tier).length > 0));

/**
 * The Mythic Crate's own items, found in no other crate (Eric, Nov 10: "that one secret crate... the super secret item is the banana
 * suit"). Admins own a copy of every item, this one too (admin-copies.ts).
 */
export const MYTHIC_CRATE_ITEMS: readonly string[] = ["banana-suit"];

/**
 * The Mythic Crate (Eric, Nov 9: "the exceedingly rare crate"; Nov 27: docs/decisions/2026-11-27-banana-suit-prize.md): what a
 * Transcendent spin holds, every time: the series crates' Legendary (80) and Mythic (20) items, and its secret prize, the Banana Suit
 * (MYTHIC_CRATE_ODDS.bananaSuit of the 100, from the Mythic share). Held and opened as a series crate (one of it and a crate key, the
 * server's roll), but not in CRATES: it's no daily reward, level crate or bonus crate, so no other crate's odds change. The Shop's
 * bundle gives it (each of its crates SHOP.bundleMythicChance likely, Dec 13: core's rollBundle); admins' test grants give it too.
 */
export const MYTHIC_CRATE: CrateDef = {
  id: "mythic",
  name: "Mythic Crate",
  blurb: "Only Legendary and Mythic items, and a secret",
  look: "mythic",
  strip: [{ tier: FISCHER, weight: 100 }],
  // (Not a crate whose items are its own: `only`, Spring Crate #1.)
  items: [...new Set([...CRATES.filter((c) => !c.only).flatMap((c) => c.items.filter((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier))), ...MYTHIC_CRATE_ITEMS])],
  fischer: [
    { tier: "legendary", weight: 80 },
    { tier: "mythic", weight: 20 },
  ],
  prizes: [{ item: "banana-suit", weight: MYTHIC_CRATE_ODDS.bananaSuit }],
};

/**
 * The Claus Crate (Eric, Dec 17: "a prize for Santa is it's a crate, limit 1 per account ... it won't show up in like your unowned crates";
 * docs/decisions/2026-12-17-claus-crate.md): beating Santa in the Holiday Dungeon gives it, one per account ever (the server's
 * grantClausCrate). Every opening is a Transcendent spin (CLAUS_CRATE_ODDS): Santa's Sleigh 10, Santa's Board 5 (Dec 19), a Mythic
 * item 20, a Legendary item 65, each tier's items sharing its part evenly. Its items: the Winter Crate's Legendary and Mythic ones (Eric:
 * "keep ... whatever's in our current ... winter one"), the other Christmas Legendary and Mythic item in the game (the Candy Cane Sled,
 * Ginger's ride, in its ordinary colors: rollCrate gives a boss ride an exclusive color only from its own boss crate), and its two prizes,
 * the sleigh and Santa's Board (a Mythic board: boards.ts CRATE_BOARDS). Held in `series_crates` as the
 * Mythic Crate is and opened by the same open, but with no key (`keyless`), and in no list a player sees unowned: not in CRATES (so no
 * daily reward, level crate, bonus crate or Shop card gives it), never sold.
 */
export const CLAUS_CRATE_ITEMS: readonly string[] = [
  ...CRATES.find((c) => c.id === "winter-1")!.items.filter((id) => ["legendary", "mythic"].includes(itemDef(id)!.tier)),
  "ginger-sled",
  "santas-sleigh",
  "christmas-board",
];
export const CLAUS_CRATE: CrateDef = {
  id: "claus-1",
  name: "Claus Crate",
  blurb: "Santa's own prize, with Legendary and Mythic gifts and his sleigh",
  look: "claus",
  strip: [{ tier: FISCHER, weight: 100 }],
  items: CLAUS_CRATE_ITEMS,
  fischer: [
    { tier: "legendary", weight: CLAUS_CRATE_ODDS.legendary },
    { tier: "mythic", weight: CLAUS_CRATE_ODDS.mythic + CLAUS_CRATE_ODDS.sleigh + CLAUS_CRATE_ODDS.board },
  ],
  prizes: [
    { item: "santas-sleigh", weight: CLAUS_CRATE_ODDS.sleigh },
    { item: "christmas-board", weight: CLAUS_CRATE_ODDS.board },
  ],
  keyless: true,
};

/** A series crate by its id (one held opens with a crate key, but the Claus Crate): the Crates tab's (CRATES), the Mythic Crate or the Claus Crate. */
export const crateDef = (id: string) =>
  CRATES.find((c) => c.id === id) ?? (id === MYTHIC_CRATE.id ? MYTHIC_CRATE : id === CLAUS_CRATE.id ? CLAUS_CRATE : undefined);

/** Whether a locker holds any outfit (the Outfit slot is secret until you own one: Eric, Nov 10). */
export const ownsOutfit = (items: readonly { def: string }[]) => items.some((i) => itemDef(i.def)?.slot === "outfit");

/**
 * A boss's crate (Nov 2, shops round 2; docs/decisions/2026-11-02-boss-tokens.md): sold by the Shopkeeper inside the boss's home,
 * for its tokens (BOSS_CRATE_PRICE), never opened free from the Crates tab (so it isn't in CRATES, and `crateDef` doesn't know it).
 * It's a crate like the others, rolled the same way on the server: the boss's own rides (Mythic, one for most bosses) behind Fischer Random,
 * the only items there, always in an exclusive color (BOSS_CRATE_RIDERS.exclusiveColors); the Beta Crate's Common to Epic items in its boxes; and
 * since Dec 5 a rider tile (RIDER, BOSS_CRATE_RIDERS.tile) giving one of the crate riders: 38/26/18/14, Transcendent 2, rider 2.
 */
export interface BossCrateDef extends CrateDef {
  /** Its boss (a BOSS_ROSTER id, also the town's home id): whose tokens buy it. */
  boss: string;
  /** The boss's first ride (ITEM_DEFS): always among its prizes. */
  ride: string;
  /** All of the boss's own rides, `ride` first (Dec 30): each one's share of the Transcendent spin is BOSS_CRATE_RIDERS.rideShares. */
  rides: readonly string[];
}

/** What every boss crate holds besides its boss's rides: the Beta Crate's Common to Epic items. */
export const BOSS_CRATE_POOL: readonly string[] = CRATES.find((c) => c.id === "beta-001")!.items.filter((id) => !["legendary", "mythic"].includes(itemDef(id)!.tier));

/** A boss crate's strip: the Beta Crate's, its Common box giving up the rider tile's share (Eric, Dec 5: 40 → 38). */
export const BOSS_CRATE_STRIP: CrateDef["strip"] = [
  ...CRATES.find((c) => c.id === "beta-001")!.strip.map((x) => (x.tier === "common" ? { ...x, weight: x.weight - BOSS_CRATE_RIDERS.tile } : x)),
  { tier: RIDER, weight: BOSS_CRATE_RIDERS.tile },
];

/** The rides with a share of their own (BOSS_CRATE_RIDERS.rideShares); the boss's others split what's left (fischerOdds). */
const rideShares = (rides: readonly string[]) => rides.flatMap((item) => (BOSS_CRATE_RIDERS.rideShares[item] ? [{ item, weight: BOSS_CRATE_RIDERS.rideShares[item] }] : []));

const bossCrate = (boss: string, name: string, ...rides: [string, ...string[]]): BossCrateDef => ({
  id: `boss-${boss}`,
  boss,
  ride: rides[0],
  rides,
  name,
  blurb: `${rides.map((id) => itemDef(id)!.name).join(", ")}, and the Beta Crate's hats, shades and gear`,
  look: "beta",
  strip: BOSS_CRATE_STRIP,
  items: [...BOSS_CRATE_POOL, ...rides],
  riders: CRATE_RIDES,
  ...(rideShares(rides).length ? { prizes: rideShares(rides) } : {}),
  fischer: [
    { tier: "legendary", weight: 80 },
    { tier: "mythic", weight: 20 },
  ],
});

/**
 * Every boss's crate (only those whose home has a shop so far: Babur's, Puddles', Alfil's, Big Boy's, Timber's, Dash's, Hollow's (Nov 3,
 * with Hollow's Bulb, Hollow's Smog since Nov 28), Wrangler's (Nov 4, with Pen Pony; `pig`, his home's id), Grex's (Nov 4, with Giraffe Gallop; `grex`,
 * his home's id) and Ginger's (Nov 5, with the Candy Cane Sled; `gingerbread`, his home's id and his boss id: its crate's id is
 * `boss-gingerbread`, never the Gingerbread Man skin's `gingerbread`) and Folio's (Nov 5, with the Paper Crane). Timber's
 * and Dash's (Nov 3), Birdie's (Nov 23, with Birdie's Train) and Bramble's (Dec 28, with the Honey Wand; Dec 30, the Circus Unicycle too), are shown and sold to admins only while they're in the game for admins
 * first (BOSS_ADMIN_FIRST): only an admin holds their tokens.
 */
export const BOSS_CRATES: readonly BossCrateDef[] = [
  bossCrate("tiger", "Babur's Boss Crate", "balloon-pup"),
  bossCrate("gardener", "Puddles' Boss Crate", "puddles-mower"),
  bossCrate("alfil", "Alfil's Boss Crate", "alfil-howdah"),
  bossCrate("bigboy", "Big Boy's Boss Crate", "bigboy-buggy"),
  bossCrate("timber", "Timber's Boss Crate", "log-roller"),
  bossCrate("dash", "Dash's Boss Crate", "cheetah-shoes"),
  bossCrate("hollow", "Hollow's Boss Crate", "hollow-bulb"),
  bossCrate("pig", "Wrangler's Boss Crate", "pen-pony"),
  bossCrate("grex", "Grex's Boss Crate", "jefferson-giraffe"),
  bossCrate("gingerbread", "Ginger's Boss Crate", "ginger-sled"),
  bossCrate("folio", "Folio's Boss Crate", "folio-crane"),
  bossCrate("smudgy", "Smudgy's Boss Crate", "smudgy-brush"),
  bossCrate("clown", "Boingo's Boss Crate", "boingo-pogo"),
  bossCrate("birdie", "Birdie's Boss Crate", "birdie-train"),
  bossCrate("bramble", "Bramble's Boss Crate", "honey-wand", "unicycle"),
];

export const bossCrateDef = (id: string) => BOSS_CRATES.find((c) => c.id === id);
/** A boss's crate, by its boss's id. */
export const bossCrateOf = (boss: string) => BOSS_CRATES.find((c) => c.boss === boss);
/** The boss whose own ride this is (a BOSS_ROSTER id), or undefined. */
export const bossOfRide = (ride: string | undefined): string | undefined => BOSS_CRATES.find((c) => c.rides.some((r) => r === ride))?.boss;

/**
 * Opening a crate (Nov 9, XP phase 2; Eric: "get rid of all that. Make it actually ready to go"): a series crate (CRATES) takes one of
 * that crate you hold and one crate key, for everyone, admins too; a boss crate is one you hold (bought, picked or won). The test
 * switches ?fischer=1 and ?shiny=1 force a series crate's roll only where the server's TEST_SWITCHES is "1" (local, e2e, staging).
 */

/**
 * One item a player owns: which item, its color (and a second color for two-color items), its blemish (0-100,
 * to one decimal place; items rolled before Oct 5, 2026 are all 0-49) and the seed that shapes its blotches.
 */
export interface ItemInstance {
  id: string;
  def: string;
  color: string;
  color2?: string | null;
  blemish: number;
  seed: number;
}

/**
 * The locker's stacks: copies of the same item in the same color (both colors, for two-color items and the tube; the same
 * expression, for a smiley) shown as one, the purest on top (Eric, Oct 8). `items` are purest first, so `items[0]` is the top.
 */
export interface ItemStack {
  key: string;
  items: ItemInstance[];
}
// (A Smiley Face's expression too, Nov 25: a Wink and a Cool are different looks, so they don't stack.)
export const stackKey = (it: Pick<ItemInstance, "def" | "color" | "color2" | "seed">) =>
  `${it.def}|${it.color}|${secondColor(it) ?? ""}${smileyExpression(it) ? `|${smileyExpression(it)!.id}` : ""}`;
export function stackItems(items: readonly ItemInstance[]): ItemStack[] {
  const stacks = new Map<string, ItemInstance[]>();
  for (const it of items) {
    const key = stackKey(it);
    const list = stacks.get(key);
    if (list) list.push(it);
    else stacks.set(key, [it]);
  }
  return [...stacks].map(([key, list]) => ({ key, items: list.sort((a, b) => a.blemish - b.blemish) }));
}

/** Purity as shown: 100% minus the blemish, to one decimal place. */
export const purity = (blemish: number) => Math.round((100 - blemish) * 10) / 10;

/** Shiny: 90% purity or more (as shown). */
export const isShiny = (blemish: number) => purity(blemish) >= 90;

/**
 * What an item's purity draws (Eric, Dec 5; `PURITY_LOOK` in settings.ts), the one place every drawing asks:
 * - `shine`: 90%+, the rolling shine (`isShiny`).
 * - `sparkle`: 80% to 89.9%, a glint or two over the item.
 * - `clean`: 25% to 79.9%, nothing over its color.
 * - `blemish`: 0.1% to 24.9%, blotches over `cover`% of the item, none at 25% growing to 20% just above 0%.
 * - `dark`: exactly 0%, the whole item one darker shade (`cover` 100: blotched all over).
 * - `dots`: exactly 0% with blemishes off, a scatter of small round dots.
 * With blemishes off, 0.1% to 24.9% is `clean`. `cover` is the share the blotches cover (0 unless `blemish` or `dark`).
 */
export type PurityFinish = "shine" | "sparkle" | "clean" | "blemish" | "dark" | "dots";
export function purityLook(blemish: number, blemishes: boolean = PURITY_LOOK.blemishes): { finish: PurityFinish; cover: number } {
  const p = purity(blemish);
  if (p >= 90) return { finish: "shine", cover: 0 };
  if (p >= PURITY_LOOK.sparkleFrom) return { finish: "sparkle", cover: 0 };
  if (p >= PURITY_LOOK.cleanFrom) return { finish: "clean", cover: 0 };
  if (p <= 0) return blemishes ? { finish: "dark", cover: 100 } : { finish: "dots", cover: 0 };
  if (!blemishes) return { finish: "clean", cover: 0 };
  const cover = Math.min(PURITY_LOOK.maxCover, (PURITY_LOOK.maxCover * (PURITY_LOOK.cleanFrom - p)) / PURITY_LOOK.cleanFrom);
  return { finish: "blemish", cover: Math.round(cover * 100) / 100 };
}

/** Sparkle: 80% to 89.9% purity (as shown), a step below shiny. */
export const isSparkle = (blemish: number) => purityLook(blemish).finish === "sparkle";

/**
 * The purity roll: the chance of each band of purity (`low` to `high`, as shown, to one decimal place), even within
 * a band. Most items land between 30% and 70%; shiny (90%+) is 1 in 250, and 99%+ about 1 in 4,230; under 5% (blotched
 * nearly all over) is 1 in 100. The bands run from 100% down to 0% with no gaps, and the weights add up to 100.
 * Exactly 100% and exactly 0% (blotched all over: one color, a shade darker) each have a band of their own, both 1 in 5,000 (Eric, Nov 27:
 * "keep 0% at what it is now... make 100% closer to 1 in every 5000 too"; exactly 100% was about 1 in 275,000). Shiny stays 1 in 250
 * in all: exactly 100% comes out of the 90% to 98.9% band.
 */
/** The chance (percent) of exactly 100% purity, and of exactly 0%: 1 in 5,000 each (Eric, Nov 27). */
export const PURITY_EXACT = 0.02;
export const PURITY_BANDS: readonly { low: number; high: number; weight: number }[] = [
  { low: 100, high: 100, weight: PURITY_EXACT },
  // (99% to 99.9%: the ten tenths' share they had in the old 99-100 band, 0.004 of eleven.)
  { low: 99, high: 99.9, weight: (0.004 * 10) / 11 },
  { low: 90, high: 98.9, weight: 0.4 - PURITY_EXACT - (0.004 * 10) / 11 },
  { low: 70, high: 89.9, weight: 9.6 },
  { low: 30, high: 69.9, weight: 80 },
  { low: 5, high: 29.9, weight: 9 },
  { low: 0.1, high: 4.9, weight: 1 - PURITY_EXACT },
  { low: 0, high: 0, weight: PURITY_EXACT },
];

/**
 * A purity band's chance as players read it (the crate page's chips, the FAQ's table): short, never a long float. Rarer ones (exactly
 * 100% and 0%, 99-99.9%: under 0.1%) as the nearest "1 in N" (today's are whole numbers, so exact); otherwise a percent to 3
 * decimals. (The review of #1007: the chips printed 0.0036363636363636364%.)
 */
export function purityOddsText(weight: number, total = 100): string {
  const p = (weight / total) * 100;
  if (p < 0.1) return `1 in ${Math.round(100 / p).toLocaleString("en-US")}`;
  return `${Number(p.toFixed(3))}%`;
}

/** A blemish (0-100, to one decimal place) by the purity bands. One draw of `rng`. */
export function rollBlemish(rng: Rng): number {
  let r = rng() * PURITY_BANDS.reduce((s, b) => s + b.weight, 0);
  let i = 0;
  while (i < PURITY_BANDS.length - 1 && r >= PURITY_BANDS[i]!.weight) r -= PURITY_BANDS[i++]!.weight;
  const b = PURITY_BANDS[i]!;
  // Purity in tenths, evenly over the band's values (from its top down, so a lower draw is always purer).
  const high = Math.round(b.high * 10);
  const steps = high - Math.round(b.low * 10) + 1;
  const tenths = high - Math.min(steps - 1, Math.floor((r / b.weight) * steps));
  return (1000 - tenths) / 10;
}

function pick<T extends { weight: number }>(rng: Rng, list: readonly T[]): T {
  let r = rng() * list.reduce((s, x) => s + x.weight, 0);
  for (const x of list) if ((r -= x.weight) < 0) return x;
  return list[list.length - 1]!;
}

/** An item's color by ITEM_COLORS' weights (one draw of `rng`): a crate's, and the Forge Crate's (core scoresheets.ts). */
export const rollItemColor = (rng: Rng): string => pick(rng, ITEM_COLORS).id;

export interface CrateRoll {
  /** Landed on Fischer Random first (then the second spin gave the item). */
  fischer: boolean;
  def: string;
  color: string;
  /** Two-color items only. */
  color2?: string;
  blemish: number;
  seed: number;
}

/** One of a list evenly, by one draw of `rng`. */
const evenly = <T>(rng: Rng, list: readonly T[]): T => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!;

/**
 * Opens a crate: the strip lands on a tier's present (which opens to one of its items, evenly), Fischer Random, or (a boss crate's,
 * Dec 5) the rider tile, which gives one of the crate's riders evenly. Any of a boss's own rides won from its own crate comes in one of
 * BOSS_CRATE_RIDERS.exclusiveColors, evenly; the Carrot sword rolls its own colors (CARROT_COLORS); every other item rolls its color
 * from ITEM_COLORS. `force` (testing only): land on
 * Fischer Random, and/or a shiny purity.
 */
export function rollCrate(rng: Rng, crate: CrateDef, force: { fischer?: boolean; shiny?: boolean } = {}): CrateRoll {
  const odds = fischerOdds(crate);
  const first = force.fischer && odds.length ? FISCHER : pick(rng, liveStrip(crate)).tier;
  const fischer = first === FISCHER;
  const def = fischer ? pick(rng, odds).item : first === RIDER ? evenly(rng, crate.riders!) : evenly(rng, presentItems(crate, first));
  const own = ownColors(def);
  const color = fischer && (crate as Partial<BossCrateDef>).rides?.includes(def) ? evenly(rng, BOSS_CRATE_RIDERS.exclusiveColors) : own ? pick(rng, own).id : rollItemColor(rng);
  const blemish = force.shiny ? Math.round(rng() * 99) / 10 : rollBlemish(rng);
  const seed = Math.floor(rng() * 2 ** 31);
  const roll: CrateRoll = { fischer, def, color, blemish, seed };
  if (itemDef(def)?.colors === 2) roll.color2 = rollItemColor(rng);
  return roll;
}

/**
 * What an opening's first strip landed on, from the crate and the roll: Fischer Random, the rider tile (a crate rider won from a boss
 * crate, never through Fischer Random), or the item's tier's box. The app's strip lands there; the roll itself carries only `fischer`.
 */
export function landedOn(crate: CrateDef, roll: Pick<CrateRoll, "fischer" | "def">): PresentTier | typeof FISCHER | typeof RIDER {
  if (roll.fischer) return FISCHER;
  if (crate.riders?.includes(roll.def)) return RIDER;
  return itemDef(roll.def)!.tier as PresentTier;
}

/** Chance of landing on a tier's box (or Fischer Random, or the rider tile), out of 1. */
export function presentChance(crate: CrateDef, tier: string): number {
  const strip = liveStrip(crate);
  const total = strip.reduce((s, x) => s + x.weight, 0);
  return (strip.find((x) => x.tier === tier)?.weight ?? 0) / total;
}

/** Chance of a drop's item, out of 1 (for the crate page): its box's chance, shared evenly, or via Fischer Random or the rider tile. */
export function itemChance(crate: CrateDef, def: string): number {
  if (crate.riders?.includes(def)) return presentChance(crate, RIDER) / crate.riders.length;
  const tier = itemDef(def)?.tier;
  if (!tier || !crate.items.includes(def)) return 0;
  if (tier !== "legendary" && tier !== "mythic") return presentChance(crate, tier) / presentItems(crate, tier).length;
  return (presentChance(crate, FISCHER) * (fischerOdds(crate).find((x) => x.item === def)?.weight ?? 0)) / 100;
}

/** What a player wears (votes and the cut screen): an item instance per slot, as sent to others online. Never a board (WornSlot). */
export type ItemLook = Partial<Record<WornSlot, { def: string; color: string; color2?: string; blemish: number; seed: number }>>;

/**
 * What a look shows (Eric, Nov 10: "if you're wearing an outfit, then you can't do anything else but have the outfit on"): with
 * an outfit on, only the outfit, and the face item if it's eyewear (goggles, shades; OUTFIT.eyewear) over its face hole. The
 * rest stays equipped underneath (the locker keeps them), just not drawn. Every place that draws a look draws this.
 */
export function shownLook<L extends ItemLook | null | undefined>(look: L): L {
  if (!look?.outfit) return look;
  const face = look.face && OUTFIT.eyewear && itemDef(look.face.def)?.eyewear ? look.face : undefined;
  return { outfit: look.outfit, ...(face ? { face } : {}) } as L;
}

/** Whether an outfit worn in `look` hides an item (`def`) of another slot (the locker greys it: "Hidden by your outfit"). */
export function hiddenByOutfit(look: ItemLook | null | undefined, def: string): boolean {
  const d = itemDef(def);
  // (A board isn't worn: an outfit never hides it.)
  if (!look?.outfit || !d || d.slot === "outfit" || d.slot === "board") return false;
  return !(d.slot === "face" && OUTFIT.eyewear && d.eyewear);
}

/** What a pawn is drawn on or in (Nov 10): its outfit if one is on, else its ride (both drawn by the rides' machinery). */
export const mountOf = (look: ItemLook | null | undefined) => look?.outfit ?? look?.ride;

/** One of ITEM_COLORS by id, or red: the colors any item can roll. */
const ordinaryColor = (id: string) => (ITEM_COLORS.find((c) => c.id === id) ?? ITEM_COLORS[0]!).id;
/** A boss ride's first color: an ordinary or an exclusive one. (Never the carrot's: the review, Dec 17.) */
const rideColor = (id: string) => (ITEM_COLORS.find((c) => c.id === id) ?? EXCLUSIVE_COLORS.find((c) => c.id === id) ?? ITEM_COLORS[0]!).id;

/** Keeps only well-formed slots (a look from another player, or from storage). */
export function cleanLook(raw: unknown): ItemLook {
  const out: ItemLook = {};
  if (!raw || typeof raw !== "object") return out;
  for (const slot of ITEM_SLOTS) {
    const v = (raw as Record<string, unknown>)[slot] as Record<string, unknown> | undefined;
    if (!v || typeof v !== "object") continue;
    const d = itemDef(String(v.def));
    if (!d || d.slot !== slot) continue;
    const blemish = Math.max(0, Math.min(100, Number(v.blemish) || 0));
    // (An exclusive color only as a boss ride's first color, the one way a roll gives it (rollCrate); anything else that names one, or
    // an unknown color, goes to red. The review, Dec 5: a modified client could otherwise show a Rainbow hat to a whole match.)
    // (An item with colors of its own, the Carrot sword: one of those, or its first.)
    const own = ownColors(d.id);
    const color = own ? (own.find((c) => c.id === v.color) ?? own[0]!).id : bossOfRide(d.id) ? rideColor(String(v.color)) : ordinaryColor(String(v.color));
    const item: NonNullable<ItemLook[typeof slot]> = { def: d.id, color, blemish, seed: Math.abs(Math.floor(Number(v.seed) || 0)) % 2 ** 31 };
    if (d.colors === 2) item.color2 = ordinaryColor(String(v.color2 ?? v.color));
    out[slot] = item;
  }
  return out;
}
