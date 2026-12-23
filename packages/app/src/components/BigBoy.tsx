import { t as say } from "../i18n/index.ts";
import { dockSay } from "../dock-lines.ts";
import { ultimate } from "../boss-words.ts";
import { useLayoutEffect } from "preact/hooks";
import { BLOCK, BOUNCE, POWER_FX, SNACK, STACK, TOPPLE, pieceAt, withPiece, withoutPiece } from "@chessroyale/chess";
import type { BounceResult } from "@chessroyale/core";
import { bounceShape, TOSS } from "../characters/bigboy.ts";
import { bossKit } from "../characters/kits.ts";
import { pickLine } from "../characters/boss-beats.ts";
import { animLength, blockItem, EFFECTS } from "../characters/power-art.ts";
import { TOWER_BLOCKS } from "../characters/effects/bigboy-tower.ts";
import type { BossView } from "../game.ts";
import { BoardEffects, BossEffect, BossMoment, prewarm, prewarmSprite, type BoardItem } from "./BossEffect.tsx";
import { squareXY } from "./GodKing.tsx";
import { Flight, onSquare, type BossUi, type Moment, type MomentProps } from "./PowerParts.tsx";
import { NORMAL, bossVoice } from "../speech.tsx";

/**
 * Big Boy on the board: his snack before move 1 (he waddles over to one of the crowd's center pawns, grabs it, eats it)
 * and his Big Bounce (three bounces on 2x2 spots, the pieces there knocked up and tumbling; a giant fall onto the four
 * middle squares, a shockwave, dust and a jolt; every piece settling into the new position; and off he bounces). All
 * from the shared state (`powers.snack`, `powers.bounce`) and the moment's start, so everyone online sees the same
 * thing. Everything sits in eighths of the board's own size (`.bb-layer`), so a piece that lands is exactly on its square
 * when the board takes over from it.
 */

type Orientation = "white" | "black";
type Pt = { x: number; y: number };

/** A square's middle in % of the board. */
const centreOf = (square: string, o: Orientation): Pt => {
  const { x, y } = squareXY(square, o);
  return { x: x / 8, y: y / 8 };
};
/** The four squares of a bounce's spot (a 2x2 block by its lower-left square). */
export const spotSquares = (spot: string): string[] => {
  const f = spot.charCodeAt(0);
  const r = Number(spot[1]);
  return [spot, `${String.fromCharCode(f + 1)}${r}`, `${String.fromCharCode(f)}${r + 1}`, `${String.fromCharCode(f + 1)}${r + 1}`];
};
const CENTRE_SPOT = "d4";
/** A spot's middle (where the four squares meet) in % of the board. */
const spotCentre = (spot: string, o: Orientation): Pt => {
  const pts = spotSquares(spot).map((sq) => centreOf(sq, o));
  return { x: pts.reduce((s, p) => s + p.x, 0) / 4, y: pts.reduce((s, p) => s + p.y, 0) / 4 };
};
/** His corner of the board (top left), where he leaps from and bounces back to. */
const CORNER: Pt = { x: 4, y: 2 };

const ease = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const clamp01 = (t: number) => Math.max(0, Math.min(1, t));
/** A hop from a to b, `h` high (% of the board), `u` 0 to 1 along it. */
const arc = (a: Pt, b: Pt, h: number, u: number): Pt => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u - h * 4 * u * (1 - u) });

/** His box on the board: this wide (% of the board), his feet on the point he's at. */
const BOUNCE_W = 40;

