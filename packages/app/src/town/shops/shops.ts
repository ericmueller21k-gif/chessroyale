/**
 * The homes you can go into (Nov 2, round 1: Babur's circus tent and Puddles' greenhouse, the shops' first interiors; then Alfil's
 * pyramid and Big Boy's crib; Nov 3, Timber's lodge, Dash's sneaker store and Hollow's cave; Nov 4, Wrangler's barn and Grex's warehouse; Nov 5, Ginger's igloo and Folio's Folded House; Nov 6, Smudgy's Art Gallery), what
 * each shop sells, and the words its cards say. Light: the town imports it to know which home's card says "Go in"; the room
 * itself (its art, its drawing) loads only when you go in (ShopRoom.tsx). docs/decisions/2026-11-02-shop-interiors-r1.md.
 *
 * Round 2 (Nov 2, docs/decisions/2026-11-02-boss-tokens.md): what you hold is your locker's (the boss's tokens, your crate keys),
 * and `buyBossCrate` is the purchase: the server takes the price and puts the crate in your inventory, in one transaction (since
 * Eric's Nov 2 fixes it isn't opened at once: you open it in the Crates tab, as any crate).
 */
import { BOSS_CRATE_PRICE, BOSS_CRATE_POOL, BOSS_ROSTER, ROOM_BOSS_MUSIC, ROOM_OWN_MUSIC, adminPlayable, bossCrateOf, itemDef, tierInfo, type BossCrateDef } from "@chessroyale/core";
import { account, buyBossCrateOnServer, tokenCount } from "../../account.ts";
import { smithTap } from "../../sound.ts";
import { chunk } from "../../stale.ts";
import { t, type Key } from "../../i18n/index.ts";
import type { HomeId } from "../world.ts";
import type { SkyTone } from "../sky.ts";
import type { RoomPart, Sq } from "./room.ts";
import type { RoomScene } from "./room-kit.ts";
import type { RoomCards, RoomHost } from "./extras.ts";
import { ZEBRA_BACK_LINES } from "./zebra-lines.ts";

/**
 * What a room belongs to: a home, or the town shop (Dec 12: its board keeper's room behind the shop's door on Colosseum Row, shop-front.ts;
 * no home of a boss, so not a HomeId).
 */
export type RoomId = HomeId | "shop";

