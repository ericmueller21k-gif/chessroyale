import { CROWD_SETTINGS, DEFAULT_SETTINGS, MODE_API_NAMES, XP, castPregameVote, closePregameVote, crowdRankOf, modeRankSettings, mulberry32, newModeRecord, perMoveWindow, placeLadder, pregameVotes, rankView, shuffle, xpGrant, type CrowdEntrant, type ModeRecord, type PerMoveWindow, type Settings } from "@chessroyale/core";
import { MatchRunner, boardSlots, botRoster, type BoardRound, type EngineLike, type HumanPick, type LivePick, type MoveScore, type Opening } from "@chessroyale/chess";
import { SoloLobbyChat } from "../../chat.ts";
import { moveRecordFrom, towerView, type GameView, type Hint, type MoveRecord, type Phase, type Standing, type VoteView } from "../../game.ts";
import { hintsFrom } from "../../hints.ts";
import { seenKey } from "../../hooks.ts";
import { boardView } from "../../solo.ts";
import { sceneGame } from "../../xp.ts";
import type { EndCue } from "../../components/EndScreen.tsx";
import type { TutorialContext } from "../types.ts";
import GAME from "./game.json" with { type: "json" };

/**
 * The 50 v 50 tutorial's match (docs/areas/crowd.md): the game's own rules (MatchRunner) with 99 bots, one game fixed ahead of time and
 * every move's score worked out with it (game.json), so the scores, places and cuts on the screens are what a real match would give. No
 * engine, server, saved game or reward. The rounds the script shows are played on the screens; the ones it skips, at once.
 */
const YOU = "you";
/**
 * The seed: you on White, up from 17th to 5th with the pick before the first cut, a teammate with the streak's fire in 1st, and you in the
 * 1 v 1 at the end (test/tutorial-crowd.test.ts).
 */
const SEED = 753;
const PLAYED = GAME.played.split(" ");
/** The checkmate's move: White's last. */
export const LAST_MOVE = (PLAYED.length + 1) / 2;
/** White's move `n` of the game, as the squares it goes from and to. */
export const whiteMove = (n: number): { from: string; to: string } => {
  const m = PLAYED[(n - 1) * 2]!;
  return { from: m.slice(0, 2), to: m.slice(2, 4) };
};
/** Each vote's count before it closes: the option the script has you pick wins, and some players don't vote. */
const VOTES: readonly (readonly [number, number, number])[] = [
  [17, 52, 20],
  [47, 24, 16],
  [19, 49, 23],
];
/** The share of the team whose pick is the game's move in a round on screen: over the Majority vote's 70%, so it's always played. */
const SHARE = 0.74;
/** How long you've thought on a move as its clock stands, and how long each of your moves took (ms). */
const THOUGHT_MS = 1_500;
const THINK_MS = 6_000;
/** The bots' picks come in over this long once you've picked, or while you watch (ms). */
const PICKS_MS = 2_200;
/** The reveal: the count, the move and your score are all up by then (CrowdReveal's own timeline). */
const REVEAL_MS = 4_200;
/** A pawn's walk on the vote board (Vote.tsx, GLIDE_MS), and the dark board before the game's pieces drop in. */
const WALK_MS = 700;
const DROP_MS = 1_100;
const FAR = 3_600_000;
/** Your pawn's way from the beam onto the vote board, and the others' fade in (crowd.css). */
const ARRIVE_MS = 1_100;
const FADE_MS = 700;
/** The 1 v 1's banner (FightBanner). */
const BANNER_MS = 2_600;
/** The list's rows on their way to their new places (RaceTower). */
const LIST_MS = 900;
/** The cut's screen, until its biggest cut is all shown (CrowdCut). */
const CUT_MS = 6_200;

/** Each position's scored moves, best first. */
const scoresAt = (ply: number): MoveScore[] =>
  GAME.scores[ply]!.split(" ").map((s) => {
    const [, move, n] = /^([a-h]\d[a-h]\d[qrbn]?)(\d+)$/.exec(s)!;
    return { move: move!, expected: Number(n) / 1000 };
  });

