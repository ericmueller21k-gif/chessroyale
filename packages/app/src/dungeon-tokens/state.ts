/**
 * Your run through a token maze, kept on this device, and for a signed-in player on the server too at checkpoints (server-save.ts). Where
 * you stand, the minions you've beaten, your tokens and lives, the presents opened, the tiles you've seen (the minimap's fog of war), and
 * the fight waiting for its result.
 */
import { hasKingAttack } from "@chessroyale/chess";
import { DUNGEON_TOKENS, bossDef, dungeonOnly, mulberry32 } from "@chessroyale/core";
import { DIRS, byWall, groupOf, isGoal, lastDirOf, reachable, same, stopOf, type Board, type Dir, type MazeData, type Minion, type MinionDef, type Piece, type PickupPiece, type Place, type Tile } from "./rules.ts";

/**
 * The boss a minion's fight is played against: its kind's roster id (`MinionDef.sheet`), once that kind is a minion on the roster
 * with its battle kit on main. An attack of its own on a king is the sign of a kit (KING_ATTACKERS: every boss with a kit has one, and
 * the tests hold a new kit to it). Until then it's the stand-in, because a boss with no kit shows an icon and the default slashes
 * (the director, Dec 18: nothing wires a dungeon boss into the maze before his kit). So the Abominable Snowman joins by himself the
 * day his kit lands.
 */
export function bossOf(m: Pick<MinionDef, "sheet">): string {
  const b = bossDef(m.sheet);
  // (A dungeon's minion or its own boss, Santa: `dungeonOnly`.)
  return dungeonOnly(b) && hasKingAttack(b.id) ? b.id : DUNGEON_TOKENS.standIn;
}

/**
 * The music a minion's fight plays (a key in themes.json): its own (`MinionDef.theme`: Santa's `santa`), or the maze's (`MazeData.music`),
 * which then carries on from the maze, through the fight and back (Eric, Dec 19: "keep the music running for the dungeon except for vs
 * Santa ofc"; music.ts `roomMusicHold`).
 */
export function themeOf(m: Pick<MinionDef, "theme">, maze: Pick<MazeData, "music">): string {
  return m.theme ?? maze.music;
}

export type Token = Exclude<Piece, "king">;
/** A piece the roll can light (every piece but the pawn, the king included). */
export type Special = Exclude<Piece, "pawn">;
export const SPECIALS: readonly Special[] = ["knight", "bishop", "rook", "queen", "king"];
export type Tokens = Record<Token, number | null>;
export interface Fight {
  minion: string;
  /** The move that met it: where it started, the tile it stopped on, and the token spent. */
  from: Tile;
  at: Tile;
  piece: Piece;
  /** The way the move's last step went: your last move's way once the fight is won (the pawn's two-step, `Run.last`). */
  dir?: Dir | null;
}
export interface Run {
  at: Tile;
  beaten: string[];
  tokens: Tokens;
  /** Lives left beyond this one (`DUNGEON_TOKENS.lives`: two extra lives). A run kept from before the second one keeps the lives it had. */
  lives: number;
  fight: Fight | null;
  /** Presents opened, as "c,r". */
  opened: string[];
  /** The golden present's prize is yours (shown only: nothing is granted yet). */
  golden: boolean;
  /** The tiles seen, one character a tile by `r * w + c` ("1" seen): the minimap's fog of war. */
  seen: string;
  /** You reached the goal, or beat the dungeon's boss. */
  done: boolean;
  /** The tiles you've walked, one character a tile as `seen` ("1" walked): your trail on the big map (BigMap.tsx). */
  trail: string;
  /** The way your last move's last step went (rules.ts `lastDirOf`): the pawn can't go two tiles that way. Null: no move yet. */
  last: Dir | null;
  /** The piece lit this turn (`rollAfter`): only it and the pawn can be used. */
  roll: Special;
  /** The roll's random state (a seed for `mulberry32`), so a reload can't roll again and a test or the sim can replay a run. */
  seed: number;
  /** A piece picked up this move: the next roll lights it (`grab`). */
  next: PickupPiece | null;
  /** The pieces picked up off their tiles, as "c,r". */
  grabbed: string[];
  /**
   * The wall of ice is broken for your account (`Place.wall`; the server's word, handed in by the host: TokenMaze's `wall`). Left out (a run
   * kept before the wall, or none known yet): it stands.
   */
  wallDown?: boolean;
  /** The run's own number, drawn as it starts and kept to its end: Santa's match is asked for from this very run (server santa-run.ts). */
  id: number;
}