export interface ShopDef {
  /** Its home (or the town shop). */
  home: RoomId;
  /** Its name in the page's header and its banner where no home names it (the town shop's "Shop"). */
  title?: string;
  /** The boss whose shop it is, as the town names it ("Babur"). */
  boss: string;
  /** Its crate's name, word for word ("Babur's Boss Crate"); null: none yet (Rolling Dough, Nov 11: its Shopkeeper's chat only). */
  crate: string | null;
  /** A shop with no crate yet: what its Shopkeeper says to Talk, one at random each time, in a bubble over him (Rolling Dough's). */
  says?: readonly string[];
  /**
   * The home's second room (Rolling Dough's back room, Nov 11): reached through its door from the front room, not from the town; its
   * "Shopkeeper" is the boss himself (`name`), drawn as one of the room's people (`hideKid`), talked to from `talkAt`.
   */
  part?: Exclude<RoomPart, "front">;
  /**
   * The theme its room plays (themes.json; none: its home's id, as every home's room). Null: none (the walk-up's hall and landing; Nov 13,
   * the brief: his theme plays in his room, "not in the hall").
   */
  music?: string | null;
  /**
   * A talk card with lines and no button but OK (the walk-up's hall, Nov 13: the flats' doors you can't open): one line a time, in turn.
   * Its pieces are `talk`'s, each spoken to from its own square of `talkAt` (`talkNear`).
   */
  locked?: readonly Key[];
  /**
   * The keepers' cards open only from a tap on a keeper or his counter (walked there first if you're away), never as you walk up to them
   * (the Battle Tower's lobby, Dec 9, Eric: "You should only be able to open the menu by tapping on the counter or tapping on one of the
   * two guys in here"). None: a card opens as you arrive in talking range, as every other shop's does (Eric: keep those as they are).
   */
  tapOnly?: true;
  /** A tap on a talk piece walks you to the `talkAt` square nearest it (room.ts Room.talkNear). */
  talkNear?: true;
  /**
   * The town's return point (Eric, Dec 9: "a switch in the battle tower that basically says, hey, if you left the town, you spawn back
   * here after you've left. Everything else you can always just spawn back in the center of town"): left for a game or by closing the
   * app from inside this building, the next town load opens straight into it, the street not loaded (town/spot.ts; Town.tsx
   * `enterRoom`'s "straight"). None: every other building. Set on a building's front room.
   */
  returnPoint?: true;
  /**
   * The room's own scene (ShopRoom.tsx `RoomFx`: its figures among the room's pieces, what's drawn over it), made as the room loads
   * from what the town's screen gives every room (extras.ts `RoomHost`); its code is a chunk of its own, loaded only then. None: the
   * room as its art has it. (The walk-up's side walls and the child at his game, Nov 13; the Battle Tower's lobby board and its floor
   * room's walk-in, Nov 19; the birds at Birdie's bar, Nov 26.)
   * A scene that needs the room itself (its camera, who's in it, its list of figures) is a function of the room's kit, called as the
   * room starts (room-kit.ts `RoomScene`, Dec 9: a room's crew, its elves, its claw machine, its water, its people).
   */
  scene?: (host: RoomHost) => Promise<RoomScene>;
  /**
   * The room's own cards (extras.ts `RoomCards`: the Battle Tower's clerk's desk, its seal's shop and its elevator's buttons; the
   * Hidden Boss's room's challenge), a chunk of their own, loaded with the room. None: the room's usual cards.
   */
  cards?: () => Promise<RoomCards>;
  /**
   * The back button inside this room leads to this room of the home, not out to the street (the Battle Tower's floor room: down to the
   * lobby). None: out, as every other.
   */
  back?: RoomPart;
  /** The talk card's name, a character's ("Don Dough"), and the name tag over a drawn keeper; none: `called`, or "Shopkeeper" (`keeperName`). */
  name?: string;
  /** The same for one called by what he does (the Battle Tower's "Clerk"). */
  called?: Key;
  /** No Shopkeeper sidekick drawn (the back room: Don Dough is one of its people, shops/zebra-scene.ts). */
  hideKid?: true;
  /**
   * Where you stand to talk (room.ts Room.talkAt: Don Dough's, the foot of his table); none: the floor right in front of the counter,
   * under `keeper`'s columns (room.ts frontOf; Eric, Nov 21).
   */
  talkAt?: readonly Sq[];
  /** The Shopkeeper: the boss's kid (its sheet's name in town/sidekicks/), drawn at `at` (a square, fractions allowed). */
  kid: "babur" | "puddles" | "alfil" | "bigboy" | "timber" | "sawyer" | "blitz" | "hollowdog" | "chubchirp" | "rooster" | "dealer" | "elf" | "folioturtle" | "smudgykeeper" | "funkeeper" | "zebrakeeper" | "swampkeeper" | "towerclerk" | "birdiebartender" | "bramblebee" | "pawnkeeper" | "moo";
  at: readonly [number, number];
  /**
   * Drawn at the art's own size, this many of the room's pixels (37 a square) from its feet to the top of its idle, rather than the
   * kids' `sidekickSquares` (Grex's dealer, Nov 4: a giraffe, 79 px, drawn 1:1 as the art has him). None: the kids' size.
   */
  tall?: number;
  /** Faces west (the sheet mirrored): Grex's dealer, in the north-east corner, looking along the floor. None: as drawn (east). */
  flip?: true;
  /** The pieces whose squares mean "talk" when tapped, besides the counter's (a shop with no counter: Grex's crate and corner). */
  talk?: readonly string[];
  /**
   * How far the Shopkeeper stands raised over `at` (the room's art pixels, 37 a square): on the counter's top rather than behind it
   * (Wrangler's rooster, Nov 4: Eric's pick, "on the counter", so he reads clearly). None: on the floor, as every other.
   */
  lift?: number;
  /** The squares the Shopkeeper stands on (nobody else can): you talk to it from the floor in front of the counter under them. */
  keeper: readonly Sq[];
  /**
   * A second keeper with a shop of his own in the room (the Battle Tower's seal, Dec 5: "another shopkeeper ... on the other side",
   * across the lobby from the clerk), drawn from the room art's `aside` character at its own size, standing at `at`: his tag (`called`),
   * his squares (`keeper`), the pieces whose squares mean him when tapped (`talk`), where you talk to him (`talkAt`), and what he says
   * to Talk, one at random each time, in a bubble over him (his shop's own card comes later).
   */
  aside?: { readonly called: Key; readonly at: readonly [number, number]; readonly keeper: readonly Sq[]; readonly talk: readonly string[]; readonly talkAt: readonly Sq[]; readonly says: readonly string[]; /** His idle's cues heard (Dec 30, the blacksmith's hammer), by how many squares away you are. */ readonly work?: (away: number) => void };
  /** What the crate can give (its items' ids in core's ITEM_DEFS): the boss's own rides, as its crate lists them. */
  prizes: readonly string[];
  /**
   * Above the walls: a tent's canvas, a greenhouse's glass, a pyramid's sandstone, a nursery's sky-blue ceiling with clouds and
   * stars, a lodge's dark planks between heavy beams, a store's white ceiling tiles and light panels, a cave's dark stone and
   * stalactites, a burrow's packed earth with roots hanging from it, a barn's dark rafters and cross beams, a warehouse's dark steel trusses, an igloo's dome of ice blocks arching overhead, or a
   * sanctuary's pale folded paper, its pleats running up to a fold overhead, a studio's dark beams over a skylight, or an arcade's
   * night-purple ceiling hung with strings of bulbs, a bakery's warm ceiling of light beams, or its back room's dark rafters (drawn by
   * the game, not the art: as the mockup did).
   */
  roof: "tent" | "glass" | "stone" | "nursery" | "lodge" | "store" | "cave" | "burrow" | "barn" | "warehouse" | "igloo" | "paper" | "studio" | "arcade" | "bakery" | "backroom" | "sky";
  /**
   * The chat log's text over the room (Eric, Nov 2: "white, or black, depending on darkness of background in the shop"): "night" for
   * a dark room (white words on a dark tint: Babur's tent), "day" for a light one (dark words on a light tint: Puddles' greenhouse),
   * whatever the town's sky is doing outside. The town's own two tones (TownChat's `data-tone`).
   */
  chatTone: SkyTone;
}