/** Where he is at `t` ms into the moment, how big, and his shadow (where it falls, how big; none in his corner). */
function bouncePath(t: number, spots: readonly string[], o: Orientation): { at: Pt; scale: number; shadow: { at: Pt; size: number } | null; shown: boolean } {
  const s = spots.map((sp) => spotCentre(sp, o));
  const mid = spotCentre(CENTRE_SPOT, o);
  const L = BOUNCE.leapAt;
  const [l1, l2, l3] = BOUNCE.lands as [number, number, number];
  const lands = [l1, l2, l3];
  if (t < L) return { at: CORNER, scale: 1, shadow: null, shown: false };
  // The leap and the three hops: each from the last place he touched down (just after its squash) to the next spot.
  const hops: { from: Pt; to: Pt; t0: number; t1: number; h: number }[] = [
    { from: CORNER, to: s[0]!, t0: L + 90, t1: l1, h: 26 },
    { from: s[0]!, to: s[1]!, t0: l1 + 100, t1: l2, h: 22 },
    { from: s[1]!, to: s[2]!, t0: l2 + 100, t1: l3, h: 22 },
  ];
  if (t < L + 90) return { at: CORNER, scale: 1, shadow: null, shown: true };
  for (const [i, hp] of hops.entries()) {
    if (t < hp.t0) return { at: hops[i - 1]?.to ?? CORNER, scale: 1, shadow: { at: hops[i - 1]?.to ?? CORNER, size: 1 }, shown: true };
    if (t < hp.t1) {
      const u = (t - hp.t0) / (hp.t1 - hp.t0);
      return { at: arc(hp.from, hp.to, hp.h, u), scale: 1, shadow: { at: hp.to, size: 0.35 + 0.65 * u }, shown: true };
    }
  }
  // The big one: a deep crouch on the third spot, up and away off the top, then the giant fall onto the middle.
  const up0 = l3 + 230;
  const top: Pt = { x: (s[2]!.x + mid.x) / 2, y: -75 };
  const fall0 = BOUNCE.crashAt - 300;
  if (t < up0) return { at: s[2]!, scale: 1, shadow: { at: s[2]!, size: 1 }, shown: true };
  if (t < fall0) {
    const u = ease((t - up0) / (fall0 - up0));
    return { at: { x: s[2]!.x + (top.x - s[2]!.x) * u, y: s[2]!.y + (top.y - s[2]!.y) * Math.sqrt(u) }, scale: 1, shadow: { at: mid, size: 0.25 * u }, shown: true };
  }
  if (t < BOUNCE.crashAt) {
    const u = (t - fall0) / 300;
    return { at: { x: top.x + (mid.x - top.x) * u, y: top.y + (mid.y - top.y) * u * u }, scale: 1 + 0.4 * u, shadow: { at: mid, size: 0.25 + 1.15 * u }, shown: true };
  }
  // On the middle: giant as he lands, back to his size as the pieces settle.
  const back0 = BOUNCE.backAt + 150;
  if (t < back0) {
    const u = clamp01((t - BOUNCE.crashAt) / (BOUNCE.settledAt - BOUNCE.crashAt));
    return { at: mid, scale: 1.4 - 0.4 * ease(u), shadow: { at: mid, size: 1.4 - 0.4 * ease(u) }, shown: true };
  }
  // And off, back to his corner.
  const u = clamp01((t - back0) / (BOUNCE.homeAt - 120 - back0));
  return { at: arc(mid, CORNER, 30, u), scale: 1 - 0.25 * u, shadow: u < 0.6 ? { at: mid, size: 1 - u * 1.4 } : null, shown: t < BOUNCE.homeAt - 60 };
}

/** One piece knocked up by a bounce: where it starts, where it lands, when it goes up and comes down. */
interface Flyer {
  from: string;
  to: string;
  piece: { color: "w" | "b"; type: string };
  up: number;
  down: number;
  land: number;
  /** A hop (knocked up and back onto its square) rather than a flight to a new one. */
  hop: boolean;
}
const HOP_MS = 520;
const LAND_MS = 400;

/**
 * Every piece the bounce knocks up (never a king): the pieces on each spot as he lands there (those the bounce moves stay up,
 * tumbling, the rest hop back down onto their squares), the pieces on the middle squares at the crash, and any piece
 * it moves that wasn't under a spot (the shockwave throws it up). The moved ones come down one after another as the
 * pieces settle, each onto its new square.
 */
export function bounceFlyers(b: Pick<BounceResult, "before" | "moves" | "spots">): Flyer[] {
  const out: Flyer[] = [];
  const moved = new Map(b.moves.map((m) => [m.from, m.to]));
  const taken = new Set<string>();
  const hit = (sq: string, at: number) => {
    if (taken.has(sq)) return;
    const pc = pieceAt(b.before, sq);
    // (Kings stay put: the board always has both, and the bounce never moves one.)
    if (!pc || pc.type === "k") return;
    taken.add(sq);
    const to = moved.get(sq);
    out.push({ from: sq, to: to ?? sq, piece: pc, up: at, down: to ? 0 : at + HOP_MS, land: to ? 0 : at + HOP_MS, hop: !to });
  };
  b.spots.forEach((sp, k) => spotSquares(sp).forEach((sq) => hit(sq, BOUNCE.lands[k] ?? BOUNCE.crashAt)));
  spotSquares(CENTRE_SPOT).forEach((sq) => hit(sq, BOUNCE.crashAt));
  for (const m of b.moves) hit(m.from, BOUNCE.crashAt);
  // The moved ones settle in turn.
  const fly = out.filter((f) => !f.hop);
  const stagger = fly.length > 1 ? Math.min(80, (BOUNCE.settledAt - BOUNCE.settleAt - LAND_MS - 20) / (fly.length - 1)) : 0;
  fly.forEach((f, i) => {
    f.down = BOUNCE.settleAt + i * stagger;
    f.land = f.down + LAND_MS;
  });
  return out;
}

