/**
 * The Hidden Boss's phase 2 on the lobby server (Eric, Nov 13: "it plays through till the end";
 * docs/decisions/2026-11-13-recluse-online-phase2.md). His adult form beaten online (his room's fight from the town, or the Crowd's
 * boss final), his fall holds the board, then the cutscene's hold (RECLUSE_CUTSCENE.holdMs, `recluseCutscene`), then his phase change
 * for everyone from one start (`phase2`'s `at`), the boards counting down, and the four boards played at once until each is decided
 * (the rules: packages/chess/src/bosses/recluse-phase2.ts, the same as solo's). The server runs every board and clock:
 * - each person plays their own board (`phase2Move`, checked here: theirs, their move, legal);
 * - his moves come from the engine server alone (every legal move scored at his strength's nodes, `search`: he plays the best or one
 *   within his strength's window, RECLUSE_ONLINE.strength; a mate in one always), never a player's device and never a quick move (Eric, Nov 13: "we can't have him breaking"; docs/decisions/2026-11-13-recluse-server-
 *   only.md). The engine server's queue holds his moves: the bots' go to a device first, fair play's to its own instance (the review
 *   of #683, M1). A search that comes back empty is tried again (`retry`: RECLUSE_ONLINE.retryMs, doubling); never while an earlier
 *   try could still be running (a try takes at most RECLUSE_ONLINE.searchMs; one lost on the way: at once once the lobby knows it no
 *   longer waits for it (`searching`: its object restarted, a deploy), else past it, SERVER_LOST_MS). His move
 *   not in after RECLUSE_ONLINE.pauseMs: every board's clock pauses ("He's thinking…": `paused`), nothing is played, and the clocks
 *   run on from where they stood once it's in (`hold`). Not in after RECLUSE_ONLINE.serverWaitMs: the fight ends with no result
 *   (`noResult`: nothing counts for or against its board players; phase 2's fair-play moves dropped; everyone else's result stands).
 *   With no engine server set up at all (local runs, the e2e suite, staging: no `search`), his move is the server's quick move and
 *   phase 2's result unvouched (`unvouched`: it pays as a solo game);
 * - the bots' moves come from the host's device first (`phase2Ask`, at a bot's strength, so the engine server's queue stays his), the
 *   engine server where no device answers in RECLUSE_ONLINE.askMs or there's no host (one near the best), the server's own quick
 *   move where that can't either (never a stall); a bot's never unvouches anything. The host's device chooses them, checked only for
 *   legality, as phase 1's bot picks are: a modified host could play them strong (his room's fight) or throw them (a Crowd final's
 *   host watching), and that's accepted (the director's call on the delta review of #683, m3; docs/decisions/2026-11-13-recluse-
 *   phase1-pause.md). The host gone, or back: its open asks go to the host now (`resend`);
 * - fair play: each person's move is scored on fair play's own instance of the engine server (`fair`: never in his queue; when it
 *   answers) and kept as a FairMove (no crowd: each board is its player's alone);
 * - someone who leaves (resigns, or gone longer than LEAVING.awayMs) hands their board to a bot, which plays it on;
 * - the admins' "Win this form" (his room's fight): the team's next move (a person's or a bot's, any board) wins every board still on.
 * Every board decided: his reaction holds the boards (RECLUSE_PHASE2.endMs), then the results (all four won beats him).
 * His phase 1 moves (child and man) stay the devices' (BOSS_CHECK); one no device answered in its window goes to the engine server
 * too (lobby.ts bossTimeout, Recluse1Ask: at his strength, never a random move; never in, no result for those fighting him).
 */
import { FAIRPLAY, RECLUSE_CUTSCENE, RECLUSE_ONLINE, RECLUSE_PHASE2, cpFromExpected } from "@chessroyale/core";
import { type FairMove } from "@chessroyale/anticheat";
import {
  isChess960Fen,
  legalMoves,
  matingMoves,
  matingMoves960,
  phase2Clock,
  phase2Move,
  phase2NextDue,
  phase2Numbers,
  phase2Outcome,
  phase2Slash,
  phase2ToMove,
  phase2WinAll,
  startPhase2,
  type BossMoveKind,
  type MoveScore,
  type NetPhase2,
  type Phase2Board,
  type Phase2Judged,
  type Phase2State,
} from "@chessroyale/chess";
import type { LobbyRecord, Outgoing, Timer } from "../lobby.ts";

/** A move being worked out for a board: his (the engine server's alone), or a bot's (the host's device, else the engine server); its answer once in. */
interface Work {
  id: string;
  fen: string;
  who: "boss" | "bot";
  via: "server" | "device";
  /** When it was asked where it is now (the engine server, or the device; asked again of a new host or a reloaded one: `resend`). */
  at: number;
  device?: string;
  move?: string;
  /** His: when his move was first asked (the pause and the no-result count from it), his tries so far, the latest try's search id. */
  since?: number;
  tries?: number;
  ask?: string;
  /** His: a try came back empty: the next is due then (RECLUSE_ONLINE.retryMs, doubling). */
  retryAt?: number;
  /** A bot's: the think it rolled is the slow one (RECLUSE_PHASE2.botSlowChance): its heart is cut as that think ends (`botAt`). */
  slow?: true;
}

/**
 * A search phase 2 asks of the engine server (Phase2Lobby.search): every legal move of `fen` scored. `boss`: his move (his own row of
 * the server's day, never refused), `again`: a try again at a position already counted (counted once: the review of #683, m2);
 * `fair`: a person's move's fair-play numbers (fair play's own instance of the engine server, never his queue: M1). Neither: a bot's
 * move no device played.
 */
export interface Phase2SearchRequest {
  id: string;
  fen: string;
  boss?: true;
  again?: true;
  fair?: true;
  /** His phase 2 move: the engine server's nodes per group at his strength (hisStrength). Missing: RECLUSE_ONLINE.groupNodes. */
  nodes?: number;
  /** His phase 2 move: its board (for the log line of each search's time). */
  board?: number;
}

