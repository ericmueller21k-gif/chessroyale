import { SQUADS, SQUADS_LOBBY, type MercItem, type SquadsSettings } from "@chessroyale/core";
import {
  MERC_ITEMS,
  chipWindows,
  modeOf,
  nextPrice,
  pairSchedule,
  relayMovesOf,
  relaySeat,
  type AssistUse,
  type Colour,
  type NetWallet,
  type SquadsMode,
  type SquadsBlock,
  type TokenUse,
  type NetBracketMatch,
  type NetDuty,
  type NetSquad,
  type NetSquadsBoard,
  type NetSquadsLobby,
  type NetSquadsMatch,
  type NetTeamClock,
  type Side,
  type SquadsEvent,
  type SquadsPlacement,
} from "@chessroyale/chess/squads";
import { toSan, type MoveScore } from "@chessroyale/chess";
import type { Arrow } from "./board/types.ts";
import { clockShown } from "./clock-text.ts";

/**
 * What Squads' screens work out from the lobby as the server sends it (docs/areas/squads.md, "The screens"): pure, so
 * it's tested on its own (packages/app/test/squads-view.test.ts). Times here are local (the client converts the
 * server's on arrival).
 */

/**
 * A board with its moves in this match (the client keeps them from the "match" message and each "half"), and who played
 * each (from each half's events; for moves from before this page joined, none known: move replay's name tags).
 */
export type LocalBoard = NetSquadsBoard & { moves: string[]; by?: string[][] };

/** A match as the client keeps it: its boards' moves, the live choices it may see, and the last half played. */
export interface LocalMatch extends Omit<NetSquadsMatch, "boards"> {
  boards: LocalBoard[];
  /** Live choices this player may see this half (their squad's; the final's blocks for everyone). */
  visible: Record<string, string>;
  /** Who has locked in this half, and when this device first saw each (the team clocks run from it). */
  locked: string[];
  lockedAt: Record<string, number>;
  /** When each visible choice last changed (local). */
  choiceAt: Record<string, number>;
  /** Blocks placed this half (everyone sees them at once), and when each block on screen was first seen (its arrow's beat). */
  placed: SquadsBlock[];
  blockAt: Record<string, number>;
  /** The last half played: its events, every board's position before it, when it arrived and when its show ends. */
  last: { seq: number; events: SquadsEvent[]; before: string[]; at: number; until: number; missed: string[] } | null;
  /** Mercenary: the Stockfish tokens used this half (whose screens show the lines). */
  assisting: AssistUse[];
}

/**
 * The eight squads' names and colors, by squad id (display only: the rules number them). One short word each, so a
 * name fits beside its clock in the phone's strip at 360 px.
 */
export const SQUAD_NAMES = ["Rooks", "Knights", "Bishops", "Queens", "Kings", "Pawns", "Towers", "Crowns"] as const;
export const SQUAD_COLOURS = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#14b8a6", "#f97316", "#ec4899"] as const;
export const squadName = (id: number | null | undefined) => (id == null ? "?" : (SQUAD_NAMES[id % SQUAD_NAMES.length] ?? `Squad ${id + 1}`));
export const squadColour = (id: number | null | undefined) => (id == null ? "#888" : (SQUAD_COLOURS[id % SQUAD_COLOURS.length] ?? "#888"));

export const FORMAT_NAME = { relay: "Relay", pairs: "Pairs", final: "Team vote" } as const;
export const ROUND_NAME = ["Round 1", "Round 2", "Final"] as const;

export function placementText(p: SquadsPlacement): string {
  return p === 1 ? "1st" : p === 2 ? "2nd" : p === 3 ? "3rd–4th" : "5th–8th";
}

/** A score: "2½", "½", "0". */
export function points(x: number): string {
  const whole = Math.floor(x);
  const half = x - whole >= 0.5;
  return half ? (whole ? `${whole}½` : "½") : String(whole);
}

/**
 * A team clock under this is low (red on screen); and the sudden-death sting, once heard, plays again only after its
 * squad's bank has been back up to it (a squad living on its increment near zero would otherwise hear it every half).
 */
export const LOW_BANK_MS = 30_000;

/** "3:05" (m:ss); under ten seconds "9.4". */
export const bankText = (ms: number): string => clockShown(ms, { tenths: true });

export function squadOf(lobby: NetSquadsLobby | null, playerId: string | null): NetSquad | null {
  if (!lobby || !playerId) return null;
  return lobby.squads.find((sq) => sq.seats.includes(playerId)) ?? null;
}

/** The side of a match a player is on (null: not in it). */
export function sideIn(m: Pick<NetSquadsMatch, "sides">, playerId: string | null): Side | null {
  if (!playerId) return null;
  const i = m.sides.findIndex((s) => s.seats.includes(playerId));
  return i < 0 ? null : (i as Side);
}