/** Where a knocked-up piece is at `t` (ms into the moment), in % of the board, and how it's turned. Null: on the board. */
function flyerAt(f: Flyer, t: number, o: Orientation): { at: Pt; rot: number; squash: number } | null {
  if (t < f.up || t >= f.land) return null;
  const a = centreOf(f.from, o);
  if (f.hop) {
    const u = (t - f.up) / HOP_MS;
    return { at: { x: a.x, y: a.y - 11 * 4 * u * (1 - u) }, rot: 360 * ease(u), squash: 1 };
  }
  // Up, then tumbling in the air above its square (drifting a little), then down onto its new one.
  const spin = 300 + ((f.from.charCodeAt(0) * 37 + Number(f.from[1]) * 11) % 200);
  const rise = clamp01((t - f.up) / 300);
  const wobble = Math.sin((t - f.up) / 140) * 1.4;
  const hover: Pt = { x: a.x + wobble, y: a.y - 18 * Math.sqrt(rise) + Math.sin((t - f.up) / 230) * 1.5 };
  const rot = (spin * (t - f.up)) / 1000;
  if (t < f.down) return { at: hover, rot, squash: 1 };
  const u = (t - f.down) / LAND_MS;
  const b = centreOf(f.to, o);
  const end = Math.ceil(rot / 360) * 360;
  return { at: { x: hover.x + (b.x - hover.x) * u, y: hover.y + (b.y - hover.y) * u * u }, rot: rot + (end - rot) * ease(u), squash: 1 };
}

/**
 * The board under the bounce at `t` (ms into its moment): the position before it, less the pieces up in the air;
 * once they've all come down, the new position. Null when no bounce is playing.
 */
export function bounceFen(b: BounceResult | null | undefined, m: Pick<Moment, "kind" | "at"> | null, now: number, after: string): string | null {
  if (!b || !m || m.kind !== "bounce") return null;
  const t = now - m.at;
  if (t >= BOUNCE.settledAt) return after;
  const flyers = bounceFlyers(b);
  let fen = b.before;
  // Off the board: every piece up in the air, and every moved piece once it has gone up; then each moved piece that has
  // come down stands on its new square.
  for (const f of flyers) if (t >= f.up && (!f.hop || t < f.land)) fen = withoutPiece(fen, f.from);
  for (const f of flyers) if (!f.hop && t >= f.land) fen = withPiece(fen, f.to, f.piece);
  return fen;
}

/** The board jolts as he lands (a bump) and at the crash (a jolt). */
export function bounceJolt(m: Pick<Moment, "kind" | "at"> | null, now: number): "bump" | "crash" | null {
  if (!m || m.kind !== "bounce") return null;
  const t = now - m.at;
  if (t >= BOUNCE.crashAt && t < BOUNCE.crashAt + BOUNCE.jolt) return "crash";
  for (const l of BOUNCE.lands) if (t >= l && t < l + 180) return "bump";
  return null;
}

const PIECE_CLASS: Record<string, string> = { p: "pawn", n: "knight", b: "bishop", r: "rook", q: "queen", k: "king" };
const CRASH_MS = () => animLength(EFFECTS.bounceCrash.ch.anims.crash!);
const PUFF_MS = () => animLength(EFFECTS.bouncePuff.ch.anims.puff!);

