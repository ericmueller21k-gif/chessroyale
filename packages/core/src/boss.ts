import type { DiceRoll } from "./match.ts";
import { PRIOR_RATING } from "./rating.ts";
import { mulberry32, randomInt } from "./rng.ts";
import { BOSS_ADMIN_FIRST, BOSS_BRAIN, BOSS_DIFFICULTY, BOSS_LEVEL, RECLUSE_CHILD, type BossBrain, type BossBrainSettings, type Settings } from "./settings.ts";

/**
 * Boss battle: the Crowd's finalists team up against a boss. Its strength comes
 * from the crowd's own ratings, weighted toward the best players (it should
 * feel like a real fight to them, and like a wall to the weakest), plus an
 * offset because a crowd voting together plays better than its average member.
 * (A boss with a fixed strength, the Hidden Boss, who is always the Crowd's boss
 * since Oct 14, ignores it: bossStrength.)
 */
export function bossElo(ratings: readonly (number | null)[], s: Pick<Settings, "bossEloOffset" | "bossEloRange">): number {
  const rs = ratings.map((r) => r ?? PRIOR_RATING).sort((a, b) => b - a);
  if (!rs.length) return s.bossEloRange[0];
  // The best gets weight n, the next n-1, ... the weakest 1.
  let sum = 0;
  let weights = 0;
  rs.forEach((r, i) => {
    const w = rs.length - i;
    sum += w * r;
    weights += w;
  });
  const elo = Math.round(sum / weights + s.bossEloOffset);
  return Math.max(s.bossEloRange[0], Math.min(s.bossEloRange[1], elo));
}

/**
 * Stockfish can't play weaker than UCI_Elo 1320, and even a boss set a little
 * below a weaker crowd's rating beat it nearly every time in calibration (see
 * reports/boss-calibration.md). Below bossStumbleBelow the
 * boss "slips" now and then instead: a small deliberate inaccuracy from its top
 * moves (bossSlipLoss), never a blunder (it used to be any random move, which
 * threw away queens).
 */
export function bossStumbleChance(elo: number, s: Pick<Settings, "bossStumbleBelow" | "bossStumbleMax">): number {
  return Math.max(0, Math.min(s.bossStumbleMax, (s.bossStumbleBelow - elo) / 1000));
}

/**
 * Where the boss battle starts: a position from the game just played, with
 * White (the crowd) to move, between moves 5 and 12. It should be roughly even
 * and never better for the boss: White's expected score 0.50-0.60 if possible
 * (the one nearest move 8), else the closest to even that still favors White,
 * else the starting position. `evals[k]` is the side to move's expected score
 * after k plies.
 */
export function bossStartPly(evals: readonly number[], plies: number): number {
  const candidates = [];
  for (let k = 10; k <= Math.min(24, plies); k += 2) if (evals[k] !== undefined) candidates.push({ k, white: evals[k]! });
  const even = candidates.filter((c) => c.white >= 0.5 && c.white <= 0.6).sort((a, b) => Math.abs(a.k - 16) - Math.abs(b.k - 16));
  if (even.length) return even[0]!.k;
  const ahead = candidates.filter((c) => c.white > 0.6).sort((a, b) => a.white - b.white);
  if (ahead.length) return ahead[0]!.k;
  return 0;
}

/**
 * Boss raid: the strengths a boss comes in (Stockfish UCI_Elo), one per boss: ten
 * of them, up to 3190, the strongest Stockfish plays with its strength limited
 * (beyond that is full strength, deliberately not a tier).
 */
export const BOSS_TIERS: readonly number[] = [1400, 1600, 1800, 2000, 2200, 2400, 2600, 2800, 3000, 3190];

/** Boss raid: the weakest boss that's stronger than the lobby's average rating (the strongest if none is). */
export function raidBossElo(ratings: readonly (number | null)[]): number {
  const rs = ratings.map((r) => r ?? PRIOR_RATING);
  const avg = rs.length ? rs.reduce((a, b) => a + b, 0) / rs.length : PRIOR_RATING;
  return BOSS_TIERS.find((t) => t > avg) ?? BOSS_TIERS[BOSS_TIERS.length - 1]!;
}

export interface BossInfo {
  name: string;
  icon: string;
  /** 1 to 5 skulls (two bosses to a skull): how scary it is, without giving away the number. */
  threat: number;
}

/** The boss powers there are: a passive (or opening) and an ultimate per boss. */
export type PowerId = "freeze" | "blizzard" | "pie" | "funhouse" | "sparkler" | "candle" | "dark" | "lightsout" | "blocks" | "bounce" | "cuts" | "boardsaw" | "drag" | "showdown" | "nohelp" | "bullet" | "tusks" | "slam" | "leapfrog" | "carrotpatch" | "camouflage" | "repaint" | "moonbeam" | "fullmoon" | "seeds" | "water" | "balloons" | "hoops" | "draft" | "crease" | "revision" | "scraps" | "gnaw" | "clockslap" | "scramble" | "rush" | "clockfit" | "popoff" | "split" | "dough" | "goldplate" | "lockon" | "dodge" | "scatter" | "beam" | "shields" | "rapidfire" | "queenlock" | "superfreeze" | "sawswap" | "pawnbounce" | "train" | "fall" | "frostfire" | "storm" | "stack" | "naughtynice" | "sleighride" | "snowball" | "avalanche" | "honey" | "honeycomb";
/**
 * Every power, for the test switch (?power=<id>: a boss's ultimate comes early; its passive as usual, but for Wrangler's
 * drag and Alfil's Tusks, which come sooner and more often, the hopper's Leapfrog, whose battle starts with a hop due
 * on his first turn, and his Carrot Patch, which comes at the start of his first turn: their files). Smudgy's Camouflage
 * comes from his first move whatever the switch says; ?power=repaint warns as the second turn begins. Moo & Moon's
 * ?power=moonbeam brings a beam after every one of his moves (not every third), ?power=fullmoon warns as the second turn
 * begins (the Full Moon at the start of his turn after it). The hippo gardener's Seeds count from the battle's start whatever
 * the switch says; ?power=water warns as the second turn begins (the watering at the start of his turn after it; ?seeds=N for
 * a set count). The circus tiger's Balloons come whatever the switch says (?balloon=<shape> and ?stage=N force his balloons);
 * ?power=hoops warns as the second turn begins (the cast after his move on his turn after it). Folio's ?power=draft brings its
 * Draft from turn 2 and tries again every turn once a mark is gone; ?power=crease warns as the second turn begins (the
 * crease lands as the third does); ?power=revision, its once-a-battle third power (not on its BOSS_ROSTER line), comes at
 * the first crowd move it may follow (turn 5 on), whatever the evaluation says. Dash's ?power=rush, his once-a-battle Scramble
 * Rush (not on his BOSS_ROSTER line either), comes as the second turn begins. Don Dough's ?power=dough drops his first lump of
 * dough at the end of his first turn (from BALLOON_TEST_MOVES, so it can rise); ?power=goldplate warns as the second turn begins
 * (the gilding at the start of his turn after it). Chandy's ?power=lockon brings his first lock from his first move (not his third);
 * ?power=dodge gives him all five upgrades at the start and warns as the second turn begins (Dodge as the third begins); and each of
 * his five moves has a switch of its own (?power=scatter, beam, shields, rapidfire, queenlock: not on his BOSS_ROSTER line): that
 * move unlocked from the start and his move meter full from the second turn (bosses/chandy.ts). Sawyer's ?power=sawswap, his
 * once-a-battle Saw Swap (not on his BOSS_ROSTER line either), starts the battle a few moves in with a check of his king on his half
 * ready for the crowd's next move (SAW_SWAP_TEST_MOVES; it fires as that check lands). Chub & Chirp's ?power=pawnbounce, their
 * once-a-battle Pawn Bounce (not on their BOSS_ROSTER line either), changes nothing: it comes on the crowd's first double push anyway.
 * Birdie's ?power=train brings his train's warning on one of your pieces as every crowd turn begins from the second (no cooldown,
 * never an empty line); ?power=fall brings his fall at the start of his turn after the crowd's second move (the warning's train first,
 * if it rides then).
 */
export const POWER_IDS: readonly PowerId[] = ["freeze", "blizzard", "pie", "funhouse", "sparkler", "candle", "dark", "lightsout", "blocks", "bounce", "cuts", "boardsaw", "drag", "showdown", "nohelp", "bullet", "tusks", "slam", "leapfrog", "carrotpatch", "camouflage", "repaint", "moonbeam", "fullmoon", "seeds", "water", "balloons", "hoops", "draft", "crease", "revision", "scraps", "gnaw", "clockslap", "scramble", "rush", "clockfit", "popoff", "split", "dough", "goldplate", "lockon", "dodge", "scatter", "beam", "shields", "rapidfire", "queenlock", "superfreeze", "sawswap", "pawnbounce", "train", "fall", "frostfire", "storm", "stack", "naughtynice", "sleighride", "snowball", "avalanche", "honey", "honeycomb"];
/**
 * Test switches that aren't a power of their own (?power=<id>), for one boss's moments: Dash's stall skit early (`stall`: its slam and
 * fake move a few seconds into the first move it can come on), his lying-down clock tap from the first move (`clocktap`) and his
 * "Hang on" on his second turn (`hangon`: no pop-off before it; Nov 26). Chub & Chirp's Turf (`turf`, Nov 27): the hop-around on his
 * first turn (then every turfHopEvery), and he starts with the two ranks in front of his own too (32 squares: Long legs from his first turn).
 * Birdie's empty line (`emptyline`, Dec 13): his train's warning on a line with none of your pieces as every crowd turn begins from the
 * second (no cooldown; a line with your piece when no line is empty).
 */
export const POWER_TEST_SWITCHES: readonly string[] = ["stall", "clocktap", "tower", "hangon", "finisher", "finisher-flame", "finisher-ice", "finisher-cut", "finisher-frostfire", "turf", "gravity", "cyclone", "soulblade", "emptyline"];

/**
 * A raid boss: the base template every boss fills in. Its powers' rules (which moves are allowed, what happens after
 * a move, what each player sees, whether a turn is scored or counts for fair play) live in the chess package's
 * boss-powers.ts, by power id; its art, lines and sounds in the app's character kit, by `kit`.
 */
export interface BossDef {
  id: string;
  name: string;
  /** Where a screen has no room for its drawing. */
  icon: string;
  /** Its character kit (art, moments, lines, sounds: the app's BOSS_KITS key) once complete; null until it's drawn. */
  kit: string | null;
  /** Elo on top of the lobby's strength: a boss with nastier powers plays a little weaker underneath. */
  offset: number;
  /** Its passive and its ultimate; null until they're built. */
  powers: { passive: PowerId; ultimate: PowerId } | null;
  /**
   * Hidden from players (the Hidden Boss, Eric, Oct 14: "for testing available in boss mode with bots for now"): an
   * admin meets it in Boss alone, picked from the boss menu (`adminPlayable`). Never chosen at random, never in a raid,
   * never in a player's boss menu. The one exception is `crowdFinal`.
   */
  adminOnly?: true;
  /**
   * The Crowd's boss final always meets this boss, for everyone (Eric, Oct 14: "that mode is always just versus [him],
   * like the top four always battle versus [him]"): `crowdFinalBoss`. Hidden from players everywhere else if `adminOnly`.
   */
  crowdFinal?: true;
  /**
   * Said with "the" in a sentence ("You beat the Hidden Boss!", "the Hidden Boss mocks it"), never in a label (his card,
   * his bar): a name that's a title. `bossInText` adds it.
   */
  the?: true;
  /** Its bar says "LVL ???" (Eric, Oct 23: Fischer's level is not 100, it's unknown): the Hidden Boss. */
  levelUnknown?: true;
  /**
   * Unlocked by a win, then met in Boss Battle like any other: never at random, never in a raid's random pick; on the Boss Battle picker
   * a locked card until the account's unlocks name him (the server's `boss_unlocks`), then picked like any other (`canPick`). How he's won:
   * - "tower": one of his own Battle Tower floors (BATTLE_TOWER.bossFloors; the Stranger, Eric Nov 27: "Beat him in the tower"), never in
   *   the tower's deal (his floors are his alone); core floorUnlocks.
   * - "dungeon": his dungeon's refereed match (Santa, Dec 21: the settle that grants the Claus Crate writes it; server santa-match.ts).
   */
  unlock?: "tower" | "dungeon";
  /**
   * A dungeon's minion (the holiday dungeon's gingerbread man, little snowman and little reindeer; Eric's brief, Dec 17): a small
   * opponent with a character and no powers at all (`powers` null: no meter, no banner, no power moment), met only where a dungeon
   * starts its match by id (`chooseBoss`'s `wanted`). Never chosen at random, never on a menu, in the tower's deal, a raid, a town
   * home or the dice: every list players pick from needs `powers`, and the lists that don't (the dice's faces) leave a minion out.
   */
  minion?: true;
  /**
   * A dungeon's own boss (the holiday dungeon's Santa; Eric's brief, Dec 17): a boss with powers who is met where his dungeon starts
   * his match by id (`chooseBoss`'s `wanted`), as its minions are. Never chosen at random, never in the tower's deal, a town home or the
   * dice (`isPlayable` leaves him out, and every list players pick from is built on it, except the Boss Battle picker's cards for a boss
   * marked `unlock`). One also marked `unlock` (Santa, Dec 21) is
   * a locked card on the Boss Battle picker until his dungeon match is won, then met there like any other (`unlockReady`, `canPick`).
   */
  dungeon?: true;
}

/**
 * A boss's name as a sentence says it: "the Hidden Boss" (a name said with "the": `the`), "the Pawn Golem" (a name
 * starting "The "), "Ginger". `start`: at the start of a sentence ("The Hidden Boss").
 */
export function bossInText(name: string, start = false, roster: readonly BossDef[] = BOSS_ROSTER): string {
  const said = roster.find((b) => b.name === name)?.the ? `the ${name}` : name.replace(/^The /, "the ");
  return start ? said[0]!.toUpperCase() + said.slice(1) : said;
}

/** The hopper's name wherever it shows (Eric, Oct 18): Chub the rabbit riding Chirp the grasshopper. Its id stays "hopper". */
export const HOPPER_NAME = "Chub & Chirp";

/** The hippo gardener's name wherever it shows (Eric, Oct 21): a plain name, like Smudgy's. His id stays "gardener". */
export const GARDENER_NAME = "Puddles";

/** The circus tiger's name wherever it shows (Eric, Oct 24): a plain name, like Smudgy's. His id stays "tiger". */
export const TIGER_NAME = "Babur";

/**
 * Every boss, complete or not. Only a playable one (isPlayable: a complete character and powers) is ever chosen,
 * in every boss mode: the raid and solo's boss menu; the Crowd's boss final meets the `crowdFinal` one (crowdFinalBoss).
 * The rest are placeholders waiting for their art and powers.
 */
