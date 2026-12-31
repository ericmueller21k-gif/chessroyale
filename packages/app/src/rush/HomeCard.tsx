import { adminTools } from "../admin-tools.ts";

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
 * testing"). On the first load, so it brings nothing of the mode with it. Its picture is a pawn with a wind-up key, until the figures' own (rush/figures/).
 */
const PAWN = ["...KKKK.....", "..KGGGGK....", "..KGWGGK....", "..KGGGGK....", "...KGGK..K.K", "..KGGGGK.KSK", "...KGGK.K.K.", "...KGGKKS...", "...KGGK.K.K.", "..KGGGGK.KSK", ".KGGGGGGKK.K", ".KKKKKKKK..."];
const INK: Record<string, string> = { K: "#1a1406", G: "#f2c14e", W: "#fff1c4", S: "#c3c9d4" };

export function RushMark({ size = 28 }: { size?: number }) {
  return (
    <svg viewBox="0 0 12 12" width={size} height={size} shape-rendering="crispEdges" aria-hidden="true">
      {PAWN.flatMap((row, y) => [...row].map((c, x) => INK[c] && <rect key={`${x},${y}`} x={x} y={y} width="1" height="1" fill={INK[c]} />))}
    </svg>
  );
}

export function RushHomeCard({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" class="rd-card rd-half" onClick={onClick}>
      <span class="rd-face" aria-hidden="true">
        <RushMark />
      </span>
      <span class="rd-card-text">
        <strong>Rush</strong>
      </span>
    </button>
  );
}
