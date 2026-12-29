import type { Rng } from "@chessroyale/core";

/**
 * Practice players' names (residents.ts `residentRoster`): made on the server at random, once, and kept in the database, in the ways players
 * write their own: ordinary words with a number or something added, now and then an invented word or a few letters. No given names or
 * surnames on purpose, so a name is never a real person's. The caller checks each one with the name filter.
 */

const WORDS = (
  "acorn alley anchor anvil apple apron arcade arctic arrow atlas atom attic avocado axle badger bagel bakery balcony bamboo banana " +
  "bandit banjo barley barrel basket beacon beaver beetle berry bicycle bison biscuit blanket blizzard blueberry boat " +
  "bonfire boulder breeze brick bridge broccoli bronze brook bubble bucket buffalo bumble burrito butter button cabin cactus camel camera campfire " +
  "candle canoe canyon captain caramel caravan cargo carpet carrot cashew cedar cello chalk cherry chestnut chili chimney cider cinnamon " +
  "citrus clam cobalt cobra coconut coffee comet compass concrete cookie copper corner cosmic cotton cougar cowboy coyote " +
  "crab cranberry crane crater crayon cricket crimson crow cupcake curry cyclone dancer dapper desert diesel dinosaur dolphin domino " +
  "donut dragon drift drizzle drum dumpling eagle early echo eclipse elk espresso evening falcon " +
  "feather ferret fiddle firefly flame flamingo flannel flash fluffy focus foggy forest fossil fountain foxy freckle frosty fudge funky " +
  "galaxy garden garlic gazelle gecko gentle giant giraffe glacier glitter goblin golden goose gopher granite grape grassy gravel " +
  "gravity grizzly groovy grumpy guitar hammer hammock hamster happy harbor hazy hedgehog helmet heron hidden highway hiker hollow " +
  "horizon hornet hungry hurricane iceberg icicle iguana inkwell island jacket jaguar jelly jester jigsaw jolly " +
  "jumper jungle jupiter kayak kettle kingdom kitchen kite kiwi koala ladder lagoon lantern lazy leaf lemon lemur lentil leopard " +
  "library lightning lime lizard llama lobster locket lonely lotus lucky lumber lunar magenta magnet mango maple marble marmot " +
  "maroon marsh mellow melon meteor midnight mighty minnow minty mirror misty mitten mocha monkey monsoon moose morning mosaic " +
  "moss mountain muffin museum mushroom mustard mystic nacho nebula nectar needle neon nickel nimble noodle north notebook nutmeg oak oatmeal " +
  "ocean octopus omelet onion orange orbit orchard origami osprey otter outlaw oyster paddle panda pancake panther papaya paper parade " +
  "parrot patio peach peanut pebble pelican pencil penguin pepper phantom piano pickle pigeon pilot pine pioneer pirate pistachio pizza " +
  "planet plaza plum pocket polar pond popcorn porcupine potato powder prairie pretzel puddle pudding puffin pumpkin purple puzzle quail " +
  "quartz quick quiet quilt rabbit raccoon radio radish rainy rally ramen ranger raptor ravioli reef rhino ribbon " +
  "riddle rider roadie rocket rubble rugby rumble runner rustic saddle sailor salmon salty sandal " +
  "saturn sauce scooter sesame shadow shark shiny shovel silent silver sketch skipper sleepy sleet slipper " +
  "sloth smoky snail sneaky snowy soccer socket solar sonic south spark sparrow speedy spice spider spinach spiral spooky spruce squid squirrel " +
  "stable static steady steam steel stone storm strawberry stream sugar summit sunset surfer swamp swan swift syrup taco tango tangerine " +
  "teacup tempo temple tender tennis thimble thistle thunder ticket tidal timber tiny toast toffee tomato tornado tortoise toucan tractor " +
  "trail treasure trombone trophy tropic trout truffle trumpet tundra tunnel turbo turnip turtle twilight twister ultra umbrella " +
  "urban valley vapor velvet viking village vinyl violin vivid volcano voyage waffle wagon walnut walrus wander warm wasabi water weasel whale " +
  "wheat whisker wicked wild window winter wizard wolf wombat wonder wooden yellow yeti yogurt zebra zen zesty zigzag zipper " +
  "bishop knight rook pawn gambit checkmate endgame opening castle tactic fork skewer blitz"
).split(" ");