/**
 * His phase 1 move (the child's or the man's) that no device answered (lobby.ts bossTimeout), asked of the engine server instead of
 * the random move it was (Eric, Nov 13, option 1: "Keep Maia on the devices, but replace the random-move fallback with the same pause
 * plus a server move"; docs/decisions/2026-11-13-recluse-phase1-pause.md). Kept with the lobby (LobbyRecord.recluse1) for the boss turn
 * `key`: the position, how the turn plays (`kind`, as it was drawn) and his strength now (`elo`: the child's Maia rating's Stockfish
 * stand-in, levelForMaia, or the man's fixed level: the runner's bossEloNow); when it was first asked (`since`: no result counts from
 * it), this try's start, number and search id; the next try's time once one came back empty (`retryAt`). Tried again as phase 2's are
 * (retryDelay; one lost on the way past SERVER_LOST_MS). No answer in RECLUSE_ONLINE.serverWaitMs: the fight ends with no result,
 * `none` the people fighting him then (nothing counts for or against them; everyone else's result stands).
 */
export interface Recluse1Ask {
  key: string;
  fen: string;
  kind: BossMoveKind;
  elo: number;
  since: number;
  at: number;
  tries: number;
  ask: string;
  retryAt?: number;
  none?: string[];
}

/** A person's move waiting for the engine server's numbers (fair play). */
interface FairAsk {
  player: string;
  ply: number;
  fen: string;
  move: string;
  thinkMs: number;
  away: number;
  last: string | null;
}

/** Phase 2 as the lobby keeps it (LobbyRecord.recluse2): plain data, stored with the lobby. */
export interface Recluse2Record {
  key: string;
  /** His fall ends and the cutscene's hold begins (`cutAt`); his phase change for everyone (`at`); the clocks (`clocksAt`). */
  cutAt: number;
  at: number;
  clocksAt: number;
  /** Phase 1's last position. */
  from: string;
  state: Phase2State;
  /** Every player's name (people and bots), by id. */
  names: Record<string, string>;
  /** The cutscene and the phase change have been told (at `cutAt`). */
  told?: true;
  /** The engine server woken again as his phase change begins (`at`), so it's up as the clocks start, whatever the cutscene's length. */
  warmed?: true;
  /** The clocks have started (at `clocksAt`). */
  playing?: true;
  /** Work per board (by board id). */
  work: Record<string, Work>;
  /** A bot's move is played no sooner than this (its thinking), by board id. */
  botAt: Record<string, number>;
  /** People's moves waiting for their fair-play numbers, by search id. */
  fair: Record<string, FairAsk>;
  winNext?: true;
  done?: NonNullable<NetPhase2["done"]>;
  /**
   * Every board's clock paused since then: his move is late (RECLUSE_ONLINE.pauseMs). Nothing is played meanwhile; once it's in, every
   * running clock goes on from where it stood (`hold`).
   */
  paused?: number;
  /** Each player's fair-play moves before phase 2 (how many): a fight with no result keeps those only. */
  fairFrom?: Record<string, number>;
  /**
   * A move of his was the server's quick move: there's no engine server set up here (local runs, the e2e suite, staging). Phase 2's
   * result isn't vouched for (the first reason): its players' results (everyone who played a board: `names`) pay as a solo game's
   * and aren't ranked (phase2Unvouched); the rest of the match (phase 1, its fair play, a Crowd final's watchers) stands.
   */
  unvouched?: string;
  seq: number;
}

/** What phase 2 uses of its lobby (LobbyCore hands it over: its `phase2Lobby`). */
export interface Phase2Lobby {
  readonly r: LobbyRecord;
  now(): number;
  rng(): number;
  /** To everyone, remembered (a reconnect is sent it again). */
  broadcast(msg: Outgoing): void;
  send(id: string, msg: Outgoing, remember?: boolean): void;
  setTimer(kind: Timer, at: number): void;
  /** The device asked when the engine server can't answer (the host), or null. */
  host(): string | null;
  /** A person in the match, not practicing: their moves count for fair play. */
  fairPlayer(id: string): boolean;
  /** A person in the match (else a bot plays the board). */
  person(id: string): boolean;
  /** Someone in the match but `except` is here (connected, or gone less than LEAVING.awayMs): if not, the match ends this event. */
  anyoneHere(except: string): boolean;
  /**
   * The engine server: every legal move of `fen` scored, answered through `searched` (null: it couldn't); Phase2SearchRequest says
   * whose. Missing: no engine server set up here (local runs, the e2e suite, staging).
   */
  search?(req: Phase2SearchRequest): void;
  /** Wakes the engine server (phase 2 is coming: his fall and phase change are its time to boot). Missing: none here. */
  warm?(): void;
  /**
   * Whether the lobby is still waiting for that search's answer (asked, not yet answered, here): false once its answer was handled, and
   * for every search asked before the lobby's object restarted (a deploy: its waiting went with it). Missing: unknown (a try is then
   * lost only past SERVER_LOST_MS).
   */
  searching?(id: string): boolean;
  /** Phase 2 ended with no result (his move never came): counted for the health view. Missing: not counted. */
  noResult?(): void;
  /** Every board decided and shown: the results. */
  finish(): void;
}

const boardOf = (p: Recluse2Record, id: number | string): Phase2Board | undefined => p.state.boards.find((b) => b.id === Number(id));

/**
 * Whose moves the server's clock judges: people's. A bot's move comes late for reasons that aren't its think (the host's engine missing
 * RECLUSE_ONLINE.askMs, the engine server after it), so its heart is cut only by the slow think it rolled, as that think ends
 * (`cutSlowBots`): the review of #744, M1.
 */
const people = (lobby: Phase2Lobby): Phase2Judged => (id) => lobby.person(id);

/**
 * A fight stored by an older server (a deploy mid-fight, before Nov 16's hearts: its boards have no `hearts`, `slashed` or `slashAt`):
 * every board's hearts full and nothing cut, so it shows its 8 and a slow move cuts one, never NaN (which lost the board on its first
 * slow move: the review of #744, M2). Run as the lobby is loaded (LobbyCore), before anything reads it.
 */
export function upgrade(p: Recluse2Record) {
  for (const b of p.state.boards as Partial<Phase2Board>[]) {
    b.hearts ??= RECLUSE_PHASE2.hearts;
    b.slashed ??= false;
    b.slashAt ??= null;
  }
}

