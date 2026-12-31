import { champ } from "./roster.ts";

/** An ult goes off: whose and which, on their arrow's strip in the colors of the side it's for. */
export function UltBanner({ id, side }: { id: string; side: 0 | 1 }) {
  const c = champ(id);
  return c ? (
    <div class={`ub ${side ? "them" : "you"}`} role="status">
      <b>{c.tile ?? c.name}</b> {c.ult.name}
    </div>
  ) : null;
}