export const BOSS_ROSTER: readonly BossDef[] = [
  { id: "gingerbread", name: "Ginger", icon: "🍪", kit: "Ginger", offset: -100, powers: { passive: "freeze", ultimate: "blizzard" } },
  { id: "clown", name: "Boingo the Clown", icon: "🤡", kit: "Boingo the Clown", offset: -100, powers: { passive: "pie", ultimate: "funhouse" } },
  { id: "grex", name: "Grex", icon: "🦖", kit: "Jefferson", offset: -100, powers: { passive: "sparkler", ultimate: "candle" } },
  { id: "hollow", name: "Hollow", icon: "🌑", kit: "Hollow", offset: -100, powers: { passive: "dark", ultimate: "lightsout" } },
  // Big Boy eats one of the crowd's center pawns before move 1 (his snack), so he plays further under the lobby's
  // strength than the others (DECISIONS.md: "Big Boy, built": the boss sim's numbers).
  { id: "bigboy", name: "Big Boy", icon: "🍭", kit: "Big Boy", offset: -250, powers: { passive: "blocks", ultimate: "bounce" } },
  // Sawyer saws his first pawn in two after his first move (the split pawn): a pawn's head start, so he plays further
  // under the lobby's strength too (DECISIONS.md: "Sawyer, built": the boss sim's numbers).
  { id: "sawyer", name: "Sawyer", icon: "🪚", kit: "Sawyer", offset: -250, powers: { passive: "cuts", ultimate: "boardsaw" } },
  // Wrangler (the cowboy pig; his code id stays "pig": "wrangler" is Cloudflare's CLI here) drags a crowd piece a square
  // every few turns and lines up a forced duel as his ultimate, each costing the crowd up to about a pawn by the
  // engine's measure (more if it picks the wrong duel), so he plays as far under the lobby's strength as Big Boy and
  // Sawyer (DECISIONS.md: "Wrangler, built": the estimate).
  { id: "pig", name: "Wrangler", icon: "🤠", kit: "Wrangler", offset: -250, powers: { passive: "drag", ultimate: "showdown" } },
  // Alfil, the woolly mammoth (Eric, Oct 17): Tusks (two of his pawns fuse into an elephant, a bishop, and that's his
  // move) and the Mammoth Slam (three of the crowd's pieces in the air for three turns). Live with his art (Eric, Oct 17:
  // "you can just push it"). His offset from the boss sim (docs/decisions/2026-10-17-alfil-rules.md; V1, the fusion is
  // his move: reports/alfil-sim.md).
  { id: "alfil", name: "Alfil", icon: "🦣", kit: "Alfil", offset: -250, powers: { passive: "tusks", ultimate: "slam" } },
  // Chub & Chirp (HOPPER_NAME; id "hopper"): Chub the rabbit riding Chirp the grasshopper (Eric, Oct 18). Leapfrog: his
  // pawn hops over one of the crowd's that stands nose to nose with it (bosses/hopper.ts). Carrot Patch, once a battle:
  // five carrots planted, a race to pull them, then his spin (bosses/carrots.ts). Live with their art (Eric, Oct 18:
  // docs/decisions/2026-10-18-hopper-wired.md). His offset from the boss sim (reports/hopper-sim.md).
  { id: "hopper", name: HOPPER_NAME, icon: "🐇", kit: HOPPER_NAME, offset: -250, powers: { passive: "leapfrog", ultimate: "carrotpatch" } },
  // Smudgy, the chameleon painter (Eric, Oct 19): always from the starting position. Camouflage: his first two moves are
  // forced (an end pawn two squares, that side's rook out through the gap), then the rook swaps places with one of his
  // pawns and hides as a pawn until it strikes (bosses/smudgy.ts). Repaint, at most twice a battle: one of his pawns
  // painted the crowd's color and one of the crowd's knights or bishops his, his whole turn. Live with his art (Eric,
  // Oct 19: docs/decisions/2026-10-19-smudgy-wired.md; the test links `?boss=smudgy`, `&power=repaint`). His offset from the boss
  // sim: 0, at the lobby's strength (his forced opening costs him; at −250 the crowd scored 0.69, at 0 0.44:
  // reports/smudgy-sim.md; docs/decisions/2026-10-19-smudgy-rules.md).
  { id: "smudgy", name: "Smudgy", icon: "🦎", kit: "Smudgy", offset: 0, powers: { passive: "camouflage", ultimate: "repaint" } },
  // The Hidden Boss (working id "recluse"; Eric names him later: his name is this one string, wherever it shows). Hidden
  // from players (admins, Boss alone) except in the Crowd's boss final, which is always him (Eric, Oct 14). His strength
  // is fixed whatever the player's rating (BOSS_BRAIN.fixed: Maia at its top), so his offset is unused. The God King's
  // help doesn't work against him ("nohelp"), and his ultimate turns the clock into bullet ("bullet").
  // Moo & Moon (Eric, Oct 20): a cow who can't talk and his friend, a chatty crescent moon. Moonbeam: every 3 of his
  // moves, at the end of his turn, a beam stuns one of the crowd's mobile pieces, at random (it can't move on the
  // crowd's next turn).
  // Full Moon: he plays at full strength for 5 of his moves, and the first ends with a flurry of 5 beams
  // (bosses/moo.ts; docs/decisions/2026-10-20-moo-rules.md). Live with his art (Eric, Oct 20: "ship it however it comes
  // out"; docs/decisions/2026-10-20-moo-wired.md; the test links `?boss=moo`, `&power=fullmoon` or `&power=moonbeam`). The
  // raid sim: with the beam on the crowd's engine-best piece he was far too strong (the crowd 0.02); with the beam's target
  // at random, 0.21 in 44 moves, in the pack, at the usual −250 (reports/moo-sim.md). Live at −240: Big Boy's test wants him
  // weaker underneath than every playable boss not named in it, and a tie at −250 failed it; Moo plays at Stockfish's strength
  // floor (about 1320 to 1350), so 10 points change nothing in play (the director's call, Oct 20; docs/decisions/2026-10-20-moo-wired.md).
  { id: "moo", name: "Moo & Moon", icon: "🐄", kit: "Moo", offset: -240, powers: { passive: "moonbeam", ultimate: "fullmoon" } },
  // Puddles, the hippo gardener (GARDENER_NAME; Eric, Oct 20, named Oct 21): Seeds, a public count on a real-time meter (5 as the
  // battle begins, one every 30 s, up to 10), and Watering, his whole turn: every seed rolls nothing, a plain plant that
  // blocks a square for 3 crowd turns, a killer plant that eats a piece of either side, a piece grown for him, or the queen
  // jackpot, placed by the host's engines so his gain stays in a fair band (bosses/gardener.ts;
  // docs/decisions/2026-10-21-gardener-rules.md). Live with his art (Eric, Oct 21: "hippo is good to go";
  // docs/decisions/2026-10-23-gardener-wired.md; the test links `?boss=gardener`, `&power=water`, `&seeds=10`). His offset
  // from the raid sim: the usual −250, with rageSpeed 1.2 the crowd scores 0.17 in 46 moves with 3.0 waterings a battle,
  // inside the pack (reports/gardener-sim.md).
  { id: "gardener", name: GARDENER_NAME, icon: "🦛", kit: "Gardener", offset: -250, powers: { passive: "seeds", ultimate: "water" } },
  // Babur, the circus tiger (TIGER_NAME; Eric, Oct 23, named Oct 24): Balloons, on a real-time pump (a balloon on the nozzle at
  // the start of his turn, four stages of 12 s (Oct 24, Eric's pace: 30 s left him too slow), then at the end of a turn it lands as one of his pieces where the engine
  // takes the least valuable safe square, or pops: about 58% pop, a fake queen always), and Hoops, after his move
  // (Oct 24: he keeps his turn): three burning 2x2 hoops whose walls nothing crosses, moves, captures or checks, for the crowd's next 2 moves, placed by
  // the host's engines in a fair band (bosses/tiger.ts; docs/decisions/2026-10-23-tiger-rules.md). Live with his art
  // (docs/decisions/2026-10-24-tiger-wired.md; the test links `?boss=tiger`, `&power=hoops`, `&balloon=<shape>`, `&stage=4`). The raid sim: at the
  // usual −250, with 12 s stages, about 58% of the balloons popping, the hoops after his move and rageSpeed 1.3, the crowd
  // scores 0.12 in 44 moves at a 10 s pick with 2.55 casts a battle (Oct 24; 0.35 when the hoops were his whole turn, at
  // rageSpeed 1.6; reports/tiger-sim.md).
  { id: "tiger", name: TIGER_NAME, icon: "🐯", kit: "Tiger", offset: -250, powers: { passive: "balloons", ultimate: "hoops" } },
  // Folio, a paper crane folded from a page of handwriting (the director's boss, Oct 26; "it" everywhere): Draft, an ink
  // mark under the most valuable of the crowd's pieces that one of its pieces attacks, folded for 4 turns unless the crowd
  // answers it within 2 of its moves; Crease, the board folded along one line the crowd's pieces don't cross for 4 turns
  // (its own do: it folds the board toward itself), shown the turn before; and once a battle, Revision: its own blunder
  // and the crowd's punishing reply crossed out, the engine's best move in its place (bosses/folio.ts; docs/decisions/2026-10-27-folio-rules.md). Live with its art
  // (docs/decisions/2026-10-27-folio-wired.md; the test links `?boss=folio`, `&power=draft`, `&power=crease`, `&power=revision`). Its
  // offset: +150, over the usual strength, the only boss so: a final boss (the director's calls, Oct 27: offset 0 gave the
  // crowd 0.33 in 60 battles, above 0.30; +150, 0.28 in 50 moves, nearer the aim of 0.10 to 0.25; the first sim, at −250
  // and the sheet's rules, put it among the easiest: reports/folio-sim.md).
  { id: "folio", name: "Folio", icon: "📜", kit: "Folio", offset: 150, powers: { passive: "draft", ultimate: "crease" } },
  // Timber, a beaver builder in an orange hard hat (Eric's idea, Oct 20; his design approved Nov 1): Scraps, a workshop of five
  // pieces (pawn 2, knight 4, bishop 4, rook 6, queen 12 scraps) fed by a real-time meter (a scrap every 15 s) and 2 scraps a
  // capture of his, a finished piece dropped onto an empty square of his half at the end of his turn (one a turn, 2 a battle,
  // never leaving him more than a pawn ahead); and Gnaw, after the usual warning, after his move: one of your pawns eaten, 8
  // scraps for the workshop (bosses/timber.ts; docs/decisions/2026-11-01-timber.md). The raid sim at the usual −250 and
  // rageSpeed 0.7: the crowd scores 0.18 in 46 moves over 36 battles, in the pack (reports/timber-sim.md). Admins first:
  // BOSS_ADMIN_FIRST in settings.ts (the test links `?boss=timber`, `&power=scraps`, `&power=gnaw`).
  { id: "timber", name: "Timber", icon: "🦫", kit: "Timber", offset: -250, powers: { passive: "scraps", ultimate: "gnaw" } },
  // Dash, a lanky, cocky cheetah in a backwards orange cap and a teal and orange track jacket, with a chess clock (Eric's design
  // and art approved Nov 1; his name Nov 3, not "Blitz", the time control): Clock Slap, each capture of his steals time from
  // your clock; and Time Scramble, after the usual warning, your next five moves get three seconds each. Out of time against him
  // is never a loss: the timeout move is played for you (TIMEOUT_MOVE; bosses/dash.ts; docs/decisions/2026-11-03-dash.md;
  // reports/dash-sim.md). Admins first: BOSS_ADMIN_FIRST in settings.ts (the test links `?boss=dash`, `&power=clockslap`,
  // `&power=scramble`).
  { id: "dash", name: "Dash", icon: "🐆", kit: "Dash", offset: -250, powers: { passive: "clockslap", ultimate: "scramble" } },
  // Don Dough, a zebra kingpin who runs a bakery like a mob (Eric, Nov 10-11; his rules: bosses/zebra.ts, docs/decisions/2026-11-11-don-dough.md):
  // Rising Dough, a few lumps of dough dropped early on his half, each showing what it rises as when its oven timer (a minute a
  // move, the crowd's and his) reaches 00:00, unless your piece lands on it first (squashed); and Gold Plate, after the usual
  // warning, at the start of his turn: his queen (else his strongest piece) turns gold and your pawns can't take it for the rest of
  // the battle. His offset and numbers from the raid sim (reports/zebra-sim.md). Admins first: BOSS_ADMIN_FIRST in settings.ts (the
  // test links `?boss=zebra`, `&power=dough`, `&power=goldplate`).
  { id: "zebra", name: "Don Dough", icon: "🦓", kit: "Don Dough", offset: -250, powers: { passive: "dough", ultimate: "goldplate" } },
  // Chandy, a special-ops alligator whose energy rifle grows (Eric's design, Nov 15-16; his rules: bosses/chandy.ts; docs/decisions/2026-11-16-chandy-rules.md):
  // Lock-on, a crosshair on one or two of your pieces his engine leans toward, each taken an upgrade of his rifle (five), each
  // upgrade unlocking one of his five moves (scatter shot, beam, shields, rapid fire, queen lock) that his move meter fires every
  // six of your moves; and Dodge, his rage meter's ultimate once the rifle is whole: your king on a blank board, three rounds of a
  // vote on where he stands, one hit and the battle is his. His offset from the raid sim (reports/chandy-sim.md). Admins first:
  // BOSS_ADMIN_FIRST in settings.ts (the test links `?boss=chandy`, `&power=lockon`, `&power=dodge`, `&power=scatter` …).
  { id: "chandy", name: "Chandy", icon: "🦎", kit: "Chandy", offset: -250, powers: { passive: "lockon", ultimate: "dodge" } },
  // Birdie, Eric's own young mourning dove riding a yellow toy diesel train, a conductor's cap and a tie (Eric's design, Nov 23; his
  // rules: bosses/birdie.ts; docs/decisions/2026-11-23-birdie-rules.md): the Train, a warning at the end of his reply on a rank or
  // file where exactly one of your pieces stands (the first after your first move, then every 3 of your turns), and the piece left
  // there by your next move is smashed by his train at the start of his turn (your king: the battle is his); and the Fall, once a
  // battle, when he has lost 9 points of material: he falls off his train, it hits him in a cutscene and he's Armored Birdie for the
  // rest of the battle (the train goes on, and his brain plays much stronger: BOSS_POWERS.birdie's armored numbers). Admins first: BOSS_ADMIN_FIRST in settings.ts (the
  // test links `?boss=birdie`, `&power=train`, `&power=fall`).
  { id: "birdie", name: "Birdie", icon: "🐦", kit: "Birdie", offset: -250, powers: { passive: "train", ultimate: "fall" } },
  // The Stranger (working id "stranger"; Eric, Nov 27; his rules: bosses/stranger.ts; docs/decisions/2026-11-27-stranger-rules.md): his
  // Frostfire strike every few of his turns (the crowd's most valuable piece but the king frozen for your next turn, thawed the turn
  // after, your one chance to move it off; then the tile burns your piece on it, never his nor a king); his ultimate, the Storm of Two Worlds
  // (Eric, Nov 27; `storm`, up to twice a battle): three of your turns, Ice and Fire by turns, the engine leaving you a good move each.
  // Unlocked by beating him on a Battle Tower floor (`unlock`: BATTLE_TOWER.bossFloors, every tenth floor, his alone); no building in town.
  { id: "stranger", name: "The Stranger", icon: "⚔️", kit: "Stranger", offset: -250, powers: { passive: "frostfire", ultimate: "storm" }, unlock: "tower" },
  { id: "recluse", name: "Hidden Boss", icon: "📕", kit: "Hidden Boss", offset: 0, powers: { passive: "nohelp", ultimate: "bullet" }, adminOnly: true, crowdFinal: true, the: true, levelUnknown: true },
  // The holiday dungeon's minions (Eric's brief, Dec 17; docs/decisions/2026-12-17-holiday-dungeon-plan.md): no powers, their strength
  // whatever the dungeon sets for the fight (`bossAloneMaia`), met only in the dungeon (`minion`).
  { id: "gingerbread-man", name: "Gingerbread Man", icon: "🍬", kit: "Gingerbread Man", offset: 0, powers: null, minion: true, the: true },
  { id: "little-snowman", name: "Little Snowman", icon: "⛄", kit: "Little Snowman", offset: 0, powers: null, minion: true, the: true },
  { id: "little-reindeer", name: "Little Reindeer", icon: "🦌", kit: "Little Reindeer", offset: 0, powers: null, minion: true, the: true },
  // The mini boss by the gold present (Eric, Dec 18: "really just a glorified minion"): his map figure (PR #1504) and his battle kit
  // (dungeon/holiday/abominable-snowman-kit.ts, Dec 21). Met only where the dungeon starts his match by id, once his wall is broken.
  // His powers (Dec 21; bosses/snowman.ts): Snowball, one of your pieces frozen for a turn every few turns; Avalanche, from the rage
  // meter, your pieces in a 3 x 3 frozen for a turn. With them he's his dungeon's own boss as Santa is (`dungeon`), behind his wall.
  { id: "abominable-snowman", name: "Abominable Snowman", icon: "❄️", kit: "Abominable Snowman", offset: 0, powers: { passive: "snowball", ultimate: "avalanche" }, dungeon: true, the: true },
  // The holiday dungeon's boss (Eric's brief, Dec 17): met where the dungeon starts his match by id (`dungeon`). His passive is
  // naughty and nice (two of his pawns in hats; bosses/santa.ts); his ultimate is the Ultimate Sleigh Ride (at the start of his turn,
  // from the rage meter: his sleigh carries two of his pawns and one other piece into your half; the same file). Once an account has
  // won his refereed match he's in its Boss Battle too (`unlock` "dungeon"; Eric, Dec 19: "later a playable unlock"; Dec 21).
  { id: "santa", name: "Santa", icon: "🎅", kit: "Santa", offset: 0, powers: { passive: "naughtynice", ultimate: "sleighride" }, dungeon: true, unlock: "dungeon" },
  // Bramble, a honey bear with a jar and a bubble wand (Eric, Dec 27; his rules: bosses/bramble.ts; docs/decisions/2026-12-27-bramble-rules.md):
  // Honey bubbles, one a minute of battle time, that pop or now and then land as his piece; and the Honeycomb, from the rage meter: a
  // trap on every other square of b2 to g7 that seals and eats the first piece of yours to move onto it. Admins first (BOSS_ADMIN_FIRST).
  { id: "bramble", name: "Bramble", icon: "🐻", kit: "Bramble", offset: -250, powers: { passive: "honey", ultimate: "honeycomb" } },
  { id: "golem", name: "The Pawn Golem", icon: "🗿", kit: null, offset: 0, powers: null },
  { id: "archer", name: "The Bone Archer", icon: "💀", kit: null, offset: 0, powers: null },
  { id: "knight", name: "The Black Knight", icon: "🐴", kit: null, offset: 0, powers: null },
  { id: "witch", name: "The Storm Witch", icon: "🧙", kit: null, offset: 0, powers: null },
  { id: "tyrant", name: "The Tower Tyrant", icon: "🏰", kit: null, offset: 0, powers: null },
  { id: "dragon", name: "The Frost Dragon", icon: "🐉", kit: null, offset: 0, powers: null },
  { id: "wraith", name: "The Grandmaster Wraith", icon: "👻", kit: null, offset: 0, powers: null },
  { id: "demon", name: "The Demon Lord", icon: "😈", kit: null, offset: 0, powers: null },
  { id: "eternal", name: "The Engine Eternal", icon: "👹", kit: null, offset: 0, powers: null },
];

/** The one rule for choosing a boss: it has a complete character and its powers, and isn't hidden from players. */
export const isPlayable = (b: BossDef | null | undefined): b is BossDef => !!b && b.kit !== null && b.powers !== null && !b.adminOnly && !adminFirst(b) && !b.unlock && !b.dungeon;
/**
 * A boss unlocked by a win (`unlock`: the Stranger, Santa) that's ready to meet: his powers and his character (`unfinished`: a test's, his
 * powers alone, with placeholders), never hidden. Never at random; on the picker locked until the account's unlocks name him. While
 * he's in the game for admins first (BOSS_ADMIN_FIRST, Nov 27: until his ult lands), ready only for an admin (`admin`) or a test's
 * (`unfinished`): for anyone else his tower floors deal as any other and his card isn't on the picker, as before his art.
 */
export const unlockReady = (b: BossDef | null | undefined, unfinished = false, admin = false): b is BossDef =>
  !!b && !!b.unlock && b.powers !== null && !b.adminOnly && (b.kit !== null || unfinished) && (!adminFirst(b) || admin || unfinished);
/** The bosses unlocked by a win that are ready to meet (unlockReady), in roster order: the picker's cards, locked or not. */
export const unlockBosses = (roster: readonly BossDef[] = BOSS_ROSTER, unfinished = false, admin = false): BossDef[] => roster.filter((b) => unlockReady(b, unfinished, admin));
/**
 * A boss a player may pick for a battle (Boss alone, a raid, a party): a playable one, or one unlocked by a win that's ready (for an
 * admin, `admin`, while admins first) and that `unlocked` names (the account's unlocks, from the server: floorUnlocks). The server's
 * raid and party picks pass no `admin`: a boss in the game for admins first is never picked online but on a test's server.
 */
export const canPick = (b: BossDef | null | undefined, unlocked: readonly string[] = [], unfinished = false, admin = false): boolean =>
  !!b && (isPlayable(b) || (unlockReady(b, unfinished, admin) && unlocked.includes((b as BossDef).id)));
/**
 * A new boss in the game for admins first (BOSS_ADMIN_FIRST in settings.ts; Timber, Nov 1): complete, but met only by an
 * admin until Eric says go. He shows on an admin's boss select and boss menu (Boss alone and a Solo raid), never at random,
 * never in a player's. Taking his id out of BOSS_ADMIN_FIRST puts him live for everyone.
 */
export const adminFirst = (b: Pick<BossDef, "id"> | null | undefined): boolean => !!b && BOSS_ADMIN_FIRST.includes(b.id);
/**
 * The bosses in the game for admins first (adminFirst), in roster order: an admin's tiles like any other's. Never one unlocked by a win
 * (the Stranger): for an admin too, he's his card, locked until won (unlockBosses).
 */
