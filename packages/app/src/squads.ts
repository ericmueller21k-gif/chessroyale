import { deviceNow } from "./device-time.ts";
import { LEAVING, MATCH_LINK, SQUADS, type BossDifficultyId, type ItemLook, type MercItem } from "@chessroyale/core";
import { toSan, type MoveScore, type UciEngine } from "@chessroyale/chess";
import {
  SQUADS_PROTOCOL,
  type Colour,
  type NetParty,
  type NetSquadsHalf,
  type NetSquadsLobby,
  type NetSquadsMatch,
  type NetSquadsVote,
  type NetTeamClock,
  type PartyClientMessage,
  type PartyServerMessage,
  type SquadsClientMessage,
  type SquadsPlacement,
  type AssistError,
  type ChipError,
  type BlockError,
  type BlockLift,
  type NetWallet,
  type ShopError,
  type SquadsBlock,
  type SquadsServerMessage,
} from "@chessroyale/chess/squads";
import { account, beforeSignOut, playerName } from "./account.ts";
import { MatchLink, ServerClock, partingWord } from "./link.ts";
import { crumb } from "./problems.ts";
import { t, type Key } from "./i18n/index.ts";
import { listed } from "./i18n/list.ts";
import { fromServer } from "./i18n/server-line.ts";
import { enginePool, engineSpeed } from "./engine.ts";
import { showBanNotice } from "./components/FairPlay.tsx";
import { play } from "./sound.ts";
import { partyFill, queuePool } from "./test-switches.ts";
import { byOfHalf } from "./move-replay.ts";
import { LOW_BANK_MS, blockName, coinText, dutyOf, itemText, liveBank, movesOfHalf, sideIn, squadName, squadOf, tickSecond, type LocalBoard, type LocalMatch } from "./squads-view.ts";

/**
 * Squads on this device (docs/areas/squads.md, "The screens"): the lobby's socket and everything the screens draw from
 * it, a party's socket, the solo queue and the test lobby. The server runs every rule (squads-lobby.ts); this keeps
 * what it said, in local time, answers its bot work with this device's engines, and makes the mode's few sounds.
 */

const device = (): "phone" | "computer" => (matchMedia("(pointer: coarse)").matches ? "phone" : "computer");
const wsBase = () => `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}`;

function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // No storage: no rejoining.
  }
}
function stored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

/** This device's seat in a Squads lobby (its token): kept to rejoin, forgotten once done. */
const seatKey = (code: string) => `brc.squads.${code.toUpperCase()}`;
/** The Squads lobby this device is in (opening the app from scratch goes back to it). */
const CURRENT_KEY = "brc.squads.current";
export const squadsSeat = (code: string) => stored(seatKey(code));
export const currentSquads = () => {
  const c = stored(CURRENT_KEY);
  return c && /^[A-Z2-9]{5}$/.test(c) && squadsSeat(c) ? c : null;
};
/** The party's pass you came into this lobby with, kept beside the seat: a reload still goes "Back to your party" after it (Dec 30). */
const seatPartyKey = (code: string) => `${seatKey(code)}.party`;
export function forgetSquads(code: string) {
  store(seatKey(code), null);
  store(seatPartyKey(code), null);
  if (stored(CURRENT_KEY) === code) store(CURRENT_KEY, null);
}

/** GET /api/squads/lobby/CODE: open and its phase; null when it can't tell (offline). */
export async function squadsStatus(code: string): Promise<{ open: boolean; phase?: NetSquadsLobby["phase"] } | null> {
  try {
    const res = await fetch(`/api/squads/lobby/${encodeURIComponent(code)}`, { signal: AbortSignal.timeout(5000) });
    if (res.status !== 200 && res.status !== 404) return null;
    const body = (await res.json()) as { open?: boolean; phase?: NetSquadsLobby["phase"] };
    return typeof body.open === "boolean" ? { open: body.open, phase: body.phase } : null;
  } catch {
    return null;
  }
}

/** The answer to PLAY (the Squads queue) and a test lobby: a lobby's code, or why not. */
export type SquadsSeatAnswer = { code: string } | { error: string } | { banned: true } | { busy: true; waitSeconds: number };

/**
 * PLAY in Squads: the solo queue (the matchmaker seats you in a lobby filling up; bots fill the rest after the fill
 * time). Servers busy: in line, asking again as told (`onBusy` says how long), until `cancelled()`.
 */
export async function squadsQueue(onBusy: (waitSeconds: number) => void, cancelled: () => boolean): Promise<SquadsSeatAnswer | null> {
  const q = new URLSearchParams();
  // (?pool=NAME: a queue of its own, a test switch.)
  const pool = queuePool();
  if (pool) q.set("pool", pool);
  for (;;) {
    const res = await fetch(`/api/squads/play${q.size ? `?${q}` : ""}`, { method: "POST" }).catch(() => null);
    if (cancelled()) return null;
    if (!res) return { error: t("notices.offline") };
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string; busy?: boolean; ticket?: string; waitSeconds?: number; retryMs?: number; banned?: boolean };
    if (body.banned) return { banned: true };
    if (body.code) return { code: body.code };
    if ((body.busy && body.ticket) || res.status === 429) {
      if (body.ticket) q.set("ticket", body.ticket);
      onBusy(body.waitSeconds ?? 30);
      await new Promise((r) => setTimeout(r, Math.max(1000, body.retryMs ?? 3000)));
      if (cancelled()) return null;
      continue;
    }
    return { error: fromServer(body.message) ?? t("notices.noMatch") };
  }
}

/**
 * Test controls: a test lobby from the first vote (`votes`: bots in every other seat at once), or straight at Relay,
 * Pairs or the final (admins; anyone where SQUADS_TEST is on). `extra`: the link's own test options, passed on (`fen`:
 * the first round's position; `bots=strong`; `seat=white`: you play White on your first board; `mode=mercenary` or
 * `classic`: that mode, no Mode vote; `blockPoints=5`: every squad starts every match with them, Mercenary).
 */