/** The Big Bounce on the board (its moment's beats: BOUNCE in boss-timing.ts). */
export function BigBounce({ boss, moment, now, orientation }: { boss: BossView; moment: Moment; now: number; orientation: Orientation }) {
  const b = boss.powers?.bounce;
  const kit = bossKit(boss.name);
  if (!b || !kit) return null;
  const t = now - moment.at;
  const path = bouncePath(t, b.spots, orientation);
  const shape = bounceShape(t - BOUNCE.leapAt);
  const [sx, sy] = shape === "squash" ? [1.16, 0.84] : shape === "stretch" ? [0.9, 1.12] : shape === "crash" ? [1.28, 0.72] : [1, 1];
  const ch = kit.ch;
  const w = BOUNCE_W * path.scale;
  const h = (w * ch.h) / ch.w;
  // Dust off each square of a spot as he lands on it, and off the middle at the crash.
  const puffs: BoardItem[] = [];
  b.spots.forEach((sp, k) => {
    const at = moment.at + (BOUNCE.lands[k] ?? 0);
    if (now >= at && now < at + PUFF_MS()) for (const sq of spotSquares(sp)) puffs.push({ square: sq, name: "bouncePuff", since: at, quiet: true });
  });
  const crashAt = moment.at + BOUNCE.crashAt;
  if (now >= crashAt && now < crashAt + PUFF_MS()) for (const sq of spotSquares(CENTRE_SPOT)) puffs.push({ square: sq, name: "bouncePuff", since: crashAt, quiet: true });
  const flyers = bounceFlyers(b);
  return (
    <div class="hb-pieces bb-layer" aria-hidden="true" data-bounce={t < BOUNCE.settledAt ? "on" : "settled"}>
      {path.shadow && path.shown && (
        <span
          class="bb-shadow"
          style={{ left: `${path.shadow.at.x}%`, top: `${path.shadow.at.y}%`, width: `${22 * path.shadow.size}%`, height: `${7 * path.shadow.size}%`, opacity: String(Math.min(0.55, 0.25 + 0.3 * path.shadow.size)) }}
        />
      )}
      {puffs.length > 0 && <BoardEffects items={puffs} orientation={orientation} class="bb-puffs" />}
      {flyers.map((f) => {
        const p = flyerAt(f, t, orientation);
        if (!p) return null;
        return (
          <piece
            key={`fly-${f.from}`}
            class={`bb-piece ${f.piece.color === "w" ? "white" : "black"} ${PIECE_CLASS[f.piece.type]}`}
            style={{ left: `${p.at.x - 6.25}%`, top: `${p.at.y - 6.25}%`, rotate: `${Math.round(p.rot)}deg` }}
            data-square={f.from}
            data-to={f.to}
          />
        );
      })}
      {now >= crashAt && now < crashAt + CRASH_MS() && (
        <span class="bb-crash">
          <BossEffect name="bounceCrash" since={crashAt} id={`crash-${moment.key}`} />
        </span>
      )}
      {path.shown && (
        <span
          class="bb-boy"
          style={{
            left: `${path.at.x - (w * ch.foot[0]) / ch.w}%`,
            top: `${path.at.y - (h * ch.foot[1]) / ch.h}%`,
            width: `${w}%`,
            aspectRatio: `${ch.w} / ${ch.h}`,
            transformOrigin: `${(100 * ch.foot[0]) / ch.w}% ${(100 * ch.foot[1]) / ch.h}%`,
            scale: `${sx} ${sy}`,
          }}
        >
          <BossMoment boss={boss.name} anim="bigBounce" since={moment.at + BOUNCE.leapAt} />
        </span>
      )}
    </div>
  );
}

// ---------------- His snack ----------------

/** His box for the snack (% of the board) and where his free hand reaches from his feet (frame pixels: his `reach`). */
const SNACK_W = 36;
const REACH: Pt = { x: 26, y: -19 };

/** The snack's line (his kit's, the same for everyone). */
export const snackLine = (boss: Pick<BossView, "name" | "id" | "startMove">): string => {
  const kit = bossKit(boss.name);
  return (kit && pickLine(kit, "snack", `${boss.id}:snack:${boss.startMove}`)) ?? "Nom nom.";
};

/** The pawn is still on the board (before he grabs it), `since` the snack's start. */
export const snackPawnShown = (since: number, now: number) => now < since + SNACK.grabAt;

/**
 * His snack in the intro, from `since` (SNACK's beats): he waddles in from the board's edge to the crowd's pawn, grabs
 * it (it's gone from the board from then: the screen shows it until `grabAt`), eats it and waddles back off.
 */
