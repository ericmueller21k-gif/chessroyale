import type { Rng } from "@chessroyale/core";

/**
 * Practice players' names (residents.ts `residentRoster`): made on the server at random, once, and kept in the database. A name is one or
 * two ordinary words, an invented word or a few letters, with or without a number, in the ways players write their own. No given names and
 * nobody's surname on purpose, so a name is never a real person's. The caller checks each one with the name filter.
 */

const WORDS = (
  "acorn alley anchor anvil apple apron arcade arctic arrow atlas atom attic avocado axle badger bagel bakery balcony bamboo banana " +
  "bandit banjo barley barrel basket battery beacon beaver beetle berry bicycle bison biscuit blanket blizzard blueberry boat " +
  "bonfire boulder breeze brick bridge broccoli bronze brook bubble bucket buffalo bumble burrito butter button cabin cactus camel camera campfire " +
  "candle canoe canyon captain caramel caravan cargo carpet carrot cashew cedar cello chalk cherry chestnut chili chimney cider cinnamon " +
  "circuit citrus clam cobalt cobra coconut coffee comet compass concrete cookie copper corner cosmic cotton cougar cowboy coyote " +
  "crab cranberry crane crater crayon cricket crimson crow cupcake curry cyclone dancer dapper desert diesel dinosaur dolphin domino " +
  "donut dragon drift drizzle drum dumpling eagle early echo eclipse electric elk engineer espresso evening falcon " +
  "feather ferret fiddle firefly flame flamingo flannel flash fluffy focus foggy forest fossil fountain foxy freckle frosty fudge funky " +
  "galaxy garden garlic gazelle gecko gentle giant giraffe glacier glitter goblin golden goose gopher granite grape grassy gravel " +
  "gravity grizzly groovy grumpy guitar hammer hammock hamster happy harbor hazy hedgehog helmet heron hidden highway hiker hollow " +
  "horizon hornet hungry hurricane hyper iceberg icicle iguana inkwell island jacket jaguar jelly jester jigsaw jolly " +
  "jumper jungle jupiter kayak kernel kettle kingdom kitchen kite kiwi koala ladder lagoon lantern laser lazy leaf lemon lemur lentil leopard " +
  "library lightning lime lizard llama lobster locket logic lonely lotus lucky lumber lunar machine magenta magnet mango maple marble marmot " +
  "maroon marsh mellow melon meteor midnight mighty minnow minty mirror misty mitten mocha monkey monsoon moose morning mosaic " +
  "moss mountain muffin museum mushroom mustard mystic nacho nebula nectar needle neon nickel nimble noodle north notebook nutmeg oak oatmeal " +
  "ocean octopus omelet onion orange orbit orchard origami osprey otter outlaw oyster paddle panda pancake panther papaya paper parade " +
  "parrot patio peach peanut pebble pelican pencil penguin pepper phantom piano pickle pigeon pilot pine pioneer pirate pistachio pixel pizza " +
  "planet plaza plum pocket polar pond popcorn porcupine potato powder prairie pretzel puddle pudding puffin pumpkin purple puzzle quail " +
  "quantum quartz quick quiet quilt rabbit raccoon radar radio radish rainy rally ramen ranger raptor ravioli reef rhino ribbon " +
  "riddle rider roadie rocket rubble rugby rumble runner rustic saddle sailor salmon salty sandal " +
  "satellite saturn sauce scooter sesame shadow shark shiny shovel silent silver sketch skipper sleepy sleet slipper " +
  "sloth smoky snail sneaky snowy soccer socket solar sonic south spark sparrow speedy spice spider spinach spiral spooky spruce squid squirrel " +
  "stable static steady steam steel stone storm strawberry stream sugar summit sunset surfer swamp swan swift syrup taco tango tangerine " +
  "teacup tempo temple tender tennis thimble thistle thunder ticket tidal timber tiny toast toffee tomato tornado tortoise toucan tractor " +
  "trail treasure trombone trophy tropic trout truffle trumpet tundra tunnel turbo turnip turtle twilight twister ultra umbrella " +
  "urban valley vapor velvet viking village vinyl violin vivid volcano voyage waffle wagon walnut walrus wander warm wasabi water weasel whale " +
  "wheat whisker wicked wild window winter wizard wolf wombat wonder wooden yellow yeti yogurt zebra zen zesty zigzag zipper " +
  "bishop knight rook pawn gambit checkmate endgame opening castle tactic fork skewer blitz"
).split(" ");

const STARTS = "b br c ch d dr f fl g gr h j k kr l m n p pl qu r s sh sk st t tr v w x y z".split(" ");
const MIDS = "b bl d dr f g k l ld lv m mb n nd nk p r rd rk rn s sk t v x z".split(" ");
const VOWELS = "a a e e i i o o u ai ee ou y".split(" ");
const ENDS = "n r x k l s th sh ck d m z rn sk lt".split(" ");

const LONGEST = 16;
const pick = <T>(rng: Rng, from: readonly T[]): T => from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
const whole = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const capital = (w: string) => w[0]!.toUpperCase() + w.slice(1);

/** An invented word of three syllables or more, at least seven letters: long enough that it isn't by chance a name somebody has. */
function invented(rng: Rng): string {
  for (;;) {
    const w = pick(rng, STARTS) + pick(rng, VOWELS) + pick(rng, MIDS) + pick(rng, VOWELS) + pick(rng, MIDS) + pick(rng, VOWELS) + (rng() < 0.5 ? pick(rng, ENDS) : "");
    if (w.length >= 7 && w.length <= 11) return w;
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
const NOT_THESE = /bot|resident|npc|fake|maia|stockfish/i;

/** One name: 4 to 16 letters, digits and underscores. */
export function residentName(rng: Rng): string {
  for (;;) {
    const x = rng();
    let name: string;
    if (x < 0.22) name = written(rng, [pick(rng, WORDS)]) + number(rng);
    else if (x < 0.42) name = written(rng, [pick(rng, WORDS), pick(rng, WORDS)]);
    else if (x < 0.57) name = written(rng, [pick(rng, WORDS), pick(rng, WORDS)]) + number(rng);
    else if (x < 0.74) name = written(rng, [invented(rng)]);
    else if (x < 0.86) name = written(rng, [invented(rng)]) + number(rng);
    else if (x < 0.94) name = written(rng, [pick(rng, WORDS), invented(rng)]);
    else name = Array.from({ length: whole(rng, 2, 4) }, () => pick(rng, [..."abcdefghijklmnoprstuvwxyz"])).join("") + (rng() < 0.3 ? "_" : "") + whole(rng, 10, 9999);
    if (name.length >= 4 && name.length <= LONGEST && !NOT_THESE.test(name)) return name;
  }
}