export async function squadsTestLobby(start: "votes" | "relay" | "pairs" | "final", clock?: string | null, extra?: URLSearchParams): Promise<SquadsSeatAnswer> {
  const q = new URLSearchParams({ start });
  if (clock) q.set("clock", clock);
  for (const k of ["fen", "bots", "seat", "mode", "blockPoints"]) {
    const v = extra?.get(k);
    if (v) q.set(k, v);
  }
  try {
    const res = await fetch(`/api/squads/lobby?${q}`, { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    if (body.code) return { code: body.code };
    return { error: res.status === 404 ? "Test lobbies are for admins." : (body.message ?? "Couldn't make a test lobby.") };
  } catch {
    return { error: t("notices.offline") };
  }
}

/**
 * A note for the screen, shown for a moment: a choice or block refused (the rules' reason, in words: `kind` "no"), or
 * news (a block placed or lifted, a token refunded: "news").
 */
export interface SquadsNote {
  /** (Read as it's drawn: a message can come before the match's words are here.) */
  text: () => string;
  at: number;
  kind?: "no" | "news";
}

/** A short banner over one board of one match (both squads see it). */
export interface SquadsBanner {
  key: string;
  board: number;
  text: () => string;
  at: number;
  kind?: "brilliant" | "shield";
}

const bannerKey = (key: string, board: number) => `${key}:${board}`;

const REFUSED: Record<string, Key> = {
  no_tokens: "squads.noNoTokens",
  blocked: "squads.noBlocked",
  illegal: "squads.noIllegal",
  late: "squads.noLate",
  no_duty: "squads.noNoDuty",
  already_moved: "squads.noAlreadyMoved",
  match_over: "squads.noMatchOver",
  stale: "squads.noStale",
};

const ASSIST_REFUSED: Record<AssistError | "late" | "stale", Key> = {
  no_tokens: "squads.assistNoNoTokens",
  shown: "squads.assistNoShown",
  locked: "squads.assistNoLocked",
  already_moved: "squads.noAlreadyMoved",
  no_duty: "squads.noNoDuty",
  match_over: "squads.noMatchOver",
  late: "squads.noLate",
  stale: "squads.noStale",
};

const CHIP_REFUSED: Record<ChipError, Key> = {
  no_chips: "squads.chipNoNoChips",
  done: "squads.chipNoDone",
  late: "squads.noLate",
  no_duty: "squads.chipNoNoDuty",
  match_over: "squads.noMatchOver",
  stale: "squads.chipNoStale",
};

const SHOP_REFUSED: Record<ShopError, Key> = {
  closed: "squads.shopNoClosed",
  cap: "squads.shopNoCap",
  coins: "squads.shopNoCoins",
  none: "squads.shopNoNone",
  unknown_item: "squads.shopNoUnknownItem",
};

const BLOCK_REFUSED: Record<BlockError | "late" | "stale", Key> = {
  block_taken: "squads.blockNoBlockTaken",
  bank: "squads.blockNoBank",
  king: "squads.blockNoKing",
  not_a_move: "squads.blockNoNotAMove",
  no_piece: "squads.blockNoNoPiece",
  locked: "squads.blockNoLocked",
  already_moved: "squads.noAlreadyMoved",
  no_duty: "squads.blockNoNoDuty",
  late: "squads.noLate",
  stale: "squads.noStale",
  match_over: "squads.noMatchOver",
};

/**
 * One Squads lobby on this device: its socket (reconnecting with this device's seat), and the lobby, the vote, every
 * match, every squad's clock, your placement and the results, all in local time. The screens read it and call its
 * actions; `subscribe` tells them when it changed.
 */
export class SquadsClient {
  myId: string | null = null;
  /** You may use the test controls (an admin, or SQUADS_TEST on). */
  test = false;
  /** "Cheat lines" switched on (test controls only): the engine's top moves wherever you choose, until switched off. */
  cheatLines = false;
  lobby: NetSquadsLobby | null = null;
  vote: NetSquadsVote | null = null;
  readonly matches = new Map<string, LocalMatch>();
  clocks: NetTeamClock[] = [];
  placed: { squadId: number; placement: SquadsPlacement; coins: number; crates: number; recorded: boolean; why?: "daily"; underHalf?: true } | null = null;
  results: Record<number, SquadsPlacement> | null = null;
  /** What each person wears (sent once per player: the last one seen is kept). */
  readonly looks = new Map<string, ItemLook>();
  /** Can't join (full, started, an old app): the message. */
  error: string | null = null;
  /** The lobby has ended or closed (or is gone): the app goes home. */
  gone: string | null = null;
  /** You left (Leave, queue again): the socket is closed. */
  left = false;
  /** A resign sent (mid-bracket, your squad still in), the server's word not yet back. */
  resigning = false;
  /** You resigned: what went on your record (a loss at the worst place your squad could still finish). */
  resigned: { placement: SquadsPlacement; players: number } | null = null;
  private resignTimer: ReturnType<typeof setTimeout> | null = null;
  /**
   * Your choice and lock as sent, shown at once until the server's "choices" carry them (or "choiceNo" takes them back):
   * a Relay move stays on your board, a pick never blinks out when someone else's choice arrives first.
   */
  private mine: { key: string; seq: number; move: string; lock: boolean } | null = null;
  /** `mine` as a reconnect was welcomed: sent again if the server's match doesn't have it. */
  private unheard: SquadsClient["mine"] = null;
  /** Each match's choices and locks as the server last said (the screen shows them with `mine` on top). */
  private server = new Map<string, { visible: Record<string, string>; locked: string[] }>();
  note: SquadsNote | null = null;
  /**
   * The latest short banner over each board (by `bannerKey`): a block placed or lifted, a shield, a brilliant move (both
   * squads see it). One per board, so an event on another board or in another match never cuts a board's banner short
   * (it did: docs/decisions/2026-10-16-flaky-e2e-batch-3.md).
   */
  banners: Record<string, SquadsBanner> = {};
  /** Mercenary: a Time chip just tapped (both squads see "+30 s" on that squad's clock for a moment). */
  chipFlash: { key: string; board: number; side: 0 | 1; by: string; at: number } | null = null;
  /** Mercenary: every squad's wallet and shop (empty in Classic). */
  wallets: NetWallet[] = [];
  /** Mercenary: purchases in your squad's shop as they happen (by whom), newest last. */
  shopLog: { by: string; item: MercItem; price: number; undo: boolean; at: number }[] = [];
  /** Mercenary: catch-up coins your squad was given (shown in the shop), by round of the match they came with. */
  catchUp: { coins: number; against: number; at: number } | null = null;
  /** Your party's pass in this lobby (you sit with your party). */
  readonly party: string | null;
  /** The match the screen shows on its big board (whose squads' sudden death is heard). */
  focus: string | null = null;
  /**
   * Who's watching (Oct 14): the viewers of the board this screen shows, as the server last said ("r0m1/2" → the
   * people showing it full size, you and its own players included: the screen leaves them out). The server sends only
   * the board you show; a list is replaced only when it changes.
   */
  readonly viewers = new Map<string, readonly string[]>();
  /** The board this screen shows full size, as told to the server ("r0m1/2"; null: none). */
  private viewing: string | null = null;
  /** The socket to the lobby: reconnected when it drops (link.ts). */
  private readonly link = new MatchLink({
    label: "squads",
    url: () => this.url,
    opened: () => {
      this.clock.fresh();
      this.send(this.hello());
    },
    message: (data) => this.onMessage(JSON.parse(data) as SquadsServerMessage),
    // (A lobby that's gone refuses every connection.)
    refused: async () => {
      const s = await squadsStatus(this.code);
      if (!s || s.open || this.closed) return false;
      this.goneNow(t("notices.matchEnded"));
      return true;
    },
    changed: () => this.emit(),
    // (Back on the page: the match as it stands, so its clock is right.)
    woke: () => {
      if (!this.lobby || this.lobby.phase === "waiting" || this.lobby.phase === "results" || this.placed || this.left) return false;
      this.sync();
      return null;
    },
  });
  private get closed(): boolean {
    return this.link.closed;
  }
  /** The connection dropped and is being made again: the screens say "Reconnecting…". */
  get reconnecting(): boolean {
    return this.link.downShown;
  }
  private readonly clock = new ServerClock();
  private get url(): string {
    return `${wsBase()}/api/squads/lobby/${this.code}/ws`;
  }
  private hello(): SquadsClientMessage & { token?: string } {
    const token = squadsSeat(this.code) ?? undefined;
    return { t: "hello", v: SQUADS_PROTOCOL, token, name: playerName(), device: device(), ...(this.party && !token ? { party: this.party } : {}), look: account().profile?.locker?.look ?? {} };
  }
  /** Leave, now, or with no connection once there is one, as this seat (link.ts). */
  private sayLeave() {
    const hello = this.hello();
    if (this.link.open || this.closed || !hello.token) return this.send({ t: "leave" });
    partingWord(this.url, hello, { t: "leave" });
  }
  private listeners = new Set<() => void>();
  private ticker: ReturnType<typeof setInterval> | null = null;

  constructor(
    readonly code: string,
    opts: { party?: string | null } = {},
  ) {
    this.party = opts.party ?? stored(seatPartyKey(code));
  }

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((l) => l());
  }

  private viewerListeners = new Set<() => void>();
  /** Who's watching changed (`viewers`): told to the pawns over the board alone, not to `subscribe`'s screens. */
  onViewers(fn: () => void): () => void {
    this.viewerListeners.add(fn);
    return () => this.viewerListeners.delete(fn);
  }

  /** Server time → this device's. */
  local(t: number): number {
    return t - this.clock.offset;
  }

  get me() {
    return this.lobby?.players.find((p) => p.id === this.myId) ?? null;
  }
  get mySquad() {
    return squadOf(this.lobby, this.myId);
  }
  nameOf(id: string): string {
    return this.lobby?.players.find((p) => p.id === id)?.name ?? "?";
  }
  /** This page was opened on the lobby's results (reloaded there): what you earned shows as it ended, never counted up again (Dec 31). */
  backAtEnd = false;
  /**
   * A match is decided and its last move is still being shown (the server closes the match as that half is played, its placements with it): the
   * final's, before the results; your squad's, before the knocked-out card. Both came over the move itself until Dec 31.
   */
  landing(of: (m: LocalMatch) => boolean): boolean {
    return [...this.matches.values()].some((m) => m.state === "show" && !!m.result && m.result.winner !== null && of(m));
  }
  /** A bot is playing this seat now: a bot's own, or a person's it took over (until they're back). */
  botPlays(id: string): boolean {
    const p = this.lobby?.players.find((x) => x.id === id);
    return !!p && (p.isBot || p.botPlays);
  }
  /** A signed-in person's badge (their 1 v 1 tier's emblem and their rating); null for a bot or a guest. */
  badgeOf(id: string): { emblem: string | null; rating: number | null } | null {
    return this.lobby?.players.find((p) => p.id === id)?.badge ?? null;
  }

  connect() {
    if (this.closed) return;
    this.link.connect();
    if (!this.ticker) this.ticker = setInterval(() => this.tick(), 100);
  }

  private goneNow(why: string) {
    this.gone = why;
    forgetSquads(this.code);
    this.dispose();
    this.emit();
  }

  dispose() {
    this.link.dispose();
    if (this.resignTimer && !this.resigning) clearTimeout(this.resignTimer);
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
  }

  /** (Protected, with `onMessage`: the tutorial's stand-in answers on the device, tutorial/squads/client.ts.) */
  protected send(msg: SquadsClientMessage) {
    this.link.send(msg);
  }

  // ---------------- Actions ----------------

  castVote(option: number) {
    if (!this.vote || !this.myId) return;
    // (Yours shows at once; the server's voteCast confirms it.)
    const at = Date.now();
    const mine = { playerId: this.myId, option, at, squad: this.mySquad?.id ?? 0 };
    this.vote = { ...this.vote, votes: [...this.vote.votes.filter((v) => v.playerId !== this.myId), mine] };
    this.send({ t: "vote", key: this.vote.key, option });
    this.emit();
  }

  /** Your move (Relay), pick or block (Pairs, the final). A Relay move shows on your board at once. */
  choose(key: string, move: string) {
    const m = this.matches.get(key);
    if (!m?.current || !this.myId) return;
    const d = dutyOf(m, this.myId);
    if (!d) return;
    const seq = m.current.seq;
    // (A Relay move is made once.)
    if (d.duty.role === "move" && m.visible[this.myId]) return;
    this.mine = { key, seq, move, lock: d.duty.role === "move" };
    m.choiceAt = { ...m.choiceAt, [this.myId]: Date.now() };
    this.send({ t: "choose", key, seq, move });
    crumb(`move ${move}`);
    this.showChoices(m);
    this.emit();
  }

  /**
   * Block one of the other squad's moves on your board this half (from and to: "g8f6"), paid from your squad's bank:
   * the server tells everyone at once ("block"), or says why not ("blockNo").
   */
  block(key: string, board: number, move: string) {
    const m = this.matches.get(key);
    if (!m?.current || !this.myId) return;
    const d = dutyOf(m, this.myId);
    if (!d || d.duty.board !== board || m.placed.some((b) => b.board === board && b.move === move)) return;
    this.send({ t: "block", key, seq: m.current.seq, board, move });
    crumb(`block ${move}`);
  }

  /** Lock in your pick (the half ends early once everyone with a duty has). */
  lock(key: string) {
    const m = this.matches.get(key);
    if (!m?.current || !this.myId || !m.visible[this.myId]) return;
    const seq = m.current.seq;
    if (this.mine?.key === key && this.mine.seq === seq) this.mine = { ...this.mine, lock: true };
    else this.mine = { key, seq, move: m.visible[this.myId]!, lock: true };
    this.send({ t: "lock", key, seq });
    this.showChoices(m);
    this.emit();
  }

  /** Mercenary: use one of your squad's Stockfish tokens on your decision this half (the server says yes: "assist"). */
  useStockfish(key: string) {
    const m = this.matches.get(key);
    if (!m?.current) return;
    this.send({ t: "assist", key, seq: m.current.seq });
  }

  /** Mercenary: tap one of your squad's Time chips on your board's move (the server says yes: "chip", to everyone). */
  tapChip(key: string) {
    const m = this.matches.get(key);
    const d = m?.current?.duties.find((x) => x.players.includes(this.myId ?? ""));
    if (!m?.current || !d) return;
    this.send({ t: "chip", key, seq: m.current.seq, seen: (m.current.chips ?? []).filter((c) => c.board === d.board).length });
  }

  /** Mercenary: buy one of an item for your squad's next match (or put one back), from your squad's wallet. */
  buy(item: MercItem, undo = false) {
    this.send(undo ? { t: "unbuy", item } : { t: "buy", item });
  }

  armageddon(key: string, colour: Colour) {
    this.send({ t: "armageddon", key, colour });
  }

  nextRound() {
    this.send({ t: "nextRound" });
  }

  /** Test controls only: "Cheat lines" on or off (on this device; nothing is sent). */
  toggleCheatLines() {
    this.cheatLines = this.test && !this.cheatLines;
    this.emit();
  }

  reclaim() {
    this.send({ t: "reclaim" });
  }

  /** Leave: before the lobby fills your seat is free again; after, you go (a bot takes your seat if your squad still plays). */
  leave() {
    this.sayLeave();
    this.left = true;
    forgetSquads(this.code);
    // (No reconnecting from here on: the server closes the socket, and a new hello without the seat's token would take a
    // new seat. A moment for the message to go before this side closes it.)
    this.link.end();
    setTimeout(() => this.dispose(), 150);
    this.emit();
  }

  /**
   * Resign (LEAVING in settings.ts): mid-bracket, with your squad still in, you leave the lobby for good: a loss on
   * your record (the worst place your squad can still finish) and a bot plays your seat. The server says what it
   * recorded ("left"), then closes the socket; with no word in LEAVING.confirmWaitMs, you're simply gone.
   */
  resign() {
    this.sayLeave();
    forgetSquads(this.code);
    this.link.end();
    this.resigning = true;
    this.emit();
    this.resignTimer = setTimeout(() => {
      if (!this.resigning) return;
      this.resigning = false;
      this.left = true;
      this.dispose();
      this.emit();
    }, LEAVING.confirmWaitMs);
  }

  sync() {
    this.send({ t: "sync" });
  }

  /**
   * The board this screen shows full size (null: none), told to the server only when it changes, and again after a
   * reconnect (the server forgets who watches what when a socket goes).
   */
  view(key: string | null, board = 0) {
    const at = key === null ? null : `${key}/${board}`;
    if (at === this.viewing) return;
    this.viewing = at;
    this.sendView();
  }

  private sendView() {
    const at = this.viewing;
    const cut = at ? at.lastIndexOf("/") : -1;
    this.send(at ? { t: "view", key: at.slice(0, cut), board: Number(at.slice(cut + 1)) } : { t: "view", key: null });
  }

  // ---------------- Messages ----------------

  /**
   * What the screen shows of a match's live choices: the server's, with yours as sent on top until the server has them.
   * Who locked in when (first seen here) runs the team clocks; when each choice last changed, the live arrows.
   */
  private showChoices(m: LocalMatch) {
    const srv = this.server.get(m.key) ?? { visible: {}, locked: [] };
    const visible = { ...srv.visible };
    const locked = new Set(srv.locked);
    const mine = this.mine;
    if (mine && this.myId && mine.key === m.key && mine.seq === m.current?.seq) {
      if (srv.visible[this.myId] === mine.move && (!mine.lock || srv.locked.includes(this.myId))) this.mine = null;
      else {
        visible[this.myId] = mine.move;
        if (mine.lock) locked.add(this.myId);
        else locked.delete(this.myId);
      }
    }
    const now = Date.now();
    for (const [id, mv] of Object.entries(visible)) if (m.visible[id] !== mv && id !== this.myId) m.choiceAt = { ...m.choiceAt, [id]: now };
    for (const id of locked) if (m.lockedAt[id] === undefined) m.lockedAt = { ...m.lockedAt, [id]: now };
    m.visible = visible;
    m.locked = [...locked];
  }

  /** The server's choices and locks for a match's half (from "match" or "choices"). */
  private serverChoices(m: LocalMatch, visible: Record<string, string>, locked: readonly string[]) {
    this.server.set(m.key, { visible: { ...visible }, locked: [...locked] });
    this.showChoices(m);
  }

  /** A new half (or a half played): nothing chosen yet, no blocks placed. */
  private freshHalf(m: LocalMatch) {
    this.server.set(m.key, { visible: {}, locked: [] });
    if (this.mine?.key === m.key) this.mine = null;
    m.visible = {};
    m.locked = [];
    m.lockedAt = {};
    m.choiceAt = {};
    m.placed = [];
    m.assisting = [];
  }

  private localHalf(h: NetSquadsHalf | null): NetSquadsHalf | null {
    if (!h) return null;
    return {
      ...h,
      startedAt: this.local(h.startedAt),
      duties: h.duties.map((d) => ({ ...d, deadline: this.local(d.deadline) })),
      scouts: h.scouts.map((d) => ({ ...d, deadline: this.local(d.deadline) })),
    };
  }

  private localMatch(m: NetSquadsMatch, moves: (i: number) => string[], by: (i: number, moves: string[]) => string[][] = (_, mv) => mv.map(() => [])): LocalMatch {
    return {
      ...m,
      startsAt: m.startsAt === null ? null : this.local(m.startsAt),
      current: this.localHalf(m.current),
      ...(m.armageddonChoice ? { armageddonChoice: { ...m.armageddonChoice, until: this.local(m.armageddonChoice.until) } } : {}),
      boards: m.boards.map((b, i): LocalBoard => {
        const mv = moves(i);
        return { ...b, moves: mv, by: by(i, mv) };
      }),
      visible: {},
      locked: [],
      lockedAt: {},
      choiceAt: {},
      placed: [],
      blockAt: {},
      last: null,
      assisting: [],
    };
  }

  private localLobby(l: NetSquadsLobby): NetSquadsLobby {
    for (const p of l.players) if (p.look) this.looks.set(p.id, p.look);
    return {
      ...l,
      fillAt: l.fillAt === null ? null : this.local(l.fillAt),
      filledAt: l.filledAt === null ? null : this.local(l.filledAt),
      bracket: l.bracket.map((b) => (b.startsAt ? { ...b, startsAt: this.local(b.startsAt) } : b)),
      clocks: l.clocks.map((c) => this.localClock(c)),
      wallets: this.localWallets(l.wallets ?? []),
    };
  }

  private localWallets(ws: readonly NetWallet[]): NetWallet[] {
    return ws.map((w) => (w.shop?.until ? { ...w, shop: { ...w.shop, until: this.local(w.shop.until) } } : w));
  }

  private localClock(c: NetTeamClock): NetTeamClock {
    return { ...c, since: c.since === null ? null : this.local(c.since) };
  }

  protected onMessage(msg: SquadsServerMessage) {
    // (The clock on the screen, not `deviceNow`: in the Squads tutorial both ends run on the tutorial's. A real match never runs under one: link.ts.)
    const asked = msg.t === "welcome" ? this.link.asked : null;
    if (asked !== null) this.clock.woke(msg.now, Date.now(), asked);
    else this.clock.heard(msg.now, Date.now(), this.link.late);
    switch (msg.t) {
      case "welcome":
        this.link.welcomed();
        this.myId = msg.playerId;
        this.test = msg.test;
        if (!msg.test) this.cheatLines = false;
        this.error = null;
        store(seatKey(this.code), msg.token);
        if (this.party) store(seatPartyKey(this.code), this.party);
        store(CURRENT_KEY, this.code);
        void this.reportSpeed();
        // (A reconnect: the server dropped what this screen was watching.)
        if (this.viewing) this.sendView();
        // (And a choice made as the connection dropped may never have reached it: "match", below.)
        this.unheard = this.mine;
        break;
      case "lobby":
        if (!this.lobby && msg.lobby.phase === "results") this.backAtEnd = true;
        this.lobby = this.localLobby(msg.lobby);
        if (msg.lobby.clocks.length) this.clocks = this.lobby.clocks;
        this.wallets = this.lobby.wallets;
        if (msg.lobby.phase !== "vote") this.vote = null;
        break;
      case "vote": {
        const v = msg.vote;
        // (Your vote cast as the connection dropped: again, and it stays on screen.)
        const cast = this.vote?.key === v.key && v.result === null ? this.vote.votes.find((x) => x.playerId === this.myId) : undefined;
        const lost = cast && !v.votes.some((x) => x.playerId === this.myId) ? cast : undefined;
        if (lost) this.send({ t: "vote", key: v.key, option: lost.option });
        this.vote = { ...v, startsAt: this.local(v.startsAt), until: this.local(v.until), votes: [...v.votes.map((x) => ({ ...x, at: this.local(x.at) })), ...(lost ? [lost] : [])], ...(v.nextAt ? { nextAt: this.local(v.nextAt) } : {}) };
        break;
      }
      case "voteCast": {
        const v = this.vote;
        if (!v || v.key !== msg.key) break;
        const at = msg.playerId === this.myId ? (v.votes.find((x) => x.playerId === this.myId)?.at ?? this.local(msg.at)) : this.local(msg.at);
        this.vote = { ...v, votes: [...v.votes.filter((x) => x.playerId !== msg.playerId), { playerId: msg.playerId, option: msg.option, at, squad: msg.squad }] };
        break;
      }
      case "match": {
        const had = this.matches.get(msg.match.key);
        const same = !!had?.current && !!msg.match.current && had.current.seq === msg.match.current.seq;
        const m = this.localMatch(
          msg.match,
          (i) => msg.match.boards[i]!.moves ?? had?.boards[i]?.moves ?? [],
          // (Who played each move, as far as this page saw them played.)
          (i, mv) => mv.map((_, k) => had?.boards[i]?.by?.[k] ?? []),
        );
        m.last = had?.last ?? null;
        if (same) {
          m.lockedAt = had!.lockedAt;
          m.choiceAt = had!.choiceAt;
          m.visible = had!.visible;
          m.blockAt = had!.blockAt;
        } else if (this.mine?.key === m.key) this.mine = null;
        m.placed = msg.placed ?? [];
        m.assisting = msg.assisting ?? [];
        // (Blocks in effect keep their first moment on screen: their arrows keep drawing on the same beat.)
        if (had) for (const b of m.blocks) m.blockAt[blockKey(b)] ??= had.blockAt[blockKey(b)] ?? Date.now();
        for (const b of m.placed) m.blockAt[blockKey(b)] ??= Date.now();
        this.serverChoices(m, msg.visible, msg.locked);
        this.matches.set(m.key, m);
        this.holdArmageddon(m);
        // (Back after a drop with a choice the server doesn't have: again, as `mine` still says.)
        const again = this.unheard;
        if (again?.key === m.key) {
          this.unheard = null;
          if (this.mine === again) {
            if (msg.visible[this.myId!] !== again.move) this.send({ t: "choose", key: again.key, seq: again.seq, move: again.move });
            if (again.lock) this.send({ t: "lock", key: again.key, seq: again.seq });
          }
        }
        break;
      }
      case "block": {
        const had = this.matches.get(msg.key);
        if (!had?.current || had.current.seq !== msg.seq || had.placed.some((b) => b.board === msg.block.board && b.move === msg.block.move)) break;
        const m: LocalMatch = { ...had, placed: [...had.placed, msg.block], blockAt: { ...had.blockAt, [blockKey(msg.block)]: Date.now() } };
        this.matches.set(m.key, m);
        // Both squads hear of it: a short banner.
        const you = msg.block.by === this.myId;
        const by = this.nameOf(msg.block.by);
        const squad = m.sides[msg.block.side].squadId;
        const mine = sideIn(m, this.myId) === msg.block.side;
        this.setBanner({ key: m.key, board: msg.block.board, at: Date.now(), text: () => (mine ? t(you ? "squads.youBlocked" : "squads.nameBlocked", { name: by, move: blockName(msg.block), cost: msg.block.cost }) : t("squads.blockedYour", { squad: squadName(squad), move: blockName(msg.block) })) });
        break;
      }
      case "assist": {
        const had = this.matches.get(msg.key);
        if (!had?.current || had.current.seq !== msg.seq) break;
        // (Who used one is public: everyone's count goes down. The lines show only on `shownTo`'s screens.)
        const m: LocalMatch = { ...had, assisting: [...had.assisting.filter((a) => !(a.board === msg.use.board && a.by === msg.use.by)), msg.use] };
        this.matches.set(m.key, m);
        if (this.myId && msg.use.shownTo.includes(this.myId) && msg.use.by !== this.myId) this.say("news", () => t("squads.usedStockfish", { name: this.nameOf(msg.use.by) }));
        break;
      }
      case "assistNo":
        if (msg.reason !== "stale") this.say("no", () => t(ASSIST_REFUSED[msg.reason] ?? "squads.assistNo"));
        break;
      case "chip": {
        const had = this.matches.get(msg.key);
        if (!had?.current || had.current.seq !== msg.seq) break;
        const chip = { board: msg.chip.board, by: msg.chip.by, at: msg.chip.at };
        const chips = [...(had.current.chips ?? []).filter((c) => !(c.board === chip.board && c.by === chip.by && c.at === chip.at)), chip];
        const deadline = this.local(msg.deadline);
        const current = { ...had.current, chips, duties: had.current.duties.map((d) => (d.board === chip.board ? { ...d, deadline } : d)) };
        this.matches.set(had.key, { ...had, current });
        this.chipFlash = { key: had.key, board: chip.board, side: msg.chip.side, by: chip.by, at: Date.now() };
        if (this.myId && chip.by !== this.myId && current.duties.some((d) => d.board === chip.board && d.players.includes(this.myId!))) {
          this.say("news", () => t("squads.tappedChip", { name: this.nameOf(chip.by), n: SQUADS.mercenary.chipSeconds }));
        }
        play("select");
        break;
      }
      case "chipNo":
        this.say("no", () => t(CHIP_REFUSED[msg.reason] ?? "squads.chipNo"));
        break;
      case "wallets":
        this.wallets = this.localWallets(msg.wallets);
        break;
      case "bought":
        this.shopLog = [...this.shopLog.slice(-11), { by: msg.by, item: msg.item, price: msg.price, undo: msg.undo, at: Date.now() }];
        break;
      case "shopNo":
        this.say("no", () => t(SHOP_REFUSED[msg.reason] ?? "squads.shopNo"));
        break;
      case "coins": {
        if (msg.why === "catch_up" && msg.squadId === this.mySquad?.id) this.catchUp = { coins: msg.coins, against: msg.against ?? -1, at: Date.now() };
        if (msg.why === "brilliant" && msg.key && msg.board !== undefined) {
          const m = this.matches.get(msg.key);
          const by = msg.by ?? [];
          const names = by.map((id) => (id === this.myId ? null : this.nameOf(id)));
          const san = m && msg.move ? sanBefore(m, msg.board, msg.move) : (msg.move ?? "");
          // (Past the squad's cap for the match: still a brilliant move, but no coins.)
          const text = () => {
            const pay = msg.capped ? t("squads.brilliantCapped", { n: SQUADS.mercenary.brilliant.capPerMatch }) : t("squads.brilliantPays", { n: coinText(msg.coins), squad: squadName(msg.squadId) });
            const who = names.map((n) => n ?? t("squads.youInLine"));
            const both = listed(who);
            return both ? t("squads.brilliantBy", { move: san, who: both, pay }) : t("squads.brilliant", { move: san, pay });
          };
          this.setBanner({ key: msg.key, board: msg.board, at: Date.now(), kind: "brilliant", text });
        }
        break;
      }
      case "blockNo": {
        if (msg.reason !== "stale") this.say("no", () => t(BLOCK_REFUSED[msg.reason] ?? "squads.blockNo"));
        break;
      }
      case "token": {
        const had = this.matches.get(msg.key);
        if (!had) break;
        const tokenLog = had.tokenLog.map((u, i) => (i === msg.index ? msg.use : u));
        if (msg.index >= tokenLog.length) tokenLog[msg.index] = msg.use;
        this.matches.set(msg.key, { ...had, tokenLog, tokens: msg.tokens });
        // The squad that used it hears of a refund (a small note); everyone sees its tokens back.
        if (msg.use.verdict?.refunded && sideIn(had, this.myId) === msg.use.side) this.say("news", () => t("squads.tokenRefunded"));
        break;
      }
      case "turn": {
        const had = this.matches.get(msg.key);
        if (!had) break;
        const m: LocalMatch = { ...had, state: "half", startsAt: null, current: this.localHalf(msg.current), banks: msg.banks };
        this.freshHalf(m);
        // (The blocks placed last half are in effect now: their arrows carry on from when they were placed.)
        m.blockAt = Object.fromEntries(m.blocks.map((b) => [blockKey(b), had.blockAt[blockKey(b)] ?? Date.now()]));
        this.matches.set(m.key, m);
        break;
      }
      case "clocks":
        this.clocks = msg.clocks.map((c) => this.localClock(c));
        break;
      case "choices": {
        const had = this.matches.get(msg.key);
        if (!had?.current || had.current.seq !== msg.seq) break;
        const m = { ...had };
        this.serverChoices(m, msg.visible, msg.locked);
        this.matches.set(m.key, m);
        break;
      }
      case "half":
        this.onHalf(msg);
        break;
      case "choiceNo": {
        const had = this.matches.get(msg.key);
        if (this.mine?.key === msg.key && this.mine.seq === msg.seq && this.mine.move === msg.move) {
          this.mine = null;
          if (had) {
            const m = { ...had };
            this.showChoices(m);
            this.matches.set(m.key, m);
          }
        }
        if (msg.reason !== "stale") this.say("no", () => t(REFUSED[msg.reason] ?? "squads.no"));
        break;
      }
      case "placed":
        this.placed = { squadId: msg.squadId, placement: msg.placement, coins: msg.coins, crates: msg.crates, recorded: msg.recorded, ...(msg.why ? { why: msg.why } : {}), ...(msg.underHalf ? { underHalf: true as const } : {}) };
        break;
      case "results":
        this.results = msg.placements;
        break;
      case "viewers":
        if (msg.full) this.viewers.clear();
        for (const [board, ids] of Object.entries(msg.boards)) {
          if (ids.length) this.viewers.set(board, ids);
          else this.viewers.delete(board);
        }
        // (Only the pawns over the board are drawn again, never the whole screen.)
        this.viewerListeners.forEach((l) => l());
        return;
      case "botWork":
        for (const job of msg.jobs) this.work.push(job);
        void this.runWork();
        break;
      case "left":
        this.left = true;
        if (this.resigning) {
          this.resigning = false;
          if (this.resignTimer) clearTimeout(this.resignTimer);
          this.resigned = msg.how === "resigned" && msg.result ? msg.result : null;
          this.dispose();
        }
        break;
      case "error":
        if (msg.banned) {
          showBanNotice();
          this.goneNow("Banned");
        } else if (msg.left) this.goneNow(t(msg.left.how === "resigned" ? "notices.leftResigned" : "common.leftMatch"));
        else if (msg.ended) this.goneNow(fromServer(msg.message));
        else if (!this.myId) {
          // Can't join (full, already started, an old app): no more reconnecting.
          this.error = fromServer(msg.message);
          this.dispose();
        } else {
          // (Refused as it came back: no more tries here, the seat kept, so a reload can still return to it.)
          this.gone = fromServer(msg.message);
          this.dispose();
        }
        break;
      case "closed":
        this.goneNow(t(msg.reason === "idle" ? "notices.lobbyClosed" : "notices.matchEnded"));
        break;
    }
    this.emit();
  }

  private say(kind: "no" | "news", text: () => string) {
    this.note = { text, at: Date.now(), kind };
  }

  /** The banner over a board now, if any (the screen shows it for BANNER_MS from its `at`). */
  bannerOn(key: string, board: number): SquadsBanner | null {
    return this.banners[bannerKey(key, board)] ?? null;
  }

  private setBanner(b: SquadsBanner) {
    this.banners = { ...this.banners, [bannerKey(b.key, b.board)]: b };
  }

  /** A drawn final's last move is shown before Armageddon comes over it: the time to pick a color begins once it has been (the server's `until`). */
  private holdArmageddon(m: LocalMatch) {
    if (m.state !== "armageddon" || !m.armageddonChoice) return;
    const wait = m.armageddonChoice.until - SQUADS.armageddonIntroSeconds * 1000 - Date.now();
    if (wait <= 0) return;
    m.state = "show";
    setTimeout(() => {
      const now = this.matches.get(m.key);
      if (now?.state !== "show" || !now.armageddonChoice) return;
      this.matches.set(m.key, { ...now, state: "armageddon" });
      this.emit();
    }, wait);
  }

  /** A half has been played: its moves join each board's list (checked against the server's count; "sync" if off). */
  private onHalf(msg: Extract<SquadsServerMessage, { t: "half" }>) {
    const had = this.matches.get(msg.key);
    const before = had?.boards.map((b) => b.fen) ?? msg.match.boards.map((b) => b.fen);
    let off = false;
    const m = this.localMatch(
      msg.match,
      (i) => {
        const moves = [...(had?.boards[i]?.moves ?? []), ...movesOfHalf(msg.events, i)];
        if (moves.length !== msg.match.boards[i]!.ply) off = true;
        return moves;
      },
      (i, mv) => {
        const by = [...(had?.boards[i]?.moves ?? []).map((_, k) => had?.boards[i]?.by?.[k] ?? []), ...byOfHalf(msg.events, i)];
        return mv.map((_, k) => by[k] ?? []);
      },
    );
    m.last = { seq: msg.seq, events: msg.events, before, at: Date.now(), until: m.startsAt ?? Date.now(), missed: msg.missed };
    this.freshHalf(m);
    // Blocks just placed carry on (in effect now) from when they were placed.
    m.blockAt = Object.fromEntries(m.blocks.map((b) => [blockKey(b), had?.blockAt[blockKey(b)] ?? Date.now()]));
    this.matches.set(m.key, m);
    // A block lifted (a mercy rule, or your move made it impossible): announced, refunded. One a shield canceled:
    // announced to both squads (its points stay spent).
    const me = sideIn(m, this.myId);
    const blocks = msg.events.filter((e): e is Extract<typeof e, { kind: "block" }> => e.kind === "block");
    // (Each board's line says its own: a shield canceled on one board and a block lifted on the other both show.)
    let told = false;
    for (const board of new Set(blocks.map((e) => e.board))) {
      const here = blocks.filter((e) => e.board === board);
      const shielded = here.find((e) => e.outcome === "shielded");
      const lifted = here.find((e) => e.outcome !== "on" && e.outcome !== "shielded" && me !== null && (e.outcome !== "impossible" || e.side === me));
      if (shielded) {
        const ours = me === shielded.side;
        // (Every squad's name is a plural: "Rooks' shield".)
        const text = () => {
          const v = { squad: squadName(m.sides[ours ? (shielded.side === 0 ? 1 : 0) : shielded.side].squadId), move: blockName(shielded), cost: shielded.cost };
          return t(ours ? "squads.shieldTheirs" : me !== null ? "squads.shieldYours" : "squads.shieldWatching", v);
        };
        this.setBanner({ key: m.key, board, at: Date.now(), kind: "shield", text });
        // (The line above the board is that board's; the squads in the match hear of it wherever they're looking.)
        if (me !== null && !told) {
          this.say("news", text);
          told = true;
        }
      } else if (lifted && lifted.outcome !== "on" && lifted.outcome !== "shielded") {
        const outcome = lifted.outcome;
        this.setBanner({ key: m.key, board, at: Date.now(), text: () => t(LIFTED[outcome]) });
      }
    }
    if (off) this.sync();
    // Decided (a winner): over once its last half has been shown (the server says so only in the lobby's bracket). A
    // drawn final isn't: its Armageddon comes as a "match".
    if (m.result && m.result.winner !== null) {
      const key = m.key;
      const seq = msg.seq;
      setTimeout(() => {
        const now = this.matches.get(key);
        if (!now || now.last?.seq !== seq || now.state === "over" || now.state === "armageddon") return;
        this.matches.set(key, { ...now, state: "over", startsAt: null });
        this.emit();
      }, Math.max(0, m.last.until - Date.now()));
    }
    // The sudden-death sting: the squads on the big board (yours, by default), as the server says it began. (The
    // screen's clock already showed it, and the sting played then, when it ran out mid-half: once per squad.)
    for (const e of msg.events) if (e.kind === "sudden_death") this.stingFor(m.sides[e.side].squadId, m.key);
  }

  // ---------------- Sounds: the free seconds' ticks and the sudden-death sting ----------------

  /**
   * Squads whose sudden death has been heard: until their bank is back up to LOW_BANK_MS (a squad living on its
   * increment near zero runs out and is lifted out again half after half; it hears the sting once).
   */
  private heard = new Map<number, boolean>();
  private lastTick: string | null = null;

  private stingFor(squadId: number, key: string) {
    const watching = this.focus ?? this.myMatchKey();
    if (key !== watching) {
      this.heard.set(squadId, true);
      return;
    }
    if (this.heard.get(squadId)) return;
    this.heard.set(squadId, true);
    play("sqSting");
  }

  private myMatchKey(): string | null {
    const sq = this.mySquad;
    if (!sq) return null;
    for (const m of this.matches.values()) if (m.state !== "over" && m.sides.some((s) => s.squadId === sq.id)) return m.key;
    return null;
  }

  /**
   * Every tenth of a second while a half is live: a short tick each second your squad's real bank is running out
   * (`tickSecond`: never in the free seconds, Eric, Nov 5: it "makes you panic"; only while you still have a choice
   * to make), and the sting the moment a squad on the big board runs out of bank.
   */
  private tick() {
    const now = Date.now();
    const key = this.focus ?? this.myMatchKey();
    const m = key ? this.matches.get(key) : undefined;
    if (!m || m.state !== "half" || !m.current) return;
    for (const side of [0, 1] as const) {
      const id = m.sides[side].squadId;
      const out = liveBank(m, side, now) <= 0;
      if (out && !this.heard.get(id) && m.banks[side] > 0) this.stingFor(id, m.key);
      else if (!out && m.banks[side] >= LOW_BANK_MS) this.heard.set(id, false);
    }
    const secs = tickSecond(m, this.myId, now);
    if (secs === null) return;
    const mark = `${m.key}/${m.current.seq}/${secs}`;
    if (this.lastTick === mark) return;
    this.lastTick = mark;
    play("sqTick");
  }

  // ---------------- Bot work on this device ----------------

  private work: { id: string; fen: string; n: number; nodes: number }[] = [];
  /** The engines searching now. One that has gone silent never leaves; the others work on (Dec 31: it stopped them all). */
  private readonly busy = new Set<object>();
  /** Bot-work jobs this device has answered (tests read it). */
  botAnswers = 0;

  /** This device's engine speed, so the lobby can give it bot work (once per page; again on each reconnect). */
  private async reportSpeed() {
    try {
      const nps = await engineSpeed();
      this.send({ t: "speed", nps });
    } catch {
      // No engine here: this device takes no bot work (the lobby's other devices, or its quick look, do).
    }
  }

  /** The lobby's bot work: each job's top moves at its depth (the same on every device), on every engine at once. */
  private async runWork() {
    // (No engine: the work goes elsewhere.)
    const engines = await enginePool().catch(() => []);
    for (const engine of engines) if (!engine.gone && !this.busy.has(engine)) void this.workOn(engine);
  }

  /** One engine's share: the next job as long as there is one. (Given up, uci.ts `gone`, it takes no more: it would refuse the rest at once.) */
  private async workOn(engine: UciEngine) {
    this.busy.add(engine);
    for (let job = this.work.shift(); job && !this.closed; job = engine.gone ? undefined : this.work.shift()) {
      const top: MoveScore[] | null = await engine.topMovesAt(job.fen, job.n, job.nodes).catch(() => null);
      // (No answer: another device's stands, or the lobby's quick look.)
      if (!top?.length) continue;
      this.botAnswers++;
      this.send({ t: "botTop", id: job.id, top: top.map((x) => ({ move: x.move, expected: x.expected, ...(x.mate !== undefined ? { mate: x.mate } : {}), ...(x.reply ? { reply: x.reply } : {}) })) });
    }
    this.busy.delete(engine);
    // (What still waits goes to the engines left, or to fresh ones: enginePool.)
    if (engine.gone && this.work.length && !this.closed) void this.runWork();
  }

  /** Your side in a match (null: watching). */
  sideIn(m: LocalMatch) {
    return sideIn(m, this.myId);
  }
}


/** A block's identity on screen (its arrow's beat is kept by it). */
export const blockKey = (b: Pick<SquadsBlock, "board" | "move">) => `${b.board}/${b.move}`;

/** Why a block was lifted, in words. */
const LIFTED: Record<BlockLift, Key> = { impossible: "squads.liftedImpossible", check: "squads.liftedCheck", no_move: "squads.liftedNoMove", mate: "squads.liftedMate" };

// ---------------- Parties ----------------

/**
 * A 50 v 50 party's screen (or its lobby's queue) up on this device: its code, so a reload goes back to it (the fix round of #747,
 * M2). Gone once you leave it or its match begins.
 */
const CROWD_SCREEN_KEY = "brc.crowdparty.screen";
export function crowdPartyScreen(): string | null {
  const c = stored(CROWD_SCREEN_KEY);
  return c && /^[A-Z2-9]{5}$/.test(c) ? c : null;
}
export function markCrowdPartyScreen(code: string | null) {
  if (stored(CROWD_SCREEN_KEY) !== code) store(CROWD_SCREEN_KEY, code);
}
/** The pass a 50 v 50 party placed you with, and its lobby: a reload into that lobby is the party's again (M2). */
const CROWD_PASS_KEY = "brc.crowdparty.pass";
export function crowdPassFor(lobby: string): string | null {
  try {
    const v = JSON.parse(stored(CROWD_PASS_KEY) ?? "null") as { lobby?: unknown; pass?: unknown } | null;
    return v && v.lobby === lobby.toUpperCase() && typeof v.pass === "string" ? v.pass : null;
  } catch {
    return null;
  }
}
export function rememberCrowdPass(lobby: string, pass: string) {
  store(CROWD_PASS_KEY, JSON.stringify({ lobby: lobby.toUpperCase(), pass }));
}

/** The friends whose 50 v 50 party you came into this lobby with, by account (as the party was when its match began), for their rings in the cut grid. */
export function crowdMates(lobby: string | undefined): ReadonlySet<string> {
  const code = lobby && crowdPassFor(lobby) ? currentParty("crowd") : null;
  const last = code ? lastParty(code, "crowd") : null;
  return new Set(last?.party.members.flatMap((m) => (m.uid && m.id !== last.me ? [m.uid] : [])));
}

/**
 * A party's kind: Squads', Boss Battle's (docs/decisions/2026-10-30-boss-party.md; /api/boss/party) or 50 v 50's (Nov 16,
 * docs/decisions/2026-11-16-crowd-party.md; /api/crowd/party: friends in by invite only).
 */
export type PartyKind = "squads" | "boss" | "crowd" | "tower";
const partyStoreName = (kind: PartyKind) => (kind === "boss" ? "bossparty" : kind === "crowd" ? "crowdparty" : kind === "tower" ? "towerparty" : "party");
const partyKey = (code: string, kind: PartyKind = "squads") => `brc.${partyStoreName(kind)}.${code.toUpperCase()}`;
const partyCurrentKey = (kind: PartyKind) => `brc.${partyStoreName(kind)}.current`;
/** The party this device was last in (after a lobby, "Back to your party" reopens it). */
export const currentParty = (kind: PartyKind = "squads") => {
  const c = stored(partyCurrentKey(kind));
  return c && /^[A-Z2-9]{5}$/.test(c) && stored(partyKey(c, kind)) ? c : null;
};

/**
 * This device forgets a party: its seat token, its last placing and, if it's the party this device was last in, that too. A party
 * found closed is forgotten at once (Eric, Nov 18: "That party has closed." came back every time the Boss Battle screen opened,
 * because the closed party stayed this device's current one and was tried again on each visit). A notice once, never again.
 */
export function forgetParty(code: string, kind: PartyKind = "squads") {
  store(partyKey(code, kind), null);
  store(`${partyKey(code, kind)}.placed`, null);
  store(`${partyKey(code, kind)}.last`, null);
  if (stored(partyCurrentKey(kind)) === code.toUpperCase()) store(partyCurrentKey(kind), null);
}

/**
 * A Squads or 50 v 50 party as this device last knew it (its people, and which one is you): its card or screen shows this until the server
 * answers. Only to the account that was in it (`by`): another one on this device saw the last one's names there (Dec 30).
 */
function lastParty(code: string, kind: PartyKind): { party: NetParty; me: string } | null {
  try {
    const v = JSON.parse(stored(`${partyKey(code, kind)}.last`) ?? "null") as { party: NetParty; me: string; by?: string } | null;
    return Array.isArray(v?.party?.members) && !!v.by && v.by === account().profile?.user.id ? v : null;
  } catch {
    return null;
  }
}

/** The kinds whose people this device remembers (lastParty). */
const remembered = (kind: PartyKind) => kind === "squads" || kind === "crowd";

/** GET /api/squads/party/CODE (or Boss Battle's): open or not; null when it can't tell. */
export async function partyStatus(code: string, kind: PartyKind = "squads"): Promise<boolean | null> {
  try {
    const res = await fetch(`/api/${kind}/party/${encodeURIComponent(code)}`, { signal: AbortSignal.timeout(5000) });
    if (res.status !== 200 && res.status !== 404) return null;
    const body = (await res.json()) as { open?: boolean };
    return typeof body.open === "boolean" ? body.open : null;
  } catch {
    return null;
  }
}

/** POST /api/squads/party (or Boss Battle's): a new party's code. */
export async function createParty(kind: PartyKind = "squads"): Promise<{ code: string } | { error: string } | { banned: true }> {
  // (?pool=NAME: a queue of its own, a test switch; a 50 v 50 party's ?partyfill=SECONDS too.)
  const pool = kind === "squads" || kind === "crowd" ? queuePool() : null;
  const fill = kind === "crowd" ? partyFill() : null;
  // (A Battle Tower party's floors where Qxf7 mates, ?win=1: a test switch the server checks.)
  const win = kind === "tower" && new URLSearchParams(location.search).get("win") === "1";
  const query = new URLSearchParams([...(pool ? [["pool", pool]] : []), ...(fill ? [["fill", fill]] : []), ...(win ? [["win", "1"]] : [])]).toString();
  try {
    const res = await fetch(`/api/${kind}/party${query ? `?${query}` : ""}`, { method: "POST" });
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string; banned?: boolean };
    if (body.banned) return { banned: true };
    return body.code ? { code: body.code } : { error: fromServer(body.message) ?? t("common.partyFailed") };
  } catch {
    return { error: t("notices.offline") };
  }
}