/** The match's engine: answers from game.json, whichever position of the game is asked. */
function bakedEngine(plyOf: (fen: string) => number): EngineLike {
  const at = (fen: string) => scoresAt(plyOf(fen));
  return {
    topMoves: async (fen, n) => at(fen).slice(0, n),
    scoreMoves: async (fen, moves) => at(fen).filter((m) => moves.includes(m.move)),
  };
}

/** The usual starting position: the Normal start has no opening moves. */
const LIBRARY: Opening[] = [
  {
    id: "tutorial-start",
    eco: "",
    name: "",
    family: "",
    unusual: false,
    moves: [],
    namedPlies: 0,
    expected: { 0: 0.5 },
  },
];

/** The rank example's players, by the places they finished in: three of Black's, one cut early of White's (test/tutorial-crowd.test.ts). */
const EXAMPLE_PLACES = [2, 16, 27, 91];
export interface ExampleRow {
  player: Standing;
  /** The rank points this game would give or take. */
  points: number;
}

type Shown =
  | { kind: "loading" }
  | { kind: "vote" }
  | { kind: "play"; from: number; until: number }
  | { kind: "picks"; move: string | null }
  | { kind: "watching"; from: number; until: number }
  | { kind: "reveal"; mine: BoardRound; until: number }
  | { kind: "over"; phase: Phase };

export class CrowdDemo implements GameView {
  readonly runner: MatchRunner;
  readonly moves: MoveRecord[] = [];
  readonly scoringMs: number[] = [];
  readonly seen = new Map<string, number>();
  readonly practice = false;
  hint: Hint[] | null = null;
  /** The vote board's pawns aren't there yet: yours is still on its way down from the opening. */
  arriving = true;
  /** A return to a step after the 1 v 1's banner: it isn't shown again over the board. */
  bannerPast = false;
  private shown: Shown = { kind: "loading" };
  private vote: VoteView | null = null;
  private picks: LivePick[] = [];
  private rows: Record<string, { outAtMove: number | null; perMove: number | null }> | null = null;
  /** What only shows: whose pawn walks where and when a pick comes in. Never the match's own dice, so the match is the same in every browser. */
  private readonly look: () => number;
  private readonly lobbyChat: SoloLobbyChat;
  /** The round on the screen's board, as its reveal showed it. */
  private round: BoardRound | null = null;
  /** Moves of the game played so far. */
  private ply = 0;
  /** The list as it stood before your pick, until the script lets it move (`listMoves`). */
  private held: Standing[] | null = null;
  /** The places your pick moved you up. */
  climbed = 0;
  /** The whole list is open: a phone's sheet over the game (a computer has it beside the board all along). */
  listOpen = false;
  /** The end screen's numbers and bars: still until he talks about them. */
  bars: EndCue = "wait";
  /** The rank's example is up, over the end screen. */
  exampleOpen = false;
  /** Four players of this game and what it would do to their ranks (`finish`). */
  rankExample: ExampleRow[] = [];
  /** Every player's points a move at each cut they were in for (keepWindows), for the rank points in the example. */
  readonly windows = new Map<string, PerMoveWindow[]>();
  /** The last cut's: players out, and left on each side. */
  cut = { out: 0, left: 0 };

  constructor(private readonly ctx: TutorialContext, seed = SEED) {
    const rng = mulberry32(seed);
    this.look = mulberry32(seed + 1);
    const settings: Settings = { ...DEFAULT_SETTINGS, ...CROWD_SETTINGS };
    this.runner = new MatchRunner({
      settings,
      rng,
      engines: [bakedEngine(() => this.ply)],
      library: LIBRARY,
      entrants: [{ id: YOU, name: ctx.you.name, isBot: false }, ...botRoster(rng, settings.lobbySize - 1, settings)],
    });
    this.lobbyChat = new SoloLobbyChat(YOU, () => ctx.redraw(), () => undefined, () => null);
    this.lobbyChat.open();
    // (Its timers only: the chat panel stays drawn behind the end card.)
    ctx.onLeave(() => (this.lobbyChat.chat.dispose(), (this.bars = "end")));
    // (The lights come up on the first vote's board, only your own pawn on it: `arriving`.)
    this.openVote(0);
  }