export function SnackTime({ boss, since, now, orientation }: { boss: BossView; since: number; now: number; orientation: Orientation }) {
  const kit = bossKit(boss.name);
  const sq = boss.powers?.snack;
  // His line, into his voice (his text box, for its time: speech.tsx).
  const lineAt = since + SNACK.nomAt;
  const due = now >= lineAt;
  useLayoutEffect(() => {
    if (due) bossVoice.say(snackLine(boss), `${boss.id}:${boss.startMove}:snack`, NORMAL);
  }, [due]);
  if (!kit?.ch.anims.snack || !sq) return null;
  const ch = kit.ch;
  const t = now - since;
  const p = centreOf(sq, orientation);
  const px = SNACK_W / ch.w;
  // His feet so that his reaching hand lands on the pawn: from the left edge for a pawn left of the middle, else
  // from the right.
  const foot: Pt = { x: p.x - REACH.x * px, y: p.y - REACH.y * px };
  const fromX = p.x < 50 ? -24 : 112;
  const back = SNACK.ms - 650;
  const x = t < SNACK.walkMs ? fromX + (foot.x - fromX) * (t / SNACK.walkMs) : t < back ? foot.x : foot.x + (fromX - foot.x) * clamp01((t - back) / 650);
  const h = (SNACK_W * ch.h) / ch.w;
  return (
    <div class="power-moment pm-snack">
      {t < SNACK.ms && (
        <span class="bb-snack" style={{ left: `${x - (SNACK_W * ch.foot[0]) / ch.w}%`, top: `${foot.y - (h * ch.foot[1]) / ch.h}%`, width: `${SNACK_W}%`, aspectRatio: `${ch.w} / ${ch.h}`, opacity: t > SNACK.ms - 200 ? String((SNACK.ms - t) / 200) : "1" }}>
          <BossMoment boss={boss.name} anim="snack" since={since} look={boss.crowdSide === "b" ? "blackPawn" : undefined} />
        </span>
      )}
    </div>
  );
}

// ---------------- Drawn ahead ----------------

const warmed = new Set<string>();
/**
 * His powers' frames drawn ahead, a slice each animation frame (prewarm), from when his battle shows: the snack first
 * (it plays a few seconds in), then the toss, the toy block and his tower, then the bounce and its crash, so none of them stalls
 * a slow phone the first time it shows (.claude/LESSONS.md: "A stall the first time an effect shows").
 */
export function prewarmBigBoy(name: string, look?: string): void {
  const kit = bossKit(name);
  if (!kit || warmed.has(`${name}:${look ?? ""}`)) return;
  warmed.add(`${name}:${look ?? ""}`);
  const frames = (anim: string) => kit.ch.anims[anim]?.frames ?? [];
  prewarmSprite(kit.ch, [...frames("snack"), ...frames("toss"), ...frames("bigBounce")], look);
  const fx = (n: keyof typeof EFFECTS) => Object.entries(EFFECTS[n].ch.anims).flatMap(([a, an]) => an.frames.map((_, i) => [a, i] as const));
  prewarm("blockFly", fx("blockFly"));
  prewarm("toyBlock", fx("toyBlock"));
  prewarm("toyTower", fx("toyTower"));
  prewarm("bouncePuff", fx("bouncePuff"));
  prewarm("bounceCrash", fx("bounceCrash"));
}

// ---------------- His powers on screen: the tower, its blocks, the Big Bounce's moment ----------------


/** Where block `k` (0: the bottom) of a tower on `square` is, in % of the board: its middle in the drawing (TOWER_BLOCKS, frame px). */
function towerPoint(square: string, k: number, o: Orientation): Pt {
  const c = centreOf(square, o);
  const [bx, by] = TOWER_BLOCKS[Math.min(k, TOWER_BLOCKS.length - 1)]!;
  // (Seen from above, Nov 18: the square is the frame's middle, x and y 32 to 63: its middle at (48, 48).)
  return { x: c.x + ((bx - 48) / 32) * 12.5, y: c.y + ((by - 48) / 32) * 12.5 };
}

/** The topple's beats for its i-th block (landing order): when it leaves the tower and when it lands, from the moment's start. */
const flightOf = (i: number) => ({ off: TOPPLE.flyAt + i * TOPPLE.every, land: TOPPLE.flyAt + i * TOPPLE.every + TOPPLE.flight });

/** The topple moment of the scatter on the board (the turn's, or the one your move made while he thinks), if one is playing. */
const toppleMoment = (moments: readonly Moment[], p: NonNullable<BossView["powers"]>) =>
  p.scatter ? (moments.find((m) => m.kind === "topple" && m.square === p.scatter!.from && m.by === p.scatter!.by) ?? null) : null;

/**
 * The tower's drawing now (`toyTower`'s animation and since), or null: standing (`stand<N>`, its sway growing with its height,
 * by the clock: the same phase everywhere); its new block landing as the turn's moment lands it (`add<N>`: the block moment's
 * first, the stack moment's next); going over in its topple (`tip<N>`, ending empty).
 */