/**
 * A party on this device: up to 4 friends under a code (the invite link is /squads/party/CODE). The leader queues;
 * when the party is placed, `onPlaced` gets the lobby and its pass (once per placing, even across reloads), and the
 * socket closes: everyone plays the lobby, and comes back to the party afterwards ("Back to your party"). A 50 v 50 party's
 * socket stays open in its lobby's queue (the leader's Cancel brings everyone back): the app closes it as the match begins.
 */
export class PartyClient {
  party: NetParty | null = null;
  memberId: string | null = null;
  /** Until `party` comes: a Squads or 50 v 50 party as this device last knew it (read again until your account is known: a reload). */
  get last(): { party: NetParty; me: string } | null {
    return (this.kept ??= remembered(this.kind) ? lastParty(this.code, this.kind) : null);
  }
  private kept: { party: NetParty; me: string } | null = null;
  error: string | null = null;
  /** Why the party is over for you, when you didn't leave it: kicked, turned away, or it closed (a ban's own notice aside). */
  over: string | null = null;
  /** Closed: left, or the party's gone. */
  done = false;
  /** This page just made it: you lead it, before the server has said so. */
  made = false;
  /** Connected and let in: until then, and while the connection's down, its people may be out of date and nothing sent arrives. */
  live = false;
  /** The connection dropped, or is taking MATCH_LINK.lateMs to be made: the card says "Connecting…" (one just opening says nothing). */
  down = false;
  private late: ReturnType<typeof setTimeout> | undefined;
  /**
   * The leader's Find match (Squads' PLAY): on its way to the party ("asked": the button is greyed), the connection dropped before it
   * answered ("dropped"), and back with no search begun, or no answer in MATCH_LINK.answerMs ("lost": the screen says so; it's never sent
   * again by itself). Dec 30.
   */
  search: "asked" | "dropped" | "lost" | null = null;
  /** Left for good, here or by signing out. */
  left = false;
  private noAnswer: ReturnType<typeof setTimeout> | undefined;
  /** The party's last placing when it was tapped: the same one after isn't its answer. */
  private askedAfter: number | undefined;
  /** The server's clock less this device's (ms), from the last message: a 50 v 50 party's invites lapse by the server's time. */
  skew = 0;
  /** A 50 v 50 party's placing handled on this page (its time). */
  private placedAt: number | null = null;
  /** The socket to the party: found dead and made again as a match's is (link.ts). */
  private readonly socket = new MatchLink({
    label: "party",
    aside: true,
    url: () => this.url,
    opened: () => this.send(this.hello()),
    message: (data) => this.onMessage(JSON.parse(data) as PartyServerMessage),
    refused: async () => {
      if ((await partyStatus(this.code, this.kind)) !== false || this.done) return false;
      this.error = this.over = t("notices.partyClosed");
      this.forget();
      this.close();
      this.emit();
      return true;
    },
    changed: () => {
      this.live = false;
      this.down = true;
      if (this.search === "asked") this.search = "dropped";
      this.emit();
    },
  });
  private listeners = new Set<() => void>();

