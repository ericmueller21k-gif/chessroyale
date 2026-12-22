import { useContext, useLayoutEffect, useMemo } from "preact/hooks";
import { BoardTurn, viewSquare } from "../board-view.ts";
import { KING_ATTACK, kingAttackHits, lastStandHits, mateAttackDue } from "@chessroyale/chess";
import { bossKit, bossKitOf, kingAttacks, liveKingAttack, type KingAttackKit } from "../characters/kits.ts";
import { partSize } from "../characters/sprite.ts";
import { turned } from "../characters/sprite-kit.ts";
import { EFFECTS, type SquareItem } from "../characters/power-art.ts";
import { pickLine } from "../characters/boss-beats.ts";
import type { BossView } from "../game.ts";
import { BoardEffects, SpriteAnim, prewarm, prewarmSprite } from "./BossEffect.tsx";
import { onSquare } from "./PowerParts.tsx";
import { CRITICAL, bossVoice } from "../speech.tsx";
import { lightsId, syncLights } from "../characters/lights.ts";

/**
 * A boss's attack on a king (its kit's `kingAttack`; Hollow's, Eric, Oct 10), over the board, on the shared beats
 * (KING_ATTACK, boss-timing.ts) from `startAt` (a Date.now() time every screen agrees on): he drops in beside the king's
 * square (on the side toward the board's middle, mirrored when the king is to his left), lashes it, and leaps off.
 * Each hit plays the kit's `hit` on the king's square (on one shared canvas) and pops a "−N" off the king, in the God
 * King's strike style (`ks-hp`). His line goes into his voice as he lands. His usual figure hides meanwhile.
 *
 * Two places use it: the God King's Last Stand (the God King stands on `square`; LastStand.tsx draws him and his blows)
 * and the boss's mate (`king`: the crowd's king, which this draws in place of the real one: it flickers at each lash,
 * topples at the last and fades into the dark, and stays gone until the result).
 */

/** What the attack shows at `t` ms after it starts, for its king (pure, so tests can check the beats). */
export function kingAttackBeat(t: number): { hit: number; lit: boolean; dim: number; topple: number; gone: number } {
  const hits = kingAttackHits();
  let hit = -1;
  for (let i = 0; i < hits.length; i++) if (t >= hits[i]!) hit = i;
  const lit = hit >= 0 && t < hits[hit]! + 90;
  const A = KING_ATTACK;
  const topple = Math.max(0, Math.min(1, (t - A.toppleAt) / A.toppleMs));
  const gone = Math.max(0, Math.min(1, (t - A.toppleAt - A.toppleMs * 0.4) / (A.toppleMs * 0.9)));
  // Darker with each lash, down to half.
  return { hit, lit, dim: hit < 0 ? 0 : (hit + 1) / hits.length, topple, gone };
}

/**
 * A boss's attack drawn ahead (its frames and its hits), a slice each animation frame, as its battle starts: its first
 * drop-in frame paints new parts (about 80 ms on a computer), which would stall a phone the first time it shows. Once
 * per battle's lights (Hollow's bulbs: a new battle's colors are new frames).
 */
const warmed = new Set<string>();
export function prewarmKingAttack(name: string): void {
  const kit = bossKit(name);
  const ka = kit?.kingAttack;
  const key = `${name}:${lightsId()}`;
  if (!ka || warmed.has(key)) return;
  warmed.add(key);
  // (Each one he can draw: Chandy's at each rifle stage, Armored Birdie's. Moo's in his Full Moon is drawn ahead by Moo.tsx, its glow
  // a frame at a time.)
  for (const at of kingAttacks(kit!)) {
    if (name === "Moo" && at.anim === ka.poweredAnim) continue;
    prewarmSprite(at.ch, at.ch.anims[at.anim]?.frames ?? []);
    // (Big Boy's turned one too, for a king to his right: his writing still reads.)
    if (at.ch.reads?.length) prewarmSprite(turned(at.ch), at.ch.anims[at.anim]?.frames ?? []);
    attackTop(at);
  }
  // (Its hits' effect: Hollow's lash, Alfil's jab.)
  const fx = ka.hit("a1", 0, "L", 0).name;
  prewarm(fx, Object.entries(EFFECTS[fx].ch.anims).flatMap(([a, an]) => an.frames.map((_, i) => [a, i] as const)));
}