export const adminFirstBosses = (roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] => roster.filter((b) => adminFirst(b) && !b.adminOnly && !b.unlock && b.kit !== null && b.powers !== null);
/** An admin may meet it in Boss alone: a playable boss, or one hidden from players with its character and powers. */
export const adminPlayable = (b: BossDef | null | undefined): b is BossDef => !!b && b.kit !== null && b.powers !== null;
/** A dungeon's minion (`minion`: no powers, by design; until its character is drawn, `kit` null, the screens show its icon). */
export const isMinion = (b: BossDef | null | undefined): b is BossDef => !!b && !!b.minion;
/** A dungeon's own boss (`dungeon`: Santa), met only where his dungeon starts his match by id. */
export const isDungeonBoss = (b: BossDef | null | undefined): b is BossDef => !!b && !!b.dungeon;
/**
 * Met only in a dungeon, by id: one of its minions, or its own boss. No random pick has one, and no list players pick from, except the
 * Boss Battle picker's cards for a dungeon boss also marked `unlock` (Santa, Dec 21: `unlockBosses`).
 */
export const dungeonOnly = (b: BossDef | null | undefined): b is BossDef => isMinion(b) || isDungeonBoss(b);
/** Every minion, in the roster's order. */
export const minions = (roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] => roster.filter(isMinion);
/** The bosses only admins meet (in Boss alone), in roster order. */
export const hiddenBosses = (roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] => roster.filter((b) => b.adminOnly && adminPlayable(b));
/**
 * The boss menu's bosses: the playable ones; for an admin picking for Boss alone (not a raid), the hidden ones after them
 * (the Hidden Boss, for testing).
 */
export const menuBosses = (opts: { admin: boolean; raid: boolean }, roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] => [
  ...playableBosses(roster),
  // (Admins: the bosses in the game for admins first, Timber, as any other.)
  ...(opts.admin ? adminFirstBosses(roster) : []),
  ...(opts.admin && !opts.raid ? hiddenBosses(roster) : []),
];

/**
 * The boss the Crowd's boss final always meets (Eric, Oct 14: the Hidden Boss, the top 4 against him): the roster's
 * `crowdFinal` boss with its character and powers, for everyone, though he's hidden from players everywhere else. Null
 * (none marked): the final meets a random playable boss, as raids do.
 */
export const crowdFinalBoss = (roster: readonly BossDef[] = BOSS_ROSTER): BossDef | null => roster.find((b) => b.crowdFinal && adminPlayable(b)) ?? null;

/** The bosses that can be met, in roster order. */
export function playableBosses(roster: readonly BossDef[] = BOSS_ROSTER): BossDef[] {
  return roster.filter(isPlayable);
}

/**
 * The roster without the bosses resting (`off`: their ids; kill switches, pauses.ts), for choosing a match's boss and
 * for the boss menu. If that would leave no playable boss, the whole roster: a match never fails for it (the ways in
 * close first).
 */
export function rosterWithout(off: readonly string[] | undefined, roster: readonly BossDef[] = BOSS_ROSTER): readonly BossDef[] {
  if (!off?.length) return roster;
  const left = roster.filter((b) => !off.includes(b.id));
  return playableBosses(left).length ? left : roster;
}

export const bossDef = (id: string | null | undefined): BossDef | null => (id ? (BOSS_ROSTER.find((b) => b.id === id) ?? null) : null);

/**
 * Other names a test link may use for a boss (?boss=jefferson), each to its roster id. A boss renamed on screen keeps
 * its id everywhere else (Grex, Oct 10: he was G-REX, and his id stays "grex").
 */
export const BOSS_ALIASES: Readonly<Record<string, string>> = { jefferson: "grex" };
/** A test link's ?boss= as a roster id (an alias becomes its boss's id); anything else as it is. */
export const bossIdFromLink = (q: string | null | undefined): string | null => (q ? (BOSS_ALIASES[q.toLowerCase()] ?? q) : null);

/**
 * Which boss a match meets: `wanted` if it's playable (or a dungeon's minion or its own boss: `dungeonOnly`), else a random playable one (from `roll`, 0-1), not `avoid`
 * when there's another to meet (no repeats: solo avoids your last boss, online the one most of the lobby met last).
 * `hidden`: an admin's Boss alone, where `wanted` may be a boss hidden from players (adminPlayable); never at random.
 */
export function chooseBoss(roll: number, wanted?: string | null, avoid?: string | null, roster: readonly BossDef[] = BOSS_ROSTER, unfinished = false, hidden = false): BossDef {
  const pick = roster.find((b) => b.id === wanted);
  // (Testing, solo only: a boss whose powers are built but whose art isn't yet, with placeholders. Never a hidden one
  // but for an admin's Boss alone.)
  if (unfinished && pick?.powers && (!pick.adminOnly || hidden)) return pick;
  // (A boss unlocked by a win: whoever set `wanted` checked the unlock and, while he's admins first, the admin (the server's lobby and
  // party, the tower's deal; solo, the device): `admin` true here.)
  if (isPlayable(pick) || unlockReady(pick, false, true) || (hidden && adminPlayable(pick))) return pick;
  // (A dungeon's minion, or its own boss: only ever `wanted` by the dungeon's own match (a player's link and a lobby's pick go through `canPick`,
  // which needs powers), and the battle's own lookup of its boss by id.)
  if (dungeonOnly(pick)) return pick;
  const all = playableBosses(roster);
  if (!all.length) throw new Error("No playable boss");
  const pool = all.length > 1 ? all.filter((b) => b.id !== avoid) : all;
  return pool[Math.min(pool.length - 1, Math.floor(Math.max(0, roll) * pool.length))]!;
}

/** The strongest the engine plays with its strength limited (Stockfish's UCI_Elo ceiling). */
export const ENGINE_MAX_ELO = 3190;
/** The weakest it plays (Stockfish's UCI_Elo floor): a boss set below it slips now and then instead (bossStumbleChance). */
export const ENGINE_MIN_ELO = 1320;

/**
 * The boss's strength: the lobby's (the usual calculation) plus its own offset, plus solo's difficulty (`extra`:
 * Easy −300 to Hardest +500), within what Stockfish plays. A boss whose brain is fixed (BOSS_BRAIN.fixed: the Hidden
 * Boss) has a fixed strength instead, whatever the player's rating or the difficulty: the level where Maia reaches its
 * top rating (fixedLevel).
 */
export function bossStrength(base: number, def: (Pick<BossDef, "offset"> & { id?: string }) | null, extra = 0, s: Pick<BossBrainSettings, "fixed" | "maiaRating"> = BOSS_BRAIN): number {
  if (def?.id && s.fixed[def.id]) return fixedLevel(s);
  return Math.max(800, Math.min(ENGINE_MAX_ELO, Math.round(base + (def?.offset ?? 0) + extra)));
}

/**
 * The level a battle's boss starts with: its rating over BOSS_LEVEL.divisor, plus a random offset of up to `spread` either
 * way from the battle's `seed` (the same seed, the same level, wherever it's asked), from 1 to `max`. The seed is salted,
 * so the offset gives nothing of the seed's other uses away.
 */
export function bossLevelBase(rating: number, seed: number, s: Pick<typeof BOSS_LEVEL, "divisor" | "spread" | "max"> = BOSS_LEVEL): number {
  const offset = randomInt(mulberry32((seed ^ 0x4c564c) >>> 0), -s.spread, s.spread);
  return Math.max(1, Math.min(s.max, Math.round(rating / s.divisor) + offset));
}

/**
 * The rating the bar's level is made from: Boss alone's (`bossAloneMaia`, the difficulty's Maia rating: the number Boss alone's
 * menu shows), else the boss's strength in the battle (`elo`).
 */
export const bossRatingShown = (elo: number, s: Pick<Settings, "bossAloneMaia">): number => (s.bossAloneMaia > 0 ? s.bossAloneMaia : elo);

/**
 * The level now: the battle's `base` level moved by how far the strength he plays a move at now (`nowRating`) is from his
 * rating (`rating`), by the same divisor, from 1 to `max`. Equal ratings: the base itself.
 */
export function bossLevelNow(base: number, rating: number, nowRating: number, s: Pick<typeof BOSS_LEVEL, "divisor" | "max"> = BOSS_LEVEL): number {
  return Math.max(1, Math.min(s.max, base + Math.round((nowRating - rating) / s.divisor)));
}

/** Maia's top rating in our setup (BOSS_BRAIN.maiaRating's last point: 2500), and the level it's reached at (2650). */
export const maiaTopRating = (s: Pick<BossBrainSettings, "maiaRating"> = BOSS_BRAIN): number => s.maiaRating[s.maiaRating.length - 1]![1];
export const fixedLevel = (s: Pick<BossBrainSettings, "maiaRating"> = BOSS_BRAIN): number => s.maiaRating[s.maiaRating.length - 1]![0];

/**
 * Maia's rating for a strength on the game's rating scale (BOSS_BRAIN.maiaRating's lines): below the first point along
 * the first line, never under maiaRatingMin; above the last point held there (Maia's ceiling).
 */
export function maiaRatingFor(level: number, s: Pick<BossBrainSettings, "maiaRating" | "maiaRatingMin"> = BOSS_BRAIN): number {
  const pts = s.maiaRating;
  const [x0, y0] = pts[0]!;
  if (level <= x0) {
    const [x1, y1] = pts[1] ?? [x0 + 1, y0];
    return Math.max(s.maiaRatingMin, Math.round(y0 + ((level - x0) * (y1 - y0)) / (x1 - x0)));
  }
  for (let i = 1; i < pts.length; i++) {
    const [xa, ya] = pts[i - 1]!;
    const [xb, yb] = pts[i]!;
    if (level <= xb) return Math.round(ya + ((level - xa) * (yb - ya)) / (xb - xa));
  }
  return pts[pts.length - 1]![1];
}

/**
 * The strength on the game's rating scale at which Maia plays `rating` (BOSS_BRAIN.maiaRating's lines read the other way), for
 * a boss whose Maia rating is set rather than worked out from his strength (the Hidden Boss's child: Stockfish at this strength
 * while Maia loads or if it fails). Above Maia's top: the level it's reached at (fixedLevel).
 */
export function levelForMaia(rating: number, s: Pick<BossBrainSettings, "maiaRating"> = BOSS_BRAIN): number {
  const pts = s.maiaRating;
  if (rating >= pts[pts.length - 1]![1]) return pts[pts.length - 1]![0];
  for (let i = 1; i < pts.length; i++) {
    const [xa, ya] = pts[i - 1]!;
    const [xb, yb] = pts[i]!;
    if (rating <= yb) return Math.round(xa + ((Math.max(ya, rating) - ya) * (xb - xa)) / Math.max(1, yb - ya));
  }
  return pts[pts.length - 1]![0];
}

type ChildRamp = Pick<typeof RECLUSE_CHILD, "startRating" | "stepRating" | "everyPlies">;
/** The child form's top: his own (`topRating`, Dec 14), never past Maia's. */
export const childTop = (): number => Math.min(RECLUSE_CHILD.topRating, maiaTopRating());
/** The child form's last step: where his rating reaches his top (`top`). */
export const childSteps = (s: ChildRamp = RECLUSE_CHILD, top = childTop()): number => Math.max(0, Math.ceil((top - s.startRating) / s.stepRating));
/**
 * The Hidden Boss's child form (RECLUSE_CHILD): the step of his ramp after `plies` moves on the board in this form (both sides'),
 * 0 at the start, one more every `everyPlies`, up to childSteps.
 */
export const childStep = (plies: number, s: ChildRamp = RECLUSE_CHILD, top = childTop()): number => Math.min(childSteps(s, top), Math.floor(Math.max(0, plies) / s.everyPlies));
/** His Maia rating after `plies` moves in the child form: startRating plus stepRating a step, held at his top (`top`). */
export const childRating = (plies: number, s: ChildRamp = RECLUSE_CHILD, top = childTop()): number => Math.min(top, s.startRating + s.stepRating * childStep(plies, s, top));
/** Which of his drawings shows at a Maia `rating` in the child form (RECLUSE_CHILD.ages): 0 about 9, 1 about 13, 2 about 20, 3 his adult look. */
export const childAge = (rating: number, ages: readonly number[] = RECLUSE_CHILD.ages): number => Math.max(0, ages.filter((a) => rating >= a).length - 1);

/**
 * How Maia's move is drawn when not as BOSS_BRAIN draws it (a Battle Tower floor's: core floorDraw): the box's temperature and topP, and
 * `noGift`: a drawn move that puts the moved queen or rook where it's simply lost is drawn again (boss-brain.ts, humanBrainMove).
 */
export interface MaiaDraw {
  temperature: number;
  topP: number;
  noGift?: true;
}

/** How Maia's move is drawn at a battle's difficulty (BOSS_DIFFICULTY's `draw`: Very easy's), or undefined: as BOSS_BRAIN draws it. */
export const difficultyDraw = (s: Pick<Settings, "bossDifficulty" | "bossAloneMaia">): MaiaDraw | undefined => {
  const d = BOSS_DIFFICULTY.find((x) => x.elo === s.bossDifficulty && x.maia === s.bossAloneMaia);
  return d && "draw" in d ? d.draw : undefined;
};

/** How a boss plays a battle: its brain, the rating Maia plays at (null: Stockfish), and the bridge's share of Stockfish's moves. */
export interface BossBrainPlan {
  brain: BossBrain;
  rating: number | null;
  /** The share of its moves that are today's Stockfish move instead (the bridge band; 0 elsewhere). */
  stockfishShare: number;
  /** Maia's draw, when not BOSS_BRAIN's own (a Battle Tower floor: floorDraw; Very easy: difficultyDraw). */
  draw?: MaiaDraw;
}

/**
 * The brain when nobody picked one (BOSS_BRAIN): the boss's own below the bridge, then the light and the strict guard by
 * the level, a share of Stockfish's moves by the strength, and Stockfish from stockfishFrom.
 */
export function bandBrain(bossId: string, strength: number, level: number = strength, s: BossBrainSettings = BOSS_BRAIN): { brain: BossBrain; stockfishShare: number } {
  const own = s.byBoss[bossId] ?? s.brain;
  if (strength >= s.stockfishFrom || own === "stockfish") return { brain: "stockfish", stockfishShare: 0 };
  const share = strength <= s.bridgeShareFrom ? 0 : (s.bridgeStockfishShare * (strength - s.bridgeShareFrom)) / Math.max(1, s.stockfishFrom - s.bridgeShareFrom);
  const brain = level < s.bridgeFrom ? own : level < s.bridgeStrictFrom ? "maia-light" : "maia-strict";
  return { brain, stockfishShare: Math.round(share * 1000) / 1000 };
}

/**
 * A boss's brain in a battle (BOSS_BRAIN): the one picked (an admin's Brain picker: that brain, no bridge share), else
 * the boss's own with the bridge band; Stockfish from stockfishFrom whatever was picked, and wherever Maia isn't on
 * offer (`maia` false: a player while forPlayers is off, a lobby with one). The level is the strength, plus
 * crowdMargin when a crowd (`crowd`: more than one picking its moves) plays the boss: Maia plays at the level's rating,
 * and the bridge's guard follows the level too.
 *
 * A boss with a fixed brain (BOSS_BRAIN.fixed: the Hidden Boss) plays it at Maia's top rating, with no guard and no
 * Stockfish share, whatever the strength, the crowd, the difficulty or an admin's pick; Stockfish only where Maia isn't
 * on offer (and while Maia loads, as every boss).
 *
 * Boss alone (`alone`: its difficulty's Maia rating, BOSS_DIFFICULTY's `maia`) plays the boss's own brain, or an
 * admin's pick, at that rating whatever the strength, with no bridge share.
 */
export function bossBrainFor(
  bossId: string,
  strength: number,
  picked: BossBrain | "",
  maia: boolean,
  opts: { crowd?: boolean; alone?: number } = {},
  s: BossBrainSettings = BOSS_BRAIN,
): BossBrainPlan {
  const stockfish: BossBrainPlan = { brain: "stockfish", rating: null, stockfishShare: 0 };
  const fixed = s.fixed[bossId];
  if (fixed) return !maia || fixed === "stockfish" ? stockfish : { brain: fixed, rating: maiaTopRating(s), stockfishShare: 0 };
  if (!maia) return stockfish;
  // (Boss alone: its difficulty's Maia rating, whatever the strength; no bridge (BOSS_DIFFICULTY's `maia`, Oct 18).)
  if (opts.alone && !opts.crowd) {
    const brain = picked || (s.byBoss[bossId] ?? s.brain);
    return brain === "stockfish" ? stockfish : { brain, rating: opts.alone, stockfishShare: 0 };
  }
  if (strength >= s.stockfishFrom) return stockfish;
  const level = strength + (opts.crowd ? s.crowdMargin : 0);
  const { brain, stockfishShare } = picked ? { brain: picked, stockfishShare: 0 } : bandBrain(bossId, strength, level, s);
  if (brain === "stockfish") return stockfish;
  return { brain, rating: maiaRatingFor(level, s), stockfishShare };
}

/** Threat thresholds: two to a skull, 1 to 5 (the old ten tiers' boundaries). */
const THREAT_FROM = [0, 1500, 1700, 1900, 2100, 2300, 2500, 2700, 2900, 3100];

/** How scary a strength is, 1 to 5 skulls (the Elo itself stays secret). */
export function bossThreat(elo: number): number {
  let i = 0;
  while (i + 1 < THREAT_FROM.length && elo >= THREAT_FROM[i + 1]!) i++;
  return Math.floor(i / 2) + 1;
}

/** A boss's name, look and threat level: `id`'s, at strength `elo`. */
export function bossInfo(elo: number, id?: string | null): BossInfo {
  const def = bossDef(id);
  if (def) return { name: def.name, icon: def.icon, threat: bossThreat(elo) };
  // (Older records with no boss: the tier's old placeholder.)
  let i = 0;
  while (i + 1 < THREAT_FROM.length && elo >= THREAT_FROM[i + 1]!) i++;
  const b = TIER_NAMES[i]!;
  return { name: b.name, icon: b.icon, threat: bossThreat(elo) };
}

/** The ten tiers' old names (a record from before bosses had identities shows these). */
const TIER_NAMES = ["golem", "clown", "archer", "knight", "witch", "tyrant", "dragon", "wraith", "demon", "eternal"].map((id) => bossDef(id)!);