  constructor(
    readonly code: string,
    /** Placed: the lobby, its pass, and (a Boss Battle party) your seat in it. */
    private readonly onPlaced: (lobby: string, pass: string, seat: number) => void,
    readonly kind: PartyKind = "squads",
  ) {}

  subscribe(fn: () => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }
  private emit() {
    this.listeners.forEach((l) => l());
  }

  get isLeader() {
    return !!this.memberId && this.party?.leaderId === this.memberId;
  }

  /** The invite link. */
  get link() {
    return `${location.origin}/${this.kind}/party/${this.code}`;
  }

  /** You, as the party has you (a Boss Battle party: your seat, READY). */
  get me() {
    return this.party?.members.find((m) => m.id === this.memberId) ?? null;
  }

  connect() {
    if (this.done) return;
    liveParties.add(this);
    this.socket.connect();
    this.late = setTimeout(() => {
      if (this.live || this.done) return;
      this.down = true;
      this.emit();
    }, MATCH_LINK.lateMs);
  }

  private get url(): string {
    return `${wsBase()}/api/${this.kind}/party/${this.code}/ws`;
  }
  private hello(): PartyClientMessage & { token?: string } {
    return { t: "hello", v: SQUADS_PROTOCOL, token: stored(partyKey(this.code, this.kind)) ?? undefined, name: playerName(), device: device(), ...(this.kind !== "squads" ? { look: account().profile?.locker?.look ?? {} } : {}) };
  }

