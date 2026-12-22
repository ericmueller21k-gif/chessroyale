/**
 * Stained Glass (Eric, Dec 21; core `CHROMAS`): a champion's cloth as panes of colored glass, laid by this one rule on every champion, so
 * his file does nothing for it. A look asks for it with a palette key of two characters for each cloth key: the key and its pane's
 * number (`b0` to `b4`), or `LEAD` (the thin line between panes). His folds keep their own keys, so a pane has their light and shadow.
 *
 * The panes are laid on each part as it's painted, before it's turned, mirrored or rippled, so they move with him: a rose window about the
 * middle of the part's cloth, a round pane with rings of panes round it, turned along the cloth's length. An arm painted again for every
 * pose so keeps the same colors at its middle and its ends, whichever way it points (the two ends are alike, as nothing says which is which).
 * A wide part (a trunk, a robe) keeps its panes upright instead: which way it's longest changes as it breathes, and its panes would jump.
 */
export const PANES = 5;
export const LEAD = PANES;

/** Where one ring of panes ends and the next starts, from the middle, in pixels. */
const RINGS = [4.6, 10.6, 16.6] as const;
/** The least cloth the round pane shows on a part with more round it: with less (the Ninja's hood is open there) it's one with its ring. */
const ROUND_LEAST = 30;

/** What turns with its cloth: how much longer than wide (0 round, 1 a line), and how narrow (its spread across, in pixels squared). */
const CLEARLY_LONG = 0.6;
const NARROW = 12.6;

const byLook = new WeakMap<Readonly<Record<string, string>>, ReadonlySet<string> | null>();
/** The cloth keys a look lays panes on, or null. */
export function glassCloth(look: Readonly<Record<string, string>> | undefined): ReadonlySet<string> | null {
  if (!look) return null;
  let cloth = byLook.get(look);
  if (cloth === undefined) {
    const keys = Object.keys(look).filter((k) => k.length === 2 && k[1] === `${LEAD}`);
    byLook.set(look, (cloth = keys.length ? new Set(keys.map((k) => k[0]!)) : null));
  }
  return cloth;
}

/** A part's own first pane: its name without its pose ("armL:21,29,…" is "armL"), so neighbors differ and a pose never recolors it. */
function firstPane(name: string): number {
  let h = 0;
  for (const c of name.split(":")[0]!) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h % PANES;
}

/** A part's cells with its cloth cut into panes: each cloth key followed by its pane's number. */
export function glazed(cells: readonly (readonly (string | null)[])[], name: string, cloth: ReadonlySet<string>): (string | null)[][] {
  let [n, sx, sy, xx, yy, xy] = [0, 0, 0, 0, 0, 0];
  cells.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c || !cloth.has(c)) return;
      n++;
      sx += x;
      sy += y;
      xx += x * x;
      yy += y * y;
      xy += x * y;
    }),
  );
  const out = cells.map((row) => [...row]);
  if (!n) return out;
  const [cx, cy] = [sx / n, sy / n];
  // The way the cloth runs: along its longest spread when it's clearly long, or narrow (a limb); else upright.
  const [vx, vy, cov] = [xx / n - cx * cx, yy / n - cy * cy, xy / n - cx * cy];
  const [mid, off] = [(vx + vy) / 2, Math.hypot((vx - vy) / 2, cov)];
  const runs = off > mid * CLEARLY_LONG || (mid - off < NARROW && off > mid * 0.2);
  const turn = runs ? Math.atan2(2 * cov, vx - vy) / 2 : Math.PI / 2;
  const [ux, uy] = [Math.cos(turn), Math.sin(turn)];
  const first = firstPane(name);
  let round = 0;
  cells.forEach((row, y) => row.forEach((c, x) => c && cloth.has(c) && Math.hypot(x - cx, y - cy) < RINGS[0] && round++));
  const pane = (x: number, y: number): number => {
    const [dx, dy] = [x - cx, y - cy];
    const r = Math.hypot(dx, dy);
    const ring = RINGS.findIndex((to) => r < to);
    if (ring === 0 && (round >= ROUND_LEAST || round * 2 > n)) return first;
    const [along, across] = [dx * ux + dy * uy, dy * ux - dx * uy];
    const at = ring < 0 ? RINGS.length : Math.max(1, ring);
    // Every other ring's lines fall between the last one's.
    const side = at % 2 ? Math.abs(along) > Math.abs(across) : along * across > 0;
    return (first + 2 * at - (side ? 1 : 0)) % PANES;
  };
  const isCloth = (x: number, y: number) => !!cells[y]?.[x] && cloth.has(cells[y]![x]!);
  cells.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c || !cloth.has(c)) return;
      const p = pane(x, y);
      const lead = (isCloth(x + 1, y) && pane(x + 1, y) !== p) || (isCloth(x, y + 1) && pane(x, y + 1) !== p);
      out[y]![x] = `${c}${lead ? LEAD : p}`;
    }),
  );
  return out;
}