  // ---------------- The votes ----------------

  /** Your pawn from the beam shrinks into its place on the board, and the other 99 come in around it. */
  async arrive(): Promise<void> {
    await this.ctx.pawn.flyTo("your-pawn", ARRIVE_MS);
    this.arriving = false;
    this.ctx.redraw();
    await this.ctx.wait(FADE_MS);
  }

  /** Vote `index` opens, everybody on their own side. */
  openVote(index: number): void {
    const def = pregameVotes(this.settings)[index]!;
    const now = this.ctx.clock.now();
    this.vote = { key: `vote-${index}`, index, id: def.id, count: pregameVotes(this.settings).length, startsAt: now, until: now + FAR, votes: [], result: null };
    this.show({ kind: "vote" });
  }

  /** A vote after the first: every pawn is back on its own side (Vote.tsx fades them in, one after another). */
  pawnsBack(): Promise<void> {
    return this.ctx.wait(FADE_MS);
  }

  /** The others' pawns walk to their zones while the vote waits for yours. */
  othersVote(): void {
    const { index } = this.vote!;
    const now = this.ctx.clock.now();
    const bots = shuffle(this.look, this.bots());
    const options = VOTES[index]!.flatMap((n, option) => Array.from({ length: n }, () => option));
    const votes = options.map((option, i) => ({ playerId: bots[i]!, option, at: now + 700 + this.look() * 4_000, side: this.sideOf(bots[i]!) }));
    this.vote = { ...this.vote!, votes };
    this.ctx.redraw();
  }

  /** Your vote, then the rest of theirs, the count, and those who didn't vote joining the winner. */
  async castAndCount(pick: string): Promise<void> {
    const v = this.vote!;
    const def = pregameVotes(this.settings)[v.index]!;
    const option = def.options.findIndex((o) => o.id === pick);
    const now = this.ctx.clock.now();
    const cast = castPregameVote(v.votes, { playerId: YOU, option, at: now, side: "w" }, false)!;
    // (Nobody waits for the last of them: what's left comes in quickly.)
    let late = 0;
    const votes = cast.map((x) => (x.at > now ? { ...x, at: now + 25 * ++late } : x));
    this.vote = { ...v, votes };
    this.ctx.redraw();
    await this.ctx.wait(25 * late + WALK_MS + 300);
    const at = this.ctx.clock.now();
    const closed = closePregameVote(votes, this.runner.state.players.map((p) => p.id), def, this.look, (playerId, o) => ({ playerId, option: o, at, side: this.sideOf(playerId), joined: true as const }));
    this.runner.patchSettings(def.options[closed.result]!.patch);
    this.vote = { ...v, votes: closed.votes, result: closed.result, until: at };
    this.ctx.redraw();
    await this.ctx.wait(WALK_MS + 500);
  }

  /** The last vote's board clears and the pieces drop in, as before every game. */
  async voteOver(): Promise<void> {
    this.vote = { ...this.vote!, nextAt: this.ctx.clock.now() + DROP_MS };
    this.ctx.redraw();
    await this.ctx.wait(DROP_MS);
    this.lobbyChat.startMatch((id) => this.sideOf(id), []);
  }

  /** The winning option's name, as its card has it. */
  get wonLabel(): string {
    const { index, result } = this.vote!;
    return pregameVotes(this.settings)[index]!.options[result!]!.label;
  }

  // ---------------- The rounds on screen ----------------