  private send(msg: PartyClientMessage) {
    this.socket.send(msg);
  }

  private onMessage(msg: PartyServerMessage) {
    if (typeof msg.now === "number") this.skew = msg.now - deviceNow();
    // (Left, with the server's word still on its way: this device would remember the party again, and the next Party would go back into it.)
    if (this.done && (msg.t === "welcome" || msg.t === "party")) return;
    switch (msg.t) {
      case "welcome":
        this.memberId = msg.memberId;
        this.live = true;
        this.down = false;
        this.socket.welcomed();
        store(partyKey(this.code, this.kind), msg.token);
        store(partyCurrentKey(this.kind), this.code);
        break;
      case "party": {
        this.party = msg.party;
        const p = msg.party.placed;
        if (this.search) {
          const begun = msg.party.state === "queueing" || (msg.party.state === "placed" && p?.at !== this.askedAfter);
          if (begun || !this.isLeader) this.search = null;
          else if (this.search === "dropped") this.search = "lost";
        }
        const by = account().profile?.user.id;
        if (remembered(this.kind) && this.memberId && by) store(`${partyKey(this.code, this.kind)}.last`, JSON.stringify({ party: { ...msg.party, state: "open", placed: undefined, busy: undefined }, me: this.memberId, by }));
        // Placed (a lobby with seats for everyone): join it, once per placing (a reload doesn't join an old one).
        if (msg.party.state === "placed" && p && this.kind === "crowd") {
          // (A 50 v 50 party: its socket stays open. Each placing once on this page: the app joins only while that lobby still waits
          // and this device has no seat there yet, so a reload on the way still gets in, and a member back after its match never
          // walks in. The fix round of #747, M2.)
          if (this.placedAt !== p.at) {
            this.placedAt = p.at;
            this.onPlaced(p.lobby, p.pass, 0);
          }
        } else if (msg.party.state === "placed" && p && (this.kind === "squads" || !!p.pass) && String(p.at) !== stored(`${partyKey(this.code, this.kind)}.placed`)) {
          // (No pass of yours: a Battle Tower party's floor begun before you joined, or another tab of yours went. You stay in the party.)
          store(`${partyKey(this.code, this.kind)}.placed`, String(p.at));
          this.close();
          this.onPlaced(p.lobby, p.pass, this.me?.seat ?? 0);
        }
        break;
      }
      case "error":
        if (msg.banned) showBanNotice();
        this.search = null;
        this.error = fromServer(msg.message);
        if (!msg.banned && (msg.ended || !this.memberId)) this.over = this.error;
        if (msg.ended || msg.banned || !this.memberId) this.close();
        // (Kicked: this device forgets the party. So does one turned away from a 50 v 50 party: its next Party makes a new one.)
        if (msg.ended || (this.kind === "crowd" && !this.memberId)) this.forget();
        break;
      case "closed":
        this.error = this.over = t("notices.partyClosed");
        this.forget();
        this.close();
        break;
    }
    this.emit();
  }

