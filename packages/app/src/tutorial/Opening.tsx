import { Avatar } from "../components/Items.tsx";

/**
 * The opening (Eric, Dec 23: "you are dropped into the center of the screen and a single light is beaming down on your blank pawn with your
 * name above it. Then suddenly it starts to fully light up and the whole screen is revealed"). `dark`: nothing yet; `beam`: the light on
 * your pawn; `up`: the dark opens from your pawn outward over the part's screen; `gone`: over. Your pawn is one vector drawing, so it's
 * sharp at every size it shows, and it can outlast the dark (`pawn`) for the part to send it somewhere.
 */
export type OpeningLook = "dark" | "beam" | "up" | "gone";

export function Opening({ look, upMs, name, pawn, pawnRef }: { look: OpeningLook; /** How long the dark takes to open. */ upMs: number; name: string; pawn: boolean; pawnRef: { current: HTMLDivElement | null } }) {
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
          <Avatar side="w" />
        </div>
      )}
      {look !== "gone" && <p class="tut-name">{name}</p>}
    </div>
  );
}