/** A squad's seat (0-3) in a match (the rules' "player 1" is seat 0). */
export function seatIn(m: Pick<NetSquadsMatch, "sides">, playerId: string | null): number {
  const side = sideIn(m, playerId);
  return side === null ? -1 : m.sides[side].seats.indexOf(playerId!);
}

/** The board's color a side plays. */
export const colourOf = (b: Pick<NetSquadsBoard, "white">, side: Side): Colour => (b.white === side ? "w" : "b");

/**
 * Relay: your moves from this turn on (this turn's first, if you have one), each its turn and board: on 3 boards the
 * ring (Eric, Nov 5), on 4 (a match stored before) one board along a turn.
 */
export function myRelayMoves(m: Pick<NetSquadsMatch, "sides" | "turn" | "boards">, playerId: string | null, count: number, from = m.turn): { turn: number; board: number }[] {
  const side = sideIn(m, playerId);
  if (side === null) return [];
  const seats = m.sides[side].seats;
  return relayMovesOf(seats.indexOf(playerId!), from, count, m.boards.length, side, seats.length);
}

/**
 * Your board this turn and next (Relay: your next two moves' boards, one board along each; this turn's, or where you
 * slot in when it's your turn to wait; Pairs: your pair's slot; the final: its one board). Null when you're not in the
 * match. `next` is null in the final.
 * Relay's `next` skips a finished board (you'd only scout it), as the quick jump does (`studyBoard`): NEXT marks the
 * board the jump shows (Nov 18: NEXT sat on a board just won by mate while the jump rightly showed the one after it).
 */
export function myBoards(m: Pick<NetSquadsMatch, "format" | "sides" | "turn" | "boards">, playerId: string | null): { you: number; next: number | null } | null {
  const seat = seatIn(m, playerId);
  if (seat < 0) return null;
  const n = m.boards.length;
  if (m.format === "relay" && n > 1) {
    const [a, ...after] = myRelayMoves(m, playerId, n);
    return { you: a?.board ?? 0, next: after.find((x) => !m.boards[x.board]?.result)?.board ?? null };
  }
  if (m.format === "pairs" && n > 1) {
    const slot = (turn: number) => (pairSchedule(turn)[0].includes(seat) ? 0 : 1);
    return { you: slot(m.turn), next: slot(m.turn + 1) };
  }
  return { you: 0, next: null };
}

// ---------------- The turn order under the board (Relay; Eric, Nov 5, round 2) ----------------

export interface TurnRow {
  id: string;
  side: Side;
  /** Moving there now (lit): the move this half on the board is theirs, not yet made. */
  lit: boolean;
  you: boolean;
  /** How many moves on this board come before theirs (0: theirs is the next there), from the schedule. */
  ahead: number;
  /** The move they last played in this match: its board and ply (null: none yet). */
  last: { board: number; ply: number } | null;
}

/** Who played each move of a Relay match, by board and ply, from the schedule (the rules' own: the ring, or one board along). */
export function relayMover(m: Pick<NetSquadsMatch, "sides" | "boards">, board: number, ply: number): string | null {
  const b = m.boards[board];
  if (!b) return null;
  const side: Side = ply % 2 === 0 ? b.white : b.white === 0 ? 1 : 0;
  const seats = m.sides[side].seats;
  return seats[relaySeat(m.boards.length, board, ply >> 1, seats.length, side)] ?? null;
}

/** Each player's last move in a Relay match (its board and ply), from the boards' moves. */
export function lastMovesBy(m: Pick<LocalMatch, "sides" | "boards">): Map<string, { board: number; ply: number }> {
  const out = new Map<string, { board: number; ply: number }>();
  for (const b of m.boards) {
    for (let p = 0; p < b.moves.length; p++) {
      const id = relayMover(m, b.id, p);
      if (!id) continue;
      const was = out.get(id);
      if (!was || was.ply < p) out.set(id, { board: b.id, ply: p });
    }
  }
  return out;
}

/**
 * The turn order (Relay; Eric, Nov 5, his correction): one queue for the board on screen, all 8 players (both squads,
 * interleaved) in the order they'll move on it, the next to move there on top. Each turn every board gets one move a
 * side, and the ring moves each squad's player there on by one a turn, so the next 8 moves on a board are all 8 players
 * once: whoever moves drops to the bottom and everyone moves up.
 */
