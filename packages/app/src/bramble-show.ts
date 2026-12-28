/**
 * Bramble's bubbles, honeycomb and hunt on a screen (docs/decisions/2026-12-27-bramble-wired.md; his rules: bosses/bramble.ts). Pure
 * functions of the view and the clock, and the small store every screen of a battle shares, as Babur's (tiger-show.ts):
 * - **What's new** (`noteBramble`): his events first seen after this device's first look at the battle play; those there at that first look
 *   (a reload, joining late) are drawn from the view and never played. One that comes as your turn begins is timed from the boss screen's
 *   moments when they have it, else from first sight.
 * - **The bubble** (`bubbleNow`): one bobs beside him while the battle's clock says so, and until the turn it goes at begins, whatever the
 *   view already counts. Then the same flight for a landing and a pop, to a square either way: nothing in it says which.
 * - **The board** (`honeyFen`): a landed bubble's piece isn't on its square until the bubble touches it.
 * - **The comb** (`combShown`): its cells from the view, spreading in the sweep; wiped and dried cells play their end once.
 * - **The hunt** (`huntAt`): where the wild bear is and what he does at each moment of the catch, from his place to the piece and back.
 */
import { BRAMBLE_BEATS, honeyBobs, withoutPiece, type BrambleView, type HoneyShape } from "@chessroyale/chess";
import { BRAMBLE_JAWS, BRAMBLE_WILD, WILD_LEAP, wildLanding, wildStand, type WildPage } from "./characters/bramble-wild.ts";
import type { HoneyPiece } from "./characters/bramble-honey.ts";

const B = BRAMBLE_BEATS;
export const HONEY_PIECE: Record<HoneyShape, HoneyPiece> = { p: "pawn", n: "knight", b: "bishop", r: "rook" };

// ---------------- The beats (ms) ----------------

/** His dip and blow where he stands, and when the bubble leaves the ring in them. */
export const DIP_MS = 2530;
export const LEAVE_AT = DIP_MS + 2310;
/** A bubble due while he's busy waits this long for him; then it's just there. */
export const BLOW_WAIT_MS = 3000;
/** The bubble taking its shape as it leaves the ring. */
export const BORN_MS = 990;
/** From beside him to its square, a landing or a pop alike. */
export const FLY_MS = 1100;
/** Its landing: his piece goes on at `HONEY_ON`, the honey runs off it. And its pop. */
export const HONEY_ON = 160;
export const LAND_MS = 1350;
export const POP_MS = 590;
/** The comb's cells: each spreads, dries or is wiped once; the honey let off a piece he never got to. */
export const SPREAD_MS = 580;
export const DRY_MS = 670;
export const WIPE_MS = 395;
export const TORN_MS = 520;

// ---------------- The store ----------------

type BrambleEvent = { kind: string; turn: number; shape?: string; square?: string; squares?: readonly string[] };
const OURS = new Set(["honeyLand", "honeyPop", "combWipe", "combDry"]);

export interface HoneyEnd {
  key: string;
  kind: "land" | "pop";
  /** When it leaves for the board: your turn's start on the boss screen (`firm`), else first sight. */
  at: number;
  firm: boolean;
  shape: HoneyShape;
  /** Where it ends, a pop's too. */
  square: string;
  /** The position with his landed piece in it (the board leaves it off until it touches). */
  after?: string;
}
export interface Gone {
  key: string;
  kind: "dry" | "wipe" | "torn";
  at: number;
  firm: boolean;
  squares: readonly string[];
}
export interface BrambleShow {
  key: string;
  /** Events there at this device's first look: never played. */
  old: Set<string>;
  seen: Set<string>;
  /** The bubble beside him: its number, and when it left the ring (-Infinity: it was already there; null: he hasn't blown it yet). */
  bubble: { n: number; at: number | null; dueAt: number } | null;
  end: HoneyEnd | null;
  gone: Gone[];
  /** The piece the last view had sealed. */
  sealed: string | null;
}