  queue() {
    if (!this.live || this.search === "asked") return;
    this.askedAfter = this.party?.placed?.at;
    this.search = "asked";
    this.send({ t: "queue" });
    // (A link that died without a word is found the sooner.)
    this.socket.ping();
    clearTimeout(this.noAnswer);
    this.noAnswer = setTimeout(() => {
      if (this.search !== "asked" || this.done) return;
      this.search = "lost";
      this.emit();
    }, MATCH_LINK.answerMs);
    this.emit();
  }
  cancel() {
    this.send({ t: "cancel" });
  }

  /** A Boss Battle party: READY (on or off), and the leader's choices, Kick, Promote, START; admins' bot members. */
  ready(on: boolean) {
    this.send({ t: "ready", on });
  }
  choose(boss: string, difficulty: BossDifficultyId) {
    this.send({ t: "choose", boss, difficulty });
  }
  kick(id: string) {
    this.send({ t: "kick", id });
  }
  promote(id: string) {
    this.send({ t: "promote", id });
  }
  start(confirm = false) {
    this.send({ t: "start", ...(confirm ? { confirm: true } : {}) });
  }
  /** A Battle Tower party's leader: Open party (its line in the town's chat `room`: the town's own, or a test's). */
  open(room?: string) {
    this.send({ t: "open", ...(room ? { room } : {}) });
  }
  bot(add: boolean) {
    this.send({ t: "bot", add });
  }

