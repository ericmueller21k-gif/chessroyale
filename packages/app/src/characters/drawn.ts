/**
 * What's been drawn, let go once it's old (Dec 24, the long evening). Every boss met kept his drawn frames for good, 10 to 15 MB each: a
 * phone that met them all in one evening held some 250 MB of pictures it would never show again. A character's drawings now go once
 * `KEEP_BOSSES` other bosses have come up since he was last drawn; they're only kept to save time, so he's drawn again if he comes back.
 * The most bosses on one screen is three, so nothing on it ever goes.
 */
const KEEP_BOSSES = 4;

/** The last bosses to come up, the newest first. */
let recent: string[] = [];
/** How many times a boss came up who wasn't among them. */
let turn = 0;
/** Each character's (and effect's) last drawing: the turn it was at. */
const drawnAt = new Map<string, number>();
const kept: Map<string, unknown>[] = [];
/** What's been drawn ahead (a boss's powers), and the turn it was at. */
const ahead = new Map<string, number>();

/** A store of drawings for each character, by its id: asked for as it draws, so one still drawn is never old. */
export function drawings<K extends object, V>(): (id: string) => WeakMap<K, V> {
  const by = new Map<string, WeakMap<K, V>>();
  kept.push(by);
  return (id) => {
    drawnAt.set(id, turn);
    let m = by.get(id);
    if (!m) by.set(id, (m = new WeakMap()));
    return m;
  };
}

/** A boss comes up (a battle's, or one picked on the Boss Battle screen): what's old goes. */
export function bossUp(name: string): void {
  const had = recent.includes(name);
  recent = [name, ...recent.filter((n) => n !== name)].slice(0, KEEP_BOSSES);
  if (had) return;
  turn++;
  for (const [id, at] of drawnAt)
    if (turn - at >= KEEP_BOSSES) {
      drawnAt.delete(id);
      for (const by of kept) by.delete(id);
    }
}

/** Whether `key` is still to be drawn ahead: once, and again once its drawings may have gone. */
export function drawAhead(key: string): boolean {
  if (turn - (ahead.get(key) ?? -Infinity) < KEEP_BOSSES) return false;
  ahead.set(key, turn);
  return true;
}