/**
 * His phase 2 follows his fall: everything timed from now, once (the fall `fallMs`, the cutscene's hold, his phase change, the
 * countdown), the boards set from the battle's seed (`players` in board order: one each). Told to everyone as the fall ends (`step`).
 */
export function begin(lobby: Phase2Lobby, o: { players: readonly { id: string; name: string }[]; from: string; seed: number; win?: boolean; fallMs?: number; holdMs?: number }): Recluse2Record {
  const now = lobby.now();
  const cutAt = now + (o.fallMs ?? RECLUSE_PHASE2.change.fallMs);
  // (`holdMs`: a test server's shorter hold, Settings.cutsceneHoldMs; the scene plays sped up to fit it.)
  const at = cutAt + (o.holdMs ?? RECLUSE_CUTSCENE.holdMs);
  const clocksAt = at + RECLUSE_ONLINE.changeMs + RECLUSE_PHASE2.change.countdownSeconds * 1000;
  const players = o.players.slice(0, RECLUSE_PHASE2.boards);
  const p: Recluse2Record = {
    key: `p2-${++lobby.r.counter}`,
    cutAt,
    at,
    clocksAt,
    from: o.from,
    // (Every board's clock as of the clocks' start: nobody's runs before it.)
    state: startPhase2({ players: players.map((x) => x.id), numbers: phase2Numbers(o.seed), now: clocksAt, win: o.win }),
    names: Object.fromEntries(players.map((x) => [x.id, x.name])),
    fairFrom: Object.fromEntries(players.map((x) => [x.id, lobby.r.fair?.[x.id]?.length ?? 0])),
    work: {},
    botAt: {},
    fair: {},
    seq: 0,
  };
  lobby.r.recluse2 = p;
  // (The engine server, asleep after 3 idle minutes, boots during his fall and phase change, before his first search: M2.)
  lobby.warm?.();
  arm(lobby);
  return p;
}

/** Phase 2 as everyone sees it (the `phase2` message). */
export function view(p: Recluse2Record): NetPhase2 {
  return {
    key: p.key,
    cutAt: p.cutAt,
    at: p.at,
    clocksAt: p.clocksAt,
    from: p.from,
    boards: p.state.boards.map((b) => ({
      id: b.id,
      player: b.player,
      name: p.names[b.player] ?? "Bot",
      number: b.number,
      fen: b.board.fen,
      lastMove: b.board.lastMove,
      history: b.board.history,
      bases: b.board.bases ?? [],
      bankMs: b.bankMs,
      turnAt: p.playing ? b.turnAt : null,
      result: b.result,
      hearts: b.hearts,
      slashAt: b.slashAt,
    })),
    ...(p.paused !== undefined ? { paused: p.paused } : {}),
    ...(p.done ? { done: p.done } : {}),
    ...(p.winNext ? { winNext: true as const } : {}),
  };
}

const tell = (lobby: Phase2Lobby, p: Recluse2Record) => lobby.broadcast({ t: "phase2", p2: view(p) });

/**
 * Phase 2's timer: the cutscene and the phase change told as the fall ends; the clocks started; hearts cut on slow moves and flags
 * (not while paused); his search tried again, or late (every clock paused), or never in (no result); a bot's device that never
 * answered (the quick move); moves due; the results once every board is decided and shown.
 */
export function step(lobby: Phase2Lobby) {
  const p = lobby.r.recluse2;
  if (!p) return;
  const now = lobby.now();
  if (!p.told && now >= p.cutAt - 50) {
    p.told = true;
    lobby.r.phase = "phase2";
    lobby.broadcast({ t: "recluseCutscene", at: p.cutAt, until: p.at });
    tell(lobby, p);
  }
  if (p.done) {
    if (now >= p.done.until - 50) return lobby.finish();
    return arm(lobby);
  }
  if (p.told && !p.warmed && now >= p.at - 50) {
    p.warmed = true;
    lobby.warm?.();
  }
  startClocks(lobby, p);
  if (p.playing) {
    if (p.paused === undefined) apply(lobby, p, phase2Clock(p.state, now, people(lobby)), "clock");
    for (const [board, w] of Object.entries(p.work)) {
      if (w.move) continue;
      if (w.who === "boss") {
        // (A move of his an older server asked of a device (a deploy mid-fight): the engine server's from now, timed from then.)
        if (w.since === undefined) {
          w.since = w.at;
          if (!lobby.search) quick(lobby, p, w);
          else searchHis(lobby, w, board);
          continue;
        }
        // (His move never in: the fight ends with no result. A try come back empty, its wait over, or lost on the way (the lobby no
        // longer waits for it, or past a try's worst case: never while it could still be running): again. The engine server gone
        // mid-fight (a deploy without it): the quick move, as with none set up (the review of #683, m3).)
        if (now >= w.since + RECLUSE_ONLINE.serverWaitMs) return noResult(lobby, p);
        if (w.retryAt !== undefined ? now >= w.retryAt : lost(lobby, w.ask, w.at)) {
          if (!lobby.search) quick(lobby, p, w);
          else searchHis(lobby, w, board);
        }
        continue;
      }
      // (A bot's: a device that never answered, the engine server's; an engine server search lost, the server's own quick move.)
      if (w.via === "device" && now >= w.at + RECLUSE_ONLINE.askMs) toServer(lobby, p, w);
      else if (w.via === "server" && now >= w.at + SERVER_LOST_MS) quick(lobby, p, w);
    }
    hold(lobby, p);
    playReady(lobby, p);
  }
  arm(lobby);
}

/** The clocks start once it's time (the timer's, or a person's first move a moment ahead of it): the bots' first moves asked. */
function startClocks(lobby: Phase2Lobby, p: Recluse2Record) {
  if (!p.told || p.playing || p.done || lobby.now() < p.clocksAt - 50) return;
  p.playing = true;
  for (const b of p.state.boards) queue(lobby, p, b);
  tell(lobby, p);
}