/** What stands in the way for this run now (rules.ts `Board`): the minions not beaten, and the wall of ice unless it's down. */
export const boardOf = (r: Pick<Run, "beaten" | "wallDown">): Board => ({ beaten: new Set(r.beaten), wall: !r.wallDown });

/** What a present held. */
export type Prize = { kind: "tokens"; piece: Token; n: number } | { kind: "coal" } | { kind: "lose"; piece: Token | null } | { kind: "trap"; to: Tile } | { kind: "golden" };

export const keyOf = (t: Tile) => `${t.c},${t.r}`;

/** A new run, its rolls drawn from `seed` (a random one when none is given). */
export function newRun(p: Place, seed: number = (Math.random() * 2 ** 32) >>> 0): Run {
  const fresh: Run = { at: { ...p.start }, beaten: [], tokens: { ...DUNGEON_TOKENS.start }, lives: DUNGEON_TOKENS.lives, fight: null, opened: [], golden: false, seen: "0".repeat(p.w * p.full), done: false, trail: "0".repeat(p.w * p.full), last: null, roll: "knight", seed: seed >>> 0, next: null, grabbed: [], id: seed >>> 0 };
  return rollAfter(tread(reveal(fresh, p, p.start), p, [p.start]), p).run;
}

/** A piece can be used now: the pawn or the lit piece, with a token to spend and a tile to go to. */
export function usable(r: Run, p: Place, piece: Piece): boolean {
  return (piece === "pawn" || piece === r.roll) && canSpend(r.tokens, piece) && reachable(piece, r.at, p, boardOf(r), r.last).length > 0;
}
/** One roll drawn from the run's seed by `DUNGEON_TOKENS.roll`'s weights; the seed moves on. */
function draw(r: Run): Run {
  const x = mulberry32(r.seed)();
  const w = DUNGEON_TOKENS.roll;
  let left = x * SPECIALS.reduce((t, k) => t + w[k], 0);
  const roll = SPECIALS.find((k) => (left -= w[k]) < 0) ?? SPECIALS[SPECIALS.length - 1]!;
  return { ...r, roll, seed: (r.seed + 0x6d2b79f5) >>> 0 };
}
/**
 * The roll after a move (Eric, Dec 19: "after each move. You are randomly given only one special piece to choose from"), and at a run's
 * start: the piece picked up this move (`next`) if any, else one drawn by weight, whatever tokens you hold. If neither the pawn nor the lit
 * piece can move, it's rolled again for free (the director's call, so a run never dead-ends on luck), at most `rerollsMax` times, then
 * the king, who always can; or, with `DUNGEON_TOKENS.stuck` "held", one of the pieces you hold a token for that can move is lit, else the
 * king. `rerolls`: how many free rolls it took (the balance sim counts them).
 */
export function rollAfter(r: Run, p: Place): { run: Run; rerolls: number } {
  let run = draw(r);
  if (r.next) run = { ...run, roll: r.next };
  run = { ...run, next: null };
  let rerolls = 0;
  if (DUNGEON_TOKENS.stuck === "held" && !usable(run, p, "pawn") && !usable(run, p, run.roll)) {
    // (Stuck: one of the pieces you hold a token for that can move is lit, by the roll's weights; none, the king.)
    const can = SPECIALS.filter((k) => k !== "king" && usable({ ...run, roll: k }, p, k));
    if (!can.length) return { run: { ...run, roll: "king" }, rerolls: 1 };
    const w = DUNGEON_TOKENS.roll;
    let left = mulberry32(run.seed)() * can.reduce((t, k) => t + w[k], 0);
    const roll = can.find((k) => (left -= w[k]) < 0) ?? can[can.length - 1]!;
    return { run: { ...run, roll, seed: (run.seed + 0x6d2b79f5) >>> 0 }, rerolls: 1 };
  }
  while (!usable(run, p, "pawn") && !usable(run, p, run.roll)) {
    if (++rerolls > DUNGEON_TOKENS.rerollsMax) return { run: { ...run, roll: "king" }, rerolls };
    run = draw(run);
  }
  return { run, rerolls };
}
/**
 * The pieces standing on the tiles walked, picked up (Eric, Dec 19: "if you grab it, it adds a knight and makes your next move
 * automatically highlight knight"): a token of each, and the next roll lights the last one. `got`: the pieces picked up, in order.
 */
