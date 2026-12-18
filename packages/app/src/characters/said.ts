/**
 * What the bosses have said this visit (Eric, Dec 5: Folio said "Every game's a draft. Write one?" outside the town, in its
 * building and as the game began; "he should only say that once"). A visit runs from the town square (or the boss select) through
 * a boss's building to the end of its battle. Every place a boss speaks a line of its own picks one not yet said this visit, and a
 * line is said at most once in it: the town's bubbles (town/world.ts), the select stage (boss-select.ts `selectLine`), the building's
 * line (shops/challenge.ts `lineOf`) and the battle's entrance (boss-beats.ts `pickLine`). Once a place's lines are all said, it says
 * nothing, except the battle's entrance: where a long walk in the town used up every one, it says the one said longest ago rather
 * than start the battle in silence. One memory on this device; a new visit starts as the town opens or the boss select shows (`newVisit`), and with the
 * second battle with no town between (a rematch, the Hidden Boss's second form: `battleStarts`), so the visit ends with its battle. A
 * tower floor's visit starts as the town reopens after the last floor's match. The entrance picks from this device's memory, so two
 * players in one online raid can see different entrance lines; nothing judged or scored reads it.
 * docs/decisions/2026-12-05-banners-and-lines-once.md; docs/areas/bosses.md, "Lines said once a visit".
 */

/** Each line said this visit, with when (in order). */
const said = new Map<string, number>();
let order = 0;
/** A place's line, picked once for its moment (a key), so drawing it again never picks another. */
const picked = new Map<string, string | null>();
/** A battle has begun this visit. */
let battled = false;

/** A new visit: nothing said yet. */
export function newVisit(): void {
  said.clear();
  picked.clear();
  pickedIn = new WeakMap();
  lastOf.clear();
  battled = false;
}

/**
 * A battle begins (its intro: boss-figure.ts resetBeats): the first of a visit keeps what the town, the building and the select stage
 * said; a later one starts a new visit. Its moments' keys repeat from battle to battle, so their picks are forgotten either way.
 */
export function battleStarts(): void {
  if (battled) said.clear();
  picked.clear();
  pickedIn = new WeakMap();
  battled = true;
}

/** The line each of a battle moment's pools gave last (by the pool), for `notTwice`: kept through a rematch, cleared with a new visit. */
const lastOf = new Map<readonly string[], string>();
/** Each pool's picks this battle, by the moment's key, for `notTwice` (forgotten as a battle starts, as `picked` is). */
let pickedIn = new WeakMap<readonly string[], Map<string, string>>();

/**
 * A battle moment's line (`key`, unique to the moment): the pool's line at `i` (the key's hash, so every device that saw the same
 * moments picks the same), except that it's never the line this pool gave last: that one moves on to the next. Picked once for
 * the moment, so drawing it again gives the same line. Eric, Dec 13: every boss moment has several lines, never the same twice running.
 */
export function notTwice(pool: readonly string[], key: string, i: number): string {
  let mine = pickedIn.get(pool);
  if (!mine) pickedIn.set(pool, (mine = new Map()));
  const had = mine.get(key);
  if (had !== undefined) return had;
  let line = pool[i % pool.length]!;
  if (pool.length > 1 && lastOf.get(pool) === line) line = pool[(i + 1) % pool.length]!;
  lastOf.set(pool, line);
  mine.set(key, line);
  return line;
}

/** The lines of `pool` not yet said this visit. */
export const unsaid = (pool: readonly string[]): string[] => pool.filter((l) => !said.has(l));

/** Whether `line` has been said this visit. */
export const wasSaid = (line: string): boolean => said.has(line);

/** `line` is said (or about to be). */
export function noteSaid(line: string): void {
  said.set(line, order++);
}

/**
 * The line for one moment (`key`, unique to it this visit): the first time, `choose` picks from the pool's lines not yet said (none
 * left: no line, or with `oldest` the one said longest ago) and it's noted said; after that, the same answer.
 */
export function onceFor(key: string, pool: readonly string[], choose: (left: readonly string[]) => string, oldest = false): string | null {
  if (picked.has(key)) return picked.get(key)!;
  const left = unsaid(pool);
  const line = left.length ? choose(left) : oldest && pool.length ? pool.reduce((a, b) => (said.get(b)! < said.get(a)! ? b : a)) : null;
  if (line !== null) noteSaid(line);
  picked.set(key, line);
  return line;
}