export function boardQueue(m: Pick<LocalMatch, "sides" | "boards" | "state" | "current" | "locked">, board: number, me: string | null): TurnRow[] {
  const b = m.boards[board];
  if (!b) return [];
  const last = lastMovesBy(m);
  const size = m.sides[0].seats.length + m.sides[1].seats.length;
  const now = m.state === "half" && m.current ? m.current.duties.find((d) => d.board === board && d.role === "move") : undefined;
  const out: TurnRow[] = [];
  for (let p = b.moves.length; out.length < size && p < b.moves.length + 4 * size; p++) {
    const id = relayMover(m, board, p);
    if (!id || out.some((r) => r.id === id)) continue;
    const side: Side = m.sides[0].seats.includes(id) ? 0 : 1;
    out.push({ id, side, lit: p === b.moves.length && !!now && now.players.includes(id) && !m.locked.includes(id), you: id === me, ahead: p - b.moves.length, last: last.get(id) ?? null });
  }
  return out;
}

/**
 * Your row's words (Eric, Nov 5: only on top): "Your turn · play now" while you're on top and your move there is on now
 * (between halves, or the other half first, it would say "now" too soon); else none (the queue's order says the rest).
 */
export function queueLine(rows: readonly TurnRow[]): string | null {
  return rows[0]?.you && rows[0].lit ? "Your turn · play now" : null;
}

/** How many move on the board before you (screen readers hear it: "Waiting for 2 players"); null: not in it. */
export function queuePlace(rows: readonly TurnRow[]): number | null {
  const i = rows.findIndex((r) => r.you);
  return i < 0 ? null : i;
}

/**
 * When a row's player moves on this board (Eric, Nov 7: "for the other players … something useful"): "now" while it's
 * their move there (yours: "Your turn · play now"), "next" when theirs is the next move there, else "in N" (their move is
 * the Nth from now: "in 2", "in 3", …). Nothing on a finished board.
 */
export function whenText(row: TurnRow, finished = false): string {
  if (finished) return "";
  if (row.lit) return row.you ? "Your turn · play now" : "now";
  return row.ahead === 0 ? "next" : `in ${row.ahead + 1}`;
}

/**
 * Quick board jump (Relay; Eric, Oct 14 as "Jump to my next board"; in the Squads settings since Nov 5): the board to
 * study once you've moved, the one you play next (one board along). If it has finished (you'd sit that move out and
 * scout), the first board after it that's still going. Null when there's none but the one you're on, outside Relay, or
 * when you're not in the match.
 */
export function studyBoard(m: Pick<NetSquadsMatch, "format" | "sides" | "turn" | "boards">, playerId: string | null): number | null {
  const seat = seatIn(m, playerId);
  const n = m.boards.length;
  if (m.format !== "relay" || n < 2 || seat < 0) return null;
  for (const x of myRelayMoves(m, playerId, n - 1, m.turn + 1)) if (!m.boards[x.board]?.result) return x.board;
  return null;
}

/** The setting's name and its (i), in plain words (the FAQ uses the same). */
export const JUMP_NEXT_LABEL = "Quick board jump";
export const JUMP_NEXT_INFO = "On: once you've moved in Relay, you go straight to the board you play next, to study it while you wait. Off: you stay on your board until the game moves you.";

/**
 * Who's watching a board full size (Oct 14) shows the people the server says show it, less these: you, and the
 * board's own players (they're playing it). `m.turn` is the turn whose boards are on screen (during the show after a
 * turn, the one just played, as the YOU marks). Relay: a player whose move this turn is on that board; a squad's
 * waiting seat (3 boards, 4 players) plays none this turn, so it shows when it watches the board it plays next (Nov 9:
 * `myBoards` says that board, and the pawn was hidden).
 */
export function notWatchers(m: Pick<NetSquadsMatch, "format" | "sides" | "turn" | "boards">, board: number, me: string | null): string[] {
  const playsNow = (id: string) => {
    if (m.format !== "relay" || m.boards.length < 2) return myBoards(m, id)?.you;
    const [a] = myRelayMoves(m, id, 1);
    return a && a.turn === m.turn ? a.board : null;
  };
  const players = m.sides.flatMap((s) => s.seats).filter((id) => playsNow(id) === board);
  return me && !players.includes(me) ? [me, ...players] : players;
}

/** Your duty in the half being played, your partner (Pairs) if any, and the rest of your squad on it (the final's vote). */
export function dutyOf(m: Pick<NetSquadsMatch, "state" | "current">, playerId: string | null): { duty: NetDuty; partner: string | null; team: string[] } | null {
  if (!playerId || m.state !== "half" || !m.current) return null;
  for (const duty of m.current.duties) {
    if (!duty.players.includes(playerId)) continue;
    const team = duty.players.filter((p) => p !== playerId);
    return { duty, partner: duty.players.length === 2 ? team[0]! : null, team };
  }
  return null;
}

/** Whether you're scouting this half (whoever's turn it would be on a finished board). */
export function scouting(m: Pick<NetSquadsMatch, "state" | "current">, playerId: string | null): NetDuty | null {
  if (!playerId || m.state !== "half" || !m.current) return null;
  return m.current.scouts.find((d) => d.players.includes(playerId)) ?? null;
}