export function grab(r: Run, p: Place, tiles: readonly Tile[]): { run: Run; got: PickupPiece[] } {
  let run = r;
  const got: PickupPiece[] = [];
  for (const t of tiles) {
    const k = p.pickups.find((x) => same(x, t));
    if (!k || run.grabbed.includes(keyOf(k))) continue;
    run = { ...run, grabbed: [...run.grabbed, keyOf(k)], tokens: spend(run.tokens, k.piece, 1), next: k.piece };
    got.push(k.piece);
  }
  return { run, got };
}
/**
 * A kept run's newer fields made safe: a run kept before the trail and the last move's way (Dec 19) starts its trail where you stand and
 * has no last way. A present opened before it moved is opened where it stands now (`MazeData.moved`).
 */
function mended(r: Run, p: Place): Run {
  const trail = (typeof r.trail === "string" && /^[01]*$/.test(r.trail) ? sized(r.trail, p) : null) ?? "0".repeat(p.w * p.full);
  const last = DIRS.includes(r.last as Dir) ? r.last : null;
  // (A run kept before the roll gets its first roll from a new seed; a damaged one is drawn again.)
  const seed = Number.isInteger(r.seed) && r.seed >= 0 && r.seed < 2 ** 32 ? r.seed : (Math.random() * 2 ** 32) >>> 0;
  // (A run kept before it had a number takes its seed as it stands: the same on every device that loads this copy.)
  const id = Number.isInteger(r.id) && r.id >= 0 && r.id < 2 ** 32 ? r.id : seed;
  const roll = SPECIALS.includes(r.roll) ? r.roll : null;
  const next = r.next && (["knight", "bishop", "rook", "queen"] as const).includes(r.next) ? r.next : null;
  const grabbed = Array.isArray(r.grabbed) ? r.grabbed.filter((k) => typeof k === "string") : [];
  const opened = [...new Set(r.opened.map((k) => p.maze.moved?.[k] ?? k))];
  const run = tread({ ...r, opened, trail, last, seed, id, next, grabbed, roll: roll ?? "knight" }, p, [r.at]);
  return roll && (usable(run, p, "pawn") || usable(run, p, roll)) ? run : rollAfter(run, p).run;
}
/**
 * A kept `seen` or `trail` at the whole maze's size (`Place.full` rows, whether its last stretch is open or not): as it is, or, kept
 * before the maze got its last stretch (Dec 19), with those rows added unseen. The rows count from the south, so they go on the end.
 * Null: it isn't this maze's.
 */
function sized(s: string, p: Place): string | null {
  const all = p.w * p.full;
  if (s.length === all) return s;
  const before = p.w * (p.full - (p.maze.last?.rows ?? 0));
  return s.length === before && before < all ? s + "0".repeat(all - before) : null;
}
/** The run with the tiles in `tiles` marked walked on its trail. */
export function tread(r: Run, p: Place, tiles: readonly Tile[]): Run {
  let trail: string[] | null = null;
  for (const t of tiles) if (t.c >= 0 && t.r >= 0 && t.c < p.w && t.r < p.d && r.trail[t.r * p.w + t.c] !== "1") (trail ??= r.trail.split(""))[t.r * p.w + t.c] = "1";
  return trail ? { ...r, trail: trail.join("") } : r;
}

export const storeKey = (p: Place) => `hunchess.tokenMaze.${p.maze.id}.v1`;
/**
 * A kept run (this device's, or the server's copy: server-save.ts) as a run of this maze, its newer fields made safe (`mended`), or null
 * when it isn't one.
 */
