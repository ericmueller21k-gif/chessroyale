import { bossUp } from "../characters/drawn.ts";
import { artOf, bossKit, placeFacing } from "../characters/kits.ts";
import { placeOnStage } from "../characters/stand.ts";
import { SpriteAnim, prewarmAnims } from "./BossEffect.tsx";
import { bossAnims, bossSounds } from "./BossCharacter.tsx";
import { warmSounds } from "../sound.ts";

/**
 * The boss select's stage figure (BossSelect.tsx): the picked boss in his idle, from his kit. In the match's chunk with his code (Nov 16,
 * the bundle split), loaded as the Boss raid screen opens; the select's tiles and faces draw from the first load (BossPortrait.tsx).
 */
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

/**
 * The picked boss's moves made ahead in quiet slices (sprite.ts lazyAnim; BossEffect.tsx prewarmAnims), on the Boss raid screen, and his
 * sounds in the sound worker (warmSounds; a no-op before the page's first tap): asked for in the battle's first moment, the first one
 * he plays came before the worker's answer and was made on the page (Ginger's, 64 ms on a slowed phone. Dec 11).
 */
export const prewarmBoss = (name: string | undefined): (() => void) => {
  const kit = bossKit(name);
  if (kit) (bossUp(kit.ch.name), warmSounds(bossSounds(kit)));
  return prewarmAnims(bossAnims(name));
};
