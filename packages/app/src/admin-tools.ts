import { account } from "./account.ts";
import { setToolsShown } from "./admin-view.ts";
import { keepDrawing } from "./drawing-switches.ts";
import { pageLocation } from "./fit/page.ts";

/**
 * The one place that decides whether an admin's tools show on this device (Dec 30; docs/decisions/2026-12-30-admin-sweep.md): the testing
 * buttons, the grants, practice mode, the bosses for admins first, the test switches in the address, an admin's copies of every item.
 *
 * Who is an admin is the server's word (`/api/me`), and it checks every admin request itself. This only hides: with "See the game as a
 * player" on (Settings, Testing), `account()` answers an admin's account as a player's (admin-view.ts), so nothing that reads it can tell
 * an admin is playing. No screen reads the profile's `admin` itself: it asks here (packages/app/test/admin-tools.test.ts).
 */

/** An admin's tools and perks are on: the account is an admin's, and it isn't seeing the game as a player. */
export const adminTools = (): boolean => !!account().profile?.admin;

/** An admin is seeing the game as a player: for what the server still sends an admin's page (its test bots, the test ladder's rows). */
export const seeingAsPlayer = (): boolean => !!account().asPlayer;

/** The account is an admin's, whether its tools show or not: for the switch that brings them back (Settings), and nothing else. */
export const adminAccount = (): boolean => adminTools() || seeingAsPlayer();

/** An admin's tools on or off on this device. The page loads again: the town's homes and most test switches are read once, as it loads. */
export function showAdminTools(on: boolean): void {
  setToolsShown(on);
  // (The drawing switches too, before the page that comes reads them.)
  keepDrawing(on);
  pageLocation().reload();
}