/**
 * A side's team bank now (ms), as the screen runs it during a half: from the bank as the half began, each of the
 * side's moves still being thought about (a duty whose players haven't all locked in) drains it past the free seconds;
 * a move locked in stopped draining when it was. The exact bank comes with the half's result.
 */
export function liveBank(m: Pick<LocalMatch, "state" | "current" | "banks" | "delayMs" | "locked" | "lockedAt">, side: Side, now: number): number {
  const start = m.banks[side];
  if (m.state !== "half" || !m.current || start <= 0) return Math.max(0, start);
  const t0 = m.current.startedAt;
  const t = now - t0;
  let drained = 0;
  for (const d of m.current.duties) {
    if (d.side !== side) continue;
    const done = d.players.every((p) => m.locked.includes(p));
    const end = done ? Math.max(...d.players.map((p) => (m.lockedAt[p] ?? now) - t0)) : Math.min(t, d.deadline - t0);
    // (A Time chip on the move holds the bank still for its seconds.)
    // (Each move past its own free time: coming back to a board, more for the moves replayed, Eric, Nov 5.)
    drained += spanLess(dutyFreeMs(m, d), Math.min(end, t), chipWindowsNow(m, d.board));
  }
  return Math.max(0, start - drained);
}

/** How long `[from, to]` lasts outside `windows` (ms). */
function spanLess(from: number, to: number, windows: readonly (readonly [number, number])[]): number {
  if (to <= from) return 0;
  let out = to - from;
  for (const [a, b] of windows) out -= Math.max(0, Math.min(b, to) - Math.max(a, from));
  return Math.max(0, out);
}

/** Mercenary: the Time chips tapped on a board's move this half, and when they hold its squad's bank still (ms into the half). */
export const chipsTapped = (m: Pick<LocalMatch, "current">, board: number) => (m.current?.chips ?? []).filter((c) => c.board === board);
export const chipWindowsNow = (m: Pick<LocalMatch, "current" | "delayMs">, board: number, s: SquadsSettings = SQUADS): [number, number][] =>
  chipWindows(chipsTapped(m, board).map((c) => c.at), freeMs(m, board), s.mercenary.chipSeconds * 1000);

/**
 * The chip time still to come on a board's move (ms): what its clock shows on top of the bank (20 s left with a chip:
 * 50). Once the move is made (everyone on it locked in), what's left of it is lost: none.
 */
export function chipLeftMs(m: Pick<LocalMatch, "current" | "delayMs" | "state"> & { locked?: readonly string[] }, board: number, now: number, s: SquadsSettings = SQUADS): number {
  if (m.state !== "half" || !m.current) return 0;
  const d = m.current.duties.find((x) => x.board === board);
  if (d && m.locked && d.players.every((p) => m.locked!.includes(p))) return 0;
  const t = now - m.current.startedAt;
  return chipWindowsNow(m, board, s).reduce((sum, [a, b]) => sum + Math.max(0, b - Math.max(a, t)), 0);
}

/** A side's Time chips now: the match's, less those tapped on its moves this half. */
export function chipsLeft(m: Pick<LocalMatch, "chips" | "current">, side: Side): number {
  const mine = new Set((m.current?.duties ?? []).filter((d) => d.side === side).map((d) => d.board));
  return Math.max(0, (m.chips?.[side] ?? 0) - (m.current?.chips ?? []).filter((c) => mine.has(c.board)).length);
}

/**
 * Whether you may tap a Time chip now (Mercenary): your board's move is being thought about (your Relay move not
 * made; in Pairs and the final not everyone on it locked in), its time isn't up, and your squad has one.
 */
export function canTapChip(m: Pick<LocalMatch, "mode" | "chips" | "state" | "current" | "locked" | "visible">, playerId: string | null, now: number): boolean {
  if (m.mode !== "mercenary" || m.state !== "half" || !m.current || !playerId) return false;
  const d = m.current.duties.find((x) => x.players.includes(playerId));
  if (!d || now >= d.deadline || d.players.every((p) => m.locked.includes(p)) || (d.role === "move" && m.visible[playerId])) return false;
  return chipsLeft(m, d.side) > 0;
}

/**
 * A duty's free time (ms from the half's start) before its squad's bank drains: the server's (the match's free seconds,
 * and move replay's 0.5 s for each move played on that board since its player last played it: Eric, Nov 5), else the
 * match's free seconds. The same whether the replay is shown or not.
 */
export const dutyFreeMs = (m: Pick<LocalMatch, "delayMs">, d: Pick<NetDuty, "freeMs">): number => d.freeMs ?? m.delayMs;

/** The free time of the move on `board` this half (ms), before its squad's bank starts to drain (no board, or no move there: the match's). */
export function freeMs(m: Pick<LocalMatch, "delayMs"> & { current?: LocalMatch["current"] }, board?: number): number {
  const d = board === undefined ? undefined : m.current?.duties.find((x) => x.board === board);
  return d ? dutyFreeMs(m, d) : m.delayMs;
}