export const SHOPS: Readonly<Partial<Record<HomeId, ShopDef>>> = {
  // Stripes stands beside the counter's east end, a little behind it: behind the counter itself its 58 px hides him (the
  // mockup's place, scripts/boss-art/shop-view.ts).
  tiger: { home: "tiger", boss: "Babur", crate: "Babur's Boss Crate", kid: "babur", at: [12.6, 2.6], keeper: [{ c: 12, r: 2 }, { c: 13, r: 2 }], prizes: ["balloon-pup"], roof: "tent", chatTone: "night" },
  // Drizzle stands behind the middle of the low potting counter (44 px: Drizzle shows over it).
  gardener: { home: "gardener", boss: "Puddles", crate: "Puddles' Boss Crate", kid: "puddles", at: [9.5, 2], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["puddles-mower"], roof: "glass", chatTone: "day" },
  // Woolly stands behind the middle of the low counter (its body 29 px: Woolly shows over it), as the mockup has him.
  alfil: { home: "alfil", boss: "Alfil", crate: "Alfil's Boss Crate", kid: "alfil", at: [9.5, 2], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["alfil-howdah"], roof: "stone", chatTone: "day" },
  // Blocky stands behind the middle of the low letter-block counter (29 px: Blocky shows over it), as the mockup has him.
  bigboy: { home: "bigboy", boss: "Big Boy", crate: "Big Boy's Boss Crate", kid: "bigboy", at: [9.5, 2], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["bigboy-buggy"], roof: "nursery", chatTone: "day" },
  // Rivet stands behind the middle of the 30 px workbench (his 50 px show over it), as the art's notes have him. A light room (honey
  // planks, big windows): the day tone. (Timber's home is in an admin's town only for now: world.ts ADMIN_TOWN.)
  timber: { home: "timber", boss: "Timber", crate: "Timber's Boss Crate", kid: "timber", at: [9.5, 2], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["log-roller"], roof: "lodge", chatTone: "day" },
  // Sawyer's Woodshed (Dec 17): Timber's lodge as a weathered shed (sawyer-art.ts). Chip stands on the workbench's top, on its row, as
  // Wrangler's rooster does (`lift`: the bench's foot to its top, where Timber's crate stands). No Boss Crate of his yet: Chip's Talk
  // says a line. The day tone.
  sawyer: { home: "sawyer", boss: "Sawyer", crate: null, says: ["Chip keeps the shop! Sawyer's out back, sharpening.", "No crates yet. Chip is building one. It's a little crooked.", "Hard hats on in here. Chip's is too big."], kid: "sawyer", at: [9.5, 3], lift: 26, keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: [], roof: "lodge", chatTone: "day" },
  // Tick stands behind the 30 px sneaker counter, on its squares as Rivet does, but drawn half a square further back and west
  // (`at`): a low tortoise, his head out front at his right, which on row 2 behind the counter's middle hid under its shoe boxes and
  // top; from there his head and the clock on his shell show over it. A light room (pale terrazzo, white walls, sunny windows): the
  // day tone. (Dash's home is in an admin's town only for now: world.ts ADMIN_TOWN.)
  dash: { home: "dash", boss: "Dash", crate: "Dash's Boss Crate", kid: "blitz", at: [9, 1.5], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["cheetah-shoes"], roof: "store", chatTone: "day" },
  // Hollow's dog stands behind the 30 px counter in the cave's back hollow, round the bend (the counter on columns 4-7 of row 4), on
  // his squares and drawn at the art's place for him (shop-hollow-nov3.md). He has no name: "Shopkeeper". A dark cave: the night tone.
  hollow: { home: "hollow", boss: "Hollow", crate: "Hollow's Boss Crate", kid: "hollowdog", at: [5.5, 2.4], keeper: [{ c: 5, r: 2 }, { c: 6, r: 2 }], prizes: ["hollow-bulb"], roof: "cave", chatTone: "night" },
  // Chub & Chirp's burrow (Dec 17): Hollow's cave as theirs (hopper-art.ts), Bun & Bug behind the counter in the dog's spot. No Boss Crate
  // yet: Talk says a line. A dark burrow: the night tone.
  hopper: { home: "hopper", boss: "Chub & Chirp", crate: null, says: ["I counted the carrots. Every one.", "Chirp sorted these. Don't tell Chub.", "Chub and Chirp are out hopping. They'll be back for supper."], kid: "chubchirp", at: [5.5, 2.4], keeper: [{ c: 5, r: 2 }, { c: 6, r: 2 }], prizes: [], roof: "burrow", chatTone: "night" },
  // Wrangler's rooster stands ON the 30 px counter (Eric's pick, Nov 4), on its middle (column 9.5 of row 3, its own row, between
  // the corn basket and the rope coil), raised to its plank top (`lift`: the counter's foot is 27 px under it, shop-pig-nov4.md);
  // his squares are behind it, as every Shopkeeper's. He has no name: "Shopkeeper". A plank barn in the evening light: the day tone.
  pig: { home: "pig", boss: "Wrangler", crate: "Wrangler's Boss Crate", kid: "rooster", at: [9.5, 3], lift: 27, keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["pen-pony"], roof: "barn", chatTone: "day" },
  // Moo & Moon's barn (Dec 17, Eric's design; docs/decisions/2026-12-17-moo-room.md): Twinkle, Moo's calf, keeps the shop standing on the
  // counter as Wrangler's rooster does (raised to its top, `lift`). No Boss Crate yet: Talk says a line. The barn's rafters, the night tone.
  moo: { home: "moo", boss: "Moo & Moon", crate: null, says: ["Moo's out back, counting stars.", "Shh. The cows are sleeping.", "That bell? Don't ring it. It does funny things."], kid: "moo", at: [7.5, 3], lift: 27, keeper: [{ c: 7, r: 2 }, { c: 8, r: 2 }], prizes: [], roof: "barn", chatTone: "night" },
  // Grex's shop is "literally just a guy in the corner" (Eric, Nov 4): the shady dealer giraffe in the floor's north-east corner
  // by the taped SHOP sign, facing west, drawn at his art's size (79 px: shop-grex-nov4.md), on his squares; no counter, so a tap on
  // his Boss Crate (on the floor beside him) or the bare corner behind him means talk too. He has no name: "Shopkeeper". Bright
  // concrete under high-bay lamps: the day tone.
  // Ginger's igloo candy shop (Nov 5): the shopkeeper elf in his Santa hat behind the little half-round stand at the back middle,
  // under the CANDY sign, drawn at his art's size (25 px: shop-ginger-nov5.md), facing our right, on his squares. He has no name:
  // "Shopkeeper". Packed snow under warm candy-shop light: the day tone. The room's second walking level (the catwalk and its two
  // staircases) is its art's (shops/levels.ts).
  gingerbread: { home: "gingerbread", boss: "Ginger", crate: "Ginger's Boss Crate", kid: "elf", at: [9.5, 5.2], tall: 25, keeper: [{ c: 9, r: 5 }, { c: 10, r: 5 }], prizes: ["ginger-sled"], roof: "igloo", chatTone: "day", scene: () => chunk(import("./ginger-elves-scene.ts")).then((m) => m.gingerElvesFx()) },
  // Folio's sanctuary (Nov 5): its paper turtle behind the middle of the low (19 px) writing counter, at the art's keeper spot
  // (shop-folio-nov5.md: its squares 9 and 10 of row 2, drawn at 9.5, 2.4). It has no name: "Shopkeeper". A room of pale paper: the
  // day tone. Its Paper Crane first in its crate (its ride).
  folio: { home: "folio", boss: "Folio", crate: "Folio's Boss Crate", kid: "folioturtle", at: [9.5, 2.4], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["folio-crane"], roof: "paper", chatTone: "day" },
  // Smudgy's studio (Nov 6): its gallery owner (an older chameleon in a smock and glasses) behind the middle of the low counter, as
  // Folio's turtle. It has no name: "Shopkeeper". A dark room of deep paint: the night tone. His Brush Ride first in his crate (his ride).
  smudgy: { home: "smudgy", boss: "Smudgy", crate: "Smudgy's Boss Crate", kid: "smudgykeeper", at: [9.5, 2.4], keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: ["smudgy-brush"], roof: "studio", chatTone: "night" },
  // Boingo's Funhouse (Nov 6): the clown attendant behind the middle of the glass prize counter (columns 9-12 of row 3, its
  // squares 10 and 11 of row 2), the pogo on its pedestal beside him. He has no name: "Shopkeeper". A dark arcade full of lights:
  // the night tone. His pogo first in his crate (his ride). The room is 24 x 24 (boingo-art.ts SHOP_BOINGO_N).
  clown: { home: "clown", boss: "Boingo", crate: "Boingo's Boss Crate", kid: "funkeeper", at: [10.5, 2.2], keeper: [{ c: 10, r: 2 }, { c: 11, r: 2 }], prizes: ["boingo-pogo"], roof: "arcade", chatTone: "night", scene: () => chunk(import("./boingo-claw.ts")).then((m) => m.boingoClawFx) },
  grex: { home: "grex", boss: "Grex", crate: "Grex's Boss Crate", kid: "dealer", at: [16.8, 3.2], tall: 79, flip: true, talk: ["crate", "corner-shop"], keeper: [{ c: 16, r: 3 }, { c: 17, r: 3 }], prizes: ["jefferson-giraffe"], roof: "warehouse", chatTone: "day", scene: () => chunk(import("./grex-crew-scene.ts")).then((m) => m.grexCrewFx()) },
  // Rolling Dough (Nov 11, Don Dough's bakery; an admin's town only while he's in the game for admins first): the counter zebra in his
  // baker's cap behind the counter, left of the register, facing into the room (the art's SHOP_ZEBRA_KEEPER), drawn at his art's size
  // (73 px). He has no name: "Shopkeeper". No crate yet (his items come later): Talk has him say one of his lines. A bright bakery:
  // the day tone. Its back room is BACK_ROOMS'.
  // Chandy's Swamp (Nov 16; an admin's town only while he's in the game for admins first): the old bullfrog in his bucket hat behind
  // the middle of the stand on stilts at the back, drawn at his art's size (40 px). He has no name: "Shopkeeper". No roof but the
  // town's sky (`sky`); a swamp under the open sky: the day tone. His crate isn't sold yet (core has no Boss Crate of Chandy's: the item-builder's), so Talk has him say a line, as Rolling Dough's.
  chandy: { home: "chandy", boss: "Chandy", crate: null, says: ["Crates come in on the next boat. Gators don't rush.", "Watch your step. Some of these logs bite.", "Chandy? He's out there. You won't see him till he wants you to."], kid: "swampkeeper", at: [9.5, 2.3], tall: 40, keeper: [{ c: 9, r: 2 }, { c: 10, r: 2 }], prizes: [], roof: "sky", chatTone: "day", scene: () => chunk(import("./chandy-water.ts")).then((m) => m.chandyWaterFx) },
  // Birdie's Station (Nov 23; an admin's town only while he's in the game for admins first): its lobby, the bartender pigeon behind the
  // U-shaped bar (his own sidekick drawing) its Shopkeeper, drawn at his art's size, just behind the bar's front run as the art's notes
  // have him (shops/birdie-art.ts: his scoop dips in the vat beside him and pours into a feeder on the counter). He has no name:
  // "Shopkeeper". You talk to him from the floor past the run's stools (`talkAt`). (His place, size and squares are the art's, written
  // here so the town needn't load the room: test/shop-birdie.test.ts checks them against shops/birdie-art.ts.) Since Nov 23 he sells
  // Birdie's Boss Crate, his Train first in it (his ride): Talk opens it, as every Shopkeeper's. (His lobby's art has no crate of its own on
  // the bar: the card shows the Crates tab's, ShopRoom.tsx CardCrate.) His lines from before his crate are kept, unused while Talk opens
  // it (`says`: a shop with no crate's). A bright station lobby under a white ceiling: the day tone.
  birdie: {
    home: "birdie", boss: "Birdie", crate: "Birdie's Boss Crate", says: ["Seed's fresh. Scooped it myself.", "Next train's on the board. Grab a stool till then.", "Birdie? Never late. Not once."], kid: "birdiebartender", at: [257 / 37 - 0.5, 134 / 37 - 0.5], tall: 55, keeper: [{ c: 6, r: 3 }, { c: 7, r: 3 }], talkAt: [{ c: 6, r: 6 }, { c: 7, r: 6 }], prizes: ["birdie-train"], roof: "store", chatTone: "day",
    // (Nov 26: the birds at the bar, who fly off when you come up to it: birdie-birds.ts.)
    // (And the split-flap board on its back wall, written by the game: birdie-flaps.ts.)
    scene: (host) => Promise.all([chunk(import("./birdie-birds.ts")), chunk(import("./birdie-flaps.ts"))]).then(([m, f]) => {
        // (The birds made as the room loads, as before; the board's part from the room as it starts.)
        const birds = m.birdieFx(host.youAt);
        return (R) => ({ ...birds, ...f.birdieFlapsFx(R) });
      }),
  },
  // Bramble's Honey Tree (Dec 28; an admin's town only while he's in the game for admins first): the bee in the bow tie behind the counter's
  // middle, on a step so it shows over it, drawn at its art's size. It has no name: "Shopkeeper". Roots overhead (the burrow's roof); a warm, lit room: the day tone.
  bramble: { home: "bramble", boss: "Bramble", crate: "Bramble's Boss Crate", kid: "bramblebee", at: [7.5, 2.4], tall: 62, lift: 14, keeper: [{ c: 7, r: 2 }, { c: 8, r: 2 }], prizes: ["honey-wand", "unicycle"], roof: "burrow", chatTone: "day" },
  // The Battle Tower's lobby (Nov 19): its clerk, a penguin bellhop (nobody's kid), behind the counter at the back left, drawn at his art's
  // size (57 px: his face and bow tie clear the 30 px counter). His tag and card say "Clerk"; his card starts or continues your climb
  // (town/TowerDesk.tsx, the only way in: Eric, Nov 19). No crate. Its theme: the tower's own (`tower`, its home's: Nov 19), as in its floor
  // room and a floor's battle. A bright lobby under a white
  // ceiling: the day tone.
  // His card opens only from the floor right in front of his counter (Eric, Nov 21: "only ... if you click like right in front of the
  // clerk, or if you click on the penguin guy ... but not anywhere else on this floor"): `talkAt`, row 4 under the counter's three squares,
  // the counter's whole front (every other Shopkeeper's is under his own two columns: room.ts frontOf, Nov 21). A tap on him or the
  // counter walks you there.
  // The seal (Dec 5, Eric: "another shopkeeper who is on the other side ... he has his little shop there, and then it should say shop
  // above it"): the clerk's mirror across the lobby, behind his own counter at the back right, his "Shop" tag; his card is his shop's page
  // (town/TowerShop.tsx), his lines in its bubble. You talk to him from the three squares under his counter.
  tower: {
    home: "tower",
    boss: "Battle Tower",
    called: "town.clerk",
    crate: null,
    kid: "towerclerk",
    at: [2.5, 2.4],
    tall: 57,
    keeper: [{ c: 2, r: 2 }, { c: 3, r: 2 }],
    talkAt: [{ c: 1, r: 4 }, { c: 2, r: 4 }, { c: 3, r: 4 }],
    tapOnly: true,
    returnPoint: true,
    aside: {
      called: "town.shop",
      at: [6.5, 2.7],
      keeper: [{ c: 6, r: 2 }, { c: 7, r: 2 }],
      talk: ["shop-counter", "shop-shelf"],
      talkAt: [{ c: 6, r: 4 }, { c: 7, r: 4 }, { c: 8, r: 4 }],
      // (His lines for a stocked shop, Dec 7: Eric, "He says he's stocking the shelves. Come back soon. But there's clearly stuff on the
      // shelves." The counter is never empty (three items unlock from the start), so no line says to come back. Outside a climb (Dec 8) he
      // says town/seal-lines.ts SEAL_CLOSED instead, and the page shows no shelves.)
      says: ["Fresh stock on the shelves today. Take your time and look around.", "Everything here has been up the tower at least once. Most of it came back.", "The clerk sends you up, and I make sure you're ready for it. What can I get you?"],
    },
    prizes: [],
    roof: "store",
    chatTone: "day",
    // (Its "Best floors" board, your best on it, and the clerk's lines as a climb ends: tower-scene.ts. Its cards: the clerk's desk, the
    // seal's shop, the elevator's Go up.)
    scene: (host) => chunk(import("./tower-scene.ts")).then((m) => m.towerLobbyFx(host.tower.best, host.tower.clerk)),
    cards: () => chunk(import("../tower-cards.tsx")).then((m) => m.TOWER_LOBBY_CARDS),
  },
  zebra: { home: "zebra", boss: "Don Dough", crate: null, says: ZEBRA_BACK_LINES, kid: "zebrakeeper", at: [12.5, 7.3], tall: 73, flip: true, keeper: [{ c: 12, r: 7 }, { c: 13, r: 7 }], prizes: [], roof: "bakery", chatTone: "day", scene: () => chunk(import("./zebra-people.ts")).then((m) => m.zebraPeopleFx("front")) },
};