/** What people put before or after a word. */
const BEFORE = "the mr its just not big lil old one my such only super mega so no".split(" ");
const AFTER = "chess xd gg lol ish er zz king fan time life man yo plays club 4life _ __ x".split(" ");
/** An invented word's letters: it ends as no given name does. */
const STARTS = "b d f g h j k l m p r s t v w y z br dr fl gr kr sk sn tr".split(" ");
const MIDS = "b d f g k l m n p r s t v x z".split(" ");
const VOWELS = "a e i o u".split(" ");
const ENDS = "x k p g zz ft nk mp sk bble ggle xy".split(" ");

const LONGEST = 16;
const pick = <T>(rng: Rng, from: readonly T[]): T => from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
const whole = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const capital = (w: string) => w[0]!.toUpperCase() + w.slice(1);

/** An invented word of two or three syllables, six letters or more. */
function invented(rng: Rng): string {
  for (;;) {
    const w = pick(rng, STARTS) + pick(rng, VOWELS) + pick(rng, MIDS) + pick(rng, VOWELS) + (rng() < 0.3 ? pick(rng, MIDS) + pick(rng, VOWELS) : "") + pick(rng, ENDS);
    if (w.length >= 6 && w.length <= 10) return w;
  }
}

/** A number as players add one: most often two digits. */
const number = (rng: Rng): string => {
  const x = rng();
  return String(x < 0.2 ? whole(rng, 1, 9) : x < 0.65 ? whole(rng, 10, 99) : x < 0.85 ? whole(rng, 100, 999) : whole(rng, 1000, 9999));
};

/** A word or two of a name, put together as players write them: run together, CamelCase or with an underscore. */
function written(rng: Rng, words: readonly string[]): string {
  const x = rng();
  if (x < 0.55) return words.join("");
  if (x < 0.8) return words.map(capital).join("");
  if (x < 0.9) return capital(words.join(""));
  return words.join("_");
}

/** Never a word for what they are, or for the game's own parts. */
const NOT_THESE = /bot|resident|npc|fake|maia|stockfish|engine|auto|cpu|droid|cyber|dummy|test|guest|player|practice|admin|^ai|ai\d*$/i;

/** One name: 4 to 16 letters, digits and underscores. */
export function residentName(rng: Rng): string {
  const word = () => pick(rng, WORDS);
  const maybe = (chance: number) => (rng() < chance ? number(rng) : "");
  for (;;) {
    const x = rng();
    let name: string;
    if (x < 0.22) name = written(rng, [word()]) + number(rng);
    else if (x < 0.4) name = written(rng, [word(), word()]);
    else if (x < 0.5) name = written(rng, [word(), word()]) + number(rng);
    else if (x < 0.64) name = written(rng, [pick(rng, BEFORE), word()]) + maybe(0.25);
    else if (x < 0.77) name = written(rng, [word()]) + pick(rng, AFTER) + maybe(0.15);
    // (A word with its last letter held down, or a z for its s.)
    else if (x < 0.85) name = written(rng, [word()]).replace(/(.)$/, rng() < 0.6 ? "$1$1$1" : "$1z") + maybe(0.3);
    else if (x < 0.94) name = written(rng, [invented(rng)]) + maybe(0.4);
    // (No vowels: letters that spell nothing.)
    else name = Array.from({ length: whole(rng, 2, 4) }, () => pick(rng, [..."bcdfghjklmnpqrstvwxz"])).join("") + (rng() < 0.3 ? "_" : "") + whole(rng, 10, 9999);
    if (name.length >= 4 && name.length <= LONGEST && !NOT_THESE.test(name)) return name;
  }
}
