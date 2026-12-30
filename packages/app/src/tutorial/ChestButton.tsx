import { useEffect, useState } from "preact/hooks";
import { lazyGroup } from "../lazy.tsx";

/** The Welcome Chest's page and opening, its own chunk: asked for as the fifth part ends (Stage.tsx), so the end card's button starts at once. */
export const chestPage = lazyGroup(() => import("../welcome-chest/ChestPage.tsx"), ["crates", "locker", "scoresheets", "champions"]);

/** Whether the Welcome Chest is open, over whatever you're on (welcome-chest/Layer.tsx draws it): its page, or straight at its `opening`. */
export type ChestShown = boolean | "opening";
let open: ChestShown = false;
const subs = new Set<(o: ChestShown) => void>();
export function showChest(on: ChestShown): void {
  open = on;
  for (const f of [...subs]) f(on);
}
export function useChestShown(): ChestShown {
  const [seen, draw] = useState(open);
  useEffect(() => {
    subs.add(draw);
    draw(open);
    return () => void subs.delete(draw);
  }, []);
  return seen;
}