/**
 * The homes' second rooms (Nov 11: Rolling Dough's back room, through the door at the front room's back left). Don Dough sits in his
 * wingback at the head of the table; you talk to him from its foot (the art's challenge mark, facing him across it), or by tapping him
 * or the table. A dim room: the night tone.
 */
export const BACK_ROOMS: Readonly<Partial<Record<HomeId, ShopDef>>> = {
  zebra: {
    home: "zebra",
    part: "back",
    boss: "Don Dough",
    name: "Don Dough",
    crate: null,
    kid: "zebrakeeper",
    hideKid: true,
    at: [4.3, 6.82],
    keeper: [{ c: 4, r: 7 }],
    talk: ["table", "armchair", "bench"],
    talkAt: [{ c: 8, r: 6 }, { c: 8, r: 7 }],
    prizes: [],
    roof: "backroom",
    chatTone: "night",
    // (Don Dough and his crew at the table, the chatter, his talk beat, the walk-out: zebra-people.ts.)
    scene: () => chunk(import("./zebra-people.ts")).then((m) => m.zebraPeopleFx("back")),
  },
};
/** The Hidden Boss's name: core's one string (his real one never appears anywhere). */
const RECLUSE_NAME: string = BOSS_ROSTER.find((b) => b.id === "recluse")!.name;
/**
 * The Hidden Boss's walk-up (Nov 13, the brief's three rooms; docs/decisions/2026-11-13-hidden-boss-building.md). The hall (its front,
 * from the town): two flats' doors you can't open (and one on the landing) (a short line on its card), the stairs up. The landing: the next flight up, the stairs
 * down. The top floor: his room (the child playing his 1956 game on the floor: shops/recluse-scene.ts), his theme playing; his card's
 * Challenge greyed, "Coming soon" (the room's challenge, the four players and the summoning are the next job: server). None of them has a
 * Shopkeeper (`hideKid`; `kid` only names a sheet the loader wants).
 */
