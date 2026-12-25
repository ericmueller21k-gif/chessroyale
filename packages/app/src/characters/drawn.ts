/**
 * What's been drawn, let go once it's old (Dec 24, the long evening). Every boss met kept his drawn frames for good, 10 to 15 MB each: a
 * phone that met them all in one evening held some 250 MB of pictures it would never show again. A drawing now goes once `KEEP_BOSSES`
 * other bosses have come up since it was last used; they're only kept to save time, so it's drawn again if he comes back.
 * The most bosses on one screen is three, so nothing on it ever goes.
 */
const KEEP_BOSSES = 4;

/** The last bosses to come up, the newest first. */
let recent: string[] = [];
/** How many times a boss came up who wasn't among them. */
let turn = 0;
/** Each store's drawings by the turn they were last used at, the newest first. */
const stores: WeakMap<object, unknown>[][] = [];
/** What's been drawn ahead (a boss's powers), and the turn it was at. */
const ahead = new Map<string, number>();

/**
 * A store of drawings, each by what it draws (a frame, a part): characters that share a frame share its drawing. One that's asked for is
 * used, so what's on screen is never old.
 */
export function drawings<K extends object, V>(): { get: (k: K) => V | undefined; set: (k: K, v: V) => void } {
  const byAge: WeakMap<object, unknown>[] = [new WeakMap()];
  stores.push(byAge);
  return {
    get: (k) => {
      const at = byAge.findIndex((m) => m.has(k));
      if (at < 0) return undefined;
      const v = byAge[at]!.get(k) as V;
      if (at > 0) byAge[0]!.set(k, v);
      return v;
    },
    set: (k, v) => void byAge[0]!.set(k, v),
  };
}

/** A boss comes up (a battle's, or one picked on the Boss Battle screen): what's old goes. */
export function bossUp(name: string): void {
  const had = recent.includes(name);
  recent = [name, ...recent.filter((n) => n !== name)].slice(0, KEEP_BOSSES);
  if (had) return;
  turn++;
  for (const byAge of stores) {
    byAge.unshift(new WeakMap());
    byAge.length = Math.min(byAge.length, KEEP_BOSSES);
  }
}

/** Whether `key` is still to be drawn ahead: once, and again once its drawings may have gone. */
export function drawAhead(key: string): boolean {
  if (turn - (ahead.get(key) ?? -Infinity) < KEEP_BOSSES) return false;
  ahead.set(key, turn);
  return true;
}