function towerAnim(p: NonNullable<BossView["powers"]>, moments: readonly Moment[], now: number): { square: string; anim: string; then?: string; since: number } | null {
  const tower = p.tower;
  if (tower) {
    const m = moments.find((x) => (x.kind === "stack" || x.kind === "block") && x.square === tower.square && now < x.at + x.ms);
    if (m) {
      const lands = m.at + (m.kind === "stack" ? STACK.landAt : BLOCK.landAt);
      // (The block falls in for ADD_FALL ms before it clacks on: the clack as the toss lands it.)
      const from = lands - ADD_FALL;
      if (now < from) return m.kind === "stack" && tower.height > 1 ? { square: tower.square, anim: `stand${tower.height - 1}`, since: 0 } : null;
      return { square: tower.square, anim: `add${tower.height}`, then: `stand${tower.height}`, since: from };
    }
    return { square: tower.square, anim: `stand${tower.height}`, since: 0 };
  }
  const sc = p.scatter;
  const m = sc && toppleMoment(moments, p);
  if (!sc || !m || now >= m.at + m.ms) return null;
  const h = Math.min(10, Math.max(2, sc.height));
  if (now < m.at + TOPPLE.tipAt) return { square: sc.from, anim: `stand${Math.max(1, sc.height)}`, since: 0 };
  return { square: sc.from, anim: `tip${h}`, since: m.at + TOPPLE.tipAt };
}
/** How long an added block falls before it clacks on (its add animation's falling frames). */
const ADD_FALL = 120;

/** When this device saw each of his scattered blocks go (they puff away from then, as the crowd's move on their last turn is played). */
const blocksGone = new Map<string, number>();
/** The scattered blocks each battle showed last (so ones that have just gone puff away). */
const blocksLast = new Map<string, { squares: readonly string[]; until: number }>();

/**
 * His scattered blocks on the board: each landing as its flight in the topple lands it (or simply there), sitting while they
 * last, and puffing away once they've gone (as the crowd's move on their last turn is played: never into his reply after it). One canvas over the board, under any
 * banner, never taking a tap. Each looks like his toy block always has.
 */
function scatterItems(boss: BossView, now: number, appearAt: (square: string) => number): BoardItem[] {
  const p = boss.powers;
  if (!p || p.passive !== "blocks") return [];
  const key = `${boss.id}:${boss.startMove}:${boss.board.generation}`;
  const out: BoardItem[] = [];
  if (p.scatter?.squares.length) {
    blocksLast.set(key, { squares: p.scatter.squares, until: p.scatter.until });
    // (Its i-th square takes the tower's block i + 1: its number and color, as its flight from the tower showed it.)
    p.scatter.squares.forEach((sq, i) => {
      const since = appearAt(sq);
      if (now >= since) out.push(blockItem(sq, since ? "land" : "sit", since, i + 1));
    });
  } else {
    const last = blocksLast.get(key);
    if (last && last.until <= p.turn) {
      const tag = `${key}:${last.squares.join()}:${last.until}`;
      let at = blocksGone.get(tag);
      if (at === undefined) {
        blocksGone.set(tag, (at = now));
        if (blocksGone.size > 20) blocksGone.delete(blocksGone.keys().next().value!);
      }
      if (now < at + POOF_MS()) last.squares.forEach((sq, i) => out.push(blockItem(sq, "poof", at, i + 1)));
    }
  }
  return out;
}
const POOF_MS = () => animLength(EFFECTS.toyBlock.ch.anims.poof1!);

/** The blocks in the air in a topple: each from its place in the tower to its square, a short lob, tumbling (nearest first). */
function ToppleFlights({ moment, from, squares, now, orientation }: { moment: Moment; from: string; squares: readonly string[]; now: number; orientation: Orientation }) {
  return (
    <>
      {squares.map((sq, i) => {
        const f = flightOf(i);
        const at = moment.at + f.off;
        if (now < at || now >= moment.at + f.land) return null;
        const pt = towerPoint(from, i, orientation);
        return <Flight key={`tf-${sq}`} name="blockFly" anim={`fly${i + 1}`} square={sq} orientation={orientation} since={at} ms={TOPPLE.flight} from={pt} />;
      })}
    </>
  );
}

/** When this device first saw each topple your move made (it plays while he thinks, from then). */
const toppleSeen = new Map<string, number>();
/**
 * The topple your move just made (your piece onto his tower), as a moment of his thinking screen, from when this device first
 * saw it: the tower going over, its blocks flying out to their squares, his line. None when your move toppled nothing.
 */