const RECLUSE_HALL: ShopDef = {
  home: "recluse",
  boss: RECLUSE_NAME,
  called: "town.flatDoor",
  crate: null,
  kid: "zebrakeeper",
  hideKid: true,
  at: [0, 0],
  keeper: [],
  talk: ["flat-door"],
  // (In front of each flat's door, 1A's and 1B's in the back wall: shops/recluse-stairs-art.ts RECLUSE_HALL_TALK.)
  talkAt: [{ c: 1, r: 1 }, { c: 3, r: 1 }],
  talkNear: true,
  locked: ["town.noAnswer", "town.radio", "town.locked", "town.shuffles"],
  prizes: [],
  roof: "lodge",
  chatTone: "night",
  music: null,
  // (The hall's and the landing's side walls, one surface each: recluse-stairs-scene.ts.)
  scene: () => chunk(import("./recluse-stairs-scene.ts")).then((m) => m.RECLUSE_STAIRS_FX),
};
export const RECLUSE_ROOMS: Readonly<Record<"front" | "landing" | "top", ShopDef>> = {
  front: RECLUSE_HALL,
  landing: { ...RECLUSE_HALL, part: "landing", talkAt: [{ c: 1, r: 1 }] },
  top: {
    home: "recluse",
    part: "top",
    boss: RECLUSE_NAME,
    name: RECLUSE_NAME,
    crate: null,
    kid: "zebrakeeper",
    hideKid: true,
    at: [0, 0],
    // (He's on the rug with his board: a tap on it walks you round to its front. Its 3 x 3 squares, nobody walks on: recluse-art.ts
    // SHOP_RECLUSE_STANDING.)
    keeper: [3, 4, 5].flatMap((r) => [3, 4, 5].map((c) => ({ c, r }))),
    talkAt: [{ c: 3, r: 6 }, { c: 4, r: 6 }, { c: 5, r: 6 }],
    prizes: [],
    roof: "lodge",
    chatTone: "day",
    music: "recluse-house",
    // (His room's walls and the child at his game, on the clock, so his game is where it is whenever you come up; the others in the room
    // and you, for the summoning: recluse-scene.ts. The town's screen keeps the scene, to start the summoning.)
    scene: (host) =>
      chunk(import("./recluse-scene.ts")).then((m) => {
        const me = account().profile?.user.id ?? "you";
        const sc = m.recluseScene(Date.now() - performance.now(), true, {
          live: true,
          people: host.hidden.people,
          you: () => {
            const p = host.youAt();
            return p ? { id: me, c: p.c, r: p.r } : null;
          },
        });
        host.hidden.keep(sc);
        return sc.fx;
      }),
    // (His card's own challenge and the room's count: HiddenRoom.tsx.)
    cards: () => chunk(import("../hidden-cards.tsx")).then((m) => m.HIDDEN_ROOM_CARDS),
  },
};
/**
 * A boss met inside his home can be fought (Don Dough, Nov 11): his boss is in the game (core's roster, with his character and powers;
 * in the game for admins first, so his home is in an admin's town only). Until his boss lands (another helper's round), his card's
 * Challenge stays greyed, "Coming soon", and the talk beat still plays. (The Hidden Boss's room has its own card since Nov 13: the
 * room's challenge of four, HiddenRoom.tsx, never this path.)
 */