  /** The last move's: a 1 v 1, its banner first. */
  async lastTurn(): Promise<void> {
    this.bannerPast = this.ctx.ahead();
    await this.yourTurn(LAST_MOVE, BANNER_MS);
  }

  /**
   * Your turn on move `move`: everything before it is played at once if it hasn't been. What plays as it opens has `ms`, then the clock
   * stands until you pick.
   */
  async yourTurn(move: number, ms = 0): Promise<void> {
    const skipped = (move - 1) * 2 > this.ply;
    await this.playTo((move - 1) * 2);
    this.runner.deal();
    await this.planPicks();
    // (After a skip ahead the board is simply there: the moves skipped aren't played over.)
    const at = boardView(this.runner.boards.get(this.runner.state.boards[0]!)!);
    if (skipped) this.seen.set(seenKey(at), at.ply);
    const open = (from: number) => this.show({ kind: "play", from, until: from + this.runner.allowedMsFor(YOU) });
    if (ms) {
      open(this.ctx.clock.now());
      await this.ctx.wait(ms);
    }
    open(this.ctx.clock.now() - THOUGHT_MS);
    this.ctx.clock.hold();
  }

  async usePower(): Promise<void> {
    this.hint = hintsFrom(this.fen, await this.runner.topMovesFor(this.fen));
    this.ctx.redraw();
  }

  /** You play the game's move; your team's picks come in over the board. */
  async pick(): Promise<void> {
    this.picksFrom(this.ctx.clock.now() + 200);
    this.picks.push({ playerId: YOU, move: this.next, at: this.ctx.clock.now() });
    this.show({ kind: "picks", move: this.next });
    await this.ctx.wait(this.picks.length > 1 ? PICKS_MS + 400 : 500);
  }

  /** Black's turn: you watch their picks come in. */
  async blackPicks(): Promise<void> {
    this.runner.deal();
    await this.planPicks();
    this.picksFrom(this.ctx.clock.now() + 500);
    const from = this.ctx.clock.now();
    this.show({ kind: "watching", from, until: from + 5_000 });
    await this.ctx.wait(900);
  }

  /** The count, the move and the scores, held until the script moves on. With `hold` the list stays as it was, to move while he talks about it. */
  async reveal(hold = false): Promise<void> {
    const list = hold ? this.standings() : null;
    const mine = await this.score(this.hint !== null);
    this.hint = null;
    this.round = mine;
    this.held = list;
    this.show({ kind: "reveal", mine, until: this.ctx.clock.now() + REVEAL_MS });
    await this.ctx.wait(REVEAL_MS);
  }

  /** Opens the whole list, or closes it. */
  openList(open: boolean): void {
    this.listOpen = open;
    this.ctx.redraw();
  }

  /** The list takes in your pick: every row goes to its new place. */
  async listMoves(): Promise<void> {
    const was = this.teamPlace;
    this.held = null;
    this.climbed = was - this.teamPlace;
    this.ctx.redraw();
    await this.ctx.wait(LIST_MS);
  }

  /** The cut due now, on its own screen; done once it's all shown. (Black's move before it is played unseen.) */
  async showCut(): Promise<void> {
    while (!this.runner.stageComplete()) {
      this.runner.deal();
      await this.score();
    }
    const before = this.standings();
    const cutoff = this.cutoff;
    const stage = this.stage;
    this.runner.endGameIfOver();
    this.keepWindows(this.settings.crowdCuts![stage]!.after);
    const end = this.runner.endStage();
    const out = new Set(end.knockedOut.map((p) => p.id));
    this.cut = { out: out.size, left: this.runner.alive().filter((p) => p.colour === "w").length };
    this.show({
      kind: "over",
      phase: {
        kind: "stageBreak",
        stage,
        standings: before,
        knockedOut: before.filter((s) => out.has(s.id)),
        cutoff,
        youOut: out.has(YOU),
        nextBoards: this.runner.state.boards.map((id) => boardView(this.runner.boards.get(id)!)),
        until: this.ctx.clock.now() + FAR,
        moveClock: this.runner.moveClock(),
      },
    });
    await this.ctx.wait(CUT_MS);
  }

