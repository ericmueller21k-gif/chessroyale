import { BOT_NAMES } from "@chessroyale/chess";
import {
  NO_INPUTS,
  ROUND_FORMAT,
  STANDARD_START,
  choose,
  createSquadsMatch,
  dutyDeadline,
  halfDuties,
  lockIn,
  placements,
  reportWinner,
  resolveHalf,
  rulesFromVotes,
  squadsVotes,
  visibleChoices,
  type Bracket,
  type Duty,
  type HalfInputs,
  type NetBracketMatch,
  type NetDuty,
  type NetSquadsHalf,
  type NetSquadsLobby,
  type NetSquadsMatch,
  type NetSquadsVote,
  type NetTeamClock,
  type SquadsClientMessage,
  type SquadsMatch,
  type SquadsRound,
  type SquadsRules,
  type SquadsServerMessage,
} from "@chessroyale/chess/squads";
import { SQUADS } from "@chessroyale/core";
import { DEMO_SEED, FINAL_GAME, FINAL_ODD_PICK, PAIRS_PICKS, RELAY_GAMES } from "./games.ts";

/** You in the demo: seat 0 of squad 0. */
export const YOU = "you";
const SIZE = SQUADS.squadSize;
/** A seat's player id: `id(squad, seat)`. */
export const seatId = (squad: number, seat: number) => (squad === 0 && seat === 0 ? YOU : `demo${squad * SIZE + seat}`);

/** The first round's four matches (squad ids), and who wins each: yours, then the squads you meet later. */
const DRAWN: Bracket = [0, 1, 2].map((round) =>
  Array.from({ length: SQUADS.squadCount >> (round + 1) }, (_, index) => ({
    round: round as SquadsRound,
    index,
    squads: round === 0 ? ([2 * index, 2 * index + 1] as const) : ([null, null] as const),
    winner: null,
  })),
);
/** The other matches' results: [round, index, winner, its points, the other squad's]. */
const ELSEWHERE: readonly (readonly [SquadsRound, number, number, number, number])[] = [
  [0, 1, 2, 2, 0],
  [0, 2, 4, 2, 1],
  [0, 3, 6, 2, 0],
  [1, 1, 4, 2, 0],
];
/** The other squads' team clocks through round 1 (seconds under the full bank), by squad id: a normal spread. */
const SPENT = [0, 0, 41, 58, 23, 74, 36, 90] as const;

/** How long a teammate or the other squad thinks about a move (ms): 2.6 to 6.2 s, the same every time. */
const thinkMs = (turn: number, squad: number, seat: number) => 2600 + ((turn * 7 + squad * 3 + seat * 5) % 5) * 900;
/** The longest your own move counts for: the lesson may hold you as long as you like, and it's never a miss. */
const YOUR_MOST_MS = 4000;
/** A match's card (its format and the squads) holds until the demo starts the match: this far off, by its clock. */
const BREAK_MS = 5000;
/** A match's last move stays on the screen until the demo ends the match, however long the lesson holds on it. */
const HOLD_MS = 3_600_000;

interface Live {
  m: SquadsMatch;
  state: NetSquadsMatch["state"];
  startsAt: number | null;
  seq: number;
  half: { startedAt: number; inputs: HalfInputs; at: Record<string, number> } | null;
}

/**
 * A Squads lobby's server, on this device, for the tutorial: the real rules (`@chessroyale/chess/squads`) with every pick but yours
 * scripted (games.ts), told to the app's own client in the real protocol, so the real screens draw it. Nothing leaves the device.
 *
 * It does nothing on its own clock: the tutorial's steps call its actions one by one (demo.ts). `quiet` runs actions without telling
 * the client, to skip ahead; `sync` then tells it everything at once.
 */
export class DemoServer {
  phase: NetSquadsLobby["phase"] = "filled";
  private bracket: Bracket = DRAWN;
  private points = new Map<string, [number, number]>();
  private banks: number[] = SPENT.map(() => 0);
  private vote: NetSquadsVote | null = null;
  private readonly votes = squadsVotes();
  private readonly results: Partial<Record<"mode" | "start" | "clock", number>> = {};
  private rules: SquadsRules | null = null;
  live: Live | null = null;
  private quietly = false;

  constructor(
    private readonly tell: (msg: SquadsServerMessage) => void,
    readonly now: () => number = Date.now,
  ) {}