export function runFrom(p: Place, v: unknown): Run | null {
  const r = v as Run | null;
  const seen = r && typeof r === "object" && typeof r.seen === "string" ? sized(r.seen, p) : null;
  // (The tiles round where you stand are always seen.)
  if (r && typeof r.at?.c === "number" && Array.isArray(r.beaten) && Array.isArray(r.opened ?? []) && r.tokens && seen) return reveal(mended({ ...newRun(p), ...r, seen, id: r.id ?? -1 }, p), p, r.at);
  return null;
}
/** The run kept on this device, or a new one (its rolls from `seed`, when given). */
export function loadRun(p: Place, seed?: number): Run {
  try {
    const raw = localStorage.getItem(storeKey(p));
    const r = raw ? runFrom(p, JSON.parse(raw)) : null;
    if (r) return r;
  } catch {
    /* No storage, or a damaged entry: a new run. */
  }
  return newRun(p, seed);
}
export function saveRun(p: Place, r: Run): void {
  try {
    localStorage.setItem(storeKey(p), JSON.stringify(r));
  } catch {
    /* No storage: the run lasts this visit. */
  }
}

/** The run with every tile within `DUNGEON_TOKENS.reveal` of `t` seen. */
export function reveal(r: Run, p: Place, t: Tile): Run {
  const k = DUNGEON_TOKENS.reveal;
  let seen: string[] | null = null;
  for (let y = Math.max(0, t.r - k); y <= Math.min(p.d - 1, t.r + k); y++)
    for (let x = Math.max(0, t.c - k); x <= Math.min(p.w - 1, t.c + k); x++)
      if (r.seen[y * p.w + x] !== "1") (seen ??= r.seen.split(""))[y * p.w + x] = "1";
  return seen ? { ...r, seen: seen.join("") } : r;
}

/** A token can be spent: the king always, any other while its count is unlimited or above 0. */
export const canSpend = (t: Tokens, p: Piece): boolean => p === "king" || t[p] === null || t[p]! > 0;
/** The tokens after spending (or, `n` positive, gaining) `n` of `p` (the king and unlimited counts never change). */
export function spend(t: Tokens, p: Piece, n = -1): Tokens {
  if (p === "king" || t[p] === null) return t;
  return { ...t, [p]: Math.max(0, t[p]! + n) };
}

/**
 * A fight's result. A win leaves you where the move stopped, the minion beaten (a pair, both: `MinionDef.pair`), its tokens yours if it gives any (`MinionDef.gives`,
 * the first time only), and the move's way your last (`Fight.dir`). A loss (or a
 * draw, or leaving) costs a life: you're back where the move started, the token given back, and your last way as it was before the move.
 * With no life left the run starts over (Eric: "If you lose, you lose the whole challenge. Actually let's add one extra life", and a second
 * one on Dec 21). `over`: it did. `left`: a loss the server counted and this device missed (Santa's:
 * `FightResult.left`), so the lives go down to its count.
 *
 * Where you run (`Place.run`) a loss costs nothing: you're back on the last tile before you were seen, and the minion is still there. The
 * run takes a new number, so the server, which counts a run's matches lost to Santa against its lives, starts that count again.
 */
export function settle(r: Run, p: Place, won: boolean, left: number = r.lives - 1): { run: Run; over: boolean } {
  const f = r.fight;
  if (!f) return { run: r, over: false };
  if (won) {
    // (Its tokens are given once, the first time it's beaten: `MinionDef.gives`.)
    const first = !r.beaten.includes(f.minion);
    const m = p.minions.find((x) => x.id === f.minion);
    const gives = (first && m?.gives) || {};
    let tokens = r.tokens;
    for (const k of GIVEN) if (gives[k]) tokens = spend(tokens, k, gives[k]);
    // (A pair is beaten together: both boards of its two-board match were won. `MinionDef.pair`.)
    const ids = m ? groupOf(p, m).map((x) => x.id) : [f.minion];
    const beaten = [...r.beaten, ...ids.filter((id) => !r.beaten.includes(id))];
    return { run: { ...r, at: { ...f.at }, tokens, beaten, fight: null, last: f.dir ?? r.last }, over: false };
  }
  if (p.run) return { run: { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), fight: null, id: (Math.random() * 2 ** 32) >>> 0 }, over: false };
  const lives = Math.min(r.lives - 1, left);
  if (lives < 0) return { run: newRun(p), over: true };
  return { run: { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), lives, fight: null }, over: false };
}