  /** Checkmate: the match is over, its places given, and the end screen has an XP and a rank to show that nothing keeps. */
  finish(): void {
    if (this.ctx.ahead()) this.bars = "end";
    this.keepWindows(null);
    if (!this.runner.endGameIfOver()) throw new Error("The tutorial's game isn't over");
    const r = this.runner.crowdResults();
    const placed = { games: 1, ladder: null };
    sceneGame(this, xpGrant(0, [{ label: "Win", xp: XP.win }]), { mode: MODE_API_NAMES.crowd, counted: true, rp: null, rank: rankView(placed, modeRankSettings("crowd")) });
    this.rows = r?.players ?? null;
    this.rankExample = this.workOutExample();
    this.show({
      kind: "over",
      phase: {
        kind: "results",
        placement: this.placement!,
        winner: this.runner.state.players.find((p) => p.placement === 1)?.name ?? "",
        youWon: this.placement === 1,
        gameWinner: this.runner.gameWinner(),
        ...(r ? { podium: r.podium } : {}),
      },
    });
  }

  /** The example's rank points, as the server works them out (crowdRankOf), with everybody a real player whose rank is settled at the same place. */
  private workOutExample(): ExampleRow[] {
    const rules = modeRankSettings("crowd");
    const fresh = newModeRecord("crowd");
    const ladder = placeLadder(fresh.rating, rules);
    const record: ModeRecord = { ...fresh, rd: rules.rating.minRd, games: rules.placements.games, ladder, peak: ladder };
    const all: CrowdEntrant[] = this.runner.state.players.map((p) => ({ id: p.id, record, party: null, place: p.placement!, perMoveAt: this.windows.get(p.id)!, left: false }));
    const rows = this.standings();
    return EXAMPLE_PLACES.map((place) => {
      const player = rows.find((s) => s.placement === place)!;
      return { player, points: crowdRankOf(player.id, record, all, 0)!.change.points! };
    });
  }

  /** The end screen's bars fill (once, from where they waited), or are at their end. Come ahead to (a return), they're at their end. */
  cueBars(bars: EndCue): void {
    this.bars = this.ctx.ahead() || this.bars !== "wait" ? "end" : bars;
    this.ctx.redraw();
  }

  /** Opens the rank's example, or closes it. */
  openExample(open: boolean): void {
    this.exampleOpen = open;
    this.ctx.redraw();
  }

  /** A line in the chat, from a teammate. */
  say(line: string): void {
    const from = this.runner.alive().find((p) => p.isBot && p.colour === "w")!;
    this.lobbyChat.chat.onLine({ n: 1, from: from.id, say: line, to: "team", team: "w", at: this.ctx.clock.now() });
  }

  // ---------------- What the lines say ----------------

  /** How many of your team picked the move played, on the reveal up now. */
  get playedCount(): { n: number; of: number; san: string } {
    const { result, playerIds, fenBefore } = this.round!;
    const you = this.moves.at(-1)!;
    return { n: result.players.filter((p) => p.move === result.playedMove).length, of: playerIds.length, san: you.fen === fenBefore ? you.san : "" };
  }
  /** Your place in your team, a shared one as the scoreboard beside it says it. */
  get teamPlace(): number {
    const { standings } = towerView(this);
    const i = standings.findIndex((s) => s.isYou);
    return standings[i]?.tie ?? i + 1;
  }
  /** The teammates right above and below you on the list. */
  get neighbors(): { above: string; below: string } {
    const { standings } = towerView(this);
    const i = standings.findIndex((s) => s.isYou);
    return { above: standings[i - 1]?.name ?? "", below: standings[i + 1]?.name ?? "" };
  }
  /** The first teammate on the list with the streak's fire (RaceTower lights the same one), and how many strong moves in a row. */
  get onFire(): { name: string; n: number } {
    const s = towerView(this).standings.find((x) => !x.out && !x.isYou && x.streak !== undefined);
    return { name: s?.name ?? "", n: s?.streak ?? 0 };
  }
  /** The other player in the 1 v 1. */
  get rival(): string {
    return this.runner.alive().find((p) => p.id !== YOU)?.name ?? "";
  }
  /** The game's next move, as the piece's square and the square it goes to. */
  get next(): string {
    return PLAYED[this.ply]!;
  }