  private out(msg: DistributiveOmit<SquadsServerMessage, "now">) {
    if (!this.quietly) this.tell({ ...msg, now: this.now() } as SquadsServerMessage);
  }

  /** Runs `actions` without telling the client (then `sync`). */
  quiet(actions: () => void) {
    this.quietly = true;
    try {
      actions();
    } finally {
      this.quietly = false;
    }
  }

  /** Everything again, as a client that comes back is told. */
  sync() {
    this.tellLobby();
    if (this.vote) this.out({ t: "vote", vote: this.vote });
    if (this.live) this.tellMatch();
    if (this.rules) this.tellClocks();
  }

  // ---------------- What you send ----------------

  /** Your vote, pick or lock. Only the scripted one is taken; the rest of the protocol means nothing here. */
  receive(msg: SquadsClientMessage) {
    if (msg.t === "vote" && this.vote && msg.key === this.vote.key && this.vote.result === null) this.castVote(YOU, msg.option);
    const lm = this.live;
    if (!lm?.half) return;
    if (msg.t === "choose" && msg.seq === lm.seq) {
      const d = this.dutyOf(YOU);
      if (!d || msg.move !== this.scripted(d, YOU)) this.out({ t: "choiceNo", key: lm.m.key, seq: lm.seq, move: msg.move, reason: "stale" });
      else this.pick(YOU, msg.move);
    }
    if (msg.t === "lock" && msg.seq === lm.seq) this.lock(YOU);
  }

  // ---------------- The votes ----------------

  /** Opens the `index`-th vote (Mode, Start, Clock): nobody has voted yet. */
  openVote(index: number) {
    const def = this.votes[index]!;
    const now = this.now();
    this.phase = "vote";
    this.vote = { key: `demo-${def.id}`, id: def.id, index, count: this.votes.length, startsAt: now, until: now + SQUADS.voteSeconds * 1000, votes: [], result: null };
    this.tellLobby();
    this.out({ t: "vote", vote: this.vote });
  }

  private castVote(playerId: string, option: number, at = this.now()) {
    const v = this.vote!;
    if (this.votes[v.index]!.options[option]?.disabled) return;
    const squad = this.squadOf(playerId);
    this.vote = { ...v, votes: [...v.votes.filter((x) => x.playerId !== playerId), { playerId, option, at, squad }] };
    this.out({ t: "voteCast", key: v.key, playerId, option, at, squad });
  }

  /** The option the lesson lights: the vote's own default (Classic, Normal, Blitz). */
  voteOption(index: number): number {
    return this.votes[index]!.defaultOption;
  }

  /** Everyone else votes, over the next `ms`: most with you, a few elsewhere where the vote has other options. */
  othersVote(ms: number) {
    const v = this.vote!;
    const def = this.votes[v.index]!;
    const open = def.options.flatMap((o, i) => (o.disabled ? [] : [i]));
    const others = open.filter((i) => i !== def.defaultOption);
    const ids = this.players().map((p) => p.id).filter((id) => id !== YOU);
    ids.forEach((id, i) => this.castVote(id, others.length && i % 4 === 3 ? others[(i >> 2) % others.length]! : def.defaultOption, this.now() + Math.round((ms * (i + 1)) / ids.length)));
  }

  /** The open vote is counted: its winner shows. */
  closeVote() {
    const v = this.vote!;
    const def = this.votes[v.index]!;
    this.results[def.id as "mode" | "start" | "clock"] = def.defaultOption;
    const now = this.now();
    this.vote = { ...v, until: Math.min(v.until, now), result: def.defaultOption };
    this.out({ t: "vote", vote: this.vote });
  }

  /** What comes after the vote begins in `ms` (until then its result stays, with no countdown): the pawns go, the pieces drop. */
  leaveVote(ms: number) {
    this.vote = { ...this.vote!, nextAt: this.now() + ms };
    this.out({ t: "vote", vote: this.vote });
  }

  /** The votes are over: the bracket, and every squad's clock full. */
  drawBracket() {
    this.vote = null;
    this.rules = rulesFromVotes(this.results);
    this.banks = SPENT.map(() => this.rules!.clock.bankSeconds * 1000);
    this.phase = "bracket";
    this.tellLobby();
    this.tellClocks();
  }

  // ---------------- The matches ----------------