/**
 * How high a boss's attack rises above his feet once he's landed (frame pixels from his frame's top to his highest
 * pixel, over his frames from the landing to the crouch before he leaps off: his drop-in and leap are clipped instead).
 * From the boxes of its layers and its specks, so it paints nothing new; worked out once per attack.
 */
const tops = new WeakMap<KingAttackKit, number>();
export function attackTop(ka: KingAttackKit): number {
  let top = tops.get(ka);
  if (top !== undefined) return top;
  top = ka.ch.h;
  let t = 0;
  for (const f of ka.ch.anims[ka.anim]?.frames ?? []) {
    if (t >= KING_ATTACK.landAt - 110 && t < KING_ATTACK.leaveAt + 100) {
      for (const l of f.layers) {
        const part = ka.ch.parts[l.part];
        // (An outlined part grows a pixel all round. A see-through glow or aura fills a whole frame with nothing in most of it,
        // Moo's: it counts from its first row that has anything.)
        if (part && partSize(part, l.rot ?? 0)[1] > 0) {
          const first = part.outline === false && !l.rot ? Math.max(0, part.grid.findIndex((r) => /[^. ]/.test(r))) : 0;
          top = Math.min(top, l.y + first - (part.outline === false ? 0 : 1));
        }
      }
      for (const [, y] of f.specks ?? []) top = Math.min(top, y);
    }
    t += f.ms;
  }
  tops.set(ka, top);
  return top;
}

/**
 * What a boss's mate leaves on the king's square (shown as `square`) from halfway through its topple, pure: its kit's own mark
 * (`mateMark`: Hollow's dark), or nothing. Never another boss's (Eric, Nov 11: Babur's mate showed Hollow's dark, then drawn here
 * for every boss; king-attack.test.ts checks each boss's).
 */
export function mateItems(ka: KingAttackKit, square: string, startAt: number, now: number): SquareItem[] {
  const at = startAt + KING_ATTACK.toppleAt + KING_ATTACK.toppleMs * 0.5;
  return ka.mateMark && now >= at ? [ka.mateMark(square, at)] : [];
}

/** How far above the board's top edge (squares) a boss's attack may rise: never as far as what's above it (a phone's boss bar). */
export const ATTACK_ROOM_ABOVE = 0.4;
/**
 * The edge of the king's middle, where the king is drawn (squares from the middle of his square; the attacks keep their
 * bodies outside it: king-attack.test.ts). A smaller attack shrinks toward that edge on the attacker's side, so his body
 * never comes into it, and his prop, which reaches past it, still reaches the king.
 */
export const KING_MIDDLE = 0.35;

/**
 * Where a boss's attack goes on the board for a king on the square shown at (`col`, `row`) (squares from the board's
 * top left, as the board shows it), pure: he stands on the side toward the board's middle (to the king's left on the
 * right half, `left`), his hits come in from that side (`from`), and his drawing is mirrored (`mirrored`) when it faces
 * away from the king (it faces our right unless `facesLeft`), so his face and his prop both point at the king. Near the
 * top of the board, where his frame would rise more than ATTACK_ROOM_ABOVE above it (over a phone's boss bar), he's
 * drawn smaller (`scale`), shrunk toward the edge of the king's middle on his side (KING_MIDDLE) at the bottom of the
 * king's square, so his body stays clear of the king and his prop still lands on him;
 * his drop-in and leap off are clipped there (`clipTop`, the share of his box from its top that isn't drawn). `box` is
 * in squares from the board's top left.
 */