/**
 * A boss's powers as they stand in a battle (the rules are in the chess package's boss-powers.ts). Crowd turns are
 * numbered from 1 (the crowd's first move of the battle): turn = crowdMoves + 1.
 */
/** A splat mark of Boingo's pie on one of the crowd's pieces: its square, its kind (p n b r q) and how many splats it holds. */
export interface SplatMark {
  square: string;
  piece: string;
  n: number;
}
/**
 * A char mark of Grex's Roman candle on one of the crowd's pieces (Eric, Nov 20): the same shape as a splat mark (it follows
 * its piece through every move): its square, its kind and how many times the candle's fire has reached it; at
 * BOSS_POWERS.candleHitsToBurn the fire burns it.
 */
export type CharMark = SplatMark;

export interface BossPowerState {
  /** Every choice a power makes comes from this and the position (the same on the server and in every replay). */
  seed: number;
  /** The crowd turn these are set for. */
  turn: number;
  /** The rage meter: the boss's material when the battle began, and the most of it it has lost since. */
  material: number;
  lost: number;
  /**
   * The ultimate on its way or under way: warned as this crowd turn began, unleashed at this one. Both clear once its
   * effect is over (its rules' ultimateRunning), and the meter fills again for the next one.
   */
  warnAt?: number;
  ultAt?: number;
  /**
   * The last crowd turn an ultimate of his held (the turn it came, or one its effect still ran), kept once `ultAt` clears: the quiet
   * window's turns after it count from here (BOSS_POWERS.ultQuiet; the dispatcher's prepareTurn sets it).
   */
  ultRan?: number;
  /** How many ultimates have come this battle (the test switch brings only the first). */
  ults?: number;
  /**
   * The rage points spent so far (BOSS_POWERS): the meter is the rage gathered (ragePoints) less these. Each ultimate
   * spends all of it, and so does every turn its effect still runs (the meter stays empty meanwhile).
   */
  rageUsed?: number;
  /** When the passive fires next (a crowd turn). */
  nextPassive: number;
  /** Freeze: the iced piece (its square and kind), through this crowd turn. */
  frozen?: { square: string; piece: string; until: number } | null;
  /**
   * Ginger's blizzard (three turns, thawing; Eric, Oct 12): the crowd turn it came and its first free piece's square
   * then (a random one with a move, from the seed); and for crowd turn `at` (set as each of its turns begins, until the
   * ice is gone), `iced`: the crowd's pieces its ice holds (every one but those free), and `next`: those of them that
   * thaw as the next crowd turn begins (cracked and dripping on screen). Null once the ice is gone.
   */
  blizzard?: { turn: number; square: string; at?: number; iced?: string[]; next?: string[] } | null;
  /**
   * Ginger's Super Freeze (his second meter; Eric, Nov 18; docs/decisions/2026-11-18-ginger-super-freeze.md): set as his battle's
   * first crowd turn begins.
   */
  superFreeze?: SuperFreezeState | null;
  /**
   * Boingo's pies: each pied square (nobody may move onto it) through its crowd turn; up to BOSS_POWERS.pieMax. Since Nov 12
   * a throw pies the two squares diagonally behind the piece it hits (Eric's face pie).
   */
  pies?: { square: string; until: number }[];
  /**
   * Boingo's splat marks (Nov 12): the crowd's pieces a pie has hit, by square (each follows its piece through every move;
   * gone once it's taken), its kind and how many splats it holds; at BOSS_POWERS.pieSplatsToFreeze the piece freezes
   * (`frozen`) and its mark goes.
   */
  splats?: SplatMark[];
  /**
   * Boingo's funhouse: the crowd turn it came (the board upside down), and the side its quarter turn goes to after
   * (90: a quarter turn clockwise, 270: counterclockwise); then the other side, then back (boardAngle). `move`/`san`: the
   * crowd's move he played for it on that first turn (Eric, Oct 12: "the forced move is the joke"), once played.
   */
  funhouse?: { turn: number; side: 90 | 270; move?: string; san?: string } | null;
  /**
   * Boingo's tower, his second ultimate (Eric, Dec 14; core stack.ts, chess bosses/boingo.ts): his ultimates take turns, the first
   * from the seed. The last one this battle: the crowd turn it came (it plays as that turn begins, the clocks stopped), and once
   * it's over its verdict (BoingoStackDone). `stacks`: every tower's height this battle, in order, and in solo your taps for it (a Battle
   * Tower floor's tickets: the solo result sends them, the server works each height out again).
   */
  stack?: BoingoStack | null;
  stacks?: { height: number; taps?: number[] }[];
  /** Which of Boingo's two ultimates his next warning (or the test trigger) brings, from the seed and how many he's had (boingoUltimate). */
  boingoUlt?: "funhouse" | "stack";
  /**
   * The meter's charge from time, the judged eval and the God King's strikes (rage points, never coming down); the
   * boss's material lost adds to it (BOSS_POWERS.ragePerMaterial a point). `judged`: the crowd's expected score after its
   * last move, as judged.
   */
  charge?: number;
  judged?: number;
  /** The test trigger (an admin): the ultimate comes as the next crowd turn begins, without the warning. */
  ultNext?: boolean;
  /**
   * This battle has no ultimate for this boss (a Battle Tower floor, BATTLE_TOWER.noUltimate: Wrangler, Nov 20): the ultimate never
   * comes, the test trigger refuses, and the meter shows empty and dimmed.
   */
  noUlt?: boolean;
  /**
   * At most this many ultimates this battle, whatever his own rules allow (a Battle Tower floor of three, BATTLE_TOWER.ultsOnFloorOf:
   * one each, Nov 22). Once `ults` reaches it, his last one's effect runs out as ever, then the ultimate never comes again: its step
   * never runs, the test trigger refuses, and the meter stays empty (nothing gathers) and dimmed. Missing: his own cap only.
   */
  ultMax?: number;
  /**
   * This battle his power that adds pieces is off (a Battle Tower floor of several, BATTLE_TOWER.addsPieces: another boss there is the
   * primary, Nov 20): Babur's balloons never go on his pump, Timber's workshop and Don Dough's dough never drop, Sawyer's pawn never
   * splits, and Puddles' Watering grows no pieces (their seeds come up as nothing).
   */
  noAdd?: boolean;
  /**
   * Grex's fire tiles, each with the crowd turn it landed (stage 1 that turn, ablaze fireStages - 1 turns later;
   * after the crowd's move on that turn, a crowd piece still on it burns, the king never).
   */
  fire?: FireTile[];
  /** The crowd turn whose move the last fire went out after (the next sparkler waits fireGap turns from it). */
  fireOut?: number;
  /** What the fire did after the crowd's last move: the pieces it destroyed and the tiles that fizzled (a king on them). */
  burnt?: BurnEvent[];
  /**
   * The Roman candle: the crowd turn he fired, the shots still to fall, the next wave of the schedule to pick
   * (BOSS_POWERS.candleWaves), and the waves picked and on their way (their squares show a growing shadow).
   */
  candle?: { at: number; left: number; next?: number; waves?: CandleWave[] } | null;
  /** The first crowd turn a crowd piece stepped onto a burning tile (the God King's warning, once a match). */
  stepped?: number;
  /**
   * Grex's charred pieces (Eric, Nov 20; docs/decisions/2026-11-20-grex-char.md): the crowd's pieces his Roman candle's
   * fire has reached and left standing, by square (each follows its piece through every move, for the rest of the match;
   * gone once it's taken or burns), its kind and the times it was reached; the candle's fire burns one reached
   * candleHitsToBurn - 1 times already.
   */
  charred?: CharMark[];
  /**
   * Grex's laugh (once a match): the crowd turn one of his own pieces first sat on fire from his Roman candle, and
   * the line he says, picked from the seed (`pick`, 0-4095: the app takes it modulo its lines).
   */
  fireproof?: { turn: number; square: string; pick: number };
  /**
   * Hollow's dark: the squares covered (the dark belongs to the square, not the piece), each with the crowd turn it fell
   * as and the last crowd turn it covers; and the squares whose dark cleared as this turn began.
   */
  dark?: DarkSquare[];
  cleared?: string[];
  /** Hollow's bulbs still lit as this turn began: his moves until he covers the next square (the last goes out as he does). */
  bulbs?: number;
  /** Hollow always plays Black: the usual side pick would have made the crowd Black, so he claimed the dark side before move 1. */
  claimed?: boolean;
  /**
   * Hollow's dark: wrong move attempts into the dark this round (the match's round number), by player. Each costs
   * darkTryCost off the turn's score; the darkTries-th ends that player's turn as a missed move. Never sent to screens.
   */
  tries?: { round: number; by: Record<string, number> };
  /**
   * Hollow's rule set (Nov 5, 2026): 2 from his bigger darkness (the 2 x 2 blocks and his 3 x 3) on. Set as the battle
   * begins; a battle begun before it (none) keeps the single squares only.
   */
  hv?: number;
  /**
   * Hollow in Boss alone (settings.hollowBulbs, set as the battle begins): his strand of BOSS_POWERS.darkBulbs, `out` of
   * them out (each wrong move into the dark puts one out, instead of points). Unset: points, as in every crowd.
   */
  strand?: { out: number };
  /**
   * The dark plays your move (Boss alone, as the 3rd and 7th bulbs go out): crowd turn `turn`, the bulb that brought it
   * (`at`), and the move once picked (the rules' darkForcedMoveFrom; the only move allowed that turn).
   */
  forced?: { turn: number; at: number; move?: string; san?: string } | null;
  /** The last bulb went out on crowd turn `turn`: the battle is his (Boss alone). */
  blackout?: { turn: number } | null;
  /** Testing (settings.hollowBlockTest): his first cover brings a block of this size too. */
  blockTest?: number;
  /** Hollow's Lights out (his ultimate, at the start of his turn): the test once it has begun. Never sent to screens. */
  lightsOut?: LightsOutTest | null;
  /** Big Boy's snack: the crowd's center pawn he ate before move 1 (its square). */
  snack?: { square: string };
  /**
   * Santa's missing piece (the holiday dungeon's boss; his opening, chess bosses/santa.ts): the pawn of his that was gone before move 1
   * (its square), and the knight or bishop he pulled out of his bag instead and the square he threw it onto.
   */
  missing?: { pawn: string; piece: "n" | "b"; square: string };
  /** Santa's naughty and nice: his two hatted pawns (their squares now), from his opening on. */
  santa?: SantaHats | null;
  /** Santa's Ultimate Sleigh Ride (his ultimate, at the start of his turn, after the crowd's move): what it did, once it has. */
  ride?: RideResult | null;
  /**
   * The Abominable Snowman's freezes (Dec 21; chess bosses/snowman.ts): the crowd's pieces his Snowball or his Avalanche hold on crowd
   * turn `turn` (`target`: the Avalanche's middle piece). Null: none.
   */
  snowman?: { held: { turn: number; squares: string[]; target?: string } | null };
  /** Bramble's honey bubbles and his honeycomb (Dec 27; chess bosses/bramble.ts). */
  bramble?: BrambleState;
  /**
   * Big Boy's tower of toy blocks (Nov 18): its square (empty; nothing slides through it, and nothing moves onto it but a crowd
   * piece once it's BOSS_POWERS.towerEnter tall, which topples it, or rarely one of his: hisToppleOpen), its height in blocks (1
   * to towerMax), the crowd turn its first block landed. Never at the same time as `scatter`.
   */
  tower?: { square: string; height: number; at: number } | null;
  /** The blocks of his last tower once it toppled, until they vanish (TowerScatter). */
  scatter?: TowerScatter | null;
  /** How many of his towers have toppled this battle (the test switch's tall first tower is the first one's only). */
  topples?: number;
  /** Big Boy's Big Bounce (his ultimate, at the start of his turn, after the crowd's move): what it did, once it has. */
  bounce?: BounceResult | null;
  /** Sawyer's split pawn, once his first move is played (unset until then: his first move must be a pawn move). */
  split?: SplitPawn;
  /** Sawyer's saw cut: the edge between two neighboring squares nothing may move straight across, its first and last crowd turn. */
  cut?: SawCut | null;
  /** Sawyer's board saw (his ultimate): no move may cross between the d and e files from crowd turn `at` through `until`. */
  boardSaw?: { at: number; until: number } | null;
  /**
   * Sawyer's Saw Swap (Eric, Nov 20; once a battle, never on a Battle Tower floor unless BOSS_POWERS.sawSwapInTower): the crowd's move
   * that checked his king on his half landed on crowd turn `at`, and he swapped his half's two 4 x 4 blocks (files a-d and e-h of his
   * four ranks) out of check before his move; `king`, his king's square before and after. Unset until it comes.
   */
  sawSwap?: { at: number; king: [string, string] } | null;
  /**
   * Wrangler's long pull (his first move): the center pawn's double step (`from` to `via`), then lassoed one square
   * further (to `to`), as crowd turn `turn` begins. Null: his first move was an ordinary one (no sound pull). Unset until
   * his first move.
   */
  pull?: LongPull | null;
  /** Wrangler's last lasso drag: a crowd piece dragged one square after his move, as crowd turn `turn` began. */
  drag?: LassoDrag | null;
  /** Wrangler's last showdown: the pairs he lined up after his move, as crowd turn `turn` began (its forced duel). */
  showdown?: ShowdownResult | null;
  /**
   * Wrangler's meter (his own: BOSS_POWERS.showdownMeterTurns of his moves fill it; nothing else adds to it): his moves
   * made when it last emptied (0 as the battle starts; his move that lined up a showdown). Full once he has made
   * showdownMeterTurns more.
   */
  sdBase?: number;
  /** Wrangler's "I've got you in my sights.": the fill (its `sdBase`) he said it for, once a fill. */
  sdReady?: number;
  /**
   * Alfil's Tusks: the cast under way (two of his pawns marked, glowing: their squares now, as they move; his next turn
   * is the fusion, unless the crowd takes one), null once it fused or failed.
   */
  tusks?: TusksCast | null;
  /** Alfil's last fusion (or the one that failed: `to` null), for the screens' moment. */
  fusion?: Fusion | null;
  /** Alfil's elephants on the board (bishops in the rules, drawn with their own art): their squares now, as they move. */
  elephants?: string[];
  /** How many elephants Alfil has made this battle (at most BOSS_POWERS.tusksMax). */
  fused?: number;
  /** How many casts (marked pairs) Alfil has made this battle, fused or not (at most BOSS_POWERS.tusksCastsMax). */
  tusksCasts?: number;
  /** His turn (his turns so far + 1: a fusion was one) from which his next cast may come. */
  tusksNext?: number;
  /** Alfil's last Mammoth Slam that lifted something: what it lifted, when they land, and the engine's measure. */
  slam?: SlamResult | null;
  /**
   * Alfil's Mammoth Slam lifted nothing after this crowd move (no lift could go, none within the cap, or no engine's
   * answer): the meter isn't spent and nothing shows; it comes again at the start of his next turn. Never sent to screens.
   */
  slamWait?: number;
  /**
   * A power that spends his whole turn (Alfil's fusion) waited after this crowd move: passing would have lost real
   * material (the pass guard, BOSS_POWERS.passGuardPawns), so he plays his move instead, and it's due again at the start
   * of his next turn. Never sent to screens.
   */
  passWait?: number;
  /** How many times the pass guard has held his warned Carrot Patch (BOSS_POWERS.ultWaitMax: at that many, it comes). */
  passWaits?: number;
  /** The crowd's pieces in the air after the Mammoth Slam (each with the square it lands on), until they land. */
  airborne?: SlamPiece[] | null;
  /** Their last landing: where each came down (its own square, or the nearest empty one that's allowed). */
  landed?: SlamLanding | null;
  /** The hopper's last hop (Leapfrog): his pawn over a crowd pawn nose to nose with it, to the square beyond. */
  hop?: LeapfrogHop | null;
  /** How many hops the hopper has made this battle (at most BOSS_POWERS.hopMax). */
  hops?: number;
  /** The hopper's last Pawn Bounce: the crowd's double-pushed pawn knocked back one square. */
  pawnBounce?: PawnBounce | null;
  /** How many Pawn Bounces the hopper has made this battle (at most BOSS_POWERS.pawnBounceMax). */
  pawnBounces?: number;
  /** The hopper's Turf: the squares each side holds, his holds, his hop-arounds (none on a Battle Tower floor). */
  turf?: TurfState | null;
  /** The hopper's Carrot Patch, from its cast on (his ultimate, once a battle): the carrots, the race, his spin. */
  carrots?: CarrotPatch | null;
  /** Smudgy's Camouflage (his passive): his two forced moves, the swap, the rook hiding as a pawn, its reveal. */
  camo?: Camouflage | null;
  /** Smudgy's last Repaint (his ultimate): the pawn and the piece he painted. */
  repaint?: RepaintResult | null;
  /** How many Repaints Smudgy has made this battle (at most BOSS_POWERS.repaintMax). */
  repaints?: number;
  /**
   * Smudgy's Repaint was due after this crowd move and no pair fitted (or no engine's answer): he plays his move, and it
   * comes again at the start of his next turn, the warning staying. Never sent to screens.
   */
  repaintWait?: number;
  /** Moo & Moon's powers (Moonbeam, the Full Moon). */
  moo?: MooState | null;
  /** The hippo gardener's powers (Seeds, Watering). */
  garden?: GardenState | null;
  /** The circus tiger's Balloons (the pump's nozzle, his last balloon, his counts). */
  balloon?: BalloonState | null;
  /**
   * The circus tiger's hoops while they stand (his ultimate): the blocks (each by its corner, its lowest file and rank), the
   * crowd move after which they were thrown, the crowd moves they still stand for, and what the cast gained him.
   */
  hoops?: HoopsState | null;
  /**
   * Folio's Crease while it holds (its ultimate): the line the crowd's pieces don't cross (creaseLines' code: "d|e" between
   * the d and e files, "4|5" between ranks 4 and 5), from crowd turn `at` through `until`. Kept here, as Sawyer's board saw, so the
   * screens' stopReason reads the same field.
   */
  crease?: Crease | null;
  /** Folio's other powers (its Draft marks and folds, the Crease's line on its way, Revision). */
  folio?: FolioState | null;
  /** Timber's Workshop (his passive, Scraps) and his last Gnaw (his ultimate). */
  workshop?: WorkshopState | null;
  /** Dash's clock (his passive, Clock Slap; his ultimate, Time Scramble; the flag when your time runs out). */
  dash?: DashState | null;
  /** Don Dough's powers (Rising Dough's lumps, Gold Plate's gold pieces, his opening comment). */
  zebra?: ZebraState | null;
  /** Chandy's powers (his locks, the rifle's upgrades, his move meter and the move it fired, Dodge). */
  chandy?: ChandyState | null;
  /** Birdie's powers (the Train's warning and its last ride, his fall into Armored Birdie). */
  birdie?: BirdieState | null;
  /** The Stranger's powers (his Frostfire strike: the frozen piece, its tile and when it burns; the last burn). */
  stranger?: StrangerState | null;
  /** What happened as this turn began, for the screens' moments (the same for everyone). */
  events: PowerEvent[];
}

