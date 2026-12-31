import { useEffect, useState } from "preact/hooks";
import { adminTools } from "../admin-tools.ts";
import type { Character } from "../characters/sprite.ts";
import { Pic } from "../home-art/Pic.tsx";

/** `brc.rush` = "0" on this device: an admin's home keeps Auto chess's card (the tests that open Auto chess from home as an admin). */
export function rushOnHome(): boolean {
  if (!adminTools()) return false;
  try {
    return localStorage.getItem("brc.rush") !== "0";
  } catch {
    return true;
  }
}

/**
 * Rush's card on home, in Auto chess's place, for admins only while it's a prototype (Eric: "just replace it with this button for
 * testing"). It's on the first load, so its picture comes when the card shows (rush/figures/home-card.ts): only an admin fetches it.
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