export function yourTopple(boss: BossView, now = Date.now()): Moment[] {
  const p = boss.powers;
  if (boss.id !== "bigboy" || !p?.scatter) return [];
  return p.events
    .filter((e) => e.kind === "topple" && e.by === "crowd" && e.turn === p.turn)
    .map((e): Moment => {
      const key = `${boss.id}:topple:${e.turn}:crowd:${e.square}`;
      let at = toppleSeen.get(`${boss.startMove}:${key}`);
      if (at === undefined) {
        toppleSeen.set(`${boss.startMove}:${key}`, (at = now));
        if (toppleSeen.size > 20) toppleSeen.delete(toppleSeen.keys().next().value!);
      }
      return { kind: "topple", key, at, ms: POWER_FX.topple, ...(e.square ? { square: e.square } : {}), squares: e.squares ?? [], by: "crowd", ...(e.height ? { height: e.height } : {}) };
    });
}

/**
 * When his toss, cast so the block leaves his hand at `hitAt` (ms into its moment), is over: its last frame, his rest pose, begins. He's
 * back in his own spot from then (the moment `pm-stay`, no caster), and he says his line there, so his text box never moves while it
 * shows (Eric, Nov 27: "wait to have him say something until after he throws it").
 */
export const tossDone = (hitAt: number): number => hitAt - TOSS.cueAt + TOSS.restAt;

function blockMoment({ moment, t, orientation, banner, cast }: MomentProps) {
  const home = t >= tossDone(BLOCK.flyAt);
  return (
    <div class={`power-moment pm-block${home ? " pm-stay" : ""}`}>
      {banner(say("boss.toyBlock"), moment.square ? say("boss.blocked", { square: moment.square }) : undefined, "toy", BLOCK.flyAt)}
      {!home && cast("toss", BLOCK.flyAt)}
      {/* (The toss carries it to its square; as the tower's add1 starts its drop from above, ADD_FALL before it lands, the flight
          ends: never both at once.) */}
      {moment.square && t >= BLOCK.flyAt && t < BLOCK.landAt - ADD_FALL && (
        <Flight name="blockFly" anim="fly1" square={moment.square} orientation={orientation} since={moment.at + BLOCK.flyAt} ms={BLOCK.landAt - ADD_FALL - BLOCK.flyAt} />
      )}
    </div>
  );
}

/** One more block on his tower: his toss from the corner (the block drops onto the top as it lands: the board layer's add<N>). */
function stackMoment({ t, cast }: MomentProps) {
  const home = t >= tossDone(STACK.flyAt);
  return <div class={`power-moment pm-stack${home ? " pm-stay" : ""}`}>{!home && cast("toss", STACK.flyAt)}</div>;
}

/** His tower toppling: the tower goes over and its blocks fly out (the board layer and ToppleFlights). */
function toppleMomentView({ moment, now, orientation }: MomentProps) {
  return (
    <div class="power-moment pm-topple">
      {moment.square && <ToppleFlights moment={moment} from={moment.square} squares={moment.squares ?? []} now={now} orientation={orientation} />}
    </div>
  );
}

function bounceMoment({ boss, moment, now, t, orientation, banner }: MomentProps) {
  // (Back in his spot from BOUNCE.homeAt: his line there, BOUNCE's last beat.)
  return (
    <div class={`power-moment pm-bounce${t >= BOUNCE.homeAt ? " pm-stay" : ""}`}>
      {banner(say("boss.bigBounce"), undefined, "toy", BOUNCE.leapAt)}
      <BigBounce boss={boss} moment={moment} now={now} orientation={orientation} />
    </div>
  );
}

/** His tower's lines as it grows (Nov 18): at 3, 6 and 9 blocks, and its wobble at 10. */
const STACK_BEATS: Partial<Record<number, "stack3" | "stack6" | "stack9" | "wobble">> = { 3: "stack3", 6: "stack6", 9: "stack9", 10: "wobble" };

/** Big Boy's powers on screen. His rules: packages/chess/src/bosses/bigboy.ts. */
/**
 * The turn's bounce-like moment (his Big Bounce, or Chub & Chirp's hop and Pawn Bounce on a floor with him): the first found.
 * (An old quirk, kept on purpose, as main's Boss.tsx had it: with a hop or Pawn Bounce before his bounce in `moments`, bounceFen gets the
 * hop, answers null, and his bounce isn't drawn. Finding only `"bounce"` would change what a shared floor shows: a decision, not a tidy-up.)
 */