/**
 * Whether a fight against `minion` (its id; a pair's fight, either of them) is the one waiting for its result. A result handed back names
 * who it was against, and never settles another's fight (#1599's review, nit 2).
 */
export function isWaiting(r: Run, p: Place, minion: string): boolean {
  const f = r.fight;
  return !!f && (f.minion === minion || p.minions.some((m) => m.id === f.minion && m.pair === minion));
}

/**
 * A fight called off with no result (the boss's refereed match, when the server couldn't referee a turn): you're back where the move
 * started with its token, as after a loss, but no life is spent and nobody is beaten.
 */
export function callOff(r: Run): Run {
  const f = r.fight;
  return f ? { ...r, at: { ...f.from }, tokens: spend(r.tokens, f.piece, 1), fight: null } : r;
}

/**
 * The wall of ice as the server says it is for your account (the host's `wall.broken`): the run follows it. Nothing changes when it
 * already agrees.
 */
export function wallAs(r: Run, broken: boolean): Run {
  return !!r.wallDown === broken ? r : { ...r, wallDown: broken };
}

/**
 * The wall of ice just broken (the server spent its tokens): it's down for this run from now on, and if you stand next to it (where its
 * card was) its guard comes through at once: his fight waits, as for a move he stopped, and he walks up and it starts. The move is the
 * king's, which costs nothing, from where you stand: a loss or a meeting called off leaves you on this tile.
 */
export function breakWall(r: Run, p: Place): Run {
  const run: Run = { ...r, wallDown: true };
  const m = !run.fight && p.wall && byWall(p, boardOf(r), r.at) ? p.minions.find((x) => x.id === p.wall!.guard && !r.beaten.includes(x.id)) : undefined;
  return m ? { ...run, fight: { minion: m.id, from: { ...run.at }, at: { ...run.at }, piece: "king", dir: run.last } } : run;
}

/**
 * Opens the present on your tile, if there's one not yet opened (a present opens when a move ends on it). `back`: the tile two back
 * along the way you came, for a candy-cane trap. `rng`: 0 to 1 (Math.random; a test's own).
 */
export function openPresent(r: Run, p: Place, back: Tile, rng: () => number = Math.random): { run: Run; prize: Prize | null } {
  const here = r.at;
  if (r.opened.includes(keyOf(here))) return { run: r, prize: null };
  const opened = [...r.opened, keyOf(here)];
  if (p.golden && same(p.golden, here)) return { run: { ...r, opened, golden: true }, prize: { kind: "golden" } };
  if (!p.presents.some((t) => same(t, here))) return { run: r, prize: null };
  const all = DUNGEON_TOKENS.presents;
  let x = rng() * all.reduce((s, e) => s + e.weight, 0);
  const e = all.find((o) => (x -= o.weight) < 0) ?? all[0]!;
  const run = { ...r, opened };
  if (e.kind === "tokens") return { run: { ...run, tokens: spend(run.tokens, e.piece, e.n) }, prize: { kind: "tokens", piece: e.piece, n: e.n } };
  if (e.kind === "coal") return { run, prize: { kind: "coal" } };
  if (e.kind === "lose") {
    const have = (["pawn", "knight", "bishop", "rook", "queen"] as const).filter((t) => (run.tokens[t] ?? 0) > 0);
    const piece = have.length ? have[Math.floor(rng() * have.length) % have.length]! : null;
    return { run: piece ? { ...run, tokens: spend(run.tokens, piece) } : run, prize: { kind: "lose", piece } };
  }
  return { run: reveal({ ...run, at: { ...back } }, p, back), prize: { kind: "trap", to: back } };
}