export const canChallengeInside = (id: RoomId): boolean => id !== "recluse" && id !== "shop" && BOSS_ROSTER.some((b) => b.id === id && adminPlayable(b));
/** A home's room: its front (the shop, from the town), its back room, or a floor of the walk-up. */
/**
 * The Battle Tower's floor room (PR 11b, Nov 19), up the lobby's elevator: the same room every floor (its number on its walls), nobody's
 * shop (`hideKid`; `kid` only names a sheet the loader wants). Its doors: the elevator (`top`, up to the next floor once one's won) and the
 * way down to the lobby (`front`). Loaded by floor: ShopRoom.tsx loadTowerFloor. Its theme: the tower's (its home's, Nov 19), carried on
 * from the lobby with no restart.
 */
export const TOWER_FLOOR: ShopDef = {
  home: "tower",
  part: "top",
  boss: "Battle Tower",
  name: "Battle Tower",
  crate: null,
  kid: "towerclerk",
  hideKid: true,
  at: [0, 0],
  keeper: [],
  prizes: [],
  roof: "store",
  chatTone: "day",
  // (Back is down to the lobby.)
  back: "front",
  // (Its walk-in, its bosses and its board, by the floor's script the town's screen keeps: tower-floor-scene.ts. Its cards: the
  // elevator's and the way down's buttons, the run's lives.)
  scene: (host) => chunk(import("./tower-floor-scene.ts")).then((m) => m.towerFloorFx(host.tower.floor()!)),
  cards: () => chunk(import("../tower-cards.tsx")).then((m) => m.TOWER_FLOOR_CARDS),
};