  /** This device forgets the party (left, or kicked). */
  private forget() {
    forgetParty(this.code, this.kind);
  }

  /** Leave the party for good (this device forgets it). */
  leave() {
    const hello = this.hello();
    if (this.socket.open || this.done || !hello.token) this.send({ t: "leave" });
    else partingWord(this.url, hello, { t: "leave" });
    this.forget();
    this.done = this.left = true;
    liveParties.delete(this);
    this.socket.end();
    setTimeout(() => this.close(), 150);
    this.emit();
  }

  /** Close the socket. (Off to a lobby, the party keeps you as a member: "Back to your party" reconnects.) */
  close() {
    this.done = true;
    liveParties.delete(this);
    clearTimeout(this.late);
    clearTimeout(this.noAnswer);
    this.socket.dispose();
  }
}

/** The parties this page is connected to. */
const liveParties = new Set<PartyClient>();
/**
 * Signing out, or deleting the account: out of every party it's in on this device, the connected ones and those only remembered (their
 * screen closed), so no friend keeps a member who has gone.
 */
beforeSignOut(() => {
  for (const p of [...liveParties]) p.leave();
  for (const kind of ["squads", "crowd", "tower"] as const) {
    const code = currentParty(kind);
    if (code) new PartyClient(code, () => undefined, kind).leave();
  }
});

/** A move in a board's position before it (the brilliant move just played): SAN if it reads, else as sent. */
function sanBefore(m: LocalMatch, board: number, move: string): string {
  const b = m.boards[board];
  const fen = m.last?.before[board] ?? null;
  try {
    return fen && b ? toSan(fen, move) : move;
  } catch {
    return move;
  }
}

export { itemText };