/**
 * A search on the engine server that never came back (the object restarted under it): his is tried again, a bot's is the quick move.
 * Past a try's worst case (RECLUSE_ONLINE.searchMs, every group's wait included) and a margin for counting it, so a try still running
 * is never sent again: its answer is on its way (the review of #683, M1).
 */
export const SERVER_LOST_MS = RECLUSE_ONLINE.searchMs + 5000;

/**
 * A try of his (search id `ask`, sent `at`) with no answer is lost: the lobby no longer waits for it (`searching` false: its answer was
 * handled without a move, or the lobby's object restarted under it, a deploy, Dec 7), or, where the lobby can't say, it's past
 * SERVER_LOST_MS. Lost, it's tried again at once: before Dec 7 a deploy mid-fight held his move 20 s.
 */
export function lost(lobby: Pick<Phase2Lobby, "now" | "searching">, ask: string | undefined, at: number): boolean {
  if (lobby.now() >= at + SERVER_LOST_MS) return true;
  return !!ask && lobby.searching?.(ask) === false;
}

/** His strength online now (RECLUSE_ONLINE.strength): the engine server's nodes per group of his moves, and his window. */
export const hisStrength = (): { nodes: number; windowCp: number } => RECLUSE_ONLINE.strengths[RECLUSE_ONLINE.strength];

/** How long after a try of his comes back empty the next goes: RECLUSE_ONLINE.retryMs after the first, twice as long each time, at most retryMaxMs. */
export const retryDelay = (tries: number): number => Math.min(RECLUSE_ONLINE.retryMaxMs, RECLUSE_ONLINE.retryMs * 2 ** (Math.max(1, tries) - 1));

/** The next time phase 2 needs the timer. */
function arm(lobby: Phase2Lobby) {
  const p = lobby.r.recluse2;
  if (!p) return;
  const times: number[] = [];
  if (!p.told) times.push(p.cutAt);
  else if (p.done) times.push(p.done.until);
  else if (!p.playing) times.push(p.warmed ? p.clocksAt : Math.min(p.at, p.clocksAt));
  else {
    // (A move turning slow, a bank running out. Paused: none meanwhile; their times are moved on by the pause as it ends.)
    const due = p.paused === undefined ? phase2NextDue(p.state, people(lobby)) : null;
    if (due !== null) times.push(due);
    for (const [id, w] of Object.entries(p.work)) {
      // (A move in: played when due, but never while paused: nothing is played then, and it's played as the pause ends.)
      if (w.move) {
        if (p.paused === undefined) times.push(w.who === "bot" ? (p.botAt[id] ?? 0) : lobby.now());
      } else if (w.who === "boss" && w.since !== undefined) {
        times.push(w.retryAt ?? w.at + SERVER_LOST_MS, w.since + RECLUSE_ONLINE.serverWaitMs);
        if (p.paused === undefined) times.push(w.since + RECLUSE_ONLINE.pauseMs);
      } else {
        times.push(w.at + (w.via === "device" ? RECLUSE_ONLINE.askMs : SERVER_LOST_MS));
        // (A bot's slow think ends before its move is in: its heart is cut then, whenever the move comes.)
        if (w.slow && p.paused === undefined) times.push(p.botAt[id] ?? 0);
      }
    }
  }
  if (times.length) lobby.setTimer("phase2", Math.max(lobby.now(), Math.min(...times)));
}

/**
 * The state moves on (a move, a heart cut, a flag, the admins' win): work for positions gone dropped, his
 * next moves and the bots' asked, every board decided noted (`done`), and everyone told. Nothing changed: nothing happens.
 */
function apply(lobby: Phase2Lobby, p: Recluse2Record, next: Phase2State, _why: string): boolean {
  const before = p.state;
  if (next === before) return false;
  const now = lobby.now();
  p.state = next;
  for (const [id, w] of Object.entries(p.work)) {
    const b = boardOf(p, id);
    if (!b || b.result || b.board.fen !== w.fen) delete p.work[id];
  }
  const o = phase2Outcome(next);
  if (o.decided && !p.done) {
    p.done = { at: now, until: now + RECLUSE_PHASE2.endMs, beaten: o.beaten, won: o.won, of: o.of };
    p.work = {};
    p.winNext = undefined;
  } else if (p.playing) for (const b of next.boards) queue(lobby, p, b);
  tell(lobby, p);
  return true;
}

/**
 * A board where it's his move, or a bot's: its move asked (unless it already is). His: of the engine server alone (with none set up
 * here, the quick move). A bot's: of the host's device first, so the engine server's queue holds his moves (the review of #683, M1).
 */
function queue(lobby: Phase2Lobby, p: Recluse2Record, b: Phase2Board) {
  const who = phase2ToMove(b);
  if (!who || p.work[b.id]) return;
  let slow = false;
  if (who === "crowd") {
    if (lobby.person(b.player)) return;
    // (A bot thinks a bullet player's while, now and then past a slow move's time: that think's end costs it a heart, as a person's
    // slow move would (cutSlowBots), and only that: never when its move arrives. Paused (a board handed to a bot meanwhile): from the
    // pause's start, so `hold` moves it on to the pause's end plus its while, never the pause charged to its clock on top: the review
    // of #683, m1.)
    slow = lobby.rng() < RECLUSE_PHASE2.botSlowChance;
    const [lo, hi] = slow ? RECLUSE_PHASE2.botSlowMs : RECLUSE_PHASE2.botMoveMs;
    p.botAt[b.id] = (p.paused ?? lobby.now()) + lo + lobby.rng() * (hi - lo);
  }
  const w: Work = { id: `w${++p.seq}`, fen: b.board.fen, who: who === "boss" ? "boss" : "bot", via: "server", at: lobby.now(), ...(slow ? { slow: true as const } : {}) };
  p.work[b.id] = w;
  if (w.who === "bot") return toDevice(lobby, p, w);
  if (!lobby.search) return quick(lobby, p, w);
  w.since = w.at;
  searchHis(lobby, w, b.id);
}

/**
 * His move asked of the engine server (again): a try of its own (`ask`, its search id), on his own row of the server's day, counted
 * at the first try only (`again`: the review of #683, m2).
 */
