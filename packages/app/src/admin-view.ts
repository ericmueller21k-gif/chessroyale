import { ADMIN, TRACKERS, TUTORIAL, isAdminCopy, starterItem, type EquipSlot } from "@chessroyale/core";
import type { Profile } from "./account.ts";

/** What "See the game as a player" does to an admin's account (admin-tools.ts): this device's choice, and the account as a player's. */
const KEY = "hunchess.adminTools";

/** This device's own choice; null: none made yet, so the setting's (ADMIN.toolsShown). */
let chosen: boolean | null = (() => {
  try {
    const v = globalThis.localStorage?.getItem(KEY);
    return v === "1" ? true : v === "0" ? false : null;
  } catch {
    return null;
  }
})();

/** Whether an admin on this device sees their tools (false: they see the game as a player). Says nothing about who is an admin. */
export const toolsShown = (): boolean => chosen ?? ADMIN.toolsShown;

/**
 * The choice as the server reads it, sent with every request and live connection (server admin.ts `seenAsPlayer`): what an admin plays from
 * here is then a player's. Only a device that made the choice has the cookie, so only an admin's.
 */
function tellServer(on: boolean): void {
  try {
    document.cookie = `${ADMIN.viewCookie}=${on ? 1 : 0}; Path=/; SameSite=Lax; Max-Age=${400 * 86_400}${location.protocol === "https:" ? "; Secure" : ""}`;
  } catch {
    // (No page, or no cookies: the server goes by the setting.)
  }
}
// (Again as each page opens: a device that chose before the server was told, and a cookie never runs out while it's in use.)
if (chosen !== null) tellServer(chosen);

/** This device's choice from here on. */
export function setToolsShown(on: boolean): void {
  chosen = on;
  tellServer(on);
  try {
    localStorage.setItem(KEY, on ? "1" : "0");
  } catch {
    // (It lasts until a reload.)
  }
}

/**
 * An admin's profile as a player's would be: not an admin's, without what the server adds for one (its copies of every item, what's worn of
 * them, and the scoresheets, tutorials and Auto chess that aren't open to players yet). What the account really owns stays.
 */
export function playerView({ admin: _admin, autochessOpen: _autochess, ...p }: Profile): Profile {
  const { shop, locker } = p;
  if (shop) {
    const { admin: copies = [], ...rest } = shop;
    const yours = (board: string | null) => (isAdminCopy(board) ? null : board);
    const equipped = Object.fromEntries(Object.entries(shop.equipped).map(([slot, id]) => [slot, copies.includes(id) ? starterItem(slot as EquipSlot).id : id])) as typeof shop.equipped;
    p.shop = { ...rest, owned: shop.owned.filter((id) => !copies.includes(id)), equipped, board: yours(shop.board), ...(shop.boards ? { boards: { w: yours(shop.boards.w), b: yours(shop.boards.b) } } : {}) };
  }
  if (locker) {
    const { scoresheets, chest, tutorialCrates, ...rest } = locker;
    const worn = Object.entries(locker.equipped).filter(([, id]) => !isAdminCopy(id));
    const slots = new Set(worn.map(([slot]) => slot));
    p.locker = {
      ...rest,
      items: locker.items.filter((i) => !isAdminCopy(i.id)),
      equipped: Object.fromEntries(worn),
      look: Object.fromEntries(Object.entries(locker.look).filter(([slot]) => slots.has(slot))),
      ...(TRACKERS.enabled && scoresheets ? { scoresheets } : {}),
      ...(TUTORIAL.live && chest ? { chest } : {}),
      ...(TUTORIAL.live && tutorialCrates ? { tutorialCrates } : {}),
    };
  }
  return p;
}