const bounceOf = (moments: readonly Moment[]) => moments.find((m) => m.kind === "bounce" || m.kind === "hop" || m.kind === "pawnBounce") ?? null;

export const BIGBOY_UI = {
  id: "bigboy",
  // (His Big Bounce comes at the start of his turn, after your move.)
  ultimate: ultimate("boss.ultBounce", "boss.afterYourMove"),
  moments: {
    // (Each line once he's back in his spot: after his toss (tossDone), after his Big Bounce (BOUNCE.homeAt). Eric, Nov 27.)
    block: { order: 0, kit: "power", lineAt: tossDone(BLOCK.flyAt), appearAt: (m, square) => (m.square === square ? m.at + BLOCK.landAt : undefined), view: blockMoment },
    stack: { order: 0, kit: "power", lineAt: tossDone(STACK.flyAt), line: (kit, m) => (kit && m.height && STACK_BEATS[m.height] ? pickLine(kit, STACK_BEATS[m.height]!, m.key) : null), view: stackMoment },
    topple: {
      order: 0,
      line: (kit, m) => (kit ? pickLine(kit, m.by === "crowd" ? "toppleYours" : "toppleHis", m.key) : null),
      dock: (m) => (m.squares?.length ? dockSay("boss.blocksDock") : null),
      appearAt: (m, square) => {
        const i = m.squares?.indexOf(square) ?? -1;
        return i >= 0 ? m.at + flightOf(i).land : undefined;
      },
      view: toppleMomentView,
    },
    // The Big Bounce, at the start of his turn before his move: its own screen.
    // (Its banner is its name alone: what it does to you, in the dock.)
    bounce: { order: 3, kit: "ultimate", lineAt: BOUNCE.homeAt, dock: () => dockSay("boss.bounceDock"), own: (boss) => !!boss.powers?.bounce && boss.powers.bounce.at === boss.crowdMoves && boss.powers.events.some((e) => e.kind === "bounce"), view: bounceMoment },
  },
  // His tower under the pieces (it rises over the squares behind it; the pieces stay in view), his scattered blocks over the board
  // (on empty squares), landing as their flights land, puffing away as they go.
  board: ({ boss, p, orientation, now, moments, appearAt }) => {
    const tower = towerAnim(p, moments, now);
    const blocks = scatterItems(boss, now, appearAt);
    return {
      under: tower && (
        <div class="bb-under" aria-hidden="true">
          <span class="bb-tower" style={onSquare(tower.square, orientation)} data-square={tower.square} data-anim={tower.anim}>
            <BossEffect name="toyTower" anim={tower.anim} then={tower.then} since={tower.since} />
          </span>
        </div>
      ),
      over: (
        <>
          {blocks.length > 0 && <BoardEffects items={blocks} orientation={orientation} class="pw-fire-board pw-block-board" />}
          {p.tower && <span key={`tower-${p.tower.square}`} class="pw-block pw-tower" style={onSquare(p.tower.square, orientation)} data-square={p.tower.square} data-height={p.tower.height} />}
          {blocks.map((b) => (
            <span key={`block-${b.square}`} class="pw-block" style={onSquare(b.square, orientation)} data-square={b.square} data-state={b.anim!.replace(/\d+$/, "")} />
          ))}
        </>
      ),
    };
  },
  turnMoments: (b) => yourTopple(b),
  // (The Big Bounce: the board before it, less the pieces up in the air, then the new position as they come down; the eval bar keeps
  // the position before it until they've all settled. The bounce's screen is his: a hop or Pawn Bounce found first plays instead.)
  shownBoard: ({ boss, moments, now, fen }) => {
    const m = bounceOf(moments);
    const shown = bounceFen(boss.powers?.bounce, m && now >= m.at - (m.lead ?? 0) ? m : null, now, boss.board.fen);
    if (!shown) return null;
    return shown !== boss.board.fen ? { fen: shown, still: true, evalFen: boss.powers?.bounce?.before ?? fen } : { fen: shown, still: true };
  },
  // (The board jolts as he lands and at the crash.)
  jolt: ({ moments, now }) => {
    const m = bounceOf(moments);
    return bounceJolt(m && now >= m.at ? m : null, now);
  },
  // (His snack, toss and bounce drawn ahead too: his bounce is big, and his snack plays seconds in.)
  prewarm: (ch, boss) => {
    if (ch.id === "bigboy") prewarmBigBoy(ch.name, boss.crowdSide === "b" ? "blackPawn" : undefined);
  },
} satisfies BossUi;