/** Move replay: the moves played on your board since you last played it (Relay and Pairs, coming back to it), this half. */
export function replayCount(d: Pick<NetDuty, "players" | "replay"> | null | undefined, playerId: string | null): number {
  if (!d || !playerId) return 0;
  const i = d.players.indexOf(playerId);
  return i < 0 ? 0 : (d.replay?.[i] ?? 0);
}

/**
 * The countdown tick (Eric, Nov 5: it "makes you panic"): only while your squad's real bank is running out, its last
 * `SQUADS_LOBBY.tickBankSeconds`, never in your move's free seconds (the delay), and only while you still have a move
 * to make. The whole second of bank left to tick for (one tick each), or null: no tick now.
 */
export function tickSecond(m: Pick<LocalMatch, "state" | "current" | "banks" | "delayMs" | "locked" | "lockedAt" | "sides">, me: string | null, now: number): number | null {
  if (!me || m.state !== "half" || !m.current || m.locked.includes(me)) return null;
  const d = m.current.duties.find((x) => x.players.includes(me));
  if (!d) return null;
  // (Still in the free seconds: the bank isn't running.)
  if (now < m.current.startedAt + dutyFreeMs(m, d)) return null;
  const bank = liveBank(m, d.side, now);
  if (bank <= 0 || bank > SQUADS_LOBBY.tickBankSeconds * 1000) return null;
  return Math.ceil(bank / 1000);
}

/** How many of a side's moves are draining its bank right now (2: Relay's two movers, twice as fast). */
export function drainRate(m: Pick<LocalMatch, "state" | "current" | "banks" | "delayMs" | "locked">, side: Side, now: number): number {
  if (m.state !== "half" || !m.current || m.banks[side] <= 0) return 0;
  const t = now - m.current.startedAt;
  const held = (board: number) => chipWindowsNow(m, board).some(([a, b]) => t >= a && t < b);
  return m.current.duties.filter((d) => d.side === side && t > dutyFreeMs(m, d) && !d.players.every((p) => m.locked.includes(p)) && now < d.deadline && !held(d.board)).length;
}

/** A squad's team clock for the screen: its bank now, sudden death, and whether it's running (draining). */
export interface SquadClock {
  squadId: number;
  bankMs: number;
  suddenDeath: boolean;
  /** Moves draining it now (0: still, 1, 2: twice as fast). */
  rate: number;
  /** The match it's playing, if any. */
  key: string | null;
}

/** Every squad's clock, now: a squad in a live match from the match (run down during a half), else the lobby's. */
export function squadClocks(clocks: readonly NetTeamClock[], matches: Iterable<LocalMatch>, now: number): SquadClock[] {
  const live = new Map<number, SquadClock>();
  for (const m of matches) {
    if (m.state === "over" || m.armageddon) continue;
    for (const side of [0, 1] as const) {
      const bankMs = liveBank(m, side, now);
      live.set(m.sides[side].squadId, { squadId: m.sides[side].squadId, bankMs, suddenDeath: bankMs <= 0, rate: drainRate(m, side, now), key: m.key });
    }
  }
  return clocks.map((c) => live.get(c.squadId) ?? { squadId: c.squadId, bankMs: c.bankMs, suddenDeath: c.suddenDeath, rate: 0, key: null });
}

/** The bracket match a squad is in now (playing, about to, or waiting for its opponent), else its last one. */
export function squadMatch(bracket: readonly NetBracketMatch[], squadId: number): NetBracketMatch | null {
  const mine = bracket.filter((b) => b.squads.includes(squadId));
  return mine.find((b) => b.state !== "over") ?? mine[mine.length - 1] ?? null;
}

/** Where a squad stands, in a few words: "Round 1 · v Knights", "Out · 5th–8th", "Champions", "Final · v Kings". */
export function standingLine(lobby: NetSquadsLobby, squadId: number): string {
  const sq = lobby.squads.find((s) => s.id === squadId);
  if (sq?.placement === 1) return "Champions";
  if (sq?.placement) return `Out · ${placementText(sq.placement)}`;
  const bm = squadMatch(lobby.bracket, squadId);
  if (!bm) return lobby.phase === "bracket" ? "In the bracket" : "Waiting";
  const other = bm.squads[0] === squadId ? bm.squads[1] : bm.squads[0];
  const round = ROUND_NAME[bm.round];
  if (bm.state === "over") return bm.winner === squadId ? `Through · won ${round}` : `Out in ${round}`;
  if (other === null) return `${round} · waiting`;
  return `${round} · v ${squadName(other)}`;
}

/**
 * Squads ordered for the standings: by how far each got (the champions; the final; round 2; round 1), a squad still
 * playing above one knocked out at the same stage, then by id.
 */