const shows = new Map<string, BrambleShow>();
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());
/** Told when a landing is noted or moves (the board draws his piece as it touches). */
export function onBrambleChange(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
/** A new battle (BossUi.reset): nothing seen yet. */
export function resetBramble(): void {
  shows.clear();
  caught.clear();
  changed();
}

type BossLike = { id?: string; startMove: number; crowdMoves?: number; result?: unknown; board: { fen: string; generation: number }; powers?: { turn: number; noAdd?: boolean; events: readonly BrambleEvent[]; bramble?: BrambleView | null } | null };
export const battleKey = (boss: Pick<BossLike, "id" | "startMove" | "board">): string => `${boss.id}:${boss.startMove}:${boss.board.generation}`;
const eventKey = (e: Pick<BrambleEvent, "kind" | "turn">) => `${e.kind}:${e.turn}`;

/** The square a bubble that pops floats to: an empty one in the middle of the board, the same on every device. */
export function popSquare(fen: string, key: string): string {
  const rows = fen.split(" ")[0]!.split("/").map((r) => [...r].flatMap((c) => (/\d/.test(c) ? Array<string>(Number(c)).fill("") : [c])));
  const free: string[] = [];
  for (let r = 2; r <= 5; r++) for (let c = 1; c <= 6; c++) if (!rows[r]?.[c]) free.push(`${"abcdefgh"[c]}${8 - r}`);
  const h = [...key].reduce((a, c) => Math.imul(a ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  return free.length ? free[h % free.length]! : "d5";
}

/**
 * Notes what's new in his events (`moments`: the boss screen's, when it has them) and returns the battle's record. Called as the board
 * draws: cheap, and the same however often. `clock`: the battle's (garden-clock.ts).
 */
export function noteBramble(boss: BossLike, now: number, clock: number, moments: readonly { kind: string; key: string; at: number }[] = []): BrambleShow | null {
  const p = boss.powers;
  const v = p?.bramble;
  if (boss.id !== "bramble" || !p || !v) return null;
  const key = battleKey(boss);
  const evs = p.events.filter((e) => OURS.has(e.kind));
  let rec = shows.get(key);
  const first = !rec;
  if (!rec) {
    rec = { key, old: new Set(evs.map(eventKey)), seen: new Set(), bubble: null, end: null, gone: [], sealed: v.sealed };
    shows.set(key, rec);
    if (shows.size > 4) shows.delete(shows.keys().next().value!);
  }
  let moved = false;
  for (const e of evs) {
    const k = eventKey(e);
    const m = moments.find((x) => x.key === `${boss.id}:${e.kind}:${e.turn}`);
    // (First seen without the boss screen's time: from now, corrected once that screen gives it, unless it has begun.)
    for (const x of [rec.end, ...rec.gone])
      if (x?.key === k && !x.firm && m && now < x.at) {
        [x.at, x.firm] = [m.at, true];
        moved = true;
      }
    if (rec.old.has(k) || rec.seen.has(k)) continue;
    rec.seen.add(k);
    const at = m?.at ?? now;
    if (e.kind === "honeyLand" || e.kind === "honeyPop") {
      const land = e.kind === "honeyLand" && !!e.square;
      rec.end = { key: k, kind: land ? "land" : "pop", at, firm: !!m, shape: (e.shape ?? "p") as HoneyShape, square: e.square ?? popSquare(boss.board.fen, `${key}:${k}`), ...(land ? { after: boss.board.fen } : {}) };
      moved = true;
    } else {
      const squares = e.squares ?? (e.square ? [e.square] : []);
      const freed = e.kind === "combDry" && squares.length === 1 && squares[0] === rec.sealed;
      rec.gone = [...rec.gone.filter((g) => now < g.at + 2000), { key: k, kind: e.kind === "combWipe" ? "wipe" : freed ? "torn" : "dry", at, firm: !!m, squares }];
    }
  }
  rec.sealed = v.sealed;
  // The bubble beside him: the next one once the last has left. (At the first look one that's there is just there. None is blown while his honey is on the board: it would have to wait there.)
  const going = goingNow(rec, v, now);
  if (boss.result || p.noAdd) rec.bubble = going ? rec.bubble : null;
  else if (!going && !v.comb && !v.sealed && honeyBobs(v, clock) && rec.bubble?.n !== v.sent) rec.bubble = { n: v.sent, at: first ? -Infinity : null, dueAt: now };
  if (moved) changed();
  return rec;
}

/** Whether the last bubble the view counts as gone is still beside him or on its way to the board: its turn hasn't begun here, or it's flying. */
function goingNow(rec: BrambleShow, v: BrambleView, now: number): boolean {
  if (rec.end && now < rec.end.at + FLY_MS + (rec.end.kind === "land" ? LAND_MS : POP_MS)) return true;
  if (!v.last) return false;
  const [land, pop] = [`honeyLand:${v.last.at + 1}`, `honeyPop:${v.last.at + 1}`];
  return !!rec.bubble && rec.bubble.n === v.sent - 1 && ![land, pop].some((k) => rec.seen.has(k) || rec.old.has(k));
}

export interface BubbleShow {
  shape: HoneyShape;
  phase: "born" | "bob" | "fly" | "land" | "pop";
  since: number;
  square?: string;
  /** When it changes next (Date.now() time). */
  next: number | null;
}
/** What the bubble does at `now`; null: none is out of the ring. */
export function bubbleNow(rec: BrambleShow | null, v: BrambleView | null | undefined, now: number): BubbleShow | null {
  if (!rec || !v) return null;
  const e = rec.end;
  if (e && now >= e.at) {
    const there = e.at + FLY_MS;
    if (now < there) return { shape: e.shape, phase: "fly", since: e.at, square: e.square, next: there };
    const done = there + (e.kind === "land" ? LAND_MS : POP_MS);
    if (now < done) return { shape: e.shape, phase: e.kind, since: there, square: e.square, next: done };
  }
  const b = rec.bubble;
  if (!b || b.at === null || now < b.at) return b?.at != null && b.at > now ? { shape: v.shape, phase: "born", since: b.at, next: b.at } : null;
  // (One the view already counts as gone: the shape it had.)
  const gone = b.n < v.sent;
  if (gone && !(e && now < e.at) && !goingNow(rec, v, now)) return null;
  const shape = gone && v.last ? v.last.shape : v.shape;
  const until = e && now < e.at ? e.at : null;
  return now < b.at + BORN_MS ? { shape, phase: "born", since: b.at, next: Math.min(b.at + BORN_MS, until ?? Infinity) } : { shape, phase: "bob", since: b.at + BORN_MS, next: until };
}

/** The position the board draws: `fen` with a landing bubble's piece left off its square until it touches (only the position right after it). */
export function honeyFen(fen: string, now: number): string {
  for (const { end: e } of shows.values()) if (e?.after === fen && now < e.at + FLY_MS + HONEY_ON) return withoutPiece(fen, e.square);
  return fen;
}
/** When the board must draw again for a landing still to come (Date.now() time), or null. */
export function nextHoney(now: number): number | null {
  const t = [...shows.values()].map(({ end: e }) => (e?.after ? e.at + FLY_MS + HONEY_ON : 0)).filter((x) => x > now);
  return t.length ? Math.min(...t) : null;
}

// ---------------- The comb ----------------

export interface CellShow {
  square: string;
  anim: "spread" | "hold" | "dry" | "wipe";
  since: number;
}
/** The comb's cells at `now`: the view's (spreading from `spreadAt` in the sweep; null: just there), then the ones going. */
export function combShown(cells: readonly string[] | null | undefined, rec: BrambleShow | null, now: number, spreadAt: number | null): CellShow[] {
  const out: CellShow[] = [];
  if (cells && !(spreadAt !== null && now < spreadAt)) for (const square of cells) out.push({ square, anim: spreadAt !== null && now < spreadAt + SPREAD_MS ? "spread" : "hold", since: spreadAt ?? 0 });
  for (const g of rec?.gone ?? []) {
    if (g.kind === "torn" || now >= g.at + (g.kind === "wipe" ? WIPE_MS : DRY_MS)) continue;
    for (const square of g.squares) if (!out.some((c) => c.square === square)) out.push({ square, anim: now < g.at ? "hold" : g.kind, since: now < g.at ? 0 : g.at });
  }
  return out;
}

// ---------------- The catch ----------------

/** When this device first saw his turn's sweep or catch, by battle, turn and kind (-Infinity: already there, not played). */
const caught = new Map<string, number>();
/** When his turn's event `kind` began on this device: `now` the first time it's asked, or never (`skip`: just rejoined, or a reload). */
export function firstSeen(boss: Pick<BossLike, "id" | "startMove" | "board">, turn: number, kind: string, now: number, skip: boolean): number {
  const key = `${battleKey(boss)}:${turn}:${kind}`;
  let at = caught.get(key);
  if (at === undefined) {
    caught.set(key, (at = skip ? -Infinity : now));
    if (caught.size > 30) caught.delete(caught.keys().next().value!);
  }
  return at;
}

const msOf = (anim: string) => BRAMBLE_WILD.anims[anim]!.frames.reduce((t, f) => t + f.ms, 0);
/** The hunt's stretches, ms from its start: he turns, runs, bites, calms, comes back and settles. */
export const HUNT = { run: B.turn, bite: B.turn + B.run, calm: B.turn + B.run + B.bite, back: B.turn + B.run + B.bite + 400, settle: B.turn + B.run + B.bite + 400 + B.back, total: B.turn + B.run + B.bite + B.back + B.calm } as const;
/** In the bite: the piece leaves its square for his jaws, they shut on it, and it's eaten (its honey torn). */
const TAKE_AT = 80;
const SHUT_AT = 140;
const EATEN_AT = 330 + 455 + 90;
/** When the board's own piece goes (its hunt's ms). */
export const PIECE_OFF_AT = HUNT.bite + TAKE_AT;
/** When he has his jar and wand again: the frame he takes them up. */
export const THINGS_BACK_AT = HUNT.settle + 860;

type Point = { x: number; y: number };
export interface HuntShow {
  /** His foot, page px, and whether he faces our left (as he's drawn) or our right. */
  x: number;
  y: number;
  left: boolean;
  anim: string;
  /** Page px a pixel of his art. */
  k: number;
  /** When it began, ms into the hunt. */
  since: number;
  /** The caught piece in his jaws: its middle, its tilt (degrees), and whether its honey is coming off. */
  prey: (Point & { tilt: number; torn: number | null }) | null;
  /** His own figure again (a hunt told in stills). */
  himself?: true;
}
const part = (a: number, b: number, u: number) => a + (b - a) * Math.max(0, Math.min(1, u));
const ease = (u: number) => {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
};

/**
 * The hunt at `t` ms: from his foot beside his name (`home`) to the piece whose middle is at `at`, his art at `small` px a pixel, on `page`
 * (wildLanding, wildStand: whole on the page, never over his name). `still` (reduced motion): two stills, wild where he comes down and
 * with the piece in his jaws, then himself. `k`: his scale on the board, when it's bigger than the scale he stands at (`small`): he grows in his leap
 * down and shrinks in his leap back.
 */
export function huntAt(t: number, home: Point, at: Point, small: number, page: WildPage, still = false, k = small): HuntShow {
  const land = wildLanding(home, k, page);
  const stand = wildStand(at, k, page);
  const jaws = (anim: string, since: number): Point & { tilt: number } => {
    const frames = BRAMBLE_WILD.anims[anim]!.frames;
    let i = 0;
    for (let end = frames[0]!.ms; t - since >= end && i < frames.length - 1; ) end += frames[++i]!.ms;
    const [jx, jy, tilt] = BRAMBLE_JAWS[anim]![i]!;
    const way = stand.turned ? 1 : -1;
    return { x: stand.x + way * (jx - BRAMBLE_WILD.foot[0]) * k, y: stand.y + (jy - BRAMBLE_WILD.foot[1]) * k, tilt: way * tilt };
  };
  if (still) {
    if (t < HUNT.bite) return { ...land, left: false, anim: "stillChange", since: 0, prey: null, k };
    const [jx, jy, tilt] = BRAMBLE_JAWS.grab![2]!;
    const way = stand.turned ? 1 : -1;
    const prey = t >= PIECE_OFF_AT && t < HUNT.calm ? { x: stand.x + way * (jx - BRAMBLE_WILD.foot[0]) * k, y: stand.y + (jy - BRAMBLE_WILD.foot[1]) * k, tilt: way * tilt, torn: null } : null;
    return { x: stand.x, y: stand.y, left: stand.turned, anim: "stillBite", since: HUNT.bite, prey, k, ...(t >= HUNT.calm ? { himself: true as const } : {}) };
  }
  if (t < HUNT.run) {
    const u = (t - WILD_LEAP.from) / (WILD_LEAP.to - WILD_LEAP.from);
    return { x: part(home.x, land.x, u), y: part(home.y, land.y, ease(u)), left: false, anim: "turn", since: 0, prey: null, k: part(small, k, u) };
  }
  if (t < HUNT.bite) {
    const u = ease((t - HUNT.run) / B.run);
    return { x: part(land.x, stand.x, u), y: part(land.y, stand.y, u), left: stand.x < land.x - 1, anim: "charge", since: HUNT.run, prey: null, k };
  }
  const there = { x: stand.x, y: stand.y, left: stand.turned, k };
  if (t < HUNT.calm) {
    const into = t - HUNT.bite;
    const [anim, since] = into < 330 ? [stand.bite, 0] : into < 785 ? ["thrash", 330] : ["devour", 785];
    const torn = into >= EATEN_AT ? HUNT.bite + EATEN_AT : null;
    let prey: HuntShow["prey"] = null;
    if (into >= TAKE_AT && into < EATEN_AT + TORN_MS) {
      const j = jaws(anim, HUNT.bite + since);
      const u = (into - TAKE_AT) / (SHUT_AT - TAKE_AT);
      prey = { x: part(at.x, j.x, u), y: part(at.y, j.y, u), tilt: part(0, j.tilt, u), torn };
    }
    return { ...there, anim, since: HUNT.bite + since, prey };
  }
  if (t < HUNT.back) return { ...there, anim: "calm", since: HUNT.calm, prey: null };
  if (t < HUNT.settle) {
    const u = ease((t - HUNT.back) / B.back);
    return { x: part(stand.x, land.x, u), y: part(stand.y, land.y, u), left: stand.x > land.x + 1, anim: "lope", since: HUNT.back, prey: null, k };
  }
  const u = (t - HUNT.settle) / WILD_LEAP.back;
  return { x: part(land.x, home.x, u), y: part(land.y, home.y, ease(u)), left: false, anim: "settle", since: HUNT.settle, prey: null, k: part(k, small, u) };
}

/** The hunt's own lengths against his art's (a test keeps them the same). */
export const huntLengths = () => ({ turn: msOf("turn"), bite: msOf("grab") + msOf("thrash") + msOf("devour"), reach: msOf("reach") + msOf("thrash") + msOf("devour"), calm: msOf("calm") + msOf("settle") });
