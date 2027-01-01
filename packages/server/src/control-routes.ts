import type { ControlRoute } from "./control-call.ts";
import { PLAYER_ROUTES } from "./control-players.ts";
import { PASSKEY_ROUTES } from "./control-passkeys.ts";

/**
 * Every page and action of the Control Room (control.ts runs them, behind its locks). A new one is a row in its own file's list, added here;
 * control.test.ts then asks it without each lock in turn, and permissions-table.ts wants a row for it.
 */
export const CONTROL_ROUTES: readonly ControlRoute[] = [...PASSKEY_ROUTES, ...PLAYER_ROUTES];