function searchHis(lobby: Phase2Lobby, w: Work, board: number | string) {
  w.via = "server";
  w.tries = (w.tries ?? 0) + 1;
  w.at = lobby.now();
  w.retryAt = undefined;
  w.ask = `${w.id}.${w.tries}`;
  lobby.search!({ id: w.ask, fen: w.fen, boss: true, nodes: hisStrength().nodes, board: Number(board), ...(w.tries > 1 ? { again: true as const } : {}) });
}

/** A bot's move asked of the host's device (its engine at a bot's strength); with no host, of the engine server. */
function toDevice(lobby: Phase2Lobby, p: Recluse2Record, w: Work) {
  const host = lobby.host();
  if (!host) return toServer(lobby, p, w);
  w.via = "device";
  w.at = lobby.now();
  ask(lobby, host, w);
}

/** A bot's move no device played (no host, or no answer in RECLUSE_ONLINE.askMs): the engine server's; with none set up, the quick move. */
function toServer(lobby: Phase2Lobby, p: Recluse2Record, w: Work) {
  w.via = "server";
  w.at = lobby.now();
  w.device = undefined;
  if (!lobby.search) return quick(lobby, p, w);
  lobby.search({ id: w.id, fen: w.fen });
}

/** A bot's move asked of a device (the host), at a bot's strength. (Never his: no device plays his moves.) */
function ask(lobby: Phase2Lobby, host: string, w: Work) {
  w.device = host;
  lobby.send(host, { t: "phase2Ask", id: w.id, fen: w.fen, elo: RECLUSE_PHASE2.botElo, nodes: RECLUSE_PHASE2.botNodes, moveMs: RECLUSE_PHASE2.botMoveMs[1] }, false);
}

/**
 * The server's own quick move: a bot's when neither a device nor the engine server answered; his only where there's no engine server
 * set up (then phase 2's result is unvouched).
 */
function quick(lobby: Phase2Lobby, p: Recluse2Record, w: Work) {
  w.move = quickMove(w.fen);
  if (w.who === "boss") unvouch(lobby, p, "his move was the server's quick move (no engine server here)");
}

/**
 * Every board's clock pauses while a move of his is late (asked RECLUSE_ONLINE.pauseMs ago, not in): told to everyone ("He's
 * thinking…"). Once none is, every running clock goes on from where it stood (its turn's start, and a bot's thinking, moved on by the
 * pause), and the moves held are played (playReady). Nothing is played, flagged or timed out meanwhile.
 */
function hold(lobby: Phase2Lobby, p: Recluse2Record) {
  if (!p.playing || p.done) return;
  const now = lobby.now();
  const late = Object.values(p.work).some((w) => w.who === "boss" && !w.move && w.since !== undefined && now >= w.since + RECLUSE_ONLINE.pauseMs);
  if (late && p.paused === undefined) {
    p.paused = now;
    console.log(`lobby ${lobby.r.code}: the Hidden Boss's move is late: every clock paused`);
    tell(lobby, p);
  } else if (!late && p.paused !== undefined) {
    const by = now - p.paused;
    p.paused = undefined;
    p.state = { ...p.state, boards: p.state.boards.map((b) => (b.turnAt === null ? b : { ...b, turnAt: b.turnAt + by })) };
    for (const id of Object.keys(p.botAt)) p.botAt[id] = p.botAt[id]! + by;
    console.log(`lobby ${lobby.r.code}: the Hidden Boss's move is in after a ${by} ms pause: the clocks run on`);
    tell(lobby, p);
  }
}

/**
 * His move never came (RECLUSE_ONLINE.serverWaitMs): the fight ends with no result, "the Hidden Boss couldn't connect". Every board as
 * it stands, the clocks stopped; then the results, where nothing counts for or against its board players (no XP, rank or result rows:
 * lobby.ts humanResults; everyone else's stands: the review of #683, M3). Phase 2's fair-play moves are dropped (each player's from
 * before it, `fairFrom`, stay). Counted for the health view (`noResult`).
 */
function noResult(lobby: Phase2Lobby, p: Recluse2Record) {
  const now = lobby.now();
  const o = phase2Outcome(p.state);
  p.done = { at: now, until: now + RECLUSE_PHASE2.endMs, beaten: false, won: o.won, of: o.of, noResult: true };
  p.paused ??= now;
  p.work = {};
  // (Phase 2's fair-play numbers still on their way: never kept.)
  p.fair = {};
  p.winNext = undefined;
  const fair = lobby.r.fair;
  if (fair) {
    for (const [id, n] of Object.entries(p.fairFrom ?? {})) if (fair[id] && fair[id]!.length > n) fair[id] = fair[id]!.slice(0, n);
    lobby.r.fairV = (lobby.r.fairV ?? 0) + 1;
  }
  console.log(`lobby ${lobby.r.code}: the Hidden Boss's move never came from the engine server: no result`);
  lobby.noResult?.();
  tell(lobby, p);
  arm(lobby);
}

/** A move of his was the quick move (no engine server here): phase 2's result isn't vouched for (noted once, the first why). */
function unvouch(lobby: Phase2Lobby, p: Recluse2Record, why: string) {
  if (p.unvouched) return;
  p.unvouched = why;
  console.log(`lobby ${lobby.r.code}: the Hidden Boss's phase 2 unvouched (${why}): its players' results pay as a solo game's`);
}

/**
 * The host changed (a disconnect, a leave), or a device is back (`back`: a reload, resendTo): every bot's move still asked of a device
 * goes to the host now, asked again with a fresh RECLUSE_ONLINE.askMs (as resendHostWork re-asks the boss's move), so an honest host's
 * reload, or a new host, plays it rather than the quick move (the review of #677, M1). A move asked of the host now, who isn't the one
 * back: nothing (it's on its way). No host here: it waits, and the quick move comes when its time is up.
 */
export function resend(lobby: Phase2Lobby, back?: string) {
  const p = lobby.r.recluse2;
  if (!p || !p.playing || p.done || lobby.r.phase !== "phase2") return;
  const host = lobby.host();
  if (!host) return;
  for (const w of Object.values(p.work)) {
    // (A bot's only: a move of his an older server asked of a device goes to the engine server instead, `step`. The review's nit.)
    if (w.move || w.who !== "bot" || w.via !== "device" || (w.device === host && host !== back)) continue;
    w.at = lobby.now();
    ask(lobby, host, w);
  }
  arm(lobby);
}

