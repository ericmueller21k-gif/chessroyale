import { artOf, bossKit, placeFacing } from "../characters/kits.ts";
import { placeOnStage } from "../characters/stand.ts";
import { SpriteAnim, frameImage, prewarmAnims } from "./BossEffect.tsx";
import { bossAnims } from "./BossCharacter.tsx";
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

/** The picked boss's moves made ahead in quiet slices (sprite.ts lazyAnim; BossEffect.tsx prewarmAnims), on the Boss raid screen. */
export const prewarmBoss = (name: string | undefined): (() => void) => prewarmAnims(bossAnims(name));

/**
 * A boss's figure and sounds made ahead, all at once (Dec 9: a challenge from the town, under his transition while Stockfish starts,
 * when the page has nothing else to do; App.tsx `challengeFromTown`): his moves and his phone bar's (what `prewarmBoss` makes in
 * slices), the pixels of his first seconds' frames (his entrance, his idle, his thinking: each frame's are made the first time it's
 * drawn, BossEffect.tsx `frameImage`), and his sounds, made in the sound worker. Made in his battle instead, the first of these cost
 * its first frames, and the rest ran while his transition slid off it. How long it took: the page's "boss-ahead" measure.
 */
export function makeBossAhead(name: string | undefined): void {
  const kit = bossKit(name);
  if (!kit) return;
  const t0 = performance.now();
  for (const a of bossAnims(name)) void a.frames;
  const first = new Set<string>([kit.anims.entrance ?? "entrance", kit.loops?.idle ?? "idle", kit.anims.thinking ?? "thinking", kit.loops?.thinking ?? "thinking"]);
  for (const ch of [kit.ch, ...(kit.bar ? [kit.bar] : [])]) for (const a of first) for (const f of ch.anims[a]?.frames ?? []) frameImage(ch, f);
  warmSounds(Object.values(kit.sounds));
  performance.measure("boss-ahead", { start: t0, end: performance.now() });
}