  /** Your squad's match of a round, on its opening card. */
  openMatch(round: SquadsRound) {
    const { clock } = this.rules!;
    const bm = this.bracket[round]![0]!;
    const topUp = round > 0 ? clock.topUpSeconds * 1000 : 0;
    const format = ROUND_FORMAT[round];
    const boards = SQUADS.boards[format];
    this.banks = this.banks.map((b) => b + topUp);
    this.live = {
      m: createSquadsMatch({
        key: `r${round}m0`,
        seed: DEMO_SEED,
        round,
        format,
        sides: [this.lineup(bm.squads[0]!), this.lineup(bm.squads[1]!)],
        starts: Array.from({ length: boards }, () => STANDARD_START),
        whites: Array.from({ length: boards }, (_, k) => (k % 2) as 0 | 1),
        banksMs: [this.banks[bm.squads[0]!]!, this.banks[bm.squads[1]!]!],
        delayMs: clock.delaySeconds * 1000,
        incrementMs: clock.incrementSeconds * 1000,
        capMs: clock.capSeconds * 1000,
        blockBanks: [0, 0],
        mode: "classic",
      }),
      state: "break",
      startsAt: this.now() + BREAK_MS,
      seq: -1,
      half: null,
    };
    this.tellLobby();
    this.tellMatch();
    this.tellClocks();
  }

  /** The next half begins: its boards, its players, their time. */
  startHalf() {
    const lm = this.live!;
    if (lm.m.result) throw new Error("The demo's match is over");
    const first = lm.seq < 0;
    lm.half = { startedAt: this.now(), inputs: NO_INPUTS, at: {} };
    lm.state = "half";
    lm.startsAt = null;
    lm.seq++;
    if (first) {
      this.tellLobby();
      this.tellMatch();
    } else this.out({ t: "turn", key: lm.m.key, current: this.netHalf()!, banks: [lm.m.banks[0], lm.m.banks[1]] });
    this.tellClocks();
  }

  private dutyOf(id: string): Duty | null {
    return halfDuties(this.live!.m).duties.find((d) => d.players.includes(id)) ?? null;
  }

  /** The move the script gives a player this half. */
  private scripted(d: Duty, id: string): string {
    const m = this.live!.m;
    const ply = m.boards[d.board]!.moves.length;
    const at = d.players.indexOf(id);
    if (m.format === "relay") return RELAY_GAMES[d.board]![ply]!;
    if (m.format === "pairs") return PAIRS_PICKS[d.board]![ply]![at]!;
    return ply === FINAL_GAME.length - 1 && at === 2 ? FINAL_ODD_PICK : FINAL_GAME[ply]!;
  }

  /** Your scripted move this half, or null when you have none: what the lesson lights. */
  yourMove(): string | null {
    const d = this.live?.half ? this.dutyOf(YOU) : null;
    return d ? this.scripted(d, YOU) : null;
  }

  private pick(id: string, move: string) {
    const lm = this.live!;
    const r = choose(lm.m, lm.half!.inputs, id, move);
    if ("error" in r) throw new Error(`The demo's ${move} by ${id}: ${r.error}`);
    lm.half!.inputs = r.inputs;
    this.time(id);
    this.tellChoices();
  }

  private lock(id: string) {
    const lm = this.live!;
    lm.half!.inputs = lockIn(lm.half!.inputs, id);
    this.time(id);
    this.tellChoices();
  }

  /** When a player's move was made, by the match's clock. */
  private time(id: string) {
    const lm = this.live!;
    const squad = this.squadOf(id);
    const d = this.dutyOf(id)!;
    const ms = id === YOU ? Math.min(YOUR_MOST_MS, this.now() - lm.half!.startedAt) : thinkMs(lm.m.turn, squad, Number(id.slice(4)) % SIZE);
    lm.half!.at[id] = Math.min(ms, dutyDeadline(lm.half!.inputs, d));
  }

  /** Your teammates on your board pick (and lock in), so you see their picks before yours. */
  partnersPick() {
    for (const id of this.dutyOf(YOU)?.players ?? []) if (id !== YOU) this.play(id);
  }

  private play(id: string) {
    this.pick(id, this.scripted(this.dutyOf(id)!, id));
    this.lock(id);
  }

