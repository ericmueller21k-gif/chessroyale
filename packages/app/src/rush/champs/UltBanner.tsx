import { championDef, type ChampionId, type Side } from "@chessroyale/chess/rush";
import { shortName } from "./ChampFace.tsx";

/** An ult goes off: whose and which, on their arrow's strip in the colors of the side it's for. */
export function UltBanner({ id, side }: { id: ChampionId; side: Side }) {
  const c = championDef(id);
  return (
    <div class={`ub ${side ? "them" : "you"}`} role="status">
      <b>{shortName(c)}</b> {c.ult.name}
    </div>
  );
}
