/**
 * Every tunable in HunChess lives here, so playtest changes never
 * touch game code. Starting values come from buildspec.md.
 */
import type { ChallengeId } from "./challenges.ts";
import type { RideId } from "./crates.ts";

export type ScoreCarry = "reset" | "carry";

/**
 * How the move that continues a board is chosen from the group's picks:
 * - random: each pick is one ticket (the original spec)
 * - popular: the move most players picked (a tie is drawn among the tied moves); with `crowdPlayedFromTop` over 1 (50 v 50),
 *   one of the most-picked few, by their picks (crowdTopOdds)
 * - best: the best move picked (a tie is drawn)
 * - weighted: a draw where better moves get more tickets (see drawWeightPoints)
 */
export type DrawRule = "random" | "popular" | "best" | "weighted" | "party";
export const DRAW_RULES: readonly DrawRule[] = ["random", "popular", "best", "weighted", "party"];

/** Game modes: Classic (many boards, players rotate) and Crowd (everyone on one board, the crowd's picks decide the move). */
export type GameMode = "classic" | "crowd";
/** What the first screen offers: Classic, Crowd (50 v 50), and the boss raid (a Crowd variant). */
export type ModeChoiceId = GameMode | "raid";

/**
 * How a Crowd 50 v 50 match ends (chosen by the pre-game vote):
 * - team: the top 8 play on, 4v4 with teammates taking turns, shrinking to 3v3 and then 2v2, which plays to the end
 * - boss: the top 4 team up on a fresh board against the Hidden Boss (Eric, Oct 14: always him, `crowdFinalBoss` in boss.ts)
 * - duel: the best player on each side plays 1v1 to the end
 */
export type FinalFormat = "team" | "boss" | "duel";

/**
 * How a Crowd 50 v 50 team's move is picked since the rework (the vote "How are moves picked?", Eric, Nov 16; CROWD_PICK):
 * - strong: the judge's best of the team's 3 most-picked moves, or one as good (within 3% expected score), drawn
 * - majority: the old 50 v 50's draw (Eric, Nov 17): the most-picked at 70% of the picks or more, always; else one of the top 3
 *   by their picks (crowdSureShare, crowdPlayedFromTop, crowdTopOdds)
 * - chaos: any move the team picked, each equally likely
 */
export type CrowdPick = "strong" | "majority" | "chaos";

/** One 50 v 50 cut since the rework (CROWD_CUTS): after Black's move `after` (the game's move number), `keep` a side stay in. */
export interface CrowdCut {
  after: number;
  keep: number;
}

/**
 * How a Crowd 50 v 50's game starts (the pre-game vote "How does it start?", Eric, Oct 24): the usual starting position,
 * a balanced named opening `CROWD_START.randomOpeningMoves` moves in, or Freestyle (FIDE's name for Chess960: the back-row
 * pieces shuffled, a seeded start, never the usual one).
 */
export type CrowdStart = "normal" | "random" | "freestyle";

/** The start vote's numbers: how many moves per side a random opening is played in before move 1 of the vote's game. */
export const CROWD_START = {
  randomOpeningMoves: 4,
} as const;

export interface Settings {
  mode: GameMode;
  /**
   * Crowd: two teams, 50 v 50, each playing one side all game. False only in a boss raid (RAID_SETTINGS): everyone
   * picks the crowd's moves against the boss.
   */
  crowdTeams: boolean;
  /** Crowd 50 v 50: before the game, everyone votes on how it ends and how fast it is (see votes.ts). */
  augments: boolean;
  /** Crowd: after each cut, players vote on the next round's move clock (more time, same, less time). Off since the pre-game votes. */
  cutClockVote: boolean;
  /** Crowd 50 v 50: how the match ends (set by the pre-game vote). */
  finalFormat: FinalFormat;
  /**
   * Pre-game votes: seconds to vote, and how long each result shows (it starts with everyone who didn't vote walking
   * to the winner, then the winner's banner).
   */
  voteSeconds: number;
  voteResultSeconds: number;
  /**
   * Pre-game votes: the share of bots that don't vote. When time's up they join the winner with everyone else who
   * didn't vote (people too: "Didn't vote? You're with the crowd").
   */
  voteBotSkip: number;
  /** Pre-game votes: your pawn on the vote board, this many times the size of everyone else's (Eric: "10-15% bigger if that"). */
  voteYouScale: number;
  /** Team final: players per side at each step (the last step plays to the end of the game). */
  teamFinalSizes: readonly number[];
  /** Team final: moves each player makes before a step's weakest player on each side goes out. */
  teamFinalMovesPerStep: number;
  /** Team final and duel: the most moves before the game is adjudicated by the engine (a safety cap). */
  finalMaxTurns: number;
  /** Boss battle: crowd moves between the boss's strikes, and how many survive its strikes at least. */
  bossKillEvery: number;
  bossMinSurvivors: number;
  /** Boss battle: the most crowd moves before the game is adjudicated by the engine. */
  bossMaxMoves: number;
  /** Boss battle: the boss's strength over the crowd's weighted rating, and its limits (Stockfish UCI_Elo). */
  bossEloOffset: number;
  bossEloRange: readonly [number, number];
  /** Boss battle: the boss's search budget per move. */
  bossNodes: number;
  /** Boss raid (a mode of its own): up to 50 players against a boss, no bots, from the starting position. */
  raid: boolean;
  /** Boss raid: the boss's strength, set from the lobby's ratings when it starts (0: from the crowd, as in 50 v 50). */
  bossFixedElo: number;
  /**
   * Which boss (a BOSS_ROSTER id): the one picked, if it's playable; "" for a random playable boss, not `bossAvoid`
   * when there's another (your last boss solo; online, the one most of the lobby met last).
   */
  bossId: string;
  /**
   * Several bosses on one side (the Battle Tower, PR 6: a runner option and a test switch until the tower's rules deal them):
   * 2 or 3 BOSS_ROSTER ids with powers, in the order they take turns. A raid then starts with them all (`bossId` unused).
   * Unset or one: one boss, as ever.
   */
  bossIds?: readonly string[];
  /**
   * A Battle Tower floor (core tower.ts; set only by its start path, `startFloor`, from the run's deal): every boss on it plays
   * the floor's strength (`floorStrength`: Maia at the floor's rating, Stockfish from BATTLE_TOWER.stockfishFrom, its best from
   * the floor after its ceiling), with no roster offset and no difficulty, a party at the same ratings. Unset: not the tower.
   */
  towerFloor?: number;
  /**
   * A boss battle on the device off the tower (Boss alone, a Solo raid) against the Stranger (Eric, Dec 17: "as far as you've gotten is
   * how many ults he has"): how many of his ultimates your Battle Tower climbs have won, 0 to 3 (core tower.ts ultimatesWon: one for each
   * floor of his at or under your best floor won, BATTLE_TOWER.soloUltimates in order). Each comes at most once a battle, in an order
   * drawn from the battle's seed; 0: none. Set by the app alone (the test switch ?ults=N too). Unset: his storm, as online.
   */
  strangerUlts?: number;
  /**
   * The Battle Tower's piece items carried into this floor (the seal's shop, step 2; chess tower-items.ts): each holder's one item (an
   * id of TOWER_SHOP.items), `holder` solo's "you" or a party member's account id, in seat order. Set only by the server as the floor
   * begins (tower.ts: the fight's `item`, a party's preparePartyFloor). Unset: none. `off` "climb": Queen's Return held into a floor of a
   * climb that has had one (TOWER_SHOP's "1 a climb", the review of #1318, m1): it never lands, and the God King's menu greys it with why.
   */
  towerItems?: readonly { item: string; holder: string; seed?: number; off?: "climb" }[];
  /**
   * Test switch (?dice=FACE or ?dice=MOVE; TEST_SWITCHES, a test game): the Dice Block's roll comes up that face (pawn, knight, bishop,
   * rook, queen, boss) or that boss move (an id of TOWER_SHOP.dice.moves) whenever it can land (core diceDraw's `force`).
   */
  towerDiceTest?: string;
  /**
   * Test switch, a solo floor on a server with TEST_SWITCHES on (Eric's preview; never production, an admin's included: ?unlimited=1,
   * app test-switches.ts unlimitedSwitch): the Dice Block refills. Once a roll has landed, Roll is live again (the next roll replaces it,
   * its hold ending), each drawn afresh (DiceRoll's `n`), and the device never reports its use, so the server keeps it for the next floor.
   * Eric, Dec 9: "give me infinite dice blocks in my inventory to test with, if I use one it just refreshes in my item menu during the game".
   */
  towerUnlimitedTest?: boolean;
  /**
   * The draw rule "party"'s tie (partyMove): with no majority, another tied move within this many centipawns of the engine's best
   * may be played instead, one of them at random. Unset: BOSS_PARTY.closeCp (30). The Battle Tower's party sets 0 (TOWER_PARTY):
   * Eric's "followed by best engine move if draws", always the best.
   */
  partyCloseCp?: number;
  bossAvoid: string;
  /**
   * Bosses resting (kill switches: pauses.ts), by id: never met, at random or picked (a picked one is replaced by a
   * random one), nor in the Crowd's boss final (another boss takes his place). Set by the server for a lobby, by the
   * app for a solo game.
   */
  bossesOff?: readonly string[];
  /** Test switch (?power=freeze|blizzard|pie|funhouse|sparkler|candle): that power comes at once (an ultimate after its warning). */
  bossPowerTest: string;
  /**
   * Test switch, solo (?mate=1): the boss battle starts after 1.f3 e5 2.g4 with the crowd White and the boss to move, and
   * the boss plays a mate in one whenever it has one: its attack on the crowd's king, then the result, at once. Not with a
   * boss whose first move is a power's (Wrangler's long pull; Sawyer's pawn move for his split): that first move comes
   * first, so name a boss with ?boss= (e.g. hollow) wherever the mate must come at once (2026-11-09-boss-result-red.md).
   */
  bossMateTest?: boolean;
  /**
   * Test switch, solo (?ult=0): the boss has no ultimate this battle (his powers' noUlt, as a Battle Tower floor's Wrangler: the meter
   * empty and dimmed), for a test of his passive alone that the danger line (dangerBosses) would otherwise cut into.
   */
  bossNoUltTest?: boolean;
  /**
   * Test switch, solo (on in every e2e page, the harness's default; ?spare=0 off, ?spare=1 on: the app's spareSwitch): the
   * boss never plays a move that ends the game (mate, stalemate, a draw on the board) while he has another, so a battle a test plays
   * lasts until the test ends it (resign, ?mate=1, endBattle). Five e2e flakes, Nov 27 to Dec 4: the boss won while the test still
   * needed the game (docs/decisions/2026-12-07-boss-spares-tests.md).
   */
  bossSpareTest?: boolean;
  /**
   * Test switch, solo (?paint=1 or 2, with ?boss=smudgy): the battle starts with Smudgy's rook already hidden on d7 and the
   * crowd's king able to step into its line (bosses/smudgy.ts, PAINT_TEST): the e2e's way to a move refused for the painted
   * piece. His moves are scripted: 1, the rook steps like a pawn, then strikes; 2, it steps twice like a pawn (to be taken).
   */
  bossPaintTest?: 1 | 2;
  /** Solo's difficulty (BOSS_DIFFICULTY): Elo on top of the boss's strength, within what the engine plays (0 online). */
  bossDifficulty: number;
  /**
   * Boss alone's difficulty as Maia's rating (BOSS_DIFFICULTY's `maia`): the boss picks its moves at it, whatever the
   * strength (bossBrainFor's `alone`). 0: none (every other battle, a test link's fixed tier).
   */
  bossAloneMaia: number;
  /** Testing, solo only (?wip=1): `bossId` may be a boss whose powers are built but whose art isn't yet (placeholders). */
  bossUnfinished: boolean;
  /**
   * Testing, admins only, Boss alone: `bossId` may be a boss hidden from players (BossDef.adminOnly: the Hidden Boss,
   * Eric, Oct 14: "for testing available in boss mode with bots for now"). Off everywhere else. (The Crowd's boss final
   * meets him for everyone without it: `crowdFinalBoss` in boss.ts; and the fight from his room in the town, set by the
   * server alone: hiddenRoomSettings, Nov 13.)
   */
  bossHidden?: boolean;
  /**
   * The Hidden Boss starts in his child form (RECLUSE_CHILD), then a new match against his adult form once the child is beaten.
   * Set where he's fought, from his forms (recluseChildFirst): his room's fight (hiddenRoomSettings), the Crowd's boss final
   * (modeSettings("crowd")) and solo; `?form=adult`, a test switch (solo and a lobby's), starts at his adult form.
   */
  recluseChild?: boolean;
  /**
   * Test switch, solo (?win=1): the boss battle starts after 1.e4 e5 2.Bc4 Nc6 3.Qh5 Nf6 with the crowd White to move,
   * so Qxf7 mates the boss at once (to see a boss beaten: the Hidden Boss's collapse).
   */
  bossWinTest?: boolean;
  /**
   * Test switch, solo (?item=1; a Battle Tower floor carrying a piece item): the battle starts after 1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.Nf3
   * Nf6 (your e-pawn gone, b1 and g1 empty) with you White to move, and the item's own rule (the Bishop's move 10 and 2 pawns down, the
   * Knight's move 12 and 2 pawns down) holds at once: it lands as your first turn begins (chess tower-items.ts).
   */
  towerItemTest?: boolean;
  /**
   * Testing only (e2e): the Hidden Boss's cutscene's hold (ms) instead of RECLUSE_CUTSCENE.holdMs; the scene plays sped up to fit it
   * (fitCutscene). Solo: `?cutscene=SECONDS`; online: the lobby server's CUTSCENE_HOLD_MS where TEST_SWITCHES is on.
   */
  cutsceneHoldMs?: number;
  /**
   * Test switch, solo (?carrots=N, 0 to 5, with ?boss=hopper&power=carrotpatch): Chub & Chirp's cast plants N carrots
   * each a step from one of his pieces and out of the crowd's reach, and the rest each a step from one of the crowd's
   * and out of his, and his race brain takes a carrot whenever a move of his pulls one (BossRace.eager; a slip's turn too:
   * MatchRunner.bossMoveKind): each side
   * pulling its own, his spin comes on N carrots (5: his fifth wins the battle). The e2e's and the previews' way to a
   * given count (docs/decisions/2026-10-18-hopper-wired.md).
   */
  bossCarrotTest?: number;
  /**
   * Test switch, solo (?seeds=N, 0 to 10, with ?boss=gardener): the hippo gardener has exactly N seeds waiting at every
   * watering, whatever the clock says (his meter shows N): the e2e's, the sims' and the boss kit's way to a set count
   * (docs/decisions/2026-10-21-gardener-rules.md).
   */
  bossSeedTest?: number;
  /**
   * Test switches, solo (with ?boss=tiger; docs/decisions/2026-10-23-tiger-rules.md): ?balloon=<pawn|knight|bishop|rook|queen|fakequeen>,
   * every balloon of the circus tiger's that shape (never a dud, but the fake queen, which always pops); ?stage=N (1 to 4),
   * every balloon goes on N stages blown already (4: ready at once, so it lands or pops at the end of that same turn);
   * with ?boss=bramble, any stage (or ?power=honey) has a honey bubble waiting at every turn, and ?balloon= makes every bubble that piece: a
   * pawn lands each time it can, any other pops.
   */
  bossBalloonTest?: "pawn" | "knight" | "bishop" | "rook" | "queen" | "fakequeen";
  bossStageTest?: number;
  /**
   * Test switch, solo (with ?boss=clown&power=stack; docs/decisions/2026-12-14-boingo-stack.md): ?stack=N (0 to 8), Boingo's tower plays
   * your run for you, N rows straight up then a miss (core stackTapsFor), each tap as its row reaches the column, so a test or a still
   * sees a real run land on a height.
   */
  bossStackTest?: number;
  /** Boss battle: the King's strike makes the boss's next move one that loses this many points (from its top moves). */
  kingStrikeLoss: readonly [number, number];
  /**
   * Boss battle: how long the King's strike takes on screen (ms), commanding it from his spot (KING_COMMAND in
   * boss-timing.ts: it must cover his last slash). The move clock stands still meanwhile. Summoned onto the board
   * (`kingOnBoard`) it takes KING_SUMMON.strikeMs instead.
   */
  kingStrikeMs: number;
  /**
   * Boss battle: the God King's old way of acting, summoned onto your king's square (bolts converging, a beam, he
   * takes the king's place, walks with a king move, leaves in holy light). Off since Eric's Oct 9 polish: he acts from
   * his spot by the board. Kept, unused, for later.
   */
  kingOnBoard: boolean;
  /** Boss battle, the King (the crowd's champion): charges from the ten's leftover power-ups (one per this many, 1 to kingChargesMax). */
  kingPowerUpsPerCharge: number;
  kingChargesMax: number;
  /** Bots call the King when the crowd's popular move loses at least this many points, and back a human's call with this chance. */
  kingBotLoss: number;
  kingBotFollow: number;
  /**
   * Boss battle, the God King's Last Stand (once per game): when the crowd's played move gives away at least the
   * bar (points of expected score against the best move), he takes the blow and the move is undone. The bar starts
   * at lastStandLoss (plus lastStandChargedExtra while he still has charges) and falls linearly with every crowd
   * move to lastStandLossFloor, reached after lastStandDecayMoves crowd moves. Never when the best move was worth
   * less than lastStandFrom (a position that's already lost isn't saved; set it over 100 to turn him off, in tests).
   * While the best move is worth less than lastStandShareBelow, the bar is a share of the chances left instead
   * (lastStandShare of them), when that's lower: a weak position has fewer points to lose (Eric, Oct 10: from 25%
   * no move can give away 35 points, so the plain bar alone could never call him there).
   */
  lastStandLoss: number;
  lastStandChargedExtra: number;
  lastStandLossFloor: number;
  lastStandDecayMoves: number;
  lastStandFrom: number;
  lastStandShareBelow: number;
  lastStandShare: number;
  /**
   * No Last Stand on the crowd's first this many moves of the battle; from the next one on, as above. It counts the
   * moves played in this battle, whatever the opening (a Random opening, Freestyle, a battle that starts from a game in
   * progress). The test switch (?laststand=1) still calls him on any move. Eric, Nov 2: "sometimes it triggers on the
   * first move… it doesn't matter if it's a random position opening like Fischer Random or a piece gets eaten or
   * whatever… always hard set each side five moves in no matter what before it will even look to make a save… it can
   * literally be disabled until it detects that you've played five moves and then it can flip on."
   */
  lastStandFromMove: number;
  /**
   * The Last Stand: he falls with his charges unspent, and leaves them to the crowd. Every player still in gets this
   * many power-ups (the engine's top 3 moves, as in Crowd) for each charge he had left.
   */
  lastStandPowerUps: number;
  /** Boss battle: below this strength the boss sometimes slips (up to this chance): a small deliberate inaccuracy, never a blunder. */
  bossStumbleBelow: number;
  bossStumbleMax: number;
  /** Boss battle: a slip gives away this many points (from its top moves; the one nearest the middle). */
  bossSlipLoss: readonly [number, number];
  /**
   * Boss battle, the blunder guard: no boss move may give away more than this many points of expected score, nor
   * more than this much in log-odds (the same guard in a position that's already won or lost, where points shrink).
   * Stockfish's own limited strength hangs pieces; a move that would is swapped for a slip.
   */
  bossMaxLoss: number;
  bossMaxLogitLoss: number;
  /**
   * The re-check (reports/judge-accuracy.md): picked moves that lose between these many points are searched
   * again, deeper, before they cost anyone (the most picked first, up to recheckMax, at recheckNodes).
   */
  recheckLoss: readonly [number, number];
  recheckMax: number;
  recheckNodes: number;
  /**
   * Close calls that can decide a cut (online, re-checked on the engine server): picks by players whose stage score
   * is within recheckCutPoints of the cut line are re-checked first, over this wider range of losses, up to
   * recheckCutMax moves a board (on top of the usual ones, up to recheckMax in all when there are fewer).
   */
  recheckCutLoss: readonly [number, number];
  recheckCutMax: number;
  recheckCutPoints: number;
  /** Augments: seconds added or taken per vote, and the clock's limits. */
  clockStepSeconds: number;
  clockRange: readonly [number, number];
  lobbySize: number;
  groupSize: number;
  /** The longest a single move may take (seconds), so a round never waits long for anyone. */
  moveClockSeconds: number;
  /**
   * A move clock that changes with the move number instead (none today: the Variable speed that had one is gone, Oct 13,
   * 2026). Empty: every move gets moveClockSeconds. Read the clock with moveClockAt, never one of these two directly.
   */
  moveClockSteps: readonly ClockStep[];
  /**
   * Boss alone (a raid with nobody else in the crowd) plays on Boss Battle's clock, BOSS_CLOCK (10 + 10; Eric, Oct 30: "a
   * normal time control for all bosses probably just 10 min + 10 per move"; it replaces his Oct 21 untimed one). On in
   * RAID_SETTINGS; a Solo raid (with bots) keeps the raid's clock, and a test link's ?clock= turns it off.
   */
  bossAloneClock?: boolean;
  /**
   * The battle is on a time bank that loses on time (BOSS_CLOCK): a move that empties the bank isn't played, and the boss
   * wins on time, as under the Hidden Boss's bullet clock. Set with the bank by bossClockSettings, never alone.
   */
  bossClock?: boolean;
  /**
   * The whole battle on one clock of this many seconds (the Abominable Snowman's match, SNOWMAN_MATCH; Eric, Dec 21: "a timer that
   * never stops running, there are no turn timers"): it starts as the battle's first turn begins and runs through both sides' turns,
   * never stopping, not even for the God King's strike. Out of time is a loss, wherever it runs out. The bank (with `bossClock`, no
   * increment, no move clock of its own) only mirrors it (the runner's startMatchClock). Set by matchClockSettings, never alone.
   */
  bossMatchClockSeconds?: number;
  /**
   * A Boss Battle party (part 2): any one member's call for the God King acts for the team (his move, his strike), as
   * the charges are the team's; a raid needs more than half the crowd.
   */
  kingAnyCall?: boolean;
  /**
   * Boss Battle (alone and in a party) has no boss strikes (Eric, Oct 31: "we got to get rid of the strike down thing
   * altogether. That's only for the 50-person mode"): nobody is ever knocked out, and no count to a strike shows. Raids
   * and the Crowd keep theirs.
   */
  bossNoStrikes?: boolean;
  /**
   * Hollow in Boss alone (Eric, Nov 5): his ten bulbs instead of points. Each wrong move into the dark puts one out; at
   * BOSS_POWERS.darkBulbForced (3 and 7) the dark plays a bad move for you; at darkBulbs (10) you lose. Set as the battle
   * begins (the rules keep it in his powers' `strand`, so a battle keeps the rules it began with). Solo only: crowds,
   * raids and parties keep the points (Eric, Nov 5: "bulbs only apply in solo for now to avoid a griever spamming bad
   * moves").
   */
  hollowBulbs?: boolean;
  /** Testing (?bulbs=N): Hollow's strand starts with N of its bulbs already out (to reach 3, 7 and 10 fast). */
  hollowBulbsOut?: number;
  /** Testing (?darkblock=2 or 3): his first cover of the dark brings a block of that size too (his 2 x 2, or his 3 x 3). */
  hollowBlockTest?: 2 | 3;
  /** Pre-game votes: whether a player may move their pawn to another zone after voting (Eric: one vote each, for now). */
  voteChangeAllowed: boolean;
  /**
   * Each player's time bank for the whole match (seconds). Thinking time comes out of it. With timeIncrementSeconds and
   * moveClockSeconds it makes a chess time control: Crowd 50 v 50's clock vote sets all three (votes.ts).
   */
  timeBankSeconds: number;
  /**
   * Added to the bank at the start of every move (seconds), so even an empty bank leaves this long to move. What a move
   * doesn't use stays in the bank, as a chess clock's increment does.
   */
  timeIncrementSeconds: number;
  /** Power-ups (reveal the engine's top 3 moves): how many each player starts with. */
  powerUpsAtStart: number;
  /** Power-ups added for every player who survives a cut. */
  powerUpsPerStage: number;
  /** Most power-ups a player can hold (extra ones earned at a full hand are lost). */
  powerUpsMax: number;
  /** Bots use a power-up when the second-best candidate loses at least this many points. */
  botPowerUpLoss: number;
  /** Each player keeps one color for a whole stage, swapping at stage breaks (needs 2+ boards). */
  colourPerStage: boolean;
  /** A pick arriving this long after the deadline still counts. */
  lateGraceMs: number;
  /** The reveal before the chosen move plays: everyone's moves, then selecting the move. */
  revealSeconds: number;
  /** After the reveal, time for the drawn move to animate before the next round. */
  drawnMoveSeconds: number;
  /**
   * A new board's settling-in time before the move clock starts: a short
   * countdown while the last few moves replay.
   */
  boardIntroSeconds: number;
  /** How long the grid of openings plays before the first round. */
  openingShowSeconds: number;
  /** Multiplayer: how long the stage-break standings show (solo waits for a tap). */
  stageBreakSeconds: number;
  roundsPerStage: number;
  /** Rounds in stage 1, before the first cut: longer, so one bad start doesn't knock anyone out. */
  firstStageRounds: number;
  /**
   * Rounds in each knockout stage in turn, when a mode's stages differ (Crowd 50 v 50: CROWD_STAGE_ROUNDS); the last entry
   * covers later stages. Set and not empty, it replaces `firstStageRounds` and `roundsPerStage` (`roundsInStage`); a
   * test's `?rounds=` empties it.
   */
  stageRounds?: readonly number[];
  /** Players knocked out at the end of each knockout stage; the 2v2 final follows. */
  knockoutsPerStage: readonly number[];
  scoresBetweenStages: ScoreCarry;
  missedMoveScore: number;
  /** Draw rule per knockout stage (the last entry covers later stages). */
  drawRuleByStage: readonly DrawRule[];
  /** Weighted draw: a pick's tickets halve for roughly every this-many × 0.7 points of loss (exp(-loss / this)). */
  drawWeightPoints: number;
  /**
   * The "popular" rule's played move. 1: the most picked (a tie drawn among the tied). More (Crowd 50 v 50's 3, Eric,
   * Nov 2: "if say 45 people castle it will most likely castle but might play one of the other moves"): one of the
   * this-many most-picked moves, each with the odds of its picks over theirs (crowdTopOdds; 45 / 3 / 2 plays 90% / 6% /
   * 4%). Boss battles keep 1.
   */
  crowdPlayedFromTop: number;
  /**
   * With `crowdPlayedFromTop` over 1: when the most-picked move has at least this share of the team's picks, it's played,
   * always, a blunder too (Eric, Nov 4: "10 people on white, a 7-2-1 split, the 7 should always win, but a 6-3-1 could
   * go to the 3"; 50 v 50's 0.7). Below it, the draw (crowdTopOdds). Only real picks count, never a miss's pick made for
   * it (CrowdMisses). 1: only a unanimous pick is sure.
   */
  crowdSureShare: number;
  /**
   * Crowd 50 v 50 since the rework (Eric, Nov 16; CROWD_REWORK): how a team's move is picked, set by the vote "How are moves
   * picked?" (votes.ts; nobody votes: Strong). With the "popular" draw rule it takes the place of `crowdPlayedFromTop` and
   * `crowdSureShare` (CrowdPick, CROWD_PICK). Unset: as before.
   */
  crowdPick?: CrowdPick;
  /**
   * Crowd 50 v 50 since the rework (CROWD_REWORK): one game played to its end, with equal cuts from each side down to a 1 v 1
   * (CROWD_CUTS: after which move, how many a side are kept). Set, it decides each stage's length (roundsInStage: by the game's
   * move number, to the move limit after the last cut) and each cut's size (cutPlan), and the match never enters a final
   * (isFinal). `knockoutsPerStage` goes with it (crowdCutKnockouts). Unset: the endings as before.
   */
  crowdCuts?: readonly CrowdCut[];
  /** With `crowdCuts`: the share of their score each survivor keeps at a cut (the soft reset; 2 decimals). Unset: all of it. */
  crowdCarry?: number;
  /** With `crowdCuts`: the game ends after Black's move this-many (crowdLimitReached), and the judge's verdict decides. */
  crowdMoveLimit?: number;
  /** At the move limit: the side at this expected score or more wins (crowdLimitVerdict); neither: a draw. */
  crowdLimitWin?: number;
  /**
   * With `crowdCuts`: the two votes during the game (CROWD_MIDGAME: "Play on or start over?" after the first cut, "How much time
   * from here?" after the cut to 4 a side; midgameVoteAfter in votes.ts). Unset (raids, Classic, the `?augments=0` test switch): none.
   */
  crowdMidgame?: CrowdMidgame;
  /**
   * Set by a restart (the vote "Play on or start over?"): stage `stage` counts its plies from the new game's move `move` (its dealt
   * opening's moves a side: 0, or Random opening's 4) instead of the last cut's, so the cuts stay at their move numbers on the new
   * game's board (crowdStageRounds).
   */
  crowdStageFrom?: { stage: number; move: number };
  /** The time vote's Extra time won: each player still in has their extra 30 s (PlayerState.extraTimes; CROWD_MIDGAME). */
  crowdExtraTime?: boolean;
  /** Opening moves per side played on each board before the first round (0-10, a lobby setting). Boards where Black starts get one ply more. */
  openingMoves: number;
  /**
   * Boss raid: from a named opening `openingMoves` in, as raids were until Oct 21 (tests that need a book position use it;
   * a boss whose gimmick is openings may later). Off: every raid starts from the starting position (Eric, Oct 21).
   */
  raidOpening?: boolean;
  /**
   * Crowd 50 v 50: how the game starts (the pre-game vote, CrowdStart). Unset is "normal". The runner sets the board up
   * from it before move 1 (MatchRunner.patchSettings); Random opening also sets `openingMoves`.
   */
  crowdStart?: CrowdStart;
  /** A line qualifies if the side to move's expected score at its end is inside this window. */
  openingBalance: readonly [number, number];
  engineNodes: number;
  engineHashMb: number;
  botCandidateMoves: number;
  /**
   * Bot skill temperatures T (in points of loss), strongest to loosest. Since Nov 1 a lobby's bots get the temperature
   * of their rating (BOT_LOBBY, botStrength), never tighter than this range's first number (the ?weakbots=1 floor);
   * botSkillSpread (the sims) still spreads skills evenly on a log scale across it.
   */
  botSkillRange: readonly [number, number];
  /**
   * Solo's bot level (home's 50 v 50 Bots, the Bot level box; Eric, Nov 9): the average rating its bots are drawn around (BOT_LEVELS),
   * or "random" (each bot's rating uniform over BOT_LOBBY.ratings' range). Unset: BOT_LOBBY's own curve, as before (online lobbies).
   */
  botLevel?: number | "random";
  /**
   * Solo's party (Eric, Dec 17; SOLO_PARTY): the bots you brought into a Boss Battle, each its name and the rating its slider set, in
   * seat order behind you. Set: they're the battle's only other players, each picking at that rating (botSkillForRating). Solo only.
   */
  soloParty?: readonly SoloBot[];
  botRandomMoveChance: number;
  /** Crowd 50 v 50's bots (CROWD_BOTS): spread over the good lines with each turn's shared lean. Unset: botPick as before. */
  crowdBots?: CrowdBotSpread;
  /**
   * Crowd 50 v 50's misses (CROWD_MISSES, Eric, Nov 4): a pick made for a player who picks nothing, the score a miss
   * gets, and the removal for being away. Unset or null (every other mode, and the `?afk=0` test switch): a miss
   * scores as before (missedMoveScore, or CrowdScoring.missCaps) and nobody is removed for it.
   */
  crowdMisses?: CrowdMisses | null;
  /** Bots' recorded thinking time, for tie-breaks (seconds). */
  botThinkSeconds: readonly [number, number];
  /** The 2v2 final: moves each finalist makes (fewer if the game ends first). */
  finalMovesPerPlayer: number;
  /** In the final, a missed move counts as this many points of loss. */
  finalMissLoss: number;
  /**
   * Testing only (the ?weakbots=1 switch, WEAK_BOTS): people rank above bots in the standings, so every cut takes bots
   * first. Never for players.
   */
  peopleFirst?: boolean;
  /**
   * Crowd 50 v 50's scoring (CROWD_SCORING: the soft cap by stage, shared-blunder relief, streaks, rare brilliant
   * finds, the bubble grace). Unset: every other mode scores as before.
   */
  crowdScoring?: CrowdScoring;
  /**
   * Match challenges (Eric, Dec 18; challenges.ts, docs/areas/match-challenges.md): this match's three by id, the mandatory one first.
   * Set by a solo boss battle's start (`matchChallenges`); kept with the battle, so a resumed one keeps its three.
   */
  matchChallenges?: readonly ChallengeId[];
}

/**
 * Crowd 50 v 50's scoring (Eric, Oct 23; docs/decisions/2026-10-24-crowd-scoring.md, measured in reports/crowd-scoring.md).
 * A pick's round score starts as today's (the group's average loss less its own, the opening allowance taken off), then:
 * - **shared-blunder relief**: a losing pick (`sharedFrom` points or more) made by at least `sharedMin` players, or by
 *   `sharedShare` of the group, counts its loss times (1 - `sharedK` x its share), never less than `sharedFloor` of it;
 * - **the soft cap**: a smooth curve (`capCurve`) that keeps a score inside +-cap, a bigger miss still scoring worse than a
 *   smaller one. The cap widens by stage: `cap[i]` from the match's stage `capFrom[i]` (stage 0 is before the first cut),
 *   null for none. A pick that gives up a piece (`uncapPawns` of material) by the exchange check takes a minus score
 *   uncapped;
 * - **streaks**: a strong move is one within `streakStrong` points of the engine's best (its raw loss); strong moves in a
 *   row make a streak, which any other pick or a miss ends. From `streakFrom` in a row a strong move earns
 *   `streakBonus[n - streakFrom]` (the last entry from then on), added after the cap. Streaks count from the player's
 *   `streakFromMove`th picked move on the usual start, from the first in Random opening and Freestyle;
 * - **brilliant finds** (`brilliance`, the rest giving away `brilliantMinGap` points or more): `brilliantBonus` and a
 *   shoutout, only when rare: `brilliantMaxFound` or fewer found it, or exactly one when `brilliantFewLeft` or fewer picked;
 * - a miss scores `missCaps` times the stage's cap below zero (missedMoveScore when there's no cap);
 * - every round score is kept to 2 decimals, and at a cut (not the last) anyone within `cutGrace` points of the last
 *   player through goes through like an exact tie (what that leaves over carries, as cutCarry).
 * The FAQ and the screens read these numbers from here.
 */
export interface CrowdScoring {
  cap: readonly (number | null)[];
  /**
   * The soft cap's curve: "tanh" (cap x tanh(x / cap): close to the score while small, then flat near the cap, so big
   * misses all read about -cap) or "ratio" (x / (1 + |x| / cap): eases in sooner and never quite flattens, so a bigger
   * miss always shows a little worse, even to 2 decimals).
   */
  capCurve: "tanh" | "ratio";
  capFrom: readonly number[];
  /**
   * A raid (no cuts, so no stages): the cap widens by the crowd's move instead, `cap[i]` from crowd move `capFromMove[i]`
   * (1 up: the raid's first crowd move is 1). Unset: by stage (`capFrom`).
   */
  capFromMove?: readonly number[];
  /** A pick that gives up this many pawns of material or more by the exchange check (a piece) isn't capped. */
  uncapPawns: number;
  sharedFrom: number;
  sharedMin: number;
  sharedShare: number;
  sharedK: number;
  sharedFloor: number;
  /**
   * The relief only when at least this many on the team picked (real picks: a miss never counts, as the AFK rule's tally):
   * at 4 or fewer one pick is a quarter of them (`sharedShare`), so a lone pick would count as a crowd's shared blunder. The
   * director's call for the rework's small sides (4 v 4 to the 1 v 1), Nov 16; docs/decisions/2026-11-16-crowd-rework-runner.md.
   * Unset: at any size (a raid's crowd).
   */
  sharedMinPicks?: number;
  streakStrong: number;
  streakFrom: number;
  streakFromMove: number;
  /**
   * A move counts for streaks only when the group gave away this many points or more on average (raw loss); below it
   * the move plays itself (a decided game, every move scoring about the same) and a streak neither grows nor ends.
   * Unset: every move counts.
   */
  streakMinAverage?: number;
  /** Testing in the sim only: streaks count from the first cut. */
  streakFromCut?: boolean;
  streakBonus: readonly number[];
  brilliantBonus: number;
  /** A find is a shoutout only when the rest gave away this many points on average or more (`brilliance`'s minGap). */
  brilliantMinGap: number;
  brilliantMaxFound: number;
  brilliantFewLeft: number;
  missCaps: number;
  cutGrace: number;
}

export const CROWD_SCORING: CrowdScoring = {
  cap: [2, 3.5, 5, 8],
  capCurve: "ratio",
  // ±3.5 from cut 1 (move 11), ±5 from cut 2 (move 16), ±8 from cut 3 (move 20) and in the endings: about where they
  // came when a cut followed every move (moves 11, 15, 19; the cuts changed on Nov 1, docs/decisions/2026-11-01-crowd-cuts.md).
  capFrom: [0, 1, 2, 3],
  uncapPawns: 3,
  sharedFrom: 5,
  sharedMin: 3,
  sharedShare: 0.25,
  sharedK: 1,
  sharedFloor: 0.4,
  sharedMinPicks: 5,
  streakStrong: 2,
  streakFrom: 3,
  streakFromMove: 6,
  streakBonus: [0.25, 0.5, 0.75, 1],
  brilliantBonus: 1,
  brilliantMinGap: 35,
  brilliantMaxFound: 3,
  brilliantFewLeft: 10,
  missCaps: 2,
  cutGrace: 0.1,
};

/**
 * A raid's scoring (Eric, Oct 25: "Raids should use the 50 v 50 math: the dampers and the early forgiveness";
 * docs/decisions/2026-10-25-raid-scoring.md, measured in reports/raid-scoring.md): 50 v 50's, but a raid has no cuts, so
 * the cap widens by the crowd's move (`capFromMove`): +-2 for the first 10 crowd moves, as 50 v 50's first 10 picks,
 * then +-3.5, +-5 and +-8 from picks 11, 15 and 19 (where 50 v 50's cuts 1, 5 and 9 came until Nov 1; its cuts 1, 2 and 3 now). A raid often plays on in a decided game, where
 * every move is "strong", so a move counts for streaks only when the crowd gave away `streakMinAverage` points or more on
 * average. No bubble: nothing is cut. The boss's strike still goes by the points given away (strikeVictim), never by
 * these. Boss alone keeps the old scoring (BOSS_ALONE_SCORING).
 */
export const RAID_SCORING: CrowdScoring = {
  ...CROWD_SCORING,
  capFromMove: [1, 11, 15, 19],
  streakMinAverage: 1,
  cutGrace: 0,
  // (A raid's crowd keeps the relief at any size: the 50 v 50's small sides are the reason for sharedMinPicks.)
  sharedMinPicks: undefined,
};

/**
 * One step of a move clock that rises as the game goes on: from this move on, this many seconds a move. "Move" is the
 * move number the top bar shows ("Move 6"): White's and Black's first moves are both move 1.
 */
export interface ClockStep {
  fromMove: number;
  seconds: number;
}

/**
 * The move clock (seconds) on a move number: the step that move falls in (the first step before the schedule
 * starts), or moveClockSeconds when there's no schedule. Every place that sets a clock (solo, the lobby server, the
 * finals, the bots' timing, the timer on screen) goes through this.
 */
export function moveClockAt(s: Pick<Settings, "moveClockSeconds" | "moveClockSteps">, move: number): number {
  const steps = s.moveClockSteps ?? [];
  if (!steps.length) return s.moveClockSeconds;
  const sorted = [...steps].sort((a, b) => a.fromMove - b.fromMove);
  let seconds = sorted[0]!.seconds;
  for (const step of sorted) if (move >= step.fromMove) seconds = step.seconds;
  return seconds;
}

/**
 * The test switch `?pace=quick` (the e2e and playtests, test-switches.ts): a shorter reveal and less settling in, on top
 * of the mode's own pace. Players always play the mode's own pace (the Relaxed pace toggle went on Oct 15, 2026).
 */
export const QUICK_PACE: Record<GameMode, Partial<Settings>> = {
  classic: { revealSeconds: 3, drawnMoveSeconds: 2.5, boardIntroSeconds: 2 },
  crowd: { revealSeconds: 2, drawnMoveSeconds: 1.2, stageBreakSeconds: 4 },
};

export const DEFAULT_SETTINGS: Settings = {
  mode: "classic",
  crowdTeams: true,
  augments: true,
  cutClockVote: false,
  finalFormat: "team",
  voteSeconds: 8,
  // (4.2 s: the winner's banner a second longer, as every banner since Eric, Oct 15; was 3.2.)
  voteResultSeconds: 4.2,
  voteBotSkip: 0.1,
  voteYouScale: 1.12,
  teamFinalSizes: [4, 3, 2],
  teamFinalMovesPerStep: 3,
  finalMaxTurns: 160,
  bossKillEvery: 3,
  bossMinSurvivors: 3,
  bossMaxMoves: 60,
  bossEloOffset: -100,
  bossEloRange: [800, 3000],
  bossNodes: 250_000,
  raid: false,
  bossFixedElo: 0,
  bossId: "",
  bossAvoid: "",
  bossPowerTest: "",
  bossDifficulty: 0,
  bossAloneMaia: 0,
  bossUnfinished: false,
  kingStrikeLoss: [5, 15],
  // (4.7 s: his cut-in a second longer, and his slashes after it, Oct 15; was 3.7 s. The move clock stands still.)
  kingStrikeMs: 4700,
  kingOnBoard: false,
  kingPowerUpsPerCharge: 10,
  kingChargesMax: 3,
  kingBotLoss: 6,
  kingBotFollow: 0.6,
  lastStandLoss: 30,
  lastStandChargedExtra: 5,
  lastStandLossFloor: 13,
  lastStandDecayMoves: 22,
  lastStandFrom: 20,
  lastStandShareBelow: 40,
  lastStandShare: 0.5,
  lastStandFromMove: 5,
  lastStandPowerUps: 1,
  bossStumbleBelow: 2100,
  bossStumbleMax: 0.25,
  bossSlipLoss: [2, 7],
  bossMaxLoss: 10,
  bossMaxLogitLoss: 1,
  recheckLoss: [5, 60],
  recheckMax: 3,
  recheckNodes: 700_000,
  recheckCutLoss: [1, 60],
  recheckCutMax: 5,
  recheckCutPoints: 25,
  clockStepSeconds: 5,
  clockRange: [10, 40],
  lobbySize: 64,
  groupSize: 8,
  moveClockSeconds: 30,
  moveClockSteps: [],
  voteChangeAllowed: false,
  timeBankSeconds: 600,
  timeIncrementSeconds: 5,
  powerUpsAtStart: 3,
  powerUpsPerStage: 1,
  powerUpsMax: 5,
  botPowerUpLoss: 15,
  colourPerStage: true,
  lateGraceMs: 300,
  revealSeconds: 5,
  drawnMoveSeconds: 4,
  boardIntroSeconds: 5,
  openingShowSeconds: 6,
  stageBreakSeconds: 10,
  roundsPerStage: 5,
  firstStageRounds: 8,
  knockoutsPerStage: [8, 8, 8, 8, 8, 8, 8, 4],
  scoresBetweenStages: "reset",
  missedMoveScore: -25,
  drawRuleByStage: ["popular", "best"],
  drawWeightPoints: 4,
  crowdPlayedFromTop: 1,
  crowdSureShare: 1,
  openingMoves: 4,
  openingBalance: [0.4, 0.6],
  engineNodes: 250_000,
  engineHashMb: 16,
  botCandidateMoves: 8,
  botSkillRange: [0.25, 32],
  botRandomMoveChance: 0.02,
  botThinkSeconds: [3, 20],
  finalMovesPerPlayer: 5,
  finalMissLoss: 25,
};

/** The bots' skills under the ?weakbots=1 test switch (WEAK_BOTS): every bot at least this loose (`botSkillRange`). */
export const WEAK_BOT_SKILL: readonly [number, number] = [8, 32];

/**
 * Test switch ?weakbots=1 (solo, and a lobby you create): loose bots, and people ranked above bots (`peopleFirst`), so a
 * test's player is sure to survive the cuts (to the Crowd's top 4, say). Loose bots alone stopped doing it once the
 * opening allowance forgave every pick within 8 points (Oct 15): a test playing the engine's best move then lost the
 * last cut to bots that had scored as well, whenever the judge's final numbers ranked one bot pick above its move
 * (docs/decisions/2026-10-16-flaky-e2e-batch-2.md). Never for players.
 */
export const WEAK_BOTS: Pick<Settings, "botSkillRange" | "peopleFirst"> = { botSkillRange: WEAK_BOT_SKILL, peopleFirst: true };

/**
 * The bots as a lobby (Eric, Nov 1: "mostly about 800 to 1500, with some range above and below", like a real lobby of
 * whoever is online; "a player making the engine's best moves should finish 1st or 2nd").
 * docs/decisions/2026-11-01-bot-lobby.md.
 *
 * - `ratings`: each bot's rating, fixed by its name (the same player every match), on a chess site's scale (Maia's,
 *   Lichess's). A bell curve (`mean`, `sd`), held within `min` to `max`, rounded to `step`. About 89% of bots land
 *   between 800 and 1500, about 5% on either side.
 * - `skillAt`: the bot's temperature (botPick, over the judge's top moves with its `botRandomMoveChance`) that gives
 *   away, in a Crowd 50 v 50, the points a move Maia gives away at that rating (reports/maia-calibration.md's per-move
 *   table; the temperatures' losses measured by `packages/sim/scripts/crowd-bots-sim.ts probe`, reports/crowd-bots.md).
 *   No temperature gives away more than about 7.3 a move, so 600 sits at 128. Between points, along a line in
 *   log(temperature); held at its ends. Stockfish-style, not Maia: Maia is too slow for a team turn on a phone.
 */
export const BOT_LOBBY = {
  ratings: { mean: 1150, sd: 250, min: 600, max: 2200, step: 100 },
  skillAt: [
    [600, 128],
    [900, 67],
    [1200, 27],
    [1500, 16.5],
    [1800, 11.7],
    [2100, 8.4],
    [2400, 6.4],
  ] as readonly (readonly [number, number])[],
};
export type BotLobbySettings = typeof BOT_LOBBY;

/**
 * Home's 50 v 50 Bots: the Bot level box (Eric, Nov 9: "select the average bot MMR … my level … very easy … they kind of fluctuate a few
 * hundred points up and down around [it] … random, which is just pure randomness for every bot").
 * docs/decisions/2026-11-09-home-modes-bot-level.md. Each level sets the bell curve's mean (BOT_LOBBY.ratings' sd, min, max and step
 * stay, narrowed near the range's ends: botRatingOf); `mine` is your own rating (clamped to the curve's range; Medium when the app knows none); `random` draws each bot uniform
 * over the range. Medium's 1150 is BOT_LOBBY's own mean, so Medium plays exactly as solo did before. Solo only.
 */
export const BOT_LEVELS = [
  { id: "mine", label: "My level", mean: null },
  { id: "very-easy", label: "Very easy", mean: 700 },
  { id: "easy", label: "Easy", mean: 950 },
  { id: "medium", label: "Medium", mean: 1150 },
  { id: "hard", label: "Hard", mean: 1500 },
  { id: "very-hard", label: "Very hard", mean: 1900 },
  { id: "random", label: "Random", mean: null },
] as const;
export type BotLevelId = (typeof BOT_LEVELS)[number]["id"];

/** A Bot level's setting (Settings.botLevel): its mean, your rating for "mine" (clamped; Medium's without one), or "random". */
export function botLevelMean(id: BotLevelId, yourRating: number | null): number | "random" {
  if (id === "random") return "random";
  const { min, max, mean } = BOT_LOBBY.ratings;
  if (id === "mine") return yourRating == null || !Number.isFinite(yourRating) ? mean : Math.max(min, Math.min(max, Math.round(yourRating)));
  return BOT_LEVELS.find((l) => l.id === id)!.mean ?? mean;
}

/**
 * A 50 v 50 party's people (Eric, Nov 9 and 16: queue together into the public 50 v 50 matchmaking, on one team, the side drawn at
 * random): you and up to 7 friends, invited from your friends list (docs/decisions/2026-11-16-crowd-party.md).
 */
export const CROWD_PARTY_MAX = 8;

/**
 * A 50 v 50 party's play (the fix round of PR #747, docs/decisions/2026-11-16-crowd-party-fixes.md):
 * - `ranked`: whether a 50 v 50 party's members (a party of 2 or more friends who played together) get a ranked result (the singles
 *   in the same match always do). Eric, Nov 16: yes, "It's always ranked. There is no unranked unless it's a private lobby."
 *   Off: their results and the party's screen say why, in one line each.
 * - `awayStopMs`: a search with nobody in the party connected for this long stops (its ticket is canceled).
 */
export const CROWD_PARTY: { ranked: boolean; awayStopMs: number } = {
  ranked: true,
  awayStopMs: 20_000,
};

/**
 * Who leads a party of any kind (Dec 30, docs/decisions/2026-12-30-party-lead.md):
 * - `leadHoldMs`: how long a leader who dropped (a reload, the app in the background) keeps the lead before it passes to someone who's here.
 * - `afterGameMs`: how long they keep it after the party's game ends (reading the end page is normal play). The later of the two counts.
 * - `gameCheckMs`: how often a party with someone back and its leader still away asks the game whether it's over (the tower's has its own).
 * - `missesOver`, `missesMs`: a game's room that can't be reached this many times in a row, over at least this long, counts as over.
 * - `missGapMs`: a miss this long after the last one starts the count again (over the longest wait between two asks, `TOWER_PARTY.floorCheckMs`).
 * - `noShowMs`: a boss or tower room nobody has ever come into closes this long after START (one its players left: leadHoldMs after the last).
 * - `gameMaxMs`: a game counts as over this long after it was placed, whatever its room says: longer than any real one (`lobbyAbandonedMinutes`).
 * - `startMaxMs`: a START whose room still isn't there after this long (the server restarted while making it) is dropped, and may be pressed again.
 */
export const PARTY_LEAD = { leadHoldMs: 20_000, afterGameMs: 60_000, gameCheckMs: 10_000, missesOver: 3, missesMs: 5 * 60_000, missGapMs: 150_000, noShowMs: 120_000, gameMaxMs: 3 * 3_600_000, startMaxMs: 60_000 } as const;

/** 32-bit FNV-1a of a string (a bot's name: its fixed rating). */
function nameHash(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193) >>> 0;
  return h >>> 0;
}

/**
 * A bot's rating, from its name alone (the same every match): BOT_LOBBY.ratings' bell curve. `level` (solo's Bot level, BOT_LEVELS):
 * the curve around that mean instead, or uniform over the range for "random", still fixed by the name within the level (the name and
 * the level seed it; BOT_LOBBY's own mean keeps the name's rating of before).
 */
export function botRatingOf(name: string, b: Pick<BotLobbySettings, "ratings"> = BOT_LOBBY, level?: number | "random"): number {
  const { min, max, step } = b.ratings;
  const mean = typeof level === "number" ? Math.max(min, Math.min(max, level)) : b.ratings.mean;
  // (Near the range's ends a level's curve narrows (to 1.5 times its room), so the clamp doesn't drag its average off the level's:
  // Very easy's 700 sits 100 above the floor, a bot below 600 would play as 600 anyway.)
  const sd = Math.min(b.ratings.sd, 1.5 * (mean - min), 1.5 * (max - mean));
  const own = level === undefined || level === b.ratings.mean;
  let a = nameHash(own ? name : `${name}|${level}`);
  const next = () => {
    // (mulberry32, inline: rng.ts imports nothing from here, and this file stays free of imports.)
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  if (level === "random") return Math.round((min + next() * (max - min)) / step) * step;
  const u1 = Math.max(next(), 1e-9);
  const z = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * next());
  return Math.max(min, Math.min(max, Math.round((mean + sd * z) / step) * step));
}

/** The temperature (botPick) that plays like a rating (BOT_LOBBY.skillAt; held at its ends). */
export function botSkillForRating(rating: number, b: Pick<BotLobbySettings, "skillAt"> = BOT_LOBBY): number {
  const pts = b.skillAt;
  if (rating <= pts[0]![0]) return pts[0]![1];
  for (let i = 1; i < pts.length; i++) {
    const [r1, s1] = pts[i]!;
    const [r0, s0] = pts[i - 1]!;
    if (rating <= r1) return Math.round(Math.exp(Math.log(s0) + ((rating - r0) / (r1 - r0)) * (Math.log(s1) - Math.log(s0))) * 1000) / 1000;
  }
  return pts[pts.length - 1]![1];
}

/** The rating a temperature plays like (botSkillForRating's inverse, held at its ends), rounded to the step. */
export function botRatingForSkill(skill: number, b: Pick<BotLobbySettings, "skillAt" | "ratings"> = BOT_LOBBY): number {
  const pts = b.skillAt;
  const step = b.ratings.step;
  const snap = (r: number) => Math.round(r / step) * step;
  if (skill >= pts[0]![1]) return pts[0]![0];
  for (let i = 1; i < pts.length; i++) {
    const [r1, s1] = pts[i]!;
    const [r0, s0] = pts[i - 1]!;
    if (skill >= s1) return snap(r0 + ((Math.log(s0) - Math.log(skill)) / (Math.log(s0) - Math.log(s1))) * (r1 - r0));
  }
  return pts[pts.length - 1]![0];
}

/**
 * A bot's rating and temperature as its seat gets them: its name's rating (botRatingOf), as loose as `botSkillRange`
 * allows at least (the ?weakbots=1 switch: then the rating that temperature plays like).
 */
export function botStrength(name: string, settings: Pick<Settings, "botSkillRange" | "botLevel"> = DEFAULT_SETTINGS): { rating: number; skill: number } {
  const rating = botRatingOf(name, BOT_LOBBY, settings.botLevel);
  const skill = botSkillForRating(rating);
  const floor = settings.botSkillRange[0];
  return skill >= floor ? { rating, skill } : { rating: Math.min(rating, botRatingForSkill(floor)), skill: floor };
}

/** `count` bot skills spread evenly on a log scale across `botSkillRange`, strongest first. */
export function botSkillSpread(count: number, settings: Settings = DEFAULT_SETTINGS): number[] {
  const [lo, hi] = settings.botSkillRange;
  return Array.from({ length: count }, (_, i) => Math.round(lo * Math.pow(hi / lo, i / Math.max(1, count - 1)) * 1000) / 1000);
}

/** Longest opening a lobby can choose, in moves per side. */
export const MAX_OPENING_MOVES = 10;

/** Plies of opening on a board where White starts (Black-start boards get one more). */
export const openingPlies = (s: Pick<Settings, "openingMoves">) => 2 * Math.max(0, Math.min(MAX_OPENING_MOVES, Math.round(s.openingMoves)));

/**
 * Rounds (plies) in a knockout stage: with `crowdCuts` (the 50 v 50 rework), the plies to its cut's move (crowdStageRounds),
 * unless a test's `?rounds=` emptied `stageRounds`; else `stageRounds`' entry when the mode has a list; else the longer
 * first one, then `roundsPerStage`.
 */
export const roundsInStage = (
  s: Pick<Settings, "roundsPerStage" | "firstStageRounds" | "stageRounds"> & Partial<Pick<Settings, "crowdCuts" | "crowdMoveLimit" | "openingMoves" | "crowdStageFrom">>,
  stage: number,
) =>
  s.crowdCuts?.length && s.stageRounds?.length !== 0
    ? crowdStageRounds(s, stage)
    : s.stageRounds?.length
      ? s.stageRounds[Math.min(stage, s.stageRounds.length - 1)]!
      : stage === 0
        ? s.firstStageRounds
        : s.roundsPerStage;

/**
 * The plies of a stage under `crowdCuts`, counted by the game's own move number (the board's: "Move 14"), the same in every
 * start: from move 1, or the move after a Random opening's `openingMoves`, to Black's move `after` of the stage's cut; after
 * the last cut, the 1 v 1 to the move limit (`crowdMoveLimit`; none: it plays to the end). At least one ply.
 */
export function crowdStageRounds(s: Partial<Pick<Settings, "crowdCuts" | "crowdMoveLimit" | "openingMoves" | "crowdStageFrom">>, stage: number): number {
  const cuts = s.crowdCuts ?? [];
  // (After a restart, its stage counts from the new game's first move: crowdStageFrom.)
  const from =
    s.crowdStageFrom?.stage === stage ? s.crowdStageFrom.move : stage <= 0 || !cuts.length ? (s.openingMoves ?? 0) : cuts[Math.min(stage, cuts.length) - 1]!.after;
  const to = stage < cuts.length ? cuts[stage]!.after : (s.crowdMoveLimit ?? Infinity);
  return Math.max(1, 2 * (to - from));
}

/**
 * The opening allowance (Eric, Oct 15, 2026; docs/decisions/2026-10-15-opening-allowance-and-ties.md): early in a game a
 * move's loss counts for points only beyond `points`, so a sound move off the engine's line costs nothing, while poor
 * play still costs. The move number is the game's own (the position's fullmove number: "Move 6" on the top bar), the
 * same in every mode: the whole allowance through move `flatThrough`, then falling in a line to nothing at move
 * `goneBy` (nothing from there on). A move that gives up at least `materialPawns` pawns of material against the
 * engine's best move by the exchange check (it leaves something to be taken, or passes up a capture that wins
 * material: `materialSlips` in the chess package) gets no allowance at all. Measured in reports/opening-allowance.md.
 * The FAQ and the screens read these numbers from here.
 */
export const OPENING_ALLOWANCE = {
  points: 8,
  flatThrough: 10,
  goneBy: 14,
  materialPawns: 1,
} as const;

/**
 * Crowd 50 v 50 knockouts for each way to end: they leave 8 (team final), 4 (the boss final, against the Hidden Boss) or
 * 2 (duel); `crowdFinalists` says how many. The boss final's are the duel's cuts stopping at four (Eric, Oct 14: "the top
 * four always battle versus [him]"; it was the top 10 against a random boss). Fewer, bigger cuts (Eric, Nov 1: "we need
 * fewer eliminations, but we can eliminate more players"): 100 → 70 → 48 → 32 → 20 → 12 → 8 (team final) → 4 (boss
 * final) → 2 (duel), half of each cut from each team. Each cut comes after CROWD_STAGE_ROUNDS' stage.
 * docs/decisions/2026-11-01-crowd-cuts.md.
 */
export const CROWD_KNOCKOUTS: Record<FinalFormat, readonly number[]> = {
  team: [30, 22, 16, 12, 8, 4],
  boss: [30, 22, 16, 12, 8, 4, 4],
  duel: [30, 22, 16, 12, 8, 4, 4, 2],
};

/**
 * Crowd 50 v 50's bots (Eric, Nov 2: "the goal should be unique lines favored over optimal play"; "the bots aren't
 * hijacking which move is chosen every time"; docs/decisions/2026-11-02-crowd-bot-spread.md). Each team turn draws one
 * shared lean (botLean) from the turn's random source before any bot picks; then each bot weighs the judge's lines:
 *
 * - a **good line** (one of the first `moves` lines giving away less than `blunderLoss` points: Lichess's blunder, a
 *   15% swing in expected score) by exp(-focus x loss / T + taste), T the bot's temperature (its rating, BOT_LOBBY);
 * - any other line (a blunder, or past the first `moves`) by `blunderWeight` x exp(-loss / T): rare, rarer the stronger.
 *
 * The lean: `focus` (log-uniform over its range) is how closely this turn's appeal follows the engine (high: the team
 * crowds onto the best; low: it scatters); `taste` is a normal draw per line times a strength drawn over `lean`, the
 * same for every bot of the team that turn, so the plurality lands on different good lines turn to turn (humans herd).
 * Weaker bots (higher T) follow the taste more and the engine less. `powerUpChance`: a bot holding a power-up uses it
 * on a sharp turn (the second line gives away `botPowerUpLoss` or more) with this chance, and then plays the best line;
 * before Nov 2 every bot holding one used it at once, so a whole team picked the same move (the unanimous castles).
 * The bots keep BOT_LOBBY's temperatures: here they give away about 60% of the points a move they did before Nov 2,
 * in the same order by rating (a Maia-matched table needs a 1200 bot to miss a plain recapture about half the time, and
 * the team then plays blunders: reports/crowd-spread.md).
 */
export interface CrowdBotSpread {
  moves: number;
  blunderLoss: number;
  blunderWeight: number;
  focus: readonly [number, number];
  lean: readonly [number, number];
  powerUpChance: number;
}
/**
 * Crowd 50 v 50's misses (Eric, Nov 4: "no move at all = default to a random top 5 move, but your penalty is simply you
 * get the lowest score given to a player on your team that round; but if you miss more than 3 moves in the game you are
 * removed for being AFK, so people don't cleverly abuse AFK if they don't know a move and it's nearing the end";
 * docs/decisions/2026-11-04-crowd-votes-afk.md). A player who picks nothing in a turn:
 * - gets a pick made for them, the timeout move (TIMEOUT_MOVE; was one of the engine's top 5 at random until Dec 2), shown
 *   to them, never counted in the team's tally (it would sway or dilute the vote). Nobody on the team picked: the team plays
 *   the timeout move, as every mode does;
 * - scores the lowest round score of anyone in the group who picked (never better than the worst real pick; nobody
 *   picked: CrowdScoring.missCaps as before);
 * - with more than `allowed` misses in the game (the 4th), is removed for being away: today's "left the match"
 *   (LeftHow "afk": a loss, out in the last place still open, a bot in the seat where one takes it). Bots never miss.
 */
export interface CrowdMisses {
  allowed: number;
}
export const CROWD_MISSES: CrowdMisses = { allowed: 3 };

/**
 * The move played when your time runs out, in every mode that plays one (Eric, Dec 2: "a move that ... doesn't lose you the
 * game, but it shouldn't be like a top engine move", the same everywhere, and "it's better to just do nothing" was the bug;
 * docs/decisions/2026-12-02-timeout-move.md and 2026-12-03-timeout-move-floor.md, measured in reports/timeout-move.md). The picker
 * is `timeoutMove` (packages/chess/src/timeout-move.ts), used for Dash's flag, 50 v 50's miss (the pick made for you, and the
 * team's move when nobody on it picked), any other turn nobody picked (a raid, a final's mover, a boss battle, Classic), and
 * Squads' missed moves, picks and votes. Each site keeps its own seeded draw.
 * A move is **safe** when, by the exchange check, it leaves nothing to be taken (`materialPawns` or more; when every move loses
 * material, as against a fork, no more than the least any loses; passing up a capture doesn't count) and allows no mate in one.
 * With the judge's numbers, a move **keeps the game** when it's safe, its expected score is no more than `keepMargin` points
 * under the best's or `level`, whichever is lower, and it loses at most `maxDrop` points against the best unless the best takes
 * material it passes up (a piece the other side hung may be left, the cost of not moving; a recapture you need is made; a won
 * game isn't thrown back to level).
 * - Of the moves below the judge's top `skipTop` that keep the game, one at random that loses `minLoss` to `lossCap` points
 *   against its best (a real cost whenever the judge's top moves hold one: 6 or more 20% of the time, a 900 player's own move
 *   20%, never the blunders a player makes); none, the one nearest that band; none, the weakest top move that keeps the game;
 *   none, the best.
 * - Without them (Squads decides a half without an engine): the recapture on the square the other side's last move landed on,
 *   if one nets `materialPawns` or more and is safe; else one at random of the safe moves allowed; none, the move the
 *   exchange check rates best.
 * **The limit** (Eric, Dec 3: "we have some allowance for it, but it can't be abused"; docs/decisions/2026-12-03-timeout-limit.md):
 * the first `safeAllowed` timeouts in a game get the move above; every one after that gets a legal move at random, with no
 * safety check (`timeoutRandom`). Counted per player for a pick made for a miss (50 v 50, Squads' Relay and Pairs), and per
 * team for a turn nobody on it picked (50 v 50's team turn, Squads' final vote, Dash's flag on a time bank). Past
 * CROWD_MISSES.allowed, a person is removed for being away (50 v 50 as before; Dash's flag on a time bank: the battle's
 * flags). A raid's turn nobody picked (many people on a move timer), Classic and the old endings' final keep the move above.
 */
export const TIMEOUT_MOVE = { skipTop: 3, minLoss: 6, lossCap: 15, materialPawns: 1, level: 0.5, keepMargin: 10, maxDrop: 30, safeAllowed: 2 };
export type TimeoutMoveSettings = typeof TIMEOUT_MOVE;

/** The `n`th timeout in a game (this one counted, from 1) gets a random move: past TIMEOUT_MOVE.safeAllowed. */
export const timeoutRandom = (n: number, s: Pick<TimeoutMoveSettings, "safeAllowed"> = TIMEOUT_MOVE): boolean => n > s.safeAllowed;

export const CROWD_BOTS: CrowdBotSpread = {
  // (Eric, Nov 2, on the first tune: the plurality was the engine's best 39% of turns and the played move a top-3 line
  // 74%: "spread better across the best 4-5 moves, or even 7 moves when it's early game". Wider: 7 lines, a looser focus,
  // a stronger lean: plurality = best about 25%, played a top-3 line about 55%, played blunders about 1.5%.)
  moves: 7,
  blunderLoss: 15,
  blunderWeight: 0.1,
  focus: [0.1, 1],
  lean: [0.8, 2.5],
  powerUpChance: 0.25,
};

/**
 * Crowd 50 v 50: the rounds (plies: a move is one from each team) before each cut, CROWD_KNOCKOUTS' stages in order:
 * cuts after moves 10, 15, 19, 23, 26 and 29 (the team final), 32 (the boss final) and 34 (the duel). Longer rounds, so
 * the chess has room between cuts (Eric, Nov 1: "it takes away from the chess game because there's too many cuts").
 */
export const CROWD_STAGE_ROUNDS: readonly number[] = [20, 10, 8, 8, 6, 6, 6, 4];

/**
 * The 50 v 50 rework's pick modes (Settings.crowdPick; Eric, Nov 16; notes/designs/crowd-rework.md, rule 1; measured in
 * reports/crowd-rework.md). Only the team's real picks count, never a miss's pick made for it (CROWD_MISSES); nobody on the
 * team picked: the timeout move (TIMEOUT_MOVE; the runner).
 * - **strong** (nobody votes: this): the team's `strongTop` most-picked moves (a tie for the last place goes to the
 *   better-scored); the judge's best of them is played, or, when others are within `strongClose` expected score of it (0.03:
 *   about 30 centipawns), one of those close ones and it, drawn at equal odds;
 * - **majority** (Eric, Nov 17: "it almost always does the majority but sometimes the 2nd or 3rd option"): the old 50 v 50's
 *   draw, kept one setting away in case the old way comes back: the most-picked move at `crowdSureShare` (0.7) of the team's real
 *   picks or more, always; below it, one of the `crowdPlayedFromTop` (3) most-picked by their picks (`crowdTopOdds`);
 * - **chaos**: one of the distinct moves the team picked, each equally likely, however many picked it (Eric's default for his
 *   question 2: "totally random").
 * The 1 v 1 needs no rule: one player's pick is the only move.
 */
export const CROWD_PICK: { strongTop: number; strongClose: number } = { strongTop: 3, strongClose: 0.03 };

/**
 * The 50 v 50 rework's cuts (Eric, Nov 16; the design's schedule C): equal from each side, each side's players ranked by their
 * score (already relative to their own team), after Black's move `after` by the game's move number, leaving `keep` a side:
 * 50 v 50 for moves 1-14, then 34, 23, 15 and 10 a side for 4 moves each, 6 for 3 (31-33), 4 for 6 (34-39: Eric, "the top 4
 * a side play longer"), 2 for 3 (40-42), and from move 43 the 1 v 1 to the move limit. Ties at the line go through and what
 * that leaves over is owed by the cuts to come, spread evenly; the last cut is exact (cutPlan). The first cut after 14: the
 * opening allowance is gone by then (OPENING_ALLOWANCE.goneBy).
 */
export const CROWD_CUTS: readonly CrowdCut[] = [
  { after: 14, keep: 34 },
  { after: 18, keep: 23 },
  { after: 22, keep: 15 },
  { after: 26, keep: 10 },
  { after: 30, keep: 6 },
  { after: 33, keep: 4 },
  { after: 39, keep: 2 },
  { after: 42, keep: 1 },
];

/**
 * The cut screen's names (Eric, Dec 12: "The cut is slick yea, good to go"; docs/areas/crowd.md, "The cut"), in ms from the screen's
 * first frame. The gavel taps; the pawns going out fade one by one, each name dropping onto a pile as its pawn fades; the gavel
 * taps again; one slash cuts every name at once and the halves fall away. The biggest cut (32) is gone by about 6.1 s, inside
 * the 10 s break (stageBreakSeconds).
 */
export const CUT_NAMES = {
  /** The gavel's first tap (the judgment). */
  gavelAt: 1500,
  /** The first name drops this long after the screen opens. */
  dropsFrom: 1800,
  /** The step between two names, at most; a big cut shares `dropsWithin` between its names (32 names: 77 ms apart). */
  stepMax: 180,
  dropsWithin: 2400,
  /** One name's drop onto the pile, and the share of it at which the name lands (its click). */
  dropMs: 320,
  landAt: 0.7,
  /** The second tap, after the last name lands; the slash, after that tap. */
  retapAfter: 350,
  slashAfter: 300,
  /** The halves falling away. */
  fallMs: 900,
  /** The gavel's sound leads its strike by this much; the slash's sound, by this much. */
  gavelLead: 120,
  slashLead: 60,
} as const;

/** When each step of the cut's names happens, for `n` names (CUT_NAMES): name i drops at drop(i), the second tap, the slash. */
export function cutTimeline(n: number) {
  const c = CUT_NAMES;
  const step = n > 1 ? Math.min(c.stepMax, c.dropsWithin / (n - 1)) : 0;
  const drop = (i: number) => Math.round(c.dropsFrom + i * step);
  const tap2 = drop(Math.max(0, n - 1)) + c.dropMs + c.retapAfter;
  const slash = tap2 + c.slashAfter;
  return { step, drop, tap2, slash, end: slash + c.fallMs };
}

/** A Crowd 50 v 50's lobby: 100 players, 50 a side (CROWD_SETTINGS.lobbySize). */
export const CROWD_LOBBY_SIZE = 100;

/** Each cut's knockouts, both sides together (Settings.knockoutsPerStage), from a cut schedule and the lobby's size. */
export function crowdCutKnockouts(cuts: readonly CrowdCut[], lobbySize = CROWD_LOBBY_SIZE): number[] {
  return cuts.map((c, i) => 2 * Math.max(0, (i ? cuts[i - 1]!.keep : lobbySize / 2) - c.keep));
}

/** The two votes during a 50 v 50 (CROWD_MIDGAME). */
export interface CrowdMidgame {
  /** Seconds to vote (the pre-game votes have `voteSeconds`); the winner's banner then shows `voteResultSeconds`. */
  voteSeconds: number;
  /** "Play on or start over?" follows this cut (1: the first, after move 14, 34 a side), "How much time from here?" this one (6: 4 a side). */
  restartAfterCut: number;
  timeAfterCut: number;
  /** Extra time: how many each player still in gets, and how long each is (seconds). Both may be spent on one move. */
  extraTimes: number;
  extraSeconds: number;
  /** Double time: the move's limit, the seconds added each move and every bank, times this. */
  doubleBy: number;
  /**
   * The restart cards' "about N min longer": a move of both sides takes about 2 x (`thinkShare` of the move's limit + `revealSeconds`)
   * (an estimate: the 50 v 50 sim, reports/crowd-midgame.md).
   */
  thinkShare: number;
  revealSeconds: number;
}

/**
 * Crowd 50 v 50's two votes during the game (Eric, Dec 3; docs/decisions/2026-12-03-crowd-midgame-votes.md, design
 * docs/ideas/crowd-midgame-votes.md). After the first cut, "Play on or start over?": Continue, Random opening (a new balanced
 * opening; New shuffle in a Freestyle game) or Restart (this game's own start). A restart keeps the cuts at their move numbers on
 * the new game's board (crowdStageFrom), so it adds the moves to the first cut again; scores, streaks and power-ups stay, the banks
 * refill. After the cut to 4 a side, "How much time from here?": Same time, Double time (every clock doubled) or Extra time (two
 * extra 30 s each, starting by themselves when a move's time runs out with no pick). The people still in vote, both sides together;
 * bots don't; nobody votes: the left option. Votes are words and data in votes.ts (midgameVote).
 */
export const CROWD_MIDGAME: CrowdMidgame = {
  voteSeconds: 10,
  restartAfterCut: 1,
  timeAfterCut: 6,
  extraTimes: 2,
  extraSeconds: 30,
  doubleBy: 2,
  thinkShare: 0.75,
  revealSeconds: 4.5,
};

/**
 * The 50 v 50 rework in core (Eric, Nov 16: "the 50v50 rework. We're doing away with the hidden boss on that for now";
 * notes/designs/crowd-rework.md; docs/decisions/2026-11-16-crowd-rework-core.md). On in CROWD_SETTINGS since step C2 (the
 * runner, the server and the protocol: docs/decisions/2026-11-16-crowd-rework-runner.md); raids never take it (RAID_SETTINGS). One game played to its
 * end: mate, a draw by the rules, or the move limit, after Black's move `crowdMoveLimit`, where the judge's verdict decides
 * (a side at `crowdLimitWin` expected score or more wins; else a draw: Eric's default for his question 1). No team final,
 * boss final or duel. The cuts (CROWD_CUTS) take the same number from each side down to a 1 v 1; at each cut a survivor
 * keeps `crowdCarry` of their score. Strong is the pick when nobody votes (and with the votes off).
 */
export const CROWD_REWORK: Partial<Settings> = {
  crowdPick: "strong",
  crowdCuts: CROWD_CUTS,
  crowdMidgame: CROWD_MIDGAME,
  knockoutsPerStage: crowdCutKnockouts(CROWD_CUTS),
  crowdCarry: 0.5,
  crowdMoveLimit: 60,
  crowdLimitWin: 0.75,
};

/**
 * The 50 v 50 rework's best player (bestPlayer; the design's rule 5): the fewest counted points given away a move over the
 * match (matchLoss), among those who survived at least `cutsShare` of the cuts made (half: rounded up).
 */
export const CROWD_BEST = { cutsShare: 0.5 } as const;

/**
 * A player's first 50 v 50s coach them (Dec 3, the first-hour review; docs/decisions/2026-12-03-first-50v50.md): in their first
 * `matches` on this device, the status line that says "Waiting…" on their own pick says how to pick, what the reveal's score means and
 * when the first cut comes, one line at a time (packages/app/src/crowd-coach.ts).
 */
export const CROWD_COACH = { matches: 2 } as const;

/**
 * Crowd mode: 100 players, 50 v 50, on one board from the starting position; each team picks its side's moves. Since the
 * rework (Nov 16, CROWD_REWORK, spread in last): the move by the pick vote (Strong when nobody votes), equal cuts from each
 * side (CROWD_CUTS) down to a 1 v 1, half of each survivor's score carried at a cut, one game played to its end or the move
 * limit; no endings. (The keys before it, the endings' knockouts and the top-3 draw, are the old 50 v 50's: the rework's
 * keys take their place; step C4 retires them.) 3 power-ups, none earned.
 */
export const CROWD_SETTINGS: Partial<Settings> = {
  mode: "crowd",
  // Always team turns (Crowd's "everyone moves" went on Oct 15, 2026); only a raid sets it false.
  crowdTeams: true,
  lobbySize: CROWD_LOBBY_SIZE,
  groupSize: CROWD_LOBBY_SIZE,
  knockoutsPerStage: CROWD_KNOCKOUTS.team,
  finalFormat: "team",
  stageRounds: CROWD_STAGE_ROUNDS,
  // (Used only when `stageRounds` is emptied: a test's ?rounds=, which sets both.)
  firstStageRounds: 20,
  roundsPerStage: 2,
  scoresBetweenStages: "carry",
  crowdScoring: CROWD_SCORING,
  colourPerStage: false,
  drawRuleByStage: ["popular"],
  crowdPlayedFromTop: 3,
  crowdSureShare: 0.7,
  crowdBots: CROWD_BOTS,
  crowdMisses: CROWD_MISSES,
  powerUpsAtStart: 3,
  powerUpsPerStage: 0,
  openingMoves: 0,
  // With DEFAULT_SETTINGS' 10-minute bank and +5 s: Rapid 10+5, the clock whenever there's no clock vote (votes off,
  // raids). The vote's options are in votes.ts.
  moveClockSeconds: 20,
  boardIntroSeconds: 0,
  // One board from the starting position: no opening grid to show.
  openingShowSeconds: 0.5,
  // Most of the show happens live (picks appear as they're made), so the reveal itself is short.
  revealSeconds: 2.5,
  drawnMoveSeconds: 1.5,
  // The cut is a judgment (the gavel and every player's pawn): 10 s, as Eric asked.
  stageBreakSeconds: 10,
  botThinkSeconds: [2, 14],
  // (The 50 v 50 rework, Nov 16: last, so its cuts' knockouts take the place of the endings'.)
  ...CROWD_REWORK,
};

/**
 * The 50 v 50 as it was before the rework (the top-3 draw with its sure share, CROWD_STAGE_ROUNDS' cuts to an ending, scores
 * carried whole, the relief at any size), put over CROWD_SETTINGS: for the old endings' unit tests and sims, until step C4
 * retires them with their code, and the FAQ's words until step C3 rewrites them for the rework. No lobby, test switch or queue
 * sets it: no match is played with it.
 */
export const CROWD_PRE_REWORK: Partial<Settings> = {
  crowdPick: undefined,
  crowdCuts: undefined,
  crowdCarry: undefined,
  crowdMoveLimit: undefined,
  crowdLimitWin: undefined,
  knockoutsPerStage: CROWD_KNOCKOUTS.team,
  crowdScoring: { ...CROWD_SCORING, sharedMinPicks: undefined },
};

/**
 * How many play a Crowd 50 v 50's ending (`format`): the lobby less every knockout (the team final 8, the boss final 4,
 * the duel 2). The vote's cards, the FAQ and the screens take the number from here, never typed.
 */
export function crowdFinalists(format: FinalFormat, knockouts: Readonly<Record<FinalFormat, readonly number[]>> = CROWD_KNOCKOUTS, lobbySize = CROWD_SETTINGS.lobbySize ?? DEFAULT_SETTINGS.lobbySize): number {
  return lobbySize - knockouts[format].reduce((a, b) => a + b, 0);
}


/**
 * Boss raid: everyone (up to 50, no bots) picks the crowd's moves together
 * against a boss, from the starting position (Eric, Oct 21: the runner's
 * startRaid). The boss strikes down to half the group; the King has 3 charges.
 */
export const RAID_SETTINGS: Partial<Settings> = {
  ...CROWD_SETTINGS,
  raid: true,
  crowdTeams: false,
  // (50 v 50's scoring, its cap widening by the crowd's move: RAID_SCORING. Boss alone: BOSS_ALONE_SCORING.)
  crowdScoring: RAID_SCORING,
  // (The most popular pick is played, and bots pick as everywhere else: 50 v 50's crowdPlayedFromTop and crowdBots are off.)
  crowdPlayedFromTop: 1,
  crowdBots: undefined,
  // (A raid keeps its misses as before: 50 v 50's CROWD_MISSES are off.)
  crowdMisses: undefined,
  // (Nor does it take the 50 v 50 rework, once CROWD_SETTINGS has it: a raid has no cuts, no move limit and plays the most popular pick.)
  crowdPick: undefined,
  crowdCuts: undefined,
  crowdCarry: undefined,
  crowdMoveLimit: undefined,
  crowdLimitWin: undefined,
  augments: false,
  lobbySize: 50,
  groupSize: 50,
  knockoutsPerStage: [],
  // (No cuts, so no Crowd schedule: firstStageRounds as before.)
  stageRounds: [],
  openingMoves: 5,
  powerUpsAtStart: 0,
  bossAloneClock: true,
};

/**
 * Boss Battle's clock (Eric, Oct 30: "10 min + 10 per move" for every boss, alone and in a party): a bank of
 * `bankSeconds`, `incrementSeconds` added as each move begins, no cap on a single move; the boss has none. In a party it's
 * the team's one bank. Out of time loses. docs/decisions/2026-10-30-boss-battle-clock.md.
 */
export const BOSS_CLOCK = { bankSeconds: 600, incrementSeconds: 10 } as const;

/**
 * The two-board match (Eric, Dec 17: the Holiday Dungeon's rounds 3 and 6, and later other dungeons'): you play several opponents
 * at once, each on its own board (packages/app/src/two-boards.ts; docs/areas/two-boards.md).
 * - `clock`: your one bank for every board, 10 minutes plus 10 seconds a move (the director's call, Dec 17). It runs whenever at
 *   least one board waits for your move, at normal speed even when both wait; each move you're given adds the increment once, as
 *   Boss Battle's clock adds it as a move begins. Each opponent has its own clock, as a boss has.
 * - `drawLoses`: a drawn board ends the match as a loss (Eric's design: win every board to win).
 * - `glowMs`: one breath of the soft glow on the boards the God King can play on, while you pick one for his move.
 * - `boards`: how many boards the layout holds (two for now).
 * - `testMaia`: the opponents' Maia rating at the test address (/?twoboards=1).
 */
export const TWO_BOARDS = {
  clock: { bankSeconds: 600, incrementSeconds: 10 },
  drawLoses: true,
  glowMs: 1600,
  boards: 2,
  testMaia: 900,
} as const;

/**
 * Boss Battle's live party (Eric, Oct 29 and 30; docs/decisions/2026-10-30-boss-party.md):
 * - `max`: you and two on the platforms behind you;
 * - `closeCp`: with no majority, the engine's best pick is played unless another is within this many centipawns of it,
 *   then one of those at random (Eric, Oct 30: 30);
 * - `afkKickSec`: a turn's first pick, then this long, and whoever may kick can kick someone who hasn't picked;
 * - `joinWaitSec`: after START, how long the battle waits for every member to arrive before it begins without them.
 */
export const BOSS_PARTY = { max: 3, closeCp: 30, afkKickSec: 60, joinWaitSec: 30 } as const;

/**
 * Solo's party (Eric, Dec 17: "solo mode always a local thing. You could invite 2 bots to play with you still, and you could choose how
 * difficult you want them ... little sliders for their skill level"; docs/decisions/2026-12-17-solo-bot-party.md): on the Boss Battle
 * screen, up to `bots` bots on the platforms behind you, each with a slider for its rating, from `min` to `max` in steps of `step`
 * (a new bot at `start`). Played on this device: each bot picks from the judge's top moves at the temperature its rating plays like
 * (botSkillForRating, BOT_LOBBY.skillAt), as every solo bot does. The battle is a Boss Battle party's (soloPartySettings). Friends play
 * together in the Battle Tower.
 */
export const SOLO_PARTY = { bots: BOSS_PARTY.max - 1, min: 600, max: 2400, step: 100, start: 1200 } as const;

/** A bot in solo's party: its name (its look and its seat's) and the rating its slider set. */
export type SoloBot = { name: string; rating: number };

/** A bot's rating from its slider, kept on SOLO_PARTY's scale (a stored number from an older range, or none, lands inside it). */
export function soloBotRating(r: unknown): number {
  const { min, max, step, start } = SOLO_PARTY;
  if (typeof r !== "number" || !Number.isFinite(r)) return start;
  return Math.max(min, Math.min(max, Math.round((r - min) / step) * step + min));
}

/**
 * Solo's party battle (SOLO_PARTY), on top of Boss alone's settings (`base`: the boss picked, the difficulty, any test switch): a Boss
 * Battle party's rules (bossPartySettings: the party rule, Boss Battle's clock for the team, anyone's God King call, no strikes), its
 * players you and `bots`.
 */
export function soloPartySettings(bots: readonly SoloBot[], base: Pick<Settings, "bossMaxMoves" | "bossAloneClock">): Partial<Settings> {
  const team = bots.slice(0, SOLO_PARTY.bots).map((b) => ({ name: b.name, rating: soloBotRating(b.rating) }));
  // (A test link's ?clock= keeps its own clock, as in Boss alone.)
  const clock = base.bossAloneClock === false ? {} : bossClockSettings(base);
  return { ...clock, drawRuleByStage: ["party"], kingAnyCall: true, bossNoStrikes: true, lobbySize: team.length + 1, groupSize: team.length + 1, soloParty: team };
}

/**
 * The Battle Tower's party (Eric, Nov 18 and 20; docs/decisions/2026-11-20-tower-party.md): Boss Battle's party (its seats, READY and
 * START, Kick and Promote, the party rule) for up to `max` climbers, the tie always the engine's best (`closeCp` 0: Eric's "followed
 * by best engine move if draws"). A party's floor won at one of `crateFloors` pays a crate, once an account (the design's section 3:
 * a party's floor is the server's word, a solo floor the device's). The clerk's "Open party" line in the town's chat lasts as the town's
 * lines do (TOWN_CHAT.lineMs, then the button is live again), and lapses sooner when the party fills, starts or its leader leaves; one
 * line an account at a time (a newer replaces the older), and a new one at most every `openGapMs` (the review of #835, finding 2). The
 * clerk's list of open parties (Eric, Nov 20) shows at most `listMax` of them, newest first, read again every `listPollMs` while it shows;
 * each Worker instance makes the list at most once every `listCacheMs` (from its copy of the town's chat, then each party asked), and every
 * reader on it shares that (the delta review of #835, finding 1: one list an instance, never one a reader). While a party's floor shows
 * under way, the party asks its floor's room every `floorCheckMs` whether the floor is over, should the room's own word never come
 * (finding 2: a room that never started, or its call lost). Bots (Eric, Nov 28: "can I already queue up with bots ... I want to play test
 * with some bots"): the leader's Add a bot fills a free seat for admins (and where SQUADS_TEST is on); `botsForAll` opens it to every
 * leader. A bot never holds a copy of the climb (docs/decisions/2026-12-04-tower-squad-climbs.md).
 */
export const TOWER_PARTY = { max: 4, closeCp: 0, crateFloors: [25, 50, 75, 99] as readonly number[], openGapMs: 60_000, listMax: 12, listPollMs: 4000, listCacheMs: 3000, floorCheckMs: 60_000, botsForAll: false } as const;

/**
 * The Hidden Boss's room challenge (Eric, Nov 12 and 13; docs/decisions/2026-11-13-hidden-boss-challenge.md): in the top-floor room
 * of his walk-up in the town, each player's Challenge counts toward one request per town instance ("1 of 4"…); at `players` the
 * summoning plays and they fight him together (one team on the party rule: hiddenRoomSettings).
 * - `players`: the request's size, and the most people in the room at once (a 5th is told a team is in it: HIDDEN_ROOM_LINES.full);
 * - `capSec`: a request without its four by then ends for everyone in it ("Sorry, not enough players."); not shown anywhere;
 * - `pollMs`: how often a device in his room asks the server (the count, the room's people, the start);
 * - `silentSec`: a device in the room that hasn't asked for this long has gone (a disconnect): out of the room and the request;
 * - `outcomeSec`: how long the start (or the end) waits for a device to read it;
 * - `bots`: the admin's test bots ("Fill with 3 bots": admins only, server-checked), and `botJoinMs`: each joins a challenge
 * *   on the admin's first look this long or more after the one before, as a player would (one a look: the admin sees each count);
 * - `joinWaitSec`: the fight waits this long for the four to arrive (the summoning plays first), then begins with those who came;
 * - `shutSec`: while the room is full and someone waits on it (a request is open, or someone was turned away at the door within the
 *   last `capSec`), the time a member spends out of the request is counted on their account;
 *   at `capSec` of it they're put out (the town audit, M3, Dec 4: one scripted account held a place for good) and can't come back
 *   for this long, so the place is free for a challenger. The count is forgotten this long after it last grew. 5 minutes since
 *   Eric's answer of Dec 4 (it was 15): one whole request with the place free (docs/decisions/2026-12-04-town-audit-review-fixes.md).
 */
export const HIDDEN_ROOM = { players: 4, capSec: 300, pollMs: 1500, silentSec: 20, outcomeSec: 60, bots: 3, botJoinMs: 2000, joinWaitSec: 60, shutSec: 300, boss: "recluse" } as const;

/**
 * What the Hidden Boss's room says at its door, with OK (Eric, Dec 4: "if it says it's locked, it says like there's … a team …
 * currently playing in there"; it was "The door is locked." for both). `full`: four are in the room. `putOut`: you were put out for
 * standing by while others waited, in the request or at the door (HIDDEN_ROOM.shutSec), with the whole minutes left before you may come back.
 */
export const HIDDEN_ROOM_LINES = {
  full: "A team is in the room right now. Try again in a few minutes.",
  putOut: (minutes: number) =>
    `Other players were waiting for the room and you hadn't challenged the Hidden Boss, so your place was freed for someone else. You can come back in ${minutes} minute${minutes === 1 ? "" : "s"}.`,
} as const;

/**
 * A Boss Battle party's battle's settings (docs/decisions/2026-10-30-boss-party.md), the server's and the app's alike: a
 * raid of up to BOSS_PARTY.max on the draw rule "party", BOSS_CLOCK as the team's one clock, any member's God King call
 * for the team, and the boss at the leader's difficulty (its Maia rating and its offset, as Boss alone). The boss itself
 * (`bossId`) is the caller's to add: a playable one, else random.
 */
export function bossPartySettings(difficulty: string): Partial<Settings> {
  const d = BOSS_DIFFICULTY.find((x) => x.id === difficulty) ?? BOSS_DIFFICULTY.find((x) => x.id === "normal")!;
  return {
    ...RAID_SETTINGS,
    ...bossClockSettings({ bossMaxMoves: RAID_SETTINGS.bossMaxMoves ?? DEFAULT_SETTINGS.bossMaxMoves }),
    lobbySize: BOSS_PARTY.max,
    groupSize: BOSS_PARTY.max,
    drawRuleByStage: ["party"],
    kingAnyCall: true,
    bossNoStrikes: true,
    bossDifficulty: d.elo,
    bossAloneMaia: d.maia,
  };
}

/**
 * The Hidden Boss's fight from his room (HIDDEN_ROOM; Eric, Nov 13): Boss Battle's party battle for the room's four (the party rule:
 * a move two or more picked is played, a tie between moves by their strength: partyMove), the team's one clock, any member's God
 * King call; the boss always him (`bossHidden`: he's hidden from players everywhere else). His forms in turn (RECLUSE_FORMS): the child
 * first, then his adult form, then his phase change and the four boards online (Nov 13: RECLUSE_ONLINE), as in the Crowd's final. The server's alone: a player can't ask for it.
 */
/**
 * A Battle Tower party's floor (docs/decisions/2026-11-20-tower-party.md): Boss Battle's party battle (the party rule, the team's one
 * clock, any member's God King call) for up to TOWER_PARTY.max, every tie to the engine's best (`partyCloseCp` 0), the bosses at the
 * floor's strength (`floor`: core tower.ts floorSettings, the run's deal; no difficulty, no Maia of a pick, as a solo floor).
 */
export function towerPartySettings(floor: Partial<Settings>): Partial<Settings> {
  return { ...bossPartySettings("normal"), lobbySize: TOWER_PARTY.max, groupSize: TOWER_PARTY.max, partyCloseCp: TOWER_PARTY.closeCp, bossDifficulty: 0, bossAloneMaia: 0, bossHidden: false, bossUnfinished: false, ...floor };
}

export function hiddenRoomSettings(): Partial<Settings> {
  return { ...bossPartySettings("normal"), lobbySize: HIDDEN_ROOM.players, groupSize: HIDDEN_ROOM.players, bossId: HIDDEN_ROOM.boss, bossHidden: true, recluseChild: recluseChildFirst() };
}

/**
 * Santa's match at the end of the Holiday Dungeon, refereed on the server (Eric, Dec 18: "make sure that those matches should probably
 * get run on our server ... just so we can verify no cheating"; docs/areas/santa-match.md). All of it is here so Eric can tune it:
 * `boss` is who you meet; `maia` is the Maia rating his strength is set from. The engine server has no Maia, so there he draws
 * from Stockfish's scores (chess looseDraw) by `serverDraw`: how many points worse a move is when it's a third as likely as the best. It's
 * set so players at 1200 and 1600 beat him about as often as they beat Maia at 1600 (Dec 23; reports/santa-server-draw.md). No Stockfish level does: the blunder guard held
 * every one from 1400 to 2333 near perfect play. `joinWaitSec` is how long the match waits for you to come in before it closes.
 * `atOnce` is how many of an account's matches may be on at a time, and `perDay` how many it may start in any 24 hours (each turn
 * costs the engine server two full searches, which the Hidden Boss shares: the review of #1542, S1; the director's numbers).
 * `dungeon` and `way`: the maze he waits in (one of DUNGEON_TOKENS.saved) and the minions nobody gets past on the way to him, by id. A saved
 * run has got to him once it has beaten them all (Dec 21; server santa-run.ts); a test holds the list to the app's maze.
 */
export const SANTA_MATCH = { boss: "santa", maia: 1600, serverDraw: 9, joinWaitSec: 60, atOnce: 1, perDay: 20, dungeon: "holiday", way: ["jingle", "tinsel", "sprout", "cocoa", "nutmeg", "holly"] } as const;

/**
 * The settings of Santa's refereed match (SANTA_MATCH): Boss Battle's party battle for one (the team's one clock, the God King's
 * calls), always against Santa at his own strength, never a difficulty's. The server's alone: a player can't ask for other settings.
 */
export function santaMatchSettings(): Partial<Settings> {
  return { ...bossPartySettings("normal"), lobbySize: 1, groupSize: 1, bossId: SANTA_MATCH.boss, bossHidden: false, bossDifficulty: 0, bossAloneMaia: SANTA_MATCH.maia };
}

/**
 * The Abominable Snowman's refereed match (Eric, Dec 19: "His match is about 3 minutes. It needs fair-play checks (the engine judge or
 * the server), as close as we can get"; docs/areas/snowman-quest.md). Refereed on the server as Santa's is (`SANTA_MATCH`): his moves and
 * your turns' scores come from the engine server alone. `maia`: his strength (the maze's side boss, DUNGEON_TOKENS.sideMaiaMin).
 * `clockSeconds`: the whole match's one clock (Eric, Dec 21: "You have to beat the snowman in 3 minutes, it's a timer that never stops
 * running, there are no turn timers"; docs/decisions/2026-12-21-snowman-clock.md): it starts with the battle's first turn, runs through
 * his turns and yours and never stops; when it runs out, wherever, you lose (his blizzard freezes and shatters your pieces). The device's
 * fight against him keeps the same clock. `testClockMin`: the shortest clock a test switch may ask for (`?snowclock=`, seconds).
 * Only an account whose wall is broken may start one (server/src/snowman-quest.ts), and the same two limits as Santa's hold: `atOnce` on
 * at a time and `perDay` started in any 24 hours. `joinWaitSec`: how long its lobby waits for you. `lateScoreMs`: how long after 0:00 the
 * end may still wait for the scores of a move that went in before it (Eric, Dec 22: "a second or two later it should fire off, but not 20").
 * `owedMs`: when our engine server has owed his move or your move's scores for longer than this at 0:00, nobody wins or loses (Dec 31).
 */
export const SNOWMAN_MATCH = { boss: "abominable-snowman", maia: 1800, clockSeconds: 180, lateScoreMs: 1000, owedMs: 5000, testClockMin: 5, joinWaitSec: 60, atOnce: 1, perDay: 20 } as const;

/**
 * A battle on one clock of `seconds` (Settings.bossMatchClockSeconds): the bank set to all of it with no increment and no move clock of
 * its own, so the bank's rules lose the battle on time, and the host keeps the bank to what the clock has left (the runner's
 * syncMatchClock).
 */
export function matchClockSettings(seconds: number): Partial<Settings> {
  return { ...bossClockSettings({ bossMaxMoves: 0 }, { bankSeconds: seconds, incrementSeconds: 0 }), bossMatchClockSeconds: seconds };
}

/** His clock in seconds: SNOWMAN_MATCH's, or a test switch's (`?snowclock=`; never under testClockMin nor over his own). */
export const snowmanClockSeconds = (test?: number | null): number =>
  test && Number.isFinite(test) ? Math.round(Math.min(SNOWMAN_MATCH.clockSeconds, Math.max(SNOWMAN_MATCH.testClockMin, test))) : SNOWMAN_MATCH.clockSeconds;

/**
 * The settings of the Abominable Snowman's refereed match (SNOWMAN_MATCH): Santa's match's, on his one clock (`clockSeconds`: a test
 * switch's shorter one, else his 3 minutes). The server's alone.
 */
export function snowmanMatchSettings(clockSeconds: number = SNOWMAN_MATCH.clockSeconds): Partial<Settings> {
  return {
    ...bossPartySettings("normal"),
    ...matchClockSettings(clockSeconds),
    lobbySize: 1,
    groupSize: 1,
    bossId: SNOWMAN_MATCH.boss,
    bossHidden: false,
    bossDifficulty: 0,
    bossAloneMaia: SNOWMAN_MATCH.maia,
  };
}

/**
 * The Abominable Snowman's wall of ice (Eric, Dec 21: "Make the cost to fight him actually 5 random boss tokens";
 * docs/decisions/2026-12-21-snowman-wall.md): breaking it takes `tokens` boss tokens, picked at random by the server from every boss token
 * the account holds (core snowman-quest.ts pickWallTokens), once and for good. `brokePopMs`: how long the pop-up that says which tokens it
 * took shows as it breaks (longer than the maze's usual pop-up, DUNGEON_TOKENS.popMs, so its names can be read).
 */
export const SNOWMAN_WALL = { tokens: 5, brokePopMs: 4500 } as const;

/**
 * The golden present behind the Abominable Snowman (Eric, Dec 17 to 18: "the present holds a random boss crate, one per account per
 * dungeon, ever"; Dec 19: "it'll be worth it if you beat him"; docs/decisions/2026-12-21-snowman-match-and-prize.md): a refereed, clean
 * win against him grants one boss crate of every live boss (core pickableBossCrates), unopened in your inventory, once per account ever.
 * A flagged win holds it for a person, as Santa's Claus Crate is held.
 *
 * `champion`: with it comes the Abominable Snowman himself as a champion, in a random color, never tradeable (Eric, Dec 27: "if you beat
 * him, then you get him, unlock him as a champion"; docs/decisions/2026-12-27-snowman-champion.md). He comes from nowhere else, so he's
 * never in READY_CHAMPIONS, and only an account that has him, or an admin, is shown that he exists (core champions.ts `championShown`).
 */
export const SNOWMAN_PRIZE = { cratesPerBoss: 1, champion: "abominable-snowman" } as const;

/**
 * cpFromExpected's bounds: an expected score at or past either is a decided position (won or lost), read as about +-2,015 cp, so the
 * curve is flat past them and can't tell such moves apart. Shared, so whatever reads that flatness (the Hidden Boss's window online,
 * bosses/recluse-pick.ts hisChoices) can't drift from the clamp. Dec 7, the review of #1322, M1.
 */
export const EXPECTED_DECIDED = { lost: 0.0006, won: 0.9994 } as const;

/**
 * A move's centipawns from the mover's expected score (0 to 1), by Lichess's win-chance curve (expected = 1 / (1 +
 * e^(-0.00368208 cp))), as the judge measures expected scores, not centipawns. Kept inside +-2000 (a decided position:
 * EXPECTED_DECIDED).
 */
export function cpFromExpected(expected: number): number {
  const e = Math.min(EXPECTED_DECIDED.won, Math.max(EXPECTED_DECIDED.lost, expected));
  return Math.log(e / (1 - e)) / 0.00368208;
}

/** The other way: the expected score (0-1) of an evaluation in centipawns, on the same curve (Santa's Sleigh Ride adds its gain to his). */
export function expectedFromCp(cp: number): number {
  return 1 / (1 + Math.exp(-0.00368208 * cp));
}

/**
 * The settings for a battle on BOSS_CLOCK: the bank and its increment, and a move clock no bank can reach (the bank plus
 * the increment on every move a battle can have), so the bank decides. The Hidden Boss's Bullet still replaces it when
 * it comes (its own bank and increment).
 */
export function bossClockSettings(s: Pick<Settings, "bossMaxMoves">, clock: { bankSeconds: number; incrementSeconds: number } = BOSS_CLOCK): Partial<Settings> {
  return {
    bossClock: true,
    timeBankSeconds: clock.bankSeconds,
    timeIncrementSeconds: clock.incrementSeconds,
    moveClockSeconds: clock.bankSeconds + clock.incrementSeconds * s.bossMaxMoves,
    moveClockSteps: [],
  };
}

/**
 * Boss alone (you alone against a boss: a raid of one, on this device) scores as before (no cap, streaks or 2
 * decimals): with nobody to compare with, every round score is 0 but a miss, and its scoreboard is going away.
 */
export const BOSS_ALONE_SCORING: Partial<Settings> = { crowdScoring: undefined };

/**
 * The Battle Tower (docs/decisions/2026-11-18-battle-tower-design.md). Several bosses on one side (PR 6): each boss's rage
 * meter fills at `rageScale[n - 1]` of its speed on a floor of n bosses (first guesses; the tower's sim tunes them), and the
 * bosses in `apart` are never on one floor: Hollow and Smudgy (both hide what is on a square; Eric, Nov 18), and, for now, the pairs
 * the kit found colliding (Eric, Nov 19: "if two boss things collide badly just for now make note of which combination to not use"):
 * Smudgy and Alfil (Repaint while the Slam holds pieces up), Alfil and Grex (the Slam lifts a piece blocking a boss pawn's
 * promotion), Dash and Smudgy (Dash's extra move ignores the side's stops and can slide the hidden rook).
 * docs/decisions/2026-11-19-tower-apart-pairs.md.
 */
export const BATTLE_TOWER = {
  /**
   * The climb (core tower.ts; the design's section 3): 99 floors, each one game. Only ever raised: a run saved above it would end there
   * as the top (core finishFloor), its best held at it (server tower.ts, soloBest).
   */
  floors: 99,
  /**
   * A run's lives (Eric, Nov 20: "2 lives I think is still the way to go. And yeah, it just takes you on to the next match, and it just
   * counts. You just advance."): a floor lost or drawn (or left after your 2nd move) costs one and the climb goes on, the next floor
   * dealt as after a win; a loss with none left ends the run (core finishFloor). 2: the third loss ends it. Only floors won count to a
   * best. docs/decisions/2026-11-20-tower-lives.md.
   */
  lives: 2,
  /** How many bosses a floor has, looping: floor f has pattern[(f - 1) % pattern.length] (Eric: "1 boss then 2, maybe 2 again, then 3"). */
  pattern: [1, 2, 2, 3] as readonly number[],
  /**
   * Floors before stockfishFrom: Maia at maiaStart, then each floor adds the step of the last `maiaSteps` row whose floor it has reached
   * (held at Maia's top, 2500). Eric, Nov 20 (the climb sim: +100 a floor ended every run by floor 8): "for the first 10 levels, it
   * should probably just climb like 20 per ... go up like 20 points for the first 5 levels, and then go up like 30 points, and then like
   * maybe 40 points ... players feel pretty comfortable getting, you know, 10 levels in ... Getting to 20 levels should be doable ...
   * around the 30 mark ... keep it clamped in like the 15 to 1700 range for a bit." Gentler to floor 10 since Dec 23 (Eric, a new player
   * lost floor 1: "that's supposed to be like a free as hell match"), then catching up by floor 20. Before bossesBonus: 600, 640 (floor
   * 5), 730 (10), 1230 (20), 1630 (30), 1710 (50). docs/decisions/2026-12-23-easier-bosses.md, reports/easy-bosses.md.
   */
  maiaStart: 600,
  maiaSteps: [
    [2, 10],
    [6, 18],
    [11, 50],
    [21, 40],
    [31, 4],
  ] as readonly (readonly [number, number])[],
  /**
   * A floor's rating moved by how many bosses it has: [one, two, three] (a floor with more uses the last), within the same caps and never
   * under Maia's lowest (BOSS_BRAIN.maiaRatingMin). A lone boss +100 (Eric: "solo bosses get a little bit extra strength"; +200 until the
   * gentler climb of Nov 20). Dec 10, Eric: "the bosses are obviously much more difficult when there's 2 or 3 of them ... make it so they
   * get clamped down a little bit for 2 and then clamped down a little more for 3 ... 2 bosses should not be [much harder]"; the
   * director's call: two -100 and three -200, so floors 30 to 50 read about 1730 to 1810 alone, 1530 to 1610 with two, 1430 to 1500
   * with three. (Until Dec 10 two and three bosses were both +0.) docs/decisions/2026-12-10-tower-more-bosses-weaker.md.
   */
  bossesBonus: [100, -100, -200] as readonly number[],
  /** A lone boss has his bonus from this floor on (Dec 23); before it he plays at the floor's own rating. */
  loneBonusFrom: 11,
  /**
   * The first floors play like bad players (Eric, Nov 26: "everybody should be getting through the first like 6, 7, 8 without like any
   * issue, unless you're like a terrible, terrible chess player ... I want these guys to play like bad players for the first 8 to 10
   * levels"). Maia is at its lowest rating there already (BOSS_BRAIN.maiaRatingMin; reports/maia-calibration.md: 600 "can't be made
   * easier"), so these floors draw Maia's move looser instead (core floorDraw): rows of [floor, temperature, topP], on straight lines
   * between them, held at the first row before it; from the last row's floor on, BOSS_BRAIN's own draw (the last row is it: 0.8, 0.9).
   * A temperature above 1 and topP 1 make a low player's real slips likelier (the box draws from every legal move). Solo and online
   * alike: the battle's brain plan carries it (BossBrainPlan.draw, NetBossBrain.draw). The sims' tries: reports/tower-sim.md.
   */
  carelessDraw: [
    [1, 2.5, 1],
    [10, 0.8, 0.9],
  ] as readonly (readonly [number, number, number])[],
  /**
   * Never a gift (Eric, Nov 26: "I don't want these bosses to [be] giving up your queen for nothing, but ... sometimes if they leave their
   * queen hanging because they just like miss a move ... that's normal for a bad player"): on every Maia floor, a drawn move that puts the
   * moved queen or rook (giftPieces) where it's simply lost is drawn again from Maia's other listed moves (boss-brain.ts giftedMaterial: a
   * static exchange on its square with chess.js, no engine; lost: the crowd comes out at least giftLoss pawns up, net of what the move
   * took). A piece already hanging may stay hanging: a missed threat is allowed. The director's call: rooks too (a rook for nothing
   * reads as a gift as much as a queen); a rook for a minor piece (2) is a bad trade, not a gift.
   */
  giftPieces: ["q", "r"] as readonly string[],
  giftLoss: 3,
  /**
   * From this floor Stockfish (Eric: "at 50 wins ... we swap to stock fish and continue up"): its UCI_Elo stockfishStart, +stockfishStep a
   * floor, held at its ceiling (ENGINE_MAX_ELO, 3190); from the floor after that, its best every move. Nov 20 (the director's call, with
   * the gentler Maia climb): from about where Maia's floors end (1750, not a jump to 2500), +31 a floor: its ceiling on floor 98, and the top floor (99) its best.
   */
  stockfishFrom: 51,
  stockfishStart: 1750,
  stockfishStep: 31,
  /** Leaving a floor under way is free before your leaveFreeBefore-th move (the floor fought again later, the same bosses), else a loss (a life). */
  leaveFreeBefore: 2,
  /**
   * Solo and squad climbs (Eric, Dec 4: "the first 10 levels are free to play by yourself or with other people ... any round you play with
   * people [after that] turns ... the whole thing [into] a squad"; docs/decisions/2026-12-04-tower-squad-climbs.md): floors up to this one
   * played with others (friends or bots) leave a climb solo; a floor above it begun with others makes the whole climb a squad climb, for
   * good (server tower.ts, `squad`). A solo climb counts for the solo best, a squad climb for the squad best.
   */
  soloFloors: 10,
  /**
   * A solo floor reported won sooner than this after its start, by the server's clock, is refused, the floor still under way (server
   * tower.ts, finishTowerFloor): a sanity check on the device's word, well under any real win (a four-move mate takes longer). Not
   * where TEST_SWITCHES is on (local, e2e, staging).
   */
  soloWinMinSeconds: 10,
  rageScale: [1, 0.75, 0.6] as readonly number[],
  /**
   * Floors that are one boss's alone (Eric, Nov 27, the Stranger: "he shows up after 10 rounds of the battle tower ... He'll show up a
   * few times in the battle tower at different strengths"): on each, that boss alone, at a lone boss's strength for the floor
   * (floorStrength with one boss), whatever the pattern says; the deal skips the floor (the decks go on to the next). He's never in a
   * deck. Beating him on one of them unlocks him in the Boss Battle picker (core tower.ts, floorUnlocks). His floors deal as any
   * other while he isn't ready to meet (unlockReady: no art yet, or in the game for admins first and the climb not an admin's) or rests.
   */
  bossFloors: { 10: "stranger", 20: "stranger", 30: "stranger", 40: "stranger", 50: "stranger", 60: "stranger", 70: "stranger", 80: "stranger", 90: "stranger" } as Readonly<Record<number, string>>,
  /**
   * Which ultimates a boss of his own floors brings on each of them, in order (Eric, Dec 10: "every 10 levels he'll be back, but he'll
   * have like some new moves"; Dec 14, Soul Blade: "add this to floor 20 and 30 versions of him, at most once per game, but comes 2nd to
   * his gravity ult in floor 20, comes first at floor 30, on floor 30 he uses 2 of his 3 ults every game and thereafter"): one entry per
   * floor of his, in floor order (10, 20, … 90), the last repeating. An entry of one is that ultimate alone at its own cap (floor 10: his
   * storm, up to stormMax); of two or more, each once, in that order (the battle's ultMax is their count). Words: "storm", "gravity"
   * (Gravity Well), "soulblade" (Soul Blade). Floor 20: Gravity Well, then Soul Blade; 30 and after: Soul Blade, then the storm and
   * Gravity Well by turns (the storm on 30, 50, 70, 90; the well on 40, 60, 80). Outside the tower he keeps his roster ultimate (the
   * storm). core tower.ts floorUltimates; docs/decisions/2026-12-14-stranger-floor-ults.md.
   */
  bossFloorUltimates: {
    stranger: [
      ["storm"],
      ["gravity", "soulblade"],
      ["soulblade", "storm"],
      ["soulblade", "gravity"],
      ["soulblade", "storm"],
      ["soulblade", "gravity"],
      ["soulblade", "storm"],
      ["soulblade", "gravity"],
      ["soulblade", "storm"],
    ],
  } as Readonly<Record<string, readonly (readonly string[])[]>>,
  /**
   * Which passive a boss of his own floors brings on each, by meeting (Eric, Dec 13: "The second time you run into him, he no longer
   * freezes then burns your piece. We're gonna add a new move ... Cyclone"): his floors in order take the list's entries one by one, the
   * last repeating (the Stranger: Frostfire on his first floor, 10, then the Cyclone on 20 to 90; a new move for floor 30 goes in as a
   * third entry). His ultimates by floor stay as bossFloorUltimates has them; outside the tower he keeps his roster passive (Frostfire).
   * core tower.ts floorPower; docs/decisions/2026-12-13-stranger-cyclone.md.
   */
  bossFloorPowers: { stranger: ["frostfire", "cyclone"] } as Readonly<Record<string, readonly string[]>>,
  /**
   * The ultimates a boss of his own floors brings in a boss battle off the tower, in the order wins there earn them (Eric, Dec 17: "If
   * you've beaten him at floor 10, he has his first one. Floor 20, he gets his second one", floor 30 all three): one for each floor of his
   * at or under your best floor won (core tower.ts ultimatesWon), each once a battle in a random order (Settings.strangerUlts). The
   * Stranger: his storm (floor 10's), Gravity Well (20's first), Soul Blade. docs/decisions/2026-12-17-stranger-solo-ults.md.
   */
  soloUltimates: { stranger: ["storm", "gravity", "soulblade"] } as Readonly<Record<string, readonly string[]>>,
  /**
   * Bosses whose ultimate never comes on a tower floor of several (2 or 3 bosses; solo and party alike; the runner sets it up as the
   * floor starts, so solo and online agree). Eric, Nov 20: "Disable wrangler ult plz in battle tower", then "if wrangler is solo in battle
   * tower he fires his ult off still ... just make sure in all modes for him he can only ult once a game then it turns gray": alone on a
   * floor he keeps it (once, as everywhere: showdownMax). Wrangler's code id is `pig`. His meter stays on the bar, empty and dimmed, never
   * filling (nothing hidden). Outside the tower nothing changes. The gates are generic (prepareTurn's ultimate
   * step, ultimateNow, the test trigger, the meter) plus Wrangler's own showdown checks: a boss added here whose ultimate is set up
   * elsewhere needs its own gate too (tower.test.ts runs every boss listed). docs/decisions/2026-11-20-tower-fixes.md.
   */
  noUltimate: ["pig"] as readonly string[],
  /**
   * The most ultimates each boss has on a tower floor of this many bosses (solo and party alike; the runner sets it on each boss's powers
   * as the floor starts, `ultMax`, so solo and online agree and a restored battle keeps it). Eric, Nov 22 (a floor of three where Smudgy
   * ulted twice): "when there's 3 bosses, they should each be maxed out at 1 ult ... They only ult once each at most." On top of each boss's
   * own cap (maxUltimates, repaintMax, showdownMax, once a battle): the lower wins. After his last, his meter stays on the bar, empty and
   * dimmed, and stops charging (as Timber's and Chandy's after theirs); the test trigger refuses. The ultimate only: a second meter
   * (Ginger's Super Freeze, Dash's Scramble Rush) keeps its own cap. A size not listed (a floor of two) keeps every boss's own cap; a lone
   * floor never reads this (one boss, as in every mode). The gates are the dispatcher's (boss-powers.ts `ultCapped`).
   * docs/decisions/2026-11-22-tower-three-ult-cap.md.
   */
  ultsOnFloorOf: { 3: 1 } as Readonly<Record<number, number>>,
  /**
   * Bosses whose power adds pieces to the board, not their ultimate: on a tower floor of several, only the first of them in the floor's
   * turn order (the primary) keeps it; the others' is off all floor (the runner marks their powers `noAdd` as the floor starts, so solo
   * and the party's room agree, and a restored battle keeps it). One of them on a floor, a lone floor, and every other mode: unchanged.
   * Eric, Nov 20: "maybe we need a rule where one boss acts as the primary when it comes to certain moves IE hippo and Babur both
   * shouldn't be 'growing' pieces", then "for any move that's an 'add pieces' move, but it's not their ult. Only one is active during
   * the battle tower, so solo battle tower bosses it's fine." Babur's balloons (`tiger`), Timber's workshop drops, Don Dough's rising
   * dough (`zebra`), Sawyer's split pawn; Puddles (`gardener`) grows his pieces at his Watering, his ultimate, so off the primary the
   * Watering still comes but every seed that would grow a piece comes up as nothing (the director's call: Eric named the hippo).
   * Each boss's own code reads `noAdd`. docs/decisions/2026-11-20-tower-primary-boss.md.
   */
  addsPieces: ["tiger", "gardener", "timber", "zebra", "sawyer", "bramble"] as readonly string[],
  apart: [["hollow", "smudgy"], ["smudgy", "alfil"], ["alfil", "grex"], ["dash", "smudgy"]] as readonly (readonly [string, string])[],
  maxBosses: 3,
} as const;

/**
 * The Battle Tower's Tickets and the seal's shop (Eric, Dec 5; v2, Dec 7: docs/ideas/tower-shop-v2.md, docs/decisions/2026-12-07-tower-shop-v2-rules.md;
 * core tower-shop.ts). Tickets are the tower's own currency, the account's for one climb (Eric, Dec 8: "When your run ends, your tickets
 * go to 0": a climb's end takes them, however it ends) and written only by the server (the ledger's `tickets`). A floor WON pays `tickets.base`, plus `tickets.step` for every `tickets.every` floors above the first ones (now 30 on
 * every floor, and up to 40 with best moves; Eric, Dec 7: "let's make it 30 tickets per round up to 40 for making good plays"; it was 5,
 * rising 1 every 20 floors); a floor lost, drawn or left pays none.
 *
 * `startTickets` (Eric, Dec 7: "the first time you go to the shop ... he says like, oh, it's your first time. Here's an extra 100 tickets
 * to get you started"; docs/decisions/2026-12-08-tower-start-tickets.md): once a climb (a solo climb, or each member's own copy of a party's),
 * the seal pays it on your first visit to his shop once that climb has won a floor, so starting and dropping climbs pays nothing. A visit
 * with no climb of yours open (and no tower party) shows no shelves: he says to come back once you've started one.
 *
 * The seal's counter shows `show` items, drawn by weight from the items your best floor has unlocked and that are built (`ready`); a
 * locked or unbuilt item never takes a slot. An item with a `chance` of its own (the Dice Block's third: Eric, Dec 8, "Maybe like ... a
 * third of the shops show a dice block") is on a visit's counter by that chance, whatever the floor, never by weight, and the free refresh
 * doesn't bring one its roll left off. Deeper floors show the rarer tiers more often: an item's weight times (1 + floor ÷ `scale`'s
 * number for its tier; commons unchanged), "floor" the one you play next. A new counter after every floor that ends (won, lost or drawn;
 * a free leave doesn't count), and one free refresh a visit (three more, drawn first from the ones not shown). You hold at most `carry`
 * items (`holdMax`: at most that many of one item), and everything you hold goes into every floor, each item at most once a floor. The
 * seal buys any item you hold back for `sellBack` of what you paid for it (your latest buy of it; its price if none is found), rounded down.
 *
 * Each item: its `name` and card `line` (70 characters or fewer: the card's two rows at 360 px), `price` in tickets, `tier` (the slot's
 * color) and `weight` (how often it shows), `unlockAfter` (your best floor, solo or squad; 0: from the start), `use` (`start`: it acts as
 * the floor begins; `lands`: it acts by itself once its rule holds; `king`: you use it from the God King's menu on your turn, and it
 * doesn't use your move; `bought`: it acts as you buy it and takes no slot), `ready` (its effect is built: false, it isn't for sale and
 * never shows), and `holdMax`, `perClimb` and `chance` where it has one. Prices, weights and unlock floors are first guesses: Eric tunes them from play.
 */
/**
 * A won floor's tickets on the result screen (components/Ticket.tsx TicketsEarned; Eric, Dec 7: a floor pays 30, "it should just do more
 * stack, and then it can do multiple piles of stacking"): every ticket earned flies out and lands, `pile` to a pile, the piles side by
 * side; each `gapMs` after the one before, each flight `tossMs`. 30 land in about 1.7 s (the coins' 10 take about 1.4 s). A pile's riffle
 * (tickets-sounds.ts) plays its landings: one flick every `gapMs`. They wait for the end screen's XP to fill, at most `waitMs`. Then
 * (Eric, Dec 10: components/Ticket.tsx TicketsEarned) the piles rest `holdMs` and go into the small ticket under them one by one, top
 * first, one every `inGapMs`, each flight `inMs` (tickets.css `tk-in`), the ticket bouncing `bounceMs` as each lands and your total
 * counting up by one: 30 go in about 1.9 s.
 */
export const TICKET_STACK = { pile: 10, gapMs: 35, tossMs: 700, waitMs: 15_000, holdMs: 450, inGapMs: 50, inMs: 420, bounceMs: 150 } as const;

export const TOWER_SHOP = {
  tickets: { base: 30, every: 20, step: 0 },
  /**
   * Boingo's tower on a tower floor (Eric, Dec 14: "always pays out tickets ... exponential, like 1,000 is the grand prize, and then
   * 250, 100, 50, 25, 25"): tickets by the rows stacked, 0 to 8 (BOSS_POWERS.boingoStack), paid with the floor's end, won, lost or
   * drawn, on top of the height's own result. The brief's `towerStackTickets`. Core tower-shop.ts stackTickets.
   */
  stackTickets: [25, 25, 25, 25, 25, 50, 100, 250, 1000] as readonly number[],
  startTickets: 100,
  show: 3,
  carry: 3,
  sellBack: 0.5,
  scale: { uncommon: 100, rare: 50, "very-rare": 33 } as Readonly<Record<string, number>>,
  items: {
    "extra-time": { name: "Extra Time", line: "You get 5 more minutes on your clock.", price: 4, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
    spyglass: { name: "Spyglass", line: "The bosses' cards show when their next powers come.", price: 4, tier: "common", weight: 10, unlockAfter: 0, use: "start", ready: false },
    cleanse: { name: "Cleanse", line: "Clears the board of the bosses' effects.", price: 6, tier: "common", weight: 16, unlockAfter: 0, use: "king", ready: false },
    hush: { name: "Hush", line: "The bosses' next power doesn't come.", price: 6, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
    "extra-pawn": { name: "Extra Pawn", line: "A pawn joins your third rank once you've lost a pawn.", price: 8, tier: "common", weight: 14, unlockAfter: 0, use: "lands", ready: true },
    "slow-start": { name: "Slow Start", line: "The bosses' first power and ultimate come 5 turns later.", price: 8, tier: "common", weight: 10, unlockAfter: 0, use: "start", ready: true },
    "extra-strike": { name: "Extra Strike", line: "Your champion gets one more Strike this floor.", price: 8, tier: "common", weight: 10, unlockAfter: 0, use: "king", ready: true },
    roadblock: { name: "Roadblock", line: "Blocks the square the bosses most want to move to, for one move.", price: 8, tier: "uncommon", weight: 8, unlockAfter: 0, use: "king", ready: true },
    freeze: { name: "Freeze", line: "The piece the bosses most want to move is frozen for 2 of their turns.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 0, use: "king", ready: true },
    lullaby: { name: "Lullaby", line: "The bosses' ultimate meters go back to empty.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 5, use: "king", ready: true },
    "sleepy-bosses": { name: "Sleepy Bosses", line: "The bosses play their first 10 moves a little worse.", price: 10, tier: "uncommon", weight: 8, unlockAfter: 5, use: "start", ready: true },
    // (25 since Eric, Dec 11: "This pawn pair should probably cost about 25, not 14"; it sells back for 12.)
    "pawn-pair": { name: "Pawn Pair", line: "A pawn joins your third rank each time you lose one, twice.", price: 25, tier: "uncommon", weight: 6, unlockAfter: 5, use: "lands", ready: true },
    "second-stand": { name: "Second Stand", line: "Your champion's Last Stand can save you twice this floor.", price: 15, tier: "uncommon", weight: 5, unlockAfter: 8, use: "lands", ready: false },
    "reinforcement-bishop": { name: "Reinforcement Bishop", line: "A bishop joins your back rank when you're 2 pawns down after move 10.", price: 22, tier: "uncommon", weight: 5, unlockAfter: 5, use: "lands", ready: true },
    "comeback-knight": { name: "Comeback Knight", line: "A knight joins your side when you're 2 pawns down after move 12.", price: 22, tier: "uncommon", weight: 5, unlockAfter: 10, use: "lands", ready: true },
    // (Held one at a time, Eric, Dec 9: "Only allow 1 dice block in your inventory at a time": docs/decisions/2026-12-10-dice-one-held.md.)
    "dice-block": { name: "Dice Block", line: "Roll it for a piece or a boss's power on your side.", price: 28, tier: "rare", weight: 4, chance: 1 / 3, unlockAfter: 5, use: "king", ready: true, holdMax: 1 },
    "crystal-ball": { name: "Crystal Ball", line: "Shows the 3 best moves right now.", price: 10, tier: "rare", weight: 3, unlockAfter: 10, use: "king", ready: true, holdMax: 1 },
    "reserve-rook": { name: "Reserve Rook", line: "A rook joins your back rank when you're 4 pawns down after move 15.", price: 35, tier: "rare", weight: 3, unlockAfter: 10, use: "lands", ready: true },
    "extra-life": { name: "Extra Life", line: "You get one more life for this climb.", price: 45, tier: "rare", weight: 2, unlockAfter: 10, use: "bought", ready: true, perClimb: 1 },
    "queens-return": { name: "Queen's Return", line: "A queen joins your back rank when you're 6 pawns down after move 12.", price: 60, tier: "very-rare", weight: 1, unlockAfter: 15, use: "lands", ready: true, holdMax: 1 },
  },
  /**
   * The three piece items (step 2, Dec 5; docs/decisions/2026-12-05-tower-piece-items.md; chess tower-items.ts). Eric: "the player never
   * places anything; our engine picks where a piece lands, so it brings you back without being instantly game-winning". An item lands as
   * your turn begins, once its rule holds: the Extra Pawn once you have fewer than 8 pawns (a ninth is a position no game can reach, and
   * the engine refuses it), on your third rank in front of a pawn of yours; the Reinforcement Bishop after your `bishopAfter`th move while you're `bishopBehind` pawns or more down
   * in material, on your back rank; the Comeback Knight after your `knightAfter`th move while you're `knightBehind` pawns or more down in material (P 1, N and B 3, R 5, Q 9),
   * on your half of the board. Both then leave you at most 1 pawn up in material, never a whole piece up in a level game (the director's
   * call, Dec 6: bishopBehind 1 to 2); the Bishop's edge is landing from move 11 (after your 10th), the Knight's its squares. Never while you're in check. The squares it may take (pure, the same on the
   * server, the host and solo): empty, no boss's mark on them, a position the engine can read (no check on his king, never more pieces
   * than promotions could make), the piece not left hanging, no more of your material hanging than before, and no mate in one it didn't
   * leave already; `looks` of them (seeded), each searched at `nodes`. The engine takes the one whose gain (your expected score after,
   * against before, both your move, in pawns of log-odds: BOSS_POWERS.bouncePawnLogit, as Alfil's Slam measures) is in `swing` nearest
   * `target`; none in it, the nearest to it (a bishop or knight is a whole piece: from an even position the engine reads one as far more
   * than 2 pawns, so it takes the square worth least). No square yet: it waits for a later turn. An item that never lands stays yours.
   *
   * v2 (Dec 7, phase B): the **Pawn Pair** lands as the Extra Pawn does, up to `pairLands` times a floor (each time you're short a pawn);
   * the **Reserve Rook** after your `rookAfter`th move while you're `rookBehind` pawns or more down, and **Queen's Return** after your
   * `queenAfter`th while you're `queenBehind` or more down, both on your back rank, so a rook leaves you at most 1 pawn up and a queen at
   * most 3 (the design's call 8: insurance, never a level game won outright). The queen only on a square no boss piece attacks, where it
   * attacks none of theirs (Eric, Dec 6: "somewhere safe but not aggressive"); never check, as no piece item gives one.
   */
  pieces: { swing: [1, 2] as readonly [number, number], target: 1.5, looks: 8, nodes: 20_000, bishopAfter: 10, bishopBehind: 2, knightAfter: 12, knightBehind: 2, rookAfter: 15, rookBehind: 4, queenAfter: 12, queenBehind: 6, pairLands: 2 },
  /**
   * The items that change the bosses' state or the clock (v2, Dec 7, phase B; docs/decisions/2026-12-07-tower-shop-v2-items.md; chess
   * tower-uses.ts). The God King's menu's items ("king"), used on your turn, each once a floor, the turn then dealt again (as the Dice
   * Block's roll): **Extra Time** adds `extraTimeSeconds` to your clock's bank; **Lullaby** empties every boss's ultimate meter (a warning
   * called off); **Hush** quiets the next turn change at which a boss's power would come (no passive, no ultimate: its timing goes on as if
   * it had, and an ultimate due empties his meter); **Extra Strike** is the God King's Strike without a charge; **Freeze** holds the piece the
   * bosses most want to move (his best move's, by the engine) as the Dice Block's Freeze holds (its length and look: `dice.moves.freeze`); **Roadblock**
   * bars the square they most want to move to (his best move's) for `roadblockMoves`. The floor's start ("start"): **Slow Start** quiets the
   * first `slowTurns` turn changes after the first power's (BOSS_POWERS.firstPassive), the meters gathering nothing from time meanwhile;
   * **Sleepy Bosses** plays every `sleepyEvery`th of the bosses' first `sleepyMoves` moves as the God King's Strike's weaker move.
   */
  // (300: Eric, Dec 7, "I don't think we need 30 seconds on your clock extra. That's like nothing ... an extra 5 minutes.")
  extraTimeSeconds: 300,
  /**
   * The Crystal Ball (v2, Dec 7, phase C; docs/decisions/2026-12-07-tower-shop-v2-crystal.md; chess tower-uses.ts): used from the God King's
   * menu on your turn, it shows the engine's 3 best moves now with the 50 v 50 power-up's arrows and numbers, worked out by your own device,
   * until your move goes in. The server spends it before anything shows (solo: POST /api/tower/item/use with the board's ply; a party: the
   * room's `item` message, the lines shown only to whoever used it). That move is helped: it never earns a best-move ticket and fair play
   * leaves it out. `helpedMax`: the most helped moves a player can have on one floor, whatever a device sends (one Crystal Ball a floor
   * makes it 1 in play; this is the last guard, never the one that does the work).
   */
  helpedMax: 3,
  /**
   * Best-move tickets (v2, Dec 7, phase C; the design's "Best-move tickets"; chess tower-best.ts): a floor WON pays 1 more ticket for each
   * best move you found on it, at most `perFloor` (10 since Dec 7: a floor pays 30 to 40, Eric). A best move: your `fromMove`th move or later; by the judge's own scores the best beats the
   * second best by `gap` or more of expected score (0 to 1) and you played it; not a recapture on the square just taken on, not played out
   * of check, the game not already decided (the best worth between `decided`); and a turn fair play counts (no boss power, no item used, not
   * the God King's move, never a move the Crystal Ball showed you). Measured on the fair-play bank (mockups/tower-shop-v2/best-move-gap.mjs):
   * 12.5% of moves after move 8 qualify at a gap of 0.10, so about 0.9 a won floor for a player who finds 30% of them.
   */
  bestMove: { gap: 0.1, fromMove: 9, decided: [0.05, 0.95] as readonly [number, number], perFloor: 10 },
  roadblockMoves: 1,
  slowTurns: 5,
  sleepyMoves: 10,
  sleepyEvery: 2,
  /**
   * The Dice Block (Eric, Dec 6; docs/decisions/2026-12-06-dice-block.md; core tower-dice.ts draws the roll, chess tower-dice.ts lands
   * it). You roll it from the God King's menu on your turn, once a floor (`perFloor`), never in check; the roll doesn't use your move.
   *
   * - `faces`: each face's weight. A face that can't land now (a ninth pawn, a third knight, no safe square, no boss move that can land)
   *   is greyed on the cube and left out, and the rest re-weighted (Eric: the boss move "a third of the time"; the queen rare).
   * - `tiers`: a boss-move roll's tier, by weight (Eric: "like a 50, 25, 12.5 type of thing"; the director's tiers), over the tiers
   *   with a move that can land now; then one of that tier's moves, each as likely.
   * - `moves`: the boss moves cast for you (the engine picks every target; you never place anything), each with its boss (its picture
   *   and reel card), its tier from its measured gain (the decision note's table: Weak under 0.75 pawns, Decent 0.75 to 1.5, Strong
   *   over 1.5, Ultimate a boss's ultimate whatever it measures), and what it does: `hold` (that many of his pieces can't move for
   *   `moves` of his moves, the kind naming its look and words), or a board edit in a gain `band` (pawns of log-odds, as the piece items
   *   measure) the engine aims for (its middle; none in it: the nearest).
   * - `pieces`: the piece faces' squares: a pawn on your ranks 2 to 4, a knight, bishop, rook or queen on your half; the pawn aims for
   *   `pieces.swing` above, the rest take the square worth least (a whole piece reads as far more than 2 pawns).
   * - `looks`: how many targets the engine weighs (seeded), each at `pieces.nodes`.
   * - `beats` (ms): the cube's tumble and the reel's spin (the mockup's motion; the moments' lengths: chess tower-dice.ts DICE_BEATS).
   */
  dice: {
    perFloor: 1,
    faces: { pawn: 45, boss: 33, knight: 7, bishop: 7, rook: 5, queen: 3 },
    tiers: { weak: 55, decent: 30, strong: 12, ult: 3 },
    moves: {
      freeze: { name: "Freeze", boss: "gingerbread", tier: "weak", hold: { kind: "frozen", count: 1, of: 3, moves: 2 } },
      moonbeam: { name: "Moonbeam", boss: "moo", tier: "weak", hold: { kind: "stunned", count: 1, of: 16, moves: 1 } },
      rapidFire: { name: "Rapid Fire", boss: "chandy", tier: "weak", hold: { kind: "dizzy", count: 3, of: 3, moves: 1 } },
      superFreeze: { name: "Super Freeze", boss: "gingerbread", tier: "weak", hold: { kind: "frozen", count: 9, of: 9, moves: 1, block: true } },
      drag: { name: "Lasso Drag", boss: "pig", tier: "weak", band: [0.1, 0.9] },
      leapfrog: { name: "Leapfrog", boss: "hopper", tier: "decent", band: [0.75, 1.5] },
      tusks: { name: "Tusks", boss: "alfil", tier: "strong", band: [1.5, 3] },
      flurry: { name: "Moonbeam Flurry", boss: "moo", tier: "ult", hold: { kind: "stunned", count: 5, of: 5, moves: 1 } },
      gnaw: { name: "Gnaw", boss: "timber", tier: "ult", band: [0.75, 2] },
    },
    looks: 8,
    beats: { popMs: 300, tumbleMs: 2500, landMs: 900, reelMs: 2600 },
    /**
     * The dice's own sound (Eric, Dec 9: "the muted one", "an alternating, like infinitely playing sound"; app sound.ts `diceSpin`,
     * `diceLand`). `stepMs`: one note of its spin every this many ms, while the cube tumbles and the boss move's reel spins. 40, 50 and 60
     * are the three Eric heard; he picks by how fast the cube looks on his phone (Eric: "Let's go right in the middle at 50"). A tunable,
     * never a player's setting. `level`: its notes' loudness, matched to the reveal's steel pan by their peaks (measured: 0.57).
     */
    sound: { stepMs: 50 as 40 | 50 | 60, level: 0.57 },
  },
} as const;

/**
 * Boss powers (boss-powers.ts in the chess package). Turns are the crowd's moves. Every power is decided on the
 * server from the match's seed and the position, never breaks check and never leaves the crowd without a move.
 */
export const BOSS_POWERS = {
  /** The first passive comes as this crowd turn begins. */
  firstPassive: 2,
  /**
   * The held pieces' rule (Eric, Dec 4; docs/decisions/2026-12-04-held-piece-safe.md): a crowd piece a boss's power kept from moving
   * on the crowd's last turn can't be taken by the bosses' next move. A pawn can, unless the capture gives check or gains him at
   * least heldPawnSwing pawns (centipawns ÷ 100, cpFromExpected) over his best move that takes none, by his engine's own scores.
   */
  heldPawnSwing: 2.5,
  /** Freeze: a crowd piece (never the king) is iced for this many crowd turns, every 4 to 6 turns (from its start). */
  freezeTurns: 2,
  freezeEvery: [4, 6] as readonly [number, number],
  /**
   * The blizzard (Ginger's ultimate; Eric, Oct 12: "Ult lasts 3 turns now: 1 unmelted piece turn 1, turn 2 about 4–5
   * pieces, then all"): it lasts blizzardTurns crowd turns (at least 2). On each but the last, blizzardFree's entry for
   * that turn is how many of the crowd's pieces are free in all, a number in its range drawn from the seed (turn 1 one,
   * turn 2 four or five); the rest are iced. Pieces once free stay free, and the ones that thaw next turn show cracked,
   * dripping ice the turn before. On the last turn the ice is gone and every piece moves. The meter stays empty through
   * all of them, and the freeze waits until it's over.
   */
  blizzardTurns: 3,
  blizzardFree: [
    [1, 1],
    [4, 5],
  ] as readonly (readonly [number, number])[],
  /**
   * Ginger's Super Freeze, his second meter (Eric, Nov 18: "another ult meter bar ... it'll probably be around turn like 8 to 15";
   * "up to twice in 60 moves"; docs/decisions/2026-11-18-ginger-super-freeze.md). It fills one step a crowd move, full after a number
   * of crowd moves drawn from the seed in superFreezeEvery (so the first is ready between crowd turns 8 and 15), and comes as the
   * crowd's move lands on the turn it's full (the start of his turn, while he thinks): the crowd's piece whose 3 x 3 holds the most of
   * the crowd's pieces (never the king; ties from the seed), and every one of the crowd's pieces in that 3 x 3 but the king is frozen
   * for the crowd's next turn (the farthest from its middle let go first until the crowd has a legal move). Empty squares in it stay
   * open. At most superFreezeMax a battle; it fills again from empty after each. Never on the blizzard's turns (it waits).
   */
  superFreezeEvery: [8, 15] as readonly [number, number],
  superFreezeMax: 2,
  /**
   * Boingo's pie (Eric, Nov 12: thrown in the face of one of the crowd's pieces whose two squares diagonally behind it are
   * empty; it splits onto those two squares): every pieEvery crowd turns from firstPassive (the next turn when there's no
   * target), the two squares pied for pieTurns crowd turns (nobody, either side, may move onto them; Eric: "just one
   * turn"), up to pieMax pied squares at once (one throw: two). The piece hit gets a splat mark; at pieSplatsToFreeze
   * splats it's frozen for pieFreezeTurns crowd turns (Eric: "2 splats on the same piece make it frozen for a turn") and
   * its mark goes. docs/decisions/2026-11-12-boingo-face-pie.md.
   */
  pieTurns: 1,
  pieEvery: 2,
  pieMax: 2,
  pieSplatsToFreeze: 2,
  pieFreezeTurns: 1,
  /**
   * The ultimate's meter (the rage meter), in rage points: full at rageFull, then a one-turn warning, then the
   * ultimate. It empties as the ultimate comes and fills again for the next (Eric, Oct 11: several a match, like a
   * game's rage meter); while the ultimate's effect still runs it stays empty (nothing gathers), and one never overlaps
   * another. It fills over time (ragePerMove each crowd move), faster while the crowd is ahead on the judged eval (up
   * to rageAheadMax more a move, all of it from rageAheadFull expected score), with the boss's own material lost
   * (ragePerMaterial a point: a queen's worth is half the meter), and with each of the God King's strikes on the boss
   * (rageStrike: a quarter of the meter). Every gain is multiplied by the boss's rageSpeed (its ultimate's effect
   * lasts longer or shorter, so each gets about two ultimates in a typical battle of about 40 crowd moves). Rates set
   * by estimate (DECISIONS.md, "Rage meters: every boss's ultimate again and again"); not yet tested with the bot sim.
   * Run the sim at a future date (boss-sim.ts raid). rageOverTime false: material and strikes only. Wrangler has no
   * meter (Eric, Oct 13): his showdown comes whenever a line-up is ready (showdownFrom, showdownMax, showdownGap).
   */
  rageFull: 100,
  /**
   * The quiet around an ultimate (Eric, Dec 13: "The turn before they ult, they should not be using anything, and the turn when it
   * ends, they shouldn't use anything"; docs/decisions/2026-12-13-ult-quiet.md). While a boss's window holds, none of his other powers
   * starts (a passive, a step that isn't his ultimate's, what his move sets off); one already under way holds its count or finishes
   * on its own, never firing inside it. The window, in crowd turns: `before`, the turn his ultimate is due (its warning out, or his own
   * meter full: 1; 0 leaves it out; only that turn can be known ahead, so more reads as 1); every turn it comes and its effect runs;
   * and `after` turns once it's over (0: none). `floorWide`: on a floor of several bosses, while any boss is in his window, every
   * boss's powers wait (false: each boss his own). `on` false: no quiet, as before Dec 13. The dispatcher's `ultQuiet` (boss-powers.ts).
   */
  ultQuiet: { on: true, before: 1, after: 1, floorWide: true } as UltQuietSettings,
  rageOverTime: true,
  ragePerMove: 4,
  rageAheadMax: 4,
  rageAheadFull: 0.75,
  ragePerMaterial: 100 / 18,
  rageStrike: 25,
  /**
   * The danger line, for Birdie's Fall (Eric, Nov 26, after beating Birdie with no Fall: "It should have detected like he was basically
   * in danger, or like it was already heavily in my favor, and it should start triggering very quickly thereafter, like a turn or two
   * at most"): the crowd's expected score after its move, as the judge has it (the boss's `judged`, the number "your chances" shows),
   * at or above dangerAt, for birdie.fallDangerMoves of its moves in a row; and for the bosses in `dangerBosses` (below). Every other
   * boss's meter fills as it always has (docs/decisions/2026-11-26-ult-danger-birdie-only.md).
   */
  dangerAt: 0.7,
  /**
   * The bosses whose rage meter fills at once in danger (Eric, Nov 26: "every boss has to ult in every game, no matter what. So if
   * there was a games where they weren't ulting, then we have to. But ... we don't want bosses to ... ult twice"): a crowd move at
   * dangerAt or more while the boss hasn't used his ultimate yet this battle, and his meter is full as the next crowd turn begins (the
   * usual warning, then the ultimate within two of his turns, as its own rules allow). Once he has used it, never again this battle, so
   * the rule never brings a second one close after the first. The ones that, against engine-best moves, waited 7 to 23 of their turns
   * or never came (the Nov 26 audit). Add or remove an id here.
   */
  dangerBosses: ["timber", "hopper", "hollow", "alfil", "moo"] as readonly string[],
  /**
   * How fast each boss's meter fills (every gain times this), by BOSS_ROSTER id (1 when missing). Its ultimate's
   * effect pauses the meter for its length (the blizzard 3 turns, the funhouse 12, the Roman candle about 13, Lights
   * out 2, the Big Bounce 1, the board saw 5), so a longer one fills faster to fit two in a typical battle. Ginger a
   * little faster (Eric, Oct 11: his ultimate's weak; about twice a game), and 1.2 since his blizzard lasts three turns
   * (Oct 12, by estimate: the second still comes about turn 30). Grex's candle burns for about a third of a
   * battle, so he gets about one and a half (two in a long battle): two full barrages would keep the crowd's half on
   * fire most of the game. Babur (tiger) 1.3 (Oct 24, was 1.6: Eric, "he's ulting so much… 2 to 4 times per game"; his
   * hoops now come after his move): the raid sim's 10 s crowd, 2.55 casts a battle of 44 moves, 3.45 per 60 moves (1.1 gave
   * 1.80 a battle, under 2: his battles are shorter now he keeps his turn; reports/tiger-sim.md). Folio 1.3 (the director's call,
   * Oct 27, after the first sim put it among the easiest; was the brief's start, 1): 2.8 Creases a battle of 50 moves in
   * the raid sim (reports/folio-sim.md). Dash 1 (Nov 3): about 1.9 Time Scrambles a battle of 46 moves in the
   * raid sim with the player's clock, the crowd 0.15 (reports/dash-sim.md). The Stranger 2.5 (Nov 27, Eric: two storms "about 70% of
   * the time"): the raid sim at 2.3 saw both in 25 of 40 battles (reports/boss-sim/raid-stranger-storm.jsonl; his Frostfire's strike holds
   * the warning, first storm at turn 12, the second at 23, battles of 29 moves), so 2.5 by estimate for about 70%.
   */
  rageSpeed: { gingerbread: 1.2, clown: 1.8, grex: 1.2, hollow: 1, bigboy: 1, sawyer: 1.3, alfil: 1.2, smudgy: 1, moo: 1, gardener: 1.2, tiger: 1.3, folio: 1.3, timber: 0.7, dash: 1, zebra: 1, chandy: 1, stranger: 2.5, "abominable-snowman": 1.5, bramble: 1 } as Readonly<Record<string, number>>,
  /**
   * The Hidden Boss's ultimate, the bullet clock (Eric, Oct 14: "Meter builds starting turn 1, about 7 turns in he says
   * something about how you're thinking too much and to just play pure chess etc, true to him, then for the rest of phase 1
   * it's bullet with no added time per move so it's a true race against the clock but it should be bearable for a strong
   * team"). His own meter, not the rage meter: it fills from crowd turn 1 and is full as crowd turn bulletTurn begins,
   * when it comes (his line and the spellbook, no warning); nothing else fills it (no strikes, no eval). From then to the
   * end of phase 1 everyone's clock is a bank of bulletBankSeconds: no per-move cap, and no increment for its first
   * bulletPlainMoves moves (below); a bank that runs out loses the battle on time. Eric, Oct 14, after playing it: 3:00
   * "feels like too much", so 1:00 ("1+0"), was 180 s. A battle is capped at bossMaxMoves (60) crowd moves. Not yet
   * sim-tested.
   */
  bulletTurn: 7,
  bulletBankSeconds: 60,
  /**
   * Then he adds time per move (Eric, Oct 14, after playing it again: "1 min too short, needs to be 1+1 or even 1+2... a
   * few moves, say 3, with 1+0, then he says a comment about it and suggests adding time per move"): the crowd plays the
   * bullet clock's first bulletPlainMoves moves on the bank alone (1+0); as the next crowd turn begins he says so (his
   * line, then "+10 s a move from now on" across the board), and from then on each move made in time adds
   * bulletIncrementSeconds to that player's bank: 1+10 (Eric, Nov 16, after playtesting: "instead of 2 seconds, it should go up
   * to 10 seconds per move ... we're essentially nerfing him ... because he's too powerful right now"; it was 1+2).
   * No cap on the bank: it grows by at most this a move, over at most bossMaxMoves moves. Estimates, not sim-tested.
   */
  bulletPlainMoves: 3,
  bulletIncrementSeconds: 10,
  /** The meter glows from this full (0-1) as it nears its ultimate. */
  rageGlowFrom: 0.75,
  /**
   * The test trigger: admins (ADMIN_EMAILS) see a small "Trigger ultimate (testing)" button in any boss battle, which
   * brings the boss's ultimate as the next crowd turn begins (no warning). false removes it everywhere, server too.
   */
  ultimateTestButton: true,
  /**
   * Testing, admins only, Boss alone (Eric, Oct 14): an "Engine move" button (the 🐟) that plays Stockfish's best move for you
   * through the normal move path. false removes it. Nov 2 (Eric: "set that back to Stockfish"): its own search, Stockfish at full
   * strength (no strength limit, one line) over engineMoveNodes nodes and the moves allowed this turn; never Maia's move, never
   * the boss's brain. (Until then it played the top of the judge's ranking from the power-up hints' search: `engineNodes`,
   * 250,000 nodes over eight lines.)
   */
  engineMoveButton: true,
  engineMoveNodes: 1_000_000,
  /**
   * The funhouse (Boingo's ultimate; Eric, Oct 11): he turns the board round in steps, funhouseStepTurns crowd turns
   * apart: upside down (180°) as it comes, then a quarter turn to a side picked from the seed (90° or 270°), then a half
   * turn to the other side, then back to the start, where it stays. As it comes he plays the crowd's first move for it
   * (Eric, Oct 12: "the forced move is the joke"), one move per funhouse, unscored; the crowd plays its own from the next
   * turn. The meter fills again once the board is back.
   */
  funhouseStepTurns: 4,
  /** The funhouse's move: one that gives away this many points against the best (1 to 2.5 pawns)... */
  funhouseLoss: [10, 25] as readonly [number, number],
  /** ...and never one that gives away more than this in log-odds (a lost cause stays a fight). */
  funhouseMaxLogit: 1.6,
  /**
   * Boingo's tower, his second ultimate (Eric, Dec 14: "those tower stacking games ... as it gets higher it gets faster and fewer
   * blocks"; core stack.ts, chess bosses/boingo.ts; docs/decisions/2026-12-14-boingo-stack.md). His ultimates take turns: the first in
   * a battle the funhouse or the tower from the seed, then the other. The board freezes (nobody's clock runs) and the pieces fade off;
   * a row of lit tiles slides from side to side over the crowd's back rank and a tap stops it; the tiles past the row below fall off,
   * and the next row up is only as wide as what stayed. A row travels its own width past each edge, off the board, before it turns
   * back (Eric: "disappear off the board ... and then come back in"); a tap while part of it is off keeps only the tiles over the row
   * below (all of it off: a miss, the run ends). Odd rows come in from the left, even rows from the right.
   * - `widths`: each row's widest, from the crowd's side up (3 on rows 1-3, at most 2 on rows 4-6, at most 1 on rows 7-8).
   * - `stepMs`: how long each row takes to move one square. Row 1 stays slow; each row after it is about a quarter faster, the top
   *   row about 4x the old top's speed (Eric, Dec 15: "way, way, way too easy ... the last one needs to be like super fast, like 4 times
   *   what it is now"; was 240, 215, 190, 170, 150, 135, 120, 110).
   * - `rowMs`: a row not stopped this long after it starts is a miss.
   * - `gapMs`: from a row's stop to the next row's start (the tiles that missed fall meanwhile).
   * - `introMs`: from its start to the first row (the pieces fade off, the squares become the tower, his line); `holdMs` the tower
   *   held after the run ends, then `outroMs` for the pieces to come back.
   * - The height (rows stacked) decides: all of them, he loses one of his pawns; at least `safeFrom`, nothing; at least `pawnFrom`,
   *   he takes one of your pawns; fewer, a rook, bishop or knight of yours (none he can take: a pawn). `resultMs`: its moment.
   * - A crowd counts the median height of everyone who tapped (an even count: the lower middle). A run the rules can't have (a tap
   *   past its row's time, taps after a miss, a run longer than the time that passed) counts as a miss on row 1.
   * - On a Battle Tower floor every run pays tickets too (TOWER_SHOP.stackTickets); at most `runsMax` runs a floor are paid.
   * - `minGapMs`: a solo floor's runs are paid only while they fit the server's clock since the floor began (the review of #1413, H1;
   *   core tower-shop.ts stackHeightsOf): before each run, the shortest real time from the floor's start (`[0]`) or his last tower
   *   (`[1]`) to it, then the run itself (`introMs`, its rows, `holdMs`, `outroMs`). Measured from the rules (docs/decisions/
   *   2026-12-14-boingo-stack-fix-round.md): a crowd turn takes at least his thinking (bossThinkMs: 1200, Dash's 350 on a floor he
   *   shares) and his move's show (BOSS_MOVE_ALONE_MS, 450), 800 in all. The first tower comes at crowd turn 3 at the earliest (nothing
   *   fills his meter before your first move; then the warning's turn): 2 turns and the warning (POWER_FX.warn, 1700), 3,300. The next
   *   comes 17 crowd turns after the last at the earliest (the funhouse between, by turns: its warning, its 12 turns with the meter
   *   spent, the meter filled again in one move, his warning): 17 turns, 2 warnings, the funhouse's screen (5200) and its 3 spins
   *   (2600 each), 30,000.
   */
  boingoStack: {
    widths: [3, 3, 3, 2, 2, 2, 1, 1] as readonly number[],
    stepMs: [240, 175, 130, 95, 70, 52, 38, 28] as readonly number[],
    rowMs: 9000,
    gapMs: 450,
    introMs: 2600,
    holdMs: 1500,
    outroMs: 900,
    resultMs: 2600,
    safeFrom: 6,
    pawnFrom: 3,
    runsMax: 4,
    minGapMs: [3300, 30_000] as readonly [number, number],
  },
  /**
   * Grex's fire tiles: a tile burns in fireStages stages, one a crowd turn (a singe, more burn, ablaze); after the
   * crowd's move on its last stage, a crowd piece still on it is destroyed (never the king: it fizzles). Then
   * fireGap turns with no fire before he throws the next sparkler.
   */
  fireStages: 3,
  fireGap: 1,
  /** The judge counts a piece left to burn as gone: this many log-odds of expected score per pawn of its value. */
  firePawnLogit: 1,
  /**
   * The Roman candle: the shots he fires, and the waves they fall in (one a crowd turn, ramping up then down), from
   * this many crowd moves on. 24 shots (Eric, Oct 9; was 12 in 1, 2, 3, 4, 2).
   */
  candleShots: 24,
  candleWaves: [1, 2, 3, 4, 4, 4, 3, 2, 1] as readonly number[],
  candleDelay: 3,
  /**
   * The share of each wave's fireballs that fall on his own half (Eric, Oct 11: his ultimate was too strong). His pieces
   * never burn, so those are mostly wasted (a crowd piece standing there still would). Rounded per wave: 0.4 sends 10
   * of the 24 to his half (waves 0, 1, 1, 2, 2, 2, 1, 1, 0) and 14 to the crowd's, where all 24 fell before. Set by
   * estimate; not yet tested with the bot sim.
   */
  candleOwnShare: 0.4,
  /**
   * Each wave's squares are picked this many crowd turns before it lands (at most candleDelay), and show a shadow
   * that grows each turn: small, bigger, bigger again, then the fireball drops onto it.
   */
  candleAhead: 3,
  /**
   * How many times the Roman candle's fire must reach one of the crowd's pieces to burn it (Eric, Nov 20: "if a piece ... is
   * there when the tile starts burning, ... it just becomes charred, and then if it does it twice, then it disintegrates").
   * Each time short of it, the piece is charred instead (it stays, marked for the rest of the match). 1: it burns the first
   * time, as before. His sparkler's fire still burns at once. docs/decisions/2026-11-20-grex-char.md.
   */
  candleHitsToBurn: 2,
  /**
   * Hollow's dark: after his first move he covers the square of the piece he moved, then another on every darkEvery-th
   * of his moves (his 4th, 7th, 10th…), a random occupied square from the seed (his or the crowd's, never a king's, never
   * one already dark). Each lasts darkTurns crowd turns: it belongs to the square, not the piece.
   */
  darkEvery: 3,
  darkTurns: 10,
  /**
   * A move attempt that touches a dark square (starts on one, lands on one or passes over one) goes to the server
   * unchecked: an illegal one costs darkTryCost points and the player picks again; the darkTries-th in a turn ends that
   * player's turn as a missed move. A turn's score, penalties included, never goes below missedMoveScore.
   */
  darkTryCost: 5,
  darkTries: 5,
  /**
   * Hollow's bigger darkness (Eric, Nov 5; docs/decisions/2026-11-05-hollow-bulbs.md), everywhere he plays: on these of
   * his moves (his 6th, 12th and 18th, never one that brings a single cover with darkEvery 3) a 2 x 2 block of squares
   * goes dark for darkBlockTurns crowd turns; on his darkBigAt-th (his 9th), once a game, a 3 x 3 block for darkBigTurns.
   * Placement (chooseDarkBlock): wholly on the board, never on either king's square (so never all of a king's escape
   * squares), holding at least darkBlockMinPieces pieces (the 3 x 3: darkBigMinPieces) when such a block exists. A
   * square already dark keeps one entry, dark until the later of its two ends.
   */
  darkBlockAt: [6, 12, 18] as readonly number[],
  darkBlockTurns: 4,
  darkBlockMinPieces: 2,
  darkBigAt: 9,
  darkBigTurns: 2,
  darkBigMinPieces: 3,
  /**
   * Hollow in Boss alone (settings.hollowBulbs): his strand of darkBulbs bulbs instead of points. Each wrong move into the
   * dark puts one out (no points off, no darkTries cutoff); as the darkBulbForced-th goes out, the dark plays that turn's
   * move for you, a bad one (darkForcedLoss: giving away 15 to 30 points of expected score against the best, the one
   * nearest 22; never more than darkForcedMaxLogit in log-odds, never one whose line lets him mate, never a mate or a
   * stalemate itself, never one that hangs the queen); as the last goes out, the battle is his.
   */
  darkBulbs: 10,
  darkBulbForced: [3, 7] as readonly number[],
  darkForcedLoss: [15, 30] as readonly [number, number],
  darkForcedMaxLogit: 2,
  /**
   * Lights out (Hollow's ultimate, at the start of his turn, the clocks stopped): a memory test in rounds, each naming
   * this many of his pieces with this long to tap where they are (the usual late grace on top).
   */
  lightsOutRounds: [
    { pieces: 1, ms: 3000 },
    { pieces: 2, ms: 4000 },
    { pieces: 3, ms: 5000 },
  ] as readonly { pieces: number; ms: number }[],
  /**
   * Each tap a player makes in a round, right or wrong, adds this long to their own countdown (Eric, Oct 9). Their
   * tries stay the number of pieces, so a round gives at most that many seconds more.
   */
  lightsOutTapMs: 1000,
  /** Each piece not found (a wrong square, or out of time) costs this many points. */
  lightsOutMiss: 10,
  /**
   * Bots in the crowd find each piece with this chance, round by round (from the seed): fewer as the rounds get harder.
   * Eric, Oct 10: high enough that a crowd of bots sits near lightsOutHold (about 72% over the test), not always under it.
   */
  lightsOutBotHit: [0.85, 0.75, 0.65] as readonly number[],
  /**
   * The crowd's find rate over the whole test (every piece found by everyone still in, over every piece asked of them)
   * that holds the light (Eric, Oct 10). Below it, he plays an extra move after his own, before the crowd's turn.
   */
  lightsOutHold: 0.7,
  /**
   * His extra move (a failed Lights out) is a quiet one (no capture, check or promotion) that gains him at most this
   * many points (expected score x 100) over not moving again, and loses him no more than that either; none such: no
   * extra move.
   */
  lightsOutExtraGain: 3,
  /**
   * Big Boy's toy-block tower (Eric, Nov 18; docs/decisions/2026-11-18-bigboy-tower.md): from the crowd's 2nd turn (firstPassive)
   * he tosses a block onto an empty square of the crowd's half that one of its pieces could move to (as his block always did), and
   * as each crowd turn after it begins, one more on the same square, up to towerMax. Nothing slides through it, either side;
   * nothing moves onto a single block; from towerEnter blocks a crowd piece may move onto it (a legal move to its square, never
   * castling), which topples it. At towerMax it wobbles through a crowd turn, then topples by itself as the next crowd turn
   * begins (after his move).
   * His pieces may topple it too, but rarely (Eric, Nov 18: "both but he usually doesn't"): on a towerBossChance share of his
   * turns (seeded, the same on every device) a tower towerEnter tall or more is open to his pieces as well, and he moves onto
   * it only if his engine (or brain) picks that move on its own, no bonus; on the other turns it's closed to him as ever.
   * The topple: towerScatterShare of its blocks (rounded up) scatter to empty squares within towerScatterReach of it (any
   * direction; never onto a piece, never off the board), each drawn in turn with weight 1 / distance^towerScatterPower from the
   * battle's seed, nearest landing first; fewer when there aren't enough; a square that would leave the side to move without a
   * legal move is passed over (the rest of the tower breaks up where it falls). Each blocks as a single block does, through one
   * crowd turn (toppled by the crowd's move: his next turn and the crowd's next; by his piece: the crowd's next turn and his
   * next; by itself: the crowd's next), then they all vanish and a new tower starts at once. Never leaves anyone without a
   * move, never blocks the only way out of check (the blocks lift for that turn).
   */
  towerMax: 10,
  towerEnter: 2,
  towerBossChance: 0.25,
  towerScatterShare: 1,
  towerScatterReach: 3,
  towerScatterPower: 2,
  /** Testing (?boss=bigboy&power=tower): his first tower starts this many blocks tall, so it tops out and topples within a few turns. */
  towerTest: 8,
  /**
   * The Big Bounce (Big Boy's ultimate, at the start of his turn, from the rage meter): the crowd's pieces thrown about.
   * Each candidate moves bouncePieces of them (never the king, no captures), each to an empty square within bounceReach
   * (pawns only sideways along their rank). Of bounceCandidates such positions (from the seed), each glanced at by the
   * engine (bounceScreenNodes), the bounceConfirm nearest the target are looked at properly (bounceNodes, as is the
   * position before), and of those the one whose value for the crowd is nearest bounceTarget pawns worse inside
   * bounceLoss (half a pawn to a pawn and a half); none inside: the nearest below it (never one better for the crowd);
   * none at all: the bounces still play but nothing moves. About one of his moves' worth of searching, shared out over
   * the engines, so the bounce never stalls a match.
   */
  bouncePieces: [2, 6] as readonly [number, number],
  bounceReach: 2,
  bounceCandidates: 16,
  bounceScreenNodes: 15_000,
  bounceConfirm: 3,
  bounceNodes: 100_000,
  bounceLoss: [0.5, 1.5] as readonly [number, number],
  bounceTarget: 1,
  /**
   * A pawn, in log-odds of the engine's expected score: the starting position is 0.536 for White, without its d- or
   * e-pawn 0.31 or 0.30 (2,000,000 nodes), 0.95 log-odds apart. Losses are measured this way, so a pawn and a half is a
   * pawn and a half however far ahead or behind the crowd already is (in points of expected score it shrinks to nothing
   * in a lopsided position).
   */
  bouncePawnLogit: 0.95,
  /**
   * Sawyer's saw cuts: from crowd turn sawFirst (his split pawn has turn 2 to itself), every sawEvery crowd turns he
   * saws one edge between two neighboring squares in the crowd's half that one of its moves would cross, for sawTurns
   * crowd turns (and his replies in between; then a turn's gap). Nothing, either side, may move straight across it (a
   * rook, queen, king or pawn moving through it); diagonal moves and knights pass. It blocks moves, never attacks;
   * never leaves anyone without a move, never blocks the only way out of check (it lifts for that turn).
   */
  sawFirst: 3,
  sawEvery: 4,
  sawTurns: 3,
  /**
   * The board saw (Sawyer's ultimate): the rage meter full, from crowd turn boardSawFrom, and one half of the board
   * (files a-d or e-h) more his than the crowd's on material: the warning, then the next turn the board is sawn in two
   * between the d and e files. For boardSawTurns crowd turns (and his replies) no move may cross between the halves,
   * knights included; then they rejoin. Same fairness as the cuts.
   */
  boardSawFrom: 10,
  boardSawTurns: 5,
  /**
   * Sawyer's Saw Swap (his third power, once a battle; Eric, Nov 20: "one time a game when's in check, he saws the board in half
   * (only triggers if king is on his upper half, so he slices down the whole middle, then his upper half down the center, and swaps
   * the two 4x4 sides to remove his king from check, then he plays a turn"; "just have it trigger anytime whenever it legally is safe
   * to"). On a Battle Tower floor (lone or shared) only with this on (Eric: "Let's have this off by default for now in battle
   * tower"). docs/decisions/2026-11-20-sawyer-saw-swap.md.
   */
  sawSwapInTower: false,
  /**
   * Wrangler's long pull (his first move): a center pawn's double step, lassoed one square further (three squares in one
   * move: e2-e5 or d2-d5 as White; d7-d4 or e7-e4 as Black after the crowd's first move). The engine picks the d- or
   * e-pawn (the position after each, and after his best ordinary move, searched at pullNodes); a pull losing more than
   * pullMaxLoss pawns against that ordinary move is unsound (it hangs the pawn), and so is one whose path or square is
   * taken or that leaves the pawn simply taken: then it's an ordinary first move. Measured (Stockfish, depth 18): -0.2
   * to +0.3 pawns for him against a normal first move, pure flavor.
   */
  pullMaxLoss: 0.5,
  pullNodes: 100_000,
  /**
   * Wrangler's lasso drag (his passive): after his move, from crowd turn dragFirst, every dragEvery turns, he ropes one
   * crowd piece (never the king) and drags it one square up, down, left or right onto an empty square (a pawn never onto
   * the first or last rank; never a bishop: it would change color), never leaving the crowd in check or without a move.
   * In a game already decided (past 4 pawns either way) there's none: the engine can't read a loss there. Of the legal
   * drags (at most dragCandidates, a seeded sample, none leaving more of the crowd's material hanging), each glanced at
   * by the engine (dragScreenNodes), the dragConfirm nearest the band's middle are looked at properly (dragNodes, as is
   * the position before), and the one costing the crowd nearest the middle of dragLoss (in pawns: bouncePawnLogit) is
   * played (seeded among ties). None in the band: no drag that turn, and it doesn't count (he tries again after his next move). About
   * 3 to 4 a battle of 30 to 40 crowd moves (turns 3, 13, 23, 33), by estimate (Eric's rule on power rates): not yet
   * tested with the bot sim.
   */
  dragFirst: 3,
  dragEvery: 10,
  dragLoss: [0.1, 0.9] as readonly [number, number],
  dragCandidates: 16,
  dragScreenNodes: 8_000,
  dragConfirm: 3,
  dragNodes: 50_000,
  /**
   * Wrangler's showdown (his ultimate; Eric, Oct 13: "he checks every turn after three or four moves, and the moment
   * it's ready he fires it with no warning"; he has no rage meter): three pairs (a crowd piece and one of his of the
   * same kind: queens, rooks, then bishops or knights, the most valuable pairs there are), or two when no three-pair
   * line-up qualifies, lined up facing each other in the middle of the board (files b-g, ranks 3-6), his pieces always
   * protected; the crowd's next move must be one of the duels (its piece taking his). A line-up qualifies when the
   * crowd's best duel gains him showdownEdge pawns over the position before the line-up (nearest showdownTarget,
   * seeded among ties: DECISIONS.md, "Wrangler, built", on why it's measured from the position before), and another
   * duel costs the crowd at least showdownTrap pawns more; never a check, never a mate for him after the best duel.
   * - When (Eric, Oct 13): his own meter (not the rage meter: nothing but his moves fills it) fills over his first
   *   showdownMeterTurns moves, and again over as many after each showdown; as it fills he says "I've got you in my
   *   sights." and swings both ropes until he fires. With it full, on the first of his turns where a qualifying line-up
   *   is found after his move, he fires (no other warning, no "Not yet..."); none found, he plays on (his lasso drags
   *   carry on) and tries again next turn. At most showdownMax a battle: once (Eric, Nov 20: "make sure in all modes for him he can
   *   only ult once a game then it turns gray"; was 2), his meter then on the bar, empty and dimmed, for the rest of the battle.
   * - His moves after the duel: his reply, and his next ones while the showdown's tactics are live (a line-up piece of
   *   either side still attacked), up to showdownEngineMoves, are the engine's best at full strength, never his brain's.
   * - The search: while the crowd thinks, every turn from showdownFrom (while one may still come), up to
   *   showdownSearchMs a turn on the position then (an engine of its own): line-ups of three pairs, then two, scanned
   *   and the promising ones confirmed; the qualifying and promising ones are kept from turn to turn and checked again
   *   on each new position (dropped once they no longer hold). At his turn, after his move, the kept ones first, then
   *   fresh ones (three pairs first, then two), for up to showdownTurnMs (at most showdownSetups line-ups a search).
   *   Each line-up costs one search per duel at showdownNodes (a quick scan, read with some slack); the promising ones
   *   are looked at closely at showdownConfirmNodes. A phone is 3 to 5 times slower than a computer: the scout's time
   *   is what it leans on.
   * - The admins' test trigger: at his next turn, ignoring showdownFrom, the cap and the gap; up to showdownTestMs of
   *   searching, then the best line-up found even outside the band (marked so on the admins' debug line), so a
   *   showdown always comes when the board holds two matched pairs. Players never get one outside the band.
   */
  showdownEdge: [-0.2, 1.5] as readonly [number, number],
  showdownTarget: 0.5,
  showdownTrap: 1.5,
  showdownFrom: 4,
  showdownMeterTurns: 5,
  showdownMax: 1,
  showdownEngineMoves: 3,
  showdownSearchMs: 8000,
  showdownTurnMs: 3000,
  showdownTestMs: 10_000,
  showdownSetups: 60,
  showdownNodes: 8_000,
  showdownConfirmNodes: 40_000,
  /**
   * Alfil's Tusks (his passive; Eric, Oct 17): at the start of his turn tusksFirst (his 3rd), then every tusksEvery of
   * his turns, he marks two of his pawns, anywhere (they glow), then plays his move. His next turn, the fusion is his
   * move: both are lifted off and an elephant (a bishop in every way) lands on one of their two squares, the engine's
   * pick (each position searched at tusksNodes: the one best for him), and the crowd's turn begins. The crowd taking
   * one on its turn between stops it. At most tusksMax elephants a battle (one since Dec 5). Which two: the engine's pick the same way
   * among tusksLooks pairs, as if they fused at once (tusksPairs).
   */
  tusksFirst: 3,
  tusksEvery: 8,
  tusksMax: 1, // (Eric, Dec 5: "only ever fuses once per game… way too strong"; was 2.)
  /**
   * At most this many casts (marked pairs) a battle, whether or not they fuse (Eric, Dec 8: "his pawn fuse ... is 2 attempts max as
   * well ... He tried 3 times"). tusksMax still counts the elephants landed.
   */
  tusksCastsMax: 2,
  tusksLooks: 5,
  tusksNodes: 30_000,
  /**
   * Alfil's Mammoth Slam (his ultimate, at the start of his turn after its warning, from the rage meter): slamPawns of
   * the crowd's pawns and slamMinors of its knights or bishops (never a queen, rook or king; fewer if it has fewer) fly
   * up for slamTurns crowd turns and land as the next begins, each on its own square (taken: the nearest empty square
   * allowed). Never a piece whose removal would leave the crowd's king in check. The swing cap: of the lifts that leave
   * the least of the crowd's material hanging (seeded), slamLooks are played out by the engine (its best moves for both
   * sides through the turns they're up, slamLineNodes a search), put down, and scored (slamNodes, as is the position
   * before): the crowd's loss in pawns (bouncePawnLogit) nearest slamTarget inside slamLoss, else the nearest below it;
   * never past the cap, never a line with a mate against the crowd. None: nothing lifts (the meter is kept, and the
   * Slam comes again on his next turn).
   */
  slamPawns: 2,
  slamMinors: 1,
  slamTurns: 3,
  slamLooks: 4,
  slamLineNodes: 15_000,
  slamNodes: 60_000,
  slamLoss: [0.25, 1.5] as readonly [number, number],
  slamTarget: 0.75,
  /**
   * The landing guard (Eric, after playing him: "can we make the engine think, the turn before the pieces land, that
   * they're there?"; docs/decisions/2026-10-17-alfil-sees-the-landing.md): on his move just before the Slam's pieces
   * land (his fusion too), his move still comes from the board as it is, but it's judged with them down. His pick and
   * the slamGuardLooks best moves of his own search are each played, the pieces put down as the rules will (landing),
   * and searched at slamGuardNodes, the crowd to move; a pick that gives away more than the blunder guard allows against
   * the best of them gives way to it. At most (slamGuardLooks + 1) × slamGuardNodes on that one move: 150,000 nodes,
   * under a third of the move's own searches (bossNodes for its top moves, and again for its pick).
   */
  slamGuardLooks: 4,
  slamGuardNodes: 30_000,
  /**
   * The pass guard (Eric, Oct 18: Alfil fused while his queen hung, and lost it for free;
   * docs/decisions/2026-10-18-turn-passing-guard.md): one rule for every power that spends a boss's whole turn (Alfil's
   * fusion, Chub & Chirp's Carrot Patch cast). When it's due and passing would lose real material, it waits a turn and
   * he plays his move instead; it's checked again on his next turn (an ultimate's, the cast and the watering: at most ultWaitMax waits, then it comes). "Real material": the engine's
   * evaluation after the power (the crowd to move) at least passGuardPawns below his evaluation before it (him to move,
   * so his best move's), in pawns of log-odds (bouncePawnLogit), on the host's engine (the server never searches; no
   * engine anywhere: it comes as ever). The fusion reads the searches its square's pick already makes (tusksNodes); the
   * cast, with none of its own, searches the position before and after the pass at passGuardNodes each (60,000 nodes in
   * all: about 0.2 s on a phone). 2: the fusion itself gains him about a pawn (two pawns become a bishop) and a pass
   * costs a tempo, so a pawn left hanging nets out near zero and doesn't stop it, while a piece left hanging (a minor
   * nets about -2) or anything bigger does. In the sims before this guard, 25 of 153 fusions lost 2 pawns or more by
   * this measure (most of them 4 to 8) and one lost between 1 and 2 (1.76). Puddles' regrowth reads it too, as pawns of
   * material by the exchange check (regrowKind: a piece of his the crowd nets at least this from once he passes).
   */
  passGuardPawns: 2,
  passGuardNodes: 30_000,
  /**
   * The pass guard on an ultimate that spends his whole turn, Chub & Chirp's Carrot Patch and Puddles' watering (Eric, Nov 26: warned,
   * then it "didn't ult for 20 turns and never ended up ulting ... just force it at some point", then "we could bump it up to like 3 or
   * 4 turns"; every boss ults every game): once warned, the guard holds it back at most this many times (his waits: a tower floor's other
   * bosses' turns and his turns in check don't count); the next time it's due it comes whatever passing costs (in check it still
   * can't: a pass is no legal move there). Alfil's fusion (a passive) keeps its guard uncapped.
   */
  ultWaitMax: 3,
  /**
   * Chub & Chirp's Leapfrog (their passive; Eric, Oct 18): at the start of his turn, when one of his pawns stands nose
   * to nose with one of the crowd's (the crowd's pawn on the square in front of his) and the square beyond is empty, his
   * pawn hops over it to that square (never onto the crowd's last two ranks), automatically, and he still plays his move
   * (the sim's variant A: reports/hopper-sim.md); several can: the engine's pick (each position searched at hopNodes:
   * the one best for him). At most hopMax a battle.
   */
  hopMax: 2,
  hopNodes: 30_000,
  /**
   * Chub & Chirp's Pawn Bounce (Eric, Nov 22: "once per game he'll take your pawn that was moved 2 spaces and he jumps it and he hops
   * it back 1 space"): at the start of his turn after the crowd pushes a pawn two squares, before his move (free, as Leapfrog), that
   * pawn knocked back one square, the en passant square with it. At most pawnBounceMax a battle; a push it can't bounce (his king
   * in check, either king attacked after it, a mate in one or a promotion it would hand him, his hop that turn) waits for the next.
   * Solo, online and in the Battle Tower. docs/decisions/2026-11-22-hopper-pawn-bounce.md.
   */
  pawnBounceMax: 1,
  /**
   * Chub & Chirp's Turf (Eric, Nov 22 and 27; docs/decisions/2026-11-27-hopper-turf.md), everywhere but the Battle Tower. Each side
   * starts with its own 16 squares (its first two ranks), 32 open; a square becomes a side's when one of its pieces ends a move there.
   * Every turfHopEvery of his turns, at the start of his turn (free, as Leapfrog; one step a turn: the bounce, then the hop, then
   * this), Chirp hops on turfHops of his empty squares and lands on an open one (else one of yours), claiming it.
   * His holds, each while he held at least that many squares as his turn began (`turfHolds`, in order): Long legs (his pawns step 2
   * from any square, 3 from their start: every square passed empty, no capture, no promotion, never check; played when it costs at
   * most turfLegsMaxLoss pawns against his best ordinary move, each searched at turfLegsNodes), Short fuse (your next move's clock,
   * and on Boss Battle's bank its increment, cut by turfFuseCut, never under turfFuseMin seconds), Double hop (after his move, the
   * turn passes back and he plays a quiet second move: no capture, check or promotion; his best within turfDoubleGain points).
   */
  turfHopEvery: 4,
  turfHops: 3,
  // (Eric, Nov 27: 48 was never reached in the sim (his best 42), "lower it to 40": Double hop at 40, Short fuse at 36 so the three
  // stay stepped. Was 32 / 40 / 48.)
  turfHolds: [32, 36, 40] as readonly number[],
  turfLegsMaxLoss: 0.25,
  turfLegsNodes: 30_000,
  turfFuseCut: 1 / 3,
  turfFuseMin: 5,
  turfDoubleGain: 100,
  /**
   * Chub & Chirp's Carrot Patch (their ultimate, once a battle; Eric, Oct 18; docs/decisions/2026-10-18-carrot-patch.md).
   * The cast is his whole turn: carrotCount carrots on empty squares, at least one on each half, no two touching. Where
   * they go (the math): each side's fewest moves to end a move on each square, from the position as it stands, give each
   * square his lead (the crowd's moves there less his; the crowd moves first, so a tie is the crowd's), and a carrot
   * goes where his lead is nearest each of `carrotLeads` (moves; the sim's tuning: reports/hopper-carrots-sim.md),
   * nearer squares first, among squares some piece reaches within carrotReach moves. A piece pulls one by ending its
   * move there. What the race is worth (his brain's and the judge's): who'd get each carrot as the race would go, each
   * side one at a time, held by its margin (`carrotSharp` a ply, through a logistic), his own the less the later he'd
   * pull them (`carrotHurry` a move: one in the ground isn't his yet); each count's prize at its average,
   * in pawns; his last carrot `carrotWinWorth` pawns (the battle). The race
   * lasts carrotMoves moves each; then his spin on his tier (his carrots: `carrotOdds`, each tier's prizes and their
   * odds, Eric's sheet, tier 3 the softened table), his 5th carrot winning the battle at once. A prize the engines
   * can't take (more than 8 pawns, or more pieces than promotions could make) steps down `carrotPrizes`, best first, to
   * the next that fits.
   * His race brain (the host's engine, as the landing guard): on his ordinary moves in the race, his pick, his search's
   * carrotLooks best moves within the blunder guard and as many moves that pull a carrot are searched at carrotNodes (at
   * most 9 × 30,000 nodes a move, about the move's own search again) and re-scored with the race (what his chances of
   * each carrot make his prize worth), weighed by his strength: from carrotWeightMin at carrotSkill[0] Elo to all of it
   * at carrotSkill[1]; a move that pulls his last carrot is always played. A move replaces his pick only for the race:
   * at least carrotMinGain pawns of the race's worth above it (so a tiny race gain can't let a stronger chess move in:
   * the review's 29 switches on real Stockfish had race gains of 0.01 to 0.24 pawn on the six that smuggled chess or
   * swapped equals in a lost position, 0.32 and up on the rest). The crowd's judge weighs the race in full (the bots
   * pick by it, the pulls among their choices).
   */
  carrotCount: 5,
  carrotMoves: 12,
  carrotLeads: [3, 1, 0, 0, -2] as readonly number[],
  carrotReach: 4,
  carrotSharp: 1.2,
  carrotHurry: 0.85,
  carrotWinWorth: 30,
  /** Toned down Nov 22 (Eric: "2 carrots gives him a pawn with like a 10% chance for a bishop or knight ... 3 ... one knight or bishop
   *  ... 2 queens is too much, it'd just be 1 queen ... 1 carrot, half the time a pawn, half the time nothing";
   *  docs/decisions/2026-11-22-carrot-odds.md). */
  carrotOdds: [
    [{ prize: [], p: 1 }],
    [
      { prize: ["p"], p: 0.5 },
      { prize: [], p: 0.5 },
    ],
    [
      { prize: ["p"], p: 0.9 },
      { prize: ["n"], p: 0.05 },
      { prize: ["b"], p: 0.05 },
    ],
    [
      { prize: ["n"], p: 0.4 },
      { prize: ["b"], p: 0.4 },
      { prize: ["r"], p: 0.15 },
      { prize: ["q"], p: 0.05 },
    ],
    [{ prize: ["q"], p: 1 }],
  ] as readonly (readonly { prize: readonly string[]; p: number }[])[],
  carrotPrizes: [["q", "q"], ["q", "r"], ["q"], ["r"], ["b"], ["n"], ["p", "p"], ["p"]] as readonly (readonly string[])[],
  carrotLooks: 4,
  carrotNodes: 30_000,
  carrotSkill: [1000, 2000] as readonly [number, number],
  carrotWeightMin: 0.25,
  carrotMinGain: 0.25,
  /**
   * Smudgy's Camouflage (Eric, Oct 19; docs/decisions/2026-10-19-smudgy-rules.md): his first two moves are forced (an end
   * pawn two squares, then that side's rook out to its third rank). A forced move that can't be played on a turn (he's
   * in check, a square is taken, the rook's square would be simply lost) waits for his next turn, up to camoTries turns
   * in all, then no Camouflage this battle. After the swap the hidden rook moves only like a pawn until the crowd's
   * camoStrikeTurn-th move after it ("from his 3rd turn after the swap": his turn after that crowd move), then any rook move.
   */
  camoTries: 3,
  camoStrikeTurn: 3,
  /**
   * Smudgy's Repaint (his ultimate, his whole turn; Eric, Oct 19): one of his pawns painted the crowd's color and one of
   * the crowd's knights or bishops his. The engine picks the pair: what it gains him (his evaluation with the crowd to
   * move after it, against his evaluation before it with him to move, in pawns: passScores, each position searched at
   * repaintNodes) within repaintBand, the nearest repaintTarget; none in the band: the nearest outside it (Nov 7: a
   * warned Repaint always comes). Warned only when a pair exists. At most repaintMax a battle (then his meter is off).
   */
  repaintBand: [1.5, 2.5] as readonly [number, number],
  repaintTarget: 2,
  repaintMax: 2,
  repaintNodes: 30_000,
  /**
   * Moo & Moon's Moonbeam (Eric, Oct 20; docs/decisions/2026-10-20-moo-rules.md): after every moonbeamEvery-th move of
   * his, at the end of his turn, a beam stuns one of the crowd's pieces: it can't move on the crowd's next turn. Never
   * the king; always a move left for the crowd. Which piece (moonbeamTarget; the Full Moon's flurry the same, on
   * different pieces): "best", the piece that moves in the crowd's engine-best move after his move (the host's engine:
   * its top moonbeamLines lines at moonbeamNodes), then the pieces of its next lines, then by value; "valuable",
   * Ginger's freeze's way, one of the crowd's three most valuable mobile pieces at random; "random", any of its mobile
   * pieces at random (from the seed). "random" since the raid sim (Oct 20, the director's call while Eric slept: "best"
   * left the crowd 0.02, "random" 0.21; reports/moo-sim.md); "best" was the director's first reading of "most useful".
   */
  moonbeamTarget: "random" as "best" | "valuable" | "random",
  moonbeamEvery: 3,
  moonbeamLines: 8,
  moonbeamNodes: 50_000,
  /**
   * His Full Moon (on the rage meter; Eric, Oct 20: "max stockfish for 5 of his plays... we may even need to make it like
   * 7"): fullMoonMoves of his moves at full strength (the engine's best at his move's own budget, bossNodes: never his
   * brain, a slip or the guard), the first ending with a flurry of flurryBeams moonbeams on different pieces.
   */
  // (Eric, Nov 20: "If it's only 5, it should be like 10 moves probably.")
  fullMoonMoves: 10,
  /**
   * On Very easy and the Battle Tower's floors up to `floors`, the Full Moon plays at this Maia rating instead (Dec 23): over his
   * own 600 to 730, but a new player can still win. At the engine's best a 600 player won about 6 in 10, where he wins 8 or 9 in 10 against
   * most (Eric: "it's got to be like stupid easy"). reports/easy-stand-in.md.
   */
  fullMoonEasy: { floors: 10, maia: 1000 },
  flurryBeams: 5,
  /**
   * The hippo gardener's Seeds (his passive; Eric, Oct 20: "a second meter on a real timer... every 30 seconds it fills and
   * he plants a seed"; docs/decisions/2026-10-21-gardener-rules.md): seedsAtStart waiting as the battle begins, then one
   * every seedEverySec seconds of real time, whoever's turn it is, up to seedMax waiting. Where they are is never decided
   * until he waters. Online the server's clock; solo and Boss alone the device's, counting only while the page is in view.
   */
  seedsAtStart: 5,
  seedEverySec: 30,
  seedMax: 10,
  /**
   * His Watering (his ultimate, his whole turn; Eric, Oct 20: "his lottery"): every waiting seed rolls one of these, in
   * percent (seeded from the battle): nothing, a plain plant (blocks an empty square for plantTurns crowd turns), a killer
   * plant (eats a non-king piece of either side), a pawn, a knight, bishop or rook (which one: seeded, a third each), a
   * queen. They add up to 100.
   */
  waterOdds: { nothing: 40, plant: 30, killer: 12, pawn: 12, piece: 5, queen: 1 } as Readonly<Record<"nothing" | "plant" | "killer" | "pawn" | "piece" | "queen", number>>,
  plantTurns: 3,
  /**
   * Where the host's engines put what came up (waterFrom: outcome by outcome, the biggest first): his total gain from the
   * watering (his evaluation after it, the crowd to move, against his before it, him to move, in pawns of log-odds,
   * bouncePawnLogit) at most the band's top, nearest waterTarget. A rolled queen (the jackpot) goes where it gains nearest
   * jackpotMax, however far over (a queen up saturates the engine's win chances near 7 from an even position, so a cap
   * would only ever leave it hanging: Eric, "if he gets really lucky, you're just losing the game, and that's fine"), and
   * the rest of that watering is placed under jackpotMax (or what the queen gained), nearest it. An outcome that can't be
   * placed without going over the top is dropped (it comes up as nothing). Under the band's bottom is kept: what came up
   * was small (only plants), and nothing placed would only be less. Each outcome
   * weighs at most waterLooks squares (seeded among those its guards allow; a killer plant the crowd's pieces first, his
   * own only when none keeps the band), each searched at waterNodes; a watering searches at most waterBudget positions in
   * all, besides the one before it and the pass alone, so ten seeds never stall a phone.
   */
  waterBand: [0.5, 2.5] as readonly [number, number],
  waterTarget: 1.5,
  /**
   * The placement's floor (Nov 27): no outcome goes where it leaves him more than this under the band's bottom, or under
   * where he stands before the seeds (the pass alone, or with the regrowth) if that's lower; with no square above it, the
   * outcome comes up as nothing. Without it a seed step could pull him far under (−6.99 in one probe: every option bad).
   */
  waterFloorMargin: 0.5,
  jackpotMax: 6,
  waterLooks: 4,
  waterNodes: 20_000,
  waterBudget: 48,
  /**
   * The placement's time limit on the host (ms from when it starts): past it, it answers with what it has placed so far
   * (every step is a whole watering that passes the guards), well inside the boss request's 15 s timeout, so a slow phone
   * never runs past it and the watering is never asked of host after host.
   */
  waterTimeMs: 8_000,
  /**
   * The circus tiger's Balloons (his passive; Eric, Oct 23: "a meter builds continuously and he blows up a balloon... every
   * 15 s it changes shape a little closer to a chess piece"; docs/decisions/2026-10-23-tiger-rules.md): a balloon goes on
   * his nozzle at the start of his turn when it's empty, and blows up in balloonStages stages of balloonStageSec seconds of
   * real time (the battle's clock: the server's online, the page's visible time solo), then waits, ready. At the end of
   * his turn a ready balloon lands as his piece or pops. Its shape (percent; the fake queen looks like a queen) and
   * whether it pops (percent of that shape's) are rolled as it goes on: the shape from the battle's seed, a queen's being a
   * fake one and every pop from the battle's own secret (BalloonState.secret). About 58% pop (Oct 24: pops 50 for a pawn,
   * 65 for a knight, bishop or rook; the fake queen always, the real one never). Eric, Oct 24: "the balloons… they're not
   * landing… for a full game… he's way too easy otherwise"; "about a bishop's worth… on average of pieces a game, like a
   * bishop and a pawn… it's still just a little too slow." Target: landed material a battle, at Eric's pace (a 5 s pick), of
   * 4 or more, a bishop and a pawn as the floor.
   * balloonStageSec is the raid sim's, at that pace (20 battles each): 30 s gave 2.15 landed material a battle; 12 s gave
   * 6.35 at the old pops (40 / 55) and 5.50 at these (reports/tiger-sim.md, Oct 24).
   */
  balloonStages: 4,
  balloonStageSec: 12,
  balloonOdds: { pawn: 55, knight: 13, bishop: 13, rook: 6, fakeQueen: 10, queen: 3 } as Readonly<Record<"pawn" | "knight" | "bishop" | "rook" | "fakeQueen" | "queen", number>>,
  balloonPops: { pawn: 50, knight: 65, bishop: 65, rook: 65, fakeQueen: 100, queen: 0 } as Readonly<Record<"pawn" | "knight" | "bishop" | "rook" | "fakeQueen" | "queen", number>>,
  /**
   * No long runs of landings (Oct 25, the director's suggestion after Eric's "none of his pieces are popping… they're not
   * popping as much as I think we had planned": docs/decisions/2026-10-25-tiger-pops.md): after this many of his balloons
   * landed in a row, the next one pops, whatever its roll, unless it's a real queen (which never pops). A pop of any kind
   * (a dud or `nine`) starts the count again. The test switch's balloons (?balloon=) are exempt.
   */
  balloonLandsInRow: 2,
  /** How many colors a balloon can be (seeded, not tied to its shape: the art's six). */
  balloonColors: 6,
  /**
   * Where a landing balloon goes (landFrom, on the host's engines): only squares the crowd doesn't attack (landCheck), and of
   * those the least valuable: his gain from it (his evaluation after it, the crowd to move, against before it, in pawns of
   * log-odds: bouncePawnLogit) in its shape's band nearest the band's low end; none in the band, the nearest. The bands are
   * measured in the engine's own units (packages/sim/scripts/tiger-bands.ts, Oct 24: 16 even middlegames, up to 10 safe
   * squares a shape): a safe pawn gains 0.3 to 1.6 (the middle half), while any safe piece saturates the engine's win
   * chances (7.1 to 8.0 for a knight, bishop, rook or queen alike), so a piece's band is that, and aiming at its low end
   * takes the least useful safe square. Up to balloonLooks squares weighed (seeded), each at balloonNodes.
   */
  balloonBands: { p: [0.3, 1.5], n: [7, 8.5], b: [7, 8.5], r: [7, 8.5], q: [7, 8.5] } as Readonly<Record<"p" | "n" | "b" | "r" | "q", readonly [number, number]>>,
  balloonLooks: 8,
  balloonNodes: 15_000,
  /** A landing's search time on the host (ms; past it, the squares searched so far), its own share after a cast's. */
  balloonTimeMs: 3_000,
  /**
   * His Hoops (his ultimate; Eric, Oct 23: "3 staggered burning hoops on the board each covering 2x2 areas. No pieces can
   * leave that area for 2 turns, nothing can get in or out"). **After his move** (Eric, Oct 24: "he plays his move, then
   * before your turn, he throws the rings"; until then they were his whole turn): hoopsCount 2x2 blocks within ranks 2 to 7
   * (the inner ranks 3 to 6 first), apart from each other, walled for the crowd's next hoopsCrowdMoves moves (his move
   * between them too). Where (hoopsFrom, on the host's engines, block by block, on the position after his move): his gain
   * with the walls in force against the same position without them (the crowd to move both) in hoopsBand, nearest
   * hoopsTarget; up to hoopsLooks blocks weighed a step, each at hoopsNodes, within hoopsTimeMs (past it, the blocks placed
   * so far; the server gives the host that much longer for his move's request). How often: rageSpeed.tiger.
   */
  hoopsCount: 3,
  hoopsCrowdMoves: 2,
  hoopsBand: [0.5, 2.5] as readonly [number, number],
  hoopsTarget: 1.5,
  hoopsLooks: 8,
  hoopsNodes: 20_000,
  hoopsTimeMs: 8_000,
  /**
   * Folio's Draft (its passive; docs/decisions/2026-10-27-folio-rules.md): as the crowd's turn after its move begins, from
   * crowd turn draftFirst, every draftEvery turns, an ink mark under one of the crowd's pieces that one of Folio's pieces
   * attacks: a non-king piece that is defended and that no cheaper Folio piece attacks (Folio wouldn't just take it), the
   * most valuable of them (the director's call, Oct 27: was a seeded pick of the top three; seeded among ties only). The
   * crowd has draftWindow of its own moves to end that one attack (move
   * the piece, block the line, take the attacker); if it still stands after them, the piece is folded: frozen for
   * foldTurns crowd turns, by Ginger's freeze's rules (4: the director's call, Oct 27; was 3). One mark at a time; none that qualifies (or a mark still up, or
   * another of Folio's moments that turn): it tries again next turn, and the try doesn't count. draftEvery 4 (this lane's
   * number; Sawyer's cuts' pace): about 9 marks and 5 folds a battle in the raid sim; every 2 turns changed the crowd's
   * score by nothing measurable (reports/folio-sim.md).
   */
  draftFirst: 3,
  draftEvery: 4,
  draftWindow: 2,
  foldTurns: 4,
  /**
   * Folio's Crease (its ultimate, the rage meter's): on the warning's turn its line shows (the engine's pick, made with
   * Folio's move on the position after it, the crowd to move); as the next crowd turn begins the board is creased along
   * it for creaseTurns crowd turns, and none of the crowd's pieces crosses it; Folio's may (the director's call, Oct 27:
   * it folds the board toward itself; otherwise Sawyer's board saw's rules for the crowd's moves). The line: of the
   * 14 inner lines, the one costing the crowd between creaseLossMin and creaseLossMax pawns (its best move with the crease
   * against without, in pawns of log-odds: bouncePawnLogit) nearest the band's middle, seeded among ties; none there, the
   * one nearest creaseLossMin below it, never one costing more than creaseLossMax (1 to 2.5: the director's call, Oct 27,
   * as other ultimates cost about 2; was 0.3 to 1.5). A line leaving the crowd no move, or handing either side a mate in
   * one, never counts. Each line's look: creaseNodes; the host gets creaseTimeMs more for the
   * request that asks for it. How often: rageSpeed.folio.
   */
  creaseTurns: 4,
  creaseLossMin: 1,
  creaseLossMax: 2.5,
  creaseNodes: 20_000,
  creaseTimeMs: 6_000,
  /**
   * Folio's Revision (once a battle, revisionMax): right after a crowd move that punishes Folio's last move (that move
   * cost it at least revisionDrop pawns against its best there, and after the crowd's reply its judged evaluation is at
   * least revisionDrop worse than before that move), both are crossed out: the board goes back to before its move, it
   * plays the engine's best move there, and the crowd moves again. Never after a crowd move that ends the battle, nor
   * before crowd turn revisionFrom.
   */
  revisionDrop: 1.5,
  revisionMax: 1,
  revisionFrom: 5,
  /**
   * Timber's Workshop (his passive, Scraps; Eric, Nov 1; bosses/timber.ts; docs/decisions/2026-11-01-timber.md): one scrap
   * every scrapEverySec seconds (Eric's 15; the cap, the lead guard and the Gnaw's pace are the sim's: reports/timber-sim.md) on the battle's clock (the real-time meter: the server's online, the page's visible time solo),
   * plus scrapsPerCapture for each capture of his. Each goes, at random, to one of the five pieces not yet finished; a piece is
   * finished at its cost (workshopCosts, in scraps). At the end of his turn one finished piece (the first finished that he can
   * have) is dropped onto an empty square of his half that you don't attack; at most workshopDropMax a battle (the sim's), then
   * the workshop closes. A finished slot starts over at 0.
   */
  scrapEverySec: 15,
  scrapsPerCapture: 2,
  workshopCosts: { p: 2, n: 4, b: 4, r: 6, q: 12 },
  workshopDropMax: 2,
  /**
   * A piece drops only while it leaves him at most workshopLeadMax pawns ahead of you on material (pawn 1, knight and bishop 3,
   * rook 5, queen 9): he rebuilds what he lost rather than running away with the battle (the sim's call: free pieces with no
   * limit decided nearly every battle; reports/timber-sim.md). One that would put him further ahead waits on the bench.
   */
  workshopLeadMax: 1,
  /** Timber's Gnaw (his ultimate, the rage meter's: rageSpeed.timber): after his move, one of your pawns eaten, gnawScraps scraps for his workshop. */
  gnawScraps: 8,
  /**
   * The most ultimates a boss has in one battle, by BOSS_ROSTER id (one not listed: no cap). Timber's Gnaw at most twice (Eric,
   * Nov 2: "make it so this beaver only ults up to 2 times a game. After 2 times, his meter just stops charging. Otherwise, it's
   * too strong."): after his second his meter stays empty and dimmed for the rest of the battle, and the admins' trigger is gone.
   * (Smudgy's Repaint keeps its own cap, repaintMax.) docs/decisions/2026-11-02-nov2-fixes.md. Dash's Time Scramble at most twice
   * (Eric, Nov 6: "about twice a game"; his Scramble Rush is his once-a-battle power besides). Chandy's Dodge once (Eric, Nov 16:
   * "He only ults once per game, no matter what"). Alfil's Mammoth Slam at most twice (Eric, Dec 8: "He used his ult 4 times in
   * the match. It should be capped at 2. It was way too much.").
   */
  maxUltimates: { timber: 2, dash: 2, zebra: 2, chandy: 1, alfil: 2 } as Readonly<Record<string, number>>,
  /**
   * Dash's Clock Slap (his passive; Eric's design, Nov 1; bosses/dash.ts; docs/decisions/2026-11-03-dash.md): each capture of
   * his steals time from your clock. On a time bank (Boss alone and a Boss Battle party: BOSS_CLOCK's 10 + 10, the team's one
   * bank in a party) `slapBankSeconds` come off the bank; on a raid's move timer (the Solo raid, a Boss raid) your next move's
   * clock is `slapMoveSeconds` shorter, never under `slapMoveMin` (one slap a move: they don't add up). The calls of
   * docs/decisions/2026-11-03-dash.md; in the sim about 10 slaps a battle took 5 minutes of a 10 + 10 bank, and no player's
   * bank ran out (reports/dash-sim.md).
   */
  slapBankSeconds: 30,
  slapMoveSeconds: 6,
  slapMoveMin: 8,
  /**
   * Dash's Time Scramble (his ultimate, the rage meter's: rageSpeed.dash; Eric's design): after the usual warning, your next
   * `scrambleMoves` moves get `scrambleSeconds` each (a raid's move timer and a bank alike; a bank still pays for them and still
   * gets its increment), by its use this battle: the first's seconds, then the second's (a later one, were there more, the last's).
   * Eric, Nov 26: "the first time he fires it off is 5 seconds for 3 moves, and then when he does it again, it's 3 seconds for 3
   * moves" (was Eric's 5 moves of 3 s; docs/decisions/2026-11-26-dash-hang-on.md). The late-pick grace (lateGraceMs) as ever. At
   * most maxUltimates.dash a battle.
   */
  scrambleMoves: 3,
  scrambleSeconds: [5, 3] as readonly number[],
  /**
   * Dash never thinks (Eric's design: "his moves come instantly"): the least he waits before his move shows (ms), where every
   * other boss waits 1200 (bossThinkMs). A queen taken still waits for QUEEN SLAIN!.
   */
  dashThinkMs: 350,
  /**
   * Dash's clock multi-hit (Eric, Nov 7: "every four or five turns, he bangs on it… he hits it like five times… and always says a
   * line"; docs/decisions/2026-11-07-dash-clock.md): every `every` (4 to 5) of his own moves, drawn from the battle's seed,
   * `smacks` (5) quick smacks of the clock at `smackMs` a smack, and always a line about his clock. Was (Nov 6, Eric: "He smacks
   * the clock too much"): one smack a move, and a clock fit at most twice a battle, 3 to 5 smacks, on turns 3 to 30 from the seed.
   */
  dashClockFit: { every: [4, 5] as readonly [number, number], smacks: 5, smackMs: 150 },
  /**
   * Dash's pop-off (Eric, Nov 7: "I gotta pop off for a second, bro", then he smacks it 10 times really fast, then says again how
   * much he loves that clock; Eric, Nov 8: twice a battle, docs/decisions/2026-11-08-dash-popoff-twice.md): twice a battle, on two
   * of his turns from `from` to `to` (drawn from the battle's seed), at least `gap` of his turns apart, before his move lands. Each
   * is `smacks` (3) smacks at smackMs (dashClockFit's) with the pop-off line, `popMs` long; then `hits` (10) fast smacks at `hitMs`
   * a smack with the love line, `loveMs` long. 4.6 s in all: his thinking waits for it, and no one's clock runs meanwhile.
   * Since Nov 26 (Eric) only the first turn's is the pop-off: the second's is his "Hang on" (DASH_HANG_ON).
   */
  dashPopOff: { from: 8, to: 20, gap: 6, smacks: 3, hits: 10, hitMs: 70, popMs: 2000, loveMs: 2600 },
  // (His stall skit and his lying-down clock tap, Nov 17: DASH_STALL and DASH_TAP below BOSS_POWERS.)
  /**
   * Dash's Scramble Rush (Eric, Nov 6; bosses/dash.ts; docs/decisions/2026-11-06-dash-v2.md), once a battle: as a crowd turn
   * begins, from turn `from` on, the first time his rage meter is `atMeter` full (Time Scramble's meter: it comes at full). A
   * countdown of `countdownMs` ("1.00" to "0.00"); inside it his copies sweep the board from `scatterAt` for `scatterMs`, moving
   * `pieces` of yours and `pieces` of his (never a king) to empty squares of ranks `ranks`. His line and the God King's
   * (`linesMs`), then `placeMs` to put them back; then the board as it was, and `resultMs` for the verdict. Under `needCorrect`
   * of the six back (online, the crowd's people's mean, its bots' too: each bot puts each back with `botHit`; solo, only your own
   * put-back, no bots, no mean: Eric, Nov 8), he moves again at once (Hollow's quiet extra move; never skipped once due:
   * docs/decisions/2026-11-08-dash-solo-rush.md). The game's position never changes: only what the screens show. Warned a turn ahead as any
   * ultimate is (Eric, Nov 6, playtesting: "there's no warning"): RAGE!, "Next turn: Scramble Rush", then it comes as the next crowd turn
   * begins. In the put-back each swept piece moves at most `movesPerPiece` times (Eric, Nov 6: "you can only move a piece up
   * to 2 times"); a try after that shakes it, "No more tries".
   */
  dashScramble: {
    from: 7,
    atMeter: 0.5,
    pieces: 3,
    ranks: [3, 6] as readonly [number, number],
    countdownMs: 5000,
    scatterAt: 700,
    scatterMs: 3500,
    linesMs: 4000,
    placeMs: 10000,
    resultMs: 2400,
    needCorrect: 4,
    botHit: 0.6,
    movesPerPiece: 2,
  },
  /**
   * Don Dough's Rising Dough (his passive; Eric, Nov 11; bosses/zebra.ts; docs/decisions/2026-11-11-don-dough.md). Early in the
   * battle, at the end of a few of his turns, a lump of dough on an empty square of his half that shows what it will rise as.
   * Its oven timer starts at doughTimers[kind] minutes (Eric, Nov 12: pawn 8, knight and bishop 13, rook 16, queen 21;
   * Nov 11's 4/7/7/10/15 gave too little time to capture: "I meant 4 of our turns"), one off for
   * every move, yours and his; at 00:00 his piece rises there (when the guards allow; else after the next move). A piece of
   * yours landing on it squashes it. The rest is the sim's (reports/zebra-sim.md):
   * - doughDrops a battle at most; the first after crowd move doughFirst (from the seed, in the range), each next one
   *   doughGap of the crowd's moves later (from the seed), none after crowd move doughLast; at most doughLive on the board at once.
   * - What it is: doughOdds (rook and queen rare, Eric), stepping down to a kind he can have now (never a ninth pawn or more pieces
   *   than promotions could make, never past doughLeadMax pawns ahead: below).
   * - Where: an empty square of his half off his back rank; a pawn, knight or bishop on the two ranks nearest the middle, a rook or
   *   queen nearer his side on a file where a pawn of yours stands below it (Eric: "somewhere that's gettable for the pawn"); in a
   *   seeded order.
   * The sim's (reports/zebra-sim.md): with these, 2.1 pawns risen a battle (a queen in 1 in 10), the crowd 0.05 against the plain
   * boss's 0.10.
   */
  doughTimers: { p: 8, n: 13, b: 13, r: 16, q: 21 } as Readonly<Record<"p" | "n" | "b" | "r" | "q", number>>,
  doughOdds: { p: 0.5, n: 0.2, b: 0.2, r: 0.06, q: 0.04 } as Readonly<Record<"p" | "n" | "b" | "r" | "q", number>>,
  doughDrops: 3,
  doughFirst: [1, 3] as readonly [number, number],
  doughGap: [3, 5] as readonly [number, number],
  doughLast: 16,
  doughLive: 2,
  /**
   * Where a lump may go besides (the sim's): "out" of reach of every move the crowd has now (a free squash is no fight), or "any"
   * empty square of the ranks above. And a lump drops only while its piece leaves him at most doughLeadMax pawns ahead of you on
   * material (pawn 1, knight and bishop 3, rook 5, queen 9), as Timber's workshop: he rebuilds rather than runs away with it.
   */
  doughReach: "any" as "out" | "any",
  doughLeadMax: 2,
  /** A queen's lump (rare: doughOdds) comes whatever the lead (Eric: "on occasion, he may throw out a queen"). */
  doughQueenFree: true,
  /**
   * Santa's naughty and nice (bosses/santa.ts; Eric's brief, Dec 17: "he actively defends his naughty pawn and plays his nice pawn
   * aggressively"). His brain's pick is steered while both hatted pawns are on the board, among his engine's top `lines` moves
   * (pawns as log-odds: bouncePawnLogit): a move that leaves his naughty pawn safe (not attacked, or defended) within `guardMargin`
   * pawns of his best when his pick would leave it hanging; else a move of his nice pawn within `pushMargin`. The guard is the wider
   * one: losing the naughty pawn ends the rule, a push is only for show.
   */
  santa: {
    lines: 5,
    guardMargin: 1,
    pushMargin: 0.4,
    /**
     * His Ultimate Sleigh Ride (his ultimate, at the start of his turn, from the rage meter; Eric's brief, Dec 17: "the new position
     * should give Santa a small edge, never a crushing one"). `ridePawns` of his pawns and `ridePieces` of his other pieces (never his
     * king, never his naughty or his nice pawn) ride to empty squares in your half: each on a quiet square (it isn't simply taken there, and
     * attacks nothing it would simply take), a pawn on his fifth rank, or his sixth with the chance `ridePawnDeep`. Of
     * `rideCandidates` such positions (from the seed), each is
     * glanced at by the engine (`rideScreenNodes`), and the `rideConfirm` nearest the target are looked at properly (`rideNodes`, as is
     * the position before). The pick is the one whose gain for him, in centipawns (cpFromExpected), is nearest `rideTarget` inside
     * `rideBand`; none inside: the nearest below it, down to a ride that costs him `rideWorst`. **The band is the number to tune**
     * (Eric's brief). His edge after the ride never passes `rideCap`, or, when he was already ahead, his edge before plus the band's
     * low end. `rideTimeMs` is the whole search's deadline on the device that searches, the proper look included (the search
     * measured about 1.7 s on one engine thread; the lobby gives the host this long on top of its usual wait): past it nothing new is
     * asked and nothing running is waited for, and the pick is made from the glance. The
     * search looked and no ride is small enough: nobody rides, and the sleigh crosses empty. Nothing searched (no engine, no
     * answer): the riders each hop one rank forward (bosses/santa.ts rideHop).
     * In his refereed match the engine server makes the same search (server/src/bosses/santa-ride.ts): `rideServerAtOnce` positions
     * are out at once on its one queue, and `rideServerMs` is that whole search's deadline (about 50 positions, every legal move of
     * each scored: longer than a device's top move alone; measured Dec 19 at 10 to 17 s a ride on an idle engine server, so 30 s
     * leaves room for other matches' searches on the queue). Past it the pick is made from what is in (the proper look's numbers
     * where they are in, else the glance's), and with nothing in nobody rides.
     */
    ridePawns: 2,
    ridePieces: 1,
    ridePawnDeep: 0.25,
    rideCandidates: 48,
    rideScreenNodes: 8_000,
    rideConfirm: 4,
    rideNodes: 100_000,
    rideBand: [60, 150] as readonly [number, number],
    rideTarget: 100,
    rideWorst: 60,
    rideCap: 250,
    rideTimeMs: 4_000,
    rideServerAtOnce: 4,
    rideServerMs: 30_000,
  },
  /**
   * The Abominable Snowman's powers (bosses/snowman.ts; Dec 21, docs/decisions/2026-12-21-snowman-powers.md): his Snowball freezes one
   * of your pieces for a turn every `snowballEvery` of your turns (from firstPassive), and his Avalanche (the rage meter, at
   * `rageSpeed["abominable-snowman"]`) the pieces of yours in a 3 x 3 for a turn, at most `avalancheMax` a battle. Estimates for a
   * 3-minute match (SNOWMAN_MATCH: about 30 of your moves at 4 s each, 26 with the engine server taking 1 s a search; measured Dec 21 on
   * the server's lobby, docs/decisions/2026-12-21-snowman-clock.md), not sim-tested: about nine snowballs and one or two avalanches.
   */
  snowman: { snowballEvery: 3, avalancheMax: 2 },
  /**
   * Bramble (bosses/bramble.ts; docs/decisions/2026-12-27-bramble-rules.md). **Honey bubbles** (Eric, Dec 30;
   * docs/decisions/2026-12-30-bramble-bubbles.md): the first after `honeyFirstSec` of battle time, then one every `honeyEverySec`. A
   * battle's landings, always a pawn, are `landIn`: each is one of the bubbles `[from, to]` (the first is 1), equally likely, or the next
   * pawn that finds a square. The rest pop, their shapes by `honeyOdds` (percent). **The honeycomb:** it lasts `combTurns` of your turns. It's laid only where your best move off it, searched at
   * `combNodes`, costs you at most `combLossPawns` against your best move of all; once laid, it dries up when that cost passes
   * `combDryPawns`. A sealed piece he can't eat is let go after `sealTurns` of your turns. The judge weighs an eaten piece at `combPawnLogit`
   * log-odds a pawn, and always scores the `combSafe` moves off the comb that look best by a quick exchange check.
   */
  bramble: {
    honeyFirstSec: 60,
    honeyEverySec: 90,
    landIn: [[1, 4], [11, 13]] as readonly (readonly [from: number, to: number])[],
    honeyOdds: { p: 40, n: 10, b: 10, r: 20, q: 20 } as Readonly<Record<"p" | "n" | "b" | "r" | "q", number>>,
    combTurns: 4,
    combNodes: 60_000,
    combLossPawns: 1,
    combDryPawns: 3,
    sealTurns: 2,
    combPawnLogit: 1,
    combSafe: 4,
  },
  /**
   * Chandy (bosses/chandy.ts; Eric's design, Nov 15-16: DESIGN.md on branch stills/boss-chandy; docs/decisions/2026-11-16-chandy-rules.md).
   * - **The locks** (L1-L6): none before his first capture; on that move and his next capture (`teachCaptures` 2; Eric, Nov 18) the
   *   crosshair locks onto the piece he takes (his engine's own move; any piece but the king) right before it shows, an upgrade; then at
   *   the end of each of his turns he locks your most capturable
   *   piece, `maxLocks` at most, a second once the first is `secondAfter` of his turns old. A lock hunts for `huntTurns` of his turns,
   *   and lives on to `liveTurns` while the piece is still gettable. His engine is steered within the margins (L3): a capture of a
   *   locked piece within `takeMargin` pawns of his best (by his engine) is played: one of its top `lockLines` moves, or (the hunt,
   *   Eric, Nov 24: "aggressively trying to capture a piece and upgrade, even if it ... is a detriment to him, but not a super
   *   detriment") any trade for one that nets him at least −`huntLoss` pawns by the exchange check, scored against his best; else one
   *   of the top `lockLines` attacking a locked piece (or adding an attacker) within `chaseMargin`. A locked piece that got away (he
   *   can't take it within `huntLoss`) while another can be hunted: its lock goes and the next most gettable piece is locked.
   *   docs/decisions/2026-11-24-chandy-upgrades.md.
   * - **The rifle:** each locked piece he takes is an upgrade (`upgradesMax`), each unlocking one of his five moves at random (the
   *   queen lock first while it could come right then, a queen of yours it can aim at, or with none your best rook (Nov 19):
   *   `queenLockFirst`, Eric, Nov 18); the upgrade window holds everything `upgradeMs` (Eric: 2 s).
   * - **The move meter:** from the first upgrade, full every `meterEvery` of your moves; it fires an unlocked move: a new unlock first,
   *   never the one he fired last while another can come, then the least fired, ties at random (Eric, Nov 18; chandy.ts meterOrder). `fireOnUnlock` (Eric, Nov 16; false turns it off): a new unlock fires on his turn after its upgrade window whatever the
   *   meter says, and the meter starts over (a queen lock that can't come then waits for the meter; one the pass guard refuses, with
   *   nothing else unlocked, is checked again on his next turn). Scatter shot blocks `scatterSquares` squares round a spot (a pick of the top `looks`, as every pick of his below);
   *   shields cover `shieldCount` of his pieces; rapid fire stuns `rapidCount` of yours.
   * - **The Lock-on Shot** (code name `queenlock`; "Queen lock" until Nov 24: it may aim at a rook): as he aims, the piece its round
   *   will most likely hit (the one in front of the target, or the cheapest you can put there) is locked too; the round shattering a
   *   locked piece or the target is an upgrade, as a capture (Nov 24). Its shot (Eric, Nov 20: the piece goes when the round reaches
   *   it): the round flies down the file from his edge, `shotStepMs` a square; the piece it hits stays on the board until the round's
   *   head reaches its square's middle, then shatters.
   * - **Dodge** (his ultimate, once a battle: maxUltimates.chandy; Eric, Nov 16: "He only ults once per game, no matter what"; "It
   *   should fire after he gets all 5 upgrades ... it should be ulting most games"): his rage meter is dimmed until the rifle is whole,
   *   then fills over `dodgeAfterMoves` of your moves (nothing else fills or drains it); full, the usual warning, then Dodge as your
   *   next turn begins. Eric, Nov 16: 1 (was 3): "It should come a turn later, he should say something about preparing yourself, and
   *   then after you move it begins." **Checkmated** (Eric, Nov 26: "he'll only do it if you put him in checkmate. And then instead of
   *   the game ending right away, it pauses"; "it also triggers still from his 5 upgrades"): your move mates him and he hasn't used it:
   *   the mate waits, his opening plays (the pause on your move `matePauseMs`, his jump onto the board and collapse `mateJumpMs`, his
   *   reach for your king `mateReachMs`, the zap `mateZapMs`, his line `mateLineMs`), then Dodge; survive it and the mate stands: the
   *   win beat (`mateWinMs`), then the battle is yours. First the warning volley
   *   (Eric, Nov 16: "an additional shot first that you can't move"): the clones fire once on lines that miss your king, no vote, then
   *   "Dodge the next one!" (`dodgeVolleyMs` in all, the clones aiming `dodgeAimMs` first). Then `dodgeRounds` rounds, each a
   *   `dodgeVoteMs` vote (and the server's `dodgeGraceMs` for lag), the clones teleporting at `dodgeTeleports`' times into each round's
   *   vote (the last always 1.7 s before it closes since Dec 3, was 1.2 s: a unit test); LOCKED (`dodgeLockedMs`), then the beams travel from the clones'
   *   muzzles across the board (`dodgeTravelMs` each, `dodgeStaggerMs` apart) and hold (`dodgeHoldMs`) before the next round.
   *   `dodgeHits` hits lose: the first cracks your king and play goes on; the second, the beams keep hitting him (`dodgeKillMs`), he
   *   shatters (`dodgeShatterMs`), then the result. A bot finds the safe square with `dodgeBotHit`'s chance.
   * The sim's (reports/chandy-sim.md).
   */
  chandy: {
    maxLocks: 2,
    secondAfter: 2,
    huntTurns: 3,
    liveTurns: 5,
    lockLines: 5,
    takeMargin: 2,
    chaseMargin: 0.75,
    huntLoss: 1,
    upgradesMax: 5,
    upgradeMs: 2000,
    teachCaptures: 2,
    queenLockFirst: true as boolean,
    meterEvery: 6,
    fireOnUnlock: true as boolean,
    shotStepMs: 65,
    looks: 3,
    scatterSquares: 4,
    shieldCount: 2,
    rapidCount: 3,
    dodgeRounds: 3,
    dodgeHits: 2,
    /** 3,500 since Dec 3 (was 3,000; Eric: "it's a bit tough now, we should just add half a second to the reaction"). */
    dodgeVoteMs: 3500,
    dodgeGraceMs: 300,
    dodgeTeleports: [[1200], [900, 1600], [800, 1400, 1800]] as readonly (readonly number[])[],
    dodgeScopeMs: 600,
    dodgeSlideMs: 600,
    dodgeVolleyMs: 3600,
    dodgeAimMs: 400,
    dodgeOpenMs: 400,
    dodgeLockedMs: 600,
    dodgeTravelMs: 500,
    dodgeStaggerMs: 150,
    dodgeHoldMs: 2500,
    dodgeKillMs: 5000,
    dodgeShatterMs: 1000,
    dodgeBotHit: 0.6,
    dodgeAfterMoves: 1,
    matePauseMs: 1000,
    mateJumpMs: 1200,
    mateReachMs: 800,
    mateZapMs: 700,
    mateLineMs: 2400,
    /** His line's two sentences (CHANDY_MATE_LINES): the second starts typing this long after the first is typed (SPEECH's pace). */
    mateLinePauseMs: 900,
    mateWinMs: 2200,
  },
  /**
   * Birdie (Eric, Nov 23; packages/chess/src/bosses/birdie.ts; docs/decisions/2026-11-23-birdie-rules.md):
   * - The Train: as crowd turn `trainFrom` begins (2: at the end of his reply to your first move) he warns a rank or file where
   *   exactly one of your pieces stands (any piece, your king too; one your move can save: it has a legal move off the line, and the
   *   smash would be legal now); then `trainEvery` crowd turns from one warning to the next. No line fits: it waits a turn. Your
   *   next move moves that piece, or at the start of his turn his train rides the line and smashes it (your king: the battle is
   *   his). The judge counts a piece left there as gone: its value at `trainPawnLogit` log-odds a pawn (the fire's way,
   *   firePawnLogit), your king as the battle lost.
   * - An empty line (Eric, Dec 13: "it should also target rows where you don't even have any pieces sometimes"): a warning comes on
   *   a rank or file with none of your pieces at `emptyLineChance` (the seed's roll for the turn), and rides it the same way, hitting
   *   nothing (none fits: a line with your piece, as ever). Nothing of yours can be hit: not a power turn, and the judge unchanged.
   * - The Fall, once a battle: at the start of his turn once he has lost `fallLost` points of material since the battle began
   *   (P1 N3 B3 R5 Q9: the most he has been down), or once he's in danger (Eric, Nov 26: the crowd's expected score after its move,
   *   the judge's, at BOSS_POWERS.dangerAt or more, for `fallDangerMoves` of its moves in a row; he can be lost on the board with far
   *   less than fallLost down), his fall and its cutscene (BIRDIE_CINEMATIC), then Armored Birdie for the rest of
   *   the battle.
   * - Armored Birdie (Eric, Nov 23: "He still uses his same normal move after. He just does it every 3 to 4 turns ... we turn up the
   *   Maya to a much stronger level"): the train goes on, `armoredTrainEvery` crowd turns from one warning to the next; and his brain
   *   jumps: Maia `armoredMaiaBoost` higher, held at Maia's top; already at Maia's top (Very hard), Stockfish at
   *   `armoredStockfishAbove` over the level Maia's top stands for (core levelForMaia); a battle he already plays on Stockfish, its
   *   strength `armoredMaiaBoost` higher (held at ENGINE_MAX_ELO). The judge and fair play don't read his strength: unchanged.
   * - His train's ride across the board: BIRDIE_RIDE.
   */
  birdie: {
    trainFrom: 2,
    // (Eric, Dec 13: "I think Birdie does his normal move too much ... it's like a bit too strong": was 5 (Nov 25: was 3, "maybe once
    // every 4 to 5 turns"). docs/decisions/2026-12-14-birdie-train-softer.md.)
    trainEvery: 7,
    // (About one ride in three on a line with none of your pieces, Dec 13.)
    emptyLineChance: 1 / 3,
    trainPawnLogit: 1,
    fallLost: 9,
    // (Two in a row, not one (Nov 26, docs/decisions/2026-11-26-ult-danger.md): in the audit's battles about half the crowd's moves
    // that reached the line fell back below it the next move, his powers hitting back, and his Fall is once a battle and armors him for
    // the rest of it. With no warning before it, the second move still brings it within two of his turns, as a warned ultimate's.)
    fallDangerMoves: 2,
    armoredTrainEvery: 3,
    armoredMaiaBoost: 400,
    armoredStockfishAbove: 100,
  },
  /**
   * The Stranger (Eric, Nov 27; packages/chess/src/bosses/stranger.ts; docs/decisions/2026-11-27-stranger-rules.md): his Frostfire
   * strike, "a dual fire and ice move, like where it hits a square, freezes your piece, and then that ... tile also becomes like in 2
   * turns, it burns whatever's on it" (timing: "Freeze 1 turn, then flee").
   * - As crowd turn `strikeFrom` begins (after his reply to your 2nd move), then `strikeEvery` crowd turns from one strike to the
   *   next (the director's call: near Birdie's 5 and Ginger's freeze), it comes with his move: your most valuable piece but the king
   *   (ties: the most central, then the seed's pick), only one whose freeze leaves you a move and whose burning would be legal now.
   * - Frozen `freezeTurns` crowd turns (that turn: it can't move); then `fleeTurns` turns thawed, your chance to move it off; then, as
   *   the last of those moves lands (the start of his turn), the tile burns your piece on it, never his own (Eric, Nov 29: "No, his
   *   pieces should not burn") nor a king (and never a loss no game can have: spared). No piece fits: it waits a turn.
   * - The judge counts a piece left on the tile on the flee turn as gone (its value at `burnPawnLogit` log-odds a pawn, the fire's
   *   way), and always scores the moves that save it.
   * His ultimate, the Storm of Two Worlds (Eric, Nov 27: "every turn it toggles between scattering spots on the board where anything
   * that's left there will freeze or burn ... it kind of forces you to find a good move that does exist"; "He can use it up to 2 times a
   * game ... you lose like a pawn at most of value each time"; docs/decisions/2026-11-27-stranger-storm.md): the rage meter's, at most
   * `stormMax` a battle; `stormTurns` of your turns, Fire and Ice by turns, the first of them from the seed.
   * - Ice: all your pieces but the king and `iceFree` are frozen that turn; one of the free ones holds the engine's best move.
   * - Fire: `fireMarks` squares marked (3 or 4, from the seed), burning your pieces on them after your move (the Frostfire's burn and
   *   its guards, his pieces spared): never on his pieces, at most one of yours, the piece of the engine's best move (which moves it
   *   off), the rest empty.
   * - The fairness check (the engine's `stormLines` top moves at `stormNodes`, with his move: the host's engines online, this device's
   *   solo): your best move under the storm within `fairPawns` of your best without it, and your next best within `decentPawns` (or no
   *   worse than the position's own second best by more than `fairPawns`). Up to `stormTries` picks; none passes: a milder one (Ice: the
   *   pieces of your top three moves free; Fire: one mark fewer, none where your top three moves land). No answer: that turn is calm.
   * - The host gets `stormTimeMs` more for the request that asks for it. His Frostfire waits from the warning to `stormRest` turns after.
   * His other ultimate, Gravity Well (Eric, Dec 10: "it starts pulling pieces into the center of it ... pieces on the outside, on both
   * sides of the board, get kind of dragged in a little bit ... it gives him basically a move or two advantage"; BATTLE_TOWER.
   * bossFloorUltimates says where; docs/decisions/2026-12-10-stranger-gravity-well.md): the rage meter's, `wellMax` a battle, at the
   * start of his turn (after your move, before his), picked and checked as Big Boy's Big Bounce is (its engine budgets and
   * bouncePawnLogit). Each of `wellCandidates` positions from the seed pulls `wellPieces` pieces of both sides (never a king; at
   * least `wellMin`) from the board's two outer rings up to `wellReach` squares toward the middle onto empty squares; of the
   * `wellConfirm` best at a glance, the pick costs you inside `wellLoss` pawns, the one that moves the most pieces first, then
   * nearest `wellTarget`. None inside: the nearest below (never one better for you); none: nothing moves.
   * (48 candidates and 6 confirmed since round 2, 16 and 4 before, and a second pass: none of the first `wellConfirm` inside the
   * band at the proper look, the next `wellConfirm` get it too. Measured on 24 mid-game positions with real engines: the pick inside
   * `wellLoss` 22 times, 15 before, for about half again the searching. docs/decisions/2026-12-10-stranger-gravity-well-look.md.)
   */
  stranger: {
    strikeFrom: 3,
    strikeEvery: 4,
    freezeTurns: 1,
    fleeTurns: 1,
    burnPawnLogit: 1,
    stormMax: 2,
    stormTurns: 3,
    iceFree: 2,
    fireMarks: [3, 4] as readonly number[],
    stormLines: 10,
    stormNodes: 60_000,
    fairPawns: 0.35,
    decentPawns: 1.25,
    stormTries: 8,
    stormTimeMs: 4_000,
    stormRest: 2,
    wellMax: 1,
    wellPieces: [6, 10] as readonly [number, number],
    wellMin: 3,
    wellReach: 2,
    wellCandidates: 48,
    wellConfirm: 6,
    wellLoss: [0.3, 1.5] as readonly [number, number],
    wellTarget: 0.8,
    /**
     * His Cyclone (Eric, Dec 13: "one of his pieces copies itself twice, but they're both fakes. The real one may or may not have
     * moved to one of the new fake positions ... there's no way to know which one's the real one"; docs/decisions/2026-12-13-stranger-
     * cyclone.md): his passive instead of Frostfire on the Battle Tower floors BATTLE_TOWER.bossFloorPowers gives it (20 to 90), and by
     * the test switch `?power=cyclone`. At the start of his turn, after crowd move `cycloneFrom` or later (then `cycloneEvery` turns
     * after the last began), at most `cycloneMax` a battle, never while fakes of his are on the board or the quiet around an ultimate
     * holds: his queen, else a rook, else a bishop (`cyclonePieces`, the seed's pick of that kind; never one pinned to his king, nor
     * one without two empty squares it could move to now that give no check) stands on three squares, its own and two of those. The
     * host's engines (solo: yours) score the piece on each square alone (bounceScreenNodes, him to move, its own moves left out), and
     * the server picks from their scores (landing only squares on its own list): the two best for him within `cycloneGain` pawns of
     * staying put either way (the Big Bounce's measure; fewer than two: it waits a turn), and which of the three is real by its own
     * draw from the battle's secret seed, never from the scores. The other two are fakes: real pieces to the rules, the engine and the
     * judge; which is real is the server's alone (solo: never in what the board draws). All three stay where they are until the fakes
     * vanish (none on the turn it lands), but from his next turn any of them may move whose exchange would lose him `cycloneDanger`
     * pawns or more were it the real one, the same rule for all three. After `cycloneHold` of his turns (its own included), or once
     * the real one has moved, the fakes left vanish after his move. A fake you take vanishes.
     */
    cycloneFrom: 4,
    cycloneEvery: 12,
    cycloneMax: 2,
    cycloneHold: 3,
    cycloneDanger: 2,
    cycloneGain: 1,
    cyclonePieces: ["q", "r", "b"] as readonly string[],
    /**
     * His Soul Blade (Eric, Dec 13: "once per game ... he takes one of his knights or bishops ... stabs it with his sword and it gets
     * absorbed into his sword ... then he jumps over to one of your rooks and does a multi-hit combo on it and kills it"; docs/decisions/
     * 2026-12-14-stranger-soul-blade.md): an ultimate of his built for a later floor and on none yet (BATTLE_TOWER.bossFloorUltimates'
     * "soulblade"; the test switch `?power=soulblade`). The rage meter's, `bladeMax` a battle, at the start of his turn once its warning
     * is out (Gravity Well's way): his piece of the first kind in `bladePieces` he has (a bishop before a knight: Eric's lean) and your
     * rook leave the board, then he plays his move. The host's engines (solo: yours) pick the pair best for him (bounceNodes); the server
     * lands only a pair on its own list, else the first on it. It waits while no pair fits: no bishop or knight of his, no rook of yours,
     * or none whose removal leaves a position a game can have.
     */
    bladeMax: 1,
    bladePieces: ["b", "n"] as readonly ("b" | "n")[],
    // (Eric, Dec 13: the music drops to about half while Gravity Well plays, so his line and the pulls are heard over it.)
    wellMusicDip: 0.5,
  },
} as const;

/**
 * Bosses in the game for admins first (Eric, Nov 1: Timber "admins first"): complete and playable, but only an admin meets
 * them (the boss select, Boss alone and a Solo raid), until Eric says go. **To put one live for everyone, take its id out of
 * this list** (core boss.ts's `adminFirst`; nothing else changes).
 */
// (Nov 13: "recluse", the Hidden Boss, was here for a day, so his walk-up was an admin's only; Eric, Nov 13: "It doesn't need to be admin
// only... the site is behind Cloudflare": out again, his building, rooms and challenge for everyone signed in. His Boss Battle tile
// stays locked: he's `adminOnly` in the roster, met only from his room and the Crowd's final.)
// (Nov 16: "chandy": his home, Chandy's Swamp, came first, in an admin's town only, as Timber's and Dash's did; then his rules
// (docs/decisions/2026-11-16-chandy-rules.md): in the roster now, an admin's in every mode until Eric says go.)
// (Nov 23: "birdie": his rules, art and the fall's cutscene wiring, his armored power and the cutscene's art still to come: an admin's
// in every mode until Eric says go, as Chandy.)
// (Nov 27: "stranger" was here until his ultimate, the Storm of Two Worlds, landed the same day: live for everyone since.)
export const BOSS_ADMIN_FIRST: readonly string[] = ["timber", "dash", "zebra", "chandy", "birdie", "bramble"];

/**
 * How Sawyer's split pawn looks (packages/app/src/components/Sawyer.tsx). Looks only: the rules, the engine and the
 * position are the same either way, and so is the moment's length.
 * - `split`: "morph" (Eric, Oct 11): the saw goes through the pawn, which squashes and pinches into two smaller whole
 *   pawns (about half size) that hop to their squares. "halves": the first version, the pawn cut into two halves that
 *   come apart, and every board then drawing the pair as halves wherever they go. To go back: set "halves".
 * - `settle` (the morph only): "grow": the small pawns ease up to a normal pawn's size as they land (they're ordinary
 *   pawns). "small": they stay small, and every board draws the pair small wherever they go.
 */
export const SAWYER_LOOKS: { readonly split: "morph" | "halves"; readonly settle: "grow" | "small" } = { split: "morph", settle: "grow" };

/**
 * Hollow's string of Christmas lights (packages/app/src/characters/lights.ts; Eric, Oct 11: random colors each game).
 * Looks only. Each battle his ten bulbs take a fresh order of these colors, the same on every screen of the battle
 * (from the battle's seed), never one color on two bulbs within three of each other along the wire (so no two bulbs
 * ever lit side by side match, as the countdown puts every third one out). Every place a bulb is drawn takes it: his
 * sprite and its moments, his whip at a king and its lashes, Lights out, the strip of bulbs by the boss bar.
 * Each color: `glass` (lit) and `shade` (the glass's shaded side, darker); a glint (near white) and the glow round a
 * lit bulb (the glass, see-through) are made from `glass`. Bright enough to read on his charcoal fur and on the
 * board's squares; purple and pink kept clear of his own violet. At least 3 colors.
 */
export const HOLLOW_LIGHTS: { readonly colours: readonly { readonly name: string; readonly glass: string; readonly shade: string }[] } = {
  colours: [
    { name: "red", glass: "#ff4a4a", shade: "#b3172c" },
    { name: "yellow", glass: "#ffe14a", shade: "#c79a0e" },
    { name: "blue", glass: "#4f8dff", shade: "#2248c4" },
    { name: "green", glass: "#4fe36c", shade: "#178f3a" },
    { name: "orange", glass: "#ff9433", shade: "#c2550c" },
    { name: "purple", glass: "#c477ff", shade: "#7a2fd1" },
    { name: "pink", glass: "#ff7dcf", shade: "#c22f8b" },
    { name: "cyan", glass: "#45ecef", shade: "#0f97a3" },
  ],
};

/**
 * Dash's stall skit (Eric, Nov 17: "once a game if you take more than 30 seconds to move… he smacks the shit out of the clock for 5
 * seconds… then at 30 s is when he fake plays… nahh jk bro and he moves his piece back"; docs/decisions/2026-11-17-dash-stall.md).
 * Once a battle, on a crowd move nobody has finished yet: the slam at slamSeconds of the move's clock (on a bank: Boss alone, a
 * Boss Battle party) or slamShare of the move's clock (a raid's or a group battle's move clock, 20 s: the director's call, Nov 17),
 * `slamMs` of hard clock slams; then his fake second move at fakeSeconds or fakeShare, held landMs + bragMs + jkMs + backMs (his
 * move lands, his brag, "Nahh, jk bro", it slides back). The move's clock stands still through both, for everyone (measured on
 * the move's own clock, the pauses left out); the board takes no move during the fake move's hold. Not on a move whose clock
 * can't reach the fake move with marginMs to spare. Until the fake move has come, it stays armed for a later move (the
 * director's call). `test`: ?power=stall's beats (ms of the move's clock).
 */
export const DASH_STALL = {
  slamSeconds: 20,
  fakeSeconds: 30,
  slamShare: 0.5,
  fakeShare: 0.75,
  slamMs: 5000,
  landMs: 450,
  bragMs: 2100,
  jkMs: 1600,
  backMs: 450,
  marginMs: 2000,
  test: { slamAt: 1500, fakeAt: 3500 },
} as const;

/**
 * Dash's "Hang on" (Eric, Nov 26: "instead of doing [the pop-off] again, he does this"; docs/decisions/2026-11-26-dash-hang-on.md),
 * on dashPopOff's second turn in place of the second pop-off. Presentation only ("whatever's easiest, so it doesn't actually mess
 * with the game"): your move is played and confirmed as ever, and while he thinks after it the screen shows (ms from its start):
 * "Hang on, one second." and his jump from his spot onto the board's middle, his clock with him (`jumpMs`; round 2, Eric: "he should
 * jump onto the middle of the board when he does it"); slow smacks of his clock from over his head, speeding up (`slowFrom` ms a
 * smack down to `slowTo`, to `slowMs` from the start), your piece slid back to its square at `backAt` and your clock ticking down (a
 * display only: nobody's clock runs while he thinks); "Time for cheetah speed!" and his fastest smacks of all (`hitMs` a smack:
 * under every other smack of his, Eric: "a ridiculous speed"), head thrown back with his mouth pointed up, `fastMs` long (round 2:
 * 3000 → 6000, Eric: "it felt sort of like it went too quick"), "Almost done, bro." `almostMs` into them; the wind-up on the clock's
 * front (`windMs`); "Sorry about that, bro. Here's your time back." with your clock counting back up to its real value (`countUpMs`,
 * in `sorryMs`); his zip back to his spot as your piece slides to its played square (`returnMs`); then his move. His thinking waits
 * for all of it and `tailMs` more (a late frame or a slow connection never cuts its end), solo and online alike (popOffMs;
 * hangOnTimeline in packages/chess/src/bosses/dash.ts). 15.6 s from your move to his (round 1: 12.6), and the margin. His size on the
 * board: `boardShare` of the board's height (never past the screen's edge).
 */
export const DASH_HANG_ON = {
  backAt: 450,
  jumpMs: 600,
  slowMs: 6200,
  slowFrom: 900,
  slowTo: 180,
  fastMs: 6000,
  almostMs: 4200,
  hitMs: 44,
  windMs: 900,
  sorryMs: 2000,
  countUpMs: 1200,
  returnMs: 500,
  tailMs: 300,
  boardShare: 0.5,
} as const;

/**
 * Dash's lying-down clock tap (Eric, Nov 17: "once per game he goes down laying down with his chess clock by your clock… and starts
 * tapping it"; a bored "hurry up", so only when you're slow: "it fired off like 5 seconds into the match even tho I played all my
 * moves instantly"): once a battle, from crowd move `fromMove`, as a move of yours runs `afterMs` of a bank's clock (Boss alone, a
 * party) or `afterShare` of a move clock (a raid, a group battle: 6 s of 20); timed with his stall skit's beats (stallPlan), never on
 * its move ("the bigger gag is reserved for another turn"). He lies by your clock until you move ("stay in the crawl position"),
 * `boredMs` after lying down still no move: his "not moving till you do" line; your move before he's down: his crawl still
 * finishes, his "just a joke" line, `jokeMs`, then up. Your clock keeps running as ever. His taps tick aloud for the first `tapMs`
 * after he's down, then go silent (he keeps tapping). Never with less than DASH_STALL.marginMs of the move's clock left after it.
 * Only the players still thinking see it: a player who already moved never does (their pick gets him up).
 * His size (Eric, Nov 26: "could we scale him up maybe like 3 times where he's actually hanging over the board a bit"): `lieScale`
 * times his old lying size (his standing figure's pixels), at most as big as reaches `overhang` of a square's height over the board's
 * edge (so never the whole of a square: "he'll never be covering an entire square"), and whole on the screen. Taps go through him.
 */
export const DASH_TAP = { fromMove: 3, afterMs: 10_000, afterShare: 0.3, boredMs: 20_000, jokeMs: 1800, tapMs: 3000, lieScale: 3, overhang: 0.8 } as const;

/**
 * The Hidden Boss's phase 2 (Eric, Oct 14; DECISIONS.md, "The Hidden Boss, phase 2"): four boards of Chess960 at once,
 * each from its own start position, against Stockfish (never Maia: it can't play Chess960). Solo only, on this device:
 * an admin's Boss alone (you on one board, bots on the other three) and a solo Crowd's boss final (the other finalists on
 * the other three; Oct 14). Not online yet: there phase 1 won is the crowd's victory.
 */
/**
 * The Hidden Boss's chatter (Eric, Oct 15: "he stopped saying voice lines after like 10 moves... he should be slowly,
 * as the game goes on, saying those lines about being teamed up on and getting more upset"): one line about every
 * `everyMs` of play, give or take `jitterMs`, in phase 1 (the whole of it, the bullet stretch too) and in phase 2 (while
 * any board is in play); `recluse-talk.ts`. By the clock, not by moves: moves come at very different speeds (a slow
 * think early in phase 1, a second each in its bullet stretch, one board left late in phase 2), and phase 2's old
 * every-8-of-his-moves went quiet for minutes once boards ended. A line is said only when no other line of his is up
 * and, in phase 1, on your own move (never over his moments, whose lines come first); due but blocked, it's tried again
 * `retryMs` later instead of waiting a whole interval. Stages by play time so far (`middleFromMs`, `lateFromMs`, per
 * phase): suspicious muttering, then accusations, then angry ranting. 30 s (half as often as before, Eric, Dec 6: "he says too many lines"): a line, read and gone (about 5 to 8 s),
 * then a quiet spell of about 22 to 25 s, so he keeps talking without drowning out his moments or the God King.
 * Phase 1 (about 3 to 6 minutes: six slow moves, then the bullet stretch): the middle from 1:15, the late from 3:00.
 * Phase 2 (about 2 to 5 minutes): the middle from 0:45, the late from 1:45. Estimates, to tune after playtests.
 */
export const RECLUSE_TALK = {
  everyMs: 30_000,
  jitterMs: 6_000,
  retryMs: 1_500,
  1: { middleFromMs: 75_000, lateFromMs: 180_000 },
  2: { middleFromMs: 45_000, lateFromMs: 105_000 },
} as const;

/**
 * The Hidden Boss's first form, the child (Eric, Nov 12-13; docs/decisions/2026-11-13-hidden-boss-child-form.md): no powers
 * (no "No help", no bullet clock; he never strikes, as his adult form), a kid's lines, and a brain that grows with the game.
 * - **His strength:** Maia, raw (his adult form's brain), at `startRating` for his first moves, `stepRating` more every
 *   `everyPlies` moves on the board (both sides' moves: Eric's "every 4 moves (all moves)"; 6 since Dec 13, Eric: "he grows up a
 *   little too quick… add 2 moves on average each to when he transforms to his next size"), up to `topRating` (Eric, Dec 14:
 *   "should top out at 2000"; Maia's top, 2500, the man's, until then). 1800 to 2000: seven steps of 30 (the last held at 2000),
 *   the last after 42 moves on the board (his 21st move), so he looks older at his 6th, 12th and 21st moves as before
 *   (docs/decisions/2026-12-14-hidden-boss-child-top.md; his 4th, 8th and 14th before Dec 13).
 * - **He grows:** `ages`, the Maia rating from which each drawing shows (`recluse-ages.ts`): about 9, 13, 20 (the black suit),
 *   then his adult look, the last at his top (a test checks), so the child at his strongest looks like the man you meet next.
 * - **Beaten** (by mate, or the admins' "Win this form"): his line, then he grows up into the man (`fallMs` in all), and a new
 *   match starts from the starting position against his adult form (today's phase 1), solo and online (RECLUSE_FORMS). A draw
 *   or a loss ends the fight, as his adult form's does.
 */
export const RECLUSE_CHILD = {
  startRating: 1800,
  stepRating: 30,
  everyPlies: 6,
  topRating: 2000,
  ages: [1800, 1860, 1920, 2000],
  /**
   * Beaten: his line first, then he grows up into the man at `growUpAt` ms into his fall (about 2.3 s), the fall `fallMs` in all.
   * 7.5 s since Nov 14 (was 4.2 s): the man answers the kid once he's grown, about 3.5 s in (Eric: "there was no conversation"),
   * and his longest answer types out by about 5.2 s and stays readable 2.3 s before the man's match starts (a test checks).
   */
  growUpAt: 1200,
  fallMs: 7500,
} as const;

/**
 * The Hidden Boss's forms, in the order his fight meets them (Eric, Nov 13: "it plays through till the end";
 * docs/decisions/2026-11-13-recluse-online-phase2.md). Each one beaten brings the next; the last beaten is his defeat.
 * `child`: his first form (RECLUSE_CHILD: no powers, his strength growing with the game; beaten, a new match against the man);
 * `adult`: his phase 1 (Bullet, No help, his chatter); `four`: his phase change and the four boards (RECLUSE_PHASE2).
 * Where he's fought (his room's fight: hiddenRoomSettings; the Crowd's boss final: modeSettings("crowd"); solo), `child` first here
 * starts his fight as the child (`recluseChildFirst`, the settings' `recluseChild`).
 */
export type RecluseForm = "child" | "adult" | "four";
// (The profile's match history stores a count, results.forms_beaten, read as a position in this list: reordering or dropping a
// form re-reads every stored row (drop the child, and an old 1 grays the man).)
export const RECLUSE_FORMS: readonly RecluseForm[] = ["child", "adult", "four"];
/** His fight starts as the child: his forms (RECLUSE_FORMS) begin with it. The settings' `recluseChild` where he's fought. */
export const recluseChildFirst = (forms: readonly RecluseForm[] = RECLUSE_FORMS): boolean => forms[0] === "child";
/** The form his fight meets after `form` (null: `form` is his last, or isn't in his fight). */
export function recluseNextForm(form: RecluseForm, forms: readonly RecluseForm[] = RECLUSE_FORMS): RecluseForm | null {
  const i = forms.indexOf(form);
  return i >= 0 ? (forms[i + 1] ?? null) : null;
}
/**
 * How many of his forms (RECLUSE_FORMS, met in order) a fight beat, for the profile's match history (Eric, Nov 13: "gray out the ones
 * you beat"; results.forms_beaten): all of them when it was won, else the forms that fell: those before the one it ended in, and that
 * one too when it had already fallen (`fell`: its fall, before his next form). Anything else (a number from a device) is held to what
 * a result can be: a fight not won beat at most all but his last.
 */
export function recluseFormsBeaten(won: boolean, form: RecluseForm | number, fell = false): number {
  const all = RECLUSE_FORMS.length;
  if (won) return all;
  const n = typeof form === "number" ? form : RECLUSE_FORMS.indexOf(form) + (fell ? 1 : 0);
  return Number.isFinite(n) ? Math.max(0, Math.min(all - 1, Math.round(n))) : 0;
}
/**
 * A result's count against him (recluseFormsBeaten) from where his fight ended, one rule for online (lobby.ts) and solo (App.tsx
 * soloResult): a raid against him only (else null); his four boards once his phase 2 began; else the form the boss is in, fallen once
 * its result is the crowd's (the child's fall before his adult form; the man's before the results where no phase 2 follows).
 */
export function recluseFormsAt(raid: boolean, boss: { id?: string; form?: RecluseForm; result?: string } | null | undefined, won: boolean, fourBoards: boolean): number | null {
  if (!raid || !boss || boss.id !== HIDDEN_ROOM.boss) return null;
  return fourBoards ? recluseFormsBeaten(won, "four") : recluseFormsBeaten(won, boss.form ?? "adult", boss.result === "crowd");
}

/**
 * The Hidden Boss's cutscene between his adult form and the cyborg (Nov 12; `components/RecluseCutscene.tsx`): after his fall,
 * before his phase change, solo and online (Nov 13). Eric: everything dims and a soft-edged spotlight shines on the board's middle; his ghost as a
 * child poofs into being above the board, drops and lands; then Eric's 12 lines (his rewrite, Dec 11), each its own text box by its speaker,
 * typed out, a line of two sentences typing the first, holding about a second, then the second; each box up long enough
 * to read ("err on the slow side"); after the last, the child fades. Times in ms.
 */
export const RECLUSE_CUTSCENE = {
  /** Everything dims and the spotlight comes up over this long. */
  dimMs: 1000,
  /** How dark the dimmed screen is outside the light (0 to 1). */
  dimAlpha: 0.86,
  /** The light's radius, a share of the board's width: fully lit inside `spotInner` of it, then a soft fade to the dark. */
  spot: 0.4,
  spotInner: 0.45,
  /** The child poofs in this long after the light is fully up. */
  poofAfterMs: 600,
  /** The first line this long after he has landed and straightened. */
  firstLineAfterMs: 600,
  /** Typing: a character every `typeMs` (the game's lines type at 28: slower here, to read along). */
  typeMs: 45,
  /** Between the two sentences of a line: the first typed, then this pause, then the second. */
  sentencePauseMs: 1000,
  /** Once typed, a box stays fully readable `readMs` plus `perCharMs` a character, at most `maxReadMs`, then fades. */
  readMs: 1700,
  perCharMs: 40,
  maxReadMs: 5500,
  /** A box's fade, and the quiet between it and the next box. */
  boxFadeMs: 260,
  gapMs: 400,
  /**
   * After the last box has gone, his phase change carries on from the scene this much later (Eric, Nov 14: his transformation,
   * the book at his feet opening, the man and the child still in the light).
   */
  endAfterMs: 400,
  /**
   * Online (claude/recluse-online-phase2): after his fall the server holds this long for the scene, telling everyone when it
   * starts (`recluseCutscene`), then his phase change starts for everyone at once. The scene's whole length (the app's
   * `recluseCutsceneTimeline().endAt`: a unit test keeps the two equal; change it with the lines or the times above).
   */
  holdMs: 60_175,
} as const;

/**
 * Moo & Moon's Full Moon cinematic (Eric, Nov 17: "the game pauses, he jumps down onto the center of the board, then the board
 * and everything above it like the boss bar, is replaced with a singular cinematic drawing of a field of grass with a starry
 * night and a giant moon… a super close up of moo and moon from a side profile angle staring up at the moon… their eyes start
 * turning white, then it goes back to the first scene and this is where he does the transformation, then the background fades
 * and then once it fades he hops back to his spot"; components/MooCinematic.tsx; docs/decisions/2026-11-17-moo-cinematic.md).
 * It plays at the start of his turn, while he thinks (no clock runs for the crowd), so its whole length is his Full Moon's
 * (MOO_BEATS.fullMoon in packages/chess/src/bosses/moo.ts adds the beats up, his transformation's own length among them: the
 * server and solo wait that long). Beats in order, ms:
 */
export const MOO_CINEMATIC = {
  /** He hops from his spot onto the board (his `move`: a crouch, the hop, the landing; at least its 710 ms). */
  hopMs: 720,
  /** The field fades in over the board and everything above it (a CSS fade). */
  fadeInMs: 500,
  /**
   * The field holds, him standing in it, before the cut to the close-up (Eric, Nov 19: "about 2 more seconds": 700 → 2700; Nov 20,
   * the moon coming down and bursting into light: "four seconds for that first part, or 5 seconds": 2700 → 5000).
   */
  fieldMs: 5000,
  /**
   * The moon rising (Eric, Nov 20: "the moon should start half hidden behind the horizon/grassy hill and then move upward into the sky
   * for a few seconds (same timing as is now), moon should never be in front of the background hill terrain"; it came down like a
   * meteor before that day's second change): the field's own moon, lifted, behind the field's hills, barn and grass (one picture,
   * characters/moo-field-layers.png: the sky without its moon, the front, the moon), from the field fading in to the
   * cut, `scale` times the field's and `y` art pixels below the field's moon, from `moonFrom` (its middle on the hill line, half
   * hidden) to `moonTo` (the field's own moon's place: the field after the close-up is the same picture), easing out as it rises (its
   * progress 1 − (1 − p) to the power `moonEase`).
   */
  moonFrom: { scale: 1, y: 57 },
  moonTo: { scale: 1, y: 0 },
  moonEase: 1.6,
  /**
   * Then the Hidden Boss's light (components/recluse-light.ts, Eric: "the same way the light looks there, because it looks perfect"):
   * the moon starts glowing `glowMs` before the cut, its rays radiate over the whole screen from `radiateMs` before it, the white
   * covers the whole screen from `whiteMs` before it, whole at the cut.
   */
  glowMs: 2600,
  radiateMs: 1500,
  whiteMs: 700,
  /**
   * The close-up comes in out of that light: whole white for `lightHoldMs`, then the light dies back into the moon's side (above
   * them, to the left) by `lightMs` into the close-up, its rays still falling on them. A wash of it on the two of them (`lit`, its
   * strength) eases from `from` to `to` as their eyes turn white (by `whitenAt` + 4 × `eyeStepMs`) and holds.
   */
  lightHoldMs: 120,
  lightMs: 3000,
  lit: { from: 1, to: 0.45 },
  /** The close-up of the two of them looking up at the moon, the cuts to it and back included (Eric, Nov 19: 2 s longer: 2200 → 4200). */
  closeMs: 4200,
  /** The cut to the close-up and back: a quick crossfade, each way, inside `closeMs`. */
  cutMs: 160,
  /**
   * Into the close-up, their eyes start turning white (`eyeStepMs` a step, four steps), then hold white and glowing. Eric, Nov 19: "it
   * should start with their eyes being like normal and then fade ... turning into the glowing ... right now it's just very quick":
   * normal for 1.2 s (was 0.9), then 4 steps of 0.55 s (was 0.22), glowing from 3.4 s to the cut back.
   */
  whitenAt: 1200,
  eyeStepMs: 550,
  /** (His transformation in the field: his `fullMoon` animation's own length, MOO_BEATS.fullMoon.transformMs.) */
  /** After the transformation, he stands powered up in the field a moment. */
  afterMs: 400,
  /** The field fades out (a CSS fade). */
  fadeOutMs: 500,
  /** He hops back to his spot (his powered `move`). */
  hopBackMs: 720,
  /**
   * His thinking lasts this much past the cinematic's end (fullMoonMs, solo and the server): a late first frame on a device or its
   * move arriving sooner than its thinking did never cuts the hop back (review of #776, #6). Inside his thinking: no player's time.
   */
  tailPadMs: 200,
  /**
   * Seen first with his thinking already under way (a reload or a late join: the round resent as the device rejoins), the cinematic
   * is skipped and he's drawn powered at once: started then, his move would cut it off (review of #776, #2). How soon after the
   * device rejoins a Full Moon counts as resent.
   */
  rejoinMs: 1500,
} as const;

/**
 * Birdie's train on a ride (packages/chess/src/bosses/birdie.ts, BIRDIE_BEATS.ride): `rideMs`, how long it takes to cross the board, from
 * one edge to past the other. The smash as its nose reaches the piece, the pieces stepping aside, his return and the result's hold all
 * follow it, solo and online. Eric, Nov 23: "His attack train move should slow the train a bit down when it moves across the board":
 * 1300 -> 1950, about 1.5x as long (docs/decisions/2026-11-23-birdie-cadence-warning.md). His ride's run (`trainLong` in
 * birdie-sounds.ts) is paced to it (its RIDE_PACE; a unit test keeps the two together).
 */
export const BIRDIE_RIDE = { rideMs: 1950 } as const;

/**
 * Birdie's warning sign on the marked piece (components/Birdie.tsx WarnSign, `.bd-sign`): how long one blink takes, ms, shown half of it
 * and hidden half, hard on and off with no fade. Eric, Nov 24: "it simply like blinks on and off ... it doesn't need to do a fade even.
 * It just blinks every like ... second or second and a half" (docs/decisions/2026-11-24-birdie-train-miss.md): 0.6 s on, 0.6 s off.
 */
export const BIRDIE_SIGN = { blinkMs: 1200 } as const;

/**
 * Birdie's fall (Eric, Nov 23: "A cinematic like Moo's Full Moon: it takes the same space on screen as Moo's, about 6 to 7 s long. A cut
 * to a close-up: he falls out of his spot on the board… he tumbles through the air like a bird falling from a great height… the
 * background is blurred, with wind and speed lines… a train track comes into view below, and his own train barrels toward him…
 * its headlights get brighter and brighter as it nears… It hits him, and he transforms"; components/BirdieFall.tsx;
 * docs/decisions/2026-11-23-birdie-fall.md). It plays at the start of his turn, while he thinks (no clock runs for the crowd), so its
 * whole length is his fall's (BIRDIE_BEATS.fall in packages/chess/src/bosses/birdie.ts adds the beats up: the server and solo wait that
 * long). Beats in order, ms:
 */
export const BIRDIE_CINEMATIC = {
  /** His `fall` where he stands: a happy hop up out of the train, then he drops out of the frame (his animation's own 830 ms). */
  dropMs: 840,
  /** The scene fades in over the board and everything above it, as Moo's field does (a CSS fade). */
  fadeInMs: 400,
  /** He free falls happily through the air (Eric, Nov 23), the sky streaking past (the drawing's `fall`, 600 ms a loop). */
  tumbleMs: 900,
  /**
   * His train comes up the track toward him (the drawing's `approach`, 390 ms a frame), its headlights brighter and brighter, to its last
   * frame (the hit, its `hit` cue at 3120 ms) and `hitHoldMs` of it; the light whole then.
   */
  approachMs: 3120,
  hitHoldMs: 200,
  /**
   * The headlights' light (the Hidden Boss's, components/recluse-light.ts, as Moo's moon's: Eric, "how we did the lights"): glowing from
   * `glowMs` before the hit, its rays over the whole screen from `radiateMs` before it, the white from `whiteMs` before it, whole at the
   * hit; held `lightHoldMs`, then dying back over `lightMs` as Armored Birdie stands in the steam.
   */
  glowMs: 2100,
  radiateMs: 1100,
  whiteMs: 450,
  lightHoldMs: 120,
  lightMs: 800,
  /** Armored Birdie's reveal (the drawing's `reveal`: the steam clearing off him, 1200 ms), then `holdMs` of him standing (`hold`). */
  revealMs: 1200,
  holdMs: 500,
  /** The scene fades out (a CSS fade); he's in his spot as Armored Birdie. */
  fadeOutMs: 400,
  /** His thinking lasts this much past the cutscene's end (as MOO_CINEMATIC.tailPadMs). */
  tailPadMs: 200,
  /** Seen first with his thinking already under way (a reload, a late join): skipped, drawn armored at once (MOO_CINEMATIC.rejoinMs). */
  rejoinMs: 1500,
} as const;

/**
 * His ultimate's music and its timing (Eric, Nov 23, via the music helper: "Birdie doesn't play his move right away. He basically times his
 * next move to the exact moment where ... the end of that little ... clip ... right when the train light kind of hits and then he
 * transforms"; docs/decisions/2026-11-23-birdie-ult-timing.md; public/music/README.md, "Birdie's theme and his ult's piece"). His fall's
 * moment starts as the crowd's move that filled his meter lands (after QUEEN SLAIN! if it took his queen: birdieLeadMs); from it, ms:
 * - `pieceAt`: his ult's piece (themes.json's `theme`, "the crossing") starts, the battle's theme fading into it (MUSIC_SWITCH): a beat
 *   after the moment starts, so a device starting it at once is never late for it.
 * - `introMs`: the piece's length to its drop (themes.json's `introSeconds`, 14.814813 s: a test keeps the two the same). The drop, his
 *   theme from its top, lands on the train's impact (the cutscene's last `approach` frame, its `hit` cue), so the impact is at
 *   pieceAt + introMs (BIRDIE_BEATS.fall.impactAt), and his cutscene starts that long before it (its fall in his spot, the fade-in, the
 *   tumble and the approach: BIRDIE_CINEMATIC). The impact, his transformation and his theme's first hit land together.
 * - `lineAt`: his line, as the piece's first whistle sounds (its `whistle` mark, 1.48 s in), long before the cutscene.
 * His reply waits for all of it (his thinking holds through the cutscene: birdieTurnMs), the crowd's clock stopped (it's his turn), the
 * same on every device, with or without the music. Once a battle (the fall is).
 * - `soloMoveLeadMs`: solo asks its engine for his reply only this long before his thinking's hold ends (a kept game holds his move
 *   once it's played, so a reload in his wait would skip to it): a reload until then carries the wait and the cutscene on.
 */
export const BIRDIE_ULT = { theme: "birdie-ult", pieceAt: 300, introMs: 14815, lineAt: 1780, soloMoveLeadMs: 2500 } as const;

/**
 * How often Birdie chirps (Eric, Nov 24: "I think he's doing a little too much chirping and the train noises. Let's really make it so he
 * can chirp at the start of the game, and I would say cap the chirping to, you know, maybe once every 5 of his moves at most";
 * docs/decisions/2026-11-24-birdie-train-miss.md; was [3, 4], Nov 23). His hello at the battle's start, then one chirp on his first move and
 * then this many of his moves apart, in turn (5: his 1st, 6th, 11th ...), counted by his move's number, so every device hears the same
 * moves. On such a move, one chirp: his move's own (a capture's trill, a check's teeoo, else the nod). The other moves: only the board's
 * own move sound. His train's whistles and horns only on his ride; his victory, defeat and fall unchanged (kits.ts, birdieCue).
 */
export const BIRDIE_SOUND_EVERY: readonly number[] = [5];

/** His strength's presets online (RECLUSE_ONLINE.strengths): `capped`, Eric's Dec 6 range, or `full`, his strength until then. */
export type RecluseStrength = "capped" | "full";

/**
 * His phase 2 online (Nov 13; docs/decisions/2026-11-13-recluse-online-phase2.md): the lobby server runs the four boards
 * (packages/server/src/bosses/recluse.ts). His moves come from the engine server alone, never a player's device and never a quick
 * move (Eric, Nov 13: "we can't have him breaking"; docs/decisions/2026-11-13-recluse-server-only.md). The bots' from the host's
 * device first (it chooses them, checked only for legality, as phase 1's bot picks: accepted, the delta review of #683, m3), the
 * engine server where no device answers, the server's own quick move where neither does; a person's fair-play numbers from fair
 * play's own instance of the engine server: so the engine server's queue holds his moves (the review of #683, M1). Phase 1's moves of
 * his that no device answered come from the engine server too (`serverWaitMs`, the tries: docs/decisions/2026-11-13-recluse-phase1-
 * pause.md).
 * - `changeMs`: his phase change's length on every screen, from its start to the boards (the app's PHASE_CHANGE.total: a test
 *   keeps the two within 300 ms); the clocks start `RECLUSE_PHASE2.change.countdownSeconds` after it.
 * - `groupNodes`: the engine server's search per group of moves (every legal move scored, at most 8 a search: its limit) for a bot's
 *   move no device played, a person's fair-play numbers and his phase 1 move no device answered. His own phase 2 moves search at his
 *   strength's `nodes` (below).
 * - `strength`: his strength in phase 2 online, a key of `strengths` (Eric, Dec 6: "I don't think it should play over like 3,000 no
 *   matter what ... around 2,500 to 2,750 strength should be his average in these matches, because the difficult part comes from the
 *   timer and losing hearts. But keep his current strength in the code as an option"; docs/decisions/2026-12-07-recluse-strength-cap.md).
 *   Each: the engine server's `nodes` per group of his moves, and his `windowCp`: he plays one of the moves within that many centipawns
 *   of the best (cpFromExpected of the engine server's numbers), at random; 0: the best alone; the best alone too in a decided
 *   position (the best at EXPECTED_DECIDED's bounds, where the curve can't tell moves apart); a mate in one always. `capped` (the
 *   default): about 2,650 on Stockfish's UCI_Elo scale (2,580 to 2,700 over two runs of 300 positions, reports/recluse-strength.md;
 *   as often a move losing over 10 points as Stockfish's own 2650), a sixth of the nodes, so his moves come about four times sooner.
 *   `full`: his strength until Dec 7 (about 3,300). Back to it: `strength: "full"`.
 * - `searchMs`: the most one try at a position may take on the engine server, all its groups together (then it's no answer, and
 *   tried again): a try's worst case, so a try never goes out while an earlier one could still be running (one lost on the way is
 *   tried again only past this, plus a margin).
 * - `botLoss`: a bot's move is one of those within this much of the best (expected score, 0 to 1), at random: a bot's strength,
 *   never his (his: `strength`).
 * - `askMs`: how long the host's device has to play a bot's move; then the engine server's (where it can't: the quick move).
 * - `pauseMs`: his move not in this long after it was asked: every board's clock pauses, and every board shows "He's thinking…",
 *   until it is. Measured on production (Eric's fight, Dec 6, at `full`): 0.4 to 3.9 s an answer, median about 2.1 s, four boards and
 *   the bots' searches sharing the engine server's one queue (three pauses, 0.1 to 0.9 s); `capped` searches a sixth of the nodes.
 * - `retryMs`, `retryMaxMs`: a search of his that came back empty is tried again after `retryMs`, then twice as long each time, at
 *   most `retryMaxMs` apart. One lost on the way: at once once the lobby knows it's no longer waiting for it (its object restarted:
 *   a deploy), else past `searchMs` plus 5 s.
 * - `serverWaitMs`: his move not in this long after it was asked: the fight ends with no result ("the Hidden Boss couldn't
 *   connect"); nothing counts for or against those who played its boards (everyone else's result stands). In phase 1 (his move no
 *   device answered in its window, asked of the engine server; `retryMs`, `retryMaxMs` and `searchMs` the same), counted from that
 *   ask: nothing counts for or against those fighting him then. His turn is the pause there: nobody's clock runs on it.
 * His searches are never refused for the engine server's day budget (ENGINE_DAILY_SEARCHES): they're bounded by the fights. Each
 * position is counted once on his own row ("<day>:recluse", the health view), whatever its tries. A long fight is about 150 of his
 * (four boards, about 40 moves each); each searches about a third of one re-check's nodes at `full`, a twentieth at `capped`.
 */
export const RECLUSE_ONLINE = {
  changeMs: 23_700,
  groupNodes: 120_000,
  strength: "capped" as RecluseStrength,
  strengths: {
    full: { nodes: 120_000, windowCp: 0 },
    capped: { nodes: 20_000, windowCp: 60 },
  } satisfies Record<RecluseStrength, { nodes: number; windowCp: number }>,
  botLoss: 0.06,
  askMs: 6000,
  pauseMs: 3000,
  retryMs: 1000,
  retryMaxMs: 8000,
  serverWaitMs: 60_000,
  searchMs: 15_000,
} as const;

export const RECLUSE_PHASE2 = {
  /** How many boards (all of them must be won to beat him). */
  boards: 4,
  /**
   * His strength (Stockfish's UCI_Elo, its own engine-calibrated scale, not a FIDE rating). Eric, Oct 14: about 2750 to
   * start ("at that very fast pace 2750 may be sufficient"; the roadmap's earlier figure was 3000). A starting value, to
   * tune once real players have tried him; the next step is the engine-against-engine sim at the real clock.
   */
  elo: 2750,
  /** His search per move: at most this many nodes, and never longer than `moveMs` (a phone stays responsive). */
  nodes: 250_000,
  /**
   * His most time for one move (ms): one engine serves the four boards in turn, so a phone keeps up. Short enough that
   * four boards on a slow phone never wait more than about 3 s for him; at a phone's speed it caps his search below
   * `nodes`, so his strength there is less than the number says (an estimate, not yet measured on a real phone).
   */
  moveMs: 900,
  /**
   * Each player's bank on each board (s), no increment, nothing adds time; out of time loses that board (Eric, Nov 16: 10 minutes,
   * was 2:00). His own moves take no time from it (he has no clock, as in phase 1).
   */
  bankSeconds: 600,
  /**
   * Each player's hearts (Eric, Nov 16: "everyone actually needs their own"; "Let's just call it 8", a column of 8 at each board's
   * right; he also said 10: one number here). A move that takes longer than `slowMoveSeconds` (what players are told) has one of
   * that player's hearts cut as it turns slow, judged with `slowAllowMs` more for lag, never shown or said (the server's clock
   * online: a move slow at 6.5 s from when the board became theirs). After the cut they may take as long as they need on that move
   * (their clock runs; nothing is played for them). The last heart cut, their board is lost; the others play on.
   */
  slowMoveSeconds: 5,
  slowAllowMs: 1500,
  hearts: 8,
  /**
   * A heart cut on screen (ms from the cut, Eric, Nov 16): his blade drawn back, slow (`windMs`), then a fast follow-through across
   * the heart, its halves sliding apart and fading (`ms` in all; the sound's swish at `windMs`: recluse-sounds.ts SLASH_CUT_S). No
   * flash (Eric: photosensitivity). A board whose last heart it was then fades to grey over `greyMs`, "TOO SLOW" over it.
   */
  slash: { windMs: 520, ms: 1400, greyMs: 2600 },
  /**
   * The bots on the other boards (Boss alone's, or a solo Crowd's finalists beside you): Stockfish at this strength, this
   * many nodes, within `botMoveMs`.
   */
  botElo: 2200,
  botNodes: 100_000,
  /** A bot's thinking per move (ms, its own clock running): a random time in this range, as a bullet player's. */
  botMoveMs: [900, 2600] as readonly [number, number],
  /**
   * Now and then (this share of its moves) a bot thinks longer, `botSlowMs` (past `slowMoveSeconds` and its allowance), and loses a
   * heart as you would: a few a board, all of them hardly ever (Nov 16: at 5% a 40-move board loses about 2, a 60-move one 3; all 8
   * about 1 in 1,400 and 1 in 100).
   */
  botSlowChance: 0.05,
  botSlowMs: [7000, 9000] as readonly [number, number],
  /** Once every board is decided: how long his reaction holds the boards before the result screen (ms). */
  endMs: 3200,
  /**
   * The phase change's pace (Eric, Oct 17, after playing it: "everything's perfect, but it happens way too fast"): about
   * 10 s more from the mate to the split, the animations themselves unchanged, then a countdown before the clocks
   * (packages/app/src/recluse-phase2.ts, PHASE_CHANGE; docs/decisions/2026-10-17-phase-change-pace.md).
   */
  change: {
    /**
     * His transformation (Eric, Nov 14; docs/decisions/2026-11-14-recluse-transformation.md). The phase change starts as the book at
     * his feet opens, 400 ms after his cutscene's last box is gone; the transformation theme's intro starts `musicAtMs` into it (so a
     * device a moment late to the phase change still plays the whole intro, its drop on the split), and every beat here is ms from
     * the intro's start (`introMs` after it, the music's drop, the board cracks): the light takes him on the music's slam (`burstAt`: his eyes go white) and lifts him on its build (`riseAt`, for
     * `riseMs`); it grows, shoots up off the screen (`shootAt`), radiates in every direction (`radiateAt`), whites out the screen
     * (`whiteAt` to `whiteFull`; unseen, his final form), holds, and dies back into the center (`downAt` to `revealAt`), his face
     * showing; his first line (`line1At`); he leaps on the music's breath, a second before
     * the drop (`leapMs` of hang time), and lands as the board cracks; his second line `line2AfterMs` after the crack.
     * `introMs` is `recluse-phase3`'s introSeconds (public/music/themes.json; a test keeps them equal).
     */
    transform: {
      musicAtMs: 300,
      introMs: 17_435,
      burstAt: 2640,
      riseAt: 3040,
      riseMs: 1900,
      shootAt: 5600,
      radiateAt: 6300,
      whiteAt: 7300,
      whiteFull: 8000,
      downAt: 8700,
      revealAt: 10_000,
      line1At: 10_600,
      leapMs: 1000,
      line2AfterMs: 800,
    },
    /**
     * How his chant's lines type and hold (Eric, Nov 13: the cutscene mockup's pace, its RECLUSE_CUTSCENE numbers; "err slow"):
     * a character every `typeMs`, `sentencePauseMs` between a line's two sentences, then fully readable `readMs` plus
     * `perCharMs` a character (at most `maxReadMs`), its fade `fadeMs`. Their times: `transform`'s `line1At` and `line2AfterMs`.
     * The first line types faster (`firstTypeMs` a character, Nov 14 review): the music fixes its window (the reveal to the leap),
     * and its box stays up through the crouch until he leaps, so it's readable whole about 2.8 s.
     */
    chantLines: { typeMs: 45, firstTypeMs: 30, sentencePauseMs: 1000, readMs: 1700, perCharMs: 40, maxReadMs: 5500, fadeMs: 260 },
    /** The boards split and set: a big 5, 4, 3, 2, 1 on every board before phase 2's clocks run (s). */
    countdownSeconds: 5,
    /** Beaten where his phase change follows: the board holds this long while he collapses (ms; solo and online). */
    fallMs: 1800,
  },
};

/**
 * The Hidden Boss's measuring stick (Eric, Dec 13: "We should put somewhere in a database like the amount of challenges and record it
 * so that we can make adjustments. Like we should see the average ELO of the players challenging it, how far they get, who wins";
 * packages/server/src/recluse-stats.ts; docs/decisions/2026-12-14-recluse-stats.md). Each online fight against him is one row
 * (`recluse_fights`), the people in it with their ratings at its start beside it (`recluse_fighters`); the admins' page (/admin/ops,
 * "The Hidden Boss's fights") adds them up by rating band, one table for each of his strength settings in force.
 * - `days`: the window the page adds up, by default (its `?fights=N` asks for N days, 1 to `maxDays`).
 * - `bands`: the rating bands' lower edges, rising. A fight's band is its team's average rating at the start (the people with a
 *   rating; bots and people with none left out); under the first edge, "Under …"; no one rated, "No rating".
 * - `latest`: how many of the window's latest fights the page lists, test fights included (marked).
 */
export const RECLUSE_STATS = {
  days: 30,
  maxDays: 365,
  bands: [1000, 1200, 1400, 1600, 1800, 2000] as readonly number[],
  latest: 10,
} as const;

/** BOSS_POWERS.ultQuiet's shape: the quiet around an ultimate (a test, or a tuner, sets its own). */
export interface UltQuietSettings {
  on: boolean;
  before: number;
  after: number;
  floorWide: boolean;
}

/** BOSS_POWERS with room for other numbers (tests, and the switch turned off). */
export type BossPowerSettings = {
  -readonly [K in keyof typeof BOSS_POWERS]: (typeof BOSS_POWERS)[K] extends boolean ? boolean : (typeof BOSS_POWERS)[K] extends number ? number : (typeof BOSS_POWERS)[K];
};

/**
 * A boss's fighting-game banners over the board: each power's (the rage warning, his passive, his ultimate), QUEEN
 * SLAIN! and QUEEN DOWN!, "START!", and the Hidden Boss's "PHASE 2" and "5 SECONDS!". Each slides in, holds and slides
 * off by its end (styles.css times the band's exit from it). Eric, Oct 15: every banner a second longer (2.5 s); Oct 16,
 * a boss's a second shorter again: "when the bosses ult they are ulting while the banner is still up, same thing for
 * Toy Blocks... Do 1 second less" (docs/decisions/2026-10-16-banner-timing.md). Oct 24: BANNER_PLUS_MS on top of
 * every one (below), each a boss's banner's whole length (bossBannerMs), and what comes after it that much later.
 */
export const BOSS_BANNER = {
  /** How long one showed before Oct 24's extra (ms): what the beats inside a power's moment are counted from. */
  ms: 1500,
  /** "PHASE 2", as the Hidden Boss's phase change ends (its clocks start after it; the extra on top). */
  phase2Ms: 1400,
} as const;

/**
 * The extra time on every full-width banner over the board, in every mode (ms). Eric, Oct 24, on his phone: "we need
 * the banners to appear… at least… 3/4 of a second longer, or 1/2 a second even, just to start… across the entire
 * board… the large banners… when the boss ults, when your queen is down, for any mode, those things should be more
 * consistent, because it's just so fast." Every beat that comes after a banner comes this much later too, so nothing
 * plays under a longer banner (the Oct 15 trap: docs/decisions/2026-10-24-banner-and-speech-time.md). A tester's
 * `?bannerplus=` (seconds) sets it for a page's games on the device (the app's test-switches.ts); online the server
 * and every screen use this default.
 */
export const BANNER_PLUS_MS = 750;
let bannerPlusFrom: () => number | null = () => null;
/** The extra time on every banner now (ms): BANNER_PLUS_MS, or a tester's `?bannerplus=` for a game on the device. */
export const bannerPlusMs = (): number => bannerPlusFrom() ?? BANNER_PLUS_MS;
/** Where a page's own extra comes from (the app's `?bannerplus=`; null: the default). The server never sets one. */
export function setBannerPlusSource(from: () => number | null): void {
  bannerPlusFrom = from;
}
/**
 * How long every boss's banner shows (ms), each power's and QUEEN SLAIN!, QUEEN DOWN!, "START!", BULLET!, "5 SECONDS!":
 * the same length for all (Eric, Oct 24: "more consistent"), BOSS_BANNER.ms and the extra. One that ended sooner for its
 * power (Leapfrog's, 0.72 s) is brought up to it, and its power waits for it.
 */
export const bossBannerMs = (): number => BOSS_BANNER.ms + bannerPlusMs();
/**
 * How long a pre-game vote's result shows before the next vote or the match (ms): `voteResultSeconds` (the walk to the
 * winner, then its banner) and the banners' extra (Oct 24), Crowd and Squads, solo and online.
 */
export const voteResultMs = (s: { voteResultSeconds: number }): number => s.voteResultSeconds * 1000 + bannerPlusMs();
/**
 * Online, a pre-game vote closes this long (ms) after the last vote it waits for (everyone here, and each bot at its own moment), if
 * that's before its time is up (Dec 22): long enough for the last pawn to reach its spot (0.7 s).
 */
export const VOTE_CLOSE_MS = 1000;

/**
 * How long every speech line stays up, and how lines take turns (Eric, Oct 10: Ginger's line came and went at once).
 * The rule for every boss's lines and the God King's, in one place (packages/app/src/speech.tsx): a line types out
 * (`typeMs` a character), then stays fully readable for `readMs` plus `perCharMs` a character, and `longExtraMs` more
 * for a line longer than `longChars` (about one row of the bar's bubble on a 390 px phone), at most `maxReadMs`, then
 * fades (`fadeMs`). Once a line has started, nothing takes it off before it has typed out and been fully readable for
 * `minReadMs`: a critical line that comes sooner waits for that, then cuts in; any other waits its turn, highest
 * priority first, and is dropped if it can't start within `waitMs` of being said (it would be stale by then).
 * Eric, Oct 10: "a few seconds… two, three, four, not that long". Oct 24 (Babur's thinking line, cut off by his hoops'
 * line a quarter of a second in): "same with the text bubbles when the boss talks… I couldn't even see what the heck he
 * was saying… because it was so fast. And it shouldn't linger forever… they need to be like a second longer if they're
 * like two rows or more than a certain number of words, and then even… sit out a little bit longer." A short line now
 * rests about 3 s once typed, a two-row one (50 characters) about 5.5 s, none over 6.5 s.
 */
/**
 * The result screen's conversation after a Last Stand (Eric, Nov 8): the boss says its line above him, and once it has typed out
 * it stays `bossHoldMs` more and fades; then the God King answers above him. Never both together.
 */
export const RESULT_TALK = {
  bossHoldMs: 1200,
  /** If the boss says nothing, the God King speaks after this long (ms from the result). */
  kingAfterMs: 3000,
} as const;

export const SPEECH = {
  typeMs: 28,
  readMs: 2700,
  perCharMs: 35,
  longChars: 30,
  longExtraMs: 1000,
  maxReadMs: 6500,
  minReadMs: 1500,
  fadeMs: 260,
  waitMs: 5000,
} as const;

/**
 * The tutorials (Eric, Dec 23; docs/areas/tutorial.md; packages/app/src/tutorial/): five parts, one narrator, one light, one skip. While
 * `live` is false only admins see them (`/?tutorial=<part>`), until Eric has played them all.
 */
export const TUTORIAL = {
  live: false,
  /**
   * Accounts made from this moment on (ms) are taken in by themselves, once: into the first part on home, once the walkthrough closes, and into the
   * tower's as they first walk into it. Null: none are, except on test servers. Set to the go-live time on the day `live` turns true.
   */
  newFrom: null as number | null,
  /** The parts in their order: 1 to 4 follow on from each other, the last starts the first time an account walks into the Battle Tower. */
  parts: ["crowd", "duel", "boss", "squads", "tower"],
  /** The least time a part takes to play (s): the server never counts one as finished sooner after its start (server tutorial.ts). */
  minPlaySec: 20,
  /**
   * How long the narrator says the first part takes. Measured Dec 30 from the beam to its end card, reading 220 words a minute and tapping 0.7 s
   * after each line: 297 s on a phone, 295 s on a computer. Measure it again when its script changes.
   */
  firstMinutes: 5,
  /**
   * Each part finished gives a free crate that opens right away (Eric, Dec 27; core tutorial-crate.ts), and the walk through the locker comes
   * after the first. False: no crates, and the walk comes after the Welcome Chest.
   */
  crates: true as boolean,
  /**
   * A finished part waits this long at most for the server to have the finish, and then for its crate's code (ms). No answer in time: its end card
   * comes up, and the crate (or the Welcome Chest) waits on the list.
   */
  cardWaitMs: 2_500,
  /** The narrator's one type speed (ms a letter). */
  typeMs: 26,
  /** The music under a tutorial, as a share of its normal level, so the narrator is clearly heard over it (about 8 dB over the tower's theme). */
  musicDip: 0.5,
  /** A new account's first tutorial waits this long at most to hear whether a friend's invite is waiting. */
  inviteWaitMs: 3_000,
  /** A new account's home stays dark this long at most for the first part's code (not counting a card over the dark): then home shows, with the walkthrough. */
  firstWaitMs: 8_000,
  /** The skip-ahead transition: the dark comes in, holds while the scene is set, and goes (ms each way). */
  skipAheadMs: 420,
  /** The light's glide from one thing to the next (ms). */
  glideMs: 280,
} as const;
export type TutorialPartId = (typeof TUTORIAL)["parts"][number];

/**
 * The Welcome Chest, for finishing every tutorial part (Eric, Dec 23: "basically one of every different random thing, except for a rider";
 * core welcome-chest.ts): one item for each slot, never a ride, that has at least `minItems` to draw from (so it's always random).
 */
export const WELCOME_CHEST = {
  minItems: 3,
  /**
   * Items the chest never gives (`[]`: none, each at its usual odds). The Christmas Tree Tee is the only Common skin, so about 3 of 4 accounts
   * would get the same holiday shirt all year round. Without it every chest gives an Epic skin, as the other six are all Epic.
   */
  leaveOut: ["tree-tee"] as readonly string[],
  /** One of its items is always Legendary or Mythic (Eric, Dec 26). False: each slot rolls its usual odds alone. */
  sureItem: true as boolean,
  /** It holds a random champion too, never tradeable, from the Welcome Champion Capsule's list (Eric, Dec 26). False: items only. */
  champion: true as boolean,
} as const;

/**
 * Power tips (packages/app/src/power-tips.ts): the first time you see a boss's power, he and the God King trade a line or two
 * explaining it. Eric, Nov 24: "it says it once always the first time, but then maybe it comes up again in a game or two, and then
 * maybe in like 5 or 6 games, and then after that just every like 5 games against that boss, so you don't really see it too often.
 * But we can keep that pattern strict for all the bosses ... just like one number." Counted per account on this device: the battles
 * in which that power was seen (a battle counts once, as the power first comes). The tip plays in a battle whose count is in `at`,
 * then every `every` battles after the last of them (1, 3, 8, then 13, 18, ...). Once a battle at most.
 */
export const POWER_TIPS = {
  at: [1, 3, 8],
  every: 5,
  /** The next line of the exchange starts this long after the one before has typed out (ms): the God King answers. */
  replyMs: 700,
} as const;

/**
 * The bosses' banter on a Battle Tower floor of several (packages/app/src/tower-banter.ts; Eric, Nov 21: "they talk amongst each other a
 * bit"): one says a line to another, who answers. Only on your own turn, with nobody else talking and time to spare. The first exchange
 * comes as the floor's play starts, then one every `everyMoves` of your moves, give or take `jitterMoves`, at most `perFloor` a floor.
 */
export const TOWER_BANTER_PACE = {
  everyMoves: 9,
  jitterMoves: 3,
  perFloor: 4,
  /** Your turn has been on this long before one starts (ms). */
  settleMs: 1500,
  /** The answer comes this long after the first line is gone (ms), and is dropped if it hasn't had a quiet moment within `answerWithinMs`. */
  beatMs: 600,
  answerWithinMs: 15_000,
  /** An exchange starts only if it ends with at least this much of your turn's clock left (ms); the clock ticks from 10 s. */
  clockLeftMs: 10_000,
  /**
   * The words a box holds on the narrowest phone (360 px, a floor of three): `rows` rows of `chars` characters. A longer line is said in
   * two boxes on a phone, a sentence or more in each (bossVoice.sayPaced).
   */
  page: { rows: 3, chars: 15 },
  /** Its typing and reading time (paced-line.ts LinePace): `sentencePauseMs` is how long the first box stays once typed. */
  pace: { typeMs: 28, sentencePauseMs: 1500, readMs: 2700, perCharMs: 35, maxReadMs: 5000, fadeMs: 260 },
} as const;

/**
 * The God King's chatter (packages/app/src/godKing.ts). Eric, Oct 9, 2026: he talked too much. Critical moments always
 * speak (a new danger to your queen or king, a mate threat, a queen taken either way, his own strikes and moves, his
 * Last Stand, a boss's power); everything else is paced by these numbers.
 */
export const KING_SPEECH = {
  /** The least time between two lines that aren't critical (ms). */
  quietMs: 8000,
  /** Small talk (idle, the tap-me nudge, winning or losing) rests this many crowd moves after any line… */
  restMoves: 8,
  /** …then its chance grows by this much with each quiet move. */
  perQuietMove: 0.1,
  /** A remark on a move (a brilliant, good or bad move, a capture, a check given, the boss's slip) waits this many crowd moves after the last remark. */
  remarkGapMoves: 6,
  /**
   * His praise of a good move ("Masterful! Even I'd play that.": greatMove, goodMove) never comes in a game's first this many
   * moves: the move's number in the game (the FEN's), so the crowd's own first ten from the start (Eric, Nov 2: "The king should not
   * be saying that on the first move of the game … let's just make it the first 10 moves of the game").
   */
  praiseFromMove: 11,
  /** How likely each remark and each piece of small talk is to be said, when it may be (critical cues always speak). */
  chance: {
    greatMove: 0.3,
    goodMove: 0.08,
    badMove: 0.35,
    crowdCapture: 0.2,
    crowdCheck: 0.25,
    bossCapture: 0.2,
    bossBlunder: 0.5,
    staggered: 0.5,
    idle: 0,
    nudge: 0.1,
    winning: 0.1,
    losing: 0.1,
    spent: 1,
  } as Record<string, number>,
  /**
   * The champion reacting on your turn (Eric, Dec 23): his answers to a boss's powers and his cheering as you get closer to a win
   * (champion-reacts.ts). He talked too much once (Oct 9), so few of either.
   */
  react: {
    /** At most this many with words a battle, and this many gestures (but a power's first use and an ultimate are always answered)… */
    linesMax: 10,
    gesturesMax: 10,
    /** …no line sooner than this many crowd moves after the last reaction. */
    gapMoves: 3,
    /** Any two reactions are at least this far apart (ms): on two boards, both boards' may come due at once. */
    apartMs: 6000,
    /** A power he has answered this battle is answered again this often, and that often with words. */
    repeatChance: 0.5,
    repeatWords: 0.35,
    /** The beat after the boss's words end, and how long into your turn he may still react (ms). */
    afterMs: 500,
    waitMs: 10_000,
    /** Never with less than this left on your clock (ms). */
    clockMs: 10_000,
    /** An answer about your clock waits this many of your moves for one with the time (Time Scramble's five have 3 s each). */
    rushedWaitMoves: 6,
    /** Cheering: a move this close to the best (points) is a good one, so many running are a run, and so many runs a battle are cheered. */
    goodLoss: 4,
    streak: 4,
    streaksMax: 2,
    /** None while your chances are under this. */
    cheerFrom: 0.55,
    /** You won a piece (this many points at once) and lead by `aheadLead`; his army is down to `thinLeft` or `nearlyLeft`, you ahead by its lead. */
    wonPiece: 3,
    aheadLead: 2,
    thinLeft: 13,
    thinLead: 5,
    nearlyLeft: 6,
    nearlyLead: 8,
    /** The last step comes again after this many moves. */
    nearlyAgainMoves: 8,
  },
} as const;

/**
 * Solo's difficulty:
 * - `elo`: Elo on top of the boss's usual strength (yours), capped at what the engine plays (its powers' own brains
 *   read that strength).
 * - `maia`: in Boss alone, the rating Maia picks the boss's moves at, whatever your rating (a human's rating, Maia's
 *   scale). Eric, Oct 18: Hardest was "way too easy"; the strength's Maia curve, tuned against bots, put every
 *   difficulty at or near Maia's floor (600) for a 1580 player, and it gave up its queen. The harder of two ladders
 *   offered ("better they are a bit harder rn"); a too easy / too hard button on the results screen will tune it.
 * - `draw`: Very easy draws Maia's moves looser, as the tower's first floor does (BATTLE_TOWER.carelessDraw), and never gives its queen
 *   or rook for nothing (difficultyDraw). Eric, Dec 23: "it's got to be like stupid easy".
 * - `was`: the Maia ratings a difficulty had before. A stored win names its difficulty only by that rating (server boss-marks.ts), so a
 *   rating that changes goes on this list, or the old wins lose their difficulty.
 */
export const BOSS_DIFFICULTY = [
  { id: "very-easy", label: "Very easy", elo: -800, maia: 600, was: [700], draw: { temperature: 2.5, topP: 1, noGift: true } },
  { id: "easy", label: "Easy", elo: -300, maia: 1150 },
  { id: "normal", label: "Medium", elo: 0, maia: 1600 },
  { id: "hard", label: "Hard", elo: 250, maia: 2050 },
  { id: "hardest", label: "Very hard", elo: 500, maia: 2500 },
] as const;
export type BossDifficultyId = (typeof BOSS_DIFFICULTY)[number]["id"];
/** The difficulty of whoever has never picked one (Eric, Dec 23; Medium before). */
export const FIRST_DIFFICULTY: BossDifficultyId = "very-easy";

/**
 * The level a boss's bar shows, "LVL 50" (Eric, Oct 23: "really just the Maia or Stockfish level converted to a range up to
 * level 100"; "randomly pick between say 40 and 60 even if it really means 1400 Elo... this way it feels unique";
 * docs/decisions/2026-10-23-boss-bar.md): its rating (bossRatingShown) divided by `divisor`, plus a random offset of up to
 * `spread` either way drawn once from the battle's seed (the same on every screen and after a reload), from 1 to `max` (100 is
 * Fischer's: the Hidden Boss's bar says "LVL ???"). The level follows the boss's strength while it changes for a time, by
 * the same divisor: `weakDrop` Elo less for a move the King's strike weakens, the engine's top (ENGINE_MAX_ELO) for the
 * Full Moon's moves and the showdown's follow-up (bossLevelNow).
 */
export const BOSS_LEVEL = { divisor: 28, spread: 10, max: 99, weakDrop: 700 } as const;

/**
 * How a boss picks its moves (DECISIONS.md: "A human-like boss: Maia-3 for Ginger", Oct 11; "Every boss on Maia",
 * Oct 12):
 * - `stockfish`: Stockfish at the boss's UCI_Elo with the blunder guard (bossMaxLoss, bossMaxLogitLoss), as always.
 * - `maia-raw`: Maia-3's own move, drawn mildly from its probabilities (temperature, topP below), no guard: a human's
 *   strength, a human's mistakes. Every boss's brain (Eric, Oct 12).
 * - `maia-light`, `maia-full`, `maia-strict`: Maia's move unless it gives away more than the guard allows against the
 *   boss's own top-8 Stockfish search (no extra engine work): then Maia's next likely move that passes, else
 *   Stockfish's best. The bridge band plays the light guard, then the strict one.
 */
export type BossBrain = "stockfish" | "maia-raw" | "maia-light" | "maia-full" | "maia-strict";
export const BOSS_BRAINS: readonly BossBrain[] = ["stockfish", "maia-raw", "maia-light", "maia-full", "maia-strict"];

export interface BrainGuard {
  maxLoss: number;
  maxLogitLoss: number;
}

export const BOSS_BRAIN = {
  /**
   * Every boss's brain (Eric, Oct 12: every boss on Maia, no guard; "Maia's mistakes are human ones", the boss's edge
   * comes from its powers). The guards' settings stay below, for the bridge band and the admins' Brain picker.
   */
  brain: "maia-raw" as BossBrain,
  /** A boss on another brain than `brain` (by BOSS_ROSTER id): none. */
  byBoss: {} as Readonly<Record<string, BossBrain>>,
  /**
   * A boss whose brain is fixed (by BOSS_ROSTER id), whatever the player's rating, the difficulty, the crowd or an admin's
   * Brain picker: that brain at Maia's top rating (maiaRating's last point, 2500), no guard and no Stockfish share; its
   * strength is fixed too, at the level Maia reaches it (2650; bossStrength). The Hidden Boss's phase 1 (Eric, Oct 14:
   * Maia at its strongest, "so it feels like an aggressive human playing").
   */
  fixed: { recluse: "maia-raw" } as Readonly<Record<string, BossBrain>>,
  /**
   * The Maia brain for players too, not only admins: the one value that switches it on. On since Oct 14, 2026 (Eric:
   * "flip it"), after the Maia box's source was published on the site under the AGPL (DECISIONS.md, "The Maia box's
   * source on the site"). Off, players would meet Stockfish and never download Maia; admins meet Maia either way.
   */
  forPlayers: true,
  /**
   * Maia's rating for a boss's level (its strength, plus crowdMargin for a crowd), on straight lines between these
   * points: below the first along the first line, down to maiaRatingMin; above the last held there (Maia's ceiling).
   * Calibrated against bot crowds and lone bots in plain chess (reports/maia-calibration.md; DECISIONS.md, "Maia bosses
   * harder"): the boss clearly favored, the crowd or the lone player scoring about 0.30 before the powers and the God
   * King (Eric, Oct 12: "people read 'boss' and assume it's a challenge").
   */
  maiaRating: [
    [1800, 600],
    [2000, 850],
    [2250, 1100],
    [2400, 2000],
    [2650, 2500],
  ] as readonly (readonly [number, number])[],
  maiaRatingMin: 600,
  /**
   * A crowd voting together plays above its average member (Eric, Oct 11): in a battle where more than one picks the
   * crowd's moves (a raid, the Crowd's boss battle; not Boss alone), the boss's level is this much above its strength.
   * Measured: a lone bot needed a Maia about this much weaker than a crowd of its rating (reports/maia-calibration.md).
   */
  crowdMargin: 400,
  /**
   * The bridge band (Eric, Oct 11), so the boss's strength never jumps on its way to Stockfish:
   * - the guard follows the level (where Maia with no guard can't hold a crowd any more, Eric, Oct 12: start the bridge
   *   earlier rather than lose the challenge): the light guard from bridgeFrom, the strict one from bridgeStrictFrom;
   * - Stockfish's share of the moves follows the strength: from none at bridgeShareFrom to bridgeStockfishShare just
   *   under stockfishFrom, so the boss arrives at today's Stockfish boss there.
   */
  bridgeFrom: 2400,
  bridgeStrictFrom: 2800,
  bridgeShareFrom: 2500,
  bridgeStockfishShare: 1,
  /** From this strength on the boss is always Stockfish, as before (Maia's humans stop well short of it). */
  stockfishFrom: 2800,
  /** Maia's own draw from its probabilities: a little sharper than a human's (temperature), and none of the rarest moves (topP). */
  temperature: 0.8,
  topP: 0.9,
  /** The guarded brains try Maia's likeliest moves in turn: at most this many, each at least this probable. */
  candidates: 5,
  minP: 0.03,
  /** Light guard: never a move giving away more than this against Stockfish's best. */
  light: { maxLoss: 25, maxLogitLoss: 2 } as BrainGuard,
  /** Full guard: today's blunder guard (bossMaxLoss, bossMaxLogitLoss). */
  full: { maxLoss: 10, maxLogitLoss: 1 } as BrainGuard,
  /** Strict guard: only about 4 points (the bridge band's top). */
  strict: { maxLoss: 4, maxLogitLoss: 0.5 } as BrainGuard,
  /** Maia's answer is waited for this long at most (from the request, made alongside the top-8 search); then Stockfish. */
  timeoutMs: 1500,
  /** The model's load gives up after this long (the boss plays Stockfish meanwhile). */
  loadTimeoutMs: 60_000,
  /**
   * A solo boss battle on Maia waits for it, at most this long, before its intro: the loading step ("Loading the
   * boss…", the download's bar, then "Starting…"), with this device's Stockfish paused so Maia loads alone (Eric's
   * iPhone, Oct 14: Maia failed to load beside it). Then the battle begins whatever happened: not ready yet, the boss
   * plays Stockfish until it is, as before. 20 s: a first download takes a few seconds on Wi-Fi and the start a second
   * or two (Eric: "People can deal with it if they need to wait 5 or 10 seconds"); a slow connection gives up rather
   * than keep a player waiting. Online nothing waits (other players can't wait on one device).
   */
  loadGateMs: 20_000,
  /**
   * After the loading step, this device's Stockfish must answer again within this long; if it doesn't (short of
   * memory beside Maia), Maia is closed and Stockfish started once more: the battle needs Stockfish, not Maia.
   */
  stockfishBackMs: 15_000,
  /**
   * Maia's download, rounded, for the players' words (the loading step's note, the FAQ): its three files unpacked,
   * the model 25.2 MB, onnxruntime's WebAssembly 14.2 MB and the worker 0.1 MB (packages/app/test/maia-gate.test.ts
   * checks it against the files). Over the network it's less (the WebAssembly comes compressed), never more.
   */
  downloadMb: 40,
  /** Candidates Maia lists per move. */
  multipv: 8,
};
export type BossBrainSettings = typeof BOSS_BRAIN;

/**
 * The easy stand-in: a battle meant for Maia at `upTo` or under, while Maia isn't there (loading, failed, too slow, a device that can't
 * run it). Stockfish's own strength stops at 1320 with no blunders, so nobody at 600 or 800 beat the tower's floor 1 against it (0 of 40),
 * and Easy was as hard as Hard (reports/easy-stand-in.md; docs/decisions/2026-12-23-easy-stand-in.md, 2026-12-24-boss-levels-no-maia.md,
 * 2026-12-24-boss-levels-won.md). `upTo` is Maia's top, so every level. Not a raid's bridge band, where some moves are Stockfish's by
 * design with Maia there (BOSS_BRAIN.bridgeShareFrom): Stockfish plays it without her (runner.standInRating).
 *   - `own`: a boss's own, lower `upTo`; above it he stays on Stockfish. 0 for the Hidden Boss, and for Santa and the Abominable Snowman
 *     (their refereed matches' moves are the engine server's). The Stranger's ends between his floors 20 and 30: his Soul
 *     Blade lends him queens the stand-in still spends badly (floor 30: a 1400 player scored 54%, 19% with Maia and 14% on Stockfish).
 *   - `looks`: how many of his moves the one search scores (at the usual nodes), so the bad ones are there to draw.
 *   - `draw`: by the Maia rating he was meant to play at (straight between the points, held past the ends), how many points of expected
 *     score worse a move is when it's a third as likely as the best (as eloDraw's).
 *   - `ahead`, `decided`: only for a boss meant for a rating over `above`: Very easy and the tower's floors to 13 are left as they were
 *     (Eric: "stupid easy"). Both keep a decided game from staying decided, as it doesn't with Maia (docs/decisions/2026-12-24-boss-by-boss.md):
 *     - `ahead`: his best move worth `from` (0 to 1) or more, he draws `times` as loosely. Maia gives a lead back that much more often; without
 *       it a boss whose power puts him ahead (Wrangler's showdown) never let go.
 *     - `decided`: his best move worth `won` or more, or `lost` or less: of the moves within `tie` points of it, only the engine's `first`. There
 *       most moves score the same and only the engine's order tells them apart, so he wandered: winning, after a power that lifts your pieces
 *       or lends him some (Alfil's Slam, the Stranger's Soul Blade), and losing, when he handed over the rest and never came back.
 *   - `maxLoss`: never a move giving away more points than this. Under BOSS_CHECK.throwLoss, so an honest device never looks like it threw.
 *   - `captures`: how many times likelier a capture is than its score alone makes it. A person at these ratings takes a piece about
 *     twice as often as the plain draw did, and Dash's Clock Slap and Chandy's lock-on come only after a capture
 *     (docs/decisions/2026-12-23-stand-in-captures.md).
 * Never a queen or rook for nothing either (BATTLE_TOWER.giftPieces).
 */
export const BOSS_STAND_IN = {
  upTo: 2500,
  own: { recluse: 0, santa: 0, "abominable-snowman": 0, stranger: 1400 } as Readonly<Record<string, number>>,
  looks: 30,
  draw: [
    [600, 120],
    [750, 30],
    [950, 10],
    [1150, 9],
    [1600, 6.5],
    [2050, 5],
    [2500, 2],
  ] as readonly (readonly [number, number])[],
  above: 1000,
  ahead: { from: 0.8, times: 2 },
  decided: { won: 0.99, lost: 0.01, tie: 1, first: 3 },
  maxLoss: 75,
  captures: 2,
} as const;

/**
 * Who plays the boss online (the outside review of Nov 10, finding 2, and its review; docs/decisions/2026-11-10-boss-and-lone-devices.md
 * and docs/areas/bosses.md, "Who plays the boss online"): his own move (the brain's, a slip, the King's stagger, a power's best) and
 * Boingo's funhouse move are asked of the host and a checker (an up-to-date app outside the host's account and party, drawn at random;
 * for Maia's moves one whose Maia is loaded) with one seed, so two honest devices give the same move (Stockfish at a node count; Maia
 * and limited-strength Stockfish draw with the seed; the bridge band's share is drawn by the server). The same move plays. Two differ:
 * the engine server scores both and the better for him plays, but for Maia's move against a device's fallback to Stockfish (its Maia
 * late or not ready), which plays if it's within `maiaGap` of the other. Nobody to ask, or no verdict: the host's plays, and the
 * match pays as a solo game.
 *   - `waitMs`: once the host has answered, how long the checker has (both search at once; the checker skips his powers' extras
 *     on a turn that has none).
 *   - `maiaGap`: Maia's move against a fallback plays if the engine server finds it at most this much worse (points of expected
 *     score, 0 to 1), else the better: four honest Maia moves in five (reports/maia-sim, maia-raw: one in five gave away 0.25 or more).
 *     A device that lies "Maia played it" gains at most this, and only on moves where the other device really fell back.
 *   - `throwLoss`: a move the engine server finds this much worse than the other device's is a throw: its device gets a judge's
 *     strike (benched at JUDGES.strikes). Above Maia's honest worst: its unguarded moves in reports/maia-sim (317 moves) gave away at
 *     most 0.76.
 *   - `missStrikes`: a checker that misses its window is replaced next move; this many misses in a battle are a strike.
 *   - `loaders`: on the Maia brain, how many devices are told to load Maia to check his moves as the battle begins (drawn at random:
 *     computers, tablets that reach `tabletNps`, and phones whose Maia is already saved; no phone downloads it for this), at a time: a speed check that comes in later
 *     (a device that joined just before the start) tops them up while fewer than this told are still connected; one more each move
 *     while none is ready. None once his moves are over (his fall, the Hidden Boss's phase 2, the results).
 *   - `tabletSide`, `tabletNps`: a touchscreen (`pointer: coarse`, a "phone" at hello) whose screen's short side is at least
 *     `tabletSide` CSS px (a tablet: an iPad mini's is 744, a big phone's about 430) and whose speed check reaches `tabletNps` nodes a
 *     second checks his Maia moves and hosts like a computer (Eric, Nov 30: "a lot of people play with ... tablets"). The bar sits
 *     well above a phone's (about 350,000; reports/many-judges.md), so a slow tablet stays a phone and never downloads Maia to check
 *     or misses the check's window. Its own word on its speed report (`tablet`); the protocol's `device` stays "phone".
 *   - `eloDrawScale`: Stockfish at a strength with a seed (eloDraw) draws with T = the mean loss a move at that Elo (RATING_CURVE)
 *     times this factor, by Elo (straight between the points, held past the ends), so it gives away what UCI_LimitStrength does
 *     through the same guard: reports/elo-draw.md (two 200-position runs pooled; the delta reviews' D5 and N4).
 */
export const BOSS_CHECK = {
  waitMs: 4_000,
  maiaGap: 0.25,
  throwLoss: 0.8,
  missStrikes: 2,
  loaders: 2,
  tabletSide: 700,
  tabletNps: 600_000,
  eloDrawScale: [
    [1600, 1.25],
    [2200, 1.25],
    [2500, 1.25],
    [2800, 1.05],
  ] as readonly (readonly [number, number])[],
} as const;

/**
 * A tablet held sideways shows the laptop's layout, scaled to fit (Eric, Dec 7: the bosses were "just no good" at 1024 × 768, and "we
 * can reuse the same dimensions that we do for a normal laptop"; docs/decisions/2026-12-08-tablet-across-laptop.md). A touch screen
 * with no hover, on its side, whose screen's short side is at least BOSS_CHECK.tabletSide (a tablet, never a phone) and whose long side
 * is under `width` draws its page `width` CSS px wide (packages/app/src/tablet-across.ts sets the viewport): the laptop key size's width.
 * Since Dec 13 (Eric: the laptop's screen exactly, "with bars above and below"; docs/decisions/2026-12-13-tablet-across-bars.md) the
 * page is also `height` CSS px tall, the laptop key size's height, centered, with black bars above and below.
 */
export const TABLET_ACROSS = { width: 1366, height: 768 } as const;

/**
 * Which computer windows open as they are, and which are fitted to a real size (Eric, Dec 29 and 30: only the real sizes are built, "and
 * other than that ... they're automatically fitted"; docs/decisions/2026-12-30-fit-screens.md, packages/app/src/fit/). A window inside one of
 * `asIs` (CSS px, both ends counted; `shape`: width over height) is drawn as it is: near the laptop and the desktop, and near the small
 * window. Any other shows a real size, scaled as one piece. `switchAt`: as a window is dragged, another size has to fill it this many
 * times better before it takes over, so a pixel never flips it back and forth. `on` false: no window is fitted, every one opens as it is
 * (the one line to change and deploy if fitting goes wrong on a real computer).
 */
export const FIT_WINDOWS = {
  on: true as boolean,
  asIs: [
    { width: [1315, 1920], height: [650, 1080], shape: [1.5, 2.3] },
    { width: [900, 1023], height: [640, 860], shape: [0, 99] },
  ],
  switchAt: 1.08,
} as const;

/** How long the cut screen shows: longer when there's an augment vote to make. */
export const cutSeconds = (s: Pick<Settings, "cutClockVote" | "stageBreakSeconds">) => (s.cutClockVote ? Math.max(s.stageBreakSeconds, 7) : s.stageBreakSeconds);

/**
 * Only the keys that are actually set. Spread over a mode's settings, an
 * unset playtest option (`rounds: undefined`) would otherwise wipe the mode's
 * own value and leave the Classic default in its place.
 */
export function definedOnly<T extends object>(o: T): Partial<T> {
  return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** Settings for a mode (Classic is the default). */
export function modeSettings(mode: GameMode, opts: { augments?: boolean } = {}): Partial<Settings> {
  if (mode !== "crowd") return {};
  // (Its boss final meets the Hidden Boss: as the child first, by his forms.)
  return { ...CROWD_SETTINGS, recluseChild: recluseChildFirst(), ...(opts.augments !== undefined ? { augments: opts.augments } : {}) };
}

export type Augment = "more" | "same" | "less";

/** The move clock after an augment vote (majority wins; a tie or no votes keeps it the same). */
export function clockAfterVote(clock: number, votes: readonly Augment[], s: Pick<Settings, "clockStepSeconds" | "clockRange">): number {
  const n = (a: Augment) => votes.filter((v) => v === a).length;
  const more = n("more");
  const less = n("less");
  const same = n("same");
  const step = more > less && more > same ? s.clockStepSeconds : less > more && less > same ? -s.clockStepSeconds : 0;
  return Math.max(s.clockRange[0], Math.min(s.clockRange[1], clock + step));
}

/**
 * The app's files on the device (the service worker, packages/app/sw-template.js; Nov 15): each version's files stay while a tab runs
 * that version, so a tab left open across a deploy still opens its rooms. A tab that doesn't say which version it runs (asleep in the
 * background) keeps the newest `keepVersions` versions (this one included) until it does or closes.
 */
export const APP_CACHE = {
  keepVersions: 3,
  /**
   * A file of the game that won't load (app/src/stale.ts): how long the page waits for the server's `/version.json` (ms) to tell a
   * deploy (another build: the page loads again) from a dropped connection (the same build, or no answer: the load just fails).
   */
  staleCheckMs: 5_000,
  /**
   * The app's page on a return visit (app/sw-template.js): the service worker asks the network first, so an update shows on the next open,
   * and answers with the copy it keeps when the network hasn't answered by now (ms). A connection that has stopped answering (between
   * Wi-Fi and cell) drew nothing at all before (Dec 3, the app audit: no logo in 30 s). A first visit, with no copy kept, still waits.
   */
  pageWaitMs: 3_000,
} as const;

/**
 * The security headers every response carries (Dec 17; server/src/security-headers.ts, docs/areas/ops.md "Security headers"): the app's
 * pages and files through the `_headers` file the build writes, the Worker's own answers through `secured`.
 */
export const SECURITY_HEADERS = {
  /**
   * How long a browser keeps to HTTPS for this site and every subdomain (Strict-Transport-Security, seconds): one year. Never `preload`
   * here: that list is one-way and Eric's to choose.
   */
  hstsMaxAgeSeconds: 31_536_000,
  /**
   * The hosts the game's sockets connect to, named in the policy beside 'self': Safari hasn't always counted a wss: socket to the page's
   * own host as 'self' (WebKit bug 201591). Other hosts (a local server, staging) rely on 'self' alone.
   */
  socketHosts: ["hunchess.com", "www.hunchess.com"],
} as const;

/**
 * The front door (home, queue, profiles): the live line's timing and the queue's show. (A rating's own names, RATING_RANKS
 * "Novice … Transcendent", were retired on Oct 28, 2026: the rank shown everywhere is ranked 1 v 1's tier, RANKED_1V1.)
 * See DECISIONS.md, "The front door".
 */
export const FRONT_DOOR = {
  /**
   * The landing page's mode carousel (Eric, Dec 3: "it auto moves every few seconds if you don't tap to move slides"): each slide shows
   * this long, until the visitor taps a dot or swipes (then it waits for them). A swipe is a sideways drag at least `landingSwipePx` long.
   */
  landingSlideMs: 5_000,
  landingSwipePx: 40,
  /** Online = seen (any request from the app) within this long. */
  onlineWindowMs: 60_000,
  /** The live line refreshes this often while a front-door screen is open… */
  livePollMs: 5_000,
  /** …and the app says "still here" this often everywhere else (a match), so players in matches count as online. */
  heartbeatMs: 30_000,
  /**
   * A live request with no answer by now is given up (and the next one goes at its time): one that never answered kept the next from
   * ever going, and the town's and the home page's chats, which ride on it, stopped until a reload (Nov 11).
   */
  liveTimeoutMs: 10_000,
  /**
   * Your account's load (the sign-in options and /api/me, each try): a request with no answer by now is given up, and the profile says
   * it couldn't reach us, with Try again (Nov 20: a load that never ended left Profile on "Loading…" for good).
   */
  accountTimeoutMs: 20_000,
  /**
   * What didn't load (your account, a page's list) is asked for again by itself this long after it failed, then twice as long each time, up
   * to `maxMs`, each wait a little random so the players of one outage don't all come back at once (Dec 24: after an outage, home and the
   * shop had no account until a reload).
   */
  askAgain: { firstMs: 10_000, maxMs: 60_000 },
  /** Why a tap changed nothing stays over the foot of the screen this long (app said.ts). */
  saidNoteMs: 6000,
  /**
   * The splash waits this long for your account's load (the sign-in options, then your profile), then shows home as if offline, saying so
   * where the account shows (Dec 3, the app audit: a silent connection held the splash for up to 20 s). The load carries on to its own time
   * limit (`accountTimeoutMs`) and fills in the account if it answers.
   */
  splashWaitMs: 4_000,
  /**
   * Any other request to our API (account.ts `api()`): given up after this long, as no answer ("offline"), unless the caller sets its own
   * limit (Dec 3, the app audit: most requests had none, and a button waited on a silent connection for good).
   */
  apiTimeoutMs: 15_000,
  /** A match waits this long at most for the file of the champion you wear (app champion-load.ts); then the God King stands in for him for that whole battle. */
  championWaitMs: 10_000,
  /** The same (ms) in an online battle whose clock already runs (a reload or a join into it), from when the rest of its screen is ready. */
  championWaitOnlineMs: 3_000,
  /** A running match counts while its lobby has reported within this long (it reports at least once a minute). */
  matchStaleMs: 3 * 60_000,
  /** The queue: after the fill time, bots pop into the empty seats for this long before the match begins. */
  fillShowMs: 1_800,
  /** The typical wait shown under PLAY: the median of the last this-many matchmade starts (within a week). */
  waitSamples: 20,
  /** Players with a rating needed before a profile shows its percentile ("Top 18%"). */
  percentileMinPlayers: 10,
  /** From this many rated players, the server keeps everyone's ratings this long for it (accounts.ts ratedPlayers). */
  percentileKeepFrom: 1_000,
  percentileKeepMs: 10 * 60_000,
  /**
   * Home's Boss raid card (Eric, Oct 16): its still portrait moves on to the next playable boss this often (never the
   * Hidden Boss), with a fade of `bossCardFadeMs` (none under reduced motion). Test switch `?cardMs=` (ms) for a quicker
   * one.
   */
  bossCardMs: 30_000,
  bossCardFadeMs: 600,
  /** Home's hero pawn hops on a phone (Eric: "add the bounce effect every 30 seconds like we have in autochess"): the first hop this many seconds after home shows… */
  heroHopFirstSec: 4,
  /** …then one every this many seconds (never under reduced motion). */
  heroHopEverySec: 30,
  /**
   * Searching while you browse (Eric, Nov 10): home's "Stop search?" or "Play bots?" (asked in place, in the action row) goes
   * back to the three actions after this long without a tap.
   */
  searchAskMs: 6_000,
  /**
   * The loading bar (Eric, Nov 10: "only … if it's going to be more than like a 2-second hang"): the splash (or home's shell) under
   * the logo shows a thin bar and what's loading once the page has been loading this long. index.html's shell runs it, before the
   * app's script: it has these numbers written in (a unit test checks they agree).
   */
  loadBarAfterMs: 2_000,
  /** No step done for this long: the bar's line says so, with "Try again" (a reload), never an endless bar. */
  loadBarStallMs: 20_000,
  /**
   * A file of the game's that didn't load is asked for once more by itself after this long (Dec 24: for some seconds after a deploy the
   * server can answer a new file's name with the app's page). The splash loads the page again (index.html, the number written in as above);
   * a screen asks for its file alone first, and loads the page again only where stale.ts's once a minute allows it (lazy.tsx).
   */
  loadAgainMs: 5_000,
  /**
   * The loading view (Eric, Dec 17: "the HunChess logo, and underneath it 'Loading…', on any page as it's loading"): a menu page whose
   * content isn't here yet shows it in its content area, on its own background, once it has waited this long (a fast load never flashes it).
   */
  loadingViewAfterMs: 200,
} as const;

/**
 * Home's "N games played today" (Eric, Nov 28: "fudge it a bit to be the last 24 hours so it's a bit bigger and include all recorded
 * matches … we can dial this down later"): every match the server recorded in the last `windowHours` (a rolling window, not since
 * midnight), worked out from D1 at most every `refreshMinutes` by the live hub and served from its memory (server live.ts gamesPlayed).
 */
export const GAMES_TODAY = {
  windowHours: 24,
  refreshMinutes: 5,
} as const;
/**
 * Every count of how many players there are, hidden while the player base grows (Eric, Nov 29: "scrub anywhere on the site right
 * now that shows like number of players like that while we're building a player base"; docs/decisions/2026-11-29-hide-player-counts.md):
 * the ladder's "N ranked players", home's "N online" (LIVE_LINE) and the Colosseum's viewers. `show: true` brings them all back. The
 * server still sends the numbers. A match's own counts stay (a lobby's seats filling, "5th of 100", a match's teams).
 */
export const PLAYER_COUNTS: { readonly show: boolean } = {
  show: false,
};
/**
 * Home's live line, what it shows (Eric, Nov 28: "delete the total online players, don't delete the code just hide it"): `showOnline`
 * false: just "● 1,234 games played today"; true brings back "● 34 online · 1,234 games played today". Follows PLAYER_COUNTS.
 */
export const LIVE_LINE = {
  showOnline: PLAYER_COUNTS.show,
  /**
   * The games-today count shows only from this many (Dec 3, the first-hour review: "0 games played today" under the logo says nobody's
   * here). Below it the line keeps its box and says "● You can start a game any time" (live.ts LIVE_FEW_GAMES): bots fill the seats.
   */
  minGames: 50,
} as const;

/**
 * A new player's first hour (Dec 3, the first-hour review; docs/decisions/2026-12-03-first-hour-fixes.md).
 */
export const FIRST_HOUR = {
  /**
   * In a player's first this many finished games, a 50 v 50 with no other people in it (bots only, a Bots game or a Solo queue the bots
   * filled) has its bots vote Strong for how moves are picked and Normal for how it starts, so the first games are ordinary chess.
   */
  steadyBotGames: 3,
} as const;

/**
 * The home page's live window (a computer's; DECISIONS.md, "The live window"): a real match when one is running, else
 * bot-match replays (packages/app/public/replays/crowd-bots.json, made by packages/sim/scripts/bot-replays.ts) played
 * one after another on a cycle set by the clock, so everyone watching sees the same moment. More replays make the
 * cycle longer (toward a day without repeats).
 */
export const LIVE_WINDOW = {
  /** Seconds each crowd move shows (the vote, then the move): about what a Crowd round with bots takes. */
  plySeconds: 9,
  /** A final's moves, one player each: quicker. */
  finalPlySeconds: 6,
  /** The starting position before a replay's first move, and its result after its last. */
  startSeconds: 6,
  endSeconds: 14,
} as const;

/**
 * How you're matched (the home screen's "Matchmaking", for every mode; see DECISIONS.md, "Matchmaking types"):
 *   - default: real players; bots fill the empty seats once the queue has waited a minute;
 *   - botsoff: real players only; the lobby waits until it's full (a raid: see raidBotsOff*);
 *   - solo: you and bots, starting at once (played in your browser, like solo before).
 */
export type MatchmakingType = "default" | "botsoff" | "solo";
export const MATCHMAKING_TYPES: readonly MatchmakingType[] = ["default", "botsoff", "solo"];

export const MATCHMAKING = {
  /** Solo: the bots pop into their seats over this long, then the seats stay full this long before the match begins. */
  soloFillMs: 2_200,
  soloHoldMs: 900,
  /**
   * Bots off, a boss raid: it starts when 50 have joined, or once it has waited the queue's usual minute with at least
   * this many people (a raid of 10 is a real crowd: the same size as the Crowd's boss battle). A 50 v 50 waits until
   * it's full.
   */
  raidBotsOffMinPlayers: 10,
  /** Bots off → Default ("let bots fill"): your wait so far counts, but the bots never fill sooner than this. */
  switchMinWaitMs: 5_000,
  /**
   * Bots off: a seat whose person has been gone this long is freed before anyone else joins (or a raid begins), so the
   * count is real and a full lobby never starts with people who left. Back while it still waits: a new seat.
   */
  botsOffSeatHoldMs: 120_000,
} as const;

/**
 * Ranking (the rating and rank on your profile, its chart and "Top N%"): a match counts toward it only if at least this
 * share of its seats are real players (Eric, Oct 7, 2026: the ranked draft's 30 of 100, over his earlier "more than 25%
 * bots" rule). Scaled to each mode's seats: 30 of a 50 v 50's 100, 15 of a raid's 50, 20 of Classic's 64. Solo games
 * never count (all bots, and no server saw them).
 */
export const RANKING = {
  rankedMinHumanShare: 0.3,
} as const;

/**
 * "Est. rating" on a boss battle's result page counts only your moves made while the game was open: the best move's expected score for
 * you from `openFrom` to `openTo`. Past either, almost any move keeps the result, so a won game's easy moves read as a master's
 * (docs/decisions/2026-12-24-est-rating-open-positions.md).
 */
export const EST_RATING = {
  openFrom: 0.1,
  openTo: 0.9,
} as const;

/** The real players a match needs to count for ranking, in a mode with this many seats (30 of 100; 15 of a raid's 50). */
export function rankedMinHumans(seats: number, share: number = RANKING.rankedMinHumanShare): number {
  return Math.ceil(seats * share - 1e-9);
}

/** A match counts for ranking when its real players fill at least RANKING.rankedMinHumanShare of its seats. */
export function isRankedMatch(humans: number, seats: number, share: number = RANKING.rankedMinHumanShare): boolean {
  return seats > 0 && humans >= rankedMinHumans(seats, share);
}

/**
 * What bots wear on the vote board and the cut screen (core/bot-looks.ts), seeded by the bot's name so a bot always
 * looks the same. Mostly one thing, rarely two, plenty plain (Eric: nothing "crazy decked out"). Only items that
 * already exist: the crates' head, face and weapon pieces (no skins: they hide the team's color; nothing Mythic: that
 * stays the players'). See DECISIONS.md, "Vote board follow-ups". The old shop hats are crate head pieces now (Beta
 * Crate, Oct 11, 2026), so they're in `head`, and the old "shop hat" share joined the head share.
 */
export const BOT_LOOKS = {
  /** Out of 100: nothing on; one head piece; one face piece; one weapon; two things. */
  odds: { plain: 42, head: 35, face: 11, weapon: 5, two: 7 },
  head: ["party-hat", "little-crown", "wizard-hat", "top-hat", "viking-helm", "beanie", "antlers", "santa-hat", "present"],
  face: ["santa-beard", "ski-goggles"],
  weapon: ["gift-tube", "candy-cane"],
  /** Two things: a head piece and then a face piece, or now and then a weapon. */
  twoWeaponShare: 0.3,
  /**
   * A crate item's purity (%), evenly in this range: always drawn clean (PURITY_LOOK), never sparkling or shiny, so a bot's look
   * never passes for a lucky roll (Dec 5; was 55 to 88, when that read as lightly blotched).
   */
  purity: [55, 79.9],
  /**
   * A practice player's champion, picked once and stored with its account (Dec 28; server residents.ts `seedChampion`): the God King this
   * share of the time, else one rolled as the shop rolls (its champions on sale, its color odds), worn in his own look (`ownLook`) instead of
   * the color rolled, and in the look's secondary colors (`secondary`), these shares of the time.
   */
  champion: { godKing: 0.5, ownLook: 0.25, secondary: 0.25 },
} as const;

/**
 * Many judges (see DECISIONS.md, "Many judges"): online, each board's scoring job goes to two players' devices,
 * chosen at random by the lobby (faster devices more often), and the lobby compares their answers. Agreement: used.
 * Disagreement: the engine server's deeper search decides, and a device whose answer was off gets a strike.
 */
export interface JudgeConfig {
  on: boolean;
  perJob: number;
  tolerance: number;
  blameMargin: number;
  soloBlame: number;
  strikes: number;
  auditShare: number;
  pairAudits: number;
  uncheckedJobs: number;
  hostFaultRounds: number;
  hostAsks: number;
  quietTryRounds: number;
  quietMisses: number;
  checkExtra: number;
  owedTries: number;
  serverRestMs: number;
  graceMs: number;
  graceFactor: number;
  speedWeight: number;
  maxNps: number;
  medianCap: number;
  pairClassMin: number;
  pairClassShare: number;
  benchNodes: number;
  defaultNps: number;
  speedSamples: number;
  jobNodes: number;
  deepOnDevices: boolean;
  deepNodes: number;
  deepFloorNodes: number;
  deepWindowMs: number;
  deepHeadroom: number;
  deepMinNodes: number;
  deepWaitMs: number;
  refereeWaitMs: number;
}

/**
 * This device's Stockfish workers (app engine.ts). `startLateMs`: once one has started, another is waited for this long at most (a phone
 * short of memory may never start it): a match begins on those that did, and nothing waits forever on one that didn't. `giveUpMs`: none
 * started for this long, and nothing more of the engine's file coming down: the start says it couldn't load. Dec 23.
 * An engine silent in the middle of a search (its worker died: a phone short of memory; Dec 31) is started afresh and searches again; silent
 * there too, it's given up (chess uci.ts, `work`). A search can be silent for nearly its whole budget: measured over 120 positions, at most
 * 249,507 of 250k nodes, 268,137 of 300k, 698,522 of 700k and 989,418 of 1M. So a device is taken to do `slowNps` nodes a second and a search
 * gets twice that long over its own budget, never under `silentMs` (one with a time limit: that and `silentMs`, if it's less); its second
 * try `silentAgainMs` at least. In a solo battle the engines left then have that search's own first wait and `sparesMs` together to finish
 * one before the page to reload shows: a minute in all for a 250k search, however many engines the device has (the director's call).
 */
export const DEVICE_ENGINES = { startLateMs: 8_000, giveUpMs: 30_000, slowNps: 50_000, silentMs: 10_000, silentAgainMs: 30_000, sparesMs: 10_000 };

export const JUDGES: JudgeConfig = {
  /** The switch: off, the lobby's host scores every round as before (one device, the engine server re-checking close calls). */
  on: true,
  /** Devices per job (with fewer devices connected that can judge, as many as there are; one: the host, as before). */
  perJob: 2,
  /**
   * How far two answers may differ (expected score, 0 to 1) and still agree. The browser engine is deterministic
   * (reports/judge-determinism.md: identical numbers on separate engines, used or fresh), so an exact match.
   */
  tolerance: 0,
  /**
   * Blame after the engine server's verdict: the judge whose losses are further from the verdict's gets a strike, if
   * further by at least this many points (one move's worst difference). Below it, it's within the engine-to-engine
   * noise between a phone's quick search and the server's deep one, and nobody is blamed.
   */
  blameMargin: 4,
  /**
   * A spot check (one judge's answer, checked on the engine server afterwards) blames it only when some move's loss
   * is at least this many points off the server's (reports/judge-determinism.md). Not proof by itself: nothing goes on an account until
   * our own run of the job on the devices' build differs too (docs/decisions/2027-01-01-own-build-before-a-strike.md). 60 since Dec 5: against native Stockfish 17.1 (the engine
   * server's) one honest phone in 300 jobs came out 50.3 off; to be measured on 2,000+ jobs once there's traffic, then set
   * (docs/decisions/2026-12-05-solo-blame-60.md).
   */
  soloBlame: 60,
  /**
   * Strikes before a device is given no more jobs this match. Each strike also goes on the account's fair-play record with the match's
   * results: a watch case, a person to look (lobby-do.ts writeResult; the outside review of Dec 3, issue 3).
   */
  strikes: 2,
  /**
   * The audit (the outside review of Dec 3, issue 2: two accounts on the same modified app always agree): this share of the jobs two
   * devices settled together (agreed, or two of three) in a public match goes to the engine server too, and the round waits for it. Its
   * numbers score the job; the judges' agreed numbers soloBlame or more off it on any move is a failed audit, a strike on each. A
   * 50 v 50 of about 80 rounds makes about 16 audits, about half a cent at the engine server's 0.03 cents a 2M-node search, and the
   * audits share at most ENGINE_SERVER.auditShare of the day's searches (docs/decisions/2026-12-03-judges-audit.md has the math).
   * An audit the engine server can't make for the day's checks being spent is replayed after the fact on the residents' host (JUDGE_REPLAY,
   * Dec 4: a strike on each if it fails, and nobody marked); with no queue it fails closed for its pair: their results pay as a solo game's
   * and aren't ranked, and everyone else's stand (LobbyRecord.unaudited; the review of #1194, S3, and its delta review, S1). One it
   * can't make as it fails or rests (serverRestMs) is owed, made after the rest for blame only, and fails closed only if it's still
   * unmade when the match ends or after `owedTries` tries (JudgesRecord.owed; the delta review 2 of #1194, S1). One the container won't
   * search (its 400) fails closed at once, with no rest; one over its 8 moves goes in groups (ENGINE_SERVER.movesMax: the delta review 3).
   */
  auditShare: 0.2,
  /**
   * From a pair of accounts' this-many-th job settled together in a public match on, every one is audited (the review of #1194, S1: two
   * accounts that always agree, the lobby's only devices or drawn together often, had 80% of their quiet lies under soloBlame stand).
   * 2: only a pair's first job together can go unaudited (auditShare), so a pair's lie stands at most once a match, 80% of the time.
   * Honest pairs repeat too, more in a small lobby or one with few computers: the audits a match rise from about 16 to up to one a
   * round there (docs/decisions/2026-12-03-judges-review-fixes.md has the counts). Counted by pair, never by account: a ring of k
   * accounts gets about 0.8 × k(k−1)/2 such first jobs a match (3 to 5.3 for a ring of 5, the most among 25 phones), but counting
   * each account's second job would audit 70 to 75 of 80 rounds in a big public lobby (14 to 36 by pair), each waiting on the one
   * engine server (the delta review of #1194, S2: packages/sim/scripts/judge-audits.ts; docs/decisions/2026-12-03-judges-delta-fixes.md).
   */
  pairAudits: 2,
  /**
   * In a public match, a device whose account has this many jobs unchecked at once is given no more jobs until some are checked: failed
   * closed (LobbyRecord.unaudited, for the rest of the match) or owed from a rest (until made). Else a pair once unchecked kept judging,
   * and while the checks were off each later job scored on its numbers alone, others' results standing on them (the delta review 2 of
   * #1194, M1). 2: a colluding pair is together job after job, so it's out at its second; an honest device in a big lobby judges 2 to 5
   * jobs a match and seldom has two unchecked. With fewer than two devices left, the host scores and the match is unvouched. A job
   * replayed after a spent day (JUDGE_REPLAY) is never unchecked: the spent day marks nobody (Dec 4; it marked 23.5 of 30 phones and 23
   * of 60 before, docs/decisions/2026-12-03-judges-delta2-fixes.md).
   */
  uncheckedJobs: 2,
  /**
   * A host whose scores don't hold together (lobby.ts hostBoardOk: a board left out, an illegal or unscored move, a number that isn't a
   * chance) has that board's picks all scored the same. After this many rounds of it, another device hosts while one can (hostOut), and
   * the rounds go on its account's fair-play record with its result, a watch case (ROADMAP, "Launch readiness" 7; PR #601's review,
   * minor 4). 2: an honest app never sends one, but one bad round (a power's moves a new app version scores differently) shouldn't move
   * hosting; a second costs everyone one more flat round. docs/decisions/2026-12-17-host-faults.md.
   */
  hostFaultRounds: 2,
  /**
   * How many times one round's score request is asked of a host, each with its own window (lobby.ts scoreTimeout, 15 s), when the
   * device asked doesn't answer; then the round is scored as nobody could, every pick the same. 3: two devices that don't answer still
   * leave a third its turn (or the first a second one, its searches done by then), and a lobby where no device can score waits 45 s a
   * round at most; before, two such devices handed the request back and forth forever. A device that didn't answer is asked after
   * the others from then on (LobbyRecord.hostMissed), so it costs one window, once. docs/decisions/2026-12-17-host-faults.md,
   * "Neon round 1".
   */
  hostAsks: 3,
  /**
   * A device that let a judging job's whole window pass (lobby.ts `quiet`, 15 s) judges only when fewer than two others can, until it
   * answers a job in time. Each time it has gone this many judged rounds without a job, it's sent a copy of one that nobody waits for,
   * so a device that's back is found. docs/decisions/2026-12-31-quiet-judges.md.
   */
  quietTryRounds: 5,
  /** After this many windows missed in a match, a device is drawn only when fewer than two others can judge, for the rest of the match. */
  quietMisses: 3,
  /**
   * A check that scores its job (an audit, one judge's answer alone, a dispute's verdict) also has the engine server look at this many
   * moves the devices didn't list, the first of the server's own quick look (server judges.ts extraMoves), so a better one counts as the
   * board's best. Blame never reads them: it compares the listed moves alone, as before, since an honest device can leave a good move out
   * (packages/sim/scripts/judge-extra-moves.ts; docs/decisions/2026-12-31-judge-checks.md). At most ENGINE_SERVER.movesMax - 1; 0: off.
   */
  checkExtra: 3,
  /**
   * An owed audit (JudgesRecord.owed) is asked at most this many times with no answer; then it fails closed for its pair at once, so one
   * the server never answers can't hold up the owed audits behind it (the delta review 3 of #1194, M1: one refused every time was asked
   * again after every rest, all match long). A refusal for the day's budget, or the container's refusal of the request, fails it
   * closed at the first.
   */
  owedTries: 2,
  /**
   * The engine server gave no answer in time, or an error (not a refusal for the day's budget): the lobby asks it nothing more for this
   * long, as with no server, so a hung engine container costs one wait (SERVER_WAIT_MS, 14 s) in this long, not one every audited round
   * (the review of #1194, S3). Then it asks again.
   */
  serverRestMs: 300_000,
  /**
   * After the first judge answers, how long the lobby waits for the second (ms), at least, or this fraction of the
   * time the first took, whichever is longer. Then the first answer goes to the engine server, and the late answer can
   * still settle it first by matching it (one device's word never stands on its own: the outside review of Dec 3, issue 3).
   * With no engine server to check it (none, or it can't this time) there's no grace: the second keeps its whole window to match, and
   * only an answer it never matches is used alone, that board's round building no fair-play case (the review of #1194, M1). 1 s and 2 (were 150 ms and 0.25, when
   * the first answer stood alone): the late answer, a phone's beside a computer's, usually comes within it, so the engine server is
   * asked only for a partner really late or gone (the sim, honest devices: 46 lone checks a match at 150 ms, the round no faster).
   */
  graceMs: 1_000,
  graceFactor: 2,
  /**
   * Choosing judges: weight = (nodes per second) ^ speedWeight, so a faster device judges more often. The speed is the lobby's own
   * measure of the device's time on its jobs (`speedSamples`, `jobNodes`), never the device's word (the outside review of Dec 3:
   * claiming the top speed got a pair drawn together 36% of the time among 8 phones); a device that hasn't answered a job yet counts as
   * `defaultNps`. 2 (was 3, then 1): 2026-11-10-judge-pairing.md.
   */
  speedWeight: 2,
  /** The fastest a device's claimed speed counts (nodes/s; a fast desktop's real engine is about 2 to 3 million). */
  maxNps: 3_000_000,
  /**
   * When judges are drawn, a speed counts at most this many times the lobby's median (so in a lobby of phones, a device
   * that claims a desktop's speed weighs as a fast phone, not as a hundred). 3, not 4: two accounts claiming a computer
   * in a 62-phone lobby get both judges 2.9% of the time at 3, 7% at 4 (2026-11-10-judge-pairing.md).
   */
  medianCap: 3,
  /**
   * The second judge comes from the first's class (computer or phone, the device's own word) only when that class has
   * at least this many other accounts left, and at least `pairClassShare` of the lobby's accounts; else from everyone.
   * A fixed count alone let an attacker supply it (four accounts claiming "computer" in a lobby of phones: both judges
   * 29%; with the share, 7%, as if classes were ignored). Delta review 2, 2026-11-10-judge-pairing.md.
   */
  pairClassMin: 3,
  pairClassShare: 0.1,
  /** A device's speed check on joining: one search of this many nodes, timed. */
  benchNodes: 150_000,
  /** A device whose time on jobs isn't measured yet counts as this fast (nodes/s): a typical phone. */
  defaultNps: 250_000,
  /** A device's measured speed: the median of its last this many answer times (a job sent to its answer). */
  speedSamples: 7,
  /**
   * The work a job's answer takes, in nodes, to turn an answer time into a speed: about one search at engineNodes (the top-moves
   * search runs while players think, from the prefetch; what's left is the search over picks outside it). Only the ratio between
   * devices matters for the draw.
   */
  jobNodes: 250_000,
  /**
   * Deep checks on players' computers (DECISIONS.md, "Deep checks on players' computers"): with two capable devices
   * judging a board, they re-check its close calls themselves, and the engine server is asked only when they
   * disagree or are late. OFF: the browsers' engine (the lite network) re-checks less accurately than the engine
   * server (reports/deep-accuracy.md: unfair cuts of top-quarter players 0.63% against 0.37%), and Eric's rule puts
   * fair scoring first. On only with an engine on the devices as good as the server's. (A device's re-check that leaves
   * out only the picks above the first line, as an app from before Oct 16 does, is never blamed: the server's numbers
   * decide, and a device could copy that to dodge blame. Revisit before turning this on:
   * docs/decisions/2026-10-16-the-best-move-is-the-highest-scored.md.)
   */
  // (Before turning this on: two accounts claiming "computer" at a fast speed would make deepMode() true and the judging
  // pool only the capable devices, the two of them, in a lobby of phones. Delta review 2 of PR #601, Nov 10.)
  deepOnDevices: false,
  // From here to `deepWaitMs` these also time the devices' re-check of a settled job's close calls when the engine server can't make it (lobby.ts
  // `deviceCheck`; docs/decisions/2026-12-21-host-recheck.md), whatever deepOnDevices says.
  /** The re-check's node count at most: the engine server's (shared by the round's boards, as the server's is). */
  deepNodes: 2_000_000,
  /** The least a device check searches, however slow its devices: more than the quick search it checks (jobNodes). */
  deepFloorNodes: 400_000,
  /**
   * The time the re-check may take on a device: what the engine server takes today (2M nodes at about 700k nodes/s),
   * so no round waits longer. A job's node count is what the slower of its two devices does in this time, with
   * `deepHeadroom` to spare, capped at deepNodes (reports/deep-timing.md: a speed check's reading is the re-check's speed).
   */
  deepWindowMs: 3_000,
  deepHeadroom: 0.85,
  /**
   * A capable device: a computer (never a phone: a 2M-node search every round drains a battery) that can re-check at
   * least this many nodes in the window (so 1M nodes: about 390k nodes/s on its speed check).
   */
  deepMinNodes: 1_000_000,
  /** After the quick answers settle, how long the lobby waits for both devices' re-checks before asking the server (a device check: before the quick numbers stand). */
  deepWaitMs: 3_500,
  /** A dispute settled two of three: how long it waits for the third device's answer. */
  refereeWaitMs: 5_000,
};

/**
 * How long a lobby lives (see DECISIONS.md, "Closing finished lobbies"). When a lobby closes, its Durable Object
 * deletes everything it stored and its code is free again; a link to it then opens the home screen with a note.
 */
export const LOBBY_LIFE = {
  /** After a match ends, its results stay up this long (see your place, say GG, share), then the lobby closes. */
  lobbyResultsKeepMinutes: 15,
  /** A lobby that never started (a private one nobody started, a queue everyone left) closes after this long with nothing happening in it. */
  lobbyIdleMinutes: 60,
  /**
   * Safety cap for a match in progress that nobody is connected to: it closes after this long without hearing from
   * anyone. Since Oct 13 a match everyone has left wraps up as the last of them goes (LEAVING.awayMs after the last
   * one dropped), so this only clears one that's stuck. Never while anyone is connected.
   */
  lobbyAbandonedMinutes: 180,
} as const;

/**
 * A match's end on players' profiles (server/lobby-do.ts; the outside review of Nov 10, finding 9): each signed-in player's result,
 * fair play, XP and rewards wait in the lobby's record (`saveQueue`) until written, each write keyed so a retry or a restart writes
 * nothing twice. At most `perWake` players are written per wake (about 20 D1 calls each: far under D1's 1,000 queries per
 * invocation), the next ones a second later. A failed write is tried again every `retrySeconds`, and the lobby waits to close for it
 * up to `retryHours` past its closing time (then it closes, and says so on the ops page). Fair play, XP, the Welcome Crate and boss
 * tokens stop holding a result up `strictMinutes` after its first failed try (logged): a lasting bug in one never blocks the result,
 * and a short D1 outage never drops them (by time, not tries: the review of #610, m3).
 */
export const MATCH_SAVE = {
  perWake: 20,
  retrySeconds: 60,
  retryHours: 24,
  strictMinutes: 30,
} as const;

/**
 * Resigning and leaving a match (Eric, Oct 13: "we need a surrender button... for every game mode"; DECISIONS.md,
 * "Resign: leaving a match in every mode"). Resigning in a solo game ends it at once, a loss. Online you can't end the
 * game for everyone: you leave it, out in the last place still open (a loss on your record), and a bot plays your seat
 * so your team isn't short (with Bots off, only where a side would be left empty, or in a final). Before move 1 it's
 * just Leave: nothing recorded. Once the last person has gone, the lobby wraps up at once and closes, freeing its code.
 */
export const LEAVING = {
  /**
   * Someone gone from a match in progress this long (a closed tab, the back button, the app in the background, a
   * dropped connection) has left it: as if they'd resigned (before move 1, as if they'd pressed Leave). Back within it
   * (a reload, a quick look at another app), the seat is still theirs. The same hold as Bots off's waiting seats
   * (MATCHMAKING.botsOffSeatHoldMs). In Squads it only decides when nobody is left at all: someone away there keeps
   * Squads' own rule (a bot after noShowsBeforeBot misses, theirs again when they're back).
   */
  awayMs: 120_000,
  /** How strong the bot that takes a seat someone left plays (a temperature, as botSkillRange; Squads' replacementBotSkill is the same). */
  botSkill: 4,
  /** The app waits this long for the server to confirm a resign, then goes on anyway (the away rule covers the rest). */
  confirmWaitMs: 4_000,
  /** Coming back into a game with no answer this long: the waiting page (app's match-wait.tsx) says so, with Home. */
  wayOutMs: 4_000,
} as const;

/**
 * A solo game left after `minMoves` of your own moves counts as a loss (Eric, Nov 22: "if I just refresh my browser, it doesn't show
 * in the match history ... otherwise no one would ever resign"; then "we only store games that people are actually playing";
 * docs/decisions/2026-11-22-solo-abandon.md). A solo game (Solo, a solo raid, Boss Battle alone) is played on the device; the server
 * only notes its start (server/xp.ts, `solo_games`). At your `minMoves`th own move (core's ownMoves, as XP counts them) the app tells
 * the server once that the game is real. A real game whose result never comes is recorded as a loss (last place, `abandoned`, no XP,
 * no boss token, no quest, never the Welcome Crate's count) at the first of: you start another solo game, the app loads, or
 * `staleHours` have passed since it began (checked at your next profile read). A late result for it then writes nothing. Under
 * `minMoves`, nothing is stored or recorded. Never a Battle Tower floor (its own leave rules: BATTLE_TOWER) nor a game with a test switch.
 */
export const SOLO_ABANDON = {
  minMoves: 10,
  staleHours: 24,
  /**
   * Another tab of this device still playing a real game (its last move this recent) keeps the app's load in a second tab from
   * recording it as left: a game in a tab left alone longer than this counts as left.
   */
  liveMinutes: 10,
  /**
   * A finished game's result whose post went this recently may still be on its way (from a page since gone, or another tab): the app's
   * load and a start don't send it again yet (a re-send overtaking it would take the game and its XP), only name it (ms).
   */
  resendAfterMs: 15_000,
  /**
   * Step 2, Resume / Forfeit (Eric, Nov 22): a solo boss battle (Boss alone, a Solo raid) is kept on the device from this many of your
   * own moves, so a reload offers "You have a game in progress" with Resume and Forfeit (past `minMoves` a Forfeit is a loss; under it
   * nothing is recorded). Stale after `staleHours`, as the server's record.
   */
  keepFromMoves: 1,
} as const;

/** One of 1 v 1's time controls: a bank for the game and an increment after every timed move, as chess writes them. */
export interface DuelControl {
  id: string;
  /** Chess's own name for it ("Blitz"): the vote's result says "Blitz 3+2", and the zone of that name flashes. */
  name: string;
  baseSeconds: number;
  incrementSeconds: number;
}

/** A tier of 1 v 1's ladder, and the color its pill is drawn in. */
export interface RankTierDef {
  name: string;
  color: string;
}

/**
 * The puzzle board on the 1 v 1 search (Eric, Dec 17: "a small chessboard that has puzzles with difficulty ratings"; screens/Duel.tsx,
 * components/SearchPuzzle.tsx, search-puzzles.ts; docs/decisions/2026-12-17-duel-search-puzzles.md). The puzzles are Lichess's
 * (`packages/app/src/search-puzzles.json`), each with its Lichess rating, shown as 1 to 5 stars.
 */
export const SEARCH_PUZZLES = {
  /** The lowest rating of 2, 3, 4 and 5 stars; under the first, 1 star. */
  starsFrom: [1000, 1400, 1800, 2200],
  /** What the board's center says when a puzzle is solved: one at random, never the same twice running. */
  solvedWords: ["Great!", "Nice solve!", "Well done!", "Solved!", "Brilliant!"],
  /** How long the solved word shows before the next puzzle loads (ms). */
  nextMs: 1600,
  /** The other side's first move, after a puzzle loads (ms). */
  firstMoveMs: 600,
  /** The other side's reply, after your right move (ms). */
  replyMs: 450,
  /** A wrong move stays on the board, its square red, this long before it's taken back (ms). */
  wrongMs: 700,
  /** "Hide puzzles" (Eric, Dec 21: "make sure you can't spam the button"): a tap this soon after the last change is ignored (ms). */
  hideTapMs: 500,
} as const;

/**
 * Ranked 1 v 1 ("1 v 1 · Classic chess"; Eric, Oct 16, 2026; docs/areas/ranked.md and
 * docs/decisions/2026-10-16-ranked-1v1.md): normal chess between two signed-in players, matched by a hidden rating,
 * with ranks of tiers and divisions (Wood 5 … Radiant 1, then Pearlescent and Transcendent; Eric, Oct 28). Every number
 * of the mode is here; core/ranked.ts does the math.
 */
/**
 * A 1 v 1 game's link to its server (the Dec 17 playtest's F04; docs/decisions/2026-12-17-duel-reconnect.md). Your move waiting on the
 * server's answer this long is shown as waiting (its squares in the premove color, "Sending your move…"); at once while the socket is being
 * reconnected ("Reconnecting…"). Each try to connect again waits twice the last, from 0.5 s, at most `reconnectMaxMs` (your clock runs
 * meanwhile), less up to half at random, so a restarted server doesn't hear from everyone at once.
 * The heartbeat (Dec 18, docs/decisions/2026-12-18-duel-heartbeat.md): a socket can stay open with nothing getting through (a phone
 * changing networks, a router dropping it), and the browser can take minutes to notice. While the game is linked and on screen, the app
 * pings every `pingEveryMs`; a ping with nothing at all heard back for `deadAfterMs` drops the socket and reconnects, so a silent link shows
 * "Reconnecting…" within `pingEveryMs + deadAfterMs` at most. Coming back to the page sends a ping at once.
 * The 50 v 50 and Squads reconnect by the same rules (Dec 21, the app's link.ts), with MATCH_LINK's longer waits once a server stays down;
 * a 1 v 1's come after `quickTries` (about 30 s), your clock running (Dec 22: a server refusing everyone was asked 185 times in 5 minutes).
 * `answerMs` (Dec 30): what you press in a 1 v 1 (a move, a resignation, a draw's offer or answer) goes with a ping of its own, and one with
 * no answer for this long, or twice the last ping's trip on a slower line, drops the socket and reconnects: your clock is running.
 * A move with its ping answered and no answer itself is first said again on the same socket, and the link made again only after twice as long
 * more, then twice that each time, at most `askMaxMs` (a reconnect costs the server reads and a write, and the other player sees you go).
 * A wait that ends `lateMs` late or more (a phone that slept) hears what came meanwhile first.
 * `askMs`: a search's ask (held CAPACITY.queue.holdMs by the server) with no answer is given up and asked again: well inside
 * RANKED_1V1.joinSeconds, as its opponent may be found and waiting. Each one in a row waits twice as long, at most `askMaxMs`.
 */
export const DUEL_LINK = { pendingShowMs: 600, reconnectMaxMs: 2_000, quickTries: 20, pingEveryMs: 5_000, deadAfterMs: 10_000, answerMs: 3_000, lateMs: 500, askMs: 6_000, askMaxMs: 24_000 };
/**
 * A match's page shown again (the 50 v 50, raids and Squads; the app's link.ts; Dec 30): hidden more than `awayMs`, it asks for the match afresh.
 * For `queueMs` after it's shown, what's heard may have waited out the sleep and never sets the clock back. "Reconnecting…" waits `quietMs`.
 * `settleMs`: what the match says again then is drawn as one. `sameWorkMs`: engine work asked for again while it's under way isn't begun
 * twice, for this long (then it is, in case the engine hangs).
 */
export const WAKE = { awayMs: 5_000, queueMs: 1_000, quietMs: 1_500, settleMs: 60, sameWorkMs: 5_000 };
/**
 * A 1 v 1's extra checks (Eric, Jan 1, 2027; an experiment for admins on the bench, in no other game): the board jumps to a few earlier
 * positions and you play your own move again, or it goes back a few moves and you play them all again, or it shows a few openings and you
 * play their next moves; then a few fast moves each. First
 * picks, to change once people have tried it. Nothing is ever judged on one check.
 */
export const EXTRA_CHECKS = {
  /** The jump: this many spots, this long for each; never an opening move (before your `spotFrom`th) nor your last `spotAgo`. */
  spots: 3, spotSeconds: 5, spotFrom: 6, spotAgo: 2,
  /** A spot has a real choice: at least `choices` moves (else 2) within `within` of the best's expected score, by a quick look. */
  choices: 3, within: 0.04, looks: 5, nodes: 40_000,
  /** The playback: this many moves (each side's counts as one), in this many seconds a move and this many more. */
  back: 4, backSecondsEach: 3, backSecondsMore: 2,
  /**
   * The openings: this many, the next `openMoves` moves in each (both sides' or only yours), so many seconds for the first move (it has the
   * looking in it: nobody has measured a position shown cold) and for each later one. The player's own openings first: a position they've made
   * the same move in at least `openSeen` times, between these plies (6: move 4 on, popular ones too).
   */
  openings: 3, openMoves: 3, openFirstSeconds: 15, openSeconds: 8, openSeen: 3, openFrom: 6, openTo: 20,
  /**
   * How an opening's answers add up (checks-openings.ts `openingSum`): how often an honest 2200 plays a known move, started careful (in real
   * games 98%, 89% and 81%: reports/opening-check-honest.md), and how often a 1400 and an 1800 do in an opening they never learned
   * (reports/opening-check-weaker.md). The other side's moves and popular openings together never add more than `softMost`, under the 3 that is 20 to 1.
   */
  openKnown: { own: 0.95, other: 0.8, popular: 0.8 }, openNever: { 1400: 0.54, 1800: 0.62 }, softMost: 2,
  /** Then this many fast moves each, this long for each, and how fast the bot answers. Out of time: a share of the starting time, once. */
  fast: 2, fastSeconds: 3, botFastMs: [700, 1_800], costShare: 0.05, costFloorMs: 10_000,
  /** On the bench it comes by itself from a random one of these moves of yours (a real game's would be 15 to 22), and again this many later. */
  tryMoves: [12, 15], tryAgain: 5,
  /** It begins this far into your turn, with at least this left on both clocks. */
  startMs: [2_000, 4_000], minClockMs: 60_000,
  /** Over what's shown: a move this late still counts. */
  slackMs: 500,
  /** The steps' own beats. */
  noticeMs: 3_000, otherMs: 1_500, fastNoticeMs: 2_000, stillMs: 700, landMs: 700, openLandMs: 1_200, wrongMs: 900, outMs: 300, doneMs: 3_000,
} as const;

/** The 50 v 50's and Squads' tries to connect again: DUEL_LINK's waits for the first `quickTries` (about 10 s), then up to `slowMs` apart.
 * `lateMs`: a party's first connection still not made says "Connecting…" from then on. `answerMs`: a party's Find match with no answer by
 * then is given up (Dec 30: greyed for good, the party having nothing to say to someone it no longer has). */
export const MATCH_LINK = { quickTries: 8, slowMs: 8_000, lateMs: 3_000, answerMs: 10_000 };

export const RANKED_1V1 = {
  /**
   * Every time control a game has been played at. The ids are stored with each game (history, scoresheets, PGN, fair play's clocks), so an
   * id keeps its numbers for good: a new time gets a new id, and an old one stays here though no vote gives it any more (`voted`).
   */
  controls: [
    { id: "bullet", name: "Bullet", baseSeconds: 60, incrementSeconds: 1 },
    // (Voted until Dec 28.)
    { id: "bullet-blitz", name: "Bullet", baseSeconds: 120, incrementSeconds: 1 },
    { id: "blitz", name: "Blitz", baseSeconds: 180, incrementSeconds: 2 },
    { id: "blitz-rapid", name: "Blitz", baseSeconds: 300, incrementSeconds: 3 },
    { id: "rapid-7-2", name: "Rapid", baseSeconds: 420, incrementSeconds: 2 },
    { id: "rapid-10-0", name: "Rapid", baseSeconds: 600, incrementSeconds: 0 },
    // (Voted until Dec 28.)
    { id: "rapid", name: "Rapid", baseSeconds: 600, incrementSeconds: 5 },
  ] as readonly DuelControl[],
  /**
   * What the vote gives, by id, fastest first (Eric, Dec 28; docs/decisions/2026-12-28-duel-times.md). Its three zones are the first, the
   * middle and the last (Bullet on the left, Blitz in the middle, Rapid on the right); the two between are what neighbors' picks meet on.
   */
  voted: ["bullet", "blitz", "blitz-rapid", "rapid-7-2", "rapid-10-0"] as readonly string[],
  /** Neither player picks a zone: this control. */
  defaultControl: "blitz-rapid",
  /**
   * How long both players have to drag their pawn into a zone (Eric, Nov 25: "needs to be like 10s, or when both pick then it
   * instantly ends"; it was 5). Once both have picked, the vote closes `voteBothPickedMs` later (a changed pick still counts until
   * then), if that's sooner. docs/decisions/2026-11-25-duel-vote-and-chat.md.
   */
  voteSeconds: 10,
  /** Both picks in: the vote closes this long after the second (a beat to see both pawns land), never later than its own end. */
  voteBothPickedMs: 1_000,
  /** The "found" moment (the versus screen's), before the vote starts on the board. */
  versusMs: 2_500,
  /**
   * The vote's result, on the vote's own board (Eric, Dec 13: "it should flash the middle one green and then it should say which one
   * while still on that voting screen"): the zone the control belongs to flashes green (the 50 v 50 vote's pick: three blinks) and the
   * line says the control ("Blitz 3+2"). Was "Timer: Blitz 3+2" over the board until Dec 13. docs/decisions/2026-12-13-duel-start.md.
   */
  overlayMs: 1_500,
  /**
   * Then a countdown before White's first move window opens (Eric, Dec 13: "a 5-second countdown timer in the middle"): 5, 4, 3, 2, 1
   * over the board's middle, while each player can say a quick line from their pawn. The game's start is `overlayMs + countdownMs`
   * after the vote closes (one rule for every 1 v 1: ranked, the bot's, the town's, the residents', the Weekly Cup's).
   */
  countdownMs: 5_000,
  /** A game whose two players aren't both connected this long after it was made is called off (nothing recorded). */
  joinSeconds: 10,
  /** Each player's first move must come within this long (White's from the start, Black's from White's), or the game is aborted: no rank change. */
  firstMoveSeconds: 20,
  /** Your own clock's one low-time sound, as it passes this (Dec 30): `bulletSeconds` at Bullet's times, `seconds` at the longer ones. */
  lowTime: { bulletSeconds: 10, seconds: 20 },
  /** A drawn game's last position stays on the board this long, its reason in the status line, before the end page (Dec 30). */
  drawHoldMs: 1_200,
  /** After a draw offer is declined (or lapses with a move), its maker offers again only after this many more moves of their own. */
  drawOfferEveryMoves: 3,
  /** Accept and Decline take no tap for this long after the offer shows, nor a result's buttons after it does: they come up where other buttons, or the board, were, under a thumb on its way (Dec 30, Dec 31). */
  drawAnswerWaitMs: 600,
  /** A finished game's results stay up this long, then the game's object deletes everything it stored. */
  resultsKeepMinutes: 10,
  /**
   * Recording a finished game (server/duel-room.ts): tried at once, then 15 s after each try for the first four, then every
   * `recordRetrySeconds`, up to `recordRetryHours` after the game ended (as Squads' rewards: the outside review of Nov 10, finding 7);
   * the room waits to close for it that long (then it closes, and says so on the ops page).
   */
  recordRetrySeconds: 60,
  recordRetryHours: 24,
  /** A game played in Focus mode: its last position is held this long at most for the winner's champion, which only then loads (ms). */
  focusEndWaitMs: 1_500,
  /** In the queue: after this long, PLAY's search says "Expanding the search…"; a town table's offers Keep waiting and Play a bot (unranked). */
  fewPlayersSeconds: 45,
  /** A search the server fails under (an update restarts it) asks again this many times in a row, 2 s apart, before it says there's no match. */
  searchRetries: 10,
  /**
   * Pairing by the hidden rating, widening with the wait: two players meet when their ratings are within
   * `startRange + perSecond × seconds waited` (the longer wait's) `+ perRd ×` the larger of their two deviations, at most
   * `maxRange`. (A rating still being found, as in placements, is a guess give or take its deviation: a gap inside that
   * says nothing, so it shouldn't keep two players apart.)
   */
  match: { startRange: 100, perSecond: 10, perRd: 1, maxRange: 1000 },
  /**
   * Rank Protection's new accounts (Eric, Dec 2: "new accounts don't budge your rating as much if you lose ... we try to avoid pairing
   * proven accounts with new ones. New pairs with new even if rank disparity is higher between them"; docs/decisions/2026-12-02-rank-
   * protection.md; numbers reports/rank-protection.md). An account with fewer than `games` rated games is new (smurfs and fresh cheaters
   * are new accounts). A loss to a new account costs `lossShare` of its rank points (the hidden rating moves as ever: Glicko already
   * weighs a game against an unsure rating less). In the queue (core pairUp) two new accounts meet within the usual range plus `widen`;
   * a new account and an established one meet only once neither has anyone of their own kind in range and the longer wait is
   * `crossAfterMs` or more. Since Dec 3 (the ranked audit's issue 3: throwaway accounts as a supply of wins) an established player's win
   * over a new account gains `winShare` of its rank points too (core gainFromNew), so a new account moves the other side's rank less
   * either way until it has `games` games. And (#1195's review, S5: one-game throwaways, a new pair each time) an established player nets
   * at most `pointsPerDay` rank points from all new accounts together in `pair.windowHours`, what they lose to them counted (its delta
   * review, M2; core newCapped; server ranked.ts newToday). A farmer gains at most this much a day; it slows the farm, and doesn't end it.
   */
  newAccounts: { games: 10, lossShare: 0.5, winShare: 0.5, widen: 300, crossAfterMs: 20_000, pointsPerDay: 80 },
  /**
   * The same two accounts (Dec 3, the ranked audit's issue 3 and the online audit's 6: rank points farmed between friends' accounts;
   * docs/decisions/2026-12-03-ranked-farming.md; server ranked.ts pairToday): within `windowHours`, after `gamesPerDay` rated games
   * between them their next games are unranked (kept for fair play, nothing of either rank moves), and neither gains more than
   * `pointsPerDay` rank points from the other (the game that would pass it gains up to it). Those unranked games' win bonus (XP.win and
   * the win's or draw's PLAY_COINS.bonus) grows with the game's length, in full from `fullWinMinutes` (Dec 23; core pairWinShare;
   * docs/decisions/2026-12-23-pvp-pay.md).
   */
  pair: { gamesPerDay: 3, pointsPerDay: 40, windowHours: 24, fullWinMinutes: 3 },
  /**
   * Colors (Eric, Nov 25: "Color balance seems good"; docs/decisions/2026-11-25-duel-color-balance.md; core's firstGetsWhite): as a
   * pair is seated, nobody gets one color more than `maxInRow` games in a row when the other player can take it instead; then White
   * goes to the larger (Black games − White games) over each player's last `recentGames` ranked games; a tie, to the one who had
   * Black last; still tied, a coin flip. The rating has no White edge (expectedScore ignores color).
   */
  colors: { recentGames: 10, maxInRow: 2 },
  /**
   * The hidden rating: Glicko-1, each game its own rating period. A new player starts at `start` (never the account's Rating
   * from other modes, since Dec 3), with `startRd`; a new 50 v 50 or Squads rank from the player's ranked rating in another mode,
   * clamped to `seedMin`-`seedMax` (core mode-ranks.ts seedModeRating). The deviation shrinks with each game to `minRd`, and grows
   * back with idle days (`rdPerDay`: sqrt(RD² + c² × days)).
   */
  rating: { start: 1500, seedMin: 800, seedMax: 2400, startRd: 350, minRd: 60, rdPerDay: 18 },
  /**
   * The ladder (Eric, Oct 28: "Maybe we can do puzzle pirates for some actually, wood, silver, gold, paragon, illustrious,
   * sublime, radiant, pearlescent (top500), transcendent (top 100)"; "each tier has numbers 1-5 within it wood 5 being the
   * lowest"; "yes 80 per division"). Each tier has divisions 5 → 1 of `pointsPerDivision` points; one number places a
   * player: ladder = division index × 80 + points (Wood 5 0 = 0, Radiant 1 79 = 2799). 7 × 5 × 80 = 2800 = 7 × 4 × 100,
   * the old ladder's (Iron … Diamond) length, so a stored ladder keeps its meaning: each tier spans the same 400 points
   * the old tier in its place did (docs/decisions/2026-10-28-ranked-tiers.md). Each color is its emblem's main color,
   * readable as a pill on both themes (4.5:1; packages/core/test/ranked.test.ts).
   */
  tiers: [
    { name: "Wood", color: "#dcaa66" },
    { name: "Silver", color: "#b9c3cf" },
    { name: "Gold", color: "#f0b020" },
    { name: "Paragon", color: "#56c682" },
    { name: "Illustrious", color: "#86aeff" },
    { name: "Sublime", color: "#c096ff" },
    { name: "Radiant", color: "#ff7e68" },
  ] as readonly RankTierDef[],
  divisions: 5,
  pointsPerDivision: 80,
  /**
   * The top two tiers, no divisions, by place among the highest ladders: Pearlescent among the `top` 500, Transcendent
   * among the 100, and only from `topFloor` ladder points (the director's call, Oct 28: with few players the top 100
   * would otherwise be everyone). Your place is 1 + how many ladders are higher than yours (equal ladders share a
   * place). At `topFloor` or more but outside the top 500 you stay Radiant 1, your RP counting on past 80 ("Radiant 1 ·
   * 95 RP"). Where both hold, the smaller `top` (Transcendent) is the one shown.
   */
  topTiers: [
    { name: "Pearlescent", color: "#c8bed8", top: 500 },
    { name: "Transcendent", color: "#ab90ff", top: 100 },
  ] as readonly (RankTierDef & { top: number })[],
  /** The ladder points the top tiers need (Radiant 1's 80 RP: the end of the divisions). */
  topFloor: 2800,
  /**
   * Where the ladder sits on the hidden rating: Wood 5 0 points is `baseRating`, each point `ratingPerPoint` more (so
   * the top tiers' floor, 2800 points, is 2400). Unchanged by the Oct 28 tiers: a stored ladder means the same rating.
   */
  baseRating: 800,
  ratingPerPoint: 1600 / 2800,
  /**
   * Points a game: 2 × `perGame` × (the result − the expected result from the two hidden ratings), so ±`perGame` between
   * equals, more for beating someone stronger and less for beating someone weaker; plus `perRating` × (hidden rating −
   * the ladder's rating) after the game, the adjustment at most ±`maxAdjust` (a draw: half): so a player whose rank is
   * below their play climbs faster, and ranks settle where the hidden rating says. A win never takes points, a loss
   * never gives them. (Without the expected result, a player who keeps beating weaker ones climbed past their rating
   * for good, and two accounts trading wins reached the top tier, then Champion: reports/ranked-1v1.md.) No promotion
   * series and no demotion shields: crossing 80 points is the next division, falling below 0 the one before. Never below Wood 5 0.
   */
  points: { perGame: 20, perRating: 0.05, maxAdjust: 10 },
  /**
   * The first `games` rated games are placements ("Placement 2/5"), then the ladder starts from the hidden rating, at most
   * `maxLadder`: Radiant 5 0 RP (2400; it was Diamond 4 0 before the Oct 28 tiers, the same number).
   */
  placements: { games: 5, maxLadder: 2400 },
  // (Ranked's own coins (2.4/1.6/0.8 a minute, 20 games a day) are gone since Nov 25: a ranked game pays PLAY_COINS, as every
  // counted game does; docs/decisions/2026-11-25-play-coins.md.)
  /** Each ranked game's moves are kept this long (a reported player's games are checked from them), then deleted. */
  gamesKeepDays: 30,
  /** Clearing them (every 15 minutes): this many checked games at a time, each leaving the slow total its summary, at most `rounds` times a run. */
  gamesClear: { atOnce: 200, rounds: 10 },
  /**
   * The bot (unranked; on the player's device): Maia at the player's hidden rating (the bosses' human-like engine, its
   * own draw), Stockfish at that strength while Maia loads or above `maiaMax`. It thinks within `thinkMs` (never more
   * than `clockShare` of what its clock has left). An engine that hasn't answered `stallMs` past its think (an error, a paused or
   * hung worker) is given up on, and the bot plays a legal move at random, as a resident does while Maia is down.
   *
   * `draw`: how the bot answers your draw offer (Eric, Dec 2: a bot that never answered locked the game;
   * docs/decisions/2026-12-02-bot-draw-offer.md; `botTakesDraw` in @chessroyale/chess/duel). It answers `answerMs` after the offer,
   * as a person might, from a quick look by its Stockfish (`evalNodes`) if that's back by then, else from the material on the board.
   * Its expected score (0 to 1, 0.5 level; Stockfish's WDL, so 0.06 is about half a pawn): it takes the draw when clearly worse (below
   * 0.5 − `behind`) at any point; once `fromPly` plies are played, when level or worse (below 0.5 + `level`); with `fewPieces` or fewer
   * pieces besides kings and pawns, when no better than `fewLevel` above level. Otherwise it declines, so in the opening it plays on. With no
   * look in time: behind by `behindMaterial` or more (pawn 1, knight and bishop 3, rook 5, queen 9), or at most 1 ahead with few pieces once
   * `fromPly` plies are played.
   *
   * `sleptMs`: a page that hasn't looked at the bot's game for longer than this was asleep (it looks ten times a second, once a second in
   * a hidden tab): the bot's clock doesn't run for that time (Dec 30).
   *
   * `greetMs`: in the countdown before play (Dec 13), the bot says "Good luck!" or "Have fun!" from its pawn this long after the vote's
   * close (random in the range), with QUICK_CHAT.botStartChance odds, as a resident greets (scripts/residents/duel-client.ts).
   */
  bot: {
    maiaMin: 600,
    maiaMax: 2500,
    thinkMs: [600, 2600] as readonly [number, number],
    clockShare: 0.05,
    stallMs: 4000,
    sleptMs: 2000,
    draw: { answerMs: [600, 1100] as readonly [number, number], evalNodes: 40_000, behind: 0.2, level: 0.06, fromPly: 30, fewPieces: 4, fewLevel: 0.12, behindMaterial: 3 },
    greetMs: [500, 2500] as readonly [number, number],
  },
};

/**
 * The 1 v 1 bot's and the town bots' moves while Maia isn't there (loading, failed, late, a device that can't run it): a bot rated `upTo`
 * or under draws one of Stockfish's scored moves (chess botStandIn), from a search of `nodes`, small enough for a phone in a bullet game;
 * above it, Stockfish at its rating. Every value the bots use is here, as measured, and none is read from the bosses' stand-in
 * (BOSS_STAND_IN), so its changes never move a bot: that one is set against their powers and is far too loose for plain chess at 700 to
 * 900. And Stockfish at a bot's rating is weaker than Maia there from 900 up (8% at 1300)
 * (docs/decisions/2026-12-24-town-bots-no-maia.md; reports/town-bots.md).
 *   - `looks`: how many moves the search scores. `draw`: by the bot's rating (straight between the points, held past the ends), how many
 *     points of expected score worse a move is when it's a third as likely as the best.
 *   - `won`: rated over `above`, its best move worth `from` (0 to 1) or more: one of the engine's `first` moves only.
 *   - `maxLoss`: never a move giving away more points than this. `captures`: how many times likelier a capture is.
 */
export const BOT_STAND_IN = {
  upTo: 2500,
  nodes: 40_000,
  looks: 30,
  draw: [
    [600, 9.7],
    [700, 7.7],
    [900, 7.2],
    [1300, 6.9],
    [1500, 5.8],
    [2000, 4.6],
    [2500, 2.6],
  ] as readonly (readonly [number, number])[],
  won: { above: 1000, from: 0.99, first: 3 },
  maxLoss: 75,
  captures: 2,
};

/**
 * The season ladder (Eric, Nov 25: "a ladder board for all rank modes for the current season"; "scrollable to the top 200";
 * docs/decisions/2026-11-25-ladder.md). `season`: the season shown (none is stored yet: "Season 1" is everything so far). `size`:
 * the list's rows, one scroll, never a "next" page; your own row is pinned below it with your exact place wherever you are.
 * `cacheSeconds`: how long each Worker instance keeps a mode's rows and count (at most one read of them a minute per instance, however
 * busy); your own row is read for you every time and put in your copy of the list.
 */
export const LADDER = { season: 1, size: 200, cacheSeconds: 60 };

/**
 * The mode ranks (Eric, Nov 9-25: "one rank per mode"; "When you play a 50v50 or squads it also counts toward your rank for that
 * mode"; the design: docs/ideas/mode-ranks.md; the math: core's mode-ranks.ts). 50 v 50 ("crowd") and Squads each keep a rank on
 * 1 v 1's tiers, ladder and hidden-rating scale (RANKED_1V1), measured against the real players in the match outside your party.
 * - `placeWeight`: your result against each opponent is this share placement (ahead 1, equal ½, behind 0) and the rest engine score
 *   (your points a move against theirs). Squads: 1, "entirely on your placement" (Eric, Nov 16).
 * - `scoreBand`: points a move within this of each other are an equal score (½). A pair's points a move compare over the moves
 *   both played (each one's as it stood at the earlier one's last cut).
 * - `scoreMinMoves`: either of a pair with fewer counted moves than this: the score part is the place part.
 * - `fullField`: a whole match is worth this many 1 v 1 games, however many play: each opponent's weight is min(1, fullField / n),
 *   and the RP is scaled by min(1, n / fullField) (one other real player in a 50 v 50: half). 50 v 50's is 2 (was 3; Nov 30, the
 *   sim): the smaller step keeps more of a match's luck out of the hidden rating (rank correlation with true strength 0.63 → 0.71,
 *   reports/mode-ranks.md).
 * - `perMatch`: RP = 2 × perMatch × (your result − the expected) for a full field, as 1 v 1's perGame; the catch-up as 1 v 1's.
 * - `lossCatchUp`: on a loss, a catch-up that would deepen it (the rank above the hidden rating) counts min(1, lossCatchUp ×
 *   (expected − result)) of itself, so a near-expected finish costs little (a full loss among equals, 0.5 below: all of it).
 * - `placements`: counted matches before a rank shows (1 v 1 has 5); then placed from the hidden rating, at most Radiant 5 0.
 * - `spread` (PR 1b, Nov 30): how much luckier the mode is than a 1 v 1 game. Its expected score reads a rating gap `spread` times
 *   smaller (in 50 v 50 a gap of 900 is the edge 100 is in 1 v 1), so the hidden rating settles on 1 v 1's scale and the tiers,
 *   seeds and bot curve read it as they read 1 v 1's. Without it 50 v 50's true 900-2100 settled within 1425-1563 (76% in Paragon).
 *   Set to 1 ÷ the slope at which true strength settles at spread 1 (reports/mode-ranks.md: 50 v 50 0.11 with today's bot-like
 *   players, so 9; 0.40 if real players show 4 times the gap, so 2.5; Squads 0.94 once its equal places count as expected, so
 *   1.05); after launch, 1 ÷ the slope of players' settled mode ratings on their 1 v 1 ratings, times the spread they settled at.
 * - `shareSoften` (Squads): a member's share of the squad's result is min(1, (their deviation² + shareSoften²) ÷ (the squad's mean
 *   deviation² + shareSoften²)): a settled player with brand-new teammates still moves little (about 0.13 of a match with three),
 *   with teammates a little less sure (about 9 days away, deviation 80) almost fully (0.87). So teammates' RP can differ a little.
 */
export const MODE_RANKS = {
  crowd: { placeWeight: 0.7, scoreBand: 0.1, scoreMinMoves: 6, fullField: 2, perMatch: 20, lossCatchUp: 2, placements: 3, spread: 9 },
  squads: { placeWeight: 1, scoreBand: 0.1, scoreMinMoves: 6, fullField: 2, perMatch: 20, lossCatchUp: 2, placements: 3, shareSoften: 100, spread: 1.05 },
};

/**
 * Small 50 v 50s' daily limit on rank points (Eric, Dec 31: "that's fine"; docs/decisions/2026-12-31-small-50v50-limit.md; core
 * smallCrowdCapped, server mode-ranks.ts smallCrowdNet): every match stays ranked, but a player nets at most `pointsPerDay` rank points in
 * `windowHours` from all their 50 v 50s with fewer than `opponents` real opponents together, counted at the end of the match (core
 * crowdStayed). Losses count in full, and the hidden rating moves as ever. 1 v 1's twin: RANKED_1V1.newAccounts.pointsPerDay.
 */
export const SMALL_CROWD = { opponents: 10, pointsPerDay: 40, windowHours: 24 };

/**
 * Two accounts that both played from one device in the last `days` don't count as each other's opponents in 50 v 50's rank (Dec 31;
 * docs/decisions/2026-12-31-shared-device-50v50.md; server mode-ranks.ts sharedDeviceAccounts), as two in one party don't. Both are still
 * ranked against everyone else. `read`: the most accounts read for one player.
 */
export const CROWD_SHARED_DEVICE = { days: 30, read: 100 };

/**
 * Whether a mode's rank is recorded for players (PR 3, Nov 30: 50 v 50; PR 4: Squads). On for both since Dec 5 (Eric: "There's no
 * non-ranked modes available right now. Everything's just ranked by default"; docs/decisions/2026-12-05-mode-ranks-live.md, which says
 * what 50 v 50's rank rests on in the judges' scores). Off, a test server (TEST_SWITCHES "1": the e2e suite, local runs) still records
 * it; on or off, the kill switch PAUSE_MODE_RANKS rests it everywhere (server mode-ranks.ts modeRanksOn), and with it the mode's leave
 * lockouts. docs/decisions/2026-11-30-mode-ranks-pr3.md, 2026-11-30-mode-ranks-pr4.md.
 */
export const MODE_RANKS_LIVE: Record<keyof typeof MODE_RANKS, boolean> = { crowd: true, squads: true };

/**
 * A Squads result's rank on its screen (R2, Dec 5): it waits until its place can be compared with every other squad's (at most the rest
 * of its round), so the screen asks again every `waitAskMs` while the answer says `waiting`, for at most `waitMinutes` (then
 * the line points to the profile), and rests while nothing shows the rank.
 */
export const MODE_RANK_WAIT = { waitAskMs: 5000, waitMinutes: 15 };

/**
 * Rank Protection's points back (Eric, Dec 1 and 2; docs/decisions/2026-12-02-rank-protection.md; server rank-protection.ts): when a
 * person bans a player for unfair play, everyone who lost rank points to them in a ranked match gets those points back, once a match.
 *   - `crowdMatchMs`: a 50 v 50 result is in the banned player's match when it has their lobby code and ended within this long of
 *     theirs (a code is free again once its lobby closes, so the time tells two matches apart);
 *   - `placementLoss`: what a 1 v 1 placement game lost to them at even odds gives back, and the most one gives back (a placement
 *     moves no points: the loss lowers the placed rank through the hidden rating). It scales with the loser's expected score E in
 *     that game, from its `pre`: 2 × placementLoss × E, rounded (core placementBack), so 100 at even, 34 at E 0.17, 2 at E 0.01. A
 *     flat 50 could be farmed by losing placements to a much stronger partner: five lost to a 2300 placed a 1500 newcomer about 60
 *     lower and gave back 250 (the delta review of #1143, 2, Dec 2). Measured with core's rankedGame, a placement lost instead of
 *     scored as expected costs about 101 RP at even, 45 at E 0.17 and 4 at E 0.01, so the give-back stays at or under the real cost.
 *     One amount from the game's own odds, since re-placing without that game would replay every placement game;
 *   - `payBatch`: the give-backs one run pays at most, `payChunk` to a D1 batch with one read back (the rest wait for the next run:
 *     the ban's own, then the 15-minute schedule). A run is about 7 of D1's queries, and up to 100 more when a
 *     batch fails and is paid a row at a time;
 *   - `relistHours`, `relistMax`: the schedule lists again what each ban a person decided in the last `relistHours` owes (a game or
 *     result written after the ban), at most `relistMax` bans a run (2 statements each).
 * The kill switch PAUSE_POINTS_BACK rests the paying (the list of what's owed is still written with each ban, and paid once it's off).
 */
export const RANK_PROTECTION = { crowdMatchMs: 3 * 3_600_000, placementLoss: 100, payBatch: 50, payChunk: 25, relistHours: 24, relistMax: 50 };

/**
 * Leaving ranked games early (phase L1, 1 v 1; Eric, Nov 9: "Quitting during time control. Yeah, that's fine. Quitting
 * mid-game. Yeah, full loss."; docs/ideas/ranked-ladder.md section 4, docs/areas/ranked.md "Leaving"). The server
 * decides all of it from the game's own record (core's ranked-leaves.ts does the math); PAUSE_LEAVE_PENALTIES turns it off.
 *   - A **dodge**: leaving after the match is found, before both first moves (Abort, the vote, closing the app, no first
 *     move, never connecting). The game is called off as before (no result, no hidden-rating change), and the dodger loses
 *     `dodgeRp[0]` rank points, `dodgeRp[1]` from dodge level 2 on, with a lockout from ranked by their dodge level.
 *   - A **leave**: after the game starts, abandoning it (your clock ran out while you were gone and your opponent was there)
 *     or resigning before your `quickResignMoves`th move. A full loss, then `leaveRp` more rank points.
 *   - Both put a **mark** on your record: `window` is how many of your latest ranked games and dodges are counted.
 */
export const LEAVES = {
  /** Rank points a dodge costs: the first (dodge level 1), then from level 2 on. None in placements (no rank points yet). */
  dodgeRp: [5, 10] as readonly number[],
  /** Rank points a leave costs on top of the loss. */
  leaveRp: 10,
  /** The lockout from ranked after a dodge, in minutes, by the dodge level it brought (1, 2, 3, 4, 5 and up). */
  dodgeLockoutMin: [0, 5, 30, 120, 720] as readonly number[],
  /** The dodge level drops by one every this many hours without a dodge. */
  dodgeDecayHours: 12,
  /** Marks are counted among your latest this many ranked games and dodges. */
  window: 20,
  /**
   * The delayed queue: with at least `at` marks in the window, each ranked search waits `waitSec` before it can be paired
   * (the most `at` reached applies). From `noteAt` marks home's note also says "Finish ranked games to clear your leaves."
   */
  delayed: [
    { at: 3, waitSec: 120 },
    { at: 5, waitSec: 300 },
  ] as readonly { at: number; waitSec: number }[],
  noteAt: 5,
  /** With this many marks in the window, ranked is locked for `lockHours` from the latest mark. */
  lockAt: 8,
  lockHours: 24,
  /** Resigning before your this-many-th move is a leave (a dodge in disguise). */
  quickResignMoves: 3,
  /**
   * A player counts as gone (for who left: duel rules' conductOf) only once their last socket has been closed this long: a
   * phone backgrounding, a Wi-Fi to cellular handoff, a reload or a deploy's dropped sockets come back well within it. Within it,
   * an Abort pressed is the presser's own, and a flag is a plain loss.
   */
  goneGraceMs: 12_000,
  /** Home's note after a dodge ("You left before the game started: −5 RP") shows this long, unless a game comes after it. */
  noteMinutes: 30,
  /** A mark is kept this long, then the 15-minute cron deletes it. */
  keepDays: 90,
};

/**
 * Squads' server (phase 2; docs/areas/squads.md, "The server"): the lobby around the rules (`SQUADS`, below), its
 * parties, bot work and rewards. The lobby's life (results kept, idle, abandoned) is LOBBY_LIFE's; the queue's fill
 * time is MATCH_FILL_SECONDS, as for Crowd.
 */
export const SQUADS_LOBBY = {
  /** The drawn bracket on screen before round 1's matches begin (after the votes). */
  bracketIntroSeconds: 8,
  /**
   * Placement rewards (unranked), by placement: 1st, 2nd, 3rd-4th, 5th-8th: crates of the newest series (XP.rewardCrate since Nov 9),
   * each opened with a crate key. Each person on the squad still playing their seat when its placement is decided (not one who left,
   * nor a seat a bot has taken over); none in a lobby a test control touched. Coins since Nov 25: PLAY_COINS (its play coins and
   * `bonus.squads`, the placement's), paid with the game's XP; Squads' own placement coins are gone.
   */
  rewards: {
    1: { crates: 1 },
    2: { crates: 1 },
    3: { crates: 0 },
    5: { crates: 0 },
  } as Readonly<Record<1 | 2 | 3 | 5, { crates: number }>>,
  /**
   * A reward (and its results row) stays in the lobby's record until it's written (server/squads-do.ts): a failed write is tried again
   * this often, and the lobby waits to close for it up to `rewardRetryHours` past its closing time (then it closes, and says so).
   */
  rewardRetrySeconds: 60,
  rewardRetryHours: 24,
  /**
   * Fair play (docs/decisions/2026-12-02-squads-fairplay.md): a reward waits for its person's picks still with the judge (a match's
   * last half, judged on players' devices) at most this long after it's queued (ms). Its XP and coins arrive up to this much later.
   * A squad's reward waits as long for the engine server's check of a lone party's answer it rested on (botWork.loneSample), so the
   * hold must outlast one request to the engine server (ENGINE_SERVER.requestMs, 12 s) and a spot check's whole wait
   * (botWork.spotWaitMs, 15 s), each by 3 s for D1's count and the write (the outside review of Dec 17: at 12 s a slow check answered
   * after the crates were paid; squads-lone.test.ts holds the order). Was 12 s (3 × botWork.answerMs) until Dec 17.
   */
  fairHoldMs: 18_000,
  /**
   * The daily cap (the outside review of Nov 10, finding 5): at most this many lobbies a UTC day pay an account their placement's
   * crates; the next that day pay none (XP and coins as usual: PLAY_COINS), and the placement says so.
   * Checked as the reward is written (squads-do.ts writeReward), in the same statement. A squad of one party and bots
   * (SquadsRecord.unvouched) is paid its crates as any (Eric, Nov 10; docs/decisions/2026-11-10-boss-and-lone-devices.md), its coins by
   * the solo rule since Nov 25 (no placement bonus: docs/decisions/2026-11-25-play-coins.md).
   */
  rewardsPerDay: 5,
  /**
   * Squad bots' engine work (the bot engine's top moves for a board), done on players' devices first (Eric's computing
   * priorities): `perJob` devices each (computers before phones, devices outside the match before those in it), their
   * answers compared. The lobby waits `graceMs` after the first answer for the second (or `graceFactor` of the first's time),
   * `answerMs` for any; two that disagree go to the engine server (a restricted search of their moves, at `serverNodes`) or a
   * third device, and the device that was wrong gets a strike (`strikes` and it gets no more work). A second answer after the
   * grace is compared when it comes: disagreeing, the engine server's verdict strikes the one further from it. A bot whose candidates aren't in
   * `fallbackMarginMs` before its deadline (no devices, none answering) plays from the server's own quick look
   * (material two moves deep and mate in one: no engine), `fallbackScale` turning its pawns into expected score. A
   * device holds at most `maxInFlight` unanswered jobs at once (a phone fewer: its battery), so a slow one is never
   * buried; with every device busy, a job goes to fewer devices, or none.
   */
  botWork: {
    /** The bot engine's search a job asks for (nodes), the same on every device. */
    nodes: 250_000,
    perJob: 2,
    maxInFlight: { computer: 4, phone: 2 },
    graceMs: 400,
    /** The second answer's grace is at least graceMs, or this share of the first's own time (as JUDGES.graceFactor). */
    graceFactor: 0.5,
    answerMs: 4_000,
    serverNodes: 400_000,
    strikes: 2,
    fallbackMarginMs: 1_500,
    fallbackScale: 0.6,
    /**
     * A lone party's word (ROADMAP, "Launch readiness" 7: a lone device's word where a reward rides on it): this share of the bot work
     * settled on one party's answer with no other party's device up (the squads it moves are `unvouched`, and still paid their crates,
     * Eric, Nov 10) is also searched on the engine server (its moves and the server's quick look's, at `serverNodes`). Drawn from the
     * lobby's own seed and the job, so an app can't tell which. JUDGES.soloBlame points or more off it: a strike, no crates for the
     * squads it moved, and a watch case (docs/decisions/2026-12-17-squads-lone-sample.md). About 0.03 cents a search; 0 turns it off.
     */
    loneSample: 0.15,
    /**
     * The engine server picks its own top moves too (ROADMAP, "Launch readiness" 7; the outside review's finding 3): a verdict on two
     * answers that disagree, a spot check of a lone answer and a lone party's sample each ask this many of the server's quick look's
     * moves (squads-bots.ts fallbackTop) that no answer listed, so its numbers can name a better move the devices left out. Past the
     * container's 8 moves the search goes in groups that share the first answer's best (engine.ts serverJudgeAt, 1.5 searches' nodes).
     */
    loneExtra: 3,
    /**
     * A same-move token's or a brilliant's verdict settled on one party's word (`how` "one") waits for the engine server's spot check
     * (its numbers then decide, and a device JUDGES.soloBlame points or more off is struck), at most this long after it was asked; with
     * no answer by then, the device's answer stands (docs/decisions/2026-12-17-squads-server-top.md).
     */
    spotWaitMs: 15_000,
  },
  /**
   * The test controls (Eric): "Next round" in a match, and a test lobby that starts at round 2 or the final (with its
   * own clock). Admins (ADMIN_EMAILS) only, or anyone where the Worker variable SQUADS_TEST is "1" (local and e2e,
   * never production); false removes them everywhere, server too.
   */
  testControls: true,
  /** A test lobby fills with bots this long after it opens (time to join it). Not `start=votes`: that fills at once. */
  testFillSeconds: 5,
  /**
   * A Mercenary test lobby that starts after round 1: the bracket's intro lasts this long (seconds), so there's time
   * to shop with the test wallet (SQUADS.mercenary.testWallet) before the first match.
   */
  testShopSeconds: 30,
  /**
   * "Cheat lines" (Eric, Oct 12; test controls only, never for players): the engine's top `moves` in the position you
   * are choosing in, searched on your own device at `nodes` (the same Stockfish as the power-up hints), drawn as
   * arrows. It never touches scoring, bots or the server.
   */
  cheatLines: { moves: 3, nodes: 300_000 },
  /**
   * Who's watching a board, and jumping to your next one (Eric, Oct 14). Each screen tells the lobby which board it
   * shows full size, only when that changes; the lobby sends everyone the viewers of the boards that changed, at most
   * once every `coalesceMs` (so a lobby of 32 switching boards can't flood anyone). Over the board, up to `shown` pawns,
   * then "+N". "Jump to my next board" (Relay) is `jumpToNext` on a device that hasn't set it, and moves you
   * `jumpAfterMs` after your move (time to see your piece land: your move shows nowhere else until the half ends).
   */
  watching: { coalesceMs: 1000, shown: 4, jumpToNext: true, jumpAfterMs: 600 },
  /**
   * Move replay on screen (Eric, Nov 5; the rule's free time: SQUADS.replaySecondsPerMove). Coming back to a board, the
   * moves played there since you last played it land one by one: the first `firstMs` after your half begins, then one
   * every `stepMs`, the last held until the extra free time is over (SQUADS.replaySecondsPerMove a move, so it always fits).
   * `mode`: the replay button's setting on a device (an account) that hasn't set it: off (Eric, Nov 5, round 2: the
   * button steps off, the last 2 moves, all of them). A name tag over each moved piece: `tagChars` letters at most,
   * then "…".
   */
  replay: { mode: "off" as "off" | "two" | "all", firstMs: 150, stepMs: 450, tagChars: 12 },
  /**
   * The countdown tick (Eric, Nov 5: in the free seconds it "makes you panic"): once a second while your squad's real
   * bank has this many seconds or fewer left and you still have a move to make; never in the free seconds.
   */
  tickBankSeconds: 5,
  /** A party (an invite code or link, up to SQUADS.partyMax): closes after this long with nobody in it. */
  partyIdleMinutes: 60,
  /** A party in line asks the matchmaker again this often while it's busy. */
  partyRetryMs: 3_000,
};

/**
 * The God King's effects in the shop UI (the shop's effects tab, the locker's "From the shop" and their buttons; Eric, Nov 8): off
 * hides them only. Nothing is deleted: the catalog (shop.ts), owned records and the database stay as they are.
 */
export const GOD_KING_SHOP = false;

/**
 * The God King's Last Stand warning, as the blundered move lands (the red "??"): ours, made in code (app: `god-king-sounds.ts`). It
 * replaced a CC0 8-bit alarm and copies its four warbling beeps over an impact, with the harsh top taken out (Eric, Dec 2: "turn it to
 * about half of the volume it is now ... a little obnoxiously loud"; "They should just be trying to match what we already have").
 * - `sound`: "W4", the faithful copy (Eric, Dec 2: "W4 is good", of W4, W5 a touch rounder and W6 a touch lower).
 * - `level`: its loudness, where 1 is half the old alarm's as the ear weighs it (6 dB down), a little under a move's knock. Louder or
 *   softer: this one number (0.7 is 3 dB down).
 */
export const GOD_KING_WARN: { readonly sound: "W4"; readonly level: number } = { sound: "W4", level: 1 };

/**
 * The shop's Chat packs tab (Eric, Nov 8: "the chat packs go away"). Off hides the tab and every pack in the shop, and the
 * quick-chat picker offers only the free default lines. Nothing is deleted: owned packs still send (their lines work for
 * whoever has them), and the server keeps its records and purchase code.
 */
export const CHAT_PACKS_SHOP = false;

/**
 * The crate opening (Nov 24; docs/decisions/2026-11-24-crate-open-build.md; app `crate-open/`). Presentation only: the roll, the odds
 * and what's won are the server's.
 */
export const CRATE_OPEN = {
  /**
   * How long the strip spins (ms), each strip (a crate's, and Fischer Random's second). 4 s: the director's call from the mockup's
   * recommendation (Nov 24; it was 6.2 s, 4.8 s for the second): "2.7 s is a little quick for a crate, and 6.2 s with the open's extra
   * 3 s makes the whole thing long." One number, so Eric can change it.
   */
  spinMs: 4000,
  /**
   * The pull-back before a crate's strip spins (Eric, Nov 27: "like a rubber band style where the slot of items looks like it's pulled
   * back slightly before going full speed into the normal shuffle spin"): the strip, drawn and still, eases `pullPx` against the
   * spin's direction over `pullMs`, then lets go at full speed. Before each strip (the one an Open tap starts, and since Dec 6
   * Transcendent's second strip); every beat after it keeps its timing from the spin's first frame.
   */
  pullMs: 280,
  pullPx: 16,
  /**
   * How long the strip shows, still, before its pull-back (Eric, Dec 2: "You click open on a crate. It waits until it's fully ready, and
   * then it loads, and it sits there and shows, doesn't ... move at all. Then it starts and does its little slingshot startup
   * animation"; "it's not a consistent feel"). The strip waits unseen under "Opening…" for the server's answer, its sounds and its fonts,
   * shows, and holds this long from its first frame, the same every time, before the pull-back. Before each strip: Transcendent's
   * second strip too since Dec 6 (Eric, opening a Mythic Crate: "it goes way too fast ... it actually waits for like 2 seconds before it
   * spins and properly loads"), waiting unseen after its banner for its ride drawings.
   */
  stillMs: 400,
} as const;

/**
 * The bonus crate (Eric, Nov 24: "like League of Legends does this ... a crate and key combo in addition to whatever item you get ...
 * it's a 25% chance, and then every crate possible that exists, even ones that have been retired, just evenly spread ... And if it
 * requires a key, though, then we need to give it a key as well"; docs/decisions/2026-11-24-bonus-crate.md; core `bonus-crate.ts`,
 * the server's opens). Every crate opening (a series crate's, a boss crate's) rolls it on the server, in the same op as the item, and
 * since Dec 23 the bonus crate opens right there: its item is yours, and no crate or key goes into your inventory
 * (docs/decisions/2026-12-23-bonus-crate-opens.md). It never rolls another (Eric: "you can't just keep crating into other crates").
 */
export const CRATE_BONUS = {
  /** The chance an opening also gives a bonus crate, opened on the spot: a bonus item. */
  chance: 0.25,
} as const;

/**
 * What a crate item's purity draws (Eric, Dec 5: "the blemishing just looks really bad"; core's `purityLook`,
 * docs/decisions/2026-12-05-purity-looks.md). 90%+ shines, 80% to 89.9% sparkles, 25% to 79.9% is clean, under 25% a blemish
 * grows to `maxCover`% of the item, and exactly 0% is one darker shade. The roll and its odds don't change, only the drawing.
 */
export const PURITY_LOOK = {
  /**
   * Blemishes on (Eric may later say "no blemishes"). Off: under 25% draws clean, and exactly 0% draws a scatter of small round
   * dots (by the item's seed) in place of the darker shade.
   */
  blemishes: true as boolean,
  /** The lowest purity (as shown) that sparkles, and the lowest that's clean (below it, the blemish). */
  sparkleFrom: 80,
  cleanFrom: 25,
  /** The blemish's share of the item (%) just above 0%: it grows evenly from none at `cleanFrom` to this. */
  maxCover: 20,
};

/**
 * The Crate + Key Bundle's drop (Eric, Dec 21: "The 3 crates should drop on top of each other in a stack… then it says underneath like what
 * you got… put the 3 keys next there in a cool style"; app components/BundleDrop.tsx). Presentation only: the crates and keys are the
 * server's. Each crate falls as the crate opening's box does (`dropMs`, then a squash and a small hop), one after another; then the keys
 * fan in beside the stack one by one, then the words fade in. Times in ms from the drop's first frame.
 */
export const BUNDLE_DROP = {
  /** A crate's fall, as the crate opening's box (crate-open/timeline.ts `dropMs`): its landing sound's thud is timed to it. */
  dropMs: 260,
  /** Its squash and hop after it lands. */
  settleMs: 320,
  /** From one crate's drop to the next's. */
  crateGapMs: 330,
  /** After the last crate lands, the first key starts. */
  keysAfterMs: 220,
  /** A key's fan-in, and from one key's to the next's. */
  keyMs: 380,
  keyGapMs: 120,
  /** After the last key settles, the words fade in, over `wordsMs`. */
  wordsAfterMs: 80,
  wordsMs: 260,
};

/**
 * Spring Crate #1 (Eric, Dec 17; docs/decisions/2026-12-17-spring-crate.md; core's crates.ts). Its strip and Transcendent odds are the
 * Winter Crate's, written on the crate itself; what's tunable here is the Carrot sword's own color roll.
 */
export const SPRING_CRATE = {
  /**
   * The Carrot sword's color odds, out of 100 (Eric: "always orange, except a 10% chance of yellow and 10% of a light-medium purple").
   * Its color comes from these, never from the usual item colors (crates.ts CARROT_COLORS).
   */
  carrot: { orange: 80, yellow: 10, purple: 10 },
} as const;

/**
 * The boss crates' random riders (Eric, Dec 5; docs/decisions/2026-12-05-boss-crate-riders.md; core's `RIDER`, crates.ts). The five
 * crate riders (`CRATE_RIDES`) come only from boss crates, through a rider tile on the strip. A boss's own ride, won from its own
 * crate's Transcendent spin, always comes in one of `exclusiveColors`, and nothing else can roll Rainbow, Gold Leaf, Aurora or Galaxy.
 */
export const BOSS_CRATE_RIDERS = {
  /** The rider tile's weight on a boss crate's strip, out of 100 ("I'd rather it be 2%"), taken from Common's 40. */
  tile: 2,
  /** The share of boss-crate opens that tease (presentation only): the strip teeters on a rider tile, then goes on to the winner. */
  tease: 0.1,
  /** How likely each tease is (Eric: "it either like shoots, or it like bounces back, or it like moves forward and it misses it"). */
  teases: { shoot: 1, back: 1, miss: 1 },
  /**
   * A boss's second ride's share of its crate's Transcendent spin, out of 100, by item id (Dec 30: the unicycle 20, so 0.4% a crate, and
   * the Honey Wand the other 80, 1.6%). A ride not listed shares what's left: all 100 (2% a crate) where it's its boss's only one.
   * Leave at least one ride of each boss unlisted: with every one listed, these shares are ignored and the rides split the spin evenly.
   */
  rideShares: { unicycle: 20 } as Readonly<Record<string, number>>,
  /** The boss's own rides' colors from its own crate, each as likely (Eric, Dec 5: all five of the mockup's). */
  exclusiveColors: ["pearl", "rainbow", "gold-leaf", "aurora", "galaxy"] as readonly string[],
} as const;

/**
 * The Mythic Crate (Eric, Nov 9: "the exceedingly rare crate"; Nov 10: "that one secret crate... the super secret item is the banana
 * suit"; docs/decisions/2026-11-27-banana-suit-prize.md; core's `MYTHIC_CRATE`). Every opening is a Transcendent spin over the series
 * crates' Legendary (80) and Mythic (20) items, plus its secret prize. Rolled only on the server, held and opened with a key as a
 * series crate.
 */
export const MYTHIC_CRATE_ODDS = {
  /** The Banana Suit's chance per opening, out of 100, taken from the Mythic share (20): the other Mythic items share the rest. */
  bananaSuit: 2,
} as const;

/**
 * The lights round Santa's Board and the three winter boards (Dec 19; core boards.ts christmasLights): whether a few of their bulbs dim
 * softly now and then (on the compositor; off under prefers-reduced-motion). Their colors are core boards.ts CHRISTMAS_PALETTES.
 */
export const CHRISTMAS_BOARD = {
  twinkle: true,
};

/**
 * The Claus Crate (Eric, Dec 17: "a prize for Santa is it's a crate, limit 1 per account"; docs/decisions/2026-12-17-claus-crate.md; core's
 * `CLAUS_CRATE`): beating Santa in the Holiday Dungeon gives it, at most one per account ever (the server's `grantClausCrate`). Every opening
 * is a Transcendent spin, out of 100: Santa's Sleigh, Santa's Board, a Mythic item, or a Legendary item (Eric: "the sleigh 10%, a
 * mythic 20%, and then 70% it's a legendary item"; Dec 19, the board: "we'll just call it a 5% chance", taken from the Legendary part,
 * docs/decisions/2026-12-19-boards-in-the-locker.md), each tier's items sharing its part evenly. It opens with no crate key, and it's never
 * sold or listed unowned.
 */
export const CLAUS_CRATE_ODDS = {
  sleigh: 10,
  board: 5,
  mythic: 20,
  legendary: 65,
} as const;

/**
 * The champions that are ready for players, by their ids in the app's champion-voices.ts: the Shop's random champion (`SHOP.champions.roll`)
 * and the Welcome Champion Capsule (`WELCOME_GIFT.championCapsule`) both draw from them. To change one alone, give it its own list there.
 */
const READY_CHAMPIONS: readonly string[] = ["storm-wizard", "ninja", "reina", "god-queen", "goose", "bunny", "baboon", "turtle", "sumo", "t-rex", "octopus", "stargazer"];

/**
 * The Shop tab's page (Eric, Nov 9: his mockup, our art; docs/decisions/2026-11-09-shop-page.md). The Crate Key card sells for coins
 * since Dec 3 (core's keyPrice; docs/decisions/2026-12-03-keys-for-coins.md); the crate cards and the bundle since Dec 13 (core's
 * offerPrice; docs/decisions/2026-12-13-crates-for-coins.md). A card with no crate to sell (`cardCrates`) says "This crate isn't out yet."
 */
export const SHOP = {
  /**
   * A discount on everything in the shop (0.5 = 50% off; 0 = none: no ribbons, no struck prices). 0 since Dec 3 (was the beta's 0.5;
   * docs/decisions/2026-12-03-keys-for-coins.md): a price struck through that was never charged is a deceptive former-price comparison
   * once the key sells for coins (FTC, 16 CFR 233.1). A real sale sets it for its time, against the prices players were charged.
   */
  discount: 0,
  /**
   * Full prices in coins (Eric, Nov 18: 100 coins = $1, a key 100 = $1, crates 50-75 "as long as it's something we can easily tweak
   * later"; the payments design, section 8: docs/decisions/2026-11-17-payments-design.md). The page shows them struck through, the
   * discounted price beside them (`shopPrice` in shop.ts); the beta's discount ends when real money turns on.
   */
  prices: { key: 100, hunchess: 50, gift: 75, beta: 75, spring: 75, boss: 200, bundle: 400 },
  /**
   * The God King effects' prices in coins, by item id (Holy Light, the starter, is free). Nov 18: 400-600 became 300-400 (the
   * payments design's table 8; each old price p is now p / 2 + 100: 400 → 300, 500 → 350, 600 → 400).
   */
  godKing: { "king-storm": 300, "king-hellfire": 400, "king-void": 400, "king-emerald": 350 } as Readonly<Record<string, number>>,
  /**
   * The limited, rotating items: a gold clock on their card. None since Dec 3 (was the Gift and Beta crates;
   * docs/decisions/2026-12-03-keys-for-coins.md): nothing in the shop rotates or leaves on a timer yet, so the clock said something
   * untrue. An item goes here only while it really leaves the shop when its time is up.
   */
  limited: [] as readonly string[],
  /**
   * The bundle's crates: each this likely to be a Mythic Crate (only Legendary and Mythic items), otherwise one of the crates the cards
   * sell (`cardCrates`), each as likely. Rolled by the server as it's bought (core's rollBundle; server accounts.ts buyShopCrates).
   */
  bundleMythicChance: 0.05,
  /** The Crate + Key Bundle (Dec 13): its crate keys and its crates (each rolled as `bundleMythicChance` says). */
  bundle: { keys: 3, crates: 3 },
  /**
   * The series crate each crate card sells (Dec 13; docs/decisions/2026-12-13-crates-for-coins.md), by its price's id: the Winter Crate
   * (the card called "Gift Crate" until Dec 13) and the Beta Crate. No HunChess Crate exists yet, so its card has none and says
   * "This crate isn't out yet."; give it one here (a CRATES id) once it does. The bundle draws its crates from these. The Boss Crate card sells a
   * random boss's crate (core's rollShopBoss).
   */
  cardCrates: { gift: "winter-1", beta: "beta-001", spring: "spring-1" } as Readonly<Partial<Record<"hunchess" | "gift" | "beta" | "spring", string>>>,
  /**
   * The board keeper's boards in the town shop (Dec 12; docs/decisions/2026-12-12-town-shop-boards.md), in coins, placeholders (Nov 28):
   * a basic board's colors and a rank board's (bought once you have ever reached its rank). `SHOP_FREE` doesn't apply: a board always
   * costs its coins, as a crate key does (core's boards.ts `boardPrice`).
   */
  boards: { basic: 150, rank: 400 },
  /**
   * A random champion in a random color (Dec 21; core champions.ts): its price in coins (Eric: 500 on Dec 22, 250 since Dec 30) and the
   * champions in the roll, each as likely. A champion is sold only once he's listed, so one still for testers stays out. Empty: nothing is on sale and the button says so.
   */
  champions: { price: 250, roll: READY_CHAMPIONS },
};

/**
 * Buying coins (Eric, Nov 17-18: "Everything costs coins even the packs, so you can earn coins to buy them"; refunds "hassle free";
 * the payments design, docs/decisions/2026-11-17-payments-design.md; its storage, PR 5: docs/decisions/2026-11-26-purchases-storage.md,
 * core's payments.ts, server purchases.ts, docs/areas/payments.md). One coin on screen; only coin packs cost money (USD, 100 coins
 * = $1). The server keeps bought coins apart (each purchase's unspent coins) and spends earned coins first. Nothing is sold yet:
 * Stripe comes with the design's PR 8.
 */
export const PAYMENTS = {
  /**
   * The coin packs (Eric's OK, Nov 17): `cents` is the price before tax (Stripe Tax adds it where we're registered), `coins` what it
   * credits. A purchase stores its pack's coins and cents as they were at checkout, so changing a pack here never changes one made.
   */
  packs: [
    { id: "coins-200", coins: 200, cents: 199 },
    { id: "coins-520", coins: 520, cents: 499 },
    { id: "coins-1100", coins: 1100, cents: 999 },
    { id: "coins-2300", coins: 2300, cents: 1999 },
    // (6,550 since Dec 13, from 6,000: Eric, "I think it should be honestly like 30% extra"; its "+30%" chip is the coin pop-up's own
    // math. The id stays: purchases store their pack's id, coins and cents. docs/decisions/2026-12-13-coin-reveal-and-best-value.md.)
    { id: "coins-6000", coins: 6550, cents: 4999 },
  ] as readonly { id: string; coins: number; cents: number }[],
  /** The one currency (Stripe's code). A paid session in any other is never credited. */
  currency: "usd",
  /**
   * Coin packs on sale (the design's PR 12: Eric turns it on after his own real purchase and refund). The server's switch since Dec 3
   * (the money review's first change; purchases.ts `salesOpen`): while it's off, every Buy is greyed with "Coin packs aren't on sale
   * yet", no age band is asked or stored, and no checkout is recorded (core's buyAnswer, `onSale`), and the Handbook's Prices section
   * says so. A test server (TEST_SWITCHES: local, the e2e, staging) sells through its stand-in checkout whatever this says.
   */
  live: false as boolean,
  /** A purchase's unspent coins can be refunded for this many days after it was paid (24-hour days from the payment). */
  refundDays: 14,
  /** A refund's optional comment (the refund message's box): at most this many characters, stored in `refunds.comment`. */
  commentMax: 500,
  /**
   * A refund whose money failed to send (its row `pending`) is sent again by the Worker's 15-minute schedule for this many hours after it
   * was made (Dec 3, the money review's issue 5; purchases.ts retryRefunds): inside Stripe's 24 hours, while the same idempotency key
   * still can't refund twice. After that it waits for support, and a chargeback on it doesn't count (the terms' carve-out).
   * **Keep it below 24:** Stripe forgets a key after 24 hours, so a later retry could pay twice.
   */
  refundRetryHours: 23,
  /** At most this many pending refunds sent again a run. */
  refundRetryPerRun: 20,
  /**
   * A deleted account's sales records (its purchases and refunds, kept as the shared deleted account's) and the admins' log of them are
   * erased this many years after each sale (Dec 3, the money review: the privacy policy said 7 and nothing erased them; purchases.ts
   * eraseOldSales, the Worker's schedule). Tax records; the privacy policy reads it.
   */
  salesKeepYears: 7,
  /** At most this many of each erased a run (a delete by rowid, so a big backlog goes over several runs). */
  salesErasePerRun: 500,
  /**
   * Item returns (Eric, Dec 2: "we'll just give everyone 2"; payments PR 9): an account may return this many coin shop items in all, for
   * its whole life, each for the coins it cost (back where they came from: a purchase still paid gets its share back, the rest is
   * earned). No time limit, and no money moves, so they don't count toward the hold.
   */
  itemReturns: 2,
  /**
   * Back from Stripe's page while the payment is still being confirmed (Dec 23): the app asks again every `soonMs`, `soon` times, then every
   * `laterMs`, `later` times, and whenever the page is looked at again.
   */
  paidAsk: { soonMs: 2000, soon: 5, laterMs: 15_000, later: 20 },
  /** How long the checkout waits for Stripe's script, then for its form, before it goes to Stripe's own page instead (Dec 30). */
  stripeWaitMs: 5000,
  /**
   * Who may buy (Nov 26, payments PR 6; the design's section 9; core's buyAnswer, the server's buyStatus and recordCheckout): signed in,
   * 16 or older by the age band answered at the first Buy, 16-17 at most `minorCapCents` a month, in `countries`, not held, not closed.
   *   - `minAge`: under it, never (FTC v. HoYoverse, Jan 2025). `adultAge`: under it, the monthly cap. Both whole years, counted from
   *     the birth month and year the device asks, the birth month itself not yet complete (core's buyBandOf: 16 from the 1st of the
   *     month after the 16th-birthday month; only the band is posted, never the date).
   *   - `minorCapCents`: the most an account in the 16-17 band spends a calendar month, on the packs' prices before tax (what the
   *     packs show), counted from its checkouts that month (pending ones too but the one still open, which a new Buy replaces; less what
   *     refunds returned of the price, before tax too, never below 0 a checkout). The month turns when the XP day does
   *     (XP.dayStartUtcHour UTC on the 1st: midnight Pacific standard time; 1 am in summer, 10 pm the evening before in Hawaii), never
   *     the device's clock.
   *   - `askAgainMonths`: an under-18 band is asked again this long after it was answered, and may then go up one band at most.
   *   - `countries`: where packs are sold, by the request's country (`request.cf.country`); PR 8 checks the card's too.
   *   - `notIn`: regions of those countries where packs aren't sold ("CA-SK", as Cloudflare's country and `request.cf.regionCode` give them;
   *     docs/decisions/2026-12-25-sales-tax.md). A region Cloudflare doesn't know: sold, as its country is.
   *   - `checkoutMinutes`: a checkout stays open this long: its Stripe session's `expires_at` (PR 8, Dec 13: 31, since Stripe refuses
   *     less than 30 minutes by its own clock, and a session must never outlive what "open" assumes). One open at a time per account: a
   *     new Buy closes the open one first (expired at Stripe, then expireCheckout).
   */
  buyers: {
    minAge: 16,
    adultAge: 18,
    minorCapCents: 5000,
    askAgainMonths: 6,
    countries: ["US", "CA"] as readonly string[],
    notIn: ["CA-SK", "CA-MB"] as readonly string[],
    checkoutMinutes: 31,
  },
  /**
   * The quiet flag (Eric, Nov 18: "three refunds ... a 90-day hold on trading and purchasing"; the design's section 3 and call 4):
   * refunds and chargebacks count together, all time (`users.refund_count`); the `after`th starts a hold of `days` days on buying coins
   * (and trading, when it exists), and each one after it starts the days again. Its line names no reason. A greyed Buy's taps while held
   * are counted (`users.held_taps`, for the admins' Payments tab), at most one each `tapGapMs` an account.
   */
  hold: {
    after: 3,
    days: 90,
    tapGapMs: 60_000,
  },
  /**
   * A closed account (the 2nd chargeback; the design's section 4 and call 5): its data is kept `keepDays` days so an admin's Reopen
   * (the Payments tab, PR 10) can undo the closing; from then on Reopen shows greyed with why. 24-hour days from `closed_at`.
   * Once they pass, the Worker's 15-minute schedule erases it as "Delete account" erases it (account-data.ts eraseClosed, Dec 2):
   * at most `erasePerRun` accounts a run, each in its own batch, so a run stays well inside D1's limits. Its email and Google id are kept
   * hashed from the closing until `barYears` years after that erase (purchases.ts `closed_identities`, Dec 2), so a new account made with either can't buy
   * (it plays as any other): as long as the sales records that hold its chargebacks (the privacy policy's 7 years).
   */
  closed: {
    keepDays: 90,
    erasePerRun: 5,
    barYears: 7,
  },
  /** The admins' Payments tab (`/admin/payments`, PR 10): each list (refunds, chargebacks, holds, closures) shows this many rows a page. */
  admin: {
    pageRows: 25,
  },
  /**
   * The coin screen (PR 7; the design's sections 8 and 10): each pack says "or about N games of play" at `coinsPerGame` (the average
   * player's game: 15 minutes of PLAY_COINS.perMinute is 27, plus about 8 of bonus), and "Play to earn" says about `coinsPerGame ×
   * gamesPerHour` coins an hour (140). Tweak them from `reports/coin-report.md`.
   */
  screen: {
    coinsPerGame: 35,
    gamesPerHour: 4,
  },
  /**
   * The coin reveal (Eric, Dec 13: "it starts making a pile of however many coins you got ... it shows your normal pile, and then it adds
   * next to it your little bit of bonus"; the app's screens/CoinReveal.tsx): back from Stripe with coins credited, a pop-up where coins
   * drop onto the pack's pile, then onto the bonus pile beside it, as the counts run up. One coin drawn for every `coinPer` coins, at
   * least `minCoins` on the pack's pile (one on a bonus pile), at most `coinsMax` a pile (a 6-5-4-3-2-1 heap); each coin starts
   * `coinGapMs` after the one before and falls for `fallMs`; the bonus pile starts `pauseMs` after the pack's last coin lands. A clink
   * at most every `clinkGapMs`, as the end screen's coin strip.
   */
  reveal: {
    coinPer: 200,
    minCoins: 3,
    coinsMax: 21,
    coinGapMs: 80,
    fallMs: 420,
    pauseMs: 300,
    clinkGapMs: 90,
  },
} as const;

/**
 * Friend trades (Eric, Dec 14 and 16; docs/decisions/2026-12-16-friend-trades.md; core trades.ts, server trades.ts): two friends move
 * locker copies to each other, a trade both ways or a gift one way. Any money is between them, off our site: we sell no items, take no
 * fee and pay nothing out. The server's rules read these; the app shows the same numbers.
 */
export const TRADES = {
  /** The switch. Off: only admins trade (both sides), so Eric can try it on the live site first. */
  enabled: false,
  /** Copies a side at most (the window's fixed slots). */
  maxItems: 6,
  /** A device trades once its sign-in is this old (a new sign-in, a thief's included, waits; the owner has time to notice). */
  sessionHours: 72,
  /** No trading for this long after an email or a Google account is added to the account (a new way in). */
  wayInDays: 7,
  /** An account this new doesn't trade yet, however it signed up. The waits run at once: the one that ends last counts. */
  newAccountDays: 7,
  /** A copy that came into a locker after a coin purchase waits this long from that purchase (a card dispute comes mostly in a month). */
  boughtDays: 30,
  /** A copy got by a trade waits this long before it can be traded on (a stolen account's items stay where support can find them). */
  receivedDays: 7,
  /** An open trade nobody has changed for this long ends (expired). */
  openHours: 72,
  /** Open trades an account may be in at once. */
  openPerAccount: 10,
  /** How long a finished trade's record is kept (a stolen account's case is looked into by hand: it covers a late card dispute too). */
  keepDays: 400,
  /**
   * Crates whose items never trade (the Welcome Crate's ride is everyone's starter, always left out: core trades.ts NEVER_CRATES). The
   * Claus Crate's (Dec 17): Santa's prize is one per account, so its sleigh and gifts stay with the account that beat him, and a farm of
   * accounts can't pool them into one (docs/decisions/2026-12-17-claus-crate.md).
   */
  lockedCrates: ["claus-1"] as readonly string[],
  /**
   * Items that trade even from a crate in `lockedCrates` (Eric, Dec 19: "this Santa one would be an example of a tradable one"): the
   * Claus Crate's Santa's Board (its item id `christmas-board`). docs/decisions/2026-12-19-boards-in-the-locker.md.
   */
  lockedCratesExcept: ["christmas-board"] as readonly string[],
  /** Countries (Cloudflare's code) where coins don't buy crates or crate keys (Belgium: paid crates with tradeable items are gambling there). */
  noCrateBuying: ["BE"] as readonly string[],
  /** How often an open trade window asks for the other side's changes. */
  pollMs: 3000,
  /**
   * The emailed check (Eric, Dec 25; docs/decisions/2026-12-25-trade-check.md): an account receives this many copies in trades and gifts in
   * `checkDays` days, then confirms with a code emailed to it before it receives more. Confirming starts the count again.
   */
  checkEvery: 18,
  checkDays: 7,
  /** The Payments tab lists the accounts that confirmed this many times or more in this many days (a list only). */
  checkListed: 2,
  checkListDays: 30,
} as const;

/**
 * Scoresheets (item trackers; Eric, Dec 14-17; notes/briefs/item-trackers.md "THE DESIGN NOW"; core scoresheets.ts,
 * docs/areas/scoresheets.md): etchings on a copy that count what you do in games. One buy, the Forge from the town shop's blacksmith
 * walrus, gives a random tier; a crate opening of a forgeable item may come with one. Built behind `enabled` (off: only admins).
 */
export const TRACKERS = {
  /** The switch. Off: only admin accounts buy and use forges and see etchings counted; crate openings roll none for anyone else. */
  enabled: false,
  /** The Forge's one price, in coins (earned coins first, as every coin buy). */
  forgePrice: 500,
  /** The Forge's tier odds, out of 100 (a paid random reward: shown wherever it's sold, as crates' odds are). Also a crate etching's. */
  tierOdds: { silver: 60, gold: 28, platinum: 10, transcendent: 2 },
  /** The chance a crate opening's forgeable item comes with an etching of its own (the item's crate slot; tier by `tierOdds`). */
  crateChance: 0.25,
  /** Slots an item shows: the crate's one and two forged singles, or a forged Transcendent taking all three (so up to 4/3 with a crate one). */
  slots: 3,
  /** A copy a forge was used on waits this long from then before it can be traded (coins bought with money can't leave through it). */
  forgedTradeDays: 30,
  /**
   * How long each game's counts stay listed by game (etching_games), so a person's ban can take back what the banned player's games
   * added; after this they're folded into each etching's total and can't be taken back. Longer than a review takes (the lock reads 30 days).
   */
  voidDays: 90,
  /**
   * The 1 v 1's pop (Dec 17; Dec 30): how long a worn etching's count shows by the player's clock, fading in and out within this time (ms).
   * Pops that come together show one after another, at most `popsWaiting` in a strip (the one showing is the first).
   */
  popMs: 3200,
  popsWaiting: 3,
  /** The 1 v 1's etchings card tapped (it closes): the board takes no press where it was for this long (ms), so a double tap on it never plays a move. */
  cardRestMs: 300,
  /** An etching pops for the first this many captures (or other counts) a game adds to it, then stays quiet (Eric, Dec 30: once a game). */
  popsPerGame: 1,
  /** Round numbers: a count passing one always pops, a touch grander, and the end page says it. These, then every `roundEvery`. */
  roundCounts: [100, 500],
  roundEvery: 1000,
} as const;

/**
 * Quick chat in matches and in the lobby before them (preset phrases and emoji only; see DECISIONS.md, "Quick chat
 * in matches" and "Lobby chat"). The server enforces the limits; the app mirrors them to gray out its buttons.
 */
export const QUICK_CHAT = {
  /** One message every this long… */
  minGapMs: 3_000,
  /** …and at most this many in this long. */
  burstMax: 5,
  burstWindowMs: 30_000,
  /** The same line as your last one, again within this long, is dropped. */
  repeatMs: 30_000,
  /** The feed keeps the last this-many messages (the computer's panel shows them all; a phone's split the newest few). */
  feedSize: 30,
  /** The server keeps this many lines (both teams together) to send a player who reconnects. */
  logSize: 60,
  /** An emoji floats above its sender's row on the scoreboard this long. */
  emojiFloatMs: 2_400,
  /** The soft tick for a team message, at most this often; its level is a fraction of the clock's tick (itself softer than a move). */
  tickGapMs: 400,
  tickLevel: 0.25,
  /** Bots chat a little: at most this many lines a minute across every bot in the lobby. */
  botMaxPerMinute: 3,
  /** "Good luck!" as the match begins: the odds, and how many bots at most. */
  botStartChance: 0.9,
  botStartMax: 2,
  /** "Nice move!" after a great crowd move (the move played lost at most this many points): the odds. */
  botGreatMoveChance: 0.3,
  botGreatMoveLoss: 1,
  /** "GG" at the end: the odds, and how many bots at most. */
  botEndChance: 0.9,
  botEndMax: 2,
  /** A bot's line comes this long after the moment (ms, random in the range), like a person typing. */
  botDelayMs: [1_500, 6_000] as readonly [number, number],
  /**
   * The queue's lobby chat (before the match): "Hi all!" as the bots take their seats. The odds, how many bots at
   * most, how long after they sit down (ms, random in the range) and how far apart. Short: the full grid shows only
   * FRONT_DOOR.fillShowMs (1.8 s) before the votes, and Solo's whole queue is MATCHMAKING.soloFillMs + soloHoldMs
   * (3.1 s). The same per-minute cap as every bot line (botMaxPerMinute), so the match's own "Good luck!" makes it
   * three at most.
   */
  botLobbyChance: 1 as number,
  botLobbyMax: 2,
  botLobbyDelayMs: [300, 900] as readonly [number, number],
  botLobbyGapMs: 500,
  /**
   * Solo 50 v 50 only (Eric, Nov 1: "have the bots just chatting still"): after each of your team's moves, with these odds,
   * a teammate bot says one of these (everyday picks every player has, to the team), within botMaxPerMinute. Online
   * matches don't use it (their bots keep the moments above).
   */
  botChatterChance: 0.35,
  botChatter: ["trust-crowd", "defend-king", "go-mate", "wow", "oops", "px-happypawn", "px-brilliant", "px-trophy", "px-crown", "px-blunder"] as readonly string[],
  /** The queue's lobby chat on a phone: the feed shows at least this many whole lines (more when there's room). */
  lobbyFeedLines: 2,
  /**
   * The profile's picks (Quick chat and emoji): the lines and emoji a player sees in their games, in their order.
   * At most this many lines, and this many emoji (one row on a phone's full-width chat, no scrolling). Lines were 10 until Dec 13 (Eric:
   * "I have lines 10 out of 10… 7's fine"), then 8 the same day (Eric: "I like the way you put them inside of the chess pieces
   * [squares], so I guess we need to make it 8"): the 1 v 1's start shows them as buttons along your third rank, one a square, a to h.
   * A stored list longer than this is read as its first `maxLines` (cleanChatPickList), so nothing needed moving; a stored 7 stays 7.
   */
  maxLines: 8,
  maxEmoji: 8,
  /**
   * Everyone's picks until they choose their own (new and existing players alike): free lines and emoji only. Dec 13: the three crowd
   * lines ("trust-crowd", "defend-king", "go-mate") left the defaults with the cap of 7; anyone can still pick them. With the cap of 8
   * (the same day), "Let's go!" came in: it fits any game, and above all the 1 v 1's start, where these lines are buttons.
   */
  defaultLines: ["good-luck", "have-fun", "lets-go", "nice-move", "wow", "oops", "gg", "thanks"] as readonly string[],
  /** Our pixel emoji (core/chat.ts PIXEL_EMOJI, since Dec 3: no system emoji in chat). */
  defaultEmoji: ["px-happypawn", "px-crown", "px-knight", "px-rook", "px-trophy", "px-brilliant", "px-blunder", "px-clock"] as readonly string[],
  /**
   * The lines a finished game's chat offers (ranked 1 v 1's end page, Nov 25: Eric, "do you think this chat box makes any sense?", its
   * mid-game lines, "Good luck!" and "Defend the king!", after the game). The free pack's sporting lines; your emoji picks stay.
   */
  postGameLines: ["gg", "well-played", "thanks", "rematch"] as readonly string[],
  /**
   * Shop prices of the packs, in coins (everything is free while SHOP_FREE is on). Nov 18: halved, 200-300 to 100-150 (the payments design).
   * The three emoji packs are retired since Dec 3 (off sale while they're redrawn in our pixel art: chat.ts `retired`); their prices stay
   * here for when they come back.
   */
  packPrices: {
    godking: 150,
    winter: 100,
    spicy: 125,
    "emoji-chess": 100,
    "emoji-winter": 100,
    "emoji-royal": 150,
  } as Readonly<Record<string, number>>,
} as const;

/**
 * Bots chat in the home page's global chat, so it isn't empty during the beta (Eric, Oct 9, 2026). Every bot line is
 * tagged "bot". **Eric wants this off when the game goes live: set it to false.**
 */
export const GLOBAL_CHAT_BOTS: boolean = true;

/**
 * The home page's global chat (a computer's right column, under Playing now): preset lines only, like quick chat.
 * See DECISIONS.md, "Global chat on the home page".
 */
export const GLOBAL_CHAT = {
  /**
   * One message per account every this long (the server enforces it; the app only mirrors it). 5 s since typed chat (Eric, Nov 7;
   * it was 30 s for the quick chips).
   */
  gapMs: 5_000,
  /**
   * The global chat's server-wide cap (Eric, Nov 7): at most `capCount` messages in any `capWindowMs` across every player. A message
   * past it waits its turn in line (it shows a moment late, never out of order) for at most `queueMs`; past that the sender hears
   * "Chat is busy, try again." and nothing is kept.
   */
  capCount: 5,
  capWindowMs: 1_000,
  queueMs: 10_000,
  /** A typed message's most characters, after tidying (the town square's count: an emoji is one, a `:name:` code its letters). */
  maxChars: 80,
  /** The server keeps this many lines for newcomers, and the panel shows at most this many. */
  keep: 50,
  /** Lines older than this aren't shown any more. */
  maxAgeMs: 24 * 60 * 60_000,
  /** With GLOBAL_CHAT_BOTS on, a bot says something about this often (ms, random in the range) while someone has it open… */
  botGapMs: [30_000, 90_000] as readonly [number, number],
  /** …and the first this soon after someone opens it when nobody had it open. */
  botFirstMs: [4_000, 15_000] as readonly [number, number],
  /**
   * Someone has the chat open while their app has asked for it within this long. It asks with the live line (every
   * FRONT_DOOR.livePollMs on the home screen), so no new request or socket.
   */
  watchMs: 15_000,
} as const;

/**
 * Typed chat (Eric, Nov 7; docs/decisions/2026-11-07-typed-chat-column.md): players type in the global chat and in a match's and its
 * lobby's chat, signed in (guests read), each player's opt-in (off by
 * default) and the filter. **The one switch back:** false brings the quick chips back everywhere (the global chat's Lobby / Yours /
 * Emoji tabs, a match chat's phrase picks) and the server takes preset lines only, as before Nov 7.
 */
export const CHAT_TYPED: boolean = true;

/**
 * The town square's chat (Eric, Oct 28: "I think it actually is totally fine to allow typing"): typed messages (the other chats too
 * since Nov 7: CHAT_TYPED). Signed-in players only (accounts are 13 and older); the server enforces
 * every number here and the app mirrors them. The room holds its lines in memory only (the live hub), never stored.
 * The kill switch is the Worker variable PAUSE_TOWN_CHAT (pauses.ts). docs/decisions/2026-10-28-town-chat-typing.md.
 */
export const TOWN_CHAT = {
  /** The most characters in a message, after trimming. */
  maxChars: 80,
  /** One message per account every this long. */
  gapMs: 15_000,
  /** The same message (case, spaces and punctuation aside) not again from the same account within this long. */
  repeatMs: 60_000,
  /**
   * A line leaves the room this long after it was said, and the app's log drops it then too (Eric, Oct 28: "keep up to 5 minutes of
   * chat actually"): so Report and a moderator's Remove work on any line a player can still scroll back to. Was 60 s.
   */
  lineMs: 300_000,
  /** A newcomer gets at most this many of the latest lines. */
  keep: 12,
  /**
   * The most lines a device keeps (Eric, Oct 28: "5 minutes, or 100 messages, whichever it hits first"): the oldest go first. The
   * server's own cap is `holdMax`.
   */
  deviceMax: 100,
  /**
   * The most lines the room holds at once (all said within `lineMs`); the oldest go first past it. Kept at 300 when `lineMs`
   * went from 1 to 5 minutes: a device keeps `deviceMax` (100) of the newest, so the room needs only more than that to cover
   * every line one can show, and the hub hands its whole room to each Worker instance every `readCacheMs`, so a bigger one costs
   * every read.
   */
  holdMax: 300,
  /**
   * Each Worker instance reuses the room as it last read it for this long (the live poll's `?town=N`), so the live hub
   * is asked at most this often per instance however many players read.
   */
  readCacheMs: 2_000,
  /**
   * A boss challenged from the town (Eric, Nov 2: town/shops/challenge.ts): the server posts "Ann challenged Alfil!" as its battle
   * starts and "Ann beat Alfil!" / "Alfil beat Ann." as it finishes, and a player's start line waits while one of theirs is still
   * unfinished (no spam). The room forgets an unfinished one after this long (memory only: a restart forgets them all too).
   */
  challengeOpenMs: 86_400_000,
  /**
   * An account's "Ann challenged Alfil!" lines are at least this far apart (the town audit, M2, Dec 4: a script's start and finish in a
   * loop put 20 of the server's lines in the chat in 290 ms). A line's life in the room (`lineMs`), so an account never has two of them
   * showing; a challenge begun sooner posts no start line. Its result line needs a battle the server counted (BOSS_TOKENS.minutes by its
   * own clock: server boss-tokens.ts `endSoloBattle`), so that one can't come faster either.
   */
  challengeGapMs: 300_000,
  /**
   * A town challenge's battle surrendered (resigned) after this many of your moves or more posts "Ann surrendered to Alfil after 15
   * moves." (Eric, Nov 2); fewer is a quit: no line, and the challenge stays unfinished (the no-spam rule).
   */
  challengeSurrenderMoves: 10,
  /**
   * "Ann has entered the town." (Eric, Nov 12: "we have to wait for someone to say something… when you join… it should say… has entered
   * the town"): the server's line when a player's pawn appears in the town, once per visit. Back within this long of their last beat (a
   * reload, a quick trip home or to a shop's game) is the same visit: no line.
   */
  enterRejoinMs: 120_000,
  /**
   * A busy town doesn't flood: after an "entered" line, more arrivals within this long are held and go out as one line when it's up
   * ("Ann and Bo entered the town.", "Ann, Bo and 3 others entered the town."): at most one such line per this long.
   */
  enterBurstMs: 6_000,
} as const;

/**
 * Away in the town square and its rooms (Eric, Nov 7: "after a few min put zzz with no text box… then boot after 10 min of not
 * moving or in the background either one"; on #542: 1 and 5 minutes, and guests get 30 seconds). Any input counts as being there (a tap, a drag, a key, the wheel, walking). The
 * server keeps who's in the town (live hub, town-here.ts) from each device's beat and drops a pawn by the same numbers, so a
 * hidden phone that runs no timers still leaves. docs/decisions/2026-11-07-town-afk.md.
 */
export const TOWN_AFK = {
  /** A "zzz" floats over your pawn, for everyone, after this long with no input (Eric, on #542: 1 minute, was 3). */
  zzzAfterSec: 60,
  /** Out of the town (home, "You've been dropped from the town") after this long with no input (Eric, on #542: 5 minutes, was 10). */
  bootAfterSec: 300,
  /** Out after the page has been in the background this long without a break (Eric, on #542: 5 minutes, was 10). */
  hiddenBootAfterSec: 300,
  /** Stripe's payment form open over the town holds both for this long at most: nothing typed in its frame is heard here, and a bank's app
   * puts the page in the background (Dec 30). They count from the form's end, or from this. */
  payHoldSec: 900,
  /** A device in the town tells the server where it is this often while it's visible (and at once on a change). */
  beatSec: 5,
  /** No beat for this long: the server counts the device as in the background since its last beat (a hidden phone sends none). */
  silentAfterSec: 20,
  /** The most other players one device is told about. */
  maxShown: 100,
  /**
   * A guest (not signed in, where accounts can be made) walks round the town (its rooms too) this long, counted while the page is
   * visible and across visits in one page load; then "Make an account to keep exploring" (Eric, on #542: "like 30 seconds").
   */
  guestTownSec: 30,
} as const;

/**
 * The town's map as the server checks a device's word against it (the town audit, S1, Dec 4: `/api/town/here` took any square from 0 to
 * 999 and any seat). The app's plan is the truth (town/street-plan.json, read through town/plan.ts and world.ts TABLES); a test there
 * checks these agree with it.
 *   - `cols`, `rows`: the plan's squares west to east and south to north (a square is 0 to `cols` - 1, 0 to `rows` - 1);
 *   - `tables`: the park's chess tables, [c, r] each, in the plan's order (a beat's seat names one by its place here). A table's two
 *     stools are the squares west and east of it (`stoolSquare`).
 */
export const TOWN_MAP = {
  cols: 54,
  rows: 54,
  tables: [
    [19, 33], [26, 33], [15, 31], [19, 31], [26, 31], [30, 31],
    [15, 26], [19, 26], [26, 26], [30, 26], [19, 24], [26, 24],
  ] as readonly (readonly [number, number])[],
} as const;
/** The square of a park table's stool (0: west of the table, 1: east), or null for no such table. */
export const stoolSquare = (table: number, stool: 0 | 1): { c: number; r: number } | null => {
  const t = TOWN_MAP.tables[table];
  return t ? { c: t[0] + (stool === 0 ? -1 : 1), r: t[1] } : null;
};

/**
 * Ranked at the park's tables (Eric, Nov 27; docs/areas/town-square.md, "Ranked at the tables"): a 1 v 1 found from a table is shown
 * at that table while it lasts, its two players seated there, and anyone in the town can watch it (server town-tables.ts).
 */
export const TOWN_TABLES = {
  /**
   * A table's match is let go after this long whatever its game says (a lost "it's over"): past the longest real game (Rapid's ten minutes each, its
   * vote and overlay), so a lost word holds a table and hides its two from the town's walkers for at most this long (#1027's review, N3).
   */
  matchMaxMinutes: 90,
  /** The most watchers one 1 v 1 takes at once (its spectator view). */
  watchersMax: 50,
  /**
   * The longest message a watcher may send (characters): its hello is about 30. Anything longer, a second hello or anything but a hello
   * closes its socket unread (#1027's review, S1: anyone can watch, so nothing a watcher sends may cost the players' clocks).
   */
  watchMessageMax: 100,
  /** The park's chess tables (the app's TABLES, town/world.ts; a test there checks they agree): a beat may name only these (N4). */
  parkTables: TOWN_MAP.tables.length,
  /** The longest a pair found from a table waits for the town to seat them before they hear their game's code (ms; matchmaker.ts). */
  seatWaitMs: 1500,
  /** How often a Cancel pressed while its pair is being seated looks again whether the seating is done (ms; matchmaker.ts, R1). */
  cancelPollMs: 25,
} as const;

/**
 * A refused watch (the town's spectator view, `?watch=1`): its socket opens and closes at once with one of these codes and its reason
 * (#1027's review, S5: a refused upgrade carries no reason); the app shows the reason and stops trying. `notAllowed`: a guest (S6), or a
 * game not found from the town; `full`: TOWN_TABLES.watchersMax watching already.
 */
export const WATCH_REFUSED = { notAllowed: 4003, full: 4029 } as const;
/** Watching needs an account (the director's call on #1027's review, S6): a guest's refused watch, and the table card's greyed Spectate. */
export const WATCH_GUEST = "Make a free account to watch.";

/**
 * Chat moderation (docs/decisions/2026-10-16-chat-moderation.md; docs/areas/chat.md): a moderator's chat bans and how
 * long their decisions are kept. Chat is preset lines only; the free text players see is display names, which the
 * server's filter checks (server/src/text-filter.ts).
 */
export const CHAT_MOD = {
  /** The chat bans a moderator can give, in days (and one with no end). */
  banDays: [1, 7, 30] as readonly number[],
  /** A lobby reads a chatting player's ban again at most this often (and always as they join). */
  recheckMs: 30_000,
  /** A moderator's decision about a player is deleted this many days after it ended (a chat ban with no end stays). */
  keepDecisionsDays: 180,
  /**
   * The scheduled prune of a chat report's words (chat-mod.ts pruneChatMod) looks back this many days past keepDecisionsDays, so it
   * reads only the reports that just came due, never every old one again. It runs every 15 minutes; this is slack for an outage.
   */
  pruneReachDays: 30,
} as const;

/**
 * Friends and invites (docs/decisions/2026-10-15-friends-and-invites.md; docs/areas/accounts.md): add a friend from their profile
 * (they accept or decline), invite anyone to your lobby or Squads party, block. Signed-in accounts only, where signing
 * in is set up. The server enforces every number here.
 */
export const FRIENDS = {
  /** Friends one account can have. */
  max: 200,
  /** Friend requests one account has waiting for an answer at once. */
  maxPendingSent: 50,
  /** A request nobody answered is dropped after this many days. */
  requestDays: 30,
  /** Friend requests one account can send in a day. */
  requestsPerDay: 30,
  /** Players one account can have blocked. */
  maxBlocked: 500,
  /** Invites one account can send in an hour. */
  invitesPerHour: 60,
  /** Inviting the same player again: not sooner than this. */
  reinviteMs: 30_000,
  /** An invite stays open this long (in the friend's list, and as a toast while it's new), then it's gone. */
  inviteMinutes: 10,
  /** The friends list refreshes this often while it's on screen (and at once when something new arrives for you). */
  refreshMs: 60_000,
  /** A new invite's toast stays this long unless it's tapped (the invite stays in the list until it expires). */
  toastMs: 20_000,
  /** The computer's live panel lists at most this many friends who are online. */
  panelMax: 8,
  /** The friends page's player search (Eric, Nov 11): it asks once a name has this many characters… */
  searchMinChars: 2,
  /** …this long after the last keystroke… */
  searchDebounceMs: 250,
  /** …and shows at most this many players (names starting with what was typed, any case). */
  searchMax: 6,
} as const;

/**
 * The bench (/bench, admins only; docs/areas/fairplay.md): a volunteer plays the practice bot twice, once on their own and once passing every
 * move through a second board by hand, and the seconds of each move are kept on their device.
 */
export const BENCH = {
  /** Both games' time control (RANKED_1V1.controls), with no vote: long enough that copying by hand never runs the clock out. */
  control: "blitz-rapid",
  /** A game stops once they've made this many moves, so that both fit in about ten minutes. */
  moves: 25,
  /** A game left with fewer moves than this isn't kept. */
  atLeast: 15,
  /** The numbers are read from this ply on: before it, people play the openings they know. */
  fromPly: 12,
  /** A move with no touch of the board in its turn, made within this (ms), was a premove. */
  premoveMs: 300,
  /** The last move stays on the board this long before the page comes back (ms). */
  holdMs: 1_200,
} as const;

/**
 * Ranked 1 v 1's test ladder (Eric, Dec 11: "I just want to be able to queue 1v1, bots sit and join ... a button that just says like
 * win ... I want to like climb the ladder, see how everything feels"; server/src/test-ladder.ts, docs/decisions/2026-12-12-test-ladder.md):
 * an admin who switched it on for their own account (Settings, "Testing") meets the server's own bot in ranked 1 v 1, and may end a game
 * with Win or Lose. Only that account's rank moves; the game is kept marked as a test, fair play never reads it, and the account is left
 * out of the public ladder (LEFT_OUT).
 */
export const TEST_LADDER = {
  /** The search before the bot sits down (ms, a random wait in this range): about what a busy queue takes. */
  waitMs: [2000, 5000] as readonly [number, number],
  /** The bot's hidden rating: the tester's own, give or take up to this, so each game is about an even match (as the queue pairs). */
  ratingSpread: 60,
  /** The bot as an opponent in the rank math: a settled, established player (no Rank Protection halving). */
  botRd: 60,
  botGames: 100,
  /** Its pick in the vote after the vote opens, and each move's think (ms), as a resident's (RESIDENTS.duel.pickMs). */
  pickMs: [1500, 5000] as readonly [number, number],
  moveMs: [700, 3000] as readonly [number, number],
  /** A move never takes more than this share of the bot's clock left, so it doesn't flag in Bullet. */
  clockShare: 1 / 30,
  /** The bot's seat id (no account has it: account ids are 16 random characters), and the name a profile's recent games give it. */
  botId: "test-bot",
  recentName: "Test bot",
  /** Its name in the game when no resident is there to lend one (a test server). */
  fallbackName: "Practice Bot",
} as const;

/**
 * Friend bots (Eric, Nov 20: "some bots on my friends list that like have random activity showing ... as real as we can get"): test
 * accounts an admin adds to their own friends list from /admin/ops, whose presence is worked out from the time and each bot's id
 * (server/src/friend-bot-schedule.ts): no timers, no writes. docs/decisions/2026-11-20-friend-bots.md.
 */
export const FRIEND_BOTS = {
  /** Bots one "Add friend bots" makes for the admin who asked (again: the missing ones only). */
  count: 8,
  /** A bot's sessions a day, on average: each bot's own number, somewhere in this range. */
  perDay: [2, 6] as readonly [number, number],
  /** A session lasts this many minutes (short ones more often). */
  sessionMinutes: [10, 60] as readonly [number, number],
  /** Each bot's local time: hours from UTC, one of these (US time zones: their evenings are busiest). */
  utcOffsets: [-5, -6, -7, -8] as readonly number[],
  /** How likely a session starts in each local hour, 0 to 23 (relative: evenings most, nights least). */
  hourWeights: [0.35, 0.15, 0.08, 0.05, 0.04, 0.05, 0.12, 0.3, 0.4, 0.45, 0.5, 0.55, 0.65, 0.6, 0.55, 0.6, 0.75, 0.9, 1.3, 1.7, 1.9, 1.8, 1.4, 0.8] as readonly number[],
} as const;

/**
 * Players' ages (Eric, Dec 24; before it, the age gate of Oct 16). Signing up says the rule and asks nothing; the coin shop asks a birth
 * month and year at the first Buy, and an answer under the age closes the account, which is deleted `closedDays` days later unless support
 * reopens it. player-age.ts; docs/decisions/2026-12-24-sign-up.md.
 */
export const PLAYER_AGE = {
  /** The youngest age that may have an account, in whole years. */
  min: 13,
  /** Where the law sets another age: by country and region (ISO 3166-2, as Cloudflare gives them). Quebec: 14. */
  byRegion: { "CA-QC": 14 } as Readonly<Record<string, number>>,
  /** The question's years go back this far from this year (newest first, none chosen to start with). */
  years: 100,
  /** An account closed for its player's age is deleted this many days later, by the Worker's 15-minute schedule. */
  closedDays: 7,
  /** The question asked back ("Is that right?") takes no Yes for this long, so a double tap on Continue can't confirm. */
  sureMs: 800,
  /** The browser it was closed on makes no new account for this many hours. */
  browserHours: 24,
} as const;

/**
 * The admin pages (fair play's, payments', ops') and the admin APIs (Dec 3, the accounts audit): an admin's session counts as an admin's
 * there only for `sessionHours` after its sign-in (server admin.ts adminSession); after that the pages ask them to sign in again. The game's
 * own admin touches (the test switches, the boss's test trigger) keep the ordinary session.
 * `toolsShown` (Dec 30): whether an admin's own tools and perks show in the game without being asked for. False at the public opening
 * (docs/launch-checklist.md): an admin then plays as a player does until they turn them on in Settings (Testing, "See the game as a
 * player"). Each device keeps its own choice (app admin-tools.ts).
 */
export const ADMIN = {
  sessionHours: 12,
  toolsShown: true as boolean,
  /**
   * The cookie that tells the server a device's choice, on its requests and its games' sockets alike: "0" as a player, "1" with the tools;
   * none, `toolsShown`. Only a device that has made the choice has it (app admin-view.ts), and it only ever takes an admin's extras away
   * (server admin.ts playsAsAdmin).
   */
  viewCookie: "hc_tools",
} as const;

/**
 * The Control Room (Eric, Dec 31: "it would have to be very well protected"; server control.ts, docs/areas/control-room.md). `askSeconds`: how
 * long the server's one question for a passkey lasts; `addSeconds`: the one for a new device, which its approval by another device must fit in
 * too; `setupCodeMin`: the shortest set-up code it takes; `bodyMax`: a request's most bytes,
 * unless its route names its own; `keysMax`: devices at once; `wrongCodes`: wrong set-up codes an hour, then none is taken, right or wrong;
 * `doorShown`: how many of the last sign-ins and device changes Devices lists.
 */
export const CONTROL = {
  askSeconds: 120,
  addSeconds: 600,
  setupCodeMin: 20,
  bodyMax: 65_536,
  keysMax: 6,
  wrongCodes: 5,
  doorShown: 20,
} as const;

/**
 * Beta testers (Eric, Dec 23: "50,000 tokens to start marked internally as a beta play tester"; server testers.ts, the admins' Testers
 * tab): the starting `coins` its form is filled in with and the most it takes (`coinsMax`), and the note's length.
 */
export const TESTERS = {
  coins: 50_000,
  coinsMax: 100_000,
  noteMax: 200,
} as const;

/**
 * Launch (Dec 3, the accounts audit): `launched` turns true in the PR that opens the game to players (ROADMAP.md, "Launch readiness"). While
 * it's true, `server/test/launch-flags.test.ts` fails if wrangler.jsonc still lets the test accounts' service token in
 * (TEST_ACCOUNTS_CLIENT_ID), the test switches are on, or the health view shares a test
 * token: "back to empty before launch" stops being a comment to remember.
 */
export const LAUNCH = {
  launched: false,
} as const;

/**
 * Sign-in codes by email (server/accounts.ts; the accounts audit of Dec 3, docs/decisions/2026-12-03-signin-codes.md and, since its review,
 * 2026-12-03-long-codes.md). A code works `codeMinutes` and once. While one is live, a new request for the address emails that same code
 * again (never a new one, so a stranger's request never voids the owner's), at most `sendsPerHour` an hour and one per `resendSeconds`; the
 * hour's last send keeps the code working until the hour is up. `wrongPerDay` wrong codes for one address in a day (24 hours from its
 * first wrong code) are all a 6-digit code may be tried with: the last of them ends the live code, and every code emailed to the address
 * for the rest of that day is `longLength` characters (core's sign-in-code.ts; a guess is about 1 in 10^15). A wrong code never ends a
 * long one, so nothing a stranger does locks the owner out. `sendsPerIpMinute`: the most codes one caller's address may ask for in a
 * minute, counted by Cloudflare at the edge (wrangler.jsonc's SIGNIN_LIMIT carries the same number; never stored).
 */
export const SIGN_IN = {
  codeMinutes: 10,
  resendSeconds: 30,
  sendsPerHour: 5,
  wrongPerDay: 10,
  longLength: 10,
  sendsPerIpMinute: 5,
  /** Turnstile's check hasn't said anything this long after it started (app TurnstileCheck.tsx): the box says it couldn't check the browser. */
  checkWaitMs: 15_000,
  /** Getting an account back by an email typed at sign-up and never confirmed (server typed-emails.ts): how long the username is asked for, and an address's wrong ones a day. */
  claimMinutes: 10,
  claimWrongPerDay: 10,
  /** Expired sessions deleted per run of the Worker's 15-minute schedule (accounts.ts purgeSessions; one statement). */
  sessionPurgePerRun: 5000,
} as const;

/**
 * Passwords (Eric, Dec 24; docs/decisions/2026-12-24-sign-up.md). `min` to `max` characters of any kind. Stored as a slow salted hash with
 * its settings beside it (server passwords.ts), so the work can be raised later: `rounds` runs of PBKDF2-HMAC-SHA-256 at `iterations`
 * each, one feeding the next, because a Worker refuses more than 100,000 in one call. 600,000 in all is OWASP's number.
 */
export const PASSWORD = {
  min: 8,
  max: 128,
  iterations: 100_000,
  rounds: 6,
  /** Wrong passwords an account may be tried with in an hour from browsers it has never signed in on; one it has keeps its own count. */
  wrongPerHour: 20,
  /** The same with Turnstile's check passed (where it's on), so someone else's wrong ones don't keep a player out: the most in any case. */
  wrongPerHourChecked: 100,
  /** A browser that signed in this long ago or less may set a new password or add an email without the password the account has, or with none. */
  freshMinutes: 15,
  /** The code a closed or banned account's player emails to show it's theirs (server support-code.ts): its letters, and the days it's good. */
  supportCode: { letters: 10, days: 7, showMinutes: 10 },
} as const;

/** How many times an account may change its name (Eric, Dec 24: "if we do it's just one per account"). */
export const NAME_CHANGES = 1;

/**
 * Guests where sign-in is set up (Eric, Dec 14: "I would limit guests to honestly just playing against the bosses"; guest.ts;
 * docs/decisions/2026-12-14-guests-bosses-only.md, replacing Dec 2's). A guest plays the first few bosses on the device alone for a short
 * trial; everything else shows greyed with the sign-up prompt, and the server stores and answers nothing for a guest.
 */
export const GUEST = {
  /** The first this many bosses in the boss menu's order (playableBosses, roster order) are a guest's. */
  bosses: 3,
  /**
   * A guest's trial (Eric, Dec 14: "After 15 minutes, it kicks them out"): counted on the device from its first guest visit (brc.guestTrial;
   * clearing the browser's data starts it again, which Eric is fine with). At the end, mid-battle too, the trial-ended screen takes over.
   */
  trialMinutes: 15,
  /**
   * The guest mark's days (Eric, Dec 14: "so we can see if guests are signing up or not"; server api.ts GUEST_COOKIE): "Play as a guest"
   * leaves a cookie this long, and a new account made on that browser while it lasts also counts as a sign-up after a guest trial
   * (funnel.ts). The privacy page says the days.
   */
  markDays: 30,
  /**
   * Where the guest mark is never set or read, by Cloudflare's country (the review of #1422, Dec 14; docs/decisions/2026-12-14-guest-signup-count.md):
   * the EU's ePrivacy Art. 5(3) and the UK's PECR reg. 6 ask consent for storage a page doesn't strictly need, and a count isn't needed
   * (Switzerland asks notice and a way to refuse: left out too, the safe side). The EU (with its outermost regions and Åland), France's
   * overseas collectivities (French cookie law applies there: its delta review, Dec 14), the rest of the EEA, the UK (with Gibraltar and
   * the Crown Dependencies) and Switzerland. An unknown country (none, Cloudflare's "XX", Tor's "T1") gets no mark either: the safe side.
   * The privacy page names these places.
   */
  markNotIn: [
    ...["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT"],
    ...["RO", "SK", "SI", "ES", "SE", "GF", "GP", "MQ", "RE", "YT", "MF", "AX", "IS", "LI", "NO", "GB", "GI", "GG", "JE", "IM", "CH"],
    ...["BL", "PM", "NC", "PF", "WF", "TF"],
    ...["XX", "T1"],
  ] as readonly string[],
  /**
   * A guest account from before Dec 14, or one made where sign-in isn't set up (no email, no Google), unused this many days (its
   * `last_seen`) is erased by the Worker's 15-minute schedule as "Delete account" erases one (Dec 3, the accounts audit's issue 4: server
   * account-data.ts purgeIdleGuests), at most `purgePerRun` a run, and within its share of the run's D1 queries (about 2 each; `OPS.schedule`). Where sign-in is set up no guest account is
   * made any more. The privacy page says the days.
   */
  idleDays: 90,
  purgePerRun: 100,
} as const;

/**
 * The engine server's two open routes (server/index.ts; the outside review of Nov 10, finding 4): POST /api/engine/score (a solo
 * game's close calls) and GET /api/engine/ping (waking it as a solo game starts). Only for an account (signed in, where sign-in is
 * set up), at most `perAccountDaily` calls an account a UTC day (counted in D1: server/engine-calls.ts; not yet measured against a
 * keen solo player), and solo's searches at most `soloDailySearches` a day, never more than `soloShare` of the day's
 * ENGINE_DAILY_SEARCHES (3000), so matches always keep the rest. Past either, the device re-checks itself for the rest of the game,
 * as when the server is down. Devices first (CLAUDE.md's computing priorities): this only stops strangers.
 */
export const ENGINE_SERVER = {
  perAccountDaily: 200,
  soloDailySearches: 1000,
  soloShare: 1 / 3,
  /**
   * The judges' checks (the audits of agreed jobs, JUDGES.auditShare, and one judge's answer checked alone; the outside review of Dec 3):
   * this share of the day's ENGINE_DAILY_SEARCHES is theirs alone (engine.ts checksCap, the row "<day>:audit"), and every other search
   * (solo, verdicts, re-checks) shares the rest, so neither starves the other (the review of #1194, M1). Past it, a lone answer waits for
   * its partner, and an audit or an answer used alone is replayed after the fact on the residents' host (JUDGE_REPLAY, Dec 4), the job
   * scoring on the devices' numbers meanwhile. 3,000 a day: 1,000 checks.
   */
  auditShare: 1 / 3,
  /**
   * Squads' checks of one party's word (a lone party's samples, SQUADS_LOBBY.botWork.loneSample, and its spot checks; the outside review
   * of Dec 17): this share of the day's ENGINE_DAILY_SEARCHES is theirs alone (engine.ts squadsCap, the row "<day>:squads"), taken from
   * the rest of the day and never from the judges' checks. Lone Squads lobbies can't starve 50 v 50's audits (about 34 of them spent the
   * audits' whole day when they shared its row), and the audits can't starve these. Past it a check goes unanswered and the answer
   * stands, as with no engine server. 3,000 a day: 300 checks, about 10 to 20 lone lobbies' (an estimate).
   */
  squadsShare: 1 / 10,
  /**
   * A search group's second try (a container still waking, serverAllMovesAt) goes only with at least this much of the try's time
   * left. A timeout can fire a moment before the clock reads the deadline; without this it sent a pointless 1 ms search (Nov 14).
   */
  retryMinMs: 250,
  /**
   * The most moves the engine container searches at once: `engine/server.mjs` answers 400 to more (its own copy of this number, checked
   * against this one in engine-server.test.ts). Not a tunable: it changes only with the container. Every caller splits a longer list
   * into groups of at most this many (the judges' requests: server judges.ts judgeGroups; fair play's moveGroups), and every test's
   * fake engine server holds the same rule (server test/engine-fake.ts): four rounds of fakes that answered any number of moves let
   * the judges' requests over 8 go unseen (the delta review 3 of #1194, M1).
   */
  movesMax: 8,
  /**
   * A judges' request over `movesMax` moves goes in groups, one search each, sent together so nothing queues between them: they share
   * this many searches' nodes (2 groups 1.5M nodes each, 3 groups 1M each, at the full 2M), so a split request takes about 4 s of the
   * container (a plain one about 2.6 s). The container is one queue for every lobby (engine/server.mjs `serial`), and a request has
   * `requestMs` from when it's sent: two split requests at once both fit (about 8 s); a third behind them runs out. Was 3 (each group at
   * the full count, up to three searches, about 7.8 s), and two at once both failed (the delta review 4 of #1194, M1). The loss in the
   * numbers: packages/sim/scripts/group-nodes.ts (docs/decisions/2026-12-03-judges-delta4-fixes.md).
   */
  splitSearches: 1.5,
  /**
   * The judges' added moves (JUDGES.checkExtra) go in a search of their own beside the board's best, at this share of the request's nodes
   * (500k at the full 2M: twice what a device gives its whole list), sent once the listed moves are in and waited for at most `extraMs`,
   * so it never holds up another lobby's check. The listed moves' searches are as they were, so their numbers are too. Unanswered, the
   * check goes on without them.
   */
  extraSearch: 0.25,
  extraMs: 2_000,
  /** How long one request to the engine container may take, its wait in the container's queue included (engine.ts containerScore). */
  requestMs: 12_000,
} as const;

/**
 * Verify after for the judges' checks (Dec 4; docs/decisions/2026-12-04-judge-verify-after.md): once the day's checks are spent
 * (ENGINE_SERVER.auditShare), an audit or a lone answer is no longer failed closed: its job settles on the devices' numbers and goes on a
 * queue in D1 (`judge_replays`, server judge-replays.ts) that the residents' host replays with the engine server's own Stockfish 17.1 and
 * node count (scripts/residents/replay.ts). Two devices' re-check of close calls the engine server couldn't make goes there too, every
 * one that scored a job (Dec 21; lobby.ts replayCheck). Agreed numbers JUDGES.soloBlame or more off its numbers on any move: the host runs
 * the job again on the devices' own build, and only if that differs too, a strike on each judge's account (recordJudgeStrikes).
 */
export const JUDGE_REPLAY = {
  /**
   * A job waits for the host at most this long, then it's deleted unreplayed and strikes no one (the Worker's 15-minute schedule; a late
   * answer for it is refused). A day: the host's evening backlog drains overnight, and a host that's off or down can't grow the queue
   * past one day's jobs (about 3.3 KB each, as measured).
   */
  keepHours: 24,
  /**
   * Alerts (alerts.ts, Dec 5): a PAGE when the oldest waiting job has waited this long (the host is off, down, paused or full, and the
   * queue's jobs start expiring unreplayed at keepHours), and one when jobs expired unreplayed (at most once an hour while they keep
   * expiring). The morning digest has the queue's line every day.
   */
  alertHours: 12,
  /** The most jobs the host takes at once; a job it took is listed again only after `retryMinutes` (its answer never came). */
  listMax: 10,
  retryMinutes: 10,
} as const;

/**
 * Each socket's limits in every room that reads players' messages (the Lobby, Squads' lobby and party, the 1 v 1 room; server
 * socket-limits.ts): the outside review of Dec 3, issue 4 (docs/decisions/2026-12-03-socket-limits.md). A message past either limit is
 * dropped unread; a socket that keeps flooding is closed. The app never comes near them: its busiest moment is a judge answering a few
 * jobs at once, or a reconnect's handful of messages.
 */
export const SOCKET_LIMITS = {
  /**
   * The longest message read (characters). The largest the app sends is a host's scores: at most about 12,000 a board (256 scored moves
   * with their replies, hostBoardOk's limit), so Classic's 8 boards stay under it. A judge's report is one board's.
   */
  maxChars: 128_000,
  /** Each socket's token bucket: this many messages at once, then `perSecond`. */
  burst: 60,
  perSecond: 20,
  /** A socket whose messages are dropped this many times within `windowMs` is closed (1008). */
  closeAfter: 100,
  windowMs: 10_000,
} as const;

/**
 * Capacity (the `ops` delegate): the matchmaker's batches and admission, overload, presence and the live line's
 * write limits, and the API's rate limits. See DECISIONS.md, "Capacity: built".
 */
export const CAPACITY = {
  queue: {
    /**
     * PLAY presses are placed in lobbies in batches: a batch starts as soon as the last one is done (so a lone press
     * isn't held up), and again this often while anyone waits in line.
     */
    formEveryMs: 1_000,
    /** POST /api/play waits up to this long for a seat; past it the answer is "busy, you're in line". */
    holdMs: 2_500,
    /** Players let into lobbies per second, per queue, with this much burst; a bigger surge waits in line. */
    admitPerSecond: 300,
    admitBurst: 600,
    /** A ticket in line is dropped when its player stops asking for this long (they left). */
    ticketTtlMs: 15_000,
    /** A placed ticket's lobby is remembered this long, so a retried request gets the same lobby. */
    placedKeepMs: 60_000,
    /** A seat given to a ticket is held in its lobby this long for the player to connect. */
    reservationMs: 20_000,
    /** A player in line asks again this often. */
    retryMs: 3_000,
    /** Separate queues per region (continent), when there are players enough for it. Off: one queue per mode. */
    byRegion: false,
  },
  overload: {
    /**
     * People in lobbies (queues and matches) past which new players wait in line ("Servers are busy, you're in
     * line: about N s") until others finish. Players already in a lobby or a match are never affected.
     */
    maxPlayers: 20_000,
    /**
     * The database overloaded (Dec 21): a read is answered "busy" and the app asks again by itself. First after about `firstMs`, then
     * about twice as long each time, up to `maxMs`; each wait is a random one between half and one and a half times that, so the players
     * turned away together don't come back together. `tries`: how often any other read is asked in all. Your account's load goes on for
     * `accountMs`, with the splash's line saying so, then says it couldn't load, with Try again. `waitSeconds`: what PLAY's line says.
     */
    retry: { firstMs: 2_000, maxMs: 10_000, tries: 3, accountMs: 120_000, waitSeconds: 10 },
  },
  presence: {
    /** `users.last_seen` (profiles' "last seen") is written to D1 at most this often per account. */
    lastSeenWriteMs: 60_000,
    /** Each Worker instance tells the live hub who it has seen at most this often. */
    flushMs: 5_000,
    /**
     * How long a Worker instance trusts a session it read (server presence.ts cachedUserId: the heartbeat's presence, the town, the hidden
     * room's door, friends online), so a heartbeat is usually no D1 read. A sign-out, Sign out everywhere or a deleted account reaches the
     * other instances within this (the one that did it at once); every action as the account reads D1 and ends at once. 10 minutes until
     * Dec 3 (the accounts audit): docs/decisions/2026-12-03-session-cache-minute.md.
     */
    sessionCacheMs: 60_000,
    /** A lobby tells the live hub about a change at most this often (and at least once a minute while it runs). */
    lobbyReportMs: 2_000,
  },
  /**
   * Requests per window, counted per Worker instance (a runaway client or script, not a person playing). Sized well
   * above the app's own bursts: a match screen makes several calls each time it opens, so a phone reloading or
   * reconnecting over and over can make a few hundred a minute.
   */
  rateLimits: {
    /** Generous: a school or a mobile network puts many players behind one address. */
    perIp: { limit: 10_000, windowMs: 60_000 },
    /** Well above a burst of reloads; a script hammering in a loop makes hundreds a second. */
    perUser: { limit: 1_200, windowMs: 60_000 },
    /** PLAY and new lobbies (a player in line asks every 3 s). */
    play: { limit: 40, windowMs: 60_000 },
    /** Friends' actions (requests, answers, invites, blocks, settings): FRIENDS has the daily and hourly caps. */
    friends: { limit: 30, windowMs: 60_000 },
    /** The friends page's player search, per account (a search asks after a pause in typing: FRIENDS.searchDebounceMs). */
    search: { limit: 40, windowMs: 60_000 },
    /** Friend trades' changes (an offer, Ready, Confirm, Cancel), per account; an open window's reads aren't counted here. */
    trades: { limit: 60, windowMs: 60_000 },
    /** The Holiday Dungeon's saves (POST /api/dungeon/run), per account: an honest run makes about 25, one at each checkpoint. */
    dungeonSaves: { limit: 60, windowMs: 60_000 },
    /**
     * The soundtrack's songs, covers, list and zip (/tracks/): budgets of their own, so listening never uses up a game's. One song is a few
     * requests (a browser asks for it in parts, and again at each seek), the page 28, and every song downloaded one by one 27.
     */
    tracks: { limit: 600, windowMs: 60_000 },
    tracksPerIp: { limit: 5_000, windowMs: 60_000 },
  },
} as const;

/**
 * Error capture and the feedback sheet (the `ops` delegate; docs/areas/ops.md, "Errors and player reports"): what a
 * device sends, how POST /api/problems guards itself, and how D1 writes stay bounded in an error storm.
 */
export const OPS = {
  client: {
    /** Different errors one page load reports at most (each one once, however often it happens). */
    maxErrorsPerPage: 10,
    /** Errors wait this long to go in one request (or until the page is hidden: then sendBeacon). */
    batchMs: 3_000,
    /** The breadcrumbs kept: the last app events (screens and moments, moves sent). */
    breadcrumbs: 20,
  },
  endpoint: {
    /** A request's body, at most (bigger: 413). */
    maxBytes: 20_000,
    /** Errors in one request, at most (the rest are dropped). */
    maxErrorsPerPost: 5,
    /**
     * Requests per window, counted per Worker instance: per address (generous, as for the API: many players can share
     * one) and per account (its session). A page load sends at most two error requests.
     */
    errors: { perIp: { limit: 120, windowMs: 60_000 }, perUser: { limit: 10, windowMs: 60_000 } },
    reports: { perIp: { limit: 30, windowMs: 3_600_000 }, perUser: { limit: 5, windowMs: 3_600_000 } },
  },
  store: {
    /**
     * Each Worker instance (and Durable Object instance) counts its errors in memory and writes them to D1 at most
     * this often (the first at once), at most `maxRowsPerFlush` rows a time (the most frequent; the rest wait for the
     * next write). Kept under 30 s: a flush waits in the request's waitUntil.
     */
    flushMs: 20_000,
    maxRowsPerFlush: 5,
    /** Different errors held in memory between writes, at most (more are dropped and logged as a number). */
    maxGroups: 100,
    /** The breadcrumbs an error's row keeps with its latest occurrence (a bug report keeps all `client.breadcrumbs`). */
    sampleCrumbs: 10,
    /** Player reports (bugs, feedback, ideas) each instance writes a minute, at most (one row each, written at once). */
    maxReportsPerMinute: 20,
    /**
     * Caps for the whole database, whatever the instances (a flood from many addresses can't grow D1 without bound):
     * new kinds of error an hour (one already stored keeps counting) and player reports a day, each in its insert.
     * Under 0.9 GB in all over keepDays with every cap hit every hour (docs/areas/ops.md, "Small rows").
     */
    maxNewErrorsPerHour: 100,
    maxReportsPerDay: 2_000,
    /** Errors and player reports are deleted after this many days (the 15-minute cron). */
    keepDays: 30,
  },
  /**
   * The item ledger's daily check (server/ledger.ts, ledgerCheck): the 15-minute cron's run in this hour (UTC) finds the accounts whose
   * balances and ledger disagree and logs up to `accounts` of them in full (one error line for /admin/ops says how many).
   */
  ledgerCheck: { hourUtc: 9, accounts: 20 },
  /**
   * The 15-minute cron's D1 queries (server/index.ts `scheduled`): every job of a run counts on one counter. The short jobs go first, then
   * idle guests' erasing, the boss results guard, the deep re-check and 1 v 1's settling share what's left of `queries`, each going on at
   * the next run. D1 answers 1,000 queries an invocation (a batch is one): the 200 kept back are for the last job's last game, and for the
   * alerts and the Weekly Cup, which run beside the others (about 130 together at their most).
   * Don't raise it: with those the worst run adds up to about 980.
   */
  schedule: { queries: 800 },
} as const;

/**
 * The form at /contact (server/contact.ts; docs/decisions/2026-12-31-contact-form.md). `topics`, in the form's order: `label` is the English the
 * admins read (the app has its own words, i18n/handbook), `dueDays` how soon we mean to answer, `first`: atop "Needs you" whatever else is due.
 */
export const CONTACT_FORM = {
  topics: [
    { id: "purchase", label: "a purchase or refund", dueDays: 3 },
    { id: "account", label: "an account", dueDays: 5 },
    { id: "fairplay", label: "fair play", dueDays: 7 },
    { id: "privacy", label: "privacy", dueDays: 7 },
    { id: "family", label: "a parent or guardian", dueDays: 1, first: true },
    { id: "other", label: "something else", dueDays: 7 },
  ],
  /** Letters in a message, and in our answer, at most. */
  maxText: 2000,
  maxAnswer: 5000,
  /** A request's body, at most. */
  maxBytes: 20_000,
  /** Messages an hour, counted in each Worker instance, and a day, counted in the database: from one account or address, and from everyone signed out. */
  perIp: { limit: 30, windowMs: 3_600_000 },
  perUser: { limit: 10, windowMs: 3_600_000 },
  perSenderDay: 5,
  signedOutDay: 200,
  /** A message about fair play sends this many of the player's newest matches to the deep check, looked for `among` so many, at most once in `everyDays`. */
  check: { matches: 5, among: 20, everyDays: 7 },
  /** Kept this long after our answer, or after it was closed as spam. */
  keepDays: 365,
  spamDays: 30,
  /** A send that never came back holds the message this long; then it can be sent again. */
  sendingMs: 120_000,
  /** The mail service knows a try by its key for 24 hours (Resend's docs); past this, sending again could be a second email. */
  mailKeyMs: 23 * 3_600_000,
} as const;
export type ContactTopic = (typeof CONTACT_FORM.topics)[number]["id"];

/** "Needs you" (server/needs.ts): how soon each other kind of thing should be looked at, and the most of one kind it reads. */
export const NEEDS = {
  dueDays: { chat: 2, appeal: 7, pooled: 7, review: 7, prize: 7, cup: 3 },
  /** A review open this long comes to a person. */
  reviewAfterDays: 7,
  perKind: 100,
} as const;

/**
 * Alerts to Discord (Nov 10; docs/ideas/live-ops.md, sections 1 and 5; server/alerts.ts): the 15-minute cron compares the server's
 * stored error counts with normal and posts to the Worker secret ALERT_WEBHOOK. A PAGE (players can't play) pings at once; the rest
 * waits for the morning digest. A PAGE needs a real count, well above that hour's normal, two checks in a row.
 */
export const ALERTS = {
  /** The cron's period (wrangler.jsonc): a 15-minute window's normal is this share of the hour's. */
  checkMinutes: 15,
  page: {
    /** Errors in one 15-minute window, at least (a real count, never one event). */
    minErrors: 20,
    /** And at least this many times normal: the median of the same clock hour on each of the `normalDays` days before. */
    timesNormal: 3,
    normalDays: 7,
    /** Checks in a row over the line before a PAGE (and under it before "recovered"). */
    inARow: 2,
    /** While it lasts, a problem pages again ("still happening") at most this often. */
    repeatMs: 3_600_000,
  },
  /**
   * The match, lobby and queue routes: the Worker's own errors on these (the route as routeOf names it, "POST /api/play"), with
   * the Durable Objects' errors apart. A request into a lobby that fails is counted once in each (the room's, then the Worker's).
   * The Battle Tower, the Weekly Cup and Chess Town joined on Dec 6 (the pass 3 audit's #51: they came after Nov 10 and were never added).
   */
  playRoutes: ["/api/play", "/api/lobby", "/api/squads/", "/api/boss/party", "/api/1v1/", "/api/tower", "/api/events", "/api/town/"],
  /** D1 not answering: read again this much later; both failing (two checks in a row) pages. */
  d1RetryMs: 30_000,
  /** The morning digest: the first check at or after this hour in this time zone, once a day. */
  digest: { hour: 8, timeZone: "America/Chicago" },
  /** The ops page linked from every post. */
  opsPage: "https://hunchess.com/admin/ops",
} as const;

/**
 * Chess Town's pictures (the app's town/baked.ts). The build paints every picture the town draws that is the same for every player and
 * the town loads them as files (Nov 28, the town's structure, phase 1: docs/decisions/2026-11-28-town-load-baked.md). Since phase 1c
 * nothing is painted or kept on the device (until then a first visit painted them, on the phone's other cores too, and kept them in
 * IndexedDB: Nov 23): docs/decisions/2026-11-28-town-no-device-painting.md.
 * `homeFetchAfterMs`: home fetches the town's files, one at a time at low priority, once it has shown this long (so the service worker
 * has them before the first visit to the town). `homeFetchNotOn`: the connections home doesn't fetch ahead on (the browser's
 * `effectiveType`; nor on one that asks to save data).
 * `stallMs`: the loading screen's limit with nothing arriving (no byte of the manifest or of any file; no font, crate item or ride come
 * in; the page showing). Never a cap on a load that's still moving (Eric, Nov 27-28: load first, then show).
 * `retryMs`: a file that didn't come, didn't decode or isn't its size is asked for again after each of these waits (twice); still
 * failing, the loading card says "The town didn't load. Please retry." with Retry (never a half town).
 * By district (Nov 29, phase 4, job C: the app's town/district-load.ts; docs/decisions/2026-11-29-town-loads-by-district.md):
 * `fullAhead`: a district's full page is on the GPU before the loading card lifts if it's within the camera's reach of you and this
 * many squares more (the rest come in between frames, nearest first; their far copies are there meanwhile).
 * `atlasPages`: the atlas pages the town's own pictures may fill (16 MB each; more only if what the loading card needs takes more).
 * With no room left for a nearer district's page, the farthest one's goes (its far copy stays).
 * `swapGap`: only one this many squares farther than the one coming in, and out of the camera's reach.
 * `againMs`: a district's page that didn't come (after `retryMs`), or found no room, is tried again after this long.
 * `strip`: the rows of a district's page one upload between frames takes (about half a megabyte across a full page); a slice between
 * frames takes one at least, past its budget if it must.
 */
export const TOWN_PICTURES = {
  homeFetchAfterMs: 4000,
  homeFetchNotOn: ["slow-2g", "2g", "3g"],
  stallMs: 15000,
  retryMs: [500, 1500],
  fullAhead: 6,
  atlasPages: 6,
  swapGap: 4,
  againMs: 10000,
  strip: 64,
} as const;

/**
 * The town's pictures not loaded (Nov 28; the app's town/baked.ts): the loading card says "The town didn't load. Please retry." with
 * Retry, and the page says why once, through the error reporting (the app's problems.ts, `reportBakedFallback`), as this kind with its
 * reason as the message. (Until phase 1c the device painted its own pictures then; the kind's name is from that.) `manifest`: the
 * manifest wasn't read (no answer, or not a manifest). `file`: a file didn't come. `decode`: one didn't decode (or the browser can't).
 * `size`: one isn't the size the manifest gives. Each after its retries (`TOWN_PICTURES.retryMs`). `list`: a picture this town draws
 * isn't in the manifest. `stall`: nothing arrived for `TOWN_PICTURES.stallMs`. `gpu`: the painter couldn't take them (a job failed, or
 * the files didn't fit its atlas again after a lost context). (The town closing mid-load isn't one: nothing reported.)
 */
export const TOWN_BAKED_FALLBACK = {
  kind: "town-baked-fallback",
  reasons: ["manifest", "file", "decode", "size", "list", "stall", "gpu"],
} as const;
export type TownBakedFallback = (typeof TOWN_BAKED_FALLBACK.reasons)[number];

/**
 * The town shown before something of its loading screen was in (Nov 28, phase 1c): the labels' fonts, the pawns' crate items or the
 * rides didn't come, and nothing of them arrived for `TOWN_PICTURES.stallMs` (the only way out since the 3 s cap went: Eric's "load
 * first, then show"). The town shows without, they show when they land, and the page says so once (`reportTownLate`), as this kind with
 * what was late as the message.
 */
export const TOWN_LOAD_LATE = {
  kind: "town-load-late",
  reasons: ["fonts", "items", "rides"],
} as const;
export type TownLoadLate = (typeof TOWN_LOAD_LATE.reasons)[number];

/**
 * The street town's WebGL failures (Oct 30; Nov 13: never today's town; the app's town/gl-fail.ts; docs/areas/ops.md, "Health"):
 * each page says so once, through the error reporting (the app's problems.ts, `reportTownFallback`), as this kind with its reason
 * as the message. The health view counts them by reason, apart from the errors. `no-webgl2`: no WebGL 2 in the browser, so "Chess
 * Town can't run on this device." The reasons a page reloads once: it has WebGL 2, but no context could be made; the shader didn't
 * compile or link; or the context was lost and not given back within 5 s of the page showing. `retry`: it failed again after that
 * reload, and the town's box says "The town didn't load. Please retry." (`lost-twice`, a context lost twice within a minute, isn't a failure since
 * Nov 13; kept so the week's count still reads it.)
 */
export const TOWN_GL_FALLBACK = {
  kind: "town-gl-fallback",
  reasons: ["no-webgl2", "no-context", "shader", "lost-twice", "not-back", "retry"],
} as const;
export type TownGlFallback = (typeof TOWN_GL_FALLBACK.reasons)[number];

/**
 * Rides (Nov 1, Eric: "this cricket is too damn big I wanna see it at 75%"): each ride's size under its pawn, by its item id
 * (crates.ts, the `ride` slot). The ride is drawn at this scale about the pawn's seat, the pawn at its own size, still sitting
 * in the saddle, and the ride still standing on the square; everywhere a rider is drawn (the town, the locker, the profiles,
 * home's pawn and ring). 1 is the size as drawn. Every ride is `defaultScale` (Nov 1, Eric, after trying `?rideScale=`: "0.75
 * is good, I have a feeling most we will scale to that"; it was 1) unless `scale` lists it. An admin's `?rideScale=`
 * (`tryScale`'s range) tries one size for every ride on that page (docs/decisions/2026-11-01-ride-scale.md).
 *
 * `speed` (Nov 1, the rides v2 brief: Cheetah Shoes, "twice as fast"): how much faster than on foot a pawn walks the town on
 * its ride, by item id; a ride not listed is 1. Your step takes TOWN_FEEL.youStepMs / speed (a bot's or another player's,
 * botStepMs / speed). The town's walking isn't sent to the server (no real players walk in the town yet), so there's no
 * server-side check of it to scale (docs/decisions/2026-11-01-rides-v2.md).
 */
/**
 * The preview's town (Eric, Dec 7, for trying the world engine: "a real busy town"). Only on the preview, chessroyale-preview on
 * workers.dev (`host` and `suffix` both, app test-switches.ts `previewHost`): hunchess.com and every other address never match, so
 * none of this ever shows there. `crowd` more guests wander the town by default (`?crowd=N` still overrides, 0 for none; up to
 * CROWD_MAX), the first `riders` of them each on a ride picked at random from every ride; and your own pawn rides `ride` (the
 * preview has no sign-in; `?ride=` still overrides).
 */
export const PREVIEW_TOWN = { host: "chessroyale-preview.", suffix: ".workers.dev", crowd: 25, riders: 12, ride: "riding-chirp" } as const;

export const RIDES = {
  defaultScale: 0.75,
  // (An outfit is drawn round the pawn's own head, so at its size as drawn.)
  scale: { "banana-suit": 1 } as Readonly<Record<string, number>>,
  speed: { "cheetah-shoes": 2 } as Readonly<Record<string, number>>,
  tryScale: [0.5, 1.25] as const,
};

/**
 * Animated items playing in Chess Town (Eric, Nov 27: "it needs to be playing in the town. That's how people like to show off ... just
 * drawn at the start as a few frames ... that loop"; docs/decisions/2026-11-27-town-item-frames.md). A figure wearing an item listed here
 * has its picture painted `n` times once, as it's dressed (town/you-look.ts), the item's own CSS animations (styles.css, the `ia-` classes
 * in `play`) stopped at `n` evenly spaced moments of the stretch `fromMs` to `toMs` of its `loopMs` loop, each kept as a patch (only the
 * pixels the loop changes) drawn over the still; the town picks the frame by one shared clock each draw (nothing painted or uploaded per
 * frame). Outside the stretch, the still alone (the item at rest). The rest of its animations rest. One item a figure plays: the first
 * worn in this table's order. Not with reduced motion, on a ride, or in the far band.
 * - Gift-Wrap Tube: the twist (one turn, 13.8 units of its stripes, every 1.5 s; its confetti rests).
 * - Candy Cane: the strand's climb, its motes and the sparkle at the tip (all over by 2.6 s of its 6.5 s; then it rests).
 * - Magician's Staff (Dec 17): the cane's strand, the same parts and timing.
 * - Rabbit in a Hat: the rabbit's duck and pop (4.9 s to 6.5 s of its 7 s).
 * - Puddles' Watering Hose: the squirt (6.2 s to 7.9 s of its 8 s).
 * - Fire & Ice Crown (Dec 21): its three flames, over the whole 5 s (each starts its burst at its own moment, one before the loop turns
 *   over); its embers and the frost's twinkle, on loops of their own lengths, rest.
 * - Parrot (Dec 21): the wing's double flap (4.68 s to 5.46 s of its 6 s; a frame each 60 ms, so both flaps' peaks are drawn).
 * - Tommy Gun (Dec 21): the drum's key turning a notch, then the muzzle's puff (3.5 s to 6.16 s of its 7 s).
 * Not here: the tube's confetti. Its 5.5 s and the twist's 1.5 s meet only every 16.5 s (88 frames), and an item has one loop.
 *
 * `othersLooks`: how many different looks (the same pawn, items and colors share one set of frames) of the players and bots in the town
 * play; one more stands still, so the atlas's spare pages (2, 16 MB each) hold them with the tags. A look's patches: the tube's 8 of 45 x
 * 129 px, the cane's 12 of 52 x 130 (about 0.05 and 0.09 megapixels, padding in; the crown's, the parrot's and the gun's are less than the cane's), so 6 looks take about a tenth of a page. Yours always plays.
 */
export const TOWN_ITEM_FRAMES = {
  items: {
    "gift-tube": { play: ["ia-twist"], loopMs: 1500, fromMs: 0, toMs: 1500, n: 8 },
    "candy-cane": { play: ["ia-strand", "ia-mote", "ia-pop"], loopMs: 6500, fromMs: 0, toMs: 2600, n: 12 },
    "magician-staff": { play: ["ia-strand", "ia-mote", "ia-pop"], loopMs: 6500, fromMs: 0, toMs: 2600, n: 12 },
    "rabbit-top-hat": { play: ["ia-peek"], loopMs: 7000, fromMs: 4900, toMs: 6500, n: 8 },
    "puddles-hose": { play: ["ia-squirt"], loopMs: 8000, fromMs: 6200, toMs: 7900, n: 8 },
    "fire-ice-crown": { play: ["ia-flame"], loopMs: 5000, fromMs: 0, toMs: 5000, n: 24 },
    parrot: { play: ["ia-flap"], loopMs: 6000, fromMs: 4680, toMs: 5460, n: 13 },
    "tommy-gun": { play: ["ia-notch", "ia-puff"], loopMs: 7000, fromMs: 3500, toMs: 6160, n: 19 },
  } as Readonly<Record<string, { readonly play: readonly string[]; readonly loopMs: number; readonly fromMs: number; readonly toMs: number; readonly n: number }>>,
  othersLooks: 6,
};

/**
 * A ride's moving sound (Eric, Nov 14: "when you move around ... it sounds like ... a little bulldozer moving ... one continuous sound";
 * "when you stop moving, it doesn't just like instantly stop ... it kind of fades over like a second or whatever ... I guess we'll have
 * to test it"; docs/decisions/2026-11-14-ride-sounds.md). Your own pawn's ride only, only while it moves, and only a ride listed in
 * `rides` (its file is `/sounds/rides/<id>.wav`); standing, nothing. On the game's sounds (the Sound switch, a hidden page). App:
 * `ride-sound.ts`. A ride's `kind`:
 * - `loop` (the dozer): one loop while you move (its file: one loop of exactly 1 s with 0.1 s of itself either side; or `synth`, made in
 *   code: Birdie's Train, his own train run, its loop where birdie-sounds.ts says), at `rate` (its
 *   speed and pitch). A hard start and stop (Eric, Nov 16: "forget the fade in and out, it should be a hard start and stop when you
 *   start moving and stop. Like boingo"; docs/decisions/2026-11-16-ride-sound-hard.md): full level and speed on your first moving
 *   frame, out once you stop. `level`: its gain on the game's sounds (each loop is -20 dB RMS, so well under a move's knock).
 *   `holdMs`: it counts as moving until this long after your last moving frame (a step is 90 ms), so a turn or a tap between steps
 *   never stops it.
 * - `steps` (the pogo; Eric, Nov 15: "get rid of the fade in and fade out ... every time ... you go from one square to the next, it
 *   should be a boing ... they're going to overlap each other, but that's fine"; docs/decisions/2026-11-15-pogo-boings.md): a one-shot
 *   on every square you step, at `level`, the next of its file's boings each time (`boings`: where each starts in the file, s; each
 *   `lengthS` long), its own source, so they overlap. `on`: the hop's moment it lands on, `takeoff` (the first drawn frame off the
 *   ground) or `landing` (the first one back on it), read from the ride's move frames (ride-cells.ts), played once a step.
 */
export const RIDE_SOUND = {
  level: 0.3,
  holdMs: 120,
  rides: {
    "sawyer-dozer": { kind: "loop", rate: 1 },
    /** Puddles' Mower: a putter (Eric, Nov 15: "the putter, the second one's good"). */
    "puddles-mower": { kind: "loop", rate: 1 },
    /** The Candy Cane Sled's jingle bells (Eric, Nov 15: "Bells are good to go yes"): four fifths of a jingle bell is above 8 kHz,
     *  so it plays round the softening (`bright`), from a 48 kHz file. */
    "ginger-sled": { kind: "loop", rate: 1, bright: true },
    /** Its loop's 4 boings (its "little tune": low, mid, low, high), cut as in the sample Eric picked (Nov 15: "Yeah, I like A"). */
    "boingo-pogo": { kind: "steps", level: 0.3, boings: [0, 0.245, 0.49, 0.735], lengthS: 0.245, on: "takeoff" },
    /** Birdie's Train (Nov 23): his own train run, made in code as his sounds are (birdie-sounds.ts BIRDIE_RIDE_LOOP), no file. */
    "birdie-train": { kind: "loop", rate: 1, synth: "birdie" },
    /** Honey Wand (Dec 30, its own; the Magic Carpet's twinkle until then): a low, soft hum and one slow drip a second. */
    "honey-wand": { kind: "loop", rate: 1 },
    /** Circus Unicycle (Eric, Dec 30: "something subtle like a wheel moving"): only the tire's soft hum and a spoke's light tick. */
    unicycle: { kind: "loop", rate: 1 },
    // (Dec 2: the rides that had none, made in code by scripts/ride-sounds.ts into files (scripts/ride-synths.ts says how each is
    // made); Eric's OK on these eight, and on the last five on Dec 6 (Riding Chirp, Alfil's Howdah, Balloon Pup, Big Boy's Buggy and the
    // Paper Crane): docs/decisions/2026-12-02-ride-sounds-all.md, docs/decisions/2026-12-06-ride-sounds-five.md.)
    /** Moon's Ride: its sparkle only (Eric: "Just the sparkly is enough"). */
    "moon-ride": { kind: "loop", rate: 1 },
    /** Hollow's Smog (the ride's id is still the bulb's): a round, low rumble breathing, a gust, faint glints; no hiss. */
    "hollow-bulb": { kind: "loop", rate: 1 },
    /** Giraffe Gallop: the gallop only. */
    "jefferson-giraffe": { kind: "loop", rate: 1 },
    /** Rodeo Bull: the bucking stomps only. */
    "rodeo-bull": { kind: "loop", rate: 1 },
    /** The Log Roller: the log rolling, its stub knocking round, quick feet. */
    "log-roller": { kind: "loop", rate: 1 },
    /** Brush Ride: two strokes, up and back, one a square (Eric: "the pace of you moving tile to tile"), each over its whole step. */
    "smudgy-brush": { kind: "steps", level: 0.3, boings: [0, 0.09], lengthS: 0.09, on: "start" },
    /** Cheetah Shoes: a soft sneaker's tap a square (45 ms a square: RIDES.speed), as the shoe lands. */
    "cheetah-shoes": { kind: "steps", level: 0.3, boings: [0, 0.09, 0.18, 0.27], lengthS: 0.09, on: "landing" },
    /** Pen Pony: a hollow wooden clip-clop a square, as the knight lands from its skip. */
    "pen-pony": { kind: "steps", level: 0.3, boings: [0, 0.14, 0.28, 0.42], lengthS: 0.14, on: "landing" },
    /** Riding Chirp: a soft hop as the grasshopper lands on each square, and a chirp on every other one. */
    "riding-chirp": { kind: "steps", level: 0.3, boings: [0, 0.16, 0.32, 0.48], lengthS: 0.16, on: "landing" },
    /** Alfil's Howdah: a baby mammoth's two soft, heavy steps a second, the throne's wood creaking and a small bell. */
    "alfil-howdah": { kind: "loop", rate: 1 },
    /** Balloon Pup: rubber squeaks as it bends and its round paws' soft bonks. */
    "balloon-pup": { kind: "loop", rate: 1 },
    /** Big Boy's Buggy: wheels over cobbles, one squeaky wheel and a rattle toy. */
    "bigboy-buggy": { kind: "loop", rate: 1 },
    /** Paper Crane: paper wings flapping three times a second, with the fold's snap and a crinkle. */
    "folio-crane": { kind: "loop", rate: 1 },
    // (Dec 17, Eric: "every riding thing has a sound ... I'm in the grocery cart and there isn't one": the five crate riders, made in
    // code as the Dec 2 ones were; docs/decisions/2026-12-17-ride-sounds-every.md.)
    /** Shopping Cart: wheels over the floor's tiles, the wire basket rattling and the wobbly wheel's flutter. */
    "shopping-cart": { kind: "loop", rate: 1 },
    /** Robo Vac: a quiet vacuum's steady drone: its motor's hum, the air rushing through and its fan's gentle whine (remade Dec 17). */
    "robot-vacuum": { kind: "loop", rate: 1 },
    /** Magic Carpet: a sparkly cloud of high twinkling bells and glitter over a soft, airy pad (remade Dec 17). */
    "magic-carpet": { kind: "loop", rate: 1 },
    /** Skateboard: a smooth roll with the wheels' bearings whirring as they spin, and no cracks (remade Dec 17). */
    skateboard: { kind: "loop", rate: 1 },
    /** Rocket: a retro spaceship's engine: a deep synth drone throbbing "wow, wow" twice a second, a thin warble over it (remade Dec 17). */
    rocket: { kind: "loop", rate: 1 },
    /** Santa's Sleigh (Dec 17): the Candy Cane Sled's jingle bells (its file a copy of the sled's), as the sleigh is the sled's rig. */
    "santas-sleigh": { kind: "loop", rate: 1, bright: true },
    // (Keyed by `RideId`, every ride in crates.ts: a ride with no sound here, or a sound for no ride, fails the typecheck (Dec 17).)
  } satisfies Readonly<Record<RideId, RideSound>> as Readonly<Record<string, RideSound>>,
} as const;
/** A ride's moving sound (RIDE_SOUND). */
export type RideSound = RideLoopSound | RideStepSound;
/** A ride whose sound loops while it moves (RIDE_SOUND). */
/**
 * `bright`: played round the game sounds' 6 kHz softening (sound.ts `gameBus(true)`), for a sound whose highs are the point (a bell).
 * `synth`: made in code, not a file: a boss's own synthesized sound (`birdie`: his train run, looped where birdie-sounds.ts says).
 */
export type RideLoopSound = { readonly kind: "loop"; readonly rate: number; readonly bright?: boolean; readonly synth?: "birdie" };
/**
 * A ride with a one-shot on every step (RIDE_SOUND): `boings` where each starts in its file (s), `lengthS` each; `on` the moment in the
 * step it plays: the drawn hop's take-off or landing, or the step's start (a sound that spans the whole step: the brush's stroke).
 */
export type RideStepSound = { readonly kind: "steps"; readonly level: number; readonly boings: readonly number[]; readonly lengthS: number; readonly on: "takeoff" | "landing" | "start" };

/**
 * The menu sounds, ours, made in code (Eric, Dec 2: "it's still too obnoxious and sharp and loud. Now we just need to make our own
 * sound"; app: `menu-sounds.ts`): an item tapped or equipped, a God King command chosen (`select`), a page or his menu opening and
 * closing. They replaced three cuts from a CC0 8-bit pack.
 * - `select`: "D", a two-note square blip in the style of a classic console role-playing game's menu cursor (Eric, Dec 2: "I think D
 *   is good for the select", of three candidates D, E and F).
 * - `openClose`: which open/close pair plays, each closer to the pack's pair (Eric, Dec 2: "different variations I can try that are
 *   closer to the original one"). "G": the pack's stepped shape in a soft square wave. "H": thinner and quicker, a pulse wave. "I":
 *   the steps slurred into one gliding note.
 * - `level`: all three sounds' loudness, where 1 is as made (select about 2 dB under a move's knock as the ear weighs it, open and
 *   close about 3.5 dB under). Louder or softer: this one number (0.7 is 3 dB down).
 */
export const MENU_SOUND: { readonly select: "D"; readonly openClose: "G" | "H" | "I"; readonly level: number } = { select: "D", openClose: "G", level: 1 };

/**
 * Outfits (Eric, Nov 10; docs/decisions/2026-11-10-outfit-slot.md): an outfit hides every other worn item. `eyewear`: face items
 * tagged eyewear (goggles, shades) still show, over its face hole ("the only exception"); false hides them too.
 */
export const OUTFIT = {
  eyewear: true,
} as const;

/**
 * The Welcome Crates (Eric, Nov 6: "you get it for completing 5 games in any mode or any boss … Limit one per account"; then "the
 * first one you get after 5 games, the next one you get after 25"; docs/decisions/2026-11-06-welcome-crate.md): a signed-in account
 * gets the first on its first visit and the second at 25 finished games (Nov 27), each once ever (a game finished: a result reached,
 * win, loss or draw; never one abandoned, aborted or never started). The server counts and grants them (server/welcome.ts); the prize is welcome.ts in core.
 */
export const WELCOME_GIFT = {
  /**
   * Each Welcome Crate's stored key (`welcome_crates.milestone`) and the finished games it needs: the second at 25. The first (5)
   * is given on the account's first visit since Nov 27 (`firstOnVisit`; Eric: "a golden ride beta crate is given when you open the
   * game for the first time"): 5 stays its key, so crates earned before are unchanged.
   */
  milestones: [5, 25],
  firstOnVisit: true,
  /** The level from which a Welcome Crate opens (Eric, Nov 27: "it's only openable after level 5 is reached"); the server refuses below. */
  openLevel: 5,
  /**
   * The Welcome Champion Capsule (Eric, Dec 21; core champion-capsule.ts): one free random champion per account, beside the first crate. The
   * champions it can give, each as likely, whether or not the Shop sells them (`SHOP.champions.roll`). Empty turns it off: nobody gets,
   * sees or opens one.
   */
  championCapsule: READY_CHAMPIONS,
  /**
   * A solo game counts toward them only with XP.minMoves of your own moves (as its XP) and at least this many seconds of the server's
   * time (POST /api/xp/solo/start, then its result): its result is the device's word, and empty posts earned crates (the outside
   * review of Nov 10, finding 10). By moves, not 3 minutes, so a quick boss loss or a first-stage knockout still counts (the review of
   * #610, m6). Online games count as their rooms recorded them.
   */
  soloMinSeconds: 60,
} as const;

/**
 * A boss's crate, sold by the Shopkeeper inside the boss's home (Eric, Nov 2: "3 Babur tokens, or 1 Babur token + 1 crate key"):
 * its two prices, in that boss's tokens and crate keys. Bought on the server (server/boss-tokens.ts, `buyBossCrate`: one
 * transaction); what each crate holds is BOSS_CRATES in crates.ts.
 */
export const BOSS_CRATE_PRICE = {
  tokens: 3,
  withKey: { tokens: 1, keys: 1 },
} as const;

/**
 * Boss tokens (Eric, Nov 2; docs/decisions/2026-11-02-boss-tokens.md). A boss battle counts once it reaches `moves` of your own
 * moves or `minutes` of play, whichever comes first, win or lose. Per account, over a rolling `windowHours`: the first counted
 * battle with no token in the window always drops one; after that each counted battle drops one `chance` of the time, up to `cap`
 * in the window. Which boss's token: one of the live bosses (core/boss-tokens.ts, `dropBosses`), each as likely. Decided by the
 * server only: an online battle by its match room (it counts your picks and keeps the time), a solo battle by the server's own
 * clock alone (`minutes` from its start to its finish as the server saw them: the device's word for its moves isn't trusted).
 * Where sign-in is set up, only signed-in accounts earn them (a guest's would move on signing in: many guests into one account).
 * `shortNames`: a boss whose token says a shorter name than the boss's own ("Boingo token", as its picture is named).
 * `grantMax`: the most an admin's test grant gives at once of one boss's tokens; `keysGrantMax` of crate keys (Eric, Nov 9: an admin
 * grants themselves up to 100 keys at once, now that crates take one: docs/decisions/2026-11-09-xp-phase2-keys.md); `cratesGrantMax` of one
 * crate, a series crate or a boss crate (Eric, Nov 25: "how do I get more crates? ... I'm literally out of crates and I don't see a way to
 * generate more"); `coinsGrantMax` of coins (Eric, Dec 21: "I just need to refill my ... coins. ... put 100,000 coins in my account").
 */
export const BOSS_TOKENS = {
  moves: 10,
  minutes: 5,
  windowHours: 24,
  chance: 0.25,
  cap: 3,
  shortNames: { clown: "Boingo" } as Readonly<Record<string, string>>,
  grantMax: 10,
  keysGrantMax: 100,
  cratesGrantMax: 10,
  coinsGrantMax: 100_000,
} as const;

/**
 * A player cut from a 50 v 50 who left is told on home what they earned, once the match has ended and paid them (Dec 26; the app's
 * cut-reward.ts). Home asks `GET /api/xp` first `firstAskMs` after they left (a match with nobody left in it ends at once), then every
 * `askMs`, only while home is in view with nothing over it: the first cut is at move 14 and a match can go to move 60 at up to 20 s a turn,
 * so about 30 minutes, 30 requests at most, and one or two for someone who comes back later. Past `overHours` the
 * match is long over: one ask each time the app opens. `keepDays`: how long the device keeps the match and the server answers for it
 * (server/xp.ts askWithin), so someone who comes back days later is told too (Eric, Dec 26: "if they come back like a day later").
 */
export const CUT_REWARD = { firstAskMs: 10_000, askMs: 60_000, overHours: 3, keepDays: 7 } as const;

/**
 * XP and levels (Eric, Nov 9; the approved design, notes/briefs/design-xp-quests.md v2; docs/decisions/2026-11-09-xp-*.md; core's
 * xp.ts has the rules, server/xp.ts grants them). Linear, no top: Level 1 at 0 XP, one more every `perLevel`.
 *   - A game's XP: `perMinute` for each whole minute you played (up to `maxMinutes`), plus `win` for a win. Minutes are your time in
 *     the game as the server measured it (online: the match room, from the match's start to your last move that went in; solo: the
 *     server's own clock between the game's start and its result, never the device's word).
 *   - It counts only with `minMoves` of your own moves (every turn you took: a pick, or a God King call to play it; a turn you let run out isn't; or your team's turns you picked in); else no XP, and the screen says why.
 *   - No XP for leaving the match (idle, removed), for a guest where sign-in is set up, a test game, or a banned account.
 *   - The win bonus is capped where two accounts could trade wins: a friends' lobby pays it once a day per set of opponents, and solo
 *     games (whose result is the device's word) `soloWinsPerDay` times a day. The day starts at `dayStartUtcHour` (08:00 UTC is
 *     midnight Pacific), the same for everyone. A solo win also needs `soloWinMinMinutes` of the server's own time (as boss tokens').
 *   - Solo time XP (the device's word for the moves; the server's clock only proves time passed) is capped at `soloMinutesPerDay`
 *     minutes an XP day (1,200 XP): a game past it pays what's left ("Daily solo limit"). The director's call (review M2, Nov 9);
 *     Eric may change the number. A solo result the server never timed earns no XP at all (review M1).
 *   - A private room's time XP (every room but a matchmade one: a player's own, a party's, one the server opens for one player) is capped at `roomMinutesPerDay` minutes an XP day
 *     ("Daily limit"; Dec 23, docs/decisions/2026-12-23-pvp-pay.md). Its win keeps the friends' rule above.
 *   - The result screen's XP box: the bar fills from the old XP to the new over `fillMs` (by how much it gains, between the two),
 *     each part appearing in turn; a level-up fills to the end, pops "Level N!" for `levelUpMs`, and carries on from empty. Online,
 *     the screen asks the server for its game's XP after each of `asksMs`, one after another (the room may still be writing it). Together
 *     they outlast a Squads reward's hold (SQUADS_LOBBY.fairHoldMs) and 10 s for the held ones to be written one by one (Dec 24).
 *   - `testMax`: the most XP the test switch `?xp=` sets (test servers and admins only).
 *
 * Phase 2 (Eric, Nov 9: "go with phase two"; the design's sections 2 and 4; docs/decisions/2026-11-09-xp-phase2-*.md):
 *   - **The daily reward:** your first counted game of the XP day with at least `dailyMinMoves` of your own moves (a solo game also
 *     `dailySoloMinMinutes` of the server's own time) pays `dailyBonus` XP ("Daily reward +200") and `dailyCrates` crates of
 *     `rewardCrate` (the newest series), once an XP day.
 *   - **Level-up rewards:** every `levelRewardEvery`th level reached (2, 4, 6, …) pays `levelCrates` crates of `rewardCrate` and
 *     `levelKeys` crate keys; every `bossCrateEvery`th level also a boss crate the player picks among the live bosses (it waits in
 *     the Crates tab until picked). Paid once per level, at the next counted game (so levels reached while rewards were paused, or
 *     before phase 2, are paid then); at most `levelsPerGame` paying levels a game (the rest at the next).
 *   - **Levels of 500 since Nov 20** (Eric, Nov 20, on a +150 XP game moving the 1,000 XP bar 15%: "Maybe smaller levels and adjust
 *     the prizes less? Like double the levels needed?"; the director's call: double the levels, the same rewards per XP;
 *     docs/decisions/2026-11-20-levels-500.md). Changing `perLevel`, `levelRewardEvery` or `bossCrateEvery` renumbers every
 *     account's levels: server/rewards.ts maps the levels paid under the old numbers onto the new (paidLevels), so none is paid
 *     twice; a later change needs its own mapping there.
 *   - The result screen shows what a game paid beside its XP in a toast at the top once the XP bar has filled, for `rewardToastMs`.
 */
export const XP = {
  /** 500 since Nov 20 (was 1,000; Eric: "Like double the levels needed?"). Renumbers levels: see the comment above. */
  perLevel: 500,
  perMinute: 10,
  maxMinutes: 30,
  win: 50,
  minMoves: 10,
  soloWinsPerDay: 5,
  soloWinMinMinutes: 5,
  soloMinutesPerDay: 120,
  roomMinutesPerDay: 240,
  dayStartUtcHour: 8,
  fillMs: { min: 1500, max: 2500 },
  levelUpMs: 700,
  asksMs: [700, 1500, 3000, 6000, 10_000, 10_000],
  testMax: 100_000,
  dailyBonus: 200,
  dailyMinMoves: 15,
  dailySoloMinMinutes: 3,
  dailyCrates: 1,
  /**
   * A new account's first daily reward also gives this many crate keys, so its first crate opens (Dec 3, the economy review, section
   * 2: "The first reward should open"; docs/decisions/2026-12-03-keys-for-coins.md). Once per account, ever, with its first daily crate;
   * an account that had a daily reward before Dec 3 gets none. 0: none.
   */
  firstDailyKeys: 1,
  /** 1 since Nov 18 (was 2; Eric: "One crate per level seems fine"; the payments design, section 6). */
  levelCrates: 1,
  levelKeys: 1,
  /**
   * Since Nov 20 (was every level): levels halved, so a level's crate and key come every 2nd level, the same per XP as before (the
   * director's call on Eric's "adjust the prizes less").
   */
  levelRewardEvery: 2,
  /** 20 since Nov 20 (was 10, at 1,000 XP a level): the same boss crate picks per XP. */
  bossCrateEvery: 20,
  levelsPerGame: 20,
  rewardCrate: "winter-1",
  rewardToastMs: 6000,
} as const;

/**
 * The day streak on home (Dec 3; Eric picked the prizes, "A"; docs/decisions/2026-12-03-day-streak.md; core's streak.ts). A day counts
 * when it paid the daily reward (the ledger's `daily:<XP day>:<ledger id>` op, XP.dailyBonus): the streak is the XP days in a row that
 * have one, read from the ledger, so it keeps no table of its own. The day is XP's (XP.dayStartUtcHour UTC), the same for everyone.
 * `forgivenPerWeek` missed days in any 7 are forgiven: the streak goes on past them, and they add nothing to the count. Two missed days
 * in a row always end it.
 *   - `week`: the strip's days (1 to 7, then the next week's 1 to 7: day 8 is week 2's day 1).
 *   - `prizes`: what a day of the week pays besides the daily reward, every week: a crate key on day 3, a boss crate to choose on day 7.
 *     Paid by the server right after the game that paid that day's daily reward, once a day (op `streak:<XP day>:<ledger id>`). A day
 *     whose daily reward a game on one device's word paid (SOLO_PAY) still counts, but its prize waits as that game's levels do
 *     (SOLO_PAY.levelsWait): the games that earn coins pay those owed, oldest first, SOLO_PAY.waitingPerGame a game (server rewards.ts
 *     payStreak; docs/decisions/2026-12-03-streak-prizes-wait.md).
 *   - `prizesFrom`: the first XP day whose prize can be owed (Dec 3, 2026: the prizes began then). The streak counts older days, but
 *     they never paid a prize, so none is owed for them.
 */
export const STREAK = {
  week: 7,
  forgivenPerWeek: 1,
  prizes: { 3: { keys: 1 }, 7: { bossPicks: 1 } } as Readonly<Record<number, { keys?: number; bossPicks?: number }>>,
  prizesFrom: Date.UTC(2026, 11, 3, XP.dayStartUtcHour),
} as const;

/**
 * A solo game's check before it pays (Dec 3, the money review's issue 1; chess's solo-check.ts, server xp.ts and boss-tokens.ts;
 * docs/decisions/2026-12-03-solo-check.md, 2026-12-03-solo-check-tied.md). A solo result, and a solo boss battle's finish, carry the
 * game: your turns (each position and your move) and, for a 50 v 50 or a boss battle, every board from its start. The server replays
 * them with the chess rules and pays nothing (no XP, coins, crates, keys, quests or boss token) for a game that isn't one, or whose
 * mode isn't the one it started.
 *   - `minMsPerTurn`: the least time a turn of yours takes by the server's clock; more turns than the time allows isn't a game.
 *   - `maxTurns`, `maxBoards`, `maxPlies` (a board), `maxAllPlies` (every board), `maxBases` (a board): the most a game's record may
 *     hold, about twice a real one's (a boss battle: 60 turns of yours, one board of up to about 130 plies with up to about 55 of a
 *     power's changes; the Hidden Boss: phase 1's board and phase 2's four). The review of #1192 (S2): a record past them is refused
 *     before any chess is replayed, and the biggest within them costs the server about 100 ms (a real game's, 10 to 20 ms).
 */
export const SOLO_CHECK = {
  minMsPerTurn: 1000,
  maxTurns: 150,
  maxBoards: 8,
  maxPlies: 300,
  maxAllPlies: 800,
  maxBases: 150,
} as const;

/**
 * Play coins (Eric, Nov 18: "coins from every mode, time-based, capped ... but you can also continue to get more ... if you place
 * well"; the payments design, docs/decisions/2026-11-17-payments-design.md section 6; core's play-coins.ts has the rules, server
 * xp.ts pays them with the game's XP, in the same batch). Every counted game, by XP's rules (server-timed minutes, XP.maxMinutes a
 * game, XP.minMoves of your own moves; nothing for leaving, a test game, a guest, or a player fair play is holding):
 *   - **Play coins:** `perMinute` of the game's XP minutes (rounded, at least 1 online), until the XP day's `perDay`. A solo game (and
 *     an online one that rested on one device's word) pays only the minutes XP paid it under XP.soloMinutesPerDay, with no minimum.
 *   - **The performance bonus** (past `perDay` too): `bonus.win` for XP's win (its friends'-lobby once-a-day rule included; not
 *     Squads, which pays its placement), `bonus.draw` for a ranked 1 v 1 draw, `bonus.crowdTop3` for a place in the first
 *     `crowdTopPlaces` of your team's 50 v 50 scoreboard, and `bonus.squads` by placement (keys: 1st, 2nd, 3rd-4th, 5th-8th). Solo
 *     pays none (the device's word).
 *   - **Diminishing:** the day's earned bonus is paid by `bonusSteps`: the first 150 in full, the next 200 at half, the next 200 at a
 *     quarter, none past that (300 paid at most). So the most a day is `perDay` + 300: 600 coins.
 * The day is XP's (XP.dayStartUtcHour). The day's totals are the ledger's own (reasons "play" and "play-bonus" since the day began).
 */
export const PLAY_COINS = {
  perMinute: 1.8,
  perDay: 300,
  bonus: { win: 15, draw: 5, crowdTop3: 10, squads: { 1: 40, 2: 25, 3: 15, 5: 5 } as Readonly<Record<1 | 2 | 3 | 5, number>> },
  /** How many of your team's 50 v 50 scoreboard's first rows pay `bonus.crowdTop3`. */
  crowdTopPlaces: 3,
  /** Earned bonus a day (cumulative, `upTo`) → paid at `rate`; none past the last. */
  bonusSteps: [
    { upTo: 150, rate: 1 },
    { upTo: 350, rate: 0.5 },
    { upTo: 550, rate: 0.25 },
  ] as readonly { upTo: number; rate: number }[],
} as const;

/**
 * Games whose pay rests on one device's word (Eric, Dec 3, the money review's option 2: "the pure challenge a boss from the main menu or
 * inside their house in the town can get this new change"; docs/decisions/2026-12-03-solo-pays-little.md). Two kinds:
 *   - **Results the device reports** (POST /api/results, /api/boss/solo/*): Solo against bots, a Solo raid, Boss alone, a boss challenged
 *     in his home, and a Battle Tower floor played alone (until the tower's floors are played in a room).
 *   - **Two kinds of room with nobody to check the boss** (the director's call 1): a Boss Battle party (only friends) and a boss raid with
 *     one person in it (bots beside them). Other rooms that ended on one device's word (a checker lost to a blip) keep XP's "solo" cap.
 * They keep XP (its solo caps), the daily reward, quests and the Welcome Crate's count, and pay `coinsPerDay` play coins and
 * `tokensPerDay` boss tokens at most a day, all of them together (no coin boost on them); the level rewards they reach, and the day streak's
 * prize (STREAK.prizes) of a day whose daily reward they paid, wait for the games a room records that aren't one of them (`levelsWait`): each such game pays the levels it reached itself and at most `waitingPerGame`
 * levels owed from before it, lowest first (server rewards.ts payLevels; the review of #1204, S2: uncapped, 12 device days then one room
 * game paid 20 crates, 20 keys and 2 boss crate picks at once). 2 is about what a day of device games reaches at XP's solo caps (1.65),
 * so an honest player who plays one online game a day never falls behind, while cashing in takes a room game per two paying levels.
 * `coinsPerDay` (Eric, Dec 5: "you could earn it once to twice at a lower amount ... log in, play a boss, get a couple coins"; brief H,
 * docs/decisions/2026-12-05-solo-coins-small.md): all these games together pay at most this many play coins an XP day, by the solo rule
 * (PLAY_COINS.perMinute for the minutes XP paid, no bonus, no coin boost), guarded on the server in the same statement as they go in
 * (play-coins.ts: reason "play-solo"). 30 is about one boss game's worth; a key is 100. 0 turns them off (the strip then says these games
 * don't earn coins). Their levels still wait (`levelsWait`): 30 coins a day is the most a faked result is worth, and a level's crate and
 * key are worth more. Only `tokensPerDay` 0 is built: a positive one needs the day's device tokens guarded first (boss-tokens.ts checks
 * the type, so changing it fails the typecheck there until that guard is written).
 */
export const SOLO_PAY = { coinsPerDay: 30, tokensPerDay: 0, levelsWait: true, waitingPerGame: 2 } as const;

/**
 * The coin boost (Eric, Nov 18: "2.5 times coin boost for your next certain hours of play", from a crate that "occasionally drops from
 * a daily quest"; "Forget the experience. I want experience to be genuine"; the payments design, section 7 and call 3;
 * docs/decisions/2026-11-26-coin-boost.md; core's coin-boost.ts, server coin-boost.ts). Never sold, for money or coins.
 *   - **The drop:** each daily quest finished rolls once on the server, in its completion op: `dropChance` a Coin Boost Crate (and
 *     LEVEL_CRATE_BONUS.dropChance a Crate Bonus), else nothing. The weekly doesn't roll.
 *   - **The crate:** held until you open it (the Crates tab, free, no key: its contents are fixed, so it has no odds). Opening it adds
 *     `minutes` of boost; a second crate adds `minutes` more, the multiplier never stacks. No expiry.
 *   - **The boost:** a counted game's coins (play coins and bonus) times `multiplier`, the extra paid beside them (reason "coin-boost").
 *     The day's PLAY_COINS.perDay and the bonus steps count the base coins only. It counts down by the minutes that earned the game's
 *     play coins (its counted minutes, XP's; fewer for the game that reaches the day's perDay: its play coins over
 *     PLAY_COINS.perMinute, rounded up; Nov 26, the review of #966's M1), and only in a game that paid play coins: past the day's
 *     perDay it waits for the next day, so its minutes always buy boosted play coins (about 420 extra coins a crate). Each boosted game
 *     uses at least `minGameMinutes` (the director's call on the review's m1: short games, a 40-second win say, can't multiply what a
 *     crate is worth). A game partly in it (fewer minutes left than it uses) is boosted by that share. XP is never boosted.
 */
export const COIN_BOOST = {
  multiplier: 2.5,
  minutes: 120,
  dropChance: 0.04,
  minGameMinutes: 5,
} as const;

/**
 * The Crate Bonus (Eric, Nov 18: "a 'crate bonus': your next 5 level-ups give double crates; drops occasionally from daily quests"; the
 * payments design, section 7; docs/decisions/2026-11-26-coin-boost.md). Named apart from CRATE_BONUS (Nov 24's bonus crate an opening
 * rolls), which is another thing. A daily quest finished drops one `dropChance` of the time (its roll beside COIN_BOOST's); it applies at
 * once: your next `levels` paying level-ups (the levels whose reward has crates: every XP.levelRewardEvery-th) give their crates twice
 * (keys stay as they are). Another adds `levels` more.
 */
export const LEVEL_CRATE_BONUS = {
  levels: 5,
  dropChance: 0.04,
} as const;

/**
 * The champion's finisher on a Boss Battle's end page (Eric, Dec 28; docs/decisions/2026-12-28-champion-finisher.md; the app's
 * finisher.ts): your champion drops in from the top of the screen, finishes a beaten boss, or helps your pawn up after a loss, and leaps
 * off. Only a picture over the page: nothing on it waits for him. Times in ms.
 */
export const FINISHER = {
  /** After the page shows on a win, before he drops in. On a loss: after the boss's attack on your pawn is over. */
  winAt: 900,
  lossAt: 150,
  /** His fall, and how long he stays low where he landed. */
  dropMs: 380,
  landMs: 420,
  /** How long before his first hit his strike's animation starts here (a battle's wind-up is longer). */
  windUpMs: 420,
  /** A win: his cheer after the third hit. */
  cheerMs: 750,
  /** A loss: turned to your pawn as it gets up, and each of the two times he shakes his fist at the boss. */
  helpMs: 520,
  fistMs: 420,
  /** His leap off the screen. */
  offMs: 520,
  /** Your pawn, knocked over by the boss's last blow, is up again this long after he turns to it. */
  upAt: 180,
  /** Reduced motion: he fades in and out where he stands, with one hit. */
  fadeMs: 250,
  stillMs: 600,
  /** His pictures are drawn ahead this many ms of work a frame; not ready this long after he was due, the page plays without him. */
  sliceMs: 4,
  lateMs: 1500,
  /**
   * How tall he may be, in your pawn's heights: the boss's own scale, held between these. `most`: what he is beside Ginger, the smallest boss
   * of an ordinary Boss Battle (1.38; the rest are less). Beside a dungeon's little minions the boss's scale alone made him 2.1 to 2.2.
   */
  least: 1,
  most: 1.39,
  /**
   * A ranked 1 v 1's final board (docs/decisions/2026-12-28-finisher-1v1.md): the winner's champion and the losing king. `phoneAt`,
   * `pageAt`: after the game ends on a phone's board, and after the end page shows on a computer. Sizes in squares: `squares`, his body's
   * box; `apart`, from his feet to the middle of the king; `ground`, how far over the foot of a square figures stand.
   */
  board: {
    phoneAt: 250,
    pageAt: 500,
    squares: 1.55,
    apart: 1,
    ground: 0.07,
    /** The king's fall on the third hit, and how long each hit before it pushes him. */
    tipMs: 420,
    joltMs: 240,
    /** On a phone, a tap this soon after the end is the last move's own, so it doesn't skip him. */
    tapAfterMs: 300,
    /** A phone's end page opens this long after the end whatever becomes of him (his part, begun as late as `lateMs`, is over by then). */
    mostMs: 6000,
  },
} as const;

/**
 * The end screen (Eric, Nov 20; docs/decisions/2026-11-20-end-screen.md; the app's components/EndScreen.tsx): every match's result
 * shows "XP EARNED" (and on ranked 1 v 1, "RP EARNED" first) counting up from 0, the number lobbing into its bar, the bar filling from
 * where you were (a level or a division reached: the bar flashes full and goes on from 0), then the quests the match moved sliding to
 * their new counts. A tap anywhere but a button skips to the end. Reduced motion: the end at once, one ding. Times in ms; sizes in px.
 * The bar's span is XP.perLevel (RANKED_1V1.pointsPerDivision for RP), never a number of its own.
 */
export const END_SCREEN = {
  /** After the screen (and the game's XP) shows, before the first count: a beat to take in the headline. */
  startMs: 450,
  /** The count-up from 0 to the total (Eric: "should only be like 1.5 sec to reach total"), on an ease-out curve. */
  countMs: 1500,
  /** The number holds at its total before it lobs. */
  holdMs: 280,
  /** The lob into the bar's slot. */
  lobMs: 620,
  /** How far the lob's arc rises above its two ends. */
  lobLift: 18,
  /** The number's size when it lands in the slot (a share of its size). */
  lobEndScale: 0.38,
  /**
   * The bar's fill: between these, by how much of a level it gains. (max 2800 since Nov 20, was 2200: a top game's fill "a bit
   * longer" so its pings' hold at the top pitch is felt; `ping` below.)
   */
  fillMs: { min: 1300, max: 2800 },
  /** The shortest fill of one stretch (between two levels). */
  stretchMinMs: 120,
  /** A level (a division) reached: the pause at full while "Level 3!" pops. */
  levelMs: 650,
  /**
   * A new tier (Eric, Dec 16; components/RankUp.tsx): the full bar (or a top tier's plate) held this long before the rank-up opens over
   * the page, so you see where you got to first.
   */
  rankUpWaitMs: 500,
  /** Between the RP's bar and the XP's count (ranked), and before the quests. */
  gapMs: 300,
  /** The pings at most this often (a 150 XP count would otherwise ask for 90 a second). */
  pingGapMs: 42,
  /**
   * The pings' pitch (Eric, Nov 20, of the six-note scale stepped by the bar's share: "it sounds like it jumps ... it should be
   * progressive, ... goes up a bit higher pitch, then it stays at a certain amount"; then "keep going up a little bit more ... if
   * you only get 100 XP, then it wouldn't do that. But say if you got like 500 XP ... it would get higher pitched, and then it
   * would only stay there for maybe like a second"). It follows the XP counted so far, not this game's share: from `hz` (C6) up
   * `semitones` (a major sixth), eased 1-(1-r)^2, r = XP so far / the XP that reaches the top. A top game (`topXp`) reaches the
   * top with about `holdMs` of its fill (fillMs.max) left and holds there; a 100 XP game only climbs a little. RP counts as XP
   * by its bar's share. The count-up's pings: the same rule at `countRatio` (an octave down). `level`, `countLevel`: how loud.
   * core's xp.ts: xpPingHz.
   */
  ping: { hz: 1046.5, semitones: 9, topXp: 500, holdMs: 1000, countRatio: 0.5, level: 0.065, countLevel: 0.05 },
  /**
   * The level-up, in the steel pan (Eric, Nov 20, after the mallet chord was "way too goofy" and the bells too deep: "the pan is
   * actually better than the bells ... let's make that the official one for now"): a quick run (G5 C6 E6 G6, `stepMs` apart),
   * then a chord (C6 E6 G6 C7) at `chordAtMs`. One sound for the end screen's level-up, auto chess's and a finished quest.
   * `gain` trims the whole sound (the run and chord keep their balance) so its peak, the chord's four notes struck together, stays
   * under half a move's, as every synthesized sound's does, and its loudness under the chime's it replaced (measured Nov 20: at
   * 1 the peak was 0.62, a move's 0.57; at 0.4 about 0.25, the reveal's three dings 0.29). Louder or softer: this one number.
   */
  levelUp: { run: [783.99, 1046.5, 1318.51, 1567.98], stepMs: 60, runLevel: 0.8, chord: [1046.5, 1318.51, 1567.98, 2093], chordAtMs: 300, chordLevel: 0.75, gain: 0.4 },
  /** The end of the fill: one soft pan note (G6), quieter than the level-up (was a bright two-note bell: "goofy"). */
  ding: { hz: 1567.98, level: 0.35 },
  /** Each moved quest's slide, and the gap before the next. */
  questMs: 650,
  questGapMs: 250,
  /** The most quest rows the box shows (as many as the game moved, up to this; none kept empty: Eric, Nov 26). */
  questRows: 2,
  /** How long the end screen waits for the quests' answer before it goes on without them. */
  questWaitMs: 4000,
  /** The bosses' row (1-2-1): the one in front fits this box, the two behind this one (px). */
  frontBoss: { w: 130, h: 98 },
  backBoss: { w: 80, h: 66 },
  /** The largest a boss is drawn there (screen px a sprite px). */
  bossMaxScale: 2,
  /**
   * The coin strip under the XP box (Nov 25; the payments design's section 11; components/CoinStrip.tsx): after the XP fill, one coin
   * for every `coinPer` coins (at least 1, at most `coinsMax`) drops into a pile, `coinGapMs` apart, each fall `fallMs`; the count rolls
   * with them. `clinkGapMs`: the landing clinks (clawCoin) at most this often; the end's cascade (sell) once.
   */
  coins: { coinPer: 5, coinsMax: 10, coinGapMs: 110, fallMs: 420, clinkGapMs: 90 },
} as const;

/**
 * Quests (Eric, Nov 9; XP phase 3; the approved design's sections 3 and 5, notes/briefs/design-xp-quests.md;
 * docs/decisions/2026-11-09-quests-*.md; core's quests.ts has the rules, server/quests.ts deals them and pays them):
 *   - **Dailies:** `dailyPerDay` new ones each XP day (it starts at XP.dayStartUtcHour, 08:00 UTC), dealt the first time your quests
 *     are read that day (home, or a game's end). Unfinished ones carry over, but at most `maxDailies` wait (Hearthstone's kindness
 *     rule): a day's deal tops you up to it, never past it. Each unfinished daily has `rerollsPerDaily` free reroll a day (Eric, Nov 10: one per daily,
 *     not one per day); its replacement's is used for that day. (The server keeps one: `quests.rerolled_day`; 1 is the only value.)
 *   - **The weekly:** one, dealt each week (from Monday at XP.dayStartUtcHour UTC: `weekStartDay`, 1 = Monday); it doesn't carry.
 *   - **Progress:** only a game that earned XP (a counted game: XP's rules) counts, once per game per quest, decided on the server:
 *     online games by their match room's facts; a solo game (its moves and its win are the device's word) only for "finish games"
 *     quests, and only with `soloMinMinutes` of the server's own time (as the daily reward's). A win counts only if the game's win
 *     XP was paid (a friends' lobby's once a day per opponent). Nothing while PAUSE_REWARDS is on.
 *   - **Rewards:** paid by the server through the ledger the moment a game completes a quest, once per quest, in the same batch as
 *     that game's XP: its XP joins the game's XP box ("Quest +300"), its crates (of XP.rewardCrate) and key show in the result's toast.
 *   - **The pool:** only modes always playable (bots fill Squads, 50 v 50 and raids); no auto chess (played on your device), no
 *     ranked 1 v 1 (it needs another person), no "fight boss X" (a raid's boss is drawn at random; Boss alone is played on your
 *     device). `counts`: which counted games move it: "any" any game, "win" a won online game, "boss" an online boss raid,
 *     "bossWin" a won raid, "squads" a Squads game, "crowd" a 50 v 50 game. `weight`: how often it's dealt (wins rarer: the
 *     design's "win quests stay rare"). `icon`: the row's picture ("boss": a live boss's portrait).
 *   - **Progress shown (Eric, Nov 10; docs/decisions/2026-11-10-quest-progress.md):** back on home after a game that moved a quest,
 *     the overlay opens by itself and slides each moved bar from its old count to its new, one after another: `show.startMs` after
 *     it opens, `show.slideMs` each, `show.gapMs` between; a quest it finishes gets `show.finishMs` for its finish (the glow, "Done!",
 *     its reward's burst). A count's tick sound plays at most every `show.tickGapMs`.
 */
export type QuestCounts = "any" | "win" | "boss" | "bossWin" | "squads" | "crowd";
export interface QuestDef {
  id: string;
  name: string;
  goal: string;
  target: number;
  counts: QuestCounts;
  weight: number;
  xp: number;
  crates?: number;
  keys?: number;
  /** The Item Forger's (Dec 17): Forges (a random tier each, TRACKERS.tierOdds) and Forge Crates it gives. */
  forges?: number;
  forgeCrates?: number;
  icon: { kind: "boss" } | { kind: "squad" } | { kind: "board"; piece: "knight" | "rook" | "queen" | "pawn" } | { kind: "forge" };
}
export const QUESTS = {
  dailyPerDay: 2,
  maxDailies: 3,
  rerollsPerDaily: 1,
  weekStartDay: 1,
  soloMinMinutes: 3,
  /**
   * Hours after the quests overlay is closed (Got it, ×, Escape, a tap outside) before it may open by itself again, either way (the
   * day's first visit, a game that moved a quest), per account on this device; the Quests button opens it any time. Eric, Nov 24: "once
   * you hit got it, it shouldn't appear again. Let's put it on a 12-hour timer so it only reappears for every person every 12 hours unless
   * they manually go to the quest button". Eric, Dec 17: "every 48 hours it can pop up again ... it's always popping up when I'm done with
   * games": 48, counted from its last opening by itself or its last close, and a game that moves a quest no longer opens it (a green
   * dot on the Quests button says so instead).
   */
  autoOpenGapHours: 48,
  show: { startMs: 450, slideMs: 750, gapMs: 250, finishMs: 1100, tickGapMs: 70 },
  daily: [
    { id: "boss-hunter", name: "Boss Hunter", goal: "Win a Boss Battle", target: 1, counts: "bossWin", weight: 1, xp: 300, crates: 1, icon: { kind: "boss" } },
    { id: "raid-party", name: "Boss Fighter", goal: "Play 2 Boss Battles", target: 2, counts: "boss", weight: 2, xp: 300, icon: { kind: "boss" } },
    { id: "squad-up", name: "Squad Up", goal: "Play 2 Squads games", target: 2, counts: "squads", weight: 2, xp: 300, icon: { kind: "squad" } },
    { id: "fifty-fifty", name: "Fifty-Fifty", goal: "Play a 50 v 50 game", target: 1, counts: "crowd", weight: 2, xp: 300, icon: { kind: "board", piece: "queen" } },
    { id: "warm-up", name: "Warm Up", goal: "Finish 3 games", target: 3, counts: "any", weight: 2, xp: 300, icon: { kind: "board", piece: "pawn" } },
    { id: "winner", name: "Winner", goal: "Win 2 online games", target: 2, counts: "win", weight: 1, xp: 300, crates: 1, icon: { kind: "board", piece: "rook" } },
  ] as readonly QuestDef[],
  weekly: [
    { id: "regular", name: "Regular", goal: "Complete 10 games", target: 10, counts: "any", weight: 1, xp: 1500, crates: 1, keys: 1, icon: { kind: "board", piece: "knight" } },
  ] as readonly QuestDef[],
  /**
   * The "Item Forger" quest (Eric, Dec 16 late; scoresheets part 4, docs/areas/scoresheets.md): every account holds it until it's done,
   * shown first among the dailies, never rerolled, never dealt again (a row of its own, `quests.period` 'once'). Any finished game counts,
   * as "any" quests count. It pays `xp`, a Forge (its tier rolled by TRACKERS.tierOdds and stored at the claim, never tradeable) and the
   * Forge Crate (one forgeable Legendary or Mythic item, never a ride, its copy never tradeable). No coins (Eric: a script could farm them
   * on new accounts). Dealt only where scoresheets are open (TRACKERS.enabled; admins while it's off).
   */
  forger: { id: "item-forger", name: "Item Forger", goal: "Play 5 games", target: 5, counts: "any", weight: 0, xp: 250, forges: 1, forgeCrates: 1, icon: { kind: "forge" } } as QuestDef,
} as const;

/**
 * The Forge Crate (Dec 17; the Item Forger's; core scoresheets.ts forgeCrateItems, rollForgeCrate): its id, its copies' `items.crate`
 * (forgeable: it isn't one of FORGE_EXCLUDED_CRATES; never traded: `items.no_trade`), and its name.
 */
export const FORGE_CRATE_ID = "forge-crate";
export const FORGE_CRATE_NAME = "Forge Crate";

/**
 * Boingo's claw machine (Eric, Nov 6; docs/decisions/2026-11-06-claw-machine.md): one boss token in, a chance at that boss's Boss
 * Crate. Decided by the server as the coin goes in (server/claw.ts): `winChance` of the time the crate goes into your inventory,
 * unopened. The claw's ride on screen only shows that answer: the stop tap never changes it. At 0.25 a crate costs 4 tokens on
 * average, against BOSS_CRATE_PRICE's 3 tokens (or 1 token and a key): a use for extra tokens, not a cheaper crate.
 *   - `roamSeconds`: how long the claw roams on its own before it drops anyway (no tap needed);
 *   - `dropMs`, `liftMs`, `carryMs`: the claw going down, coming up and carrying over the chute (a loss slips at the top of the lift).
 */
export const CLAW = {
  winChance: 0.25,
  roamSeconds: 8,
  dropMs: 900,
  liftMs: 900,
  carryMs: 1100,
} as const;

/**
 * Fair play (the `fairplay` delegate): reports, cases and what each level does. See DECISIONS.md, "Fair play".
 *   - watch: recorded only (the player's moves are kept as evidence);
 *   - review: a person (or the automated reviewer) looks; meanwhile their results are held off ranking (the rating,
 *     its chart, "Top N%", later leaderboards and ranked) until cleared;
 *   - banned: no online play (solo stays open), with an appeal.
 */
export const FAIRPLAY = {
  /**
   * What detection may do on its own: "watch" records levels but acts on none of them (until the simulation's numbers
   * are in DECISIONS), "review" also opens reviews, "pool" also sends a level that used to ban to the engine pool (`pool`
   * below), "ban" bans it instead. Reports and admins act whatever this says; the automated reviewer never bans. Automatic
   * bans stay off (the outside review of Nov 10, finding 3: the ban bar's evidence is the judges' numbers, which devices
   * send); "pool" since Nov 10 (Eric: "we just keep them in hell basically"), reversible by a person's Release.
   */
  enforcement: "pool" as "watch" | "review" | "pool" | "ban",
  /**
   * A ban means you can't sign in (Eric, Nov 13; docs/decisions/2026-11-13-ban-blocks-sign-in.md): every request to the server with a
   * session (or a browser marked banned) is checked against fair play's cases before its route runs (server/ban-gate.ts). Each Worker
   * instance keeps a "not banned" answer this long per session, so the live line's and the town's polls stay without a database read
   * most of the time; a ban made on the same instance counts at once, one made elsewhere within this long. A minute (the review of
   * #687, minor 5: 30 s at first): a ban counting within a minute costs nothing, and halves the gate's reads on those polls.
   */
  banCheckMs: 60_000,
  /**
   * The engine pool (Eric, Nov 10; docs/decisions/2026-11-10-engine-pool.md): an account detection puts here only ever meets other
   * pooled accounts (or bots) in every queue, and nothing on its screen differs. In: a level that used to ban (`enforcement` "pool"),
   * or a new account with `newHits` of its first `newGames` fair-play matches at the one-match ban bar (`levels.banOne*`), with no
   * review. Out: a person's Release on the review page. Its evidence is kept while it's pooled. (Since Nov 11 one deep-checked match
   * past every `banOne*` bar pools too, as the two-match path does: Eric, "It's better we put people in this queue than under";
   * docs/decisions/2026-11-11-near-best.md.)
   */
  pool: {
    newGames: 10,
    newHits: 2,
    /**
     * The pool list's hints (admin.ts, poolHint): "getting crushed" from 1 v 1 games against pooled players only (at least `games`, scoring
     * under `below`); crowd and raid results never (bots and bosses beat everyone). "Strength down": the in-pool matches' average
     * (`dropMatches` or more) `drop` or more below the best of the matches that pooled them.
     */
    hint: { games: 5, below: 0.3, drop: 400, dropMatches: 3 },
    /** The pool's JSON download: players per file (each file's full case: about 10 queries a player, under D1's 1,000 a request). */
    exportPage: 50,
  },
  /**
   * The way out of the engine pool (Eric, Nov 29; docs/decisions/2026-11-30-boss-results-guard.md). Never automatic: a person's Release.
   * "Looks human now: Release?" (the review page's pool tab and the morning digest): the newest `matches` pooled matches with
   * `score.minCounted` counted moves or more each averaging a strength of `maxPerf` or under (200 under the one-match bar's
   * `levels.banOnePerf`, 800 under `levels.poolStrength`) and an evidence of `maxEvidence` or under, and none since pooling at the
   * one-match bar. Never for a player
   * pooled a second time: a person decides from the whole history. After a Release, a closer watch for `watchDays`: each match is kept
   * and deep-checked at once, in full (fairplay-deep.ts), so one at the one-match bar pools them again within the schedule's next run.
   * Each of the `matches` deep-checked by then (all their counted moves), and no more engine-like than honest players that strong (the
   * review of #1088, S6: throttled cheaters, the engine on 20 to 40% of moves or its 2nd and 3rd choices, had looked human on averages):
   *   - `top3`: their picks in the deep re-check's top 3 (of those it checked) at most `over` above honest players', whose share is
   *     `at2000` at a strength of 2,000 and `per100` more each 100 stronger;
   *   - `like`: their picks that were its very best, less `top3` times those in its top 3, plus `evidence` times their average
   *     evidence, at most `over` above honest players' (`at2000`, `per100`). The near-best share alone can't tell a throttled engine
   *     from an honest player that strong (a throttled one's very best moves come with as few top-3 picks as a weaker player's).
   *   Honest players' lines: the honest and Maia people of `FAIRPLAY_RELEASE=1 fairplay-sim.ts` (reports/fairplay-release.md); `over`:
   *   about 1 honest player in 5 over each.
   */
  release: {
    matches: 10,
    maxPerf: 2200,
    maxEvidence: 4,
    /**
     * The crowd's automatic release looks once (the #1139 delta review's D2; server fairplay.ts crowdPoolAct): "Looks human now" over
     * their first `lookAt` pool matches only, a fixed set, so it reads them once (when all are deep-checked). The sim on GitHub's runners
     * (reports/fairplay-release.md: 1,000 a kind, 60 matches, the lock after each): a look after every match freed 465 and 554 per 1,000
     * of the part-time engine users (20 to 40% of moves) within 60 matches; one look, 87 and 91; every other engine kind 0 either way.
     * Honest players and Maia's strong people: 330 to 886 per 1,000 at the one look; the rest wait for a person (the pool tab's "Release?"
     * reads their newest `matches`), and kept in, 6 per 1,000 of Maia 2600 (likeliest move) and 1 of Honest 2700 were locked within 60
     * matches (a person reviews them, never a ban by itself).
     */
    lookAt: 20,
    watchDays: 30,
    top3: { at2000: 0.705, per100: 0.0169, over: 0.12 },
    like: { top3: -1.5, evidence: 0.04, at2000: -1.055, per100: 0.0202, over: 0.07 },
  },
  /**
   * HunChess AntiCheat (Eric, Dec 2; docs/decisions/2026-12-02-anticheat-unify.md; the numbers: reports/anticheat-pool.md): one record per
   * player across modes, each mode read by its own measured bars, the strongest outcome taken (1 v 1's review level pools; the crowd's ban
   * level pools, its review goes to a person). Outcomes: none, watch, the silent pool, then the lock (a person reviews for a ban) or an
   * automatic release. Every number of the pool is here, so the real-games job's result is a settings change.
   */
  anticheat: {
    /**
     * The lock (Eric, Dec 2: "if they continue to cheat, and reach the next threshold of near certainty, they are stuck there forever unless
     * manually removed even if they turn it off"): their ranked 1 v 1 pool games read at `lockTimes` times 1 v 1's review bars (duel
     * `fast.one`, `fast.two`, `levels.review`, `second.review`, `above.review.start`, `above.deep.start`; core anticheat duelLockSettings), at the rating
     * they had when pooled. Locked: pooled until a person removes them, and their own moves no longer scored (Eric: "it's effectively a
     * black hole for them at that point"). 2: 0 of 18,000 honest players locked with theory skipped, 74% of pooled engine users still
     * cheating there locked (median 9 pool games, real games' length; 92% in 4 with the bank's games whole); 2.5 if a run shows an honest
     * player locked at 2. Past Maia's range only the starting
     * bars double, not the step per game (2 × start + step × (k − 1) over k games: 1.43 times the review bar at 10), as the sim measured.
     * A crowd pooling's lock: a pool match at the crowd's ban level again (server fairplay.ts).
     */
    lockTimes: 2,
    /**
     * 1 v 1's automatic release, for a player 1 v 1 pooled: their ranked 1 v 1 pool games since the pooling say a person's moves and not an
     * engine's. Over `games` or more games with moves read and `moves` or more counted moves in all, a person is `evidence` likelier than
     * each of three engine users (on `engine.share` of the moves, on every move of `engine.some` of the games, its 2nd or 3rd choice on
     * `engine.share`), and the games are below watch together. Or the same on the moves after each game's first `after` alone, `later`
     * likelier (a prepared opening doesn't hold anyone). Nothing of theirs waiting for prices or the deep check. Short games count for what
     * they hold, so resigning quickly neither helps nor gets in the way. Still pooled after `personAfterGames` such games: a person looks.
     * On release their 1 v 1 rating, deviation, rank points, peak and streak go back to what they were when pooled. `read`: the newest pool
     * games read for it. `long`: or, as before Jan 2027, the newest `long.games` of `long.minCounted` counted moves or more, below watch
     * together, whatever the sums say (an honest player whose moves often match an engine's gets out this way). `odds` (on since Jan 1, 2027,
     * when it passed its one test on unread people: packages/sim/scripts/anticheat-real/WAY-OUT-PASS.md): or the two-game rule's reading of them
     * (duel.odds: won positions too, the very move played, both fits, the worse one counting): over `games` or more games it reads with
     * `counted` or more counted moves in all, a person is `evidence` likelier than each of those engine users but the 2nd or 3rd choice's
     * (the second fit is theirs), no game is past `most` or has a number missing, and the games are below watch together. `settleHours`: a
     * pool game that has ended but isn't settled, or whose drawn moves (`duel.spotPlies`) our program hasn't scored, holds every release for this
     * long, counted for each game. It settles by `duel.programWaitHours` with what came, and the player is read again then and once the drawn
     * moves are in; only one that fails to settle every time, or a draw our program never scores, is passed over here.
     */
    release: { games: 4, moves: 30, evidence: 2, after: 4, later: 3.5, engine: { share: 0.3, some: 1 / 3 }, personAfterGames: 20, read: 60, settleHours: 48, long: { games: 10, minCounted: 12 }, odds: { on: true as boolean, games: 4, counted: 15, evidence: 2, most: -1 } },
    /** A pooling within this many days of a release (anyone's) goes to a person instead of releasing automatically. */
    againDays: 90,
    /**
     * Nobody sits pooled forever (Fable 2, Dec 2): a pooled player with no lock after this many days goes to the top of the review page's
     * open list ("pooled N days, no lock") and the morning digest counts them, for a person to decide. Never an automatic release. 14: about
     * twice the median honest release (30 pool games, 6 days: reports/anticheat-pool.md), so a person sees the ones the releases missed
     * while they still play.
     */
    personAfterDays: 14,
    /**
     * A pooled player's new account (Fable 1.4, server fairplay.ts linkPooled; the #1169 review's S1): an account made after the pooling
     * is linked through a device only when the pooled account played from it within `deviceRecentDays` before its pooling, or after (a
     * school or library computer it used once long ago links nobody), and only on a device `deviceAccounts` accounts or fewer have played
     * from (the pooled one and the new one count: a shared family laptop or a club's is left alone, and a busy machine costs one bounded
     * read). 30 days: a cheater's own device is in use around the pooling. 3: the pooled account and two new ones; a deliberate evader
     * escapes the device link with a private window anyway, so the cap costs little.
     */
    link: { deviceRecentDays: 30, deviceAccounts: 3 },
    // (The pool's ranked 1 v 1 matchmaking has no setting: a pooled ticket meets another pooled one or a resident in range, at once, as
    // anyone meets a resident (server queue.ts poolMayMeet; the #1139 delta review's D3: any wait was slower than ranked's 0 s median).)
  },
  /**
   * The boss results guard (Eric, Nov 29: "the most likely way people cheat is by just using an engine on their second monitor"; "we
   * don't flag a single game"; docs/decisions/2026-11-30-boss-results-guard.md). Solo boss battles and Battle Tower floors are played on
   * the device, so nobody judges their moves: the server weighs their results instead. Every boss battle is recorded (server
   * fairplay-bosses.ts) and the schedule weighs a player's against their online strength (core boss-guard.ts). A flag is a line on the
   * review page and in the morning digest, and keeps them off the tower's leaderboards: never a ban, never the pool. Loose at first:
   * only the extreme (reports/boss-guard.md, false flags per 1,000 honest players at every strength).
   */
  bosses: {
    /** The battles weighed: those of the last `windowDays` (after a person's clearing), at most `windowBattles`, the newest first. */
    windowDays: 30,
    windowBattles: 300,
    /**
     * An honest player's chance to win a battle: Elo's expected score for their strength plus `edge` (the God King's help, learning the
     * powers, Maia's human slips) against the boss's level, held between `minChance` and `maxChance` (no battle is sure either way: the
     * tower sim's bots lost 1 floor in 4 to bosses 1,000 below them). Generous on purpose (the simulation: 400 flagged 50 to 80 honest
     * players per 1,000 whose own edge was up to 600; 700 flags 0 to 2.5).
     */
    edge: 700,
    minChance: 0.05,
    maxChance: 0.97,
    /**
     * No online strength (no fair-play matches, no rating, fewer than `duelGames` 1 v 1 games): counted as this strong (a strong club
     * player). A thin one (resting on fewer than `solidMatches` judged matches, and no 1 v 1 rating with `duelGames` games) is counted
     * `thinMargin` above its reading, up to `unknownStrength` (a reading from 1 or 2 matches can be about 400 off): one bad online match
     * mustn't make a strong player's boss wins look improbable (the review of #1088, S3), and a few online matches mustn't hide an
     * engine on Very hard either (its delta review, SF1: weighed as 1,800, those cheaters were never flagged).
     */
    unknownStrength: 1800,
    thinMargin: 400,
    duelGames: 5,
    solidMatches: 5,
    /** A flag: at least `minWins` wins whose chance for an honest player of their strength was 1 in 10^`tailBar` or less. */
    minWins: 5,
    tailBar: 8,
    /**
     * Too fast: a win in `quickMoves` of your own moves or fewer is quick, and at most `quickShare` of an honest player's wins are (the
     * tower sim's bots: 19% of their 477 wins). Only battles an honest player that strong would probably lose count (their chance under
     * `quickBelow`): against weaker bosses quick wins may well grow common as the gap grows (the review of #1088, S2). `quickMin` such
     * wins at 1 in 10^`tailBar` or less flag too.
     */
    quickMoves: 15,
    quickShare: 0.25,
    quickBelow: 0.5,
    quickMin: 3,
    /** Battles are kept this many days (a flagged player's while flagged). */
    keepDays: 90,
    /** Players the schedule weighs a run (those with battles it hasn't read yet). */
    perRun: 50,
  },
  reports: {
    /** What a report can be about (the sheet's buttons, in order). "Cheating" asks for the deep check; the rest open a watch, for a person to read. */
    reasons: ["Cheating", "Offensive name or icon", "Something they typed in chat", "Something else"] as const,
    /**
     * The sheet's chat reason (Eric, Dec 3: "add a report button there with chat as an option"): the server attaches the reported
     * player's typed lines it still holds in the rooms the reporter reads (the global chat, the town's, and the match the profile was
     * opened in), never words from the reporter. At most `typedLines` of them, none older than `typedWindowMs`. Only signed-in
     * players may use it (those who may type). docs/decisions/2026-12-03-chat-report.md.
     */
    typedReason: "Something they typed in chat",
    typedLines: 10,
    typedWindowMs: 30 * 60_000,
    /**
     * Each room (a lobby or match, a 1 v 1, the global chat) holds typed lines for reports apart from its chat log, so other lines
     * never push them out (the review of #1220, S1): each account's newest `typedLines` from the last `typedWindowMs`, and at most
     * `roomHold` in a match's room (a lobby or a 1 v 1), the oldest going first past it. Server-only, in memory or the room's record;
     * gone with the room. The global chat holds its whole window instead: GLOBAL_CHAT.capCount × typedWindowMs / capWindowMs lines
     * (9,000; the most it can show in 30 minutes), in memory only, about 3 MB of ordinary lines and 12 MB at most (every line 240
     * emoji), so a flood of new accounts can't push out a line typed earlier (the delta review of #1220, Should 2).
     */
    roomHold: 300,
    /** A second chat report about the same player (same reporter, same match or day) adds the lines held then: at most this many, the newest. */
    typedKeep: 30,
    /**
     * The same chat report again (same reporter, player and match or day) reads the rooms and saves what they hold at most once in
     * this time; a repeat sooner is answered "already reported" and costs one D1 read (the delta review of #1220, Must 1: a repeat
     * isn't counted against `perDay`, so each one was three room calls and a D1 write).
     */
    rereadMs: 60_000,
    /**
     * A report from a line in the town square's chat (its menu's Report): it carries the line's text and time, which the
     * server reads from the room itself. Not one of the profile sheet's buttons: a report of a line needs the line.
     */
    chatReason: "Offensive chat",
    /** Reports one account can make a day (one per player per match; outside a match one per player a day). */
    perDay: 20,
    /**
     * A cheating report asks for a deeper look and opens nothing by itself: only the games decide (Dec 31; server fairplay.ts askDeep;
     * docs/decisions/2026-12-31-fair-reviews.md). It gives the reported player a place in the deep check's queue: their newest `placeGames`
     * matches and as many 1 v 1 games still kept, the one reported, and those they play in the next `placeNextDays`. (1 v 1: games read past
     * Maia's range, as inside it the first check has already priced every move.) One place a player in `placeDays`, however many report
     * them. Only a signed-in reporter who shared a match with them buys one, at most `placesPerReporter` in `placeDays`, and none while
     * their places of the last `cleanDays` came back clean for `cleanReports` different players (a game deep-checked since the report,
     * nothing found) and led to no review. A report made during the match waits up to `placeWaitHours` for the match's results.
     */
    placeDays: 7,
    placeNextDays: 2,
    placeGames: 5,
    placeWaitHours: 3,
    placesPerReporter: 5,
    cleanReports: 3,
    cleanDays: 30,
    /** The case page counts the cheating reports of this many days. */
    shownDays: 7,
  },
  /**
   * The full file (Jan 1, 2027; server fairplay-file.ts, packages/anticheat full-file.ts): one player's stored games read by every
   * check, for a person to look at; nothing acts on it. Made when `reporters` different people reported them for cheating within `reportDays`
   * (each within the limits above), when their case reaches review or the pool, when their 1 v 1 games reach watch, or by an admin's
   * button. One file a player. The 15-minute schedule builds
   * `perRun` at a time; one still waiting for a check or the deep check is built again every `againHours`, for `againDays` after it was
   * asked for. It reads the newest `games` 1 v 1 games and as many crowd matches, and goes `keepDays` after that with no open case.
   */
  file: {
    reporters: 2,
    reportDays: 30,
    perRun: 3,
    againHours: 12,
    againDays: 14,
    games: 100,
    keepDays: 30,
    /** Its 1 v 1 checks leave out each game's first judged moves, where people play what they prepared. */
    skipMoves: 4,
    /** The two checks on trial below read each game from this move on, by the game's own count, so that prepared openings count less. */
    fromMove: 15,
    /**
     * A person's chances refitted on real people, for two checks on trial (anticheat fitted-readers.ts): the weights of near the engine's
     * best and of good or better (a constant first), over 7 facts about a move, each less its mean (`mu`) and over its spread (`sigma`).
     * Fitted on 236 honest public players of August 2026 (Lichess open database, CC0), 3,236 games, 32,490 counted moves.
     */
    fits: {
      near: [-0.26719, 2.0271, -0.0072659, 0.0097816, -0.055821, 0.10119, 0.0018383, -0.015048],
      ok: [1.1636, 0.0095875, 2.1145, -0.019249, -0.08636, 0.1903, 0.025562, -0.0027274],
      mu: [-0.33917, 1.0455, 0.30836, 0.47479, 0.19142, 0.80851, 0.1951],
      sigma: [2.1827, 2.2045, 0.43277, 0.49937, 0.29047, 0.9341, 0.2681],
    },
  },
  /**
   * The room record (Jan 1, 2027; packages/anticheat room-record.ts): how hard a crowd position was, by what everybody else in the room
   * picked and their ratings, then a player's picks against it over their newest `matches` matches. At `watch` it opens a watch, and it can
   * do nothing more (docs/decisions/2027-01-01-room-record.md).
   *   - strengths `from` to `to`, `step` apart, are tried, and the one that explains the picks best is the player's;
   *   - a pick from ply `latePly` on is past the opening: the whole record counts for at most `late` times what those say alone, so a
   *     player who knows their openings isn't read as an engine;
   *   - `model`, by the judge's numbers and by either engine's best: the position's difficulty before anybody answers (by its shape: every
   *     position, a best move alone by duel.hardGap, two moves near the best), its spread, what 400 rating points are worth, and an
   *     engine user's chances of each class of move, on its best and on its 2nd or 3rd. Fitted on simulated people and the real games of 2014;
   *   - the full file's Reader needs `readerMoves` counted moves.
   */
  room: {
    matches: 30,
    from: 1000,
    to: 3200,
    step: 100,
    latePly: 20,
    late: 2,
    watch: { best: 3, both: 4.5 },
    /** A pick counts only where this many others picked too: the record was measured with 10 real people or more in the room. */
    others: 9,
    readerMoves: 20,
    model: {
      judge: { prior: [[-1.26, 0.334, -0.197], [0.335, 0.237, 0.057], [0.992, -0.4, 0.798]], sd: [0.801, 0.943, 1.229], slope: [0.27, 0.342, 0.418], engine: [0.72, 0.25, 0.02, 0.01], second: [0.11, 0.63, 0.1, 0.16] },
      either: { prior: [[-0.916, 0.09, -0.037], [0.27, 0.299, 0.273], [1.04, -0.45, 0.8]], sd: [0.82, 0.954, 1.228], slope: [0.284, 0.34, 0.424], engine: [0.88, 0.1, 0.01, 0.01], second: [0.16, 0.7, 0.07, 0.07] },
    },
  },
  /** Evidence (each judged move of a match): kept this many days when the player was flagged or reported, otherwise this few. */
  evidenceDays: 30,
  evidenceDaysUnflagged: 3,
  /**
   * An account deleted while in review or pooled (server account-data.ts): its hashed sign-in identities and device markers are kept this
   * many days after the deletion, so a new account made to get around the decision is caught, then deleted (server fairplay.ts
   * purgeEvidence). A ban's stay as long as the ban stands. 90: an evader comes back within days, and the pool already treats a return
   * within `anticheat.againDays` (90) as a repeat; an honest player who left starts fresh after it. Its device links end sooner
   * (`anticheat.personAfterDays` after the deletion: server fairplay.ts LINK_LIVE).
   */
  deletedKeepDays: 90,
  /** Entering review holds the player's online results from this many days back (the matches that put them there). */
  holdBackDays: 7,
  /**
   * The deep re-check (server/fairplay-deep.ts): a flagged player's counted moves searched again on the engine server
   * (native Stockfish, the full network), over every legal move (in groups of at most 8, one search each: the engine's
   * own candidates, never the judges' list; Nov 10). "Deep match": the pick is at or near the deep search's best (`nearBestLoss`). Run by the Worker's schedule: cases in review at once, others off-peak, within a daily
   * budget of its own (its own container instance, so matches never wait behind it).
   */
  deep: {
    nodes: 2_000_000,
    /** Matches queued for it: a match scoring this much, or any match of a player with an open case (or a cheating report's place, `reports.placeDays`). */
    queueScore: 2,
    /** A match scoring this much is read as a review's are: first, at any hour and every counted move, so the one-match bar (`levels.banOne*`) can be read. */
    fullScore: 8,
    /** Searches a day, and per scheduled run. */
    dailySearches: 500,
    perRun: 40,
    /** Players one scheduled run reads at most: each one's level is worked out again after it, with `levelQueries` of the run's D1 queries (`OPS.schedule`) kept for it. */
    perRunPlayers: 8,
    levelQueries: 30,
    /**
     * The share of the day's searches kept for the crowd's one look while one waits (`release.lookAt`; Dec 22): its matches go first in the
     * off-peak hours until it's spent, and reviews and the closer watch keep the rest. What it hasn't used when those hours end goes back to them.
     */
    lookShare: 1 / 3,
    /** A match whose position got no answer this many times, while the engine server answered a known one, waits behind every other match (never counted as checked). */
    failTries: 3,
    /** Off-peak hours (UTC, from-to): watch cases are checked only then; reviews any time. */
    offPeakUtc: [3, 10] as readonly [number, number],
    /** The judges' best moves kept with each pick as evidence (FairMove.top): this many. (The re-check searches every legal move.) */
    candidates: 8,
    /**
     * Near the engine's best (Eric, Nov 11; docs/decisions/2026-11-11-near-best.md): a deep-checked pick counts as the engine's best
     * (a "deep match", what `levels.banDeep` and `banOneDeep` read) when it's the search's best or gives away at most this many
     * points of expected score by the search's own numbers (core's nearBest). Two strong engines often prefer different, practically
     * equal moves (the live demo, Nov 11: Stockfish 19's top move was our 17.1's exact best 74% of the time). 1 point is about 0.1 to
     * 0.3 pawns from a level position on Stockfish's win/draw/loss scale (more material, more pawns a point), the judges' own grain
     * for "found the best" (`signals.foundLoss`): never a real mistake. reports/fairplay.md, "Near the engine's best".
     */
    nearBestLoss: 1,
  },
  /**
   * Signals (core/fairplay.ts): which positions count, and what each signal measures. Tuned by the simulation
   * (reports/fairplay.md).
   */
  signals: {
    /** The opening: plies from the starting position that never count (4 moves each). */
    bookPlies: 8,
    /** A pick within this many points of the best found it. */
    foundLoss: 1,
    /** Position complexity: moves within this many points of the best (of those the judges scored). */
    nearPoints: 2,
    /** An only move: every other scored move loses at least this many points. */
    onlyGap: 20,
    /** Only moves and recaptures are skipped when at least this share of the crowd found them, or there's no crowd. */
    obviousShare: 0.5,
    /** Already won or lost: the best move's expected score is below this or above 1 minus it. */
    decided: 0.03,
    /** The crowd's rates need at least this many other people picking (not practicing, no power-up). */
    minCrowd: 8,
    /** A hard position: fewer than this share of the crowd found the best move. */
    hardShare: 0.1,
    /** Match strength: the engine rating over counted moves, starting as if this many 1500-level moves came first. */
    perfPriorMoves: 4,
    /**
     * The evidence model (core/fairplay.ts, honestChance), fitted on the simulation's honest players: [g0, g1, d0, d1]
     * with a crowd, [a, b] without, for the judges' best and for the deep re-check's best.
     */
    findJudge: [0.88, -0.08, -0.13, 0.22, -3.27, 0.8] as readonly number[],
    findDeep: [0.8, -0.14, -0.3, 0.06, -4, 0.9] as readonly number[],
    /** The same for the pick being in the deep re-check's top 3 (from the crowd's share of those three). */
    findDeep3: [0.86, -0.09, -0.02, 0.3] as readonly number[],
    soloFound: [-0.53, 0.24] as readonly number[],
    soloDeep: [-1.17, 0.2] as readonly number[],
    soloDeep3: [0.29, 0.26] as readonly number[],
    /** The old shift model's slope (log-odds per 400 rating points), kept for the report's comparison. */
    hardSlope: 0.24,
    crowdRating: 1500,
    /**
     * The honest strength a player's picks are measured against: the higher of their own history and this match, but
     * never stronger than this (past it, picking like an engine is itself the evidence).
     */
    strengthCap: 2700,
    /** An engine user picks the judges' best at least this often, wherever the crowd stands (the evidence's other side). */
    cheatFind: 0.8,
    /**
     * An engine user's picks against the deep re-check: its best this often, one of its next two or near its best
     * (`deep.nearBestLoss`), neither (its own engine, depth or version can differ from ours). Measured Nov 11: the live demo's
     * Stockfish 19 was our 17.1's exact best 74% of the time; the simulation's other engine splits the rest about 12 to 1
     * (reports/fairplay.md, "Near the engine's best"). Was [0.85, 0.13, 0.02], a guess.
     */
    cheatDeep: [0.74, 0.24, 0.02] as readonly [number, number, number],
    /** Timing: a hard find this fast is suspicious; timing needs this many counted moves with a crowd. */
    fastHardMs: 5_000,
    minTimed: 8,
    /** Timing: think time this little correlated with difficulty (Spearman) is "the same whatever the difficulty". */
    flatCorr: 0.1,
    /**
     * Timing: a pick marked a premove (told to the server before any browser could know its position, the same move)
     * counts as one only when it comes within this long of the clock's start (a premove plays at once: about a round
     * trip); later, it's timed as any pick. A premove's time is left out of timing (fastHard, timeCorr), nothing else.
     */
    premoveMs: 2_000,
  },
  /** The suspicion score: points per signal (each capped), from one match's signals. */
  score: {
    /** Match strength: points per `perfPer` rating above `perfFrom`, once `minCounted` moves count. */
    minCounted: 8,
    perfFrom: 2600,
    perfPer: 100,
    perfMax: 6,
    /** A jump: this far above the player's own history (3+ matches) or rating. */
    jumpFrom: 500,
    jumpPer: 200,
    jumpMax: 3,
    /** Evidence (the log-likelihood that the picks are an engine's rather than an honest player's): points per unit. */
    evidencePer: 1,
    evidenceMax: 14,
    /** A run of found moves (counted ones) this long or longer. */
    streakFrom: 10,
    streakPer: 0.5,
    streakMax: 2,
    /** Timing: per fast hard find (beyond the first), and flat timing. */
    fastPer: 0.5,
    fastMax: 2,
    flat: 1,
    /** Look-aways: moves with a look-away, found at least this often and this much more than the rest. */
    awayMoves: 3,
    awayRate: 0.8,
    awayLift: 0.3,
    away: 2,
  },
  /** Levels from the last matches' scores (newest first, within `windowDays`, at most `windowMatches`). */
  levels: {
    windowDays: 30,
    windowMatches: 10,
    watch: 3,
    /**
     * Review: the average score of the newest `windowMatches` matches with `reviewCounted` counted moves or more each (one left at once says
     * nothing), counted over `reviewOver` matches at least, at `reviewAverage` or more, and `reviewMatches` of them or more at the
     * watch bar: one match never opens a review by itself, beside quiet ones or not (Dec 31; anticheat reviewAverage, atReview;
     * docs/decisions/2026-12-31-fair-reviews.md).
     */
    reviewAverage: 3.5,
    reviewOver: 5,
    reviewCounted: 4,
    reviewMatches: 2,
    /**
     * Auto-ban: only overwhelming evidence, and only from matches the deep re-check has gone through (`banMatchChecked`
     * moves or more each). Either at least `banMatches` such matches in the window whose evidence adds up to `banEvidence`, with `banDeepChecked` moves
     * checked among them, a deep-match share (at or near the engine's best: `deep.nearBestLoss`) of `banDeep` and a best match
     * strength of `banPerf`; or one match past every `banOne*` bar. With `enforcement` "pool", either pools (never a ban).
     */
    banMatches: 2,
    /** (A match counts toward a ban only with this many of its moves deep-checked.) */
    banMatchChecked: 8,
    banEvidence: 9,
    banDeepChecked: 16,
    banDeep: 0.8,
    banPerf: 2200,
    banOneEvidence: 11,
    banOneDeepChecked: 12,
    banOneDeep: 0.9,
    banOnePerf: 2400,
    /**
     * Sustained strength (Eric, Nov 11: "People easily get around that by playing the second or third best move ... by 4 or 5 games,
     * if their Elo is just ridiculous like that, put them in the cheater queue"): the newest `poolStrengthMatches` matches in the
     * window with `poolStrengthCounted` counted moves or more each, their match strengths averaging `poolStrength` or more, pool the
     * player whatever their top-move share (a ban-level verdict, as the bars above; never a ban: `enforcement`). Each match is its own
     * lobby, so no one lobby's judges carry it. reports/fairplay.md, "Sustained strength".
     */
    poolStrengthMatches: 5,
    poolStrengthCounted: 8,
    poolStrength: 3000,
  },
  /**
   * Ranked 1 v 1's automatic checks (Eric, Dec 1: "1v1 is exactly where we need the biggest scrutiny"; core duel-fairplay.ts, server
   * fairplay-duel.ts; docs/decisions/2026-12-01-duel-detection*.md; the numbers: reports/fairplay-duel.md). Every ranked game's moves after
   * the book are scored as the crowd's are, by the judge's search (top 8 at the game's engine budget, and the pick): both players' devices
   * score the whole game once it ends, each player's moves taken from the other's device and checked against their own's (the browser
   * engine is deterministic, so two honest answers on the same build are identical). Any ply the two didn't agree on, our residents'
   * program scores itself on the same build (Dec 1, simplified: no side is left alone). The deep check (the full network on our residents'
   * host) reads suspicious games again, and a reported player's (`reports.placeDays`). A flag opens a review (a person decides); never a ban.
   */
  duel: {
    /**
     * The devices' numbers are waited for this long after a game ends; then whatever they didn't agree on (a device that never sent its
     * numbers, a disagreement, two builds) goes to our residents' program, which scores those plies on the same build. A game it hasn't
     * scored within `programWaitHours` settles with what came (those plies left out); the schedule settles the oldest such games first,
     * until a run has spent its share of D1's queries (`OPS.schedule`). The daily digest warns when the oldest game waiting is `alertHours` past that.
     */
    settleMinutes: 30,
    /**
     * Plies a side our residents' program scores too in a ranked game both devices scored, drawn at random and after it settles
     * (docs/decisions/2027-01-01-duel-rescore.md). 0: none.
     */
    spotPlies: 2,
    programWaitHours: 24,
    alertHours: 6,
    /** A device judges at most this many of a game's positions (a longer game's last ones go unscored by devices). */
    maxPlies: 160,
    /** A pick is "near the engine's best" within `deep.nearBestLoss`, "good" within this many points; else a mistake. */
    goodLoss: 5,
    /** A hard position: the best move's nearest rival loses this many points or more (less than `signals.onlyGap`: not an only move). */
    hardGap: 5,
    /**
     * An honest player's chances (core duelMoveEvidence): logit P(near the best) and logit P(near the best or good), each
     * [constant, per 400 rating points above 1500, a hard position, two or more moves near the best]. Fitted on the simulation's honest
     * players, Stockfish's limited strength and Maia's people (reports/fairplay-duel.md).
     */
    honest: { best: [-1.24, 0.31, 0.26, 1.36], good: [0.43, 0.35, -1.47, 0.9] } as { best: readonly number[]; good: readonly number[] },
    /**
     * An engine user's chances against the judge's search, the same two models over [constant, a hard position, two or more moves near
     * the best]: their engine isn't ours, so its best isn't always the judge's. Fitted on the simulation's engine users (another engine
     * than the judge's, as a real cheater's is). The deep check's moves are read with these too (Dec 1, simplified: its own fit, once
     * `cheatServer`, changed no measured catch and read a strong person's surplus higher).
     */
    cheat: { best: [0.62, 0.45, 1.73], good: [2.94, -1.84, 1.54] } as { best: readonly number[]; good: readonly number[] },
    /** The strength an honest player is measured against is never above this (past it, playing like an engine is itself the evidence). */
    strengthCap: 2700,
    /**
     * What a game's strength (core's matchPerf, the engine rating over counted moves) an honest player shows at a 1 v 1 hidden rating:
     * `at1500` there, `per100` more each 100 points. The simulation's (both on the engine's scale); to be refit from real cleared players.
     */
    expect: { at1500: 1765, per100: 39 },
    /**
     * A device whose numbers for a ply differ from our residents' program's on the same build: in games against this many different
     * opponents, a watch. Off (null) since the #1127 review's S1: our program's numbers replace any difference, so a lie gains a cheater
     * nothing, while an honest device can differ in ways the build doesn't name (an ARM phone, a page whose engine file was updated under
     * it). The case page shows each difference with the device's app version; turn this back on once real phones' logs show no honest
     * mismatch. Charged only to the device's owner: the program's own numbers say which device it was.
     */
    disputeWatch: null as number | null,
    /**
     * The fast path (Eric, Dec 1: "A cheater using every engine move should be flagged in about 25 moves, not 10 games"): one game's
     * human-move evidence over its priced counted moves (`minCounted` or more), `one` or more, or the newest two in a row with `two`: a
     * review at once, against a person at the level they were going in (`human.anchor`). Set by the simulation with the games' bars
     * (`levels`) on held-out people at a steady level (Stockfish's limited strength, another model of people than Maia; the exact numbers,
     * with their ranges, are in reports/fairplay-duel.md). A game read past Maia's range (`human.levelMax`) has its own bars (`above`). A
     * game anchored below who they are now: a watch from `one`, or `two` over two in a row, never a review.
     */
    // (Dec 2, real games: 11 and 15 before. 236 clean real players over 30 games never came within 5 of 11 on one game: the highest of
    // 1,834 clean games was 5.8, and a tail fitted past their 90th percentile gives 0.4 per 1,000 reviewed over 30 games at these bars and
    // the run's 14. reports/anticheat-real.md, "The bars".)
    fast: { one: 8, two: 11, minCounted: 12 },
    /**
     * The later moves must agree (Jan 1): a review stands only when the counted moves after each game's first `after` say an engine by
     * themselves, `evidence` (a log-likelihood) or more over the newest 1 to `windowGames` games; otherwise it's a watch. First moves can
     * be prepared at home. docs/decisions/2027-01-01-duel-pool-rules.md.
     */
    guard: { after: 4, evidence: 4 },
    /**
     * Two games in a row (Eric, Jan 1, 2027; anticheat duel-odds.ts; the numbers and their limits: docs/areas/fairplay.md, "1 v 1"). A
     * move's odds: an engine's chance of a move at its place among the judge's (`fit`: a row for the best move's lead over the next, past
     * none, one, two or all of `leads` points, then the same four for won positions; a column for the 1st, 2nd, 3rd, 4th or 5th, and
     * later places) over Maia's chance of that very move, at least `floor`; `slip`: an engine user still plays this share of moves alone.
     *   - `bars`: what 2, 3, 4, 5 and 6 games in a row must reach together for the pool, when the moves past each game's first
     *     `late.after` come to `late.least` by themselves (an opening learned at home). At most 1 honest pair in 50,000 for two games
     *     (the director's bar B), and as many again for the four longer runs together: an honest player's odds fall with every game.
     *   - `results`: the bar goes up by `step` a point won past what their rating expects in the `games` before those games, past `free`,
     *     at most `most`: a strong blitz player whose one rating is still too low. The games being read never count toward it.
     *   - `notice`: one of their newest `games` at `bar` or more (1 honest game in 200): our program reads their next games first, and a
     *     search right after one waits up to `holdMs` for its answer. Nothing else happens to them.
     *   - `mix`: the same moves read a second time, for somebody who mixes in the engine's 2nd and 3rd choices: its own `fit`, `bars` (null:
     *     no row of that length) and `notice`, and everything else as above. Past either reading's bar is the pool. Both together were set
     *     to move about 4 honest players in 1,000 by mistake over 100 games.
     */
    odds: {
      fit: [
        [0.4555, 0.2281, 0.1103, 0.0529, 0.0167],
        [0.5931, 0.1737, 0.083, 0.0376, 0.0125],
        [0.6862, 0.1445, 0.0655, 0.0255, 0.0088],
        [0.8546, 0.0675, 0.0278, 0.013, 0.004],
        [0.6143, 0.1606, 0.0714, 0.0321, 0.0149],
        [0.682, 0.1048, 0.0566, 0.0414, 0.0123],
        [0.7569, 0.1204, 0.0435, 0.0243, 0.0051],
        [0.95, 0.0148, 0.0101, 0.0031, 0.0031],
      ] as readonly (readonly number[])[],
      leads: [1, 3, 8],
      places: [1, 2, 3, 5],
      floor: 0.05,
      slip: 0.05,
      minMoves: 4,
      bars: [9.6, 13.5, 13, 10, 8] as readonly number[],
      late: { after: 8, least: 1.5 },
      results: { games: 10, free: 1, step: 2, most: 5 },
      notice: { bar: 0.5, games: 2, holdMs: 30_000 },
      mix: {
        fit: [
          [0.2735, 0.2665, 0.1939, 0.0869, 0.023],
          [0.2883, 0.2933, 0.1903, 0.0738, 0.0201],
          [0.3272, 0.2974, 0.1784, 0.0674, 0.0155],
          [0.5838, 0.2175, 0.0968, 0.0338, 0.0086],
          [0.3786, 0.2304, 0.1262, 0.0567, 0.0378],
          [0.4885, 0.244, 0.1195, 0.0463, 0.0138],
          [0.522, 0.2393, 0.1219, 0.0327, 0.0129],
          [0.8887, 0.065, 0.0221, 0.0069, 0.0026],
        ] as readonly (readonly number[])[],
        bars: [11, null, 14.5, null, 12] as readonly (number | null)[],
        notice: 1,
      },
    },
    /**
     * Past Maia's range (rating plus 2 settled deviations past `human.levelMax`, about 2380; Eric, Dec 1: "we can't claim that we're good
     * at flagging for cheaters if we can't actually do it, and it needs to be quick"): a game there is measured against a weaker person
     * than they are, so honest players' evidence grows with their games, and these games are read only by their own bars: every run of
     * their newest games there in a row (1 to `windowGames` of them, each with `minCounted` priced moves; `fast.minCounted` in all), their
     * moves together, against `start` plus `step` for each game past the first (Dec 1, simplified: one line, not a table fitted game by
     * game on a sample too small to see it). Set on held-out people at 2400 to 2900 (reports/fairplay-duel.md, "Past Maia's range"):
     *   - `review` on the devices' numbers;
     *   - `deep` when the deep check read every game of the run: its full-depth search tells an engine's moves from a strong person's far
     *     better than the devices' (a strong honest player's games read lower there, an engine user's higher);
     *   - `watch`; at watch there, the newest game the deep check hasn't read goes to it (tier 1, once a watch), as their new games do.
     * Each bar also allows for their strength (`drift`): an honest player's evidence a game grows with how far past the level they are
     * (about 0.44 more a game for each 100 rating points: reports/fairplay-duel.md, "Past Maia's range"), so `per100` a game for each 100
     * that the top of their rating (rating plus 2 settled deviations, at the run's newest game) is past `from`.
     */
    above: {
      review: { start: 17, step: 2.5 },
      deep: { start: 12, step: 1.5 },
      watch: { start: 14, step: 2 },
      drift: { from: 2600, per100: 0.7 },
    } as { review: { start: number; step: number }; deep: { start: number; step: number }; watch: { start: number; step: number }; drift: { from: number; per100: number } },
    /**
     * The human-move check (v2; Eric, Dec 1: "we know how real players at every level play"): each counted move against a person at the
     * game's level, by Maia-3's chances (our residents' program prices each position at that level: [near the engine's best, good]; v1's
     * fitted chances stand in until it has), as a mixture: a share of the moves an engine's, critical moments with their own share.
     *   - `anchor`: the level is who they were going in (core duelAnchorLevel): the lower of their rating now plus `rdTimes` deviations and
     *     their rating `games` ranked games before (plus its `rdTimes` deviations then) plus `growth` (what a person improves in that many
     *     games); between `levelMin` and `levelMax` (Maia's range). Fewer games: their rating now alone. A game anchored below the top of
     *     their rating counts toward a watch at that level (the director's call, Dec 1: an honest improver's rating trails them), and a
     *     review reads it at the top of their rating, as everyone else's games are read (Fable's point 5, Dec 2: our residents' program
     *     prices an anchored game there too; core duelReviewTop). Past `levelMax`
     *     read with a settled deviation (RANKED_1V1.rating.minRd: a new account seeded high isn't past it from its first game), a game has
     *     only its own bars (`above`).
     *   - `floor`: no chance below this (Maia isn't every person). `critMistake`: a critical moment, where a person at the level makes a
     *     mistake at least this often. `findMax`: "a move no person finds", near the engine's best where a person at the level finds that at
     *     most this often (the case page).
     *   - `fullTop`, `scoreChance` (Dec 1, simplified; Fable's point 7): in a ply whose judge's top `fullTop` moves (the judge scores its
     *     top 8) are all near the best or good, in a position with more, our residents' program scores Maia's moves of chance `scoreChance`
     *     or more that the judge didn't, with the judge's own search, before it sums her chances: Maia puts 13% of her chance on sound moves
     *     the judge never scored there on average (4.6% elsewhere, where the 8th move is mostly a mistake already), and leaving those plies
     *     out instead cost a third of the first game's catch at 1800 and above (reports/fairplay-duel.md, "Unscored moves").
     * reports/fairplay-duel.md has how each was set.
     */
    human: {
      anchor: { games: 50, growth: 150, rdTimes: 2 },
      levelMin: 1000,
      levelMax: 2500,
      floor: 0.03,
      blend: 0.3,
      critMistake: 0.5,
      findMax: 0.15,
      fullTop: 8,
      scoreChance: 0.02,
    },
    /** The games read: those of the last `windowDays`, at most `windowGames` of the newest; a flag needs `minGames` with `minCounted` counted moves or more. */
    windowDays: 30,
    windowGames: 10,
    minGames: 3,
    minCounted: 8,
    /**
     * The slow total (Fable's 1.1, Dec 2; anticheat duelSlowTotal; docs/decisions/2026-12-02-anticheat-slow-total.md): the run over the
     * games goes on past the window, to the newest `games` of the last `days` since the case's last decision, so engine help on a third of
     * the moves adds up. Past `windowGames` the run's evidence allows an honest player `step` a game. Set on real games
     * (reports/anticheat-slow.md), by a rule written before the numbers were read: 320 clean real players (at random, improvers, steep
     * improvers, new accounts) had no one reviewed that today's rules don't review, and the engine on 30% of moves planted on real
     * positions is reviewed within 30 games 62% of the time, from 43% (40%: 91% from 84%; 20%: 8% from 3%). A step of 0.15 over 30 games
     * reviewed one honest improver in 40; 0.5 gives back most of the catch. Results as evidence were measured and left out: they added a
     * reviewed honest improver wherever they added catch. The lock doesn't read it (anticheat duelLockSettings: the newest ten pool
     * games, as before). `games` at `windowGames` or under: no slow total.
     */
    slow: { games: 30, days: 90, step: 0.3 } as { games: number; days: number; step: number },
    /**
     * The evidence is the strongest run of the newest games, `minRun` of them or more (all of them while there are fewer), added up: an
     * account that starts copying an engine is read from when it started, not held back by its honest games before. Shorter runs catch
     * that sooner and flag more honest players (reports/fairplay-duel.md).
     */
    minRun: 5,
    /**
     * The level over the games (core duelLevel): a watch from `watch` evidence, a review from `review` evidence over the games read for a
     * review (within Maia's range, not anchored). The evidence alone decides (Dec 1, simplified: accuracy, results and a climb once added
     * points that never changed a level; the case page shows them as facts).
     */
    // (Dec 2, real games: 12 and 20 before; the highest clean real player's run over 30 games was 7.3.)
    levels: { watch: 10, review: 14 },
    /**
     * The deep check (Dec 1, simplified: on our residents' host, the full network at `FAIRPLAY.deep.nodes`, one search a position over
     * `group` moves: the move played, the judge's best and the moves Maia gives a person at their level `realChance` or more, then Maia's
     * next likeliest; reports/fairplay-duel.md, "The deep check's queue"). Its order: tier 0 the games of a player in review or with a
     * cheating report's place (`reports.placeDays`) and the new games of one at watch; 1 a player at watch's other games, the verdict's ask past Maia's range, and upsets (a win
     * over someone `upsetGap` or more above); 2 new accounts (fewer than `newGames` games before) or fast risers (`riseGap` or more over
     * their last `riseGames`); 3 none. The list reads `candidates` waiting sides of each kind. A side it fails on `failTries` times stops
     * waiting: the devices' numbers stand. So does a side at tier 2 or 3 still waiting `waitDays` after its game (the #1127 review's S5: at
     * launch nearly every account is new, so tier 2 outgrows the host, and an old backlog mustn't hide newer games; the schedule ends them).
     * `inRange`: within Maia's range the deep read replaces the devices' for the games it read ("replace", as main's server check did:
     * the #1127 review's S2, since keeping the higher of the two raised honest improvers' reviews by a third or more), or the higher of the
     * two reads stands ("higher", what #1127 first did; the sim compares them). Past the range the higher read always stands (#1126's S4).
     * `priceEvery`: during a side's read our program looks for new games to price this many seconds after it last did (Dec 31).
     */
    deep: { group: 8, realChance: 0.05, candidates: 25, upsetGap: 300, newGames: 10, riseGames: 10, riseGap: 300, failTries: 3, waitDays: 3, priceEvery: 10, inRange: "replace" as "replace" | "higher" },
    /**
     * The quick moves (Jan 1, 2027, logged only: nothing live reads them; docs/decisions/2027-01-01-quick-move-prices.md): a move made
     * within `maxMs` with more than `leftMs` on the clock is taken as the player's own, and Maia's chance of it is asked at `below` under
     * the side's level too, where that's still within her range (`human.levelMin`) and the level is at most `over` above their rating (a new
     * account is read at the top of a wide range, far above an honest beginner: nothing to compare with). The reading (anticheat duelQuick) needs `least` of them
     * in `games` games; the program gives a side's questions `limitMs` in all, then posts its prices with those answered; `people`: how much honest people of one level differ in it beyond luck, `move`: how much one move varies.
     */
    quick: { maxMs: 3000, leftMs: 60_000, below: 800, over: 200, limitMs: 5000, least: 12, games: 2, people: 0.062, move: 0.52 },
    /**
     * An engine's 2nd or 3rd choice (Dec 2, real games; anticheat duelSecondChances): the judge's 2nd and 3rd best moves' outcomes, half each,
     * `mix` of the chances (the rest the person's); a watch from `watch` evidence over the window, a review from `review` over its games
     * not anchored (with `minGames` solid games of them; an anchored game counts toward the watch only, as the main check's: the #1155
     * review's M2). Read on the deep check's numbers where it read a game (as the main check: S3). The lock doubles `review` (M1). The
     * bars are set on real clean players (reports/anticheat-real.md).
     */
    // (Dec 2: 361 clean real players' highest over 30 games was 2.5; the planted every-move chooser reads 55 over 10 games, half the
    // moves 12. The review sits far past real people because the sim's held-out model, Stockfish at a reduced skill, picks among its own
    // top moves and so reads as this player: a review at 10 put 700 per 1,000 of them in review, at 20 about 40 more than none.)
    second: { mix: 0.9, watch: 6, review: 20 },
    /**
     * Hard finds (Dec 2, real games; anticheat duelFinds): counted from ply `from` (past move 15); a watch from `watch` (a z-score), once a
     * person at the level would find `minExpected` or more there (fewer hard positions than that and one lucky find reads as a z of 3: a
     * clean real player's 3 finds against 0.61 in 3 games did). Off as a flag: at 3.2 or 2.5 it caught no marked player the level didn't
     * already, since the main evidence weighs the same moves; shown to the reviewer as a fact (reports/anticheat-real.md). `watch` null:
     * never a flag (the #1155 review's S2: a finite "never" can still be reached).
     */
    finds: { from: 30, watch: null as number | null, minExpected: 1.5 },
    /**
     * Timing (Dec 2, real games; anticheat duelTiming): moves past move 8 with `calm` seconds or more on the clock, by speed; a slow move is
     * `slow` seconds or more; an instant one within `fastMs`. Parts need `minMoves` moves (pacing), `minScored` with a loss read
     * (time against quality), `minRecaptures` and `minSlow`. `clean`: clean real players' mean and spread of each part (in
     * DUEL_TIMING_PARTS' order), by speed, from reports/anticheat-real.md. Bullet (1+1, and 2+1 until Dec 28, by duelSpeedOf) uses blitz's for
     * want of bullet data, until a new run measures bullet. The scale run's rule 4 (docs/decisions/2026-12-02-anticheat-real-scale.md)
     * was never read: its count needed the run's private key, which went with the scale helper's box. A note for the new run: 2+1 makes
     * fewer instant moves than 1+1, so read 2+1 players under any 1+1 numbers before they apply to 2+1.
     */
    timing: {
      calm: { bullet: 10, blitz: 20, rapid: 40 },
      slow: { bullet: 4, blitz: 8, rapid: 20 },
      fastMs: 1000,
      minMoves: 60,
      minScored: 30,
      minRecaptures: 6,
      minSlow: 8,
      /**
       * A watch from this score (never a review). Off (Dec 2): on the game's own numbers over the check's 10 games it separated the marked
       * players too little (AUC 0.58) to flag anyone, so it's shown to the reviewer as a fact. reports/anticheat-real.md, "Timing". Null:
       * never a flag (the #1155 review's S2: the score has no ceiling, so 999 was reachable: 80 moves at 0.3 s and 8 recaptures at 299 s
       * read 1,173).
       */
      watch: null as number | null,
      clean: {
        bullet: { mean: [0.222, 4.701, -0.168, 0.585, 0.271, 0.54, 1.197], sd: [0.108, 4.078, 0.11, 0.137, 0.111, 0.248, 0.24] },
        blitz: { mean: [0.222, 4.701, -0.168, 0.585, 0.271, 0.54, 1.197], sd: [0.108, 4.078, 0.11, 0.137, 0.111, 0.248, 0.24] },
        rapid: { mean: [0.147, 2.921, -0.086, 0.586, 0.112, 0.562, 1.193], sd: [0.136, 4.507, 0.163, 0.159, 0.096, 0.253, 0.305] },
      } as Record<"bullet" | "blitz" | "rapid", { mean: readonly number[]; sd: readonly number[] }>,
    },
    /**
     * One-sided pairs (Dec 31; anticheat pairs.ts; reports/one-sided-pairs.md): two accounts with `minGames` rated games against each other in
     * the last `days`, one of them scoring `bar` standard deviations or more above what the two ratings said before each game, and
     * `minShare` of the points or more (without it, a coach who lets a much weaker pupil win a game in ten was listed up to 97% of the
     * time). Shown on the review page's pairs tab and nothing more: no case, no level. `shown`: the most pairs it lists; `read`: the
     * most it weighs. `many`: one account that gains from several (Jan 1): `accounts` others or more, each with `minGames` games against
     * it and it `bar` standard deviations or more above and `minShare` of the points, so games given away in small parts by many show too;
     * and they're `ofRegulars` or more of all the accounts it has `minGames` games with, or luck alone lists whoever plays hundreds of people.
     * `many.read`: the most pairs this list weighs, apart from `read`, or longer pairs would crowd its short ones out.
     */
    pairs: { days: 30, minGames: 15, bar: 3, minShare: 0.7, shown: 100, read: 1000, many: { accounts: 3, minGames: 7, bar: 2, ofRegulars: 0.1, read: 5000 } },
  },
} as const;

/**
 * Squads (docs/areas/squads.md; DECISIONS.md, "Squads" and "Squads v2"): 8 squads of 4 play team chess in a bracket.
 * Round 1 is Relay (4 boards a match, one player a move, everyone moving one board along each turn), round 2 Pairs
 * (2 boards, two players pick and a coin chooses, unless both pick the same move: a same-move token), the final a
 * majority vote (one board, the whole squad picks, the most popular pick plays). In every round a squad may block one
 * of the other squad's moves before its own move (a block bank per match). Each squad has one team clock for the
 * whole tournament, a chess time control voted before round 1 (Bullet, Blitz, Rapid): a bank that carries from round to
 * round (topped up when it advances), drained past a few free seconds a move, once for each of its moves being thought
 * about at the same time; each move made in time earns the increment back, and no move goes past the option's cap. At
 * zero it's sudden death: every move within the free seconds, or it's missed, until the increment lifts the squad out
 * again. No flag falls, and every game is played to the end. No engine in the
 * rules but one: a same-move token's refund takes the judge's top moves (from players' devices) as data; legal moves
 * and mate in one come from the chess library; only the silent safety cap and the test-only "Next round" fall back on
 * material. The rules are in `packages/chess/src/squads/`; every number for the mode is here.
 */
export interface SquadsClock {
  id: string;
  /** The time control's name ("Bullet"); on screen with its numbers in chess form: "Bullet 2+1" (`clockLabel`). */
  label: string;
  /** Each squad's team bank at the start of the tournament (seconds). */
  bankSeconds: number;
  /** Added to a squad's bank when it starts a new round (it advanced). */
  topUpSeconds: number;
  /** Free seconds every move before the bank drains; at zero (sudden death), the time to make each move. */
  delaySeconds: number;
  /**
   * Credited to the bank after each move made in time (0: none), as on a chess clock: a move quicker than the free
   * seconds and the increment together earns time back. It can lift a squad out of sudden death.
   */
  incrementSeconds: number;
  /**
   * The per-move cap while the squad's bank lasts: nobody can hold up a half longer than this (Time chips apart). A
   * mover or picker who hasn't chosen by then misses (a random legal move), the bank draining meanwhile.
   */
  capSeconds: number;
}
/** Mercenary's items, in the shop's order (strongest first: DECISIONS.md, "Squads modes: Mercenary"). */
export type MercItem = "stockfish" | "blocks" | "shield" | "chip";
/**
 * Mercenary (Eric, Oct 12; renamed from Pillage the same night): each squad has one shared coin wallet for the
 * tournament, earned by play and carried from round to round. After each round, squads still in may spend it in a
 * team shop that's open during the wait for their next match (it adds no time): items for that next match only. Each
 * item's price rises by `priceStep` for every one of it the squad has bought before in the tournament; at most
 * `cap` of an item for one round. Every number here; the rules are `packages/chess/src/squads/mercenary.ts`.
 */
export interface MercenarySettings {
  /**
   * The base: every match a squad plays pays this at its end, win or lose (a drawn final's Armageddon doesn't pay it
   * again). Most of a squad's coins, like a Counter-Strike round's payout; play adds the rest.
   */
  played: number;
  /** Coins for a capture, by the piece taken (en passant: a pawn). */
  capture: { p: number; n: number; b: number; r: number; q: number };
  /** A board won (any way: mate, or material at the safety cap), and extra for a checkmate; a drawn board, each side. */
  boardWin: number;
  mate: number;
  boardDraw: number;
  /**
   * A board's coins (captures, win, mate, draw) are multiplied by this in each round (Relay, Pairs, the final): fewer
   * boards, more each, so every round pays about the same.
   */
  roundScale: readonly [number, number, number];
  /** Winning a match (going through to the next round). */
  matchWin: number;
  /**
   * A brilliant move: a quiet move (no capture, not out of check) that the judge (the bot engine's top moves, from
   * players' devices, as for same-move tokens) rates the best by at least `gap` of expected score over every other
   * move, from ply `fromPly` on, in a position still in the balance (the best's expected score within `decided` of
   * neither end). Never one played with a Stockfish token. It pays `coins`, at most `capPerMatch` times per squad per
   * match (Eric, Oct 13: "How could one move be more than winning an entire game?"); past that it's still announced.
   */
  brilliant: { coins: number; capPerMatch: number; gap: number; fromPly: number; decided: number };
  /**
   * Catch-up: when a match of round 2 or the final is set, the squad that has earned fewer coins in the tournament
   * (by play) gets `share` of the difference, to the nearest `round`, at most `max`.
   */
  catchUp: { share: number; max: number; round: number };
  /** Every item's price rises by this for each one of it the squad has already bought this tournament (unless it has `prices`). */
  priceStep: number;
  /**
   * Each item's first price and the most a squad may buy for one round. `prices`: the item's own price list instead,
   * by how many of it the squad has bought this tournament (the last repeats). For the Time chip `cap` is the most a
   * squad may hold.
   */
  items: Readonly<Record<MercItem, { price: number; cap: number; prices?: readonly number[] }>>;
  /**
   * A Time chip (Eric, Oct 13: "like a poker chip"): seconds added to one move, the one being thought about on the
   * tapper's board, when a player on it taps it during their squad's move. The move's deadline moves that much later
   * and those seconds don't drain the bank (unused, they're lost); several can go on one move. Chips are the squad's,
   * kept from round to round.
   */
  chipSeconds: number;
  /** Block points: added to the squad's block bank for its next match. */
  blockPoints: number;
  /** A Stockfish token: your own top `lines` moves for one decision, searched on your device at `nodes`. */
  stockfish: { lines: number; nodes: number };
  /** A test lobby that starts after round 1 (the rounds before skipped): each squad's wallet to shop with. */
  testWallet: number;
  /**
   * Bots: a squad of bots (nobody playing) shops `shopSeconds` (a range) into its window. Before the final it saves
   * everything with `saveChance`; otherwise it spends a share of its wallet in `spend` (the final: all of it), item by
   * item, each drawn by `weights` among those it can afford and hasn't capped. A bot with a Stockfish token uses it with
   * `stockfishChance` a move, or `stockfishSharp` when the engine's best beats the next by `sharpGap` or more.
   */
  bots: {
    shopSeconds: readonly [number, number];
    saveChance: number;
    spend: readonly [number, number];
    weights: Readonly<Record<MercItem, number>>;
    stockfishChance: number;
    stockfishSharp: number;
    sharpGap: number;
    /**
     * A bot squad's Time chips: on a move in sudden death it taps one with `suddenDeath`, with its bank under
     * `lowBankSeconds` with `lowBank` (one a move), `tapMs` (a range) into the move.
     */
    chip: { suddenDeath: number; lowBank: number; lowBankSeconds: number; tapMs: readonly [number, number] };
  };
}
export interface SquadsSettings {
  /** Players in a squad, squads in a lobby (a bracket of three rounds). */
  squadSize: number;
  squadCount: number;
  /** The largest party (invite link or code) that queues together. */
  partyMax: number;
  /** Boards in a match: round 1 (Relay), round 2 (Pairs), the final (the majority vote). Armageddon is always one. */
  boards: { relay: number; pairs: number; final: number };
  /**
   * Seconds between the full lobby showing and its first pre-game vote opening (Eric, Nov 5: players reading the intro
   * missed the vote). The vote, its timer and the bots' votes all start after it.
   */
  firstVoteDelaySeconds: number;
  /** The pre-game votes (Start, Clock): seconds each is open, the result's showing, bots that don't vote. */
  voteSeconds: number;
  voteResultSeconds: number;
  voteBotSkip: number;
  /**
   * The Clock vote's options (Eric, Oct 13: Bullet, Blitz and Rapid, chess time controls like the 50 v 50's; tuned by
   * the sim), each a team clock: the starting bank, the top-up a round, the free seconds a move, the increment and the
   * cap on one move. In the vote's order, left to right: Bullet first, the longest last (Eric, Oct 16). And the one if
   * nobody votes, by its id.
   */
  clocks: readonly SquadsClock[];
  clockDefault: string;
  /**
   * A team clock stored before the time controls (Oct 13, 2026: Fast, Normal, Long, or a test lobby's four numbers) had
   * one per-move ceiling for every option, this long: a lobby in play across that deploy keeps its numbers and this cap.
   */
  legacyCapSeconds: number;
  /**
   * Move replay (Eric, Nov 5): coming back to a board (Relay's rotation, Pairs' slots), a move's free seconds grow by
   * this much for each move played on that board since you last played it there (3 moves: +1.5 s), whether the replay
   * is shown or not, so watching the moves you missed never costs your own time. Each match carries its own
   * (`SquadsMatch.replayMsPerMove`).
   */
  replaySecondsPerMove: number;
  /** A missed move earns no increment. */
  incrementOnMiss: boolean;
  /** The silent safety cap on every board, in moves per side: then material decides (as does "Next round"). */
  safetyCap: number;
  /** Material for the safety cap and "Next round" (no engine): pawn, knight, bishop, rook, queen. */
  material: { p: number; n: number; b: number; r: number; q: number };
  /** The smallest material lead that wins at the safety cap; less is a draw. */
  materialLead: number;
  /** Points for a board: a win, a draw. A squad with more than half a match's points has clinched it. */
  winPoints: number;
  drawPoints: number;
  /** Openings (Start: "same opening", "random openings"): moves per side, and the balance window (as for Classic). */
  openingMoves: number;
  openingBalance: readonly [number, number];
  /**
   * Pairs' same-move tokens (Eric, Oct 12): partners may both pick the same move while their squad has a token; it
   * plays (no coin) and burns one automatically. At none, picks must differ. After the move the judge's top moves (the
   * bot engine's, from players' devices, as for bots) decide a refund: the move was the only real one if it was the
   * best and every other legal move was worse by at least `refundGap` of expected score. No judge, no refund.
   */
  tokens: {
    /** Each squad's tokens per Pairs match. */
    perMatch: number;
    /**
     * The only-move gap, in expected score (0 to 1; the judge's scale, 1 point = 0.01). About two pawns' worth: from a
     * level position two pawns down is 0.5 to 0.13 (0.95 log-odds a pawn: BOSS_POWERS.bouncePawnLogit), a gap of 0.37.
     */
    refundGap: number;
    /** One pawn's worth of expected score near a level position: the breakdown's words ("lost at least 2.1 pawns"). */
    pawnWorth: number;
  };
  /**
   * Move blocks, every round (Eric, Oct 12: "You tap their piece and play the move you wanna block"). On its squad's
   * turn on a board, before its move there is settled, any of its players on that board may block moves of the other
   * squad: that piece to that square can't be played on their next turn there (the piece's other moves stay legal).
   * Paid at once from the squad's block bank for the match, by the piece making the move; the king's ordinary moves
   * never, castling at `castlingCost`. A block that doesn't take effect is lifted and refunded: the squad's own move
   * made it impossible, the game ended, or a mercy rule.
   */
  blocks: {
    /**
     * Each squad's block bank coming into a match (Armageddon carries on with what the final left). A mode can set it
     * to 0 (no blocks) or pass a match its own (`MatchSetup.blockBanks`).
     */
    bankPerMatch: number;
    /** A block's cost by the piece making the move (the king's ordinary moves can never be blocked). */
    cost: { p: number; n: number; b: number; r: number; q: number };
    /** Castling as a block (Eric: "let's allow castling to be blocked for 2 tokens"); null: castling can't be blocked. */
    castlingCost: number | null;
    /**
     * Blocks a squad may place on one board in one turn; null: as many as its bank allows (Eric, Oct 12: "one big
     * blocking play, high risk high reward, changeable later").
     */
    maxPerTurn: number | null;
    /**
     * Mercy, on a turn's blocks together: if they'd leave no move, or only moves allowing mate in one, the most recent
     * are lifted (refunded) until that's no longer so.
     */
    liftBeforeMate: boolean;
    /** Mercy (the brief's "a piece that can answer the check can't be blocked"): in check, every move answers it: lifted. */
    liftInCheck: boolean;
  };
  /** The final: everyone picks, the most picked move plays; a tie for the most, a seeded coin between the tied moves. */
  final: {
    tie: "coin";
  };
  /**
   * A drawn final goes to one Armageddon board in the final's format, on its own fixed clocks (a bank for each side,
   * team-clock rules, the lobby's free seconds): Black has draw odds, White more time. The squad with more team bank
   * left after the final picks its color.
   */
  armageddon: { whiteSeconds: number; blackSeconds: number; incrementSeconds: number };
  /** Missed actions in a row before a player's seat goes to a bot (every miss is logged on their record). */
  noShowsBeforeBot: number;
  /** A bot taking over a no-show's seat plays at this skill (a temperature; see botSkillRange). */
  replacementBotSkill: number;
  bots: {
    /** The bot engine's top moves a squad bot chooses among. */
    candidates: number;
    /**
     * Pairs: a bot picks its partner's move (a same-move token, while the squad has one) only when that move is its own
     * top move and beats the next by at least this much expected score (only-move-like); otherwise picks differ.
     */
    sameMoveGap: number;
    /**
     * Blocks, sparingly: a bot blocks the other squad's likely best reply to its own move (the engine line's second
     * move) with `blockChance` a move, or `sharpChance` when that reply captures or checks (shared among the players
     * choosing that move: a pair's two, the final's four); never spending below `blockReserve` unless it's sharp;
     * never the king, never one a mercy rule would lift.
     */
    blockChance: number;
    sharpChance: number;
    blockReserve: number;
    /** The final: a bot copies a human teammate's pick (one already made) with this chance, so it feels like a teammate. */
    copyHumanChance: number;
    /** The color a bot squad takes when it picks Armageddon's colors. */
    armageddonColour: "w" | "b";
    /**
     * Winning, a bot plays with purpose: once the best move's expected score is at least `wonAt`, its temperature is
     * at most `wonSkill`, and moves the engine ranks lower lose `wonRankLoss` points a place (they all score about 1,
     * so without this a bot wanders). A mate it sees: a longer one loses `mateStepLoss` a move, none `mateMissLoss`.
     */
    wonAt: number;
    wonSkill: number;
    wonRankLoss: number;
    mateStepLoss: number;
    mateMissLoss: number;
    /**
     * A bot's thinking time: its squad's bank over `movesToGo`, plus `incrementShare` of the increment and the free
     * seconds, times a random factor in `thinkRange`, at least `minThinkSeconds` (but within the free seconds in
     * sudden death), and always in time: at most `inTime` of its deadline (the cap, or the free seconds in sudden
     * death) and of when its squad's bank would run out (Oct 13: with an increment a squad lives near zero).
     */
    movesToGo: number;
    incrementShare: number;
    thinkRange: readonly [number, number];
    minThinkSeconds: number;
    inTime: number;
  };
  /**
   * The mode vote (Eric, Oct 12), the first pre-game vote: Classic (just chess: same-move tokens, no blocks, no coins)
   * or Mercenary (coins, a team shop between rounds, items; blocks as in Squads v2), and a third mode shown as "Coming
   * soon" that can't be voted for. Nobody voting: Classic. Each lobby draws how strongly its bots lean to Classic, a
   * share in `classicLean` (each bot then votes Classic with that chance): most lobbies' bots lean Classic, some
   * Mercenary, and a few people can swing a close one.
   */
  modeVote: { classicLean: readonly [number, number] };
  /** Mercenary's economy: earning coins, the team shop, the items. */
  mercenary: MercenarySettings;
  /**
   * Showing what happened, in seconds: a half's moves landing (Relay), the pair's reveal and coin (Pairs), the
   * final's reveal (every pick as a ghost with its pickers' names, the count, a coin for a tie), the bracket between
   * matches, Armageddon's intro.
   */
  moveShowSeconds: number;
  pairRevealSeconds: number;
  finalRevealSeconds: number;
  roundBreakSeconds: number;
  armageddonIntroSeconds: number;
}

export const SQUADS: SquadsSettings = {
  squadSize: 4,
  squadCount: 8,
  partyMax: 4,
  // Eric, Nov 5: Relay on 3 boards, each squad's fourth player waiting to slot in (the ring: squads/schedule.ts); 4 before.
  boards: { relay: 3, pairs: 2, final: 1 },
  // Eric, Nov 5: 3 s more before the first vote opens, so players reading the intro don't miss it.
  firstVoteDelaySeconds: 3,
  voteSeconds: 8,
  // (4.2 s: the winner's banner a second longer, as every banner since Eric, Oct 15; was 3.2.)
  voteResultSeconds: 4.2,
  voteBotSkip: 0.1,
  // Eric, Oct 10: one team clock per squad for the whole tournament; Oct 13: three chess time controls, Bullet, Blitz
  // and Rapid, each with an increment that banks and its own cap on a move. Tuned by reports/squads-sim.md
  // (DECISIONS.md, "Squads: three chess time controls"). Eric, Oct 14: Rapid was too long ("It shouldn't be 55
  // minutes"): 5+2, was 5+3 (DECISIONS.md, "Squads: Rapid 5+2").
  clocks: [
    // Left to right, Bullet first and the longest last (Eric, Oct 16: "the left should always be bullet, and then the
    // far right on it should always be the longest time control"; it reverses his Oct 13 "always slowest on the left").
    { id: "bullet", label: "Bullet", bankSeconds: 60, topUpSeconds: 15, delaySeconds: 2, incrementSeconds: 1, capSeconds: 10 },
    { id: "blitz", label: "Blitz", bankSeconds: 180, topUpSeconds: 30, delaySeconds: 2, incrementSeconds: 2, capSeconds: 15 },
    { id: "rapid", label: "Rapid", bankSeconds: 300, topUpSeconds: 60, delaySeconds: 2, incrementSeconds: 2, capSeconds: 20 },
  ],
  // Nobody votes: Blitz (as Normal was), by its id, so reordering the options never changes it.
  clockDefault: "blitz",
  // The one ceiling every option had before the time controls (20 s, not the brief's starting 40).
  legacyCapSeconds: 20,
  // Eric, Nov 5: "+ 0.5 s per move played since you last played".
  replaySecondsPerMove: 0.5,
  incrementOnMiss: false,
  safetyCap: 120,
  material: { p: 1, n: 3, b: 3, r: 5, q: 9 },
  materialLead: 1,
  winPoints: 1,
  drawPoints: 0.5,
  openingMoves: 4,
  openingBalance: [0.4, 0.6],
  // Eric, Oct 12 (Squads v2): 5 tokens a Pairs match; a refund at about two pawns' worth (DECISIONS.md, "Squads v2").
  tokens: { perMatch: 5, refundGap: 0.37, pawnWorth: 0.185 },
  // Eric, Oct 12: pawn 1, knight, bishop or rook 2, queen 3, castling 2, the king never. Oct 19: no points to start (it
  // was 5 a match); Mercenary's come from the shop between rounds, so round 1, before any shop, has no blocks.
  blocks: {
    bankPerMatch: 0,
    cost: { p: 1, n: 2, b: 2, r: 2, q: 3 },
    castlingCost: 2,
    maxPerTurn: null,
    liftBeforeMate: true,
    liftInCheck: true,
  },
  final: { tie: "coin" },
  armageddon: { whiteSeconds: 90, blackSeconds: 60, incrementSeconds: 1 },
  noShowsBeforeBot: 3,
  replacementBotSkill: 4,
  bots: {
    candidates: 8,
    sameMoveGap: 0.3,
    blockChance: 0.04,
    sharpChance: 0.15,
    blockReserve: 2,
    copyHumanChance: 0.35,
    armageddonColour: "b",
    wonAt: 0.9,
    wonSkill: 2,
    wonRankLoss: 3,
    mateStepLoss: 5,
    mateMissLoss: 20,
    movesToGo: 40,
    incrementShare: 0.8,
    thinkRange: [0.5, 1.5],
    minThinkSeconds: 1.5,
    inTime: 0.9,
  },
  modeVote: { classicLean: [0.35, 0.75] },
  // Calibrated by reports/squads-mercenary.md (DECISIONS.md, "Mercenary: Eric's first changes"): a squad that wins a
  // round earns about 600-700 (most of it the base), two squads meeting are within a few percent of each other's
  // coins earned, and a lobby takes a little longer than Classic (the time coins bought: more time to think).
  mercenary: {
    // Eric, Oct 13: a steady base (every match played) with play on top, like CS or Valorant; each round should buy
    // a Stockfish token, a time reload and a block or shield, and a very good one a second token.
    played: 200,
    capture: { p: 1, n: 3, b: 3, r: 5, q: 9 },
    boardWin: 40,
    mate: 25,
    boardDraw: 15,
    // (Relay ×4/3 since its 3 boards, Nov 5: three boards pay what four did at ×1; Pairs' 2 and the final's 1 as before.)
    roundScale: [4 / 3, 2, 4],
    matchWin: 150,
    // A brilliant move: 25, never more than a board won (Eric, Oct 13); twice per squad per match at most.
    brilliant: { coins: 25, capPerMatch: 2, gap: 0.5, fromPly: 16, decided: 0.1 },
    catchUp: { share: 0.5, max: 150, round: 10 },
    priceStep: 100,
    items: {
      stockfish: { price: 200, cap: 2 },
      // Eric, Oct 19: blocks only from the shop, and dear: two (275 + 325) take a whole wallet before Pairs (about
      // 560-650), and a third is out of reach; then 425, 525 (docs/decisions/2026-10-19-squads-blocks-from-the-shop.md).
      blocks: { price: 275, cap: 2, prices: [275, 325, 425, 525] },
      shield: { price: 100, cap: 2 },
      // Eric, Oct 13: chips 25, 25, 50, 50, then 50 each ("everyone should be able to basically reload on time
      // chips"); hold at most 3.
      chip: { price: 25, cap: 3, prices: [25, 25, 50, 50] },
    },
    chipSeconds: 30,
    blockPoints: 3,
    stockfish: { lines: 3, nodes: 300_000 },
    testWallet: 600,
    bots: {
      shopSeconds: [3, 9],
      saveChance: 0.25,
      spend: [0.5, 0.9],
      weights: { stockfish: 0.5, blocks: 3, shield: 2, chip: 3 },
      stockfishChance: 0.04,
      stockfishSharp: 0.35,
      sharpGap: 0.2,
      chip: { suddenDeath: 0.6, lowBank: 0.3, lowBankSeconds: 20, tapMs: [700, 1800] },
    },
  },
  moveShowSeconds: 1,
  pairRevealSeconds: 3,
  finalRevealSeconds: 4.5,
  roundBreakSeconds: 20,
  armageddonIntroSeconds: 6,
};

/**
 * The board (Oct 12, 2026; docs/areas/board.md). `checkHighlight`: the red glow under a king in check, on every mode's board (Eric, Dec 30:
 * yes to its drawing; off before then).
 */
export const BOARD: { readonly checkHighlight: boolean } = { checkHighlight: true };

/**
 * The Crates tab's page background (Eric, Dec 6; docs/decisions/2026-12-06-crates-tab-build.md): "purple" (the arcade card mockup's
 * sky-to-lilac check, night colors in dark mode) or "blue" (the crate room's blue, the same in both modes). `?cratesbg=blue|purple` in
 * the address overrides it, so both can be compared on a phone.
 */
export const CRATES_TAB: { readonly background: "purple" | "blue" } = { background: "purple" };

/**
 * The color fades behind the shop's screens: its four tabs, a crate's own page, the welcome crate, the boss pick and the trade window. Off
 * (Eric, Dec 22: "I may reenable them later"; Dec 25: "we don't want the colorful backgrounds anymore for consistency"): they all sit on the
 * page's own color. `true` brings them all back.
 */
export const SHOP_COLORS: boolean = false;

/**
 * Boss battle music (Eric, Nov 11: "Wire boss battle music into the game"; docs/decisions/2026-11-11-boss-music.md;
 * `packages/app/src/music.ts`). Each boss's theme (`packages/app/public/music/themes.json`) plays from the moment the
 * battle starts (the intro's end) until its result, on its own gain into the game's sound, under its effects.
 * - `volume`: the music's gain, where a sound effect plays at 1 (the boss packs, a move's knock). 0.4 (Eric, Nov 14: "a little quieter
 *   than the game"; was 0.25): measured at the speakers, a theme's short-term loudness about -26 LUFS against a move's or the clock
 *   tick's hit at -23 and a capture's at -21 (docs/decisions/2026-11-14-music-level.md).
 * - `fadeMs`: Music or Sound switched off, or the page hidden: faded out over this (and back in).
 * - `endFadeMs`: the battle's result (a win, a loss, leaving): faded out over this, then stopped.
 * - `startDelayS`: from asking to the first note (s), so the intro and the loop are scheduled together.
 * - `splashHoldMs`: a challenge from the town starts the theme as the boss's full-screen splash starts (Eric, Nov 11); a theme not
 *   ready by then holds the splash's covering frame up to this much longer, then the battle goes on and the music joins when ready.
 * - `townPreloadAfterMs`: the town's own music (its theme and solos) is fetched (not decoded) in the background this long after the
 *   town's first frame, one piece at a time (Nov 14: never while the town loads: "christ it's taking forever"). A boss's theme is
 *   fetched as you challenge him (Eric, Nov 29: "the moment you hit like challenge on a boss... it should start the download").
 * - `handoffMs`, `handoffWaitMs`: a new audio context (sound.ts rebuilds one after the window was away, or the device changed) takes
 *   the music over seamlessly (Eric, Nov 14: "it froze, stopped for a second... restarted at a different part"): it starts on the new
 *   one at the place the old one is heard at, once the new one's clock runs (waiting at most `handoffWaitMs`), and the old one fades
 *   out over `handoffMs` from there.
 * - `carryWaitMs`: a room's theme handed across (Eric, Dec 19: "when you get into minion matches keep the music running for the dungeon"):
 *   the token maze's theme carried into a minion's fight that names it, and back into the maze after, plays on meanwhile; one whose
 *   taker hasn't come within this long (the fight never started, the maze not shown again) fades out as a room left does.
 * - `switchAheadMs`: a theme due at a moment known ahead (the Hidden Boss's transformation, its drop on the split: MusicBattle.then)
 *   is scheduled on the audio clock this long before its intro starts, so a busy moment then never starts it late (Dec 11: it was
 *   scheduled about 180 ms ahead, as the phase change showed). Nothing heard moves: the theme playing fades from the intro's start.
 */
/**
 * A building's own music (Eric, Nov 23: "walking into a building no longer triggers the boss's music. I want that to stop."). false:
 * walking into any building leaves the town's music as it is (no boss theme, no fade); a challenge's splash and the battle still play
 * the boss's theme. true brings back Nov 11's room music (the boss's theme as its room shows; app Town.tsx `roomMusicFor`).
 */
export const ROOM_BOSS_MUSIC: boolean = false;
/**
 * Buildings that play their own music as you walk in even with ROOM_BOSS_MUSIC off (Eric, Nov 28: "for the battle tower... the moment
 * you walk in, it should switch to its own soundtrack"; the shops and the bosses' homes keep the town's music). Dec 6, Eric: the
 * Walk-up's top floor, his childhood room, is the other exception: it plays its own theme (`recluse-house`) as it shows. Its hall and
 * landing have none (`music: null`), so the town's carries on there.
 */
export const ROOM_OWN_MUSIC: readonly string[] = ["tower", "recluse"];

/**
 * Music's timings and level. `towerRecent`: a Battle Tower floor's battle plays one of its bosses' themes, avoiding the themes of this
 * many floors before it on this device (Eric, Nov 19: "it doesn't reuse the same one for, 5 or 6 rounds"; app tower.ts pickFloorTheme).
 * That pick is the first theme of the floor's playlist (Eric, Dec 20: "just stack them next to each other with like a fade in and fade
 * out to the next one on repeat"; app music.ts MusicBattle.playlist): each theme plays one pass to its end, then the next takes over.
 * `crossfadeMs`: the next fades in from that end over this long while the one before fades out. `listDecodeAheadMs`: the next theme is
 * decoded this long before its turn (its bytes are fetched as the one before starts), so a slow decode never holds the music up.
 */
export const MUSIC = { towerRecent: 5, crossfadeMs: 2500, listDecodeAheadMs: 15000, volume: 0.4, fadeMs: 300, endFadeMs: 1500, startDelayS: 0.05, splashHoldMs: 2000, townPreloadAfterMs: 2000, handoffMs: 300, handoffWaitMs: 1000, switchAheadMs: 2000, carryWaitMs: 4000 } as const;

/**
 * Chess Town's own music (Eric, Nov 14-15: "a song where people literally are like, I want to turn this song on while I'm in the chess
 * town"; docs/decisions/2026-11-15-town-music.md; music.ts `townMusic`): the theme (themes.json's `town`) loops in the street town and
 * in buildings with no music of their own, and now and then one of its piano solos plays instead of the next pass, the theme coming back
 * from its top as the solo ends (Eric: "every few play throughs"). When the first solo comes (Eric, Nov 16: "sometimes in the first
 * minute 30 or sometimes later, not every time early maybe like 33% of the time, but it should always play a solo before 5 minutes or
 * so"; docs/decisions/2026-11-16-town-solos.md): rolled each time the town's music starts.
 * - `earlyChance`: the chance the theme starts partway in, so its first solo comes early (0 to 1). Otherwise it starts from its top.
 * - `earlyEntries`: where it may start, in s into its loop (one of them at random): bar lines, a bar being 240/129 s. Bar 77
 *   (141.395349 s): the solo 37 s in; bar 61 (111.627907 s): 1:07 in.
 * - `earlyFadeS`: a partway start fades in over this (s): the file holds the ring of the bars before it, and a hard start would click.
 * - `firstPasses`: from its top, the passes before the first solo (1: the solo at 2:59).
 * - `passesAfterSolo`: after a solo, the passes before the next, one of these at random (1 or 2: not clockwork).
 * - `order`: the solos by their `id` in themes.json, taking turns (a, b, a, …). Empty: the theme alone.
 * - `aheadS`: how long before a solo it is put on the audio clock, with the theme's return after it (s). The joins are on the clock,
 *   never a timer; this is only how early the timer that schedules them runs (a hidden tab's timers can be a minute late).
 * - `decodeS`: how much earlier than `aheadS` a solo is decoded (s). Only the theme stays decoded while the town plays; a solo is
 *   decoded as its turn nears and let go once it has rung out (Nov 15: about 69 MB for the theme, 16 MB a solo, beside the town's
 *   WebGL on a phone), so at most the theme and one solo are in memory. An early solo is decoded as the music starts. Not decoded by
 *   the time it's due: one more pass.
 */
export const TOWN_MUSIC: {
  readonly earlyChance: number;
  readonly earlyEntries: readonly number[];
  readonly earlyFadeS: number;
  readonly firstPasses: number;
  readonly passesAfterSolo: readonly number[];
  readonly order: readonly string[];
  readonly aheadS: number;
  readonly decodeS: number;
} = { earlyChance: 0.33, earlyEntries: [141.395349, 111.627907], earlyFadeS: 1, firstPasses: 1, passesAfterSolo: [1, 2], order: ["a", "b"], aheadS: 120, decodeS: 30 };

/**
 * Snow in the town (Eric, Nov 30: "a snow version… toggle it for the next 60 days or something"; town/snow.ts): snow on the roofs,
 * the ground and the tops of things, and a light snowfall, in every look of the sky. On from `from` to `until`, both days included,
 * by the date in Central time ("YYYY-MM-DD" each); either empty: off for everyone. `/town?snow=1` or `?snow=0` forces it either way
 * (for Eric and the tests). To turn it on for 60 days, set both dates, e.g. `{ from: "2026-12-01", until: "2027-01-29" }`.
 */
// (Eric, Nov 30: on now, for about 90 days.)
export const SNOW: { readonly from: string; readonly until: string } = { from: "2026-11-30", until: "2027-02-27" };

/**
 * The Holiday Dungeon's days (Eric's brief, Dec 17: "open for 60 days from launch, then closes and the gateway goes back to normal";
 * docs/decisions/2026-12-17-holiday-dungeon-plan.md, "The entrance in Chess Town"; town/dungeon-gate.ts). The west gate in Chess Town
 * wears its holiday dress and opens its card from `from` to `until`, both days included, by the date in Central time ("YYYY-MM-DD"
 * each, as `SNOW`'s); either empty: the gate is plain for everyone. `/town?dungeon=1` or `?dungeon=0` forces it either way (for Eric
 * and the tests). `from` stays empty until launch, so each part of the dungeon can merge as it is ready. At launch set both, `until`
 * 59 days after `from` (60 days, both included). `name`: what its card calls it.
 *
 * `walk`: how you move through its maze (docs/decisions/2026-12-26-dungeon-simple-walk.md). "run": you run as in Chess Town (a tap, the
 * arrow keys, the on-screen arrows), with no pieces, no presents and no lives. "tokens": a move a time, each on a piece's token. The test
 * switch `?walk=tokens` or `?walk=run` picks either (the app's test-switches.ts `dungeonWalk`).
 */
export const HOLIDAY_DUNGEON: { readonly name: string; readonly from: string; readonly until: string; readonly walk: "run" | "tokens" } = { name: "Holiday Dungeon", from: "", until: "", walk: "run" };

/**
 * The Hidden Boss's music (Nov 13; docs/decisions/2026-11-13-hidden-boss-music.md; the handoff's README, "The Hidden Boss"): one
 * theme for each point of his fight, by its key in themes.json, switched mid-fight (music.ts, `switchPlan`).
 * - `child`: his room and the fight with the child. Not played yet (the child form isn't built): App.tsx's `recluseTheme` is the hook.
 * - `adult`: his adult form (today's phase 1), from the fight's start.
 * - `beaten`: his adult form beaten, through his talk and the absorption (its intro is a book's slam).
 * - `transform`: from his transformation's start; its loop starts as the boards split, which is when its intro ends
 *   (`introSeconds`, read from themes.json: the transformation's start is the split minus that).
 * Fetched (not decoded) as his fight starts, never in the town's loading (2.5 MB, a boss only admins meet).
 */
export const RECLUSE_MUSIC = { child: "recluse-house", adult: "recluse-phase2", beaten: "recluse-beaten", transform: "recluse-phase3" } as const;

/**
 * How one theme gives way to the next mid-fight, by the theme coming in (the handoff's switching rules): what's playing fades out
 * over `fadeMs`; `after`: the new theme starts once that fade is done, else at once (at full level). Any other: at once, over
 * MUSIC.fadeMs.
 */
export const MUSIC_SWITCH: Readonly<Record<string, { readonly fadeMs: number; readonly after: boolean }>> = {
  [RECLUSE_MUSIC.adult]: { fadeMs: 1500, after: true },
  [RECLUSE_MUSIC.beaten]: { fadeMs: 300, after: false },
  [RECLUSE_MUSIC.transform]: { fadeMs: 500, after: false },
  // (Birdie's ult's piece, Nov 23: it opens on a burst of steam at once, his theme fading under it.)
  [BIRDIE_ULT.theme]: { fadeMs: 400, after: false },
};

/**
 * The area banner (Eric, Nov 11, approving its mockup: "super clean. That's exactly what I was imagining";
 * docs/decisions/2026-11-11-area-banner-room-music.md): as you walk into a home's room through its door (once the door's
 * black lifts), its name across a dark band a third down the room's view, the boss's name above it in gold. Taps pass
 * through it. Reduced motion: no fades, shown for the same total time.
 * - `inMs`, `holdMs`, `outMs`: fade in, hold, fade out.
 */
export const AREA_BANNER = { inMs: 400, holdMs: 1800, outMs: 600 } as const;

/**
 * The vote zones' name tags (Eric, Nov 25, look B of the mockup: "the center one of the three, the best"; asked for as "when you
 * actually put your vote in, then they go away because you know what they are"; docs/decisions/2026-11-25-vote-labels.md). On every
 * pawn vote (50 v 50, Squads), a small dark tag above each zone names it as the vote opens: it rises in, bobs gently and lifts away.
 * Gone the moment your vote is in. Reduced motion: no bob, shown for the same time.
 * - `showMs`: how long the tags show from the vote's start (ms).
 * - `goneMs`: your vote in: they fade this fast (ms).
 */
export const VOTE_TAGS = { showMs: 3000, goneMs: 300 } as const;

/**
 * Between pawn votes (Eric, Nov 28: "when 100 move at once it gets a little glitchy… maybe it's just a reset"; 50 v 50, Squads): nobody
 * walks back. The pawns stay in their zones through the result; as the next vote opens each one is gone from there and pops up on its
 * side, one after another, the last one in by `spreadMs`. Yours comes first. Reduced motion: all there at once.
 * - `spreadMs`: from the vote's start to the last pawn fully in (ms).
 * - `popMs`: each pawn's fade in (ms).
 */
export const VOTE_RESET = { spreadMs: 1500, popMs: 300 } as const;

/** A vibration: one pulse (ms), or on, off, on… (ms) as `navigator.vibrate` takes it. */
export type HapticPattern = number | readonly number[];

/**
 * The installed app's first window on a computer (Eric, Nov 20: it opened narrow, in the phone layout). Chrome opens an installed app
 * small; on its first launch the app opens itself at this size (smaller on a smaller screen) and centers. Only once: a window the player
 * resizes afterward keeps their size (the browser remembers it). The desktop layout with chat starts at 1100 px wide (styles.css).
 */
export const APP_WINDOW = { width: 1600, height: 900 } as const;

/**
 * Haptics (Eric, Nov 9: "when you tap [a piece] … it should vibrate. And then when we drop it on a square … vibrate";
 * docs/decisions/2026-11-09-haptics.md; `packages/app/src/haptics.ts`). Each kind's pattern, in ms; Settings → Sound,
 * "Vibration" switches them all off on the device. On an iPhone each pulse is one system tick (no lengths), at most
 * `iosTicks` of them.
 * - `select`: a tap that picks up one of your pieces (not a press held to drag: `holdMs` and longer is a hold).
 * - `move`: a move you make (a tap on its square, or a dragged piece let go on one; a premove placed; a promotion picked).
 * - The boss moments, each once, on the device that sees it, keyed in `cues` by the art's id and cue (and its animation,
 *   where the same cue plays in another one): Big Boy's toy block landing and his Big Bounce's crash, Babur's balloon
 *   popping, Ginger's ice freezing over a piece, Boingo's pie splat; and QUEEN SLAIN! (Boss.tsx).
 * - `duelFound` (a 1 v 1 opponent found while you browse) and `crateHold` (a crate held) were the game's two buzzes
 *   before Nov 9.
 */
export const HAPTICS = {
  holdMs: 350,
  iosTicks: 3,
  /** Between two ticks of a pattern on an iPhone (ms): the pulse and the gap after it, together. */
  iosTickGapMs: 90,
  patterns: {
    select: 10,
    move: 15,
    bigboyBlock: 35,
    bigboyBounce: [30, 60, 30, 60, 30],
    baburPop: 25,
    gingerFreeze: [20, 40, 20],
    boingoPie: 40,
    queenSlain: [40, 60, 40],
    duelFound: [90, 60, 160],
    crateHold: 15,
  },
  /** The art's cues that vibrate: "<art id> <cue>", or "<art id> <animation> <cue>" for a cue that's in other animations too. */
  cues: {
    "toy-block-top clack": "bigboyBlock",
    "bigboy crash": "bigboyBounce",
    "tigerPump pop": "baburPop",
    "ice-overlay freeze crackle": "gingerFreeze",
    "pie-splat splat": "boingoPie",
  },
} as const satisfies {
  holdMs: number;
  iosTicks: number;
  iosTickGapMs: number;
  patterns: Record<string, HapticPattern>;
  cues: Record<string, string>;
};

export type HapticKind = keyof typeof HAPTICS.patterns;

/** What the shop offers, in percent, by kind (pawn, knight, bishop, rook, queen): a row adds up to 100. */
export interface ShopOdds {
  readonly p: number;
  readonly n: number;
  readonly b: number;
  readonly r: number;
  readonly q: number;
}

/**
 * Auto chess, the demo (Oct 19, 2026; docs/decisions/2026-10-19-autochess-demo.md): you and a bot buy pieces with gold
 * (the shop offers each a piece and a square of your half; the king is placed by the game), scout, move one piece once, and the
 * engine plays the position out for both sides. Every number is here so it can be tuned after Eric plays it ("we're just
 * testing this thing"). Nothing carries over between rounds but gold, HP, the win streak, each side's bench and its level and
 * XP (design v4 and v6): each round starts with only the two kings on the boards.
 */
export interface AutoChessSettings {
  /**
   * What each piece costs in the shop: its chess value in whole gold, pawn 1, knight 3, bishop 3, rook 5, queen 9 (the TFT-style economy (Eric, Oct 25 and Nov 1, 2026; docs/decisions/2026-11-01-autochess-tft-economy.md);
   * it was the chess value times ten, a bishop 32: 10, 30, 32, 50, 90).
   */
  readonly prices: { readonly p: number; readonly n: number; readonly b: number; readonly r: number; readonly q: number };
  /**
   * The shop (v5, Eric Oct 20; v6 Oct 20 evening; v7 Oct 21): this many offers (4 since v7, was 5), each a piece and a square on
   * your half where it will land; buying an offer rolls a new one into its slot; one reroll of all the offers costs `reroll.first`
   * gold the first time in a round and `reroll.step` more each time after it, up to `reroll.max` (Eric Nov 10: "1 free reroll every round,
   * and then it costs 1 for the next one, and then 2, and it's capped at 2": 0, 1, 2, 2, ...; Oct 25's was 2, 3, 4, 5, 5), back to the first price at each round's start. The shop refills free at each round's start. **The odds follow the level of whoever's shop it is** (v7, Eric Oct 21: "when
   * you level you have slightly higher chances for better pieces and pawn odds slightly decrease... [queens] shouldn't even appear
   * till level 7 like in TFT"): `oddsByLevel[level - 1]` is the percent of each kind for a shop rolled at that level, level 1 first
   * (play starts at `levels.start`, 4, and tops at `levels.max`, 10); each row adds up to 100. No rooks before level 5, no queens
   * before 7 (Eric: "Rooks should start at level 5"). The bot rolls by its own level. **Star-ups** (v8): an offer's square is drawn first and its candidates are
   * the pieces of yours that can star up on it (board or bench) and, on an empty board square, a new piece by these odds: the odds are the odds of a *new* piece
   * (see `starUpCost`, `autochess/shop.ts` `rollOffer`).
   */
  readonly shop: {
    readonly slots: number;
    readonly oddsByLevel: readonly ShopOdds[];
    readonly reroll: { readonly first: number; readonly step: number; readonly max: number };
  };
  /** Selling a piece, from the board or the bench, gives back this share of what was paid for it (its price, and `starUpCost` for each star above the first, v8), rounded to the nearest whole gold, a half up (v6, Eric Oct 20: 75%; whole gold since the TFT-style economy, Nov 1: P1 N2 B2 R4 Q7; it was
   * rounded down on the ×10 scale, P7 N22 B24 R37 Q67). */
  readonly sellBack: number;
  /**
   * The bench (v6, Eric Oct 20: "the bench is going to be a massive strategy"): this many held pieces, each keeping the square it
   * was offered on. Held pieces stay from round to round (the board's pieces still don't), and so do their stars (v8).
   */
  readonly benchSlots: number;
  /**
   * Lock in (v5, Eric Oct 20): a button that ends your buying (freezing your board, bench and shop); the first side to lock in gets
   * `lockInBonus` gold at once. **Off since v7** (Eric, Oct 21: "the whole function/feature" goes "for now... just remove the button
   * keep the logic there, might wanna readd it later"): with `lockIn` false there is no button, no bonus for anyone (the bot's
   * included: it never locks) and every buy step runs its full time (the last `lockSeconds` still lock). The code stays behind this
   * switch (`?lockin=1` turns it on for testers).
   */
  readonly lockIn: boolean;
  readonly lockInBonus: number;
  /**
   * The buy-and-place step, its locked end (no buying, selling or moving), and how far behind the opponent's circles (and its bench,
   * gold and level) show: 0 since Nov 2, live (Eric: placing first pays, so who placed first must be seen; it was 2 s from Oct 19).
   */
  readonly buySeconds: number;
  readonly lockSeconds: number;
  /** The shop takes no tap for this long (ms) after a new round shows: it comes up where Next round was, so a double tap on it spent 4 gold. */
  readonly newRoundTapMs: number;
  readonly circlesDelaySeconds: number;
  /**
   * While you buy, a piece is revealed every this many seconds (Eric, Nov 1-2: 3 s; was 5 s at random), piece for piece by kind:
   * a piece shows only with a piece of the other side of its group in `revealGroups` (pawn and pawn, knight or bishop and knight or
   * bishop, rook and rook, queen and queen), the later placed of a pair first. A kind in no group stays hidden until the move step.
   * The rules: packages/app/src/autochess/reveal.ts, docs/decisions/2026-11-02-autochess-reveal.md.
   */
  readonly revealSeconds: number;
  readonly revealGroups: readonly (readonly ("p" | "n" | "b" | "r" | "q")[])[];
  /**
   * The adjust step, shown to players as the **move step** (v6, Eric Oct 20; v2 Oct 21): `adjustSeconds` long, with their full board
   * shown, in which you make `adjustMoves` change, hidden from them until the fight. `adjustStep` false turns the step off (straight to
   * the fight): "we could test it out" both ways (`?adjust=0` in the address, for testers). **`adjustMode`** picks the change:
   * `"legal"` (v7, Eric Oct 21: "it's too strong, instead it highlights one piece at random of yours and you get 7 seconds to do a
   * LEGAL move on your half of the board"): one of your pieces (never the king, one with at least one legal chess move that stays on
   * your half; picked at random, seeded by the round) is lit, and you play one legal chess move with it that stays on your half, or
   * skip; with no such piece you have no move that round. The bot gets the same: its own random piece and the engine's best such move.
   * `"teleport"` (the v6 step, kept in code, off): move any one piece of yours to any empty square of your half.
   * **`"stars"`** (v8, Eric Oct 22; the default): no piece is picked for you; only your **starred** pieces on the board move (see `starUpCost`),
   * each at most once, in any order: a 2-star one legal chess move that stays on your half, a 3-star to any empty square of your half. The step
   * lasts `moveBase` seconds plus `movePerStar` for each starred piece of the side with more of them on the board (`adjustSeconds` and
   * `adjustMoves` are the other two modes'), always runs, and is `moveBase` seconds just to look at the board when nobody has a star.
   */
  readonly adjustStep: boolean;
  readonly adjustMode: "legal" | "teleport" | "stars";
  readonly adjustSeconds: number;
  readonly adjustMoves: number;
  /**
   * Stars (v8, Eric Oct 22: "pieces can now be 2 starred which lets you move the piece once legally during the action phase... 3 star pieces can
   * move anywhere... Pawns can't be starred up"). Every piece but a pawn or the king has 1 (plain), 2 or 3 (`maxStars`) stars. A star changes
   * nothing in the fight (a 3-star rook is a rook); it only lets the piece move in the move step. **A star-up costs a flat `starUpCost` gold**
   * (Eric: "5 cost to upgrade every time... having it be 5 is already generous"; 1 since the TFT-style economy, half a pawn rounded up), whatever the piece and its stars, and merges into the piece
   * where it is (board or bench). Selling a piece, and the survivors' refund, count everything paid for it: its price plus `starUpCost` for
   * each star above the first. The move step's length is above (`moveBase`, `movePerStar`; Eric: "a flat 5 seconds no matter what... if you
   * have two and your opponent has two starred up pieces, that's still just... an extra 6 seconds total").
   */
  readonly starUpCost: number;
  readonly maxStars: number;
  readonly moveBase: number;
  readonly movePerStar: number;
  /**
   * The star look (v8, Eric Oct 22: "a gold border for the 2-star units on the board... when the chess actually starts to play, can we get rid of the glowing effects of the
   * pieces? It's fine to keep the little stars"). A starred piece has its tiny stars inside it always, and a colored outline round it (gold for 2 stars, prismatic for 3) while you
   * buy, place and move. In the fight and the result the outlines are off, unless this is on (the test switch `?fightglow=1`): a setting so Eric can compare the two.
   */
  readonly fightGlow: boolean;
  /**
   * Levels (v6, Eric Oct 20: "the board's piece limit is your level"): your level is how many pieces (not the king) you may have
   * on the board. You start at `start`, the top is `max`; each round's start gives `freeXp` XP; `buyXp` XP cost `buyXpCost` gold;
   * the XP to the next level is `xpToNext[level - start]` (4 to 5: 4, 5 to 6: 8, ... 9 to 10: 24).
   */
  readonly levels: {
    readonly start: number;
    readonly max: number;
    readonly freeXp: number;
    readonly buyXp: number;
    readonly buyXpCost: number;
    readonly xpToNext: readonly number[];
  };
  /** The kings stand on a random square of each side's back this-many ranks. */
  readonly kingRanks: number;
  /**
   * The two custom pawns on the screen each hop once, then wait a random time between these two numbers (seconds) before their next single
   * hop (counted from the start of one hop to the start of the next), each pawn on its own draw so the two never fall into step (v7.1, Eric
   * Oct 22: "The bouncing is too much, should be randomly once every 7-10 seconds"). One hop (a crouch, a rise, a squash and a settle) lasts
   * `hopSeconds`. Off under reduced motion.
   */
  readonly hopEvery: readonly [number, number];
  readonly hopSeconds: number;
  /**
   * The meeting before round 1 (Eric, Oct 24: "both pawns, you and your opponent's custom pawn, kind of meet... a 10-second countdown"): both custom
   * pawns stand in the middle of the board with the quick chat, the countdown is `introSeconds` (0: no meeting), then they puff away to their
   * corners and the game starts. `introReplyMs`: the bot answers your first line this many ms after it (a random time between the two), once;
   * `introOpenMs`: with no line from you by then, the bot says its opening line (chat.ts). `introBubbleMs`: how long a speech bubble stays.
   */
  readonly introSeconds: number;
  readonly introReplyMs: readonly [number, number];
  readonly introOpenMs: number;
  readonly introBubbleMs: number;
  /**
   * The fight: one move about this often, each searched by the HunChess engine to this many nodes (the same for both sides,
   * deterministic; docs/decisions/2026-10-21-hunchess-engine.md). 600 ms since Oct 21 (was 350; Eric: "for fights, they should
   * take a little bit longer"; the fast pace 175 to 300 ms with it): the node budget was sized for 350 ms on a 4x-slowed phone, so
   * the engine now has room to spare. docs/decisions/2026-10-21-autochess-endings.md.
   */
  readonly fightMoveMs: number;
  readonly fightNodes: number;
  /**
   * The fight has no promotion: a pawn that moves onto its last rank **cashes in** (HunChess engine, Eric Oct 20): it leaves the
   * board and its owner gets `cashInGold` gold at the round's end. The engine counts a cash-in as the pawn given up plus
   * `cashInValue` centipawns (a small nudge for the gold), so it cashes in when the pawn is lost anyway, not as a goal.
   */
  readonly cashInGold: number;
  /** How long (ms) a pawn that cashes in stands on the last rank before it leaves the board. */
  readonly cashInMs: number;
  readonly cashInValue: number;
  /**
   * Moves play at `fightFastMoveMs` (twice as fast) after this many moves a side (v5, Eric Oct 20), and also once either side is
   * down to its king and pawns (Eric, Oct 21: "the last thing we want to see is just the king moving around"), or once this many
   * pieces or fewer are left on the whole board besides the kings, pawns included (`fightFastPieces`; Eric, Oct 21: a pawn and a
   * rook against two knights "should have gone about twice as fast").
   */
  readonly fightFastAfter: number;
  readonly fightFastMoveMs: number;
  readonly fightFastPieces: number;
  /**
   * A fight stalls after this many moves a side, or this many moves a side with no capture or cash-in (a check doesn't count:
   * Eric, Oct 21), or at a threefold repetition. A stall goes to the side that **gained** at least `stallWinMargin` centipawns
   * (50 = half a pawn; 100 until the gains sim on PR #310: it cut draws from 18.8% to 15%) during the fight: the stall judge's score of the final position less its score of the start (Eric, Oct 21: "I
   * shouldn't get rewarded just because I play more pieces"); closer is a draw. docs/decisions/2026-10-21-autochess-endings.md,
   * docs/decisions/2026-10-21-autochess-gain.md.
   */
  readonly moveCap: number;
  readonly quietCap: number;
  readonly stallWinMargin: number;
  /**
   * The clean-up ends early (Eric, Oct 21): a side that has **gained** `decisiveMargin` centipawns or more since the start, after
   * each of `decisiveMoves` of its own moves in a row, wins at once, unless the engine has found it a forced mate (or a forced win
   * by another rule: a bare king, a won stall) within `mateShowMoves` moves, which plays out. The gain is the stall's measure (the
   * judge's score after the move less the start's: the same on any device); a side that only keeps its starting edge never ends a
   * fight this way. 6 moves since PR #305's sim (Eric's brief said 3); 300 (3 pawns) since PR #310's sim (was 500: with gains,
   * a side rarely gains 5, and the hunt for the last pieces brought back long king walks). reports/autochess-endings.md, reports/autochess-gain.md.
   */
  readonly decisiveMargin: number;
  readonly decisiveMoves: number;
  readonly mateShowMoves: number;
  /**
   * Hit points each; the first to 0 loses. A lost round costs the round's number times `damagePerRound` (round 1: 1) plus 1 for every
   * `piecesPerDamage` enemy pieces (not the king) left, rounded down (v7.1, Eric Oct 22: "like TFT where each round is like say dmg+1...
   * each game is about 7-10 rounds ish"): round 1 costs 1 to 3, and games last about 8 rounds. A draw costs nothing.
   */
  readonly hp: number;
  readonly damagePerRound: number;
  readonly piecesPerDamage: number;
  /**
   * The round's damage flying at the loser's pawn (Eric, Dec 5: "particles come out from each piece... a slow, kind of lob, and then a sped
   * up... beeline at your pawn... and when they hit it... a little hop... and then it shows a minus"). As the result shows, each piece the
   * winner has left (not the king, unless it is all they have) sends a burst of small round particles in its color: each lobs up and out
   * toward the pawn's side, hangs a moment, then darts straight at the pawn. The damage is split across the pieces by `values` (whole
   * numbers by largest remainder; every piece at least 1 when the damage is at least the number of pieces), and as each piece's burst lands
   * the pawn hops (the usual hop, `hopSeconds` long), its "−N" pops and the HP bar drops by it.
   * docs/decisions/2026-12-05-autochess-hit-particles.md.
   * - `values`: each kind's weight in the split (the chess values; the king's counts only when it fires alone).
   * - `perHp`, `minEach`, `maxEach`, `maxAll`: particles a piece sends: about `perHp` for each HP of its share, at least `minEach` (a piece
   *   with no share still sends these), at most `maxEach`; all pieces together at most `maxAll` (then every count is scaled down).
   * - `firstHitMs`: the closest piece's burst lands this long after the result shows; the others follow, farthest last, `spreadMs` after it in
   *   all, at most `maxGapMs` apart. Each burst launches `launchStagger` of its delay late, so the far ones don't hang for long.
   * - `jitterMs`: a particle leaves up to this late; `landMs`: a burst's particles land within this of each other.
   * - `lobMs`: a lob's time (a random time between the two); `dartSpeed`: the dart's speed in board squares a second (`dartMs` its least and
   *   most time). Between them a particle hangs, drifting up a little.
   * - `lobUp`, `lobOut`: how high and how far toward the pawn's side the lob goes, in board squares (a random amount between the two each);
   *   both shrink to keep every path inside the window, `edge` px from its sides.
   * - `size`: a particle's width as a share of a board square (`sizePx` its least and most, in px).
   */
  readonly hit: {
    readonly values: Readonly<Record<"p" | "n" | "b" | "r" | "q" | "k", number>>;
    readonly perHp: number;
    readonly minEach: number;
    readonly maxEach: number;
    readonly maxAll: number;
    readonly firstHitMs: number;
    readonly spreadMs: number;
    readonly maxGapMs: number;
    readonly launchStagger: number;
    readonly jitterMs: number;
    readonly landMs: number;
    readonly lobMs: readonly [number, number];
    readonly dartSpeed: number;
    readonly dartMs: readonly [number, number];
    readonly lobUp: readonly [number, number];
    readonly lobOut: readonly [number, number];
    readonly edge: number;
    readonly size: number;
    readonly sizePx: readonly [number, number];
    readonly hopSeconds: number;
  };
  /** Gold at the start of round 1, before its income. */
  readonly startGold: number;
  /** A round's income: `first` in round 1, `step` more each round, up to `max` (10, 12, ... 20 since the TFT-style economy; was 100, 120, ... 200). */
  readonly income: { readonly first: number; readonly step: number; readonly max: number };
  /** Interest on gold banked before the income: `gold` for every full `per` banked, up to `max` (Eric, Oct 25: +1 per 10, up to +5 at 50; was 10 per 100, up to 30). */
  readonly interest: { readonly per: number; readonly gold: number; readonly max: number };
  /** After a fight each side gets this share (rounded to the nearest whole gold, a half up, since the TFT-style economy) of everything paid for its pieces still on the board (their prices and their star-ups, v8), win or lose; bench pieces get all of theirs back. */
  readonly survivorRefund: number;
  /**
   * Gold for a streak, at the start of the next round: from `n` rounds in a row, `gold` (the highest row that fits). A draw
   * ends both streaks. The loss streak's gold is 0 (off): a setting to try if rounds snowball.
   */
  readonly winStreakGold: readonly { readonly n: number; readonly gold: number }[];
  readonly lossStreakGold: readonly { readonly n: number; readonly gold: number }[];
  /** The legal-position limits (the engine refuses others): queens owned, pawns owned, pawns in one file. */
  readonly queenLimit: number;
  readonly maxPawns: number;
  readonly pawnsPerFile: number;
  /** The bot: the chance it banks gold for interest (when it has the gold to; whole `interest.per`s, up to the interest's top), how many moves it tries while adjusting, and the search it uses. */
  readonly bot: {
    /** It locks in at a seeded time between these shares of the step's open part (before its locked end), or never, this often. */
    readonly lockFrom: number;
    readonly lockTo: number;
    readonly neverLockChance: number;
    /**
     * Its shop rerolls (the same climbing price as yours, `shop.reroll`): at most this many a round, only with this much gold, this often
     * (more often when the shop shows nothing but pawns). v7.1: 4 / 40 / 0.15 / 0.4 became 3 / 70 / 0.06 / 0.2, so the bot rerolls in about a third
     * of rounds (63% before, at 2 gold a roll) and spends about what it did on rerolls (2 gold a round). The TFT-style economy (Nov 1): `rerollGold` 7.
     */
    readonly maxRerolls: number;
    readonly rerollGold: number;
    readonly rerollChance: number;
    readonly rerollChanceBare: number;
    /** With its board full it holds a good piece (not a pawn) on its bench: at most this many a round, each time with this chance (else it keeps the gold). */
    readonly maxHolds: number;
    readonly holdChance: number;
    /** Its pieces go down evenly over the step's open part, the last by this share of it (so something is on its board early, to scout). */
    readonly placeBy: number;
    /**
     * It buys XP (4 gold for 4 XP) now and then: at most this many a round, with this chance each time it has the gold (more with its board full: a level is room).
     * Nov 10: `xpChanceFull` 0.8 → 0.7 with the free first reroll, so the bot, keeping the gold it spent on rerolls, levels at about the same pace (214 → 210 of 300 test rounds).
     */
    readonly maxXpBuys: number;
    readonly xpGold: number;
    /** With this much gold it buys XP even when that gives no level yet (it saves up for the next). */
    readonly xpRichGold: number;
    readonly xpChance: number;
    readonly xpChanceFull: number;
    /** With no read of you (round 1, or a test that passes none): the chance it banks for interest. */
    readonly saveChance: number;
    /** When it banks for interest it still spends at least this much (a few pieces' worth). */
    readonly saveKeep: number;
    /**
     * It saves when you save (Eric, Nov 10: "if you're saving a bunch of your gold, … it shouldn't spend a ton of its own"). From round 2 it reads your gold
     * at the round's start and what you banked from the last round (never this round's buys): you saving (`banked` or more carried over, or `gold` or more
     * to start) it banks too, `chance` of the time, to your interest steps (the tens you kept beyond this round's income), still spending `saveKeep`, with no
     * rerolls or XP; you spending down, it spends to keep up (no bank). From round `lateRound`, or with either side at `lowHp` HP or less, it never banks.
     */
    readonly follow: { readonly banked: number; readonly gold: number; readonly chance: number; readonly lateRound: number; readonly lowHp: number };
    /** It buys a queen only with this much more left after her (it buys one when rich, not with its last coins). */
    readonly queenChange: number;
    /** Whenever one of its offers is a star-up it can pay for, it buys it this often (Eric: "buys star-ups as a player would", nearly always). */
    readonly starUpChance: number;
    readonly adjustTries: number;
    readonly adjustDestinations: number;
    readonly adjustNodes: number;
    readonly adjustMargin: number;
  };
}

export const AUTOCHESS: AutoChessSettings = {
  prices: { p: 1, n: 3, b: 3, r: 5, q: 9 },
  shop: {
    slots: 4,
    // Percent P/N/B/R/Q by level, level 1 first (v7, Eric Oct 21).
    oddsByLevel: [
      { p: 82, n: 10, b: 8, r: 0, q: 0 },
      { p: 80, n: 11, b: 9, r: 0, q: 0 },
      { p: 77, n: 12, b: 11, r: 0, q: 0 },
      { p: 74, n: 14, b: 12, r: 0, q: 0 },
      { p: 66, n: 14, b: 13, r: 7, q: 0 },
      { p: 60, n: 16, b: 15, r: 9, q: 0 },
      { p: 54, n: 18, b: 16, r: 11, q: 1 },
      { p: 48, n: 19, b: 18, r: 12, q: 3 },
      { p: 42, n: 20, b: 19, r: 14, q: 5 },
      { p: 36, n: 21, b: 20, r: 16, q: 7 },
    ],
    reroll: { first: 0, step: 1, max: 2 },
  },
  sellBack: 0.75,
  benchSlots: 4,
  lockIn: false,
  lockInBonus: 3,
  buySeconds: 30,
  lockSeconds: 3,
  newRoundTapMs: 400,
  circlesDelaySeconds: 0,
  revealSeconds: 3,
  revealGroups: [["p"], ["n", "b"], ["r"], ["q"]],
  adjustStep: true,
  adjustMode: "stars",
  adjustSeconds: 7,
  adjustMoves: 1,
  starUpCost: 1,
  maxStars: 3,
  moveBase: 5,
  movePerStar: 3,
  fightGlow: false,
  levels: { start: 4, max: 10, freeXp: 2, buyXp: 4, buyXpCost: 4, xpToNext: [4, 8, 12, 16, 20, 24] },
  kingRanks: 2,
  hopEvery: [7, 10],
  hopSeconds: 1.8,
  introSeconds: 10,
  introReplyMs: [1000, 2000],
  introOpenMs: 3000,
  introBubbleMs: 2500,
  fightMoveMs: 600,
  fightNodes: 30000,
  cashInGold: 2,
  cashInMs: 220,
  cashInValue: 20,
  fightFastAfter: 30,
  fightFastMoveMs: 300,
  fightFastPieces: 5,
  moveCap: 60,
  quietCap: 10,
  stallWinMargin: 50,
  decisiveMargin: 300,
  decisiveMoves: 6,
  mateShowMoves: 5,
  hp: 24,
  damagePerRound: 1,
  piecesPerDamage: 3,
  hit: {
    values: { p: 1, n: 3, b: 3, r: 5, q: 9, k: 1 },
    perHp: 5,
    minEach: 3,
    maxEach: 14,
    maxAll: 60,
    firstHitMs: 850,
    spreadMs: 600,
    maxGapMs: 180,
    launchStagger: 0.6,
    jitterMs: 90,
    landMs: 70,
    lobMs: [420, 540],
    dartSpeed: 14,
    dartMs: [160, 380],
    lobUp: [0.6, 1.5],
    lobOut: [0.2, 1.4],
    edge: 6,
    size: 0.2,
    sizePx: [5, 12],
    hopSeconds: 0.6,
  },
  startGold: 0,
  income: { first: 10, step: 2, max: 20 },
  interest: { per: 10, gold: 1, max: 5 },
  survivorRefund: 0.25,
  winStreakGold: [
    { n: 2, gold: 1 },
    { n: 4, gold: 2 },
    { n: 5, gold: 3 },
  ],
  lossStreakGold: [
    { n: 2, gold: 0 },
    { n: 4, gold: 0 },
    { n: 5, gold: 0 },
  ],
  queenLimit: 1,
  maxPawns: 8,
  pawnsPerFile: 3,
  bot: { lockFrom: 0.3, lockTo: 0.95, neverLockChance: 0.15, maxRerolls: 3, rerollGold: 7, rerollChance: 0.06, rerollChanceBare: 0.2, maxHolds: 2, holdChance: 0.5, placeBy: 0.7, maxXpBuys: 3, xpGold: 6, xpRichGold: 14, xpChance: 0.3, xpChanceFull: 0.7, saveChance: 0.3, saveKeep: 8, follow: { banked: 10, gold: 30, chance: 0.85, lateRound: 7, lowHp: 8 }, queenChange: 4, starUpChance: 0.95, adjustTries: 16, adjustDestinations: 3, adjustNodes: 8000, adjustMargin: 0.02 },
};

/**
 * Casual Auto Chess between two people online (Dec 23; docs/areas/autochess.md, "Two players"). The rules are AUTOCHESS's; these are the
 * online game's own numbers. No rank, coins, XP or crates.
 *
 * - `live`: open to everyone. While it's false only admins can search (and a server with test switches on).
 * - `joinSeconds`: once paired, both must open the game within this, or it is called off.
 * - `goneSeconds`: a player whose connection drops can come back for this long, while the game goes on; after it they lose.
 * - `resultSeconds`: how long a round's result shows before the next round starts (sooner when both press Next round).
 * - `graceMs`: a tap made in a step's last moment still counts if it reaches the server this late.
 * - `keepMinutes`: a finished game stays open this long, so a reload still shows how it ended.
 * - `maxRounds`: the last round. After it the side with more HP wins, and the same HP is a tie, so every game ends (within an hour). 137 whole
 *   games between bots took 6 to 11 rounds (Dec 23), so a real game never gets here.
 * - `idleRounds`: a player who does nothing at all for this many rounds in a row counts as gone, and loses. Any tap on the game counts as
 *   doing something, and the round before it would happen, their screen says so.
 * - `fightRetrySeconds`: a fight the server was stopped in the middle of working out (a deploy) starts again after this.
 */
export const AUTOCHESS_PVP = {
  live: false,
  joinSeconds: 20,
  goneSeconds: 60,
  resultSeconds: 12,
  graceMs: 400,
  keepMinutes: 5,
  maxRounds: 25,
  idleRounds: 3,
  /** A found game that hasn't opened after this long (s): Back works, so nobody is stuck on "Opponent found…". */
  backAfterSeconds: 4,
  /** A friend's invite refused is answered no sooner than this (ms), whatever the reason, so its speed says nothing either. */
  inviteRefuseMs: 700,
  fightRetrySeconds: 15,
} as const;

/** Auto Chess with short steps, for tests (`?quick=1`, a test switch): the bot game's and the online game's. Two seconds locked, so a test has time to try buying in the lock. */
export const AUTOCHESS_QUICK: AutoChessSettings = { ...AUTOCHESS, buySeconds: 7, lockSeconds: 2, revealSeconds: 1.5, fightMoveMs: 60, fightFastMoveMs: 30, introSeconds: 2, introReplyMs: [300, 600] };

/**
 * Residents (Eric, Nov 25: "have 200 bots made which just sit on the server and play ranked ... so like any time of day I can login
 * and see games played"; the design: notes/residents-design.md on claude/director-notes; docs/decisions/2026-11-25-residents-program.md).
 * Real accounts (`users.resident`) played by a headless program outside the game's servers (`scripts/residents/run.ts`), through the
 * same HTTP and WebSocket paths as the app. Every number the program uses is here; the server's side (the route, PAUSE_RESIDENTS) is
 * in packages/server.
 *
 * - `accounts`, `targetOnline`: how many accounts, and about how many online at once (the program's --accounts, --target-online).
 *   `wave`: the online target moves with the residents' own daily shapes (more when more of their evenings overlap) and a slow
 *   swell of `amplitude` every `periodMinutes`, held between `min` and `max` times the target (30: about 15 to 54), so the count
 *   comes in waves, not a flat line. At most `startsPerMinute` sessions begin in a minute.
 * - `ratings`: each resident's rating, fixed by its seed (the server's roster): the bots' bell curve (BOT_LOBBY.ratings), or, for `top.share` of them,
 *   an even spread over `top.min`-`top.max` in `step`s (Dec 2, AntiCheat's delta 2 review: the pool's players are mostly rated high and
 *   meet nobody but residents, so residents reach them; docs/decisions/2026-12-02-residents-spread.md). Up to `strength.maiaTop` a
 *   resident plays Maia at its rating; past it, Maia at the top with a share of Stockfish's moves (`strength`).
 * - `regions`: home time zones (a share each; whole-hour offsets from UTC, one drawn per resident), and `countries`, the weights of the
 *   countries its residents' 1 v 1 flags show (core's residentCountry, saved by the residents route before a resident's first GET /api/me,
 *   so its flag fits the hours it plays; docs/decisions/2026-12-06-country-flags.md). `hourWeights`: how likely a
 *   resident is to be on at each local hour (evening peak 18-23, a lunch bump), `weekend` times more on Saturdays and Sundays.
 * - `keenness`: each resident's chance of playing on a given day; `sessions` a day (1-3) of `sessionMinutes` (10-60), at least
 *   `restMinutes` apart, never more than `maxMinutesPerDay`. When too few keen residents are free for the target, the scheduler
 *   tops up from the rest, within the same daily cap (200 accounts can't hold 30 online on 1-3 sessions each).
 * - `behaviors`: shares (of 100) of how residents behave; `dropChance`: in any profile, the chance per game of the socket
 *   dropping and coming back.
 * - `duel`: ranked 1 v 1. `zones`: the shares of Bullet, Blitz and Rapid as a resident's favorite (a slow resident's is Rapid).
 *   `queue`: how residents enter the queue (at most `maxWaiting` of them unpaired at once, each `gapSeconds` apart), so one is
 *   often in line when a person's `joinAfterMs` is over. `bands`: the line's rating bands (each number starts the
 *   next): the gate lets in a resident of a band nobody in line holds first, so a player at any rating finds one near (Dec 2). Think times, resigning and draws: see each field.
 * - `roster`: the roster's number (the server's, residents.ts residentRoster). Raised, the next start makes a new roster and retires the
 *   accounts of the one before; lowered, nothing changes.
 * - `beatSeconds`: the heartbeat to the server; `summaryMinutes`: the log's summary; `homePollMs` / `gamePollMs`: the live line
 *   (/api/live) on home and during a game, as the app polls it (FRONT_DOOR.livePollMs, the 30 s heartbeat).
 * - `host`: the always-on host (the Cloudflare Container `ResidentsHost`, packages/server/src/residents-host.ts; docs/areas/ops.md,
 *   "Residents, the host"). `sleepAfter`: it sleeps after this long without the 15-minute cron's ping (two missed runs). `args`: the
 *   program's options there (a change restarts the host at the cron's next run, games in progress resigned: they're part of its
 *   environment, whose hash it keeps). With `--follow-deploys` the program reads /version.json every `versionCheckMinutes`; after a
 *   deploy it starts nothing new, lets games in progress finish (at most `drainMinutes`, then resigns what's left) and exits for the
 *   host to start it again on the new main.
 */
export const RESIDENTS = {
  accounts: 200,
  roster: 1,
  targetOnline: 30,
  wave: { min: 0.5, max: 1.8, amplitude: 0.25, periodMinutes: 90 },
  startsPerMinute: 3,
  ratings: { mean: 1150, sd: 250, min: 600, max: 2200, step: 100, top: { share: 0.35, min: 1800, max: 2900 } },
  /**
   * Past Maia's top rating (`maiaTop`: Maia-3's range, FAIRPLAY.duel.human.levelMax), a resident plays Maia's draw at `maiaTop` and, on a
   * share of its moves, Stockfish's best at `nodes`: none at `maiaTop`, rising evenly to `maxShare` at `fullAt` (the spread's top).
   * Stockfish runs in its own process beside Maia, started on the first such move (the lite build, as the judge).
   */
  strength: { maiaTop: 2500, fullAt: 2900, maxShare: 0.5, nodes: 50_000 },
  regions: [
    { name: "americas", share: 55, offsets: [-8, -7, -6, -5, -5, -4, -3], countries: { US: 72, CA: 9, BR: 6, MX: 6, AR: 3, CO: 2, CL: 2 } },
    { name: "europe", share: 25, offsets: [0, 1, 1, 2], countries: { GB: 25, DE: 17, FR: 12, ES: 10, IT: 9, NL: 8, PL: 8, SE: 5, IE: 3, RO: 3 } },
    { name: "asia-oceania", share: 15, offsets: [5, 7, 8, 9, 10, 11], countries: { IN: 30, AU: 20, PH: 15, SG: 8, JP: 7, ID: 7, MY: 5, KR: 4, NZ: 4 } },
    { name: "elsewhere", share: 5, offsets: [-3, 1, 2, 3, 4], countries: { TR: 25, ZA: 20, NG: 15, AE: 15, EG: 10, IL: 10, KE: 5 } },
  ],
  hourWeights: [0.5, 0.3, 0.15, 0.08, 0.05, 0.05, 0.1, 0.25, 0.35, 0.4, 0.45, 0.55, 0.8, 0.75, 0.5, 0.55, 0.65, 0.8, 1, 1.15, 1.25, 1.25, 1.05, 0.8],
  weekend: 1.3,
  keenness: { min: 0.3, max: 0.9 },
  sessions: { min: 1, max: 3 },
  sessionMinutes: { min: 10, max: 60 },
  restMinutes: 20,
  maxMinutesPerDay: 360,
  behaviors: { normal: 70, slow: 8, leaver: 5, afk: 4, chatty: 8, rageQuit: 5 },
  dropChance: 0.02,
  duel: {
    zones: { bullet: 25, blitz: 50, rapid: 25 },
    queue: { maxWaiting: 5, gapSeconds: [2, 25] as readonly [number, number], bands: [1400, 1900, 2300, 2600] as readonly number[] },
    /**
     * A person waits this long (ms) for another person before a resident may take their game (Eric, Dec 29: "a 1-minute idle until a bot");
     * two people, or two residents, meet as ever. The server's rule (queue.ts residentMayJoin), whatever the residents' program does.
     */
    joinAfterMs: 60_000,
    /** And up to this much longer (ms), drawn for each search: never sooner than `joinAfterMs`. */
    joinSpreadMs: 10_000,
    /**
     * A resident's vote comes this long after the vote opens (ms): as a person's, so the other player sees its pawn move (Nov 25: the
     * vote now closes a beat after both have picked, RANKED_1V1.voteBothPickedMs). The app's bot game picks the same way.
     */
    pickMs: [1500, 5000] as readonly [number, number],
    /** The first move (White's and Black's): within this long (ms), well inside the 20 s rule. */
    firstMoveMs: [1200, 6000] as readonly [number, number],
    /** Later moves: the clock left spread over this many more moves (never fewer than `minMovesLeft`), plus most of the increment. */
    movesLeft: 35,
    minMovesLeft: 12,
    /**
     * With no increment (Rapid 10+0, Dec 28) nothing comes back on the clock, so it's spread over at least `minMovesLeft` moves to the end,
     * and a slow resident plays at everyone's pace under its `pace.hurryMs`. (At 12 every resident lost on time by its 100th move.)
     */
    noIncrement: { minMovesLeft: 35 },
    /**
     * Each resident's own pace, drawn once (profiles.ts) and varied by `game` times in each game: `spread` times the moves above, the clock
     * (ms) under which a slow one hurries with no increment, and its quickest answers (`quickMs`, or `quickShare` of its clock once that's
     * less; never under `floorMs`: a person's hand).
     */
    pace: {
      spread: [1.15, 1.55] as readonly [number, number],
      hurryMs: [140_000, 250_000] as readonly [number, number],
      quickMs: [350, 750] as readonly [number, number],
      quickShare: 0.015,
      game: [0.93, 1.08] as readonly [number, number],
      floorMs: 250,
    },
    /** The book moves (the first plies): quicker, this fraction of the usual think. */
    openingPlies: 10,
    openingFactor: 0.4,
    /** More thought in check, or when Maia's top two moves are close (within `closeGap` of each other's chance). */
    checkFactor: 1.5,
    closeGap: 0.1,
    closeFactor: 1.6,
    /** Planned never closer to the flag than this (ms; a slow resident: with under `slowFlagUnderMs` left, sometimes past it, `slowFlagChance`). */
    safetyMs: 1500,
    slowFactor: 2.2,
    slowFlagChance: 0.01,
    slowFlagUnderMs: 30_000,
    /**
     * Resigning a lost game, by the resident's rating (Eric, Nov 25: "can't we just make them not forfeit for a bit longer?"): the first
     * band whose `upTo` holds: material down by `lostBy` or more, from its own `afterMove`th move, this `chance` a move. Players under
     * about 1200 mostly play on to the end, stronger ones resign a clearly lost game. A rage-quitter: down `rageLostBy` from move
     * `rageAfterMove`, `rageChance` a move.
     */
    resign: {
      bands: [
        { upTo: 1199, lostBy: 15, afterMove: 30, chance: 0.04 },
        { upTo: 1599, lostBy: 10, afterMove: 25, chance: 0.08 },
        { upTo: 9999, lostBy: 7, afterMove: 20, chance: 0.12 },
      ],
      rageLostBy: 6,
      rageAfterMove: 12,
      rageChance: 0.25,
    },
    /** Draw offers: material level within 1, from ply `fromPly`, this chance a move; an offer is taken when level and past `acceptFromPly` (`acceptChance`). */
    draw: { fromPly: 60, offerChance: 0.02, acceptFromPly: 40, acceptChance: 0.5 },
    /** A leaver walks away from this share of its games, after 10-30 moves; an AFK resident never makes its first move in `afkNoShow`, and stops moving midgame in `afkStall`. */
    leaverChance: 0.1,
    afkNoShow: 0.08,
    afkStall: 0.08,
    /** A rage-quitter logs off after a loss with this chance. */
    rageLogOff: 0.6,
    /** Quick chat (presets only): a chatty resident greets and says gg this often, and reacts to a capture now and then; others say gg sometimes. */
    chat: { greet: 0.7, gg: 0.8, react: 0.06, normalGg: 0.15 },
    /** Between games: this long on home (ms) before queuing again. */
    homeMs: [5000, 40_000] as readonly [number, number],
  },
  /** The icons residents pick from: the free emoji set every account may use (the server's ICONS). */
  icons: ["♟", "♞", "♝", "♜", "♛", "♚", "🦁", "🦊", "🐺", "🦅", "🐉", "🔥", "⚡", "👑", "🎯", "🧠"] as readonly string[],
  beatSeconds: 60,
  summaryMinutes: 5,
  homePollMs: 5000,
  gamePollMs: 30_000,
  host: { sleepAfter: "30m", args: ["--follow-deploys"], versionCheckMinutes: 2, drainMinutes: 20 },
} as const;

/**
 * Rare item frames (Eric, Nov 12: "a nice clean like gold border or like diamond border";
 * docs/decisions/2026-11-27-rare-frames-preview.md): the frame an item's tile wears by its tier, in the locker, a crate's
 * "Possible items" and the item's preview. A tier not listed has no frame (its colored edge, as before).
 */
export const ITEM_FRAMES: Readonly<Record<string, "gold" | "diamond">> = { legendary: "gold", mythic: "diamond" };
/** The tile class for an item tier's frame (" frame-gold", " frame-diamond", or "" for none). */
export const frameClass = (tier: string) => (ITEM_FRAMES[tier] ? ` frame-${ITEM_FRAMES[tier]}` : "");

/**
 * The locker's item drawings (Eric, Nov 27: "clicking locker … lags for a sec"; docs/decisions/2026-11-27-locker-speed.md). Each item's
 * drawing is made once a session and kept (memory only); the locker draws the cells in view before its first paint and fills the rest in
 * a slice a frame after it; home warms the drawings of what you own in its idle time, so the locker opens with them ready.
 */
/**
 * The locker's save of a pick (Nov 30; account.ts equipLockerItem): a tap shows at once, "Updating your look…" until it's saved. A
 * failed save puts the old look back and says so for this long (ms).
 */
export const LOCKER_SAVE = {
  failNoteMs: 5000,
} as const;

/**
 * The inventory. `deleting`: whether holding or right-clicking an item of yours offers to delete it (Crates.tsx `DeleteDialog`). Off since
 * Dec 30 (Eric: "That's way too easy … let's just disable it for now"): a hold or a right-click does nothing. The server's route stays.
 */
export const INVENTORY = {
  deleting: false as boolean,
} as const;

export const LOCKER_ART = {
  /** Drawings kept at most (an admin owns about 80 items; each one is about 10 kB of text). */
  keep: 400,
  /** Drawings made in one slice at most (the locker's: one a frame; home's warm-up: one an idle moment): a phone, a computer. A warm-up
   *  slice stops early with under `sliceLeftMs` of idle time left. */
  slicePhone: 2,
  sliceComputer: 6,
  sliceLeftMs: 4,
  /** Home's warm-up starts this long after home first shows (ms), and waits at most this long for an idle moment each slice (ms). */
  warmAfterMs: 1500,
  idleWaitMs: 1000,
  /** No warm-up on a device that says it has this little memory (GB, `navigator.deviceMemory`) or less, or asks to save data. */
  warmMinMemoryGb: 2,
} as const;

/**
 * The Weekly Cup (Eric, Dec 3: "a weekly scheduled tournament, same way chess.com does where it's just a certain number of rounds, fast
 * games ... Signup is free, top 8 paid out in coins, first is a lot, like $200 worth, plus an additional secret tournament winner crate
 * (limit one per account)"; his answers the same day: docs/ideas/weekly-tournament.md, docs/areas/events.md). Every number the event,
 * its screens, its server and its payouts use. Core's weekly-cup.ts does the math (the schedule, Swiss pairing, standings, prizes).
 */
export const WEEKLY_CUP = {
  /** Its name on every screen. */
  name: "Weekly Cup",
  /**
   * When (Eric: Saturdays, 2:00 PM New York time, following New York's daylight saving; every screen shows it in the player's own time).
   * `weekday`: 0 Sunday … 6 Saturday; `hour`, `minute` in `zone`.
   */
  schedule: { weekday: 6, hour: 14, minute: 0, zone: "America/New_York" },
  /** The time control (one of RANKED_1V1.controls: Blitz 3+2). No vote. */
  control: "blitz",
  /** Rounds (Swiss), and more for a big field so one player can still come out on top: 8 rounds from 129 checked in, 9 from 257. */
  rounds: 7,
  moreRoundsFrom: [129, 257],
  /** Sign-up opens this long after last week's event starts (hours: about when it ends) and closes as the event starts; check-in is
   *  the last `checkInMinutes` before the start. Late join until round `lateJoinThrough` is paired (its missed rounds count 0). */
  signUpOpensAfterHours: 6,
  checkInMinutes: 15,
  /**
   * Days between the Events pop-up's openings by itself (Eric, Dec 17: "the events thing can pop up once a week on its own, but that
   * pop-up should never appear again unless you click on it"), per account on this device. An event you've seen, by itself or a tap,
   * never opens it by itself again.
   */
  popGapDays: 7,
  lateJoinThrough: 3,
  /** Each side must move within this long of its first turn, or it loses the game (a forfeit). Draw offers from this move on. */
  firstMoveSeconds: 30,
  drawFromMove: 30,
  /** The next round is paired this long after the last game of a round ends (ms). A game not reported this long after it began is asked
   *  for its result (ms). */
  breakMs: 60_000,
  gameCheckMs: 20 * 60_000,
  /**
   * A round's clocks start on the first whole minute at least this long after it's paired (seconds; the Weekly Cup audit's issue 4), so
   * the time can be shown before it comes ("Round 3 starts at 2:47 PM") and a hidden tab's ask (pollIdleMs) finds the game in time.
   */
  roundStartSeconds: 90,
  /** At least this many checked in, or the week is called off; at most this many registered. */
  minEntrants: 8,
  maxEntrants: 512,
  /** Who may enter: an account this old (days) with this many rated 1 v 1 games; not two accounts that played from one device within
   *  `deviceDays`; only from these countries (`request.cf.country`; unknown: not allowed). */
  minAccountDays: 7,
  minRatedGames: 10,
  deviceDays: 30,
  countries: ["US", "CA"] as readonly string[],
  /** The prize table (coins), 1st to 8th (1st also wins the secret chest): "$200 worth" for 1st is four $49.99 packs of 6,000. */
  prizes: [24_000, 12_000, 6_000, 4_000, 3_000, 2_000, 1_500, 1_000] as readonly number[],
  /** Paid places scale with turnout (Eric's OK, Dec 3): one for every `paidPer` checked in, up to the table's length; 1st always full. */
  paidPer: 4,
  /** Fair play before payout: the games of the top `checkTop` go to the deep check (tier 0); a prize waits at most `holdHours` before it
   *  goes to a person; 1st always goes to a person. */
  checkTop: 12,
  holdHours: 72,
  /**
   * What 999 in 1,000 clean players of real games stay under, for each read of a winner's Cup games on the sign-off card (fairplay-duel.ts
   * cupReading; reports/anticheat-real.md, "Random clean players' highest"): their strongest game and strongest run in 30 games, a pair of
   * games in a row, the 2nd and 3rd choices, and how far under its bar the read above Maia's range stays. A Cup is 7 games, so honest
   * winners stay lower still. A reading past one is marked "just under the bar" for the person signing off; it holds nothing. Measure them
   * again when the 1 v 1 check's evidence changes. `row`: the two-game rule's (duel.odds), the highest of 9,264 honest pairs of games.
   */
  honest: { one: 6.9, two: 5.3, run: 10.7, second: 5.8, aboveUnder: 5.4, row: 7.4 },
  /** The secret chest (Eric, Dec 3: one random ride; the director: one the winner doesn't own yet, if any; normal colors; never
   *  tradeable; one per account ever). Its crate id on the ride's `items` row. */
  chestCrate: "weekly-chest",
  /** How many events the pop-up lists coming up, past events shown in Past winners, and how often the app asks while it runs (ms). */
  upcoming: 2,
  pastShown: 10,
  pollLiveMs: 4000,
  pollIdleMs: 60_000,
} as const;

/** The Weekly Cup's lines a player reads (docs/rules/writing.md). */
export const WEEKLY_CUP_TEXT = {
  guest: "Make a free account to enter.",
  region: "The Weekly Cup is open to players in the US and Canada for now.",
  young: (days: number) => `Your account can enter once it's ${days} days old.`,
  games: (have: number, need: number) => `Play ${need} ranked 1 v 1 games to enter (${have} of ${need}).`,
  device: "Another account on this device is already in this event.",
  full: "This event is full.",
  closed: "Sign-up for this event has closed.",
  notOpen: "Sign-up opens when last week's event ends.",
  paused: "Events are resting for a bit. Back soon.",
  calledOff: "Not enough players checked in this week. See you next Saturday.",
  cancelled: "This week's Weekly Cup is cancelled.",
  /** Ranked 1 v 1's queue while you're playing in a running event (the server refuses it: a Cup game and a ranked game never clash). */
  inCup: "You're playing in the Weekly Cup until it ends. To play ranked now, withdraw on the event's page.",
} as const;

/**
 * Match challenges (Eric, Dec 18; core in `challenges.ts`, docs/areas/match-challenges.md): each match with them shows three, one
 * mandatory and two optional (harder, paying more). `goal` is the count a challenge asks for; `reward` the pieces it earns. Only
 * these numbers live here; each challenge's words and test are in challenges.ts.
 */
export const MATCH_CHALLENGES = {
  /** You clear the match only by winning with the mandatory one done (the director's call, Dec 18: Eric can flip it). */
  clearNeedsMandatory: true,
  /** A challenge pays only when the match is cleared (a loss, or a win without the mandatory one, pays nothing). */
  payOnlyWhenCleared: true,
  /** The intro at the match's start: each card's time on screen (ms) and the stack's fold into the corner. */
  introCardMs: 1300,
  introFoldMs: 450,
  /** A completed challenge: the list opens by itself, shows the check this long (ms), then closes. */
  doneOpenMs: 2200,
  mandatory: {
    "lose-piece": { goal: 1, reward: { piece: "p", count: 1 } },
    castle: { goal: 1, reward: { piece: "p", count: 1 } },
    "same-piece-2": { goal: 2, reward: { piece: "p", count: 1 } },
    checks: { goal: 3, reward: { piece: "p", count: 1 } },
    "pawn-captures": { goal: 2, reward: { piece: "p", count: 1 } },
  },
  optional: {
    "capture-pawns": { goal: 6, reward: { piece: "p", count: 2 } },
    "capture-rooks": { goal: 2, reward: { piece: "r", count: 1 } },
    "capture-bishops": { goal: 2, reward: { piece: "b", count: 1 } },
    "capture-knights": { goal: 2, reward: { piece: "n", count: 1 } },
    "capture-queen": { goal: 1, reward: { piece: "b", count: 1 } },
    "same-piece-3": { goal: 3, reward: { piece: "n", count: 1 } },
    promote: { goal: 1, reward: { piece: "r", count: 1 } },
    "en-passant": { goal: 1, reward: { piece: "p", count: 2 } },
    "queen-stays": { goal: 1, reward: { piece: "b", count: 1 } },
    "quick-win": { goal: 30, reward: { piece: "n", count: 1 } },
    "lose-queen": { goal: 1, reward: { piece: "q", count: 1 } },
  },
} as const satisfies {
  clearNeedsMandatory: boolean;
  payOnlyWhenCleared: boolean;
  introCardMs: number;
  introFoldMs: number;
  doneOpenMs: number;
  mandatory: Record<string, { goal: number; reward: { piece: "p" | "n" | "b" | "r" | "q"; count: number } }>;
  optional: Record<string, { goal: number; reward: { piece: "p" | "n" | "b" | "r" | "q"; count: number } }>;
};

/**
 * The token maze (Eric, Dec 18: "I'm deciding that this mode is going to be the default mode"; admins only at /dungeon-tokens for now:
 * docs/areas/dungeon-tokens.md). You move through the dungeon's maze by spending a piece's token, and a minion who sees you stops your
 * move on the first tile of its sight line.
 */
export const DUNGEON_TOKENS = {
  /**
   * Tokens you start with, by piece (null: unlimited). Unlimited for now (Eric: "for now just make it unlimited"); the limits come later
   * with the match challenges. To switch them on, use the line below instead, with `stuck: "held"` and `outOfTokens: "over"` (below), once
   * the maze pays the match challenges' rewards: the balance sim's numbers (Dec 19, reports/dungeon-balance.md; with Holly at Maia 900 the
   * careful 1200 player reaches Santa 87% of the time, the typical one 68%). The king is always free and never counted.
   */
  start: { pawn: null, knight: null, bishop: null, rook: null, queen: null } as Record<"pawn" | "knight" | "bishop" | "rook" | "queen", number | null>,
  // start: { pawn: 22, knight: 6, bishop: 6, rook: 7, queen: 3 } as Record<"pawn" | "knight" | "bishop" | "rook" | "queen", number | null>,
  /**
   * Lives beyond your first (Eric: "let's add one extra life for this game"; Dec 21, a second one): a lost match costs one; a loss with
   * none left starts the run over. The tray shows a heart for each.
   */
  lives: 2,
  /**
   * What a present holds, by weight (Eric: presents "good", mostly good with several bad): tokens of a piece, or coal (nothing), a lost
   * token (one of a piece you have), or a candy-cane trap (back two tiles along the way you came).
   */
  presents: [
    { kind: "tokens", piece: "pawn", n: 2, weight: 16 },
    { kind: "tokens", piece: "knight", n: 1, weight: 12 },
    { kind: "tokens", piece: "bishop", n: 1, weight: 12 },
    { kind: "tokens", piece: "rook", n: 1, weight: 12 },
    { kind: "tokens", piece: "queen", n: 1, weight: 6 },
    { kind: "coal", weight: 14 },
    { kind: "lose", weight: 14 },
    { kind: "trap", weight: 14 },
  ] as readonly ({ kind: "tokens"; piece: "pawn" | "knight" | "bishop" | "rook" | "queen"; n: number; weight: number } | { kind: "coal" | "lose" | "trap"; weight: number })[],
  /**
   * The mazes whose runs the server keeps for a signed-in player (their ids: the app's dungeon-tokens/maze.ts; server dungeon.ts). A save
   * for any other id is refused, so an account holds one row a maze and no more. A new maze adds its id here.
   */
  saved: ["holiday"] as readonly string[],
  /**
   * How long the maze waits, at most, for the server's copy of your run as it opens (ms): the tokens stay greyed until it answers, so no
   * move is played on a run the account's saved one would have replaced (the app's server-save.ts). Past it you play on: the run goes up
   * only if the server, once it answers, holds a copy this run grew from.
   */
  saveWaitMs: 4_000,
  /**
   * How long a checkpoint's save may take before it's given up (ms), so a request whose answer never comes (a half-open connection on a
   * phone that changed networks) doesn't hold back the ones after it, leaving among them (#1522's final delta review, nit 2). Leaving
   * itself has no limit: it goes with `keepalive` as the page closes. A leave sent because the page was only hidden has it too.
   */
  saveSendMs: 10_000,
  /**
   * The saves a device remembers sending with no answer, at most: the server may hold any of them, so a run played on offline still knows
   * its own copy. Above the checkpoints of a whole run (about 25), hidden pages too. With the copy last agreed on it stays within `saveBaseMax`.
   */
  saveSentKept: 60,
  /** The copies one save may name as grown from, at most (server dungeon.ts). With the save's own 8 values, under D1's 100 a statement. */
  saveBaseMax: 64,
  /** A side boss (the golden present's guard) never plays below this Maia rating (Eric: "this boss always run 1800 or higher"). */
  sideMaiaMin: 1800,
  /** How long your pawn takes to walk one tile (ms): a token's move, and a run (`HOLIDAY_DUNGEON.walk` "run"). */
  stepMs: 170,
  runMs: 130,
  /** The "!" over a minion that spots you, then its walk up to you (ms a tile), before the fight's card. */
  spotMs: 650,
  minionStepMs: 260,
  /** The end card says you won the Claus Crate, then this long after (ms), "Santa is now available in Boss Battle" shows over it, once (Dec 21). */
  unlockNoticeMs: 1500,
  /**
   * Back from a minion's fight, the maze opens under black (Eric, Dec 19: "never have random shit flashing between screens"), which
   * fades off over this (ms) once its first frame is drawn.
   */
  coverOutMs: 400,
  /**
   * A one-off event's pop-up in the middle of the screen (a present opened, a piece picked up, a minion beaten, a free roll; Eric, Dec 20:
   * "it should be in the center ... a bit boxier"): how long it shows (ms), its fade in and out included.
   */
  popMs: 2300,
  /**
   * The fight: a solo boss battle against a stand-in boss from the roster until the minions are built (docs/decisions/
   * 2026-12-17-holiday-dungeon-plan.md, section 3), at each minion's Maia rating (the maze gives it).
   */
  standIn: "gingerbread",
  /**
   * The camera, locked (Eric: "Your view is locked closer in this mode, so can't cheat by zoom out"), low and close behind your pawn,
   * looking down the path through the forest (Eric, Dec 18: "it feels like you're actually running through"). The town's camera numbers
   * (town/feel.ts `CamSet`: height, pitch, distance back, focal length as a share of the width, the lens center as a share of the height,
   * the ground's curve and rim): `tall` a phone's (your pawn low on the screen, the path ahead filling it), `wide` a computer's (a wider
   * view), blended by the box's shape as the town's are. The fog ends the view (tiles from the camera's focus: clear to `fogNear`, gone at
   * `fogFar`), so the woods fade into mist and nothing past them shows.
   */
  cam: {
    tall: { h: 7, th: 46, back: 3.6, R: 60, kx: 0.3, fW: 1, cy: 0.6, rim: 12, rimX: 1.2 },
    wide: { h: 5.0, th: 36, back: 5.6, R: 60, kx: 0.3, fW: 0.5, cy: 0.62, rim: 12, rimX: 2 },
  },
  /**
   * Where your pawn stands on the screen, as a share of the box's height from the top (Eric, Dec 19: "you're always like centered ... your
   * focal point always stays the same where your guy moves"): the camera follows it tile by tile, and it stays at this spot, in the
   * middle across, in every box (world.ts `viewOf`). Low, so most of the screen is the way ahead, and clear of the token tray.
   */
  youAt: 0.72,
  fogNear: 5,
  fogFar: 10,
  /**
   * The blizzard on the last stretch (Eric, Dec 19: "a blizzard starts ... more snow, more flurry as you go ... until like your pawn is
   * basically invisible and you can barely see what's happening"). It blows 0 at the minion that opens the stretch and 1 at its end,
   * a row at a time (dungeon-tokens/rules.ts `stormAt`). `flakes`: the snowfall's flakes at full blow (the maze's own snowfall is
   * `calm` of them, and that many show where nothing blows). `fogNear` and `fogFar`: the fog at full blow, drawn in round your pawn
   * (a negative start fogs what stands at the camera's focus, your pawn too). The fog comes on by the blow's square, so the first
   * half of the walk only snows harder. The screen's white veil (0 to 1) has two parts: `veil` of it comes on by the blow's square
   * too, and the rest, up to `veilEnd` at full blow, by its `late`-th power, so it's the last row that goes white: on every row
   * before it the veil stays under 0.65, because the tiles you can move to are the engine's marks, which no fog touches, and they
   * show through the veil alone (the director, Dec 19: "keep the tiles you can move to at least about 35% on every row", so `late`
   * went from 6 to 10; the last row is where the walk stops and no tile is lit). (Dec 19, the
   * director's look at the game: at 0.42 and a fog 3.4 tiles deep the pawn was still plain two rows from the end, and Santa and his
   * workshop showed through it. Now nothing 2.2 tiles off is drawn at full blow, and the veil ends near white.)
   */
  storm: { flakes: 2400, calm: 500, fogNear: -9, fogFar: 2.2, veil: 0.42, veilEnd: 0.85, late: 10 },
  /**
   * Santa's arrival at the end of the last stretch (Eric, Dec 19: "all of a sudden like a little exclamation point ... it starts to
   * spin more ... two different kind of streams of snow getting sucked in ... into both ... of his hands", then "something sort of like
   * dark after he like clears the snow from the screen"). Your walk stops where he sees you, the blizzard at its full blow there. Then:
   * the "!" for `bangMs` (and `bangHoldMs` more, into the next part); the snow drawn into his two hands for `drawMs`, the blizzard
   * easing down to `calm` (0 to 1, the blow left over) while two streams of snow wind into his mittens; he stands there for `holdMs`;
   * and he says his lines, each for `lineMs` (a tap moves on to the next), before his fight starts. `swirl`: a stream's size as a share
   * of the screen's shorter side, and how much bigger (`from`) and smaller (`to`) it is as the drawing in starts and ends. `tall`: how
   * many times a minion's height he stands.
   */
  arrival: { bangMs: 900, bangHoldMs: 350, drawMs: 2600, holdMs: 600, lineMs: 3600, calm: 0.08, swirl: 0.95, from: 1.5, to: 0.4, tall: 2.2 },
  /**
   * The forest stands on every woods tile within this many tiles of a path (either way): rows behind rows, so you never see past them.
   * Deeper trees are hidden by nearer ones or the fog but still cost a phone's GPU to draw, so the forest stops here. (Dec 18: 4 until
   * the maze's fill work; 2 looks the same in every key size and draws 40% fewer triangles. docs/decisions/2026-12-18-maze-fill.md.)
   */
  woods: 2,
  /**
   * Tiles within this many of your pawn (either way) are revealed on the minimap as you walk (its fog of war). 1 since Dec 19 (Eric:
   * "the mini map is also showing me where I haven't been yet"): 4 showed side paths and pickups you never reached.
   */
  reveal: 1,
  /**
   * The roll (Eric, Dec 19: "after each move. You are randomly given only one special piece to choose from ... the math is random from the
   * other pieces, not based on how many you have total"): after every move one of these is lit, by weight, whatever tokens you hold;
   * only it and the pawn can be used. Equal for now; the balance sim tunes them. The king stays free when it comes up.
   */
  roll: { knight: 1, bishop: 1, rook: 1, queen: 1, king: 1 } as Record<"knight" | "bishop" | "rook" | "queen" | "king", number>,
  /** A stuck roll (neither the pawn nor the lit piece can move) is rolled again for free, at most this many times; then the king, who always can. */
  rerollsMax: 40,
  /**
   * A stuck roll (neither the pawn nor the lit piece can be used). "any" rolls again from every piece (above), so with limited tokens a run
   * with no pawn token left walks the free king whenever it likes and tokens stop mattering (the balance sim, Dec 19); "held" lights one of
   * the pieces you hold a token for that can move, by the roll's weights, else the king. "held" goes with the limited `start`.
   */
  stuck: "any" as "any" | "held",
  /**
   * With no tokens left at all: "play" carries on (the stuck roll ends on the free king, so a run can never run out); "over" starts the run
   * over, as a second lost fight does. "over" goes with the limited `start`.
   */
  outOfTokens: "play" as "play" | "over",
} as const;

/**
 * How long the first screen waits for the page's letters (Archivo, `archivo-game.woff2`; main.tsx), in ms. On a stalled download it shows in
 * the device's letters after this, and Archivo takes over when it lands. docs/decisions/2026-12-29-game-lettering.md
 */
export const LETTERS_WAIT_MS = 1500;

/** One piece of Rush: what `UnitDef` holds (packages/chess/src/rush/types.ts), in thousandths of a square and steps of 50 ms. */
export interface RushPieceSettings {
  readonly points: number;
  readonly walk: "straight" | "diagonal" | "hop" | "wander";
  readonly speed: number;
  readonly push: number;
  readonly hp: number;
  readonly hit: number;
  readonly radius: number;
  readonly wind: number;
  readonly cost: number;
}

/**
 * Rush (a working name; Eric, Dec 30-31): wind-up chess pieces sent across one board in real time, first to `target` points. Steps are
 * 50 ms (20 a second), distances thousandths of a square, the bar thousandths of a point. How the pieces beat each other is tested in
 * packages/chess/test/rush.test.ts: change a number here and run it.
 */
export const RUSH = {
  /** Eric, Dec 31, after his first battles: "the games too fast should be like first to 100". It was 21. */
  target: 100,
  /**
   * How fast a battle plays on the screen, in percent of 20 steps a second (Eric, Dec 31: "slow down all the movement of the units a hair like 20%
   * slower without breaking anything"). Everything slows alike, so no piece gets stronger or weaker. The seconds in the rules' files are at 100.
   */
  pace: 80,
  /** The whistle, in steps (10 minutes at this pace: Eric, Dec 31; it was 5): the higher score wins; if tied, the next to cross. */
  endStep: 9600,
  /** The steps levels 2 and 3 start at (1:15 and 3:00 on the clock). */
  levelSteps: [1200, 2880],
  bar: { start: 4000, max: 10000, perStep: 25, crossBack: 300,
    /** How fast it fills at each level, in percent of `perStep` (Eric, Dec 31: "the bar fills too fast"; it was 100, 100 and 150). */
    byLevel: [85, 85, 130],
    /** More of it for the side that's behind, in percent for each point (3 when 21 won; at 1, someone who only taps fast won a third of the time on hard). */
    behind: 0.5,
    /** More of it for each of a side's pieces past the middle and still facing the other side, in percent, for at most `forwardMost` of them (heroes don't count). */
    forward: 0, forwardMost: 5 },
  /** Pieces of a side that can wait for room at once: sent, paid for, and standing in the strip until their home square is clear. */
  waits: 5,
  /** Pieces a side can have on the board. */
  maxUnits: 30,
  /** Where a piece comes in, from its own edge. */
  startY: 400,
  /** The boss cards, upgrades and heroes, put away since the champions took their place (Eric, Dec 31): no side gets any while this is off. */
  cards: { on: false as boolean, hand: 3, max: 5, drawSteps: 240 },
  /** Two pieces pass each other when their middles are this far apart sideways, in percent of both radiuses (along the file they need all of it). */
  lane: 62,
  /** How many pieces of a line push at once, the strongest first. */
  pushers: 2,
  /** What a stopped or frozen piece weighs against a push, in percent of its own push. At 0 anything that pushes moves it. */
  deadWeight: 0,
  /**
   * `wind`: the steps a piece walks before it stops, always enough to cross an empty file with about a fifth to spare for what it meets.
   * `cost`: what sending it takes from the bar.
   */
  pieces: {
    pawn: { points: 1, walk: "straight", speed: 54, push: 38, hp: 86, hit: 1, radius: 380, wind: 185, cost: 1000 },
    passer: { points: 1, walk: "straight", speed: 100, push: 10, hp: 48, hit: 1, radius: 380, wind: 95, cost: 1000 },
    knight: { points: 3, walk: "hop", speed: 60, push: 10, hp: 92, hit: 1, radius: 400, wind: 145, cost: 4000 },
    bishop: { points: 3, walk: "diagonal", speed: 59, push: 18, hp: 95, hit: 2, radius: 390, wind: 164, cost: 2500 },
    rook: { points: 5, walk: "straight", speed: 30, push: 72, hp: 240, hit: 3, radius: 460, wind: 305, cost: 7500 },
    queen: { points: 9, walk: "straight", speed: 30, push: 78, hp: 258, hit: 7, radius: 450, wind: 305, cost: 10000 },
    king: { points: 4, walk: "straight", speed: 50, push: 30, hp: 136, hit: 2, radius: 430, wind: 310, cost: 6000 },
    jester: { points: 2, walk: "wander", speed: 37, push: 10, hp: 92, hit: 1, radius: 390, wind: 255, cost: 2000 },
    clock: { points: 1, walk: "straight", speed: 40, push: 16, hp: 98, hit: 1, radius: 390, wind: 230, cost: 1500 },
    hand: { points: 1, walk: "straight", speed: 62, push: 8, hp: 65, hit: 1, radius: 380, wind: 155, cost: 1000 },
    fork: { points: 2, walk: "straight", speed: 50, push: 16, hp: 110, hit: 1, radius: 380, wind: 215, cost: 3500 },
    broker: { points: 3, walk: "straight", speed: 24, push: 22, hp: 126, hit: 3, radius: 400, wind: 360, cost: 3500 },
    /** The tiny pawn a broker leaves. */
    tiny: { points: 1, walk: "straight", speed: 56, push: 9, hp: 31, hit: 1, radius: 290, wind: 140, cost: 0 },
  } satisfies Record<string, RushPieceSettings>,
  /** A knight goes over the first `hops` pieces in its way at `speed`, coming down right behind each. */
  knight: { hops: 2, speed: 170 },
  /** How many steps a turned piece walks back before it comes on again by itself. No piece is turned twice. */
  turnedFor: 85,
  /** How fast a turned piece walks back, in percent of its speed. */
  turnedSpeed: 40,
  /** A turned queen comes back sooner: after this many steps (2 seconds). */
  queen: { back: 40 },
  /** A bishop pressed against a piece slides off it at this percent of its sideways speed. */
  bishop: { pressed: 0 },
  /** A passed pawn moves over one file every `every` steps (from, to), sideways at `speed`. */
  passer: { every: [35, 80], speed: 60 },
  /** A jester picks a new way every so many steps (from, to), sideways at this percent of its speed. Each piece it turns takes `turnWind` steps of its own wind. */
  jester: { every: [15, 45], sideways: 70, turnWind: 60 },
  /** A king walks for `walk` steps, stomps, and rests for `rest`. The stomp turns the other side's pieces within `reach`. */
  king: { walk: 20, rest: 14, reach: 1450 },
  /** A clock's burst: the other side's pieces within `reach` lose `damage`. */
  clock: { reach: 1600, damage: 80 },
  /** A fork zaps every `every` steps: what it touches and every piece of the same kind and side within `link` of one already zapped. */
  fork: { every: 10, damage: 30, link: 2200 },
  /** A hand gives each friend it touches this share of a full wind, in percent, once. */
  hand: { winds: 100 },
  /** A broker leaves a tiny pawn every `every` steps. */
  broker: { every: 50 },
  /**
   * A hero a card drops: its wind takes it `goes` thousandths of a square, and every `every` steps it strikes the other side's pieces on
   * its file for `damage`. `plain`: one with no build of its own (packages/chess/src/rush/heroes.ts).
   */
  hero: { radius: 500, goes: 5200, every: 80, damage: 20, plain: { points: 5, speed: 26, push: 50, hp: 300, hit: 3 } },
  /**
   * The champions (packages/chess/src/rush/champions/): what they all share. Each one's own numbers are in his own file.
   * `bar`: the champion bar, in thousandths, as the pieces' bar is (`byLevel`: how fast it fills at each level, in percent). `deck` cards are picked, `shown` of them seen, and `out` of a side's can be out at once.
   */
  champs: {
    /** Whether champions are in the battles, and the page for your ten on the start page (on since Dec 31: Eric, "Where are the champion cards?"). Off, a battle is pieces alone. */
    on: true,
    bar: { start: 1000, max: 8000, perStep: 9, byLevel: [100, 130, 170] },
    deck: 10, shown: 5, out: 2,
    /** What each crossing scores on top of the piece's own points, at each level, in a battle with champions: they hold pieces up, and with these few battles to 100 last until the whistle. */
    extraPoints: [0, 3, 6],
    /** His life, by his cost (1 to 8). */
    hp: [55, 72, 88, 104, 118, 132, 148, 165],
    /** What he does to each piece that presses on him, a step, by his cost: attacking him costs pieces. */
    hit: [1, 1, 2, 2, 3, 3, 4, 4],
    /** Half the room he takes, across the files and along them: about his drawing, so whoever fights him stands clear of it. A broad one has his own `wide`. */
    wide: 500, deep: 1000, speed: 32,
    /** How far apart across the files two champions of a side keep, middle to middle, so each is seen whole: as they land and walk, and when one steps in a piece's way. */
    apart: { walks: 2000, meets: 1500 },
    /** Steps he takes to drop in, out of everyone's reach. */
    drop: 12,
    /** He lands at `from`, walks out to `walksTo`, then wanders between `from` and `to` (from his edge; nearer to it, his head and both bars would be off the board), this far to each side of where he came in. He stands around for `pause` steps (from, to). A piece this close to him along the files (`meets`) finds him in its way. */
    walksTo: 2100, wander: { from: 1800, to: 2500, side: 1500 }, pause: [10, 50], meets: 3500,
    /** The ult's bar when he comes in, in percent, and the steps between his starting it and its first part. */
    ultStart: 75, windup: 10,
    /** How long a freeze, a slow or a hold lasts on him, in percent. */
    holds: 50,
  },
  /**
   * The computer. `think`: steps between two decisions. `sees`: steps before it notices a piece you sent. `aim`: steps its arrow takes to
   * the next file. `wrong`: how often (percent) it answers with the wrong piece or a file off. `keep`: the bar it saves for an answer before
   * it attacks. `cards`: how often (percent) it looks at its cards when it decides. `rest`: steps between two attacks of its own, so a first
   * try has time to learn, and `restIdle` while the other side has nothing on the board. `saves`: how often (percent) it saves up for a card of 5 or more once it holds one, attacking with nothing else.
   * `quiet`: steps without a piece or a card before it sends a light one, so the board is never still for long.
   * `care`: what a card must be worth right then to be played, in percent of its cost.
   * `champs`: how often (percent) it goes for its champion when it decides, and `hunts`: the steps between two pieces it sends at a cost 1 champion of the other side's (fewer at a bigger one).
   * `match`: against someone who sends few pieces, it stops attacking once it has spent this percent of what they have lately (0: it never eases off).
   */
  bot: {
    /** See `match`: the steps it looks back over, how many pieces and champions in them are few (16 a minute), and how much less than its share it spends. */
    eases: { lately: 960, few: 16, holds: 1500 },
    easy: { think: 32, sees: 30, aim: 6, wrong: 26, keep: 2000, cards: 15, rest: 700, restIdle: 3000, quiet: 100, saves: 15, care: 110, champs: 25, hunts: 300, match: 80 },
    normal: { think: 18, sees: 20, aim: 3, wrong: 15, keep: 2000, cards: 10, rest: 600, restIdle: 2000, quiet: 102, saves: 20, care: 150, champs: 75, hunts: 120, match: 80 },
    hard: { think: 6, sees: 14, aim: 1, wrong: 2, keep: 1500, cards: 60, rest: 300, restIdle: 180, quiet: 95, saves: 50, care: 160, champs: 100, hunts: 120, match: 0 },
  },
} as const;