export function standingsOrder(lobby: NetSquadsLobby): number[] {
  const LEVEL: Record<SquadsPlacement, number> = { 1: 4, 2: 3, 3: 2, 5: 1 };
  const key = (id: number) => {
    const sq = lobby.squads.find((s) => s.id === id);
    if (sq?.placement) return LEVEL[sq.placement] * 2;
    return Math.max(0, ...lobby.bracket.filter((b) => b.squads.includes(id)).map((b) => b.round + 1)) * 2 + 1;
  };
  return lobby.squads.map((s) => s.id).sort((a, b) => key(b) - key(a) || a - b);
}

/**
 * The matches whose boards show as tiny boards: the latest round that has begun, its finished matches too (checked in the
 * winner's color), and every other match being played. A next round's match waiting out its break before its first half
 * (Nov 9: created the moment both its squads are known, 20 s ahead) joins when its round begins; until then the round
 * just played stays, results and all (it used to vanish within a second of your result).
 */
export function shownMatches(matches: readonly LocalMatch[]): LocalMatch[] {
  const begun = matches.filter((m) => m.state !== "break");
  const latest = Math.max(-1, ...(begun.length ? begun : matches).map((m) => m.round));
  return matches.filter((m) => m.round === latest || (m.state !== "over" && m.state !== "break")).sort((a, b) => a.round - b.round || a.index - b.index);
}

/** The moves a half added to board `i`, from its events (a forced move, a Relay move, a pair's or the final's move). */
export function movesOfHalf(events: readonly SquadsEvent[], i: number): string[] {
  return events.flatMap((e) => ((e.kind === "relay" || e.kind === "pair" || e.kind === "vote" || e.kind === "forced") && e.board === i ? [e.move] : []));
}

// ---------------- Squads v2: blocks and tokens ----------------

/** A side's block bank now: the match's, less the blocks it has placed this half (paid at once). */
/**
 * Blocks are part of this match for a side: Mercenary, and it came in with block points (none to start since Eric,
 * Oct 19: only the shop's, so never in round 1). Once spent, still part of it ("No block points left").
 */
export function hasBlocks(m: Pick<LocalMatch, "mode" | "blockBanks" | "kit" | "blocks" | "placed">, side: Side): boolean {
  if (m.mode === "classic") return false;
  return m.blockBanks[side] > 0 || (m.kit?.[side]?.blocks ?? 0) > 0 || m.blocks.some((b) => b.side === side) || m.placed.some((b) => b.side === side);
}

export function blockBankNow(m: Pick<LocalMatch, "blockBanks" | "placed">, side: Side): number {
  return m.blockBanks[side] - m.placed.filter((b) => b.side === side).reduce((t, b) => t + b.cost, 0);
}

/** The blocks on a board now: those in effect this half, and those placed this half (for the other side's next turn). */
export function blocksShown(m: Pick<LocalMatch, "blocks" | "placed">, board: number): SquadsBlock[] {
  return [...m.blocks, ...m.placed].filter((b) => b.board === board);
}

const PIECE_LETTER = { p: "", n: "N", b: "B", r: "R", q: "Q", k: "K" } as const;

/** A blocked move in a few characters: "Ng8–f6", "e7–e5", castling "O-O" or "O-O-O". */
export function blockName(b: Pick<SquadsBlock, "move" | "piece">): string {
  if (b.piece === "k") return b.move[2] === "g" ? "O-O" : "O-O-O";
  return `${PIECE_LETTER[b.piece]}${b.move.slice(0, 2)}–${b.move.slice(2, 4)}`;
}

/**
 * The position whose engine lines help choose a block (Cheat lines while blocking): the other squad's moves after your
 * squad's (your own pick or move if you've made one, else your partner's or a teammate's), or with nobody's yet, the
 * position with the move handed over (a "null move": their threats as things stand). Null if that can't be made (in
 * check: handing over the move would leave your king in check).
 */
export function blockCheatFen(fen: string, ownMove: string | null, apply: (fen: string, move: string) => string, inCheck: (fen: string) => boolean): string | null {
  if (ownMove) {
    try {
      return apply(fen, ownMove);
    } catch {
      return null;
    }
  }
  if (inCheck(fen)) return null;
  const parts = fen.split(" ");
  parts[1] = parts[1] === "w" ? "b" : "w";
  parts[3] = "-";
  return parts.join(" ");
}

/** A same-move token's move in the breakdown (its SAN in the position it was played in). */
const sanOf = (fen: string, move: string) => {
  try {
    return toSan(fen, move);
  } catch {
    return move;
  }
};

/**
 * A token use in the post-match breakdown, in plain words with numbers: "Rxd4: refunded, every other move lost at
 * least 2.1 pawns"; "e5: not refunded, Nf3 was within 0.3"; "e5: waiting for the judge".
 */