/**
 * A bot's slow think (rolled in `queue`) over: its heart cut at the moment that think ended (`botAt`), whether its move is in or not;
 * the last one cut, its board is lost. Never while paused (`hold` moves the think's end on by the pause). The review of #744, M1.
 */
function cutSlowBots(lobby: Phase2Lobby, p: Recluse2Record) {
  if (!p.playing || p.done || p.paused !== undefined) return;
  const now = lobby.now();
  for (const [id, w] of Object.entries(p.work)) {
    const at = p.botAt[id];
    if (p.done || !w.slow || w.who !== "bot" || at === undefined || now < at) continue;
    w.slow = undefined;
    const b = boardOf(p, id);
    if (b && b.board.fen === w.fen) apply(lobby, p, phase2Slash(p.state, b.id, at), "slash");
  }
}

/**
 * Moves worked out and due: his at once, a bot's once it has thought its while (a slow think's heart cut first); none while paused.
 * The team's under the admins' win wins it all.
 */
function playReady(lobby: Phase2Lobby, p: Recluse2Record) {
  cutSlowBots(lobby, p);
  for (let guard = 0; guard < 16 && p.paused === undefined; guard++) {
    const now = lobby.now();
    const due = Object.entries(p.work).find(([id, w]) => w.move && (w.who === "boss" || now >= (p.botAt[id] ?? 0)));
    if (!due) return;
    const [id, w] = due;
    delete p.work[id];
    const b = boardOf(p, id);
    if (!b || b.result || b.board.fen !== w.fen) continue;
    const moved = apply(lobby, p, phase2Move(p.state, b.id, w.move!, now, people(lobby)), w.who);
    if (moved && w.who === "bot") winIfArmed(lobby, p);
  }
}

/** The admins' "Win this form" armed: this team move wins every board still on. */
function winIfArmed(lobby: Phase2Lobby, p: Recluse2Record) {
  if (!p.winNext || p.done) return;
  p.winNext = undefined;
  apply(lobby, p, phase2WinAll(p.state, lobby.now()), "win");
}

/**
 * A person's move on their board: theirs, their move, legal, the clocks running and not paused (out of time, phase2Move loses the
 * board instead). Its fair-play numbers are asked of the engine server.
 */
export function move(lobby: Phase2Lobby, playerId: string, key: unknown, boardId: unknown, mv: unknown, away: unknown, ply: unknown) {
  const p = lobby.r.recluse2;
  if (!p || key !== p.key) return;
  startClocks(lobby, p);
  const b = boardOf(p, typeof boardId === "number" ? boardId : -1);
  // (Refused: they're told phase 2 as it stands (`refused`: their app drops the move it showed ahead). Not remembered: what a reconnect
  // gets is the last told to everyone, as it stands, with the battle and the standings.)
  const refuse = () => lobby.send(playerId, { t: "phase2", p2: view(p), refused: true }, false);
  // (`ply`: the board's move count it was made on, so a move made on a position gone (a second drag in a moment the screen showed an
  // old state) is refused, never played as the next one: the review of #677, m2.)
  if (!p.playing || p.done || p.paused !== undefined || typeof mv !== "string" || mv.length > 8 || !b || b.player !== playerId || ply !== b.board.history.length || phase2ToMove(b) !== "crowd" || !legalMoves(b.board.fen).includes(mv)) return refuse();
  const now = lobby.now();
  const before = b;
  if (!apply(lobby, p, phase2Move(p.state, b.id, mv, now, people(lobby)), "person")) return refuse();
  const after = boardOf(p, b.id)!;
  // (Each person's move logged with when it came in their turn, beside each of his searches' times (lobby-do), so a stall on a screen can
  // be told from a slow move of his: Dec 7, Eric's 20 s, which the engine server's times alone couldn't place.)
  console.log(`lobby ${lobby.r.code}: phase 2 board ${b.id}: ${playerId}'s move ${before.board.history.length + 1} came ${before.turnAt === null ? "?" : now - before.turnAt} ms into their turn`);
  // (Not in a test fight (the admins' 🏆 or ultimate trigger): no fair-play rows, no engine budget spent on them. The review's m4.)
  if (lobby.search && lobby.fairPlayer(playerId) && !lobby.r.overrides?.tested && after.board.history.length > before.board.history.length) {
    const id = `f${++p.seq}`;
    const looks = typeof away === "number" && Number.isInteger(away) && away >= 0 ? Math.min(away, 1000) : 0;
    p.fair[id] = { player: playerId, ply: before.board.history.length, fen: before.board.fen, move: mv, thinkMs: Math.max(0, now - (before.turnAt ?? now)), away: looks, last: before.board.lastMove };
    lobby.search({ id, fen: before.board.fen, fair: true });
  }
  winIfArmed(lobby, p);
  arm(lobby);
}

/**
 * The engine server's answer for a search (every legal move scored, or null: it couldn't): his move (at his strength: the best or one
 * within his window, hisStrength; a mate in one always)
 * or a bot's (one near it), played when due; for a person's move, its fair-play numbers. Null for a bot's move (no device played it
 * either): the server's quick move. Null for his: tried again after a wait (RECLUSE_ONLINE.retryMs, doubling to retryMaxMs); an
 * earlier try's null, with a later one on its way: nothing. Any try's answer plays (the same position).
 */
export function searched(lobby: Phase2Lobby, id: string, scores: readonly MoveScore[] | null) {
  const p = lobby.r.recluse2;
  if (!p) return;
  const f = p.fair[id];
  if (f) {
    delete p.fair[id];
    if (scores?.length) noteFair(lobby, f, scores);
    return;
  }
  const w = Object.values(p.work).find((x) => x.via === "server" && !x.move && (x.id === id || id.startsWith(`${x.id}.`)));
  if (!w) return;
  const legal = new Set(legalMoves(w.fen));
  const ok = (scores ?? []).filter((s) => legal.has(s.move) && Number.isFinite(s.expected));
  if (ok.length) w.move = pick(withMates(w.fen, ok), w.who, () => lobby.rng(), w.who === "boss" ? hisStrength().windowCp : 0);
  else if (w.who === "bot") quick(lobby, p, w);
  else if (id === w.ask) w.retryAt = lobby.now() + retryDelay(w.tries ?? 1);
  hold(lobby, p);
  playReady(lobby, p);
  arm(lobby);
}

