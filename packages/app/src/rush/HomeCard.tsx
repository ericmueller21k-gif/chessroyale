import { useEffect, useState } from "preact/hooks";
import { adminTools } from "../admin-tools.ts";
import type { Character } from "../characters/sprite.ts";
import { Pic } from "../home-art/Pic.tsx";

/** Rush's card is on home for admins only, while it's a prototype. */
export const rushOnHome = (): boolean => adminTools();

/**
 * Rush's card on home, the fourth, between Auto chess's and Events' (Eric, Jan 1: "add rush as a 4th option on the screen bottom buttons"). It's on the first load, so its picture comes when the card shows (rush/figures/home-card.ts): only an admin fetches it.
 */
export function RushHomeCard({ onClick }: { onClick: () => void }) {
  const [picture, setPicture] = useState<Character | null>(null);
  useEffect(() => {
    void import("./figures/home-card.ts").then((m) => setPicture(m.RUSH_CARD), () => undefined);
  }, []);
  return (
    <button type="button" class="rd-card rd-half" onClick={onClick}>
      <span class="rd-face" aria-hidden="true">
        {picture ? <Pic ch={picture} scale={1} /> : <span style={{ display: "block", width: "32px", height: "32px" }} />}
      </span>
      <span class="rd-card-text">
        <strong>Rush</strong>
      </span>
    </button>
  );
}