export function tokenWords(u: Pick<TokenUse, "fen" | "move" | "verdict">): string {
  const move = sanOf(u.fen, u.move);
  const v = u.verdict;
  if (!v) return `${move}: waiting for the judge`;
  const rival = v.rival ? sanOf(u.fen, v.rival) : null;
  const pawns = (x: number | undefined) => `${(x ?? 0).toFixed(1)} ${x === 1 ? "pawn" : "pawns"}`;
  switch (v.why) {
    case "only_move":
      return `${move}: refunded, every other move lost at least ${pawns(v.pawns)}`;
    case "close":
      return v.mate ? `${move}: not refunded, ${rival} mates too` : v.pawns ? `${move}: not refunded, ${rival} was within ${(v.pawns ?? 0).toFixed(1)}` : `${move}: not refunded, ${rival} was just as good`;
    case "better":
      return `${move}: not refunded, ${rival} was better by ${v.atLeast ? "at least " : ""}${pawns(v.pawns)}`;
    case "unranked":
      return `${move}: not refunded, the judge couldn't rank the other moves`;
    case "no_judge":
      return `${move}: not refunded, no device could judge it`;
  }
}

/** The match on screen for a player: their squad's live one, else (spectating) the latest live match, final first. */
export function matchFor(matches: readonly LocalMatch[], squadId: number | null): LocalMatch | null {
  if (squadId !== null) {
    const mine = matches.filter((m) => m.sides.some((s) => s.squadId === squadId));
    const live = mine.find((m) => m.state !== "over");
    if (live) return live;
  }
  return null;
}

/**
 * "Cheat lines" (test controls only, Eric Oct 12): the position whose engine lines to show, or null for no button. Only
 * for a test player (the server's `welcome` says `test`: an admin, or SQUADS_TEST), and only while they choose
 * something: their Relay move, a Pairs or final pick, a block (the position is the picking side's, so its top moves
 * are the ones worth blocking), or Armageddon's colors.
 */
export function cheatLinesAt(test: boolean, s: { choosing: boolean; colourChoice: boolean; fen: string }): string | null {
  return test && (s.choosing || s.colourChoice) ? s.fen : null;
}

/** The colors of the cheat lines, best first (the power-up hints' own). */
export const CHEAT_BRUSHES = ["green", "blue", "yellow"] as const;

/**
 * A line's evaluation for the side to move, in pawns ("+0.8"), or a mate ("#3"; "#-2": the mover is mated). The engine
 * gives an expected score (win + half the draws); this turns it back into pawns on Stockfish's scale, where +1.00 is
 * about a 50% win (an expected score of about 0.75): approximate, and enough to rank and compare.
 */
export function cheatEval(t: Pick<MoveScore, "expected" | "mate">): string {
  if (t.mate !== undefined) return `#${t.mate}`;
  const e = Math.min(0.999, Math.max(0.001, t.expected));
  const pawns = Math.max(-9.9, Math.min(9.9, Math.log(e / (1 - e)) / Math.log(3)));
  const r = Math.round(pawns * 10) / 10;
  return r === 0 ? "0.0" : `${r > 0 ? "+" : "−"}${Math.abs(r).toFixed(1)}`;
}

/** The cheat lines as the board's arrows: best first, colored by rank, each labeled with its evaluation. */
export function cheatArrows(top: readonly Pick<MoveScore, "move" | "expected" | "mate">[]): Arrow[] {
  return top.slice(0, CHEAT_BRUSHES.length).map((t, i) => ({ move: t.move, brush: CHEAT_BRUSHES[i]!, label: cheatEval(t) }));
}

// ---------------- Mercenary ----------------

/** The lobby's mode (Classic until the Mode vote says otherwise). */
export const lobbyMode = (lobby: Pick<NetSquadsLobby, "rules"> | null): SquadsMode => modeOf(lobby?.rules);

/** A squad's wallet (Mercenary), if any. */
export const walletOf = (wallets: readonly NetWallet[], squadId: number | null | undefined): NetWallet | null => wallets.find((w) => w.squadId === squadId) ?? null;

/** Each item's name and what it does, in one line, with its numbers from settings. */
export function itemText(item: MercItem, s: SquadsSettings = SQUADS): { name: string; line: string; one: string } {
  const c = s.mercenary;
  // (Numbers and units never split across lines.)
  switch (item) {
    case "stockfish":
      return { name: "Stockfish token", one: "a Stockfish token", line: `Your top ${c.stockfish.lines} moves for one decision, with their evaluations. Never theirs.` };
    case "blocks":
      return { name: "Block points", one: `${c.blockPoints} block points`, line: `+${c.blockPoints} block points.` };
    case "shield":
      return { name: "Shield", one: "a shield", line: "Cancels the next block against you. They still pay for it." };
    case "chip":
      return { name: "Time chip", one: "a Time chip", line: `Tap it on your move: +${c.chipSeconds}\u00a0s for that move. Kept until used; hold ${c.items.chip.cap}.` };
  }
}