/**
 * Moo & Moon's powers in a battle (id moo; Eric, Oct 20; the chess package's bosses/moo.ts).
 * - `moves`: his moves this battle (Moonbeam comes after every BOSS_POWERS.moonbeamEvery-th).
 * - `stun`: the crowd's pieces a moonbeam holds: these squares (in the order the beams landed) can't move on crowd turn
 *   `turn`; `flurry`: the Full Moon's flurry put them there. Cleared as the crowd's move lands. Null: none.
 * - `full`: the Full Moon under way: it came after crowd move `at` (at the start of his turn); `left`, his moves still at
 *   full strength. Null: none.
 * - `dazed`: the crowd turn whose start plays the Full Moon's end (after his last move at full strength).
 */
/**
 * Ginger's Super Freeze, his second meter (Eric, Nov 18): it fills one step a crowd move and is full as crowd turn `since + need`
 * begins; as that turn's move lands (the start of his turn) it comes, at most BOSS_POWERS.superFreezeMax times a battle, then
 * fills again from empty.
 */
export interface SuperFreezeState {
  /** The crowd moves when the meter last emptied (0: the battle's start; else the crowd move his last Super Freeze came after). */
  since: number;
  /** The crowd moves it takes to fill this time (BOSS_POWERS.superFreezeEvery, from the seed; the test switch: 1, then 2). */
  need: number;
  /** How many have come this battle. */
  used: number;
  /**
   * The last one: after crowd move `at` (the start of his turn), on the crowd's piece on `target`; `squares`, the crowd's pieces
   * then in the 3 x 3 round it (never the king). They're held on crowd turn `at + 1`: `held`, set as that turn begins, those still
   * there (his move may take one) that leave the crowd a legal move (the farthest from `target` let go first).
   */
  hit: { at: number; target: string; squares: string[]; held?: string[] } | null;
}

/**
 * Birdie's powers in a battle (id birdie; Eric, Nov 23; the chess package's bosses/birdie.ts).
 * - `next`: the first crowd turn whose start may bring the Train's next warning (BOSS_POWERS.birdie.trainFrom, then trainEvery
 *   turns after the last warning). A turn with no line that qualifies moves it on a turn.
 * - `warn`: the warning on crowd turn `turn`: the line (`line`, a file letter or a rank digit; `squares`, its squares in the order
 *   the train rides it), the crowd's piece on it (`square`, `piece` its kind). Cleared as that turn's move lands. Null: none.
 *   `empty` (Dec 13): a line with none of the crowd's pieces (`square` and `piece` "": nothing to save), `pick` its dock line's pick.
 * - `ride`: his train's last ride, at the start of his turn after crowd move `at`: the piece on `square` (`piece`) smashed, or spared
 *   (`spared`: the smash wasn't legal), or the king (`king`: the battle his); `missed`: your move saved it, or (`empty`) the line had
 *   none of yours.
 * - `fell`: he fell after crowd move `at` (at the start of his turn): Armored Birdie for the rest of the battle (the train every
 *   armoredTrainEvery turns, his brain stronger).
 */
export interface BirdieState {
  next: number;
  warn: { turn: number; line: string; squares: string[]; square: string; piece: string; empty?: true; pick?: number } | null;
  ride?: { at: number; line: string; squares: string[]; square: string; piece: string; spared?: true; king?: true; missed?: true; empty?: true } | null;
  fell?: { at: number } | null;
  /** The crowd's moves in a row the judge put at the danger line (BOSS_POWERS.dangerAt), its last included: his Fall at birdie.fallDangerMoves. */
  danger?: number;
  /** The material he had lost when a Battle Tower Lullaby emptied his meter (v2, Dec 7): his fall's count starts again from it. */
  calmLost?: number;
}

/**
 * The Stranger's powers in a battle (id stranger; Eric, Nov 27; the chess package's bosses/stranger.ts).
 * - `next`: the first crowd turn whose start may bring his next Frostfire strike (BOSS_POWERS.stranger.strikeFrom, then strikeEvery
 *   turns after the last strike's). A turn with no piece to strike moves it on a turn.
 * - `strike`: the strike under way, cast as crowd turn `turn` began (after his move) on the crowd's piece on `square` (`piece` its
 *   kind): frozen through crowd turn `frozenUntil`; its tile burns the crowd's piece on it as crowd move `burnAt` lands (the start of
 *   his turn). Cleared once it has burnt. Null: none.
 * - `burn`: the last burn, after crowd move `at`: the piece on `square` (`piece` its kind, `side` whose) burnt; `spared`: a king or a
 *   piece of his (always spared), or one whose loss would leave a position no game can have; nothing there: neither.
 */
/** One of the Stranger's ultimates: his Storm of Two Worlds, Gravity Well or Soul Blade (BATTLE_TOWER.bossFloorUltimates' words). */
export type StrangerUlt = "storm" | "gravity" | "soulblade";

export interface StrangerState {
  next: number;
  strike: { turn: number; square: string; piece: string; frozenUntil: number; burnAt: number } | null;
  burn?: { at: number; square: string; piece?: string; side?: "w" | "b"; spared?: true } | null;
  /** His Storm of Two Worlds under way: its first crowd turn (its turns `at` to `at + stormTurns - 1`) and the kind it began with. */
  storm?: { at: number; first: StormKind } | null;
  /**
   * The storm's pick for crowd turn `turn`, made with his move before it (the engine's, checked: stormCheck): `squares`, the crowd's
   * pieces frozen (ice) or the squares marked (fire); `free`, the ice's free pieces (the king's never frozen either); `mild`, the
   * fairness check's milder pick; `calm`, no answer (no engine): nothing frozen or marked that turn.
   */
  pick?: { turn: number; kind: StormKind; squares: string[]; free?: string[]; mild?: true; calm?: true } | null;
  /** A fire turn's burn, after crowd move `at`: each marked square's outcome (`piece`, `side` burnt; `spared`; neither: empty). */
  scorch?: { at: number; burnt: { square: string; piece?: string; side?: "w" | "b"; spared?: true }[] } | null;
  /**
   * Which ultimate he brings this battle, alone at its own cap, when it isn't his storm: "gravity", Gravity Well, or "soulblade", Soul
   * Blade (the test switch `?power=gravity` or `?power=soulblade`, or a Battle Tower floor of his whose BATTLE_TOWER.bossFloorUltimates
   * entry is that one alone). Set as the battle starts; left out: the storm (or `ultOrder`).
   */
  ult?: "gravity" | "soulblade";
  /**
   * His ultimates this battle in order, each once (a Battle Tower floor of his whose BATTLE_TOWER.bossFloorUltimates entry lists two or
   * more: Gravity Well then Soul Blade on floor 20, Soul Blade then the storm or the well from 30; Dec 14). The next to come is the one
   * at `ults` (the one under way, `ults - 1`), and the battle's `ultMax` is their count, so after the last his meter stays empty and
   * dimmed. Set as the battle starts, so solo, the server and a restored battle agree; left out: `ult` alone (or the storm).
   */
  ultOrder?: StrangerUlt[];
  /** His Gravity Well, once it has come (at the start of his turn, after crowd move `at`): the position before it and what it pulled. */
  well?: WellResult | null;
  /** His Soul Blade, once it has come (at the start of his turn, after crowd move `at`): the position before it and the two pieces it took. */
  blade?: BladeResult | null;
  /**
   * Which passive he brings this battle when it isn't Frostfire: "cyclone", the Cyclone (a Battle Tower floor of his that
   * BATTLE_TOWER.bossFloorPowers gives it, or the test switch `?power=cyclone`). Set as the battle starts; left out: Frostfire.
   */
  passive?: "cyclone";
  /** His Cyclones this battle so far (at most BOSS_POWERS.stranger.cycloneMax), and the crowd move after which the next may come. */
  cyclones?: number;
  cycloneNext?: number;
  /** The Cyclone on the board now (its fakes still there), or null. */
  cyclone?: CycloneState | null;
  /**
   * The fakes that vanished (after crowd move `at` with him to move, or after his move with the crowd's turn `turn` about to begin,
   * which shows it): their squares and their kind. Null: none.
   */
  gone?: { at: number; turn: number; squares: string[]; piece?: string } | null;
}

/**
 * The Stranger's Cyclone on the board (Eric, Dec 13; the chess package's bosses/stranger.ts): it came at the start of his turn after
 * crowd move `at`; his piece of kind `piece` ("q", "r" or "b") that stood on `from` stood on the three `squares` (its own first) as it
 * landed. `real`: where the real one stands now, the server's secret (never in a view; null once you have taken it); `fakes`: where the
 * fakes stand now (one you take is gone). `moved`: the real one has moved (the hold broken).
 */
export interface CycloneState {
  at: number;
  piece: string;
  from: string;
  squares: string[];
  real: string | null;
  fakes: string[];
  moved?: true;
}

/**
 * What the Stranger's Gravity Well did: after crowd move `at` (the start of his turn), the position `before` it, each piece it pulled
 * toward the middle (`from`, `to`, `piece` its kind, `side` whose; none: nothing moved), and the crowd's loss the engine put on it (in
 * pawns; null when nothing moved, or not known here: online the host's engine picked it).
 */
export interface WellResult {
  at: number;
  before: string;
  moves: { from: string; to: string; piece: string; side: "w" | "b" }[];
  loss: number | null;
}

/**
 * What the Stranger's Soul Blade did (Eric, Dec 13): after crowd move `at` (the start of his turn), the position `before` it; his bishop
 * or knight (`piece`) on `minor`, taken into his swords, and the crowd's rook on `rook`, slain. Both are gone from the board after it.
 */
export interface BladeResult {
  at: number;
  before: string;
  minor: string;
  piece: "b" | "n";
  rook: string;
}

/** A turn of the Stranger's storm: Fire (marked squares burn after your move) or Ice (all your pieces but the king and two frozen). */
export type StormKind = "fire" | "ice";

export interface MooState {
  moves: number;
  stun: { turn: number; squares: string[]; flurry?: true } | null;
  full: { at: number; left: number } | null;
  dazed?: number;
}

/**
 * What one seed comes up as at the hippo gardener's watering (BOSS_POWERS.waterOdds): nothing, a plain plant, a killer
 * plant, or a piece grown for him (its letter: a pawn, a knight, bishop or rook, the queen jackpot).
 */
export type WaterKind = "nothing" | "plant" | "killer" | "p" | "n" | "b" | "r" | "q";

/**
 * One seed's outcome at a watering, where it came up (`square`): a plain plant on an empty square; a killer plant on the
 * piece it ate (`ate`: its FEN letter, uppercase White's; `own`: one of his); a piece grown for him on an empty square;
 * nothing (the sprout wilts; `dropped`: it rolled that outcome, which couldn't be placed within the band and its guards).
 * `regrow`: not a seed's: the piece he'd lose by passing, grown back (Eric, Nov 26), one more outcome than the seeds.
 */
export interface WaterGrowth {
  kind: WaterKind;
  square: string;
  ate?: string;
  own?: true;
  dropped?: WaterKind;
  regrow?: true;
}

/** A plain plant on the board: it blocks `square` from crowd turn `at` + 1 to crowd turn `until` (plantTurns of them). */
export interface GardenPlant {
  square: string;
  at: number;
  until: number;
}

/**
 * A watering, after the crowd's move `at` (his whole turn): `seeds` waiting, each one's roll in seed order (`rolled`),
 * what came up where in the order the screens play it (`growth`: killer plants, then grown pieces, then plain plants,
 * then nothing), and what it gained him by the engine (in pawns; null: not known here, online the host's engine placed
 * it). `jackpot`: a queen came up (the band's top lifted to jackpotMax).
 */
export interface WaterResult {
  at: number;
  seeds: number;
  rolled: WaterKind[];
  growth: WaterGrowth[];
  gain: number | null;
  jackpot?: true;
}

/**
 * The hippo gardener's powers in a battle (id gardener; Eric, Oct 20; the chess package's bosses/gardener.ts).
 * - The seed meter, a pure function of the garden's clock (online the server's, solo the device's while the page is in
 *   view): `base` seeds waiting at clock time `since` (ms), one more every seedEverySec, up to seedMax (seedsAt). Reset to
 *   none by each watering, from the moment its count was taken.
 * - `plants`: the plain plants on the board (each blocks its square as a toy block does, for plantTurns crowd turns).
 * - `roll`: the watering due after the crowd's move `at`, rolled when it was first asked for (the clock then, the count,
 *   each seed's outcome), so the server, the host and solo place the same. Never sent to screens.
 * - `wait`: the watering was due after this crowd move and waits (passing would lose real material, or no engine's
 *   answer): he plays his move; it comes at the start of his next turn. Never sent to screens.
 * - `water`: his last watering; `waterings`: how many this battle.
 */
export interface GardenState {
  since: number;
  base: number;
  /** The test switch's set count (?seeds=N): every watering has this many, whatever the clock says. */
  fixed?: number;
  plants: GardenPlant[];
  roll?: { at: number; clock: number; seeds: number; kinds: WaterKind[] } | null;
  wait?: number;
  /** How many times the pass guard has held this watering (BOSS_POWERS.ultWaitMax: at that many, it comes); none after it comes. */
  waits?: number;
  water?: WaterResult | null;
  waterings: number;
}

/** How one of Bramble's bubbles ended, at the end of his turn after crowd move `at` (`square`, `gain`: where it landed, what it gained him; null: popped). */
export interface HoneyEnd {
  at: number;
  shape: "p" | "n" | "b" | "r" | "q";
  square: string | null;
  gain: number | null;
}

/**
 * Bramble's honeycomb while it lies there: its color, the crowd move it was laid after, the crowd moves it still lasts, the cells wiped.
 * `over`: his engine found the crowd's best move off it too costly, so it dries up as the crowd's turn begins.
 */
export interface HoneyComb {
  color: "light" | "dark";
  at: number;
  left: number;
  wiped: string[];
  over?: true;
}

/** Bramble's powers in a battle (chess bosses/bramble.ts). */
export interface BrambleState {
  /** The battle's clock as it began (ms): his bubbles are timed from here. */
  since: number;
  /** What decides which bubbles land, and every bubble's shape: drawn from the match's own random source, never in a view or an ask. */
  secret: number;
  /** His bubbles may be queens. Left out in a battle begun before Dec 30, 2026: an app open since then can't draw one, so it's a rook. */
  queens?: true;
  /** The test links' ?balloon=: every bubble this shape. */
  test?: HoneyEnd["shape"];
  /** Bubbles that have gone over the board, and how many of them landed. */
  sent: number;
  landed: number;
  /** His turn's check of the bubble, made once a turn (after crowd move `at`): whether one goes at the end of this turn. */
  asked?: { at: number; due: boolean };
  last: HoneyEnd | null;
  comb: HoneyComb | null;
  /** The crowd's piece sealed and not eaten yet: it can't move. `waited`: the crowd's turns it has stayed so. */
  sealed: string | null;
  waited?: number;
  /** The last piece he ate, after crowd move `at`. */
  eaten?: { at: number; square: string; piece: string };
}

/** A balloon's shape as everyone sees it: a pawn, knight, bishop, rook or queen (a fake queen shows as a queen). */
export type BalloonShape = "p" | "n" | "b" | "r" | "q";

/**
 * The balloon on the circus tiger's nozzle (bosses/tiger.ts): which of the battle's balloons (`n`, its rolls' seed), its
 * shape as everyone sees it, its color (0-5), when it went on (`at`, the battle's clock in ms) and when it's fully blown
 * (`readyAt`, the same clock). `dud`: it pops when ready, decided at the roll: never sent to any screen or device (a fake
 * queen is "q" everywhere, and a dud looks like any other balloon until it pops). `asked`/`due`: his turn's check was
 * decided after crowd move `asked` (as the request for his move or his hoops went out), and whether it was ready then:
 * if so it lands or pops at the end of that turn. Readiness is public (the clock); only `dud` is secret.
 */
export interface Balloon {
  n: number;
  shape: BalloonShape;
  dud: boolean;
  color: number;
  at: number;
  readyAt: number;
  asked?: number;
  due?: boolean;
}

/**
 * How a balloon ended, at the end of his turn after crowd move `at`: it landed on `square` as his piece (`gain`: what it
 * gained him by the engine, in pawns; null when not known here), or it popped (`nine`: it couldn't land, a position the
 * engine refuses: a ninth pawn, or more pieces than promotions could make). `shape` as everyone saw it.
 */
export interface BalloonResult {
  at: number;
  n: number;
  outcome: "land" | "pop";
  shape: BalloonShape;
  color: number;
  square: string | null;
  gain: number | null;
  nine?: true;
}

/** The circus tiger's Balloons in a battle: the nozzle (null: empty), his last balloon's end, and his counts. */
export interface BalloonState {
  /**
   * The battle's second secret (drawn from the match's random source as it starts, never from its seed): the only thing a
   * balloon's `dud` is rolled from. Never in a view, a moment or an ask (those carry only what the seed gives: the shapes,
   * the colors, the orders squares and blocks are tried in), so no device can work a dud out.
   */
  secret?: number;
  nozzle: Balloon | null;
  last: BalloonResult | null;
  placed: number;
  landed: number;
  popped: number;
  /** His balloons landed in a row since his last pop (none yet: 0); balloonLandsInRow of them, and the next one pops. */
  inRow?: number;
}

/**
 * The circus tiger's hoops while they stand: each block by its corner (its lowest file and rank: "c3" is c3, d3, c4, d4),
 * in throw order; the crowd move after which he threw them (`at`: at the end of his turn, after his move); the crowd moves they still stand for
 * (`left`: hoopsCrowdMoves, then one less as each lands; gone after the last); what the cast gained him (null: not known).
 */
export interface HoopsState {
  blocks: string[];
  at: number;
  left: number;
  gain: number | null;
}

