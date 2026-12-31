import { useEffect, useState } from "preact/hooks";
import { adminTools } from "../admin-tools.ts";
import type { Character } from "../characters/sprite.ts";
import { Pic } from "../home-art/Pic.tsx";

/** Whether Rush has been opened on this device (Start.tsx): until then an admin's home keeps Auto chess's card, as everyone's does. */
const OPENED = "brc.rush";
export function rushOpened(): void {
  try {
    localStorage.setItem(OPENED, "1");
  } catch {
    /* No storage: home keeps Auto chess's card. */
  }
}
export function rushOnHome(): boolean {
  if (!adminTools()) return false;
  try {
    return localStorage.getItem(OPENED) === "1";
  } catch {
    return false;
  }
}

/**
 * Rush's card on home, in Auto chess's place on a device that has opened it, for admins only while it's a prototype (Eric: "just replace it with this button for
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