/** You're on the goal. */
export const atGoal = (r: Run, p: Place): boolean => isGoal(p, r.at);

/** A move on its way: the piece, where it started, the tiles walked (`stopOf`'s walk) and the minion that stopped it. */
export interface Walk {
  piece: Piece;
  from: Tile;
  tiles: Tile[];
  minion: Minion | null;
}

/**
 * A move begins (the screen's tap on a glowing tile, the balance sim's step): the token is spent and the walk worked out, up to the first
 * tile a minion sees (`stopOf`). Null: the token can't be spent, or there's nothing to walk.
 */
export function startMove(r: Run, p: Place, piece: Piece, to: Tile): { run: Run; walk: Walk } | null {
  if (!canSpend(r.tokens, piece)) return null;
  const stop = stopOf(piece, r.at, to, p, boardOf(r));
  if (!stop.walk.length) return null;
  return { run: { ...r, tokens: spend(r.tokens, piece) }, walk: { piece, from: { ...r.at }, tiles: stop.walk, minion: stop.minion } };
}

/**
 * A move's walk has ended: the pieces on the tiles walked are picked up (`grab`), the tiles walked and those round them are marked, and
 * either the minion that stopped it waits to fight (`Run.fight`), or you stand on the walk's last tile with its way as your last. `back`:
 * the tile two back along the way you came, for a candy-cane trap (null while a fight waits). `got`: the pieces picked up.
 */
export function endWalk(r: Run, p: Place, a: Walk): { run: Run; got: PickupPiece[]; back: Tile | null } {
  const g = grab(tread(r, p, a.tiles), p, a.tiles);
  let run = g.run;
  for (const t of a.tiles) run = reveal(run, p, t);
  const at = a.tiles[a.tiles.length - 1]!;
  // (The way the move's last step went: the pawn can't go two tiles that way next.)
  const dir = lastDirOf(a.from, a.tiles);
  if (a.minion) return { run: { ...run, fight: { minion: a.minion.id, from: a.from, at, piece: a.piece, dir } }, got: g.got, back: null };
  const way = [a.from, ...a.tiles];
  return { run: { ...run, at, last: dir }, got: g.got, back: way[Math.max(0, way.length - 3)]! };
}

/**
 * You stand on a tile after a move or a won fight: the present there opens, and the goal or the boss beaten ends the run; else the next piece is lit, or the
 * one you picked up, rolled again for free if stuck (`rollAfter`). `back`: where a candy-cane trap sends you (`endWalk`'s, or after a won
 * fight the move's start). `rng`: the present's draw (Math.random; a test's or the sim's own). `broke`: no tokens were left, and with
 * `DUNGEON_TOKENS.outOfTokens` "over" the run started over (`run` is the new one).
 */
export function land(r: Run, p: Place, back: Tile, rng: () => number = Math.random): { run: Run; prize: Prize | null; done: boolean; rerolls: number; broke: boolean } {
  const opened = openPresent(r, p, back, rng);
  let run = opened.run;
  // (The goal, or the dungeon's boss beaten: `MinionDef.boss`.)
  const done = isGoal(p, run.at) || p.minions.some((m) => m.boss && run.beaten.includes(m.id));
  let rerolls = 0;
  // (No tokens left at all, with `outOfTokens` "over": the run starts over, as a second lost fight does.)
  if (!done && !p.run && DUNGEON_TOKENS.outOfTokens === "over" && outOfTokens(run.tokens)) return { run: newRun(p), prize: opened.prize, done, rerolls, broke: true };
  if (done) run = { ...run, done: true };
  // (Running, no piece is lit.)
  else if (!p.run) ({ run, rerolls } = rollAfter(run, p));
  return { run, prize: opened.prize, done, rerolls, broke: false };
}

/** The tokens a minion's win can give, in the tray's order. */
const GIVEN = ["pawn", "knight", "bishop", "rook", "queen"] as const;
/** Every counted token is used up (an unlimited count never is). */
export const outOfTokens = (t: Tokens): boolean => (["pawn", "knight", "bishop", "rook", "queen"] as const).every((k) => t[k] === 0);