/**
 * Folio's Crease in force: its line (creaseLines' code), from crowd turn `at` through `until`; `side`, the side whose pieces
 * it stops (the crowd's: Folio's pieces cross it).
 */
export interface Crease {
  line: string;
  at: number;
  until: number;
  side: "w" | "b";
  /** What it cost the crowd by the engine that picked it (pawns; null or missing: not known here, the host's online). */
  loss?: number | null;
}

/**
 * Folio's powers in a battle (id folio; the chess package's bosses/folio.ts):
 * - `mark`: the Draft's ink mark, set as crowd turn `at` began: the crowd's piece (`square`, its kind `piece`), the
 *   Folio piece attacking it (`attacker`, its kind `by`) and the squares between them (`line`, none for a knight, a pawn
 *   or a king next to it); the crowd answers it by the end of crowd turn `until` (draftWindow of its own moves), or the
 *   piece is folded. Null: none.
 * - `folded`: the piece folded (frozen) after the crowd's last move left the attack standing: its square and kind,
 *   folded through crowd turn `until` (foldTurns of them), as crowd turn `at` began. Null: none.
 * - `next`: the Crease's line the engine picked with Folio's move for crowd turn `turn` (the warning comes then if the
 *   meter is full), and what it costs the crowd by that engine (pawns; null: not known here). `warned`: the line the
 *   warning showed, which lands as the next crowd turn begins.
 * - `last`: Folio's last move as it played it, for Revision: the move, the position before it, its ply, the crowd turn
 *   it came after (crowdMoves then), the crowd's judged expected score before it (its `judged` then), and whether the
 *   God King's strike staggered it.
 * - `revision`: Revision, once it has come: the crowd move it followed (`at`: crowdMoves after it), the two moves crossed
 *   out (Folio's, then the crowd's) and their names, the position it went back to and its ply on the board (a base), the
 *   judged numbers it came on (Folio's loss on its move and after the crowd's reply, in pawns; null: the test switch),
 *   and Folio's move in their place once played (`move`, `san`); `revisions`, how many this battle (revisionMax).
 * - Counts for the sims and the screens: marks made, folds, marks answered (the attack ended after a crowd move).
 */
/** What a lump of Don Dough's dough rises as (Rising Dough), in his timers' order. */
export type DoughPiece = "p" | "n" | "b" | "r" | "q";
export const DOUGH_PIECES: readonly DoughPiece[] = ["p", "n", "b", "r", "q"];

/**
 * A lump of dough on the board (Don Dough's Rising Dough): its number this battle (`n`: 0, 1, …), what it rises as, its square
 * (always empty: a piece of yours landing on it squashes it, his never land on it), the minutes left on its oven timer (`left`:
 * one off for every move, yours and his; at 0 it rises as soon as the guards allow), and the crowd move after which he dropped it.
 */
export interface DoughLump {
  n: number;
  /** Its oven timer's place on his side (the lowest free when it dropped): it keeps it until it rises or is squashed. */
  slot: number;
  piece: DoughPiece;
  square: string;
  left: number;
  at: number;
}

/** Something that happened to a lump: after crowd move `at`, at the end of whose move (`side`: the crowd's or his). */
export interface DoughMark {
  at: number;
  side: "crowd" | "boss";
  n: number;
  piece: DoughPiece;
  square: string;
}

/**
 * Don Dough's powers in a battle (id zebra; the chess package's bosses/zebra.ts).
 * - `lumps`: the dough on the board now. `drops`: lumps dropped this battle (at most doughDrops); `next`: the crowd move from
 *   which his next drop may come (drawn from the seed).
 * - `drop`, `rises`, `squashes`: his last drop, and every rise and squash this battle, for the screens' moments and the sims.
 * - `gold`: the squares of his gold pieces now (they follow their moves); `gilds`: each Gold Plate (the piece and square
 *   gilded; none: he had nothing to gild).
 * - `talk`: his opening comment (once a game): after which crowd move, the library's name for the moves so far (null: the
 *   fallback), and which of its lines.
 * - `goldTurn`: the crowd turn on which a pawn of yours could have taken a gold piece (the rule in force): it doesn't count for
 *   fair play.
 */
export interface ZebraState {
  /** His side (set as the battle begins). */
  his?: "w" | "b";
  lumps: DoughLump[];
  drops: number;
  next: number;
  drop?: DoughMark | null;
  rises: DoughMark[];
  squashes: DoughMark[];
  gold: string[];
  gilds: { at: number; square: string | null; piece: DoughPiece | null }[];
  talk?: { at: number; name: string | null; pick: number } | null;
  goldTurn?: number;
}

/** Chandy's five moves (his move meter's), each unlocked by an upgrade of his rifle, in the design's order. */
export type ChandyMove = "scatter" | "beam" | "shields" | "rapidfire" | "queenlock";
export const CHANDY_MOVES: readonly ChandyMove[] = ["scatter", "beam", "shields", "rapidfire", "queenlock"];

/** One of Chandy's locks: the crowd's piece under his crosshair (its square now, its letter), and his move count when it came. */
export interface ChandyLock {
  square: string;
  piece: string;
  /** His moves played when it came (its age is his moves since). */
  at: number;
  /**
   * The Lock-on Shot's lock (Nov 24): the piece his aimed round will most likely hit (chandy.ts shotVictim), locked as the aim shows and
   * gone as the shot fires. Not one he hunts: it doesn't count toward chandy.maxLocks, never steers his move and never wears off.
   */
  shot?: true;
}

/**
 * A Dodge clone's line (bosses/chandy.ts): a rank's, standing on that rank's a-file (`left`) or h-file (`right`) square from the
 * crowd's side, aiming along it; or a file's, standing on his edge of that file, aiming down it.
 */
export type DodgeLine = { rank: number; side: "left" | "right" } | { file: string };

/** One round of Dodge, as set up from the seed: the four clones as it opens, its teleports in order, and the square safe at the end. */
export interface DodgeRound {
  lines: DodgeLine[];
  /** Each teleport: which clone (an index into `lines`) blinks to which line. */
  teleports: { clone: number; to: DodgeLine }[];
  /** The one square of the 3 x 3 no line crosses once every teleport is done. */
  safe: string;
}

/** A round of Dodge, decided: the square the crowd's vote put the king on, whether a line hit him, and the vote's counts. */
export interface DodgeResult {
  placed: string;
  hit: boolean;
  /** Nobody voted: the square came from the seed. */
  random?: true;
  votes: Record<string, number>;
}

/**
 * Chandy's Dodge (his ultimate), once it has come: the crowd turn it came (`at`: crowdMoves as that turn began; the crowd's turn
 * waits for it), which of the battle's (1 or 2), the crowd's king's square and the center he slides to, the warning volley's lines
 * (they miss the king: no vote), its three rounds, and each round's result as it closes. Over after the third round, or at the
 * second hit (chandy.dodgeHits: the battle his); the first hit cracks the king and play goes on. `mate`: it came from the crowd's
 * mate (Eric, Nov 26; `at` then counts the mating move): its opening plays first, and survived, the mate stands (the win beat, then
 * the battle the crowd's).
 */
export interface ChandyDodge {
  at: number;
  n: number;
  mate?: true;
  king: string;
  center: string;
  volley?: DodgeLine[];
  rounds: DodgeRound[];
  results: DodgeResult[];
}

/**
 * Chandy's powers in a battle (id chandy; Eric, Nov 15-16; the chess package's bosses/chandy.ts).
 * - `moves`: his moves this battle; `locks`: the crowd's pieces locked now (at most chandy.maxLocks); `taught`: his captures that teach
 *   it have come (chandy.teachCaptures, each locked as his move shows: `marked` counts them).
 * - `upgrades`: locked pieces taken (0-5), each an upgrade of the rifle; `unlocked`: the moves those upgrades unlocked, in order;
 *   `fresh`: the newest, the next one his meter uses.
 * - `meter`: the crowd's moves toward his next move (full at chandy.meterEvery), counting from the first upgrade; `due`: the move
 *   the full meter picked, landing as the crowd's turn begins (the queen lock: his whole turn, at its start); `used`: moves fired.
 * - This crowd turn's effects: `scatter` (the shot's spot and its blocked squares), `beam` (a rank and a file), `shields` (his
 *   pieces), `dizzy` (the crowd's), each for crowd turn `turn`; `aim`: the Lock-on Shot's aim (its code name `queenlock`;
 *   Nov 24: renamed from the queen lock, as it may aim at a rook), at the crowd's queen (or best rook), fired at the start of his turn
 *   after crowd turn `turn` (the turn the aim is for); `shot`: its last shot (the crowd move it came after, the square hit; none: it
 *   stopped on the king or found nothing to hit).
 * - `dodge`: his Dodge under way or played (once a battle). `passWait`: the crowd move after which the queen lock waited (the pass
 *   guard). `whole`: the crowd turn the rifle came whole.
 */
export interface ChandyState {
  moves: number;
  locks: ChandyLock[];
  /** His captures marked so far, the first chandy.teachCaptures (each an upgrade); `taught` once they're done: the hunt begins. */
  marked?: number;
  taught?: true;
  upgrades: number;
  unlocked: ChandyMove[];
  fresh?: ChandyMove | null;
  meter: number;
  due?: ChandyMove | null;
  used: number;
  /** The move he fired last: the meter picks another while one can come (chandy.ts meterOrder). */
  last?: ChandyMove;
  /** How many times he has fired each move this battle: the meter takes the least fired first (chandy.ts meterOrder). */
  fired?: Partial<Record<ChandyMove, number>>;
  scatter?: { spot: string; squares: string[]; turn: number } | null;
  beam?: { rank: number; file: string; squares: string[]; turn: number } | null;
  shields?: { squares: string[]; turn: number } | null;
  dizzy?: { squares: string[]; turn: number } | null;
  /** `victim`: the piece the shot will most likely hit, decided as he aims (shotVictim) and locked as the aim shows (Nov 24). */
  aim?: { square: string; turn: number; victim?: string | null } | null;
  shot?: { at: number; square: string | null; piece: string | null } | null;
  dodge?: ChandyDodge | null;
  passWait?: number;
  /** His last upgrade (the rifle's stage, the move it unlocked), shown as crowd turn `turn` begins. */
  upgrade?: { turn: number; stage: number; unlock?: ChandyMove } | null;
  /** The crowd turn his rifle came whole (its fifth upgrade shown): his rage meter fills from then (chandy.dodgeAfterMoves). */
  whole?: number;
}

/** The pieces Timber's workshop builds, in its strip's order (WORKSHOP_PIECES). */
export type WorkshopPiece = "p" | "n" | "b" | "r" | "q";
export const WORKSHOP_PIECES: readonly WorkshopPiece[] = ["p", "n", "b", "r", "q"];

/**
 * Timber's Workshop (id timber; his passive, Scraps; the chess package's bosses/timber.ts), as last settled (at the end of
 * his turn). The screens and the rules work out the scraps landed since from the clock (workshopAt), the same everywhere.
 * - `prog`: each piece's scraps so far (WORKSHOP_PIECES' order); a finished one holds its cost until it's dropped. `done`: the
 *   finished pieces in the order they finished (the first one he can have drops first).
 * - `n`: scraps rolled so far (each one's roll is its index: where it goes, from `wseed`).
 * - `since`: the real-time meter (the battle's clock, ms): a scrap lands at since + every, since + 2 every, …
 * - `wseed`: the scraps' rolls' seed, drawn from the battle's (it's public: where a scrap goes is no secret).
 * - `drops`: pieces dropped this battle (at most workshopDropMax: then the workshop closes).
 * - `last`: his last drop (after crowd move `at`); `gnaw`: his last Gnaw (the pawn's square; null: you had none);
 *   `bonus`: his last scraps from captures and the Gnaw (after crowd move `at`), for the screens' landing.
 */
export interface WorkshopState {
  prog: number[];
  done?: number[];
  n: number;
  since: number;
  wseed: number;
  drops: number;
  last?: { at: number; piece: WorkshopPiece; square: string } | null;
  gnaw?: { at: number; square: string | null; scraps: number } | null;
  bonus?: { at: number; scraps: number; from: "capture" | "gnaw" | "both" } | null;
  gnaws: number;
}

/**
 * Dash's clock (id dash; the chess package's bosses/dash.ts; docs/decisions/2026-11-03-dash.md):
 * - `slap`: his last Clock Slap (after crowd move `at`, his capture): `ms` taken from your clock (`bank`: from the battle's
 *   time bank, Boss alone and a Boss Battle party; else off your next move's clock, a raid's move timer).
 * - `slaps`: his slaps this battle; `stolen`: the ms they took in all.
 * - `flag`: the last crowd move your time ran out on (after crowd move `at`): the timeout move played for you (TIMEOUT_MOVE); `no`,
 *   on a time bank, its count toward the timeout limit (from 1: past TIMEOUT_MOVE.safeAllowed a random move, past
 *   CROWD_MISSES.allowed the battle is lost for being away).
 * - `flags`: how many this battle.
 */
export interface DashState {
  slap?: { at: number; ms: number; bank: boolean } | null;
  slaps: number;
  stolen: number;
  flag?: { at: number; move: string; no?: number } | null;
  flags: number;
  /** His Scramble Rush (once a battle; Eric, Nov 6), once it has come. */
  rush?: DashRush | null;
  /** The crowd turn his Scramble Rush was warned as it began (RAGE!, "Next turn: Scramble Rush"; Eric, Nov 6): it comes the next. */
  rushWarn?: number;
  /**
   * His pop-off (twice a battle since Eric, Nov 8): his turn `at`, it plays before his move lands, while he thinks. The second one
   * is his "Hang on" (`hangOn`; Eric, Nov 26: it replaces the second pop-off; DASH_HANG_ON): screen only, like the pop-off.
   */
  popOff?: { at: number; hangOn?: true } | null;
  /**
   * His stall skit's slam (once a battle; Eric, Nov 17: "each still occur once per game"; DASH_STALL): it came on the crowd move
   * after crowd move `at`. Spent as it starts: never a second slam.
   */
  slam?: { at: number } | null;
  /**
   * His stall skit's fake move (once a battle, apart from the slam; Eric, Nov 17; DASH_STALL): it came on the crowd move after
   * crowd move `at` (`move`: the move he played and took back). Spent only as it lands: until then it stays armed, and after a
   * slam it comes alone on a later move.
   */
  stall?: { at: number; move: string } | null;
  /**
   * His lying-down clock tap (once a battle; Eric, Nov 17; DASH_TAP): it came on the crowd move after crowd move `at`, as your move's
   * clock reached its time (stallPlan's `tapAt`); nothing more of his came on that move.
   */
  tap?: { at: number } | null;
}

/** Boingo's tower (BossPowerState.stack): the crowd turn it came, and its verdict once it's over (`done`). */
export interface BoingoStack {
  turn: number;
  done?: BoingoStackDone;
}

/**
 * Boingo's tower's verdict: the height counted (the crowd's median; solo, yours), how many runs it was counted from (0: nobody played,
 * nothing happens), what it did (core stackOutcome), and the piece taken off the board for it (`square`, `piece`, whose: `side`; none:
 * nothing could be taken, or nothing to take).
 */
export interface BoingoStackDone {
  height: number;
  runs: number;
  outcome: "top" | "safe" | "pawn" | "piece" | "none";
  square?: string;
  piece?: string;
  side?: "w" | "b";
}

/**
 * Dash's Scramble Rush (the chess package's bosses/dash.ts): as crowd turn `at` + 1 began, he swept 3 of the crowd's pieces and 3
 * of his own (never a king) from `from` to empty squares of the middle ranks (`to`; `piece`: color then type, "wn"). Only the
 * screens see them moved: the game's board never changes. `correct`: how many of the six the crowd put back (its people's mean,
 * its bots' too; solo, yours alone), once it's over; under BOSS_POWERS.dashScramble.needCorrect, his extra move (`extra`).
 */
export interface DashRush {
  at: number;
  moves: { from: string; to: string; piece: string }[];
  correct?: number;
  extra?: "due" | "played" | "skipped";
}

export interface FolioState {
  mark: { square: string; piece: string; attacker: string; by: string; line: string[]; at: number; until: number } | null;
  folded: { square: string; piece: string; at: number; until: number } | null;
  next: { turn: number; line: string; loss: number | null } | null;
  warned: { line: string; loss: number | null } | null;
  /** Its last move, for Revision. `shared`: several bosses on one side, another boss's trackers followed it (never crossed out). */
  last: { move: string; fen: string; ply: number; at: number; before: number | null; staggered: boolean; shared?: true } | null;
  revision: { at: number; moves: [string, string]; sans: [string, string]; fen: string; ply: number; cost: number | null; drop: number | null; move?: string; san?: string } | null;
  revisions: number;
  drafts: number;
  folds: number;
  answered: number;
}

/**
 * The Big Bounce, once it has happened: after which crowd move (crowdMoves), the position before it (the crowd's move
 * just played, him to move), the crowd's pieces it moved (each from its square to an empty one; none: nothing moved),
 * where his three bounces landed (each a 2x2 block, by its lower-left square from White's side), and the crowd's loss
 * the engine put on it (in pawns; null when nothing moved, or not known here: online the host's engine picked it).
 */
export interface BounceResult {
  at: number;
  before: string;
  moves: { from: string; to: string; piece: string }[];
  spots: string[];
  loss: number | null;
}

/**
 * Santa's Ultimate Sleigh Ride, once it has happened (chess bosses/santa.ts): after which crowd move (crowdMoves), the position before
 * it (the crowd's move just played, him to move), his pieces that rode, in the order they hopped on (each from its square to an empty
 * one in the crowd's half; none: nobody rode, the sleigh still crossed the board), and the edge the engine put on it for him (in
 * centipawns; null when nobody rode, when the riders only hopped a rank forward with no engine to ask, or not known here: online the
 * host's engine picked it).
 */
export interface RideResult {
  at: number;
  before: string;
  moves: { from: string; to: string; piece: string }[];
  gain: number | null;
}

/**
 * Sawyer's split pawn: after his first move (crowd turn `turn` begins with it), the pawn sawn in two (`pawn`: the one
 * he moved, or another of his when it had no square to split into; null: his first move wasn't a pawn's, a check
 * leaving him no pawn move), or later (`waiting`), the new half on `square` beside it (null: no split yet). The
 * two halves are tracked through the game (`halves`: each one's square now and which side of the cut it was, "a" the
 * half on the a-file side, "h" the other); a half that's taken or promotes is gone from the list.
 */