/**
 * The engine server's numbers with every mate in one marked (`mate: 1`, by the rules: the engine server never says `mate`), so pick()
 * plays it, his or a bot's (the delta review of #677). The position read once, each move made on it (a few ms at most; the review of
 * #683's nit: a full replay per move took up to 30 ms and filled gameEnd's shared cache).
 */
export function withMates(fen: string, scores: readonly MoveScore[]): MoveScore[] {
  const mates = new Set(isChess960Fen(fen) ? matingMoves960(fen) : matingMoves(fen));
  return scores.map((s) => (mates.has(s.move) ? { ...s, mate: 1 } : s));
}

/** A mate in one among the engine server's numbers (one he may play, `allowed` null: any), or undefined: his phase 1 server move plays it
 * first (the review of #686, m1: in a won position every move scores 1, so the sort alone kept the first legal moves, not the mate). */
export function mateFirst(fen: string, scores: readonly MoveScore[], allowed: readonly string[] | null | undefined): string | undefined {
  return withMates(fen, scores).find((x) => x.mate === 1 && (!allowed || allowed.includes(x.move)))?.move;
}

/**
 * The host's answer to a phase2Ask (a bot's move: his are never asked of a device): its move, if legal there and still wanted. A bot's
 * move from a device unvouches nothing (the review of #677, M2), though the host chooses it, as phase 1's bot picks: accepted (the
 * delta review of #683, m3).
 */
export function answer(lobby: Phase2Lobby, playerId: string, id: unknown, mv: unknown) {
  const p = lobby.r.recluse2;
  if (!p || typeof id !== "string" || typeof mv !== "string") return;
  const w = Object.values(p.work).find((x) => x.id === id && x.who === "bot" && x.via === "device" && x.device === playerId && !x.move);
  if (!w || !legalMoves(w.fen).includes(mv)) return;
  w.move = mv;
  playReady(lobby, p);
  arm(lobby);
}

/** Testing (the admins' "Win this form", his room's fight): the team's next move wins every board still on. */
export function winForm(lobby: Phase2Lobby): boolean {
  const p = lobby.r.recluse2;
  if (!p || p.done) return false;
  if (!p.winNext) {
    p.winNext = true;
    tell(lobby, p);
  }
  return true;
}

/**
 * Testing (the admins' ultimate trigger in phase 2, as solo's; he has no ultimate there since Nov 16): a heart of the admin's own
 * board cut now, on their move, once the clocks run (not while they're paused): the slash on demand.
 */
export function ult(lobby: Phase2Lobby, playerId: string): boolean {
  const p = lobby.r.recluse2;
  const b = p?.state.boards.find((x) => x.player === playerId);
  if (!p || !b || !p.playing || p.done || p.paused !== undefined) return false;
  if (!apply(lobby, p, phase2Slash(p.state, b.id, lobby.now()), "slash")) return false;
  arm(lobby);
  return true;
}

/** Someone left: their board is a bot's from now on (it plays on), under `bot`'s id and name. */
export function handOver(lobby: Phase2Lobby, from: string, bot: { id: string; name: string }): boolean {
  const p = lobby.r.recluse2;
  if (!p || !p.state.boards.some((b) => b.player === from)) return false;
  p.names[bot.id] = bot.name;
  p.state = { ...p.state, boards: p.state.boards.map((b) => (b.player === from ? { ...b, player: bot.id } : b)) };
  // (Not when nobody else is here: the match ends in this same event (wrapUpIfEmpty), and its search would be thrown away. m5.)
  if (!p.done && p.playing && lobby.anyoneHere(from)) for (const b of p.state.boards) if (b.player === bot.id) queue(lobby, p, b);
  tell(lobby, p);
  arm(lobby);
  return true;
}

/**
 * Whether `id`'s result rests on a phase 2 that isn't vouched for (Recluse2Record.unvouched: his quick move, with no engine server set
 * up): they played one of its boards (a person who left it too). Their result pays as a solo game's (lobby-do.ts lobbyXpGame) and isn't
 * ranked; nobody else's changes.
 */
export function phase2Unvouched(r: Pick<LobbyRecord, "recluse2">, id: string): boolean {
  const p = r.recluse2;
  return !!p?.unvouched && Object.hasOwn(p.names, id);
}

/**
 * The timer kind to wake now when this lobby's object has just started (a restart, a deploy) and a try of his is out with no answer in
 * and no retry due: phase 2's ("phase2") or his phase 1 move's ("bossTimeout"); else null. The try's waiting went with the old object,
 * so it's lost: lobby-do wakes the lobby at once and it's tried again (`lost`), rather than 20 s on (SERVER_LOST_MS). Dec 7.
 */
export function hisTryOut(r: Pick<LobbyRecord, "phase" | "bossKey" | "recluse1" | "recluse2">): "phase2" | "bossTimeout" | null {
  const a = r.recluse1;
  if (r.phase === "boss" && a && !a.none && a.key === r.bossKey && a.ask && a.retryAt === undefined) return "bossTimeout";
  const p = r.recluse2;
  if (r.phase === "phase2" && p?.playing && !p.done && Object.values(p.work).some((w) => w.who === "boss" && !w.move && w.since !== undefined && w.retryAt === undefined)) return "phase2";
  return null;
}

/** Whether phase 2 ended with no result (his move never came from the engine server): nobody beat him or lost to him. */
export function phase2NoResult(r: Pick<LobbyRecord, "recluse2">): boolean {
  return !!r.recluse2?.done?.noResult;
}

/**
 * Whether `id`'s result is none: phase 2 ended with no result and they played one of its boards (a person who left it too: their loss
 * was written as they left, and stands). Nothing counts for or against them; everyone else's result stands (the review of #683, M3).
 */
