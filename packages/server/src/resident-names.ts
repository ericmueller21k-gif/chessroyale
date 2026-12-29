import type { Rng } from "@chessroyale/core";
import { holdsListed } from "./text-filter.ts";

/**
 * Practice players' names (residents.ts `residentRoster`) when the database has none to take: ordinary whole words with a number or another
 * word, made at random on the server. No given names or surnames on purpose, so a name is never a real person's. The caller checks each
 * one with the name filter.
 */

const WORDS = (
  "acorn alley anchor anvil apple apron arcade arctic arrow atlas atom attic avocado axle badger bagel bakery balcony bamboo " +
  "bandit banjo barley barrel basket beacon beetle berry bicycle bison biscuit blanket blizzard blueberry boat " +
  "bonfire boulder breeze brick bridge broccoli bronze brook bubble bucket buffalo bumble burrito butter button cabin cactus camel camera campfire " +
  "candle canoe canyon captain caramel caravan cargo carpet carrot cashew cedar cello chalk cherry chestnut chili chimney cider cinnamon " +
  "citrus clam cobalt cobra coffee comet concrete cookie copper corner cosmic cotton cougar cowboy coyote " +
  "crab cranberry crane crater crayon cricket crimson crow cupcake curry cyclone dancer dapper desert diesel dinosaur dolphin domino " +
  "donut dragon drift drizzle drum dumpling eagle early echo eclipse elk espresso evening falcon " +
  "feather ferret fiddle firefly flame flamingo flannel flash fluffy focus foggy forest fossil fountain foxy freckle frosty fudge funky " +
  "galaxy garden garlic gazelle gecko gentle giant giraffe glacier glitter goblin golden goose gopher granite gravel " +
  "gravity grizzly groovy grumpy guitar hammer hammock hamster happy harbor hazy hedgehog helmet heron hidden highway hiker hollow " +
  "horizon hornet hungry hurricane iceberg icicle iguana inkwell island jacket jaguar jelly jester jigsaw jolly " +
  "jumper jupiter kayak kettle kingdom kitchen kite kiwi koala ladder lagoon lantern lazy leaf lemon lemur lentil leopard " +
  "library lightning lime lizard llama lobster locket lonely lotus lucky lumber lunar magenta magnet mango maple marble marmot " +
  "maroon marsh mellow meteor mighty minnow minty mirror misty mitten mocha monsoon moose morning mosaic " +
  "moss mountain muffin museum mushroom mustard mystic nacho nebula nectar needle neon nickel nimble noodle north notebook nutmeg oak oatmeal " +
  "ocean octopus omelet onion orange orbit orchard origami osprey otter outlaw oyster paddle panda pancake panther papaya paper parade " +
  "parrot patio peach peanut pebble pelican pencil penguin pepper phantom piano pickle pigeon pilot pine pioneer pirate pistachio pizza " +
  "planet plaza plum pocket polar pond popcorn porcupine potato powder prairie pretzel puddle pudding puffin pumpkin purple puzzle quail " +
  "quartz quick quiet quilt rabbit radio radish rainy rally ramen ranger raptor ravioli reef rhino ribbon " +
  "riddle rider roadie rocket rubble rugby rumble runner rustic saddle sailor salmon salty sandal " +
  "saturn sauce scooter sesame shadow shark shiny shovel silent silver sketch skipper sleepy sleet slipper " +
  "sloth smoky snail sneaky snowy soccer socket solar sonic south spark sparrow speedy spider spinach spiral spooky spruce squid squirrel " +
  "stable static steady steam steel stone storm strawberry stream sugar summit sunset surfer swamp swan swift syrup taco tango tangerine " +
  "teacup tempo temple tender tennis thimble thistle thunder ticket tidal timber tiny toast toffee tomato tornado tortoise toucan tractor " +
  "trail treasure trombone trophy tropic trout truffle trumpet tundra tunnel turbo turnip turtle twilight twister ultra umbrella " +
  "urban valley vapor velvet viking village vinyl violin vivid volcano voyage waffle wagon walnut walrus wander warm wasabi water weasel whale " +
  "wheat whisker wicked wild window winter wizard wolf wombat wonder wooden yeti yogurt zebra zen zesty zigzag zipper " +
  "bishop rook pawn gambit checkmate endgame opening castle tactic skewer blitz"
).split(" ");

/** What people put before or after a word. */
const BEFORE = "the mr its just not big little old my such only super so no".split(" ");
const AFTER = "chess king fan time life man plays club".split(" ");

const LONGEST = 16;
const pick = <T>(rng: Rng, from: readonly T[]): T => from[Math.min(from.length - 1, Math.floor(rng() * from.length))]!;
const whole = (rng: Rng, min: number, max: number) => min + Math.floor(rng() * (max - min + 1));
const capital = (w: string) => w[0]!.toUpperCase() + w.slice(1);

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

/** Never, in a made name or a listed one: a word for what they are, or for the game's own parts; nor a number with a meaning of its own. */
export const NOT_THESE = /bot|resident|npc|fake|maia|stockfish|engine|auto|cpu|droid|cyber|dummy|test|guest|player|practice|admin|^ai|ai\d*$|69|88|420|666/i;

/** One name: 4 to 16 letters, digits and underscores, with nothing the filter lists read across its words (text-filter.ts). */
export function residentName(rng: Rng): string {
  const word = () => pick(rng, WORDS);
  const maybe = (chance: number) => (rng() < chance ? number(rng) : "");
  for (;;) {
    const x = rng();
    let name: string;
    if (x < 0.28) name = written(rng, [word()]) + number(rng);
    else if (x < 0.5) name = written(rng, [word(), word()]);
    else if (x < 0.63) name = written(rng, [word(), word()]) + number(rng);
    else if (x < 0.83) name = written(rng, [pick(rng, BEFORE), word()]) + maybe(0.3);
    else name = written(rng, [word(), pick(rng, AFTER)]) + maybe(0.25);
    if (name.length >= 4 && name.length <= LONGEST && !NOT_THESE.test(name) && !holdsListed(name)) return name;
  }
}