  // ---------------- The match underneath ----------------

  private get fen(): string {
    return this.runner.boards.get(this.runner.state.boards[0]!)!.fen;
  }
  private bots = () => this.runner.state.players.filter((p) => p.isBot).map((p) => p.id);
  private sideOf = (id: string) => this.runner.player(id).colour ?? "w";
  private team = () => this.standings().filter((s) => !s.out && s.team === "w");

  /** The picking team's bots decide: most of them on the game's move, the rest on their own. */
  private async planPicks(): Promise<void> {
    await this.runner.planBotPicks();
    const ids = [...this.runner.groups.values()].flat();
    const with_ = Math.ceil(ids.length * SHARE) - (ids.includes(YOU) ? 1 : 0);
    const plan = this.runner.plannedPicks().picks;
    const own = plan.filter(([, m]) => m === this.next).length;
    const switched = plan.filter(([, m]) => m !== this.next).slice(0, Math.max(0, with_ - own));
    this.runner.restorePlannedPicks({ picks: switched.map(([id]) => [id, this.next]) });
  }

  private picksFrom(at: number): void {
    this.picks = this.runner.plannedPicks().picks.map(([playerId, move]) => ({ playerId, move, at: at + this.look() * PICKS_MS }));
  }

  /** Scores the round dealt, the game's move played whatever the picks. */
  private async score(powerUp = false): Promise<BoardRound> {
    const mover = !!this.runner.boardOf(YOU);
    // (To the first cut you play the game's own moves, good but not all the best; from there on the best, so you're never cut.)
    const move = this.stage === 0 || this.ply === PLAYED.length - 1 ? this.next : scoresAt(this.ply)[0]!.move;
    const mine = new Map<string, HumanPick>(mover ? [[YOU, { move, thinkMs: THINK_MS, usedPowerUp: powerUp }]] : []);
    const { results, thinkMs, powerUps } = await this.runner.evaluate(mine);
    results[0]!.result.playedMove = this.next;
    const report = this.runner.finishRound(results, thinkMs, powerUps);
    this.ply++;
    const round = report.boards[0]!;
    const record = moveRecordFrom(report.stage, report.round, round, (id) => id === YOU);
    if (record) this.moves.push(record);
    return round;
  }

  /** Plays the game on to `ply`, nothing shown: each cut on its move. */
  private async playTo(ply: number): Promise<void> {
    while (this.ply < ply) {
      this.settle();
      this.runner.deal();
      await this.score();
    }
    this.settle();
    this.picks = [];
  }
  /** Everybody's points a move as this cut finds them (`after` null: at the end), as the match itself keeps only a person's (PlayerState.perMoveAt). */
  private keepWindows(after: number | null): void {
    for (const p of this.runner.alive()) this.windows.set(p.id, [...(this.windows.get(p.id) ?? []), perMoveWindow(p, after, this.settings)]);
  }
  private settle(): void {
    if (!this.ply || !this.runner.stageComplete()) return;
    this.keepWindows(this.settings.crowdCuts![this.stage]!.after);
    this.runner.endStage();
  }

  /** The screen goes on: the match's time runs again (only your own turn holds it, yourTurn). */
  private show(s: Shown): void {
    this.ctx.clock.run();
    this.shown = s;
    this.ctx.redraw();
  }

  // ---------------- What the screens read (GameView) ----------------

