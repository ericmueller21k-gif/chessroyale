/**
 * The 22 champions as the screens need them: whose drawing, his name, his cost, and what his passive and his ult do in one sentence each. A
 * stand-in shaped as notes/rush/champions.md says, until the rules' own table is here (claude/rush-champs).
 */
export interface Champ {
  /** The boss's id: his drawing (`BOSS_ROSTER`). */
  id: string;
  name: string;
  /** The row's shorter word for him, where his name is too long for a tile. */
  tile?: string;
  /** 1 to 8, taken from the champion bar and from the meter. */
  cost: number;
  passive: { name: string; text: string };
  ult: { name: string; text: string };
}

const c = (id: string, name: string, cost: number, passive: [string, string], ult: [string, string], tile?: string): Champ => ({
  id,
  name,
  ...(tile ? { tile } : {}),
  cost,
  passive: { name: passive[0], text: passive[1] },
  ult: { name: ult[0], text: ult[1] },
});

export const CHAMPS: readonly Champ[] = [
  c("dash", "Dash", 1, ["Clock Slap", "Takes a little wind from the nearest piece."], ["Time Scramble", "Your pieces walk half again as fast for 4 seconds."]),
  c("hopper", "Chub & Chirp", 1, ["Leapfrog", "Hops onto the nearest piece and knocks it back a square."], ["Carrot Patch", "Drops 3 carrots, and a piece of yours that walks over one is fully wound."], "Chub"),
  c("gingerbread", "Ginger", 2, ["Snowball", "Freezes one piece for a second."], ["Blizzard", "Freezes every enemy piece in your half for 3 seconds."]),
  c("smudgy", "Smudgy", 2, ["Splat", "Slows one piece down."], ["Repaint", "The enemy piece nearest your edge becomes yours."]),
  c("grex", "Grex", 3, ["Sparkler", "Burns one piece a little."], ["Roman Candles", "Fires 5 shots up the files, and each bursts on the first piece it meets."]),
  c("clown", "Boingo", 3, ["Pie", "Sticks one piece in place for a second."], ["Funhouse", "Turns around every enemy piece on three files."]),
  c("timber", "Timber", 3, ["Bite", "Bites the piece next to him."], ["The Dam", "Lays logs across three files, and pieces have to break them to get by."]),
  c("gardener", "Puddles", 3, ["Seeds", "Plants a seed that grabs the first piece to step on it."], ["Watering", "His seeds bloom into three pawns of yours."]),
  c("bramble", "Bramble", 4, ["Bubble", "Lifts one piece and sets it down two squares back."], ["Honeycomb", "Puts down six sticky cells that hold whatever walks in."]),
  c("sawyer", "Sawyer", 4, ["Saw", "Cuts the piece next to him."], ["Board Saw", "Cuts across a rank for 4 seconds and hurts whatever crosses it."]),
  c("pig", "Wrangler", 4, ["Lasso", "Drags one piece back two squares."], ["Showdown", "Draws against the strongest enemy piece in your half and nearly always wins."]),
  c("moo", "Moo & Moon", 4, ["Moonbeam", "Stuns one piece."], ["Full Moon", "Sends down five moonbeams, one after another."], "Moo"),
  c("tiger", "Babur", 5, ["Balloon", "Sends a balloon that pops, or lands as a pawn or a knight of yours."], ["Hoops", "Drops two burning rings that hold and burn what's inside."]),
  c("zebra", "Don Dough", 5, ["Dough", "Drops dough that rises into a pawn unless it's squashed."], ["Gold Plate", "Your best piece can't be hurt or turned around for 6 seconds."], "Dough"),
  c("hollow", "Hollow", 5, ["Drain", "Drains wind from one piece."], ["Lights Out", "Every enemy piece loses a third of its wind."]),
  c("folio", "Folio", 5, ["Ink", "Marks one piece, which then takes double damage."], ["Crease", "Folds the board for 4 seconds, and no enemy piece can cross the fold."]),
  c("bigboy", "Big Boy", 6, ["Candy Block", "Puts a candy block in front of the piece nearest your edge."], ["The Candy Wall", "Builds a wall across all eight files that lasts 6 seconds or until it's broken."]),
  c("chandy", "Chandy", 6, ["Lock On", "Shoots a piece softly every second and shields yours as they cross."], ["Rapid Fire", "Fires a dozen shots at whatever is nearest your edge."]),
  c("birdie", "Birdie", 6, ["Peck", "Pecks a piece back a square."], ["The Train", "Runs up the busiest file and smashes what's on it."]),
  c("alfil", "Alfil", 7, ["Tusks", "Shoves back what touches him."], ["Mammoth Slam", "Throws every enemy piece in your half back two squares and stuns it."]),
  c("santa", "Santa", 7, ["Present", "Gives one of your pieces wind, a shield or speed."], ["Sleigh Ride", "Sets down three pieces of yours in the middle of the board."]),
  c("stranger", "The Stranger", 8, ["Frostfire", "Freezes a piece, then burns it."], ["The Storm of Two Worlds", "A storm of fire and ice roams the board for 7 seconds."], "Stranger"),
];

const BY_ID = new Map(CHAMPS.map((x) => [x.id, x]));
export const champ = (id: string): Champ | undefined => BY_ID.get(id);
/** How far the champion bar goes, and the most champions a side has out. */
export const CHAMP_BAR = 8;
export const CHAMPS_OUT = 2;