  /** The half ends: whoever hasn't moved does (you too, when skipping ahead), and the rules play it. */
  endHalf() {
    const lm = this.live!;
    for (const d of halfDuties(lm.m).duties) for (const id of d.players) if (!lm.half!.inputs.locked[id]) this.play(id);
    const o = resolveHalf(lm.m, lm.half!.inputs, lm.half!.at);
    if (o.missed.length) throw new Error("The demo missed a move");
    const seq = lm.seq;
    const show = lm.m.format === "relay" ? SQUADS.moveShowSeconds : lm.m.format === "pairs" ? SQUADS.pairRevealSeconds : SQUADS.finalRevealSeconds;
    lm.m = o.match;
    lm.half = null;
    lm.state = "show";
    lm.startsAt = this.now() + (lm.m.result ? HOLD_MS : show * 1000);
    lm.m.sides.forEach((s, side) => (this.banks[s.squadId] = lm.m.banks[side as 0 | 1]));
    this.out({ t: "half", key: lm.m.key, seq, events: o.events, acted: o.acted, missed: o.missed, replaced: [], match: this.netMatch(false) });
    this.tellClocks();
  }

  /** Halves played to the end, up to a turn's White or Black half (which then begins). */
  playTo(turn: number, half: "w" | "b") {
    const lm = this.live!;
    if (!lm.half) this.startHalf();
    while (!(lm.m.turn === turn && lm.m.half === half)) {
      this.endHalf();
      if (lm.m.result) throw new Error(`The demo's match ended before turn ${turn}`);
      this.startHalf();
    }
  }

  /** Your match is over: its winner goes on, and the round's other matches end too (`others`), so the next round is drawn. */
  endMatch(result: { winner: number; points: [number, number] } | null = null) {
    const lm = this.live!;
    const r = lm.m.result;
    const winner = result?.winner ?? lm.m.sides[r!.winner!].squadId;
    lm.state = "over";
    lm.startsAt = null;
    this.score(lm.m.round, 0, winner, result?.points ?? [r!.points[0], r!.points[1]]);
    for (const [round, index, won, high, low] of ELSEWHERE) {
      if (round !== lm.m.round) continue;
      const first = this.bracket[round]![index]!.squads[0] === won;
      this.score(round, index, won, first ? [high, low] : [low, high]);
    }
    if (lm.m.round === 0) this.banks = this.banks.map((b, id) => b - SPENT[id]! * 1000);
    this.tellLobby();
    if (!result) this.tellMatch();
    this.tellClocks();
  }

  private score(round: SquadsRound, index: number, winner: number, points: [number, number]) {
    this.bracket = reportWinner(this.bracket, round, index, winner);
    this.points.set(`r${round}m${index}`, points);
  }

  // ---------------- What the client is told ----------------

  private squadOf(id: string): number {
    return id === YOU ? 0 : Math.floor(Number(id.slice(4)) / SIZE);
  }

  private lineup(squadId: number) {
    return { squadId, seats: Array.from({ length: SIZE }, (_, seat) => seatId(squadId, seat)) };
  }

  /** Everyone in the lobby: you, and a bot in every other seat (their names from the bots' list, in order). */
  players(): NetSquadsLobby["players"] {
    return Array.from({ length: SQUADS.squadCount * SIZE }, (_, i) => {
      const id = seatId(Math.floor(i / SIZE), i % SIZE);
      const you = id === YOU;
      return { id, name: you ? "You" : BOT_NAMES[i - 1]!, isBot: !you, connected: you, partyId: you ? YOU : null, botPlays: !you, misses: 0 };
    });
  }

  private tellLobby() {
    const placed = placements(this.bracket);
    const lobby: NetSquadsLobby = {
      code: "DEMO",
      phase: this.phase,
      players: this.players(),
      seats: SQUADS.squadCount * SIZE,
      fillAt: null,
      filledAt: this.now(),
      squads: Array.from({ length: SQUADS.squadCount }, (_, id) => ({ id, seats: this.lineup(id).seats, placement: placed.get(id) ?? null })),
      bracket: this.rules ? this.netBracket() : [],
      rules: this.rules,
      clocks: this.rules ? this.netClocks() : [],
      wallets: [],
    };
    this.out({ t: "lobby", lobby });
  }