export function kingAttackPlace(ka: KingAttackKit, col: number, row: number): { left: boolean; from: "L" | "R"; mirrored: boolean; scale: number; box: { x: number; y: number; w: number; h: number }; clipTop: number } {
  const left = col >= 4;
  const mirrored = left === !!ka.facesLeft;
  const { ch } = ka;
  const w = ch.w / ka.perSquare;
  const h = ch.h / ka.perSquare;
  const cx = col + 0.5;
  const footX = cx + (left ? -ka.stand : ka.stand);
  const footY = row + 1 - 0.04;
  const footFrac = mirrored ? 1 - ch.foot[0] / ch.w : ch.foot[0] / ch.w;
  const x = footX - w * footFrac;
  const y = footY - h * (ch.foot[1] / ch.h);
  const rise = (ch.foot[1] - attackTop(ka)) / ka.perSquare;
  const scale = Math.min(1, (footY + ATTACK_ROOM_ABOVE) / rise);
  const ox = cx + (left ? -KING_MIDDLE : KING_MIDDLE);
  const box = { x: ox + (x - ox) * scale, y: footY + (y - footY) * scale, w: w * scale, h: h * scale };
  return { left, from: left ? "L" : "R", mirrored, scale, box, clipTop: Math.max(0, (-ATTACK_ROOM_ABOVE - box.y) / box.h) };
}

/**
 * The boss's mate brings its attack on the crowd's king: its move mated the crowd and its kit has one. (Read on every
 * frame of the boss's screen: the board's check for mate is worked out once per position.)
 */
const mated = { key: "", due: false };
export function mateAttack(boss: BossView | null | undefined): boolean {
  if (!boss || !bossKitOf(boss)?.kingAttack) return false;
  const key = `${boss.id}:${boss.crowdSide}:${boss.board.fen}`;
  if (mated.key !== key) {
    mated.key = key;
    mated.due = mateAttackDue(boss);
  }
  return mated.due;
}

/** Where the attack's "−N" numbers float off the king (squares from its middle): round it, kept on the board. */
function hpSpot(i: number, col: number, row: number): { x: number; y: number } {
  const a = ((i * 137.5 - 90) * Math.PI) / 180;
  const r = 0.55 + (i % 3) * 0.16;
  let x = Math.cos(a) * r * 1.1;
  let y = -0.2 + Math.sin(a) * r * 0.8;
  if (col + 0.5 + x < 0.35 || col + 0.5 + x > 7.65) x = -x;
  if (row + 0.5 + y < 0.3 || row + 0.5 + y > 7.7) y = -0.4 - y;
  return { x, y };
}