  get phase(): Phase {
    const s = this.shown;
    const board = () => boardView(this.runner.boards.get(this.runner.state.boards[0]!)!);
    switch (s.kind) {
      case "loading":
        return s;
      case "vote":
        return { kind: "vote", vote: this.vote! };
      case "play":
        return { kind: "play", board: board(), startsAt: s.from, deadline: s.until, allowedMs: s.until - s.from, clock: this.runner.moveClock() };
      case "picks":
        return { kind: "scoring", board: board(), move: s.move };
      case "watching":
        return { kind: "watching", board: board(), startsAt: s.from, deadline: s.until };
      case "reveal":
        return { kind: "reveal", mine: s.mine, board: this.before(s.mine), until: s.until };
      case "over":
        return s.phase;
    }
  }
  /** The board as it stood before the round just revealed (the reveal plays its move). */
  private before(r: BoardRound) {
    const b = boardView(this.runner.boards.get(r.boardId)!);
    return { ...b, fen: r.fenBefore, ply: b.ply - 1, history: b.history.slice(0, -1), lastMove: b.history.at(-2) ?? null };
  }
  get settings(): Settings {
    return this.runner.settings;
  }
  get playerName(): string {
    return this.ctx.you.name;
  }
  get stage(): number {
    return this.runner.state.stage;
  }
  get roundsPlayed(): number {
    return this.runner.state.round;
  }
  get totalPlayers(): number {
    return this.runner.state.players.length;
  }
  get placement(): number | null {
    return this.runner.player(YOU).placement;
  }
  get lossesByStage(): number[][] {
    return this.runner.player(YOU).lossesByStage;
  }
  get cutoff(): number {
    return this.runner.cutoff();
  }
  get chat() {
    return this.lobbyChat.chat;
  }
  standings(): Standing[] {
    if (this.held) return this.held;
    return this.runner.leaderboard().map((s) => ({ ...s, ...(this.rows?.[s.id] ?? {}), isYou: s.id === YOU }));
  }
  get done(): ReadonlySet<string> {
    const now = this.ctx.clock.now();
    return new Set(this.picks.filter((p) => p.at <= now).map((p) => p.playerId));
  }
  livePicks(): LivePick[] | null {
    return this.shown.kind === "play" ? null : this.picks;
  }
  powerUpsLeft(): number {
    return this.hint ? 0 : this.runner.player(YOU).powerUps;
  }
  async evaluate(fen: string): Promise<number | null> {
    if (this.ply >= PLAYED.length) return 1;
    if (fen !== this.fen) return null;
    const best = scoresAt(this.ply)[0]!.expected;
    return this.ply % 2 ? 1 - best : best;
  }
  nameOf(id: string): string {
    return this.runner.player(id).name;
  }
  isYou(id: string): boolean {
    return id === YOU;
  }
  slots() {
    return boardSlots(this.runner.boards, this.runner.state.boards);
  }
  /** (The end screen shows its rank's row for an online match.) */
  get serverPaced(): boolean {
    return this.shown.kind === "over" && this.shown.phase.kind === "results";
  }

  // (Everything a tap could ask for: the screens are inert, the script plays you.)
  readonly final = null;
  readonly boss = null;
  readonly augmentVote = null;
  readonly kingCalled = false;
  readonly darkNote = null;
  readonly exit = null;
  readonly exitHome = true;
  subscribe = () => () => undefined;
  private readonly nothing = () => undefined;
  usePowerUp = this.nothing;
  submit = this.nothing;
  skipReveal = this.nothing;
  continueFromBreak = this.nothing;
  voteAugment = this.nothing;
  castVote = this.nothing;
  callKing = this.nothing;
  triggerUltimate = this.nothing;
  darkTry = this.nothing;
  lightsTap = this.nothing;
  rushPlace = this.nothing;
  dodgeVote = this.nothing;
  stackTap = this.nothing;
  resign = this.nothing;
}