  private netBracket(): NetBracketMatch[] {
    const lm = this.live;
    return this.bracket.flatMap((ms) =>
      ms.map((bm): NetBracketMatch => {
        const key = `r${bm.round}m${bm.index}`;
        const points = this.points.get(key);
        const yours = lm?.m.key === key;
        const ready = bm.squads.every((s) => s !== null);
        const state: NetBracketMatch["state"] = bm.winner !== null ? "over" : !ready ? "waiting" : (yours && lm!.state === "break") || (!yours && lm && lm.m.round < bm.round) ? "break" : "playing";
        return {
          key,
          round: bm.round,
          index: bm.index,
          format: ROUND_FORMAT[bm.round],
          squads: [bm.squads[0], bm.squads[1]],
          winner: bm.winner,
          state,
          ...(state === "break" ? { startsAt: this.now() + BREAK_MS } : {}),
          ...(points ? { points, how: points[0] + points[1] === SQUADS.boards[ROUND_FORMAT[bm.round]] ? ("boards" as const) : ("clinch" as const) } : {}),
        };
      }),
    );
  }

  private netClocks(): NetTeamClock[] {
    const lm = this.live;
    return this.banks.map((bankMs, squadId) => {
      const playing = !!lm && lm.state !== "over" && lm.m.sides.some((s) => s.squadId === squadId);
      return { squadId, bankMs, suddenDeath: false, key: playing ? lm!.m.key : null, since: playing && lm!.half ? lm!.half.startedAt : null };
    });
  }

  private tellClocks() {
    this.out({ t: "clocks", clocks: this.netClocks() });
  }

  private tellChoices() {
    const lm = this.live!;
    const inputs = lm.half!.inputs;
    this.out({ t: "choices", key: lm.m.key, seq: lm.seq, visible: visibleChoices(lm.m, inputs, 0), locked: Object.keys(inputs.locked).filter((id) => inputs.locked[id]) });
  }

  private tellMatch() {
    const lm = this.live!;
    const inputs = lm.half?.inputs ?? NO_INPUTS;
    this.out({
      t: "match",
      match: this.netMatch(true),
      visible: lm.half ? visibleChoices(lm.m, inputs, 0) : {},
      locked: Object.keys(inputs.locked).filter((id) => inputs.locked[id]),
      placed: [],
      assisting: [],
    });
  }

  private netHalf(): NetSquadsHalf | null {
    const { m, half, seq } = this.live!;
    if (!half) return null;
    const net = (d: Duty): NetDuty => ({ board: d.board, side: d.side, role: d.role, players: [...d.players], deadline: half.startedAt + dutyDeadline(half.inputs, d), freeMs: d.freeMs, replay: [...d.replay] });
    const { duties, scouts, forced } = halfDuties(m);
    return { seq, turn: m.turn, half: m.half, startedAt: half.startedAt, duties: duties.map(net), scouts: scouts.map(net), forced, chips: [] };
  }

  /** The match as the server's `netMatch` says it (squads-lobby.ts). */
  private netMatch(withMoves: boolean): NetSquadsMatch {
    const { m, state, startsAt } = this.live!;
    return {
      key: m.key,
      round: m.round,
      index: 0,
      format: m.format,
      armageddon: false,
      sides: [
        { squadId: m.sides[0].squadId, seats: [...m.sides[0].seats] },
        { squadId: m.sides[1].squadId, seats: [...m.sides[1].seats] },
      ],
      boards: m.boards.map((b) => ({
        id: b.id,
        startFen: b.start.fen,
        openingId: b.start.openingId,
        fen: b.fen,
        ...(withMoves ? { moves: [...b.moves] } : {}),
        ply: b.moves.length,
        lastMove: b.moves.at(-1) ?? null,
        white: b.white,
        result: b.result,
      })),
      turn: m.turn,
      half: m.half,
      banks: [m.banks[0], m.banks[1]],
      delayMs: m.delayMs,
      incrementMs: m.incrementMs,
      capMs: m.capMs,
      tokens: m.tokens ? [m.tokens[0], m.tokens[1]] : null,
      blockBanks: [0, 0],
      blocks: [],
      tokenLog: m.tokenLog.map((u) => ({ ...u })),
      mode: m.mode,
      kit: null,
      stockfish: [0, 0],
      shields: [0, 0],
      chips: [0, 0],
      assists: [],
      coins: [0, 0],
      state,
      startsAt,
      current: this.netHalf(),
      result: m.result,
    };
  }
}

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
