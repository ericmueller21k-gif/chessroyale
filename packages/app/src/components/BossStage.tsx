import { artOf, bossKit, placeFacing } from "../characters/kits.ts";
import type { Character } from "../characters/sprite.ts";
import { bodyOf } from "../characters/stand.ts";
import { STAGE_PAWN, STAGE_PAWN_FIGURE, STAGE_RISE } from "../characters/boss-select.ts";
import { SpriteAnim, prewarmAnims } from "./BossEffect.tsx";
import { bossAnims } from "./BossCharacter.tsx";

/**
 * The boss select's stage figure (BossSelect.tsx): the picked boss in his idle, from his kit. In the match's chunk with his code (Nov 16,
 * the bundle split), loaded as the Boss raid screen opens; the select's tiles and faces draw from the first load (BossPortrait.tsx).
 */
/**
 * Where a boss stands on the stage, in % of the spot's width (cqi): his body's middle over the platform's middle and his soles on the
 * platform's line, every boss alike (Eric, Dec 4: "every fucking screen size ... these bosses are standing in the center"; "they should
 * all be down on the platform the same amount"). Both measured from his idle's first frame (characters/stand.ts `bodyOf`: his props, his
 * shadow and his glows left out), so no boss needs a number of his own. His figure aims at STAGE_PAWN pawns tall (Nov 12; the tuning
 * knob is in characters/boss-select.ts), never taller than the room above his feet (a tall one, the giraffe or the Hidden Boss, is held
 * to that room, not cut off), and never so wide that either side of what he draws (a lasso, a rifle) leaves the spot: he's drawn
 * smaller then, his body's middle kept where it is (before Dec 4 he slid aside, off the middle). Worked out once a character.
 */
const PX = 0.8;
/** The old cap (before Nov 11): a figure's head-to-feet height, in cqi. Never drawn smaller than that old size (unless too wide). */
const TALLEST = 56;
/** The platform's middle, in cqi of the spot's width. */
const FOOT_AT = 50;
/**
 * The room above a boss's feet on the stage, in cqi: its feet sit 12% up from the bottom of the spot (.bs-spot), a spot is 124:96,
 * so the feet are 88% of the spot's height down. The speech bubble sits above the spot now (Nov 12, Eric: "never over the
 * head"), so the whole height is the room, less a sliver for the head's outline.
 */
const STAGE_ROOM = (1 - 0.12) * ((100 * 96) / 124) - 1;
export interface StagePlace {
  /** The canvas's left edge, width and bottom (its soles on the platform's line), in cqi of the spot's width. */
  left: number;
  width: number;
  bottom: number;
  /** His body's middle and soles in frame px, as drawn on the stage (mirrored there when he's turned): what a test measures. */
  mid: number;
  sole: number;
}
const placed = new Map<string, StagePlace>();
export function placeOnStage(ch: Character, idle: string, rise: boolean, mirror: boolean, props: readonly string[] = []): StagePlace {
  const key = `${ch.id}:${rise}:${mirror}:${props.join(",")}`;
  let p = placed.get(key);
  if (!p) {
    const body = bodyOf(ch, ch.anims[idle]!.frames[0]!, props);
    // (His height is his body's: a prop (Chandy's rifle slung up his back) never sizes a boss. Eric, Nov 18: "why is this mofo so SMALL".)
    const tall = Math.max(1, body.sole + 1 - body.top);
    // (His props stay in the room, though: the rifle's tip under the speech bubble, never cut off at the stage's top.)
    const tallAll = Math.max(tall, body.sole + 1 - body.drawnTop);
    // (Mirrored about his frame's middle: his body and what he draws go with it.)
    const mid = mirror ? ch.w - body.mid : body.mid;
    const [x0, x1] = mirror ? [ch.w - 1 - body.x1, ch.w - 1 - body.x0] : [body.x0, body.x1];
    // (Either side of what he draws stays on the spot, his body's middle on the platform's: the room each side of it.)
    const fit = Math.min(FOOT_AT / Math.max(0.5, mid - x0), (100 - FOOT_AT) / Math.max(0.5, x1 + 1 - mid));
    // (Bigger, never smaller than before: the old size is the floor, the aim is about two pawns tall (STAGE_PAWN), the room above the feet
    // the cap, plus the band the bubble rises into when `rise`. Nov 12.)
    const room = STAGE_ROOM + (rise ? STAGE_RISE : 0);
    const px = Math.min(fit, Math.max(Math.min(PX, TALLEST / tall), Math.min((STAGE_PAWN * STAGE_PAWN_FIGURE) / tall, room / tallAll)));
    placed.set(key, (p = { left: FOOT_AT - mid * px, width: ch.w * px, bottom: -(ch.h - body.sole - 1) * px, mid, sole: body.sole }));
  }
  return p;
}

export function BossStageFigure({ name, since, still, rise }: { name: string; since: number; still: boolean; rise: boolean }) {
  const kit = bossKit(name);
  if (!kit) return null;
  const idle = kit.anims.idle ?? "idle";
  // (Facing your pawn across the stage, left of it (Nov 17, kits.ts PLACE_FACING): a drawing that faces the other way mirrored.)
  const art = artOf(kit);
  const { mirror } = placeFacing(kit, art, "stage");
  const { left, width, bottom, mid, sole } = placeOnStage(art, idle, rise, mirror, [...(kit.barProps ?? []), ...(kit.props ?? [])]);
  return (
    <span class="bs-stand" data-mid={mid.toFixed(2)} data-sole={sole}>
      <SpriteAnim ch={art} anim={idle} since={since} still={still} class={`bs-sprite${mirror ? " bs-mirror" : ""}`} style={{ left: `${left}cqi`, width: `${width}cqi`, bottom: `${bottom}cqi` }} />
    </span>
  );
}

/** The picked boss's moves made ahead in quiet slices (sprite.ts lazyAnim; BossEffect.tsx prewarmAnims), on the Boss raid screen. */
export const prewarmBoss = (name: string | undefined): (() => void) => prewarmAnims(bossAnims(name));
