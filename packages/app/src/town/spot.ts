/**
 * The last town spot (Eric, Nov 27: "if the last spot you were was in the battle tower and you closed out of it, then the next time you
 * load into the town, it should take you right back there"): the return point you were inside, kept as you go in (never every step) and
 * let go as you come out on the street. The next town load (a reload, the app closed and opened again) starts you inside it, straight
 * in, the street not loaded until you go out (Town.tsx `direct`); the Battle Tower in front of its clerk.
 * Only a return point is kept (Eric, Dec 9: "a switch in the battle tower ... if you left the town, you spawn back here after you've
 * left. Everything else you can always just spawn back in the center of town"; shops.ts `ShopDef.returnPoint`, the tower's alone): closed
 * inside any other building, the town opens on the plaza. A spot kept before Dec 9 for another building, or for one that no longer
 * exists here: the plaza, and it's let go.
 * This device's for now, by account (a guest's too); following you across devices on the account is a follow-up (a stored field: the
 * full lane): docs/decisions/2026-11-27-town-return.md, docs/decisions/2026-12-09-rooms-one-path.md.
 */

/** What's kept: the building's home id and when (ms). */
export interface TownSpot {
  home: string;
  at: number;
}

const KEY = "brc.town.spot";

/** The storage key for an account (a guest's own id too; none yet: the device's). */
export const spotKey = (user: string | null | undefined): string => (user ? `${KEY}.${user}` : KEY);

/** A kept spot read back: its home if it's one `can` lets you start in, else null (nothing kept, a bad or old value, a home gone). */
export function parseSpot(raw: string | null, can: (home: string) => boolean): string | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<TownSpot> | null;
    return v && typeof v.home === "string" && v.home && can(v.home) ? v.home : null;
  } catch {
    return null;
  }
}

type Store = Pick<Storage, "getItem" | "setItem" | "removeItem">;
function local(): Store | null {
  try {
    return localStorage;
  } catch {
    return null;
  }
}

/** The spot kept for `key`, if `can` lets you start there (a bad one is let go). */
export function readSpot(key: string, can: (home: string) => boolean, store: Store | null = local()): string | null {
  try {
    const raw = store?.getItem(key) ?? null;
    const home = parseSpot(raw, can);
    if (raw !== null && home === null) store?.removeItem(key);
    return home;
  } catch {
    return null;
  }
}

/** You're inside `home` now (null: out on the street; nothing kept). */
export function keepSpot(key: string, home: string | null, now = Date.now(), store: Store | null = local()): void {
  try {
    if (home) store?.setItem(key, JSON.stringify({ home, at: now } satisfies TownSpot));
    else store?.removeItem(key);
  } catch {
    // (No storage: the town opens on the plaza, as before.)
  }
}

/**
 * A one-time "take me there" (Dec 17, scoresheets part 4: the Item Forger's "Go there"): the next town load opens on the street and walks
 * you in at that building's door once it's drawn (Town.tsx; only "shop", the town shop, so far: its card's "Go in"). Held in memory for this
 * page only, and taken by the first town load after it. `keeper` (Dec 30): whose window opens once you're in: you walk up to him.
 */
export interface GoTo {
  home: string;
  keeper?: "talk" | "aside";
}
let goTo: GoTo | null = null;
export function goToRoom(home: string, keeper?: GoTo["keeper"]): void {
  goTo = { home, keeper };
}
/** The "take me there" asked for, once (then it's gone). */
export function takeGoTo(): GoTo | null {
  const g = goTo;
  goTo = null;
  return g;
}