export function phase2NoResultFor(r: Pick<LobbyRecord, "recluse2">, id: string): boolean {
  const p = r.recluse2;
  return !!p?.done?.noResult && Object.hasOwn(p.names, id);
}

/** Whether his fight ended with no result (his move never came from the engine server), in phase 1 or in phase 2. */
export function recluseNoResult(r: Pick<LobbyRecord, "recluse1" | "recluse2">): boolean {
  return !!r.recluse1?.none || phase2NoResult(r);
}

/**
 * Whether `id`'s result is none: his fight ended with no result and they were fighting him then (phase 1: still in the battle,
 * `recluse1.none`; phase 2: one of its boards, phase2NoResultFor). Someone who left before had their loss written as they left: it
 * stands. Everyone else's result stands (a Crowd final's others).
 */
export function recluseNoResultFor(r: Pick<LobbyRecord, "recluse1" | "recluse2">, id: string): boolean {
  return !!r.recluse1?.none?.includes(id) || phase2NoResultFor(r, id);
}

/** Whether `id` plays a board of phase 2 (still on). */
export function onBoard(r: LobbyRecord, id: string): boolean {
  const p = r.recluse2;
  return !!p && !p.done && p.state.boards.some((b) => b.player === id);
}

/**
 * His move: one of hisChoices (`windowCp` 0, the default: the best scored, the first of equals; the lobby passes his strength's,
 * hisStrength), at random. A bot's: one of those within RECLUSE_ONLINE.botLoss of the best, at random. A mate scored (`mate` > 0): the
 * quickest, his or a bot's (in a won position every move scores near 1, and a draw doesn't win a board).
 */
export function pick(scores: readonly MoveScore[], who: "boss" | "bot", rng: () => number, windowCp = 0): string {
  const at = (list: readonly MoveScore[]) => list[Math.min(list.length - 1, Math.floor(rng() * list.length))]!.move;
  if (who === "boss") return at(hisChoices(scores, windowCp));
  const mates = scores.filter((s) => (s.mate ?? 0) > 0);
  if (mates.length) return mates.reduce((a, b) => (b.mate! < a.mate! ? b : a)).move;
  const best = scores.reduce((a, b) => (b.expected > a.expected ? b : a));
  return at(scores.filter((s) => s.expected >= best.expected - RECLUSE_ONLINE.botLoss));
}

/**
 * The moves he may play from the engine server's numbers (Eric, Dec 6: about 2,500 to 2,750, never over about 3,000): a mate scored,
 * the quickest alone; else the best (the first of equals) and every other move within `windowCp` centipawns of it, measured on
 * cpFromExpected (the expected score's own curve, so in a won position a move that only still wins isn't near one that wins more).
 * His strength's window, measured: reports/recluse-strength.md.
 */
export function hisChoices(scores: readonly MoveScore[], windowCp: number): MoveScore[] {
  const mates = scores.filter((s) => (s.mate ?? 0) > 0);
  if (mates.length) return [mates.reduce((a, b) => (b.mate! < a.mate! ? b : a))];
  const best = scores.reduce((a, b) => (b.expected > a.expected ? b : a));
  if (windowCp <= 0) return [best];
  const top = cpFromExpected(best.expected);
  return [best, ...scores.filter((s) => s !== best && top - cpFromExpected(s.expected) <= windowCp)];
}

const VALUE: Record<string, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

/**
 * The server's own quick move, with no engine at all (neither the engine server nor a device answered): the capture of the most
 * valuable piece, else the first legal move. Weak, but never a stall.
 */
export function quickMove(fen: string): string {
  const legal = legalMoves(fen);
  const at = new Map<string, string>();
  fen
    .split(" ")[0]!
    .split("/")
    .forEach((row, r) => {
      let f = 0;
      for (const ch of row) {
        if (/\d/.test(ch)) f += Number(ch);
        else at.set(`${"abcdefgh"[f++]}${8 - r}`, ch);
      }
    });
  const mover = fen.split(" ")[1] === "b" ? "b" : "w";
  const gain = (m: string) => {
    const t = at.get(m.slice(2, 4));
    // (Chess960 castling is written as the king taking its own rook: no gain.)
    return t && (t === t.toUpperCase() ? "w" : "b") !== mover ? (VALUE[t.toLowerCase()] ?? 0) : 0;
  };
  return legal.reduce((a, b) => (gain(b) > gain(a) ? b : a), legal[0]!);
}

/** A person's move with the engine server's numbers for its position: a FairMove (no crowd: the board is theirs alone). */
function noteFair(lobby: Phase2Lobby, f: FairAsk, scores: readonly MoveScore[]) {
  const legal = new Set(legalMoves(f.fen));
  const sorted = scores.filter((s) => legal.has(s.move) && Number.isFinite(s.expected)).sort((a, b) => b.expected - a.expected);
  const best = sorted[0];
  const mine = sorted.find((s) => s.move === f.move);
  if (!best || !mine) return;
  const loss = (s: MoveScore) => Math.max(0, (best.expected - s.expected) * 100);
  const sig = FAIRPLAY.signals;
  const fair: FairMove = {
    ply: f.ply,
    fen: f.fen,
    move: f.move,
    best: best.move,
    loss: Math.round(loss(mine) * 100) / 100,
    bestExp: Math.round(best.expected * 1000) / 1000,
    near: sorted.filter((s) => loss(s) <= sig.nearPoints).length,
    gap: sorted.length > 1 ? Math.round(loss(sorted[1]!) * 100) / 100 : null,
    crowd: 0,
    crowdFound: 0,
    thinkMs: f.thinkMs,
    away: f.away,
    legal: legal.size,
    top: sorted.slice(0, FAIRPLAY.deep.candidates).map((s) => s.move),
    ...(f.last && best.move.slice(2, 4) === f.last.slice(2, 4) ? { recapture: true } : {}),
  };
  const r = lobby.r;
  ((r.fair ??= {})[f.player] ??= []).push(fair);
  r.fairV = (r.fairV ?? 0) + 1;
}

export const recluseLobby = { begin, step, move, searched, answer, resend, winForm, ult, handOver, onBoard, view, upgrade };