/** One item in a squad's shop: its price now, how many are in the cart, the round's cap, and whether one can be bought. */
export interface ShopRow {
  item: MercItem;
  price: number;
  count: number;
  cap: number;
  /** Bought this tournament (each raised the price). */
  bought: number;
  /** In the cart now (what "−" can put back; `count` adds the Time chips held). */
  inCart: number;
  can: boolean;
  why: "cap" | "coins" | null;
}

/** The shop's rows for a wallet, strongest item first. */
export function shopRows(w: Pick<NetWallet, "coins" | "bought" | "cart"> & { chips?: number }, s: SquadsSettings = SQUADS): ShopRow[] {
  return MERC_ITEMS.map((item) => {
    const price = nextPrice(w, item, s);
    const cap = s.mercenary.items[item].cap;
    // (Time chips: those held count against the cap, kept from round to round.)
    const count = (w.cart[item] ?? 0) + (item === "chip" ? (w.chips ?? 0) : 0);
    const why = count >= cap ? "cap" : w.coins < price ? "coins" : null;
    return { item, price, count, cap, bought: w.bought[item] ?? 0, inCart: w.cart[item] ?? 0, can: !why, why };
  });
}

/** A side's Stockfish tokens now: the match's, less those its players used this half. */
export function stockfishLeft(m: Pick<LocalMatch, "stockfish" | "assisting">, side: Side): number {
  return (m.stockfish?.[side] ?? 0) - m.assisting.filter((a) => a.side === side).length;
}

/** The Stockfish token's lines on your screen this half: one used on your board that shows to you (yours; the final, your squad's). */
export function myAssist(m: Pick<LocalMatch, "assisting">, board: number, playerId: string | null): AssistUse | null {
  return (playerId && m.assisting.find((a) => a.board === board && a.shownTo.includes(playerId))) || null;
}

/**
 * Whether you may use a Stockfish token now (Mercenary): your own decision this half (your move not yet made, your
 * pick or vote not locked), your squad has one left, and none is on your screen already.
 */
export function canUseStockfish(m: Pick<LocalMatch, "mode" | "stockfish" | "assisting" | "state" | "current" | "locked" | "visible">, playerId: string | null): boolean {
  if (m.mode !== "mercenary" || m.state !== "half" || !m.current || !playerId) return false;
  const d = m.current.duties.find((x) => x.players.includes(playerId));
  if (!d || m.locked.includes(playerId) || (d.role === "move" && m.visible[playerId])) return false;
  if (myAssist(m, d.board, playerId)) return false;
  return stockfishLeft(m, d.side) > 0;
}

/** The coin count in words for the screen: "1,240". */
export const coinText = (n: number): string => Math.max(0, Math.round(n)).toLocaleString("en");

/** A pick tag's landing square (column and row as drawn, from the top left) and its size in px. */
export interface PickTagBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Where the final's name tags go on a board `board` px wide (Dec 23): each centered over its square's top edge, held inside the board, and
 * moved to the nearest free place beside, above or below the tags before it when one is there (below counts double, as it covers the
 * square itself). A tag's place depends only on those before it, so a new one never moves them.
 */
export function placePickTags(tags: readonly PickTagBox[], board: number): { left: number; top: number }[] {
  const GAP = 1;
  /** How far a tag reaches into its square. */
  const OVER = 7;
  const sq = board / 8;
  const placed: { left: number; top: number; w: number; h: number }[] = [];
  for (const { x, y, w, h } of tags) {
    const left = Math.max(0, Math.min(board - w, (x + 0.5) * sq - w / 2));
    const top = Math.max(0, Math.min(board - h, y * sq + OVER - h));
    const lefts = [left, ...placed.flatMap((p) => [p.left - GAP - w, p.left + p.w + GAP])];
    const tops = [top, ...placed.flatMap((p) => [p.top - GAP - h, p.top + p.h + GAP])];
    const free = (l: number, t: number) =>
      l >= 0 && l + w <= board && t >= 0 && t + h <= board && placed.every((p) => l + w + GAP <= p.left || l >= p.left + p.w + GAP || t + h + GAP <= p.top || t >= p.top + p.h + GAP);
    const cost = (l: number, t: number) => Math.abs(l - left) + (t < top ? top - t : 2 * (t - top));
    let best = { left, top };
    let least = Infinity;
    for (const l of lefts)
      for (const t of tops)
        if (cost(l, t) < least && free(l, t)) {
          best = { left: l, top: t };
          least = cost(l, t);
        }
    placed.push({ ...best, w, h });
  }
  return placed.map(({ left, top }) => ({ left, top }));
}
