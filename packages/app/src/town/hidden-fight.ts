/**
 * The Hidden Boss's fight from his room being played on this device, by its lobby's code (Dec 30): a page loaded again during it joins it
 * as his room's again, with its screens and its way back to his door. Before, a reload took it for any lobby: place numbers came back in
 * the players box, the frame changed and the result's "Back to town" was "Home". As the maze keeps its match (kept-result.ts).
 */
const KEY = "hunchess.hiddenFight.v1";

export interface KeptHiddenFight {
  lobby: string;
  pass: string;
  seat: number;
}

/** Kept as you go in; null as you leave it. */
export function keepHiddenFight(k: KeptHiddenFight | null): void {
  try {
    if (k) localStorage.setItem(KEY, JSON.stringify({ ...k, lobby: k.lobby.toUpperCase() }));
    else localStorage.removeItem(KEY);
  } catch {
    // (No storage: a reload takes it for any lobby's match.)
  }
}

/** The one kept for this lobby's code, or null. */
export function keptHiddenFight(code: string): KeptHiddenFight | null {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null") as Partial<KeptHiddenFight> | null;
    if (!k || k.lobby !== code.toUpperCase() || typeof k.pass !== "string" || typeof k.seat !== "number") return null;
    return { lobby: k.lobby, pass: k.pass, seat: k.seat };
  } catch {
    return null;
  }
}
