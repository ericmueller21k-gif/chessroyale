import { ADMIN, TRACKERS, TUTORIAL, isAdminCopy, starterItem, type EquipSlot } from "@chessroyale/core";
import { account, adminAccount, type Profile } from "./account.ts";

/**
 * The one place that decides whether an admin's tools show on this device (Dec 30; docs/decisions/2026-12-30-admin-sweep.md): the testing
 * buttons, the grants, practice mode, the bosses for admins first, the test switches in the address, an admin's copies of every item.
 *
 * Who is an admin is the server's word (`/api/me`), and it checks every admin request itself. This only hides: with "See the game as a
 * player" on (Settings, Testing), the app takes the account for a player's (`playerView`), so nothing in it can tell an admin is playing.
 * `adminTools()` is what a screen asks; no screen reads the profile's `admin` itself (packages/app/test/admin-tools.test.ts).
 */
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

/** An admin's tools and perks are on: the account is an admin's, and it isn't seeing the game as a player. */
export const adminTools = (): boolean => !!account().profile?.admin;

/** An admin is seeing the game as a player: for what the server still sends an admin's page (its test bots, the test ladder's rows). */
export const seeingAsPlayer = (): boolean => adminAccount() && !toolsShown();

/** Turns an admin's tools on or off on this device. (Through account.ts `showAdminTools`, which tells every screen.) */
export function setToolsShown(on: boolean): void {
  chosen = on;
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
    const equipped = Object.fromEntries(Object.entries(shop.equipped).map(([slot, id]) => [slot, copies.includes(id) ? starterItem(slot as EquipSlot).id : id])) as typeof shop.equipped;
    p.shop = { ...rest, owned: shop.owned.filter((id) => !copies.includes(id)), equipped, board: isAdminCopy(shop.board) ? null : shop.board };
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