export interface SplitPawn {
  turn: number;
  pawn: string | null;
  square: string | null;
  halves: { square: string; side: "a" | "h" }[];
  /**
   * No split after his first move: there was no room yet for another pawn of his (he had all 8, or the board 32
   * pieces: the engine plays only positions with up to 8 pawns a side and 32 pieces), no pawn of his had a square to
   * split into, or his first move wasn't a pawn's (a check with no pawn move out of it). The split comes after his
   * first pawn move once there is room and a pawn to split (then `turn`, `pawn` and `square` are that one's).
   */
  waiting?: true;
}

/**
 * A saw cut on the edge between two orthogonally neighboring squares (`a` before `b`: the lower file, or the lower rank
 * on one file), from crowd turn `at` through `until` (sawTurns in all).
 */
export interface SawCut {
  a: string;
  b: string;
  at: number;
  until: number;
}

/**
 * The power that stops a move that is otherwise legal, either side (Sawyer's board saw and saw cut, Boingo's pie, Big
 * Boy's toy block): the screens say which when one of yours is refused, and when the boss's only move went through one
 * (a limit that would leave no move lifts for that turn). `paint`: Smudgy's hidden rook makes a move of yours illegal
 * that the board as you see it allows (your king into its line, a piece it pins); never a move of his. `plant`: the hippo
 * gardener's plain plant, as a toy block (either side). `hoop`: the circus tiger's burning hoop, either side (nothing crosses its
 * wall, and no check across it). `crease`: Folio's Crease, the crowd's moves only (none across its line; Folio's pieces cross it).
 */
/**
 * Big Boy's toppled tower: its blocks, each on its own square (an empty square near it when it fell; nothing may move onto one or
 * slide through it, either side, a knight jumps it), in landing order (nearest first); where the tower stood (`from`) and how
 * tall it was (towerScatterShare of its blocks scatter); who toppled it (`by`: the crowd's move onto it, or "boss": it fell by
 * itself at towerMax, or his piece moved onto it); the crowd turn it fell on (`at`); and the last crowd turn they stand
 * (`until`): one crowd turn always (toppled by the crowd's move, through his next turn and the crowd's next; "boss", as a crowd
 * turn begins, through that turn and his move after it). Then they vanish and a new tower starts.
 */
export interface TowerScatter {
  from: string;
  height: number;
  squares: string[];
  by: CarrotSide;
  at: number;
  until: number;
}

/** (`roadblock`: the Battle Tower's Roadblock item, a square barred to the bosses for one of their moves: chess tower-uses.ts.) */
/** (`nice`: Santa's nice pawn, which nothing of yours takes while his naughty pawn is on the board: chess bosses/santa.ts.) */
export type StopReason = "boardsaw" | "cut" | "pie" | "block" | "paint" | "plant" | "hoop" | "crease" | "gold" | "dough" | "beam" | "scatter" | "shield" | "roadblock" | "nice";

/**
 * Santa's naughty and nice (the holiday dungeon's boss; Eric's brief, Dec 17; chess bosses/santa.ts): his two pawns in hats, each by its
 * square now. Null: that pawn is gone, or its hat is (a pawn's hat comes off when it promotes).
 */
export interface SantaHats {
  naughty: string | null;
  nice: string | null;
}

/** Wrangler's long pull: his center pawn's double step (`from` to `via`), lassoed on to `to`, as crowd turn `turn` begins. */
export interface LongPull {
  turn: number;
  from: string;
  via: string;
  to: string;
}

/**
 * Wrangler's lasso drag: the crowd's piece (`piece`, its letter) dragged from `from` to the empty square `to` beside it
 * after his move, as crowd turn `turn` begins; `ult`: the drag that stood in for his showdown (none could be found).
 */
export interface LassoDrag {
  turn: number;
  from: string;
  to: string;
  piece: string;
  ult?: true;
}

/**
 * One pair of Wrangler's showdown: a piece of the crowd's and one of his of the same kind (`piece`, its letter), facing
 * each other: the crowd's on `crowd`, his on `boss`, each roped in from `crowdFrom` and `bossFrom`.
 */
export interface ShowdownPair {
  piece: string;
  crowd: string;
  boss: string;
  crowdFrom: string;
  bossFrom: string;
}

/**
 * Wrangler's showdown: as crowd turn `turn` begins (after his move), the pairs lined up in the middle of the board (the
 * crowd must play one of the duels: its piece taking his), the position before the line-up, and his edge in pawns after
 * the crowd's best duel as the engine put it (null: not known here; online the host's engine picked it).
 */
export interface ShowdownResult {
  turn: number;
  pairs: ShowdownPair[];
  before: string;
  edge: number | null;
  /** The board's ply the line-up was put on (the crowd's duel is the move played from it). */
  ply?: number;
  /** The admins' test trigger fired it outside the band (none inside it found): marked on their debug line. */
  outside?: true;
}

/**
 * Alfil's Tusks cast: at the start of his turn `turn` (his turns so far + 1; after the crowd's move `at`) he marked two
 * of his pawns (`pawns`: their squares now; they travel with the pieces). On his next turn they fuse into an elephant,
 * and that's his move, unless the crowd takes one first.
 */
export interface TusksCast {
  turn: number;
  at: number;
  pawns: string[];
}

/**
 * An Alfil fusion, his move after the crowd's move `at`: the two pawns (`from`, their squares then) became an elephant
 * on `to`, one of the two (the engine's pick); `to` null: it failed (`why`: one was taken, or no longer a pawn; or
 * neither square was allowed then, and he moved instead: bosses/alfil.ts, fusedFen).
 */
export interface Fusion {
  at: number;
  from: string[];
  to: string | null;
  why?: "taken" | "nowhere";
}

/** A crowd piece in the air after Alfil's Mammoth Slam: its letter (lower case) and its own square, where it lands. */
export interface SlamPiece {
  piece: string;
  square: string;
}

/**
 * Alfil's Mammoth Slam, after the crowd's move `at` (at the start of his turn): the crowd's pieces it lifted (always
 * some: a Slam that lifts nothing keeps the meter, BossPowerState.slamWait), the crowd turn they land as it begins
 * (`lands`), and the swing the engine put on it (pawns; null when not known here: online the host's engine picked it).
 */
export interface SlamResult {
  at: number;
  pieces: SlamPiece[];
  lands: number;
  loss: number | null;
}

/**
 * Where the Slam's pieces came down: as crowd turn `turn` began (after his move), or (`early`) at the start of his turn
 * after the crowd's move `at` (he had a mate in one only while they were up). Each piece's own square (`from`) and where
 * it landed (`to`: the same, or the nearest empty square that's allowed).
 */
export interface SlamLanding {
  turn: number;
  at: number;
  pieces: { piece: string; from: string; to: string }[];
  early?: true;
}

/**
 * A hop of the hopper's (Leapfrog), after the crowd's move `at`, at the start of his turn: his pawn on `from` hopped
 * over the crowd's pawn on `over` (nose to nose with it) to the empty square beyond, `to`.
 */
export interface LeapfrogHop {
  at: number;
  from: string;
  over: string;
  to: string;
}

/**
 * The hopper's Pawn Bounce (once a battle; Eric, Nov 22), after the crowd's move `at`, at the start of his turn: the crowd's
 * pawn its double push brought to `from` knocked back one square, to `to` (the square it passed).
 */
export interface PawnBounce {
  at: number;
  from: string;
  to: string;
}

/**
 * Chub & Chirp's hop-around (Turf): after the crowd's move `at`, at the start of his turn, Chirp hopped on `hops` (squares of his)
 * and landed on `to`, claiming it.
 */
export interface TurfHop {
  at: number;
  hops: string[];
  to: string;
}

/**
 * Chub & Chirp's Turf (Nov 27): who holds each square, his holds and his hop-arounds. Off on a Battle Tower floor (none).
 * `owner`: 64 letters, a1 to h1, then a2 ... h8 (`b` his, `c` the crowd's, `.` open). `seen`: the board's pieces (a FEN's first
 * field) when the squares were last claimed, so every piece that has come to a square since claims it.
 */
export interface TurfState {
  owner: string;
  seen: string;
  /** His holds as his last turn began (0 none, 1 Long legs, 2 and Short fuse, 3 and Double hop), and the crowd move it came after. */
  holds: number;
  holdsAt: number;
  /** The crowd move his last hop-around came after (0: none yet). */
  hopAt: number;
  hop?: TurfHop | null;
  /** Double hop's second move after his move that came after crowd move `at`: still to come, played, or not this turn. */
  double?: { at: number; state: "due" | "played" | "skipped" } | null;
}

/** Who pulled a carrot: the crowd, or the boss (Chub & Chirp). */
export type CarrotSide = "crowd" | "boss";

/**
 * Chub & Chirp's Carrot Patch (their ultimate, once a battle), from its cast on. The cast was his whole turn, after the
 * crowd's move `at`: carrots planted on `squares`. A piece pulls one by ending its move on it (a capture onto it counts,
 * and so does his Leapfrog hop landing there); a pulled carrot stays pulled (`pulls`: each square, who, and after which
 * crowd move: the crowd's own move, or his move or hop after it). The race: each side's moves since the cast (BOSS_POWERS
 * .carrotMoves each). It's `over` once every carrot is pulled ("pulled"), both sides' moves are done ("moves"), or he
 * pulls his last one ("won": the battle is his at once). Then, after his move, his spin (`spin`), unless the battle ended
 * first.
 */
export interface CarrotPatch {
  at: number;
  squares: string[];
  pulls: CarrotPull[];
  crowdMoves: number;
  bossMoves: number;
  over?: "pulled" | "moves" | "won";
  spin?: CarrotSpin | null;
}

/** A carrot pulled: its square, by whom, after which crowd move (his move or hop then: after the crowd's), and whether his hop did it. */
export interface CarrotPull {
  square: string;
  by: CarrotSide;
  at: number;
  hop?: true;
}

/**
 * His spin, after his move once the race is over (after the crowd's move `at`): his tier (his carrots), the prize the
 * roll gave (`rolled`: pieces as letters, "p" "n" "b" "r" "q"; none on tier 0), the prize he got (`prize`: stepped down
 * when the engines can't take it, BOSS_POWERS.carrotPrizes's order), and where each piece of it was put (`squares`).
 */
export interface CarrotSpin {
  at: number;
  tier: number;
  rolled: string[];
  prize: string[];
  squares: string[];
}

/**
 * Smudgy's Camouflage (Eric, Oct 19; docs/decisions/2026-10-19-smudgy-rules.md). His first two moves are forced: an end
 * pawn two squares (`side`: the a- or h-file), then that side's rook out through the gap to its third rank. A forced
 * move that can't be played on a turn waits for his next (`missed`), up to camoTries turns, then `off`: no Camouflage
 * this battle. After the second, before the crowd's turn, the swap: the rook (on `swap.rook`) and one of his pawns (on
 * `swap.pawn`) change places, and the rook hides as a pawn there. It moves like a pawn (forward, never a capture) until
 * it strikes: any rook move from the crowd's move `swap.at + camoStrikeTurn` on. It's revealed when it moves other than
 * as a pawn, when it gives check (directly or discovered), when his move leaves the crowd no move legal on both the
 * board it sees and the true one ("stuck"), and when the crowd takes it (`reveal`).
 */
export interface Camouflage {
  /** The side of his forced moves (null until the first is played). */
  side: "a" | "h" | null;
  /** His forced moves played so far (0, 1 or 2). */
  step: number;
  /** His turns on which the forced move due couldn't be played. */
  missed: number;
  /** The forced move due on his turn now (set as his turn begins; null: none, or none can be played now). */
  due: string | null;
  /** No Camouflage this battle (the forced moves couldn't be played within camoTries turns, or no pawn could take the rook's place). */
  off?: true;
  /** The swap, once done: after the crowd move `at`, the rook's square then (a real pawn stands there now) and the pawn's (the rook hides there). */
  swap?: { at: number; rook: string; pawn: string };
  /** The hidden rook's square now (null: not hidden, revealed or taken). */
  square: string | null;
  /** How it was revealed: after which crowd move (his move after it, or the crowd's move itself when it was taken), where, and how. */
  reveal?: { at: number; square: string; how: "move" | "check" | "stuck" | "taken"; from?: string };
}

/**
 * Smudgy's Repaint (his ultimate, his whole turn), after the crowd's move `at`: his pawn on `pawn` painted the crowd's
 * color, the crowd's knight or bishop on `piece` (`type`: "n" or "b") painted his; `gain`, what it gained him in pawns by
 * the engine (null: not known here, online the host's engine picked it); `outside`: the test switch's or the admins'
 * trigger's, outside the band (none inside it).
 */
export interface RepaintResult {
  at: number;
  pawn: string;
  piece: string;
  type: "n" | "b";
  gain: number | null;
  outside?: true;
}

/** One of Hollow's dark squares: the crowd turn it fell as, and the last crowd turn it covers (darkTurns in all). */
export interface DarkSquare {
  square: string;
  at: number;
  until: number;
}

/**
 * A round of Lights out: the pieces he names (piece letters; a type named twice needs both squares), the squares that
 * answer it (every square holding a named type of his), and the time to find them.
 */
/**
 * One piece he names in Lights out: a type ("Find my queen."; `several`: he has more than one of it, any counts: "Find
 * one of my rooks."), or a pawn by its file ("Find my pawn on the c-file."; `several`: one of those on it, a last
 * resort).
 */
export interface LightsOutTarget {
  type: string;
  file?: string;
  several?: boolean;
}

/** A Lights out round: the piece letters he names (one per target), what exactly, the squares that answer, its time. */
export interface LightsOutRound {
  pieces: string[];
  targets?: LightsOutTarget[];
  answers: string[];
  ms: number;
}

/**
 * Hollow's Lights out: after which crowd move it came (crowdMoves), its rounds, and once over, the pieces each player
 * missed (people from their taps, bots from the seed).
 */
export interface LightsOutTest {
  at: number;
  rounds: LightsOutRound[];
  /**
   * A Lights out after his first (the ultimate comes again): its own seed, drawn from the battle's and the turn, so
   * it names other pieces and the bots find others; the first one uses the battle's seed, as ever.
   */
  seed?: number;
  missed?: Record<string, number>;
  /** Once over: the pieces found by everyone still in, and the pieces asked of them (the crowd's find rate). */
  found?: number;
  asked?: number;
  /**
   * Under lightsOutHold: his extra move after his own, before the crowd's turn ("due"), then "played", or "skipped"
   * when no quiet move within lightsOutExtraGain was there. At or above it: none.
   */
  extra?: "due" | "played" | "skipped";
}

/**
 * A wave of the Roman candle's fireballs on its way: the crowd turn it lands (as that turn begins), how many shots it
 * is, and the squares they'll hit, picked candleAhead turns before (never the crowd king's square then; if he stands
 * on one as it lands, that fireball fizzles).
 */
export interface CandleWave {
  lands: number;
  shots: number;
  squares: string[];
}

/** A fire tile: its square and the crowd turn it landed on (its stage is the turn now − lit + 1). */
export interface FireTile {
  square: string;
  lit: number;
  /** It fell from his Roman candle (not his sparkler). */
  candle?: true;
}

/**
 * After a crowd move: a piece the fire destroyed (`piece` its kind), a tile that fizzled under the king, a piece the Roman
 * candle's fire charred and left standing (`charred` its kind: Eric, Nov 20), or a tile that just burnt out (none of them).
 * `hits`: a piece the candle's fire charred or burnt, the times it has reached it, this one included (missing for the
 * sparkler's).
 */
export interface BurnEvent {
  turn: number;
  square: string;
  piece?: string;
  fizzled?: boolean;
  charred?: string;
  hits?: number;
}

/**
 * `thaw`: Ginger's blizzard thawing as one of its later turns begins (`squares`: the pieces whose ice melts now).
 * `extra`: Hollow's extra move after a failed Lights out (played after his own, before the crowd's turn). `block`: Big
 * Boy's toy block landing; `bounce`: his Big Bounce (at the start of his turn, after the crowd's move). `split`:
 * Sawyer saws the pawn of his first move in two; `cut`: a saw cut on an edge; `boardsaw`: his board saw. `pull`:
 * Wrangler's long pull (his first move, a center pawn three squares); `drag`: his lasso drag (a crowd piece dragged a
 * square after his move; `ult`: standing in for the test trigger's showdown when the board can't hold one); `showdown`:
 * his showdown (pairs lined up, a forced duel). `bullet`: the Hidden Boss's ultimate (his clock speech and spellbook; the
 * crowd's clock is bullet from then on). `bulletPlus`: a few moves into it, he adds time per move from then on (his line,
 * the increment across the board; BOSS_POWERS.bulletPlainMoves, bulletIncrementSeconds). Alfil's: `tusks`, his cast at
 * the start of his turn (two of his pawns marked: `squares`); `fuse`, their fusion, his move (with the moments of the
 * crowd's turn after it; `squares` the two, `square` the elephant's); `slam`, his Mammoth Slam at the start of his turn
 * (`squares` the pieces lifted); `land`, the Slam's pieces back down (`squares` where they landed; as a crowd turn
 * begins, or at the start of his turn when they come down early). The hopper's: `hop`, his Leapfrog (`squares`: the
 * hop's three, from, over and to; `square` where it landed); `carrots`, his Carrot Patch's cast (his whole turn: as the
 * crowd's turn after it begins; `squares` the carrots); `carrot`, a carrot pulled (`square`, `by`: the crowd's move, as
 * it lands; his hop, at the start of his turn; his move, as the crowd's turn after it begins); `carrotSpin`, his spin
 * once the race is over (as the crowd's turn after his move begins; `tier`, `prize`, `squares` where the prize went);
 * `carrotWin`, his last carrot pulled: the battle is his (`square`). Smudgy's: `camouflage`, the swap after his second
 * forced move (as the crowd's turn after it begins; `square`: the rook's old square, where a real pawn now stands; where
 * the rook hides is not in the moment, only in the view's `camo.square`: the app covers his whole pawn row); `unmask`,
 * the hidden rook revealed by his move (`reveal` "move": a move no pawn could make, `squares` from and to; "check": it
 * gives check, by its own pawn-shaped step or discovered; "stuck": his move left the crowd no move legal on the board it
 * sees as well as the true one; `square` where it stands), as the crowd's turn after it begins; `rookTaken`,
 * the crowd took it (`square`), as the crowd's move lands; `repaint`, his Repaint (his whole turn: as the crowd's turn
 * after it begins; `squares`: his pawn now the crowd's, then the crowd's piece now his). Moo & Moon's: `moonbeam`, a beam
 * at the end of his turn (`square`: the crowd's piece it stuns, which can't move this crowd turn) and `flurry`, the Full
 * Moon's beams at the end of its first turn (`squares`, in the order they land), each as the crowd's turn after his move
 * begins; `fullMoon`, his transformation at the start of his turn (as the crowd's move lands, while he thinks: his move
 * follows it); `dazed`, the Full Moon over, as the crowd's turn after his last move at full strength begins. The hippo
 * gardener's: `plantMany`, his opening toss of seedsAtStart seeds (`seeds`), as the first crowd turn begins, and `plant`,
 * one more seed on his real-time meter (`seeds`: how many wait now), which no turn's events carry: the screens play it
 * over whoever's turn it is as their clock sees the count rise (seedsAt), and the server never waits for either (their
 * POWER_FX is 0). `water`, his watering (his whole turn: as the crowd's turn after it begins; `growth`, what came up where
 * in the order it plays: killer plants, grown pieces, plain plants, then nothing), then his reaction: `bigCheer` (a queen
 * grew), `cheer` (another piece grew) or `shrug` (nothing came up at all). The circus tiger's (none holds a move but his
 * hoops: their POWER_FX is 0): `place`, a new balloon on his nozzle at the start of his turn (as the crowd's move lands,
 * while he thinks; `shape` as everyone sees it, `color`); `balloonLand` (`square`, `shape`, `color`) or `pop` (`shape`,
 * `color`) as the crowd's turn after his turn's end begins, then his reaction: `balloonCheer` (a landing), `balloonBigCheer`
 * (a queen landed) or `wince` (a pop). (Their own names: Alfil's `land` and Puddles' `cheer` and `bigCheer` hold the turn
 * for their length, and a kind has one length and one view.) `hoops`, his cast (after his move: as the crowd's turn after
 * it begins, after his move shows; `blocks` in throw order), the one the server waits for; `hoopsOut`, the hoops gone, as the crowd's second
 * move after the cast lands (while he thinks; `blocks`).
 * Folio's (one at a time: the Draft waits a turn rather than share one): `draft`, its ink mark as the crowd's turn after
 * its move begins (`square`: the crowd's piece; `squares`: the attack's line, the Folio piece first and the marked piece
 * last); `fold`, the marked piece folded, at the start of its turn as the crowd's move that left the attack standing
 * lands (while it thinks; `square`); `creaseWarn`, the Crease's line shown on the warning's turn (with `warn`; `line`);
 * `crease`, the Crease landing as the crowd's next turn begins (`line`); `creaseEnd`, unfolded as the crowd's turn after
 * its last begins (`line`); `revision`, at the start of its turn as the crowd's punishing move lands (while it thinks:
 * the board goes back; `moves`: its move and the crowd's, crossed out; its new move is its next, the view's `revision`).
 * The brief's `crease-warn` and `crease-end` are written as one word here, as every kind is.
 */
