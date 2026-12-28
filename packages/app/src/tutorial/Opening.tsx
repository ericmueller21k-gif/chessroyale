import { mountOf, shownLook, sideOfPawn, type ItemLook } from "@chessroyale/core";
import { account, myPawnColor } from "../account.ts";
import { Avatar, hatAtCap } from "../components/Items.tsx";
import { loadRide } from "../components/rides/load.ts";

/**
 * The opening (Eric, Dec 23: "you are dropped into the center of the screen and a single light is beaming down on your blank pawn with your
 * name above it. Then suddenly it starts to fully light up and the whole screen is revealed"). `dark`: nothing yet; `beam`: the light on
 * your pawn; `up`: the dark opens from your pawn outward over the part's screen; `gone`: over. Your pawn wears what you wear from the first moment
 * (Eric, Dec 26: "render in by default ... your actual pawn the whole time"), as the screen under the dark draws it. It's a vector drawing, so
 * it's sharp at every size it shows, and it can outlast the dark (`pawn`) for the part to send it somewhere.
 */
export type OpeningLook = "dark" | "beam" | "up" | "gone";

/** Your pawn in the opening: what you wear, and its color. `asInTown`: types.ts. */
export interface OpeningPawn {
  look: ItemLook | undefined;
  side: "w" | "b";
  ride: boolean;
}
/** Your pawn as the part's first screen draws it, once the drawing of what it's on or in has loaded. */
export async function openingPawn(asInTown = false): Promise<OpeningPawn> {
  const look = shownLook(account().profile?.locker?.look);
  if (look?.outfit || asInTown) await loadRide(mountOf(look)?.def);
  return { look, side: asInTown ? sideOfPawn(myPawnColor()) : "w", ride: asInTown };
}

/** Where a pawn drawn in `el` is on the screen: its own square, whatever it wears or rides (a ride's picture holds more than the pawn). */
export function pawnSquare(el: Element): { x: number; y: number; width: number } {
  const svg = el.querySelector<SVGSVGElement>(".avatar > .avatar-ride, .avatar > .avatar-skin");
  const m = svg?.getScreenCTM();
  if (m) return { x: m.e, y: m.f, width: 100 * m.a };
  const r = (el.querySelector(".avatar > piece") ?? el).getBoundingClientRect();
  return { x: r.left, y: r.top, width: r.width };
}

export function Opening({ look, upMs, name, you, pawn, pawnRef }: { look: OpeningLook; /** How long the dark takes to open. */ upMs: number; name: string; you: OpeningPawn; pawn: boolean; pawnRef: { current: HTMLDivElement | null } }) {
  return (
    <div class={`tut-opening ${look}`} style={{ "--tut-up": `${upMs}ms` }} aria-hidden="true">
      {look !== "gone" && (
        <>
          <div class="tut-black" />
          <div class="tut-pool" />
          <div class="tut-beam" />
        </>
      )}
      {pawn && (
        <div class="tut-you" ref={pawnRef}>
          <Avatar {...you} outlined={you.ride && "town"} />
        </div>
      )}
      {look !== "gone" && <p class={`tut-name${hatAtCap(you.ride ? you.look : { ...you.look, ride: undefined }) ? " tall" : ""}`}>{name}</p>}
    </div>
  );
}