/**
 * The town shop's room (Dec 12; the mockup Eric approved Nov 28, "there's no questions"): through the shop's door on Colosseum Row, the
 * board keeper, a little fuzzy polar bear (Eric, Dec 12), behind his counter at the back, drawn at his art's size (his face, eyeshade
 * and apron's bib clear the 32 px counter). His tag and card say "Boards"; his card is his list of boards (town/BoardKeeper.tsx), opened
 * as you come up to his counter, as every shop's. No crate, no boss: the town's own music plays on inside. A bright shop: the day tone.
 */
export const TOWN_SHOP: ShopDef = {
  home: "shop",
  title: "Shop",
  boss: "the town",
  called: "town.boards",
  crate: null,
  music: null,
  kid: "pawnkeeper",
  at: [4.5, 2.5],
  tall: 46,
  keeper: [{ c: 4, r: 2 }, { c: 5, r: 2 }],
  talkAt: [{ c: 3, r: 4 }, { c: 4, r: 4 }, { c: 5, r: 4 }, { c: 6, r: 4 }],
  // (Dec 17: the blacksmith walrus at his forge in the back right corner; his card is his window, scoresheets/Forge.tsx. His
  // lines are in character.)
  aside: {
    called: "town.forge",
    at: [7.35, 2.55],
    keeper: [{ c: 7, r: 2 }, { c: 8, r: 2 }],
    talk: ["forge"],
    // (A tap stops you a square short of him, Dec 30: right under him, your pawn hid him while his window was open.)
    talkAt: [{ c: 7, r: 4 }, { c: 8, r: 4 }, { c: 7, r: 3 }, { c: 8, r: 3 }],
    work: (away) => smithTap(1 - away / 7),
    says: ["Bring me something good and I'll put my mark on it.", "The fire's hot. What are we etching today?", "Every etching keeps count, and it never forgets."],
  },
  prizes: [],
  roof: "store",
  chatTone: "day",
  // (Its side walls, the two shoppers and the items on the plinths and tables: pawnshop-scene.ts. Its card: the keeper's list.)
  scene: () => chunk(import("./pawnshop-scene.ts")).then((m) => m.pawnShopFx()),
  cards: () => chunk(import("../board-cards.tsx")).then((m) => m.BOARD_SHOP_CARDS),
};

export const roomDef = (id: RoomId, part: RoomPart = "front"): ShopDef | null =>
  (id === "shop" ? (part === "front" ? TOWN_SHOP : null) : id === "recluse" && part !== "back" ? RECLUSE_ROOMS[part] : id === "tower" && part === "top" ? TOWER_FLOOR : part === "back" ? BACK_ROOMS[id] : part === "front" ? SHOPS[id] : null) ?? null;