export type PowerEventKind =
  | "freeze"
  // Ginger's Super Freeze (Nov 18): at the start of his turn, the 3 x 3 round `square` iced; `squares`, the crowd's pieces in it.
  | "superFreeze"
  | "pie"
  | "warn"
  | "blizzard"
  | "thaw"
  | "funhouse"
  | "spin"
  | "spark"
  | "candle"
  | "fireball"
  | "fireproof"
  | "dark"
  // Hollow's block of the dark (Nov 5): a 2 x 2 (or, once a game, his 3 x 3) gone dark; `square` its corner nearest a1,
  // `size` its size, `squares` the ones newly dark (a square already dark just stays so).
  | "darkBlock"
  | "extra"
  | "block"
  // Big Boy's tower (Nov 18): one more block on it (`square`, its `height` now), and its topple (`square` where it stood, `squares`
  // where its blocks landed in order, `by` the crowd's move onto it or by itself).
  | "stack"
  | "topple"
  | "bounce"
  // Santa's Ultimate Sleigh Ride (Dec 18): at the start of his turn, before his move (what it moved: `ride`). His naughty and nice's hats
  // (Dec 21), as the first turn begins: a record that his passive is on (the hats are in his state from the opening), shown by nothing
  // new and taking no time; boss-smoke's PASSIVE_EVENTS reads it.
  | "sleigh"
  | "hats"
  // The Abominable Snowman's (Dec 21; chess bosses/snowman.ts), each as a crowd turn begins: his Snowball (`square`, the piece frozen
  // for that turn) and his Avalanche (`square`, the piece whose 3 x 3 it froze; `squares`, the crowd's pieces frozen; neither: it missed).
  | "snowball"
  | "avalanche"
  // Bramble's (Dec 27; chess bosses/bramble.ts). A bubble's end as the crowd's turn after his begins: `honeyLand` (`square`, `shape`) or
  // `honeyPop` (`shape`). At the start of his turn: `comb`, the honeycomb laid (`squares`), before his move shows; as the crowd's move lands,
  // `combSeal` (`square`: the piece caught, the rest of the comb gone), `combEat` (`square`, `shape`: he eats it), `combWipe` (`square`:
  // the cell the king wiped) and `combDry` (`squares`: the cells left as it dries up).
  | "honeyLand"
  | "honeyPop"
  | "comb"
  | "combSeal"
  | "combEat"
  | "combWipe"
  | "combDry"
  | "split"
  | "cut"
  | "boardsaw"
  // Sawyer's Saw Swap (Nov 20): at the start of his turn, as the crowd's check lands (while he thinks; `squares`: his king's square
  // before and after), his half sawn and its two 4 x 4 blocks swapped; his move follows it.
  | "sawSwap"
  | "pull"
  | "drag"
  | "showdown"
  | "bullet"
  | "bulletPlus"
  | "tusks"
  | "fuse"
  | "slam"
  | "land"
  | "hop"
  // Chub & Chirp's Pawn Bounce (Nov 22): at the start of his turn, before his move (as the hop), the crowd's pawn its double push
  // brought to `squares[0]` knocked back to `squares[1]` (`square`).
  | "pawnBounce"
  // Chub & Chirp's hop-around (Turf, Nov 27): at the start of his turn, before his move, Chirp hops on `squares` (his, then the square
  // he lands on, `square`, claimed).
  | "turfHop"
  // Chub & Chirp's Double hop (Turf's third hold): his quiet second move after his move, landing on `square`.
  | "doubleHop"
  | "carrots"
  | "carrot"
  | "carrotSpin"
  | "carrotWin"
  | "camouflage"
  | "unmask"
  | "rookTaken"
  | "repaint"
  | "moonbeam"
  | "flurry"
  | "fullMoon"
  | "dazed"
  | "plantMany"
  | "plant"
  | "water"
  | "cheer"
  | "bigCheer"
  | "shrug"
  | "place"
  | "balloonLand"
  | "pop"
  | "balloonCheer"
  | "balloonBigCheer"
  | "wince"
  | "hoops"
  | "hoopsOut"
  | "draft"
  | "fold"
  | "creaseWarn"
  | "crease"
  | "creaseEnd"
  | "revision"
  | "build"
  | "gnaw"
  | "slap"
  | "scramble"
  | "flag"
  // Dash's clock fit (at most twice a battle: `count` quick smacks), his Scramble Rush's warning a turn ahead (RAGE!, "Next
  // turn: Scramble Rush") and his extra move after a failed Scramble Rush.
  | "clockFit"
  // (His pop-off, Eric, Nov 7: no event; it plays while he thinks, from DashState.popOff, as two beats. His "Hang on" in the second
  // one's place, Eric, Nov 26: no event either, four beats: the slow smacks, cheetah speed, "almost done", the wind-up and sorry.)
  | "popOff"
  | "popOffFast"
  | "hangOn"
  | "hangOnFast"
  | "hangOnAlmost"
  | "hangOnSorry"
  | "rushWarn"
  | "rushExtra"
  // Don Dough: a lump of dough dropped (Rising Dough), risen into his piece, squashed by yours; Gold Plate's gilding; his comment
  // on your opening.
  | "doughDrop"
  | "doughRise"
  | "doughSquash"
  | "goldPlate"
  | "openingTalk"
  // Chandy: a lock (the crosshair on a piece of yours: `square`; `first`: the one as his turn begins), an upgrade of his rifle
  // (`stage` 1-5, the move it unlocked: `unlock`), his move meter's moves (scatter shot, beam, shields, rapid fire, the queen
  // lock's aim) and the queen lock's shot at the start of his next turn; Dodge (as the crowd's turn begins: it plays on a screen of
  // its own) and its hit (the battle his).
  | "lockOn"
  | "upgrade"
  | "scatterShot"
  | "beam"
  | "shields"
  | "rapidFire"
  | "queenAim"
  | "queenShot"
  | "dodge"
  | "dodgeWin"
  // Birdie (Nov 23): his train's warning on a line (as the crowd's turn after his move begins: `square` the piece, `squares` the line
  // in the order the train rides it); the train, at the start of his turn whenever the warning comes due (`trainSmash`: the piece left
  // there smashed; `fizzled` [the square] when it spared it, the smash not legal; `missed` when the crowd's move saved it, Eric Nov 24:
  // the same ride, nothing hit); his train on your king (`trainWin`: the battle his); and his fall
  // (`birdieFall`, at the start of his turn: the cutscene, then Armored Birdie).
  | "trainSignal"
  | "trainSmash"
  | "trainWin"
  | "birdieFall"
  // The Stranger (Nov 27): his Frostfire strike (as the crowd's turn after his move begins: `square` the piece frozen, `shape` its kind);
  // its tile burning (as the crowd's move that ends the flee turn lands, the start of his turn: `square`, `shape` the piece burnt if
  // any, `fizzled` [the square] when the piece there was spared: a king, or a loss no game can have).
  | "frostfire"
  | "frostfireBurn"
  // His Storm of Two Worlds (Nov 27): its opening scene as its first turn begins (`storm`); each of its turns as it begins, after his
  // move (`stormIce`: `squares` the pieces frozen; `stormFire`: `squares` the marked squares); a fire turn's burn as your move lands,
  // the start of his turn (`stormBurn`: `squares` the marks, `fizzled` those that spared a piece).
  | "storm"
  | "stormIce"
  | "stormFire"
  | "stormBurn"
  // Boingo's tower's verdict (Dec 14): `height` the rows stacked; `square` and `shape` the piece taken off for it (his pawn at the top,
  // else one of the crowd's), none when nothing could be taken.
  | "stackResult"
  // His Gravity Well (Dec 10): at the start of his turn, after the crowd's move, before his (the pieces it pulled: `stranger.well`).
  | "gravity"
  // His Soul Blade (Dec 13): at the start of his turn, after the crowd's move, before his (`square` his minor, `shape` its kind, `squares`
  // [his minor, the crowd's rook]: `stranger.blade`).
  | "soulblade"
  // His Cyclone (Dec 13): its scene at the start of his turn, before his move (`square` the piece's own square, `shape` its kind,
  // `squares` the three it stands on now); a fake taken by the crowd's move (`cyclonePoof`, the start of his turn: `square`, `shape`,
  // `pick` his line); the fakes left vanishing (`cycloneGone`: `squares`; after your move that took the real one, the start of his turn;
  // else after his move, as your turn begins).
  | "cyclone"
  | "cyclonePoof"
  | "cycloneGone"
  // His finisher (Nov 27, Eric: "he jumps down and does either like a flame strike ... or a literal strike with a sword"): as his move
  // that takes a piece of yours that isn't a pawn is about to show (`square` the piece, `shape` its kind, `pick` which finisher, from
  // the seed, `move` the held move itself: his piece takes the square as the finisher kills it; Eric, Nov 27), while he still thinks; the
  // move shows after it, held as Chandy's lock is (bossMoveMoment).
  | "finisher"
  // A Battle Tower piece item lands (Dec 5, the seal's shop, step 2; chess tower-items.ts): as your turn begins, `item` (its id) on
  // `square`, its piece `shape` ("p", "b" or "n"). Not a boss's power: it rides in the boss in focus's queue for the screens' moments.
  | "item"
  // The Dice Block lands (Dec 6; chess tower-dice.ts): a piece face (`dice`: the roll; `square`, its piece `shape`), or a boss move cast
  // for you (`diceCast`: the roll; its squares). Not a boss's power either: in the boss in focus's queue, as the piece items' moment.
  | "dice"
  | "diceCast";
export interface PowerEvent {
  kind: PowerEventKind;
  turn: number;
  /** The square it hit (a freeze, a pie: the piece it hit in the face, a sparkler). */
  square?: string;
  /** The squares a wave of fireballs hit; the pieces Ginger's blizzard thaws; the two squares Boingo's pie split onto. */
  squares?: string[];
  /** Of those, the ones that fizzled as they landed (the crowd's king stood there): no fire tile. */
  fizzled?: string[];
  /** Birdie's train rode a warned line whose piece your move saved (Nov 24): the same ride, nothing hit. */
  missed?: true;
  /** Birdie's train warned, or rode, a line with none of the crowd's pieces (Dec 13): no square, nothing to save, nothing hit. */
  empty?: true;
  /** Hollow's first cover of the dark (the square of the piece he just moved, with his first-cover line). */
  first?: true;
  /** Hollow's block of the dark: 2 (a 2 x 2) or 3 (his 3 x 3). */
  size?: number;
  /** Big Boy's tower: how many blocks it has after this one (`stack`). */
  height?: number;
  /**
   * Which of the boss's lines (0-4095 from the seed; the app takes it modulo its lines): Grex's fireproof laugh,
   * Boingo's joke as his funhouse plays the crowd's move.
   */
  pick?: number;
  /** Wrangler's drag that stands in for the test trigger's showdown (the board couldn't hold a line-up). */
  ult?: true;
  /** Chub & Chirp's carrot pulled: by whom. */
  by?: CarrotSide;
  /** Chub & Chirp's spin: his tier (his carrots) and the prize he got (piece letters; none: a blank). */
  tier?: number;
  prize?: string[];
  /** Smudgy's unmask: how his hidden rook was revealed (a move no pawn could make, a check, or the crowd left no move it could see). */
  reveal?: "move" | "check" | "stuck";
  /** The hippo gardener's seeds: how many he tossed (plantMany), or wait now (plant). */
  seeds?: number;
  /** His watering: what came up where, in the order it plays. */
  growth?: WaterGrowth[];
  /**
   * The circus tiger's balloon: its shape as everyone sees it (a fake queen is "q"), and its color (0-5). Birdie's train (its warning,
   * its smash): the kind of the crowd's piece on the line (none: the crowd's king).
   */
  shape?: BalloonShape;
  color?: number;
  /** His hoops: each block by its corner, in throw order. */
  blocks?: string[];
  /** Folio's Crease: its line (creaseLines' code, "d|e" or "4|5"). */
  line?: string;
  /** Folio's Revision: the two moves crossed out, its own and then the crowd's (UCI). */
  moves?: string[];
  /** Timber's Gnaw: the scraps the pawn made (its square: `square`; none to gnaw: no square). */
  scraps?: number;
  /** Dash's Clock Slap: the ms it took from your clock (`bank`: from the time bank, else off your next move's clock). */
  ms?: number;
  bank?: boolean;
  /**
   * Dash's Time Scramble: how many of your moves it covers (`count`) and the seconds each gets; his flag: the move played for you, and
   * on a time bank (`count`) its count toward the timeout limit (from 1). The Stranger's finisher: his held move.
   */
  count?: number;
  seconds?: number;
  move?: string;
  /** Don Dough's opening comment: the library's name for your opening (none: his fallback line). */
  opening?: string;
  /** Chandy's upgrade: the rifle's stage now (1-5), and the move it unlocked (none after all five are). */
  stage?: number;
  unlock?: ChandyMove;
  /** A Battle Tower piece item's landing (`item`): which item (an id of TOWER_SHOP.items). */
  item?: string;
  /** The Dice Block's moment (`dice`, `diceCast`): its roll as it landed (MatchState.towerItems' `roll`, with `done`). */
  dice?: DiceRoll;
  /** Several bosses (the view's moments queue only, never kept): the boss who cast it, by id (audit 2, finding 1). */
  boss?: string;
}

/** The settings behind the God King's Last Stand. */
export type LastStandSettings = Pick<
  Settings,
  "lastStandLoss" | "lastStandChargedExtra" | "lastStandLossFloor" | "lastStandDecayMoves" | "lastStandFrom" | "lastStandShareBelow" | "lastStandShare" | "lastStandFromMove"
>;

/**
 * The God King's Last Stand: how big a mistake it takes (points of expected score given away against the best
 * move), with the crowd's best move worth `best` (its expected score, 0-1), after `crowdMoves` crowd moves without
 * one. The plain bar starts at lastStandLoss, a little higher while he still has charges, and falls in a straight
 * line to lastStandLossFloor over lastStandDecayMoves crowd moves, so a long game without a disaster still sees him
 * step in for a smaller one. While the best move is worth under lastStandShareBelow, the bar is a share
 * (lastStandShare) of the chances left, when that's lower: from 25%, a move that throws away half of them (12.5
 * points) is a disaster, though no move there can give away the plain bar's 35 (Eric, Oct 10).
 */
export function lastStandBar(best: number, crowdMoves: number, charges: number, s: LastStandSettings): number {
  const decay = Math.max(0, 1 - crowdMoves / Math.max(1, s.lastStandDecayMoves));
  const bar = s.lastStandLossFloor + (s.lastStandLoss - s.lastStandLossFloor) * decay + (charges > 0 ? s.lastStandChargedExtra : 0);
  const left = best * 100;
  return left < s.lastStandShareBelow ? Math.min(bar, s.lastStandShare * left) : bar;
}

/**
 * Whether the crowd's played move calls for the Last Stand: it gave away at least the bar (`loss`, in points; see
 * lastStandBar), and the position wasn't already lost (the best move was worth at least lastStandFrom, `best`
 * being the mover's expected score after it, 0-1). The engine's judgment decides, not the material: a sacrifice it
 * likes gives nothing away. Never on the crowd's first lastStandFromMove moves of the battle (Eric, Nov 2):
 * `crowdMoves` is the crowd's moves already played in this battle, so the move being judged is its crowdMoves + 1th,
 * and with lastStandFromMove 5 the first one he can save is the 6th (crowdMoves 5). Once per game: the caller checks
 * he hasn't fallen already.
 */
export function lastStandDue(loss: number, best: number, crowdMoves: number, charges: number, s: LastStandSettings): boolean {
  return crowdMoves >= s.lastStandFromMove && best * 100 >= s.lastStandFrom && loss >= lastStandBar(best, crowdMoves, charges, s);
}
