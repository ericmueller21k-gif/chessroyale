import { SWORD_H, SWORD_W, swordRuns, type SwordLook } from "./forge-swords.ts";

/**
 * The Forge's sword (forge-swords.ts, the Checkered Blade), as crisp pixels in one SVG. Its own small module (Dec 17, part 4): home's quests
 * card and the Item Forger's pop-up draw it without loading the Forge's window and flow (Forge.tsx).
 */
export function SwordArt({ look, cls = "" }: { look: SwordLook; cls?: string }) {
  return (
    <svg class={`fg-sword ${look === "transcendent" ? "fg-shiny " : ""}${cls}`} viewBox={`0 0 ${SWORD_W} ${SWORD_H}`} shape-rendering="crispEdges" aria-hidden="true">
      {swordRuns(look).map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.fill} />
      ))}
    </svg>
  );
}