/** The theme a room plays as it shows (themes.json): its own (`music`), or its home's; null: none. */
export const roomTheme = (def: ShopDef): string | null => (def.music === undefined ? def.home : def.music);
/**
 * Whether a home's rooms play their own theme as you walk in: every home with ROOM_BOSS_MUSIC on; with it off (Eric, Nov 23: "walking
 * into a building no longer triggers the boss's music") only ROOM_OWN_MUSIC's (the Battle Tower, Eric, Nov 28).
 */
export const roomMusicOn = (id: RoomId): boolean => id !== "shop" && (ROOM_BOSS_MUSIC || ROOM_OWN_MUSIC.includes(id));
/** The theme a room plays as it shows (Town.tsx): its own (roomTheme) where roomMusicOn; otherwise none, so the town's carries on inside. */
export const roomMusicFor = (def: ShopDef): string | null => (roomMusicOn(def.home) ? roomTheme(def) : null);
/** The theme to load as you go in at a home's door (its rooms' theme: the walk-up's is its top floor's, his room's). */
export const homeTheme = (id: RoomId): string => (id === "recluse" ? RECLUSE_ROOMS.top.music! : id);
/** The shop inside a home, or null: every other home has no "Go in" yet. */
export const shopOf = (id: HomeId): ShopDef | null => roomDef(id);
/** Whether a building is the town's return point (`ShopDef.returnPoint`): the only kind the town opens straight into (town/spot.ts). */
export const isReturnPoint = (home: string): boolean => !!SHOPS[home as HomeId]?.returnPoint;

/** What a room's keeper is called, on his card and his tag. */
export const keeperName = (s: ShopDef): string => (s.called ? t(s.called) : (s.name ?? t("town.shopkeeper")));

/** "3 Babur tokens" / "1 crate key". */
const tokens = (s: ShopDef, n: number) => t("town.bossTokens", { n, boss: s.boss });
const keys = (n: number) => t("town.crateKeys", { n });

/** The crate's two prices, as its buttons say them: all tokens, or a token and a crate key. */
export type CrateWay = "tokens" | "key";
export const wayText = (s: ShopDef, way: CrateWay): string => {
  const p = BOSS_CRATE_PRICE;
  return way === "tokens" ? tokens(s, p.tokens) : t("town.tokensAndKeys", { tokens: tokens(s, p.withKey.tokens), keys: keys(p.withKey.keys) });
};
/** The price line: "3 Babur tokens, or 1 Babur token + 1 crate key". */
export const priceLine = (s: ShopDef): string => t("town.priceEither", { tokens: wayText(s, "tokens"), both: wayText(s, "key") });

/** What you hold of what the crate costs. */
export interface Holdings {
  tokens: number;
  keys: number;
}
/** "You have 0 Babur tokens and 0 crate keys." */
export const holdLine = (s: ShopDef, h: Holdings): string => t("town.youHold", { tokens: tokens(s, h.tokens), keys: keys(h.keys) });

/** A prize's row: its name, and its tier and slot: every boss crate's own prize is a Mythic ride (shop-words.test.ts). */
export const prizeRows = (s: ShopDef): { id: string; name: string; kind: string; color: string }[] =>
  s.prizes.map((id) => {
    const d = itemDef(id)!;
    const tier = tierInfo(d.tier);
    return { id, name: d.name, kind: t("town.mythicRide"), color: tier.color };
  });
/** The rest of a boss crate's prizes, in a line under its ride: "+ 24 Beta Crate items, Common to Epic". */
export const poolLine = (): string => t("town.poolLine", { n: BOSS_CRATE_POOL.length });

/** What you hold of a boss's tokens and of crate keys: your locker's, as the server last said. */
export const bossHoldings = (boss: RoomId): Holdings => tokenCount(boss);

/** You hold enough to buy the crate that way (its button is greyed otherwise; the server checks again). */
export const canAfford = (h: Holdings, way: CrateWay): boolean => {
  const p = way === "tokens" ? { tokens: BOSS_CRATE_PRICE.tokens, keys: 0 } : BOSS_CRATE_PRICE.withKey;
  return h.tokens >= p.tokens && h.keys >= p.keys;
};

/** What a buy came to: done, or why not (shown under the buttons); done, the crate bought (its pop-up: Open now, Later). */
export interface BuyResult {
  ok: boolean;
  message: string;
  crate?: BossCrateDef;
}
/** A buy's answer (Eric, Nov 2: "it says when you buy it it's in your inventory"): "Babur's Boss Crate is in your inventory." */
export const inInventoryLine = (crate: string) => t("town.inInventory", { crate });
/** The pop-up after a buy (Eric, Nov 12: "another pop-up that says that you bought it"): "You got Boingo's Boss Crate!" */
export const gotLine = (crate: string) => t("town.gotCrate", { crate });
/**
 * Buys a boss's crate one of its two ways. Every buy button goes through here, and only here: the server takes the price (the
 * tokens, and the key) and puts the crate in your inventory, unopened, in one transaction (server/boss-tokens.ts), or says why not.
 */
export async function buyBossCrate(boss: RoomId, way: CrateWay): Promise<BuyResult> {
  const crate = boss === "shop" ? null : bossCrateOf(boss);
  if (!crate) return { ok: false, message: t("town.notSold") };
  try {
    await buyBossCrateOnServer(crate.id, way);
    return { ok: true, message: inInventoryLine(crate.name), crate };
  } catch (e) {
    return { ok: false, message: e instanceof Error ? e.message : t("town.wentWrong") };
  }
}
