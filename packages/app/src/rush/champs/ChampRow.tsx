import type { ComponentChildren } from "preact";
import { CHAMP_BAR } from "./roster.ts";

/** The champion bar: eight numbered cells, so the cell that's filling says which cost comes next. The fill is moved by whoever draws the frames. */
export function ChampBar({ fill }: { fill: (el: HTMLDivElement | null) => void }) {
  return (
    <div class="cb" role="img" aria-label="Your champion bar">
      <div class="cb-fill" ref={fill} />
      {Array.from({ length: CHAMP_BAR }, (_, i) => (
        <i key={i}>{i + 1}</i>
      ))}
    </div>
  );
}

/** What stands on a card that can't be played for another reason than its price. */
export const Tag = ({ children }: { children: ComponentChildren }) => <span class="cf-tag">{children}</span>;