export function KingAttack({
  boss,
  square,
  orientation,
  startAt,
  now,
  seed,
  king,
}: {
  boss: Pick<BossView, "name" | "form" | "id" | "startMove" | "board" | "powers">;
  square: string;
  orientation: "white" | "black";
  startAt: number;
  now: number;
  /** The same on every screen for the same attack (its "−N" numbers and his line come from it). */
  seed: string;
  /** At a mate: the crowd's king (its color), drawn here in place of the real one. */
  king?: "w" | "b";
}) {
  // (The form he's in: the Hidden Boss's child has no attack of his own, so the default slashes.)
  const kit = bossKitOf(boss);
  // (As his figure is drawn now: Moo's Full Moon and Armored Birdie powered up, Chandy's rifle at its stage.)
  const ka = kit && liveKingAttack(kit, boss, now, "bossMove");
  const t = now - startAt;
  // (The battle's lights: his bulbs and his lashes in its colors.)
  syncLights(boss);
  const hp = useMemo(() => lastStandHits(`attack:${seed}`, KING_ATTACK.lashes), [seed]);
  // (Boingo's funhouse turns the board a quarter round: everything here goes on the square the board shows the king on.)
  const turn = useContext(BoardTurn);
  const shown = viewSquare(square, turn);
  const f = shown.charCodeAt(0) - 97;
  const r = Number(shown[1]) - 1;
  const col = orientation === "white" ? f : 7 - f;
  const row = orientation === "white" ? 7 - r : r;
  // His line, as he lands: into his voice (his text box, for its time). Its key says when he's below the board's top three rows (VoiceBubble).
  const landed = t >= KING_ATTACK.landAt;
  useLayoutEffect(() => {
    if (!landed || !kit || t > KING_ATTACK.ms) return;
    const line = pickLine(kit, "kingAttack", seed) ?? kit.lines.kingAttack?.[0];
    if (line) bossVoice.say(line, `${boss.id}:${boss.startMove}:kingAttack:${row >= 3 ? "low:" : ""}${seed}`, CRITICAL);
  }, [landed]);
  if (!kit || !ka || t < 0) return null;
  // (At a mate the king stays gone, in the dark, until the result; in the Last Stand it's over when he's gone.)
  if (!king && t > KING_ATTACK.ms) return null;
  // He stands on the side toward the board's middle, facing the king; smaller near the board's top (kingAttackPlace).
  const { left, from, mirrored, box, clipTop } = kingAttackPlace(ka, col, row);
  // (A figure with writing on it, Big Boy's shirt, is drawn turned rather than flipped, so it still reads: sprite-kit.ts `turned`.)
  const reads = mirrored && !!ka.ch.reads?.length;
  const ch = reads ? turned(ka.ch) : ka.ch;
  const sq = (v: number) => `calc(var(--board-size, 100%) * ${v.toFixed(4)} / 8)`;
  const hits = kingAttackHits();
  const beat = kingAttackBeat(t);
  const items: SquareItem[] = [];
  hits.forEach((at, i) => {
    if (t >= at && t < at + 220) items.push(ka.hit(shown, i, from, startAt + at));
  });
  // At a mate, as the king goes, its kit's mark gathers on its square and stays (Hollow's dark; none for the rest): mateItems.
  if (king) items.push(...mateItems(ka, shown, startAt, now));
  const him = t <= KING_ATTACK.ms;
  // The king: a flash at each lash, a jolt, darker each time; then it topples away from him and goes.
  const jolt = beat.lit ? (beat.hit % 2 ? -1 : 1) * 4 : 0;
  const kingStyle = king
    ? {
        ...onSquare(shown, orientation),
        translate: `${(left ? 1 : -1) * Math.abs(jolt) * 0.6 + beat.topple * (left ? 8 : -8)}% ${beat.topple * 4}%`,
        rotate: `${(left ? 1 : -1) * 84 * beat.topple * beat.topple}deg`,
        transformOrigin: left ? "80% 92%" : "20% 92%",
        filter: beat.lit ? `brightness(1.9) drop-shadow(0 0 4px ${ka.glow ?? "#fff"})` : `brightness(${(1 - 0.45 * beat.dim) * (1 - 0.8 * beat.gone)})`,
        opacity: String(1 - beat.gone),
      }
    : undefined;
  return (
    <div class={`king-attack${him ? " on" : ""}`} aria-hidden="true" data-hit={beat.hit} data-from={from} data-start={startAt}>
      <BoardEffects items={items} orientation={orientation} class="pw-fire-board ka-hits" />
      {king && (
        <span class={`ka-king hb-pieces ${king}`} style={kingStyle} data-square={square}>
          <piece class={`${king === "w" ? "white" : "black"} king`} />
        </span>
      )}
      {him && (
        <span class={`ka-boss${mirrored && !reads ? " flip" : ""}`} data-mirrored={mirrored ? "1" : "0"} style={{ left: sq(box.x), top: sq(box.y), width: sq(box.w), aspectRatio: `${ch.w} / ${ch.h}`, ...(clipTop > 0 ? { clipPath: `inset(${(clipTop * 100).toFixed(2)}% 0 0 0)` } : {}) }}>
          <SpriteAnim ch={ch} anim={ka.anim} since={startAt} sounds={ka.sounds ?? kit.sounds} id={`attack-${seed}`} />
        </span>
      )}
      {/* (Each lash's "−N" says which lash it is, for e2e/king-attack.spec.ts: every one shows.) */}
      {hits.map((at, i) => {
        if (t < at || t >= at + 1000) return null;
        const p = hpSpot(i, col, row);
        return (
          <span key={i} class="ks-hp ka-hp" data-lash={i} style={{ left: sq(col + 0.5 + p.x), top: sq(row + 0.5 + p.y) }}>
            −{hp[i]}
          </span>
        );
      })}
    </div>
  );
}
