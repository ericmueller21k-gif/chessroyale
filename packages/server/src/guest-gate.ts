import { GUEST_LINES, guestMayCall } from "@chessroyale/core";
import type { Sql } from "./accounts.ts";
import { SESSION_COOKIE, readCookie, signInRequired, signUpFirst, type AccountEnv } from "./api.ts";
import { sessionSignedIn } from "./ban-gate.ts";

/**
 * The guest gate (Eric, Dec 14: "I don't want anything wasting our server resources for them. So like the solo boss mode is the only thing
 * that doesn't cost us anything"; docs/decisions/2026-12-14-guests-bosses-only.md). Run by the Worker before every `/api/*` route, the
 * lobbies' WebSockets included (index.ts), after the ban gate. Where sign-in is set up, a request without a signed-in session (a guest:
 * no session at all since Dec 14, or a guest session from before) reaches only:
 * - the routes a guest's device needs (core's guestMayCall: signing in and up, its own profile, the kill switches, crash reports, an
 *   invite link's check), and
 * - the machines' routes, each with its own check of who calls: Stripe's webhook (its signature) and the admin routes (an admin's
 *   session, or Access's token for the residents' and test accounts' programs).
 * Everything else answers 403 `{message: GUEST_LINES.account, signUp: true}` (the app opens the sign-up prompt) before its route runs, so
 * nothing is read, written or spent for a guest. Where sign-in isn't set up (local, the e2e, staging), it does nothing: guests play as
 * before. A database that doesn't answer lets the request through, as the ban gate does: the route's own checks still need an account.
 */
export async function guestGate(sql: Sql, env: AccountEnv, request: Request, url: URL, now: number): Promise<Response | null> {
  if (!signInRequired(env) || guestMayCall(request.method, url.pathname) || machineRoute(url.pathname)) return null;
  const token = readCookie(request, SESSION_COOKIE);
  if (token) {
    try {
      if (await sessionSignedIn(sql, env.DB!, request, token, now)) return null;
    } catch (e) {
      console.log(`guest gate: ${String(e)}`);
      return null;
    }
  }
  return signUpFirst(GUEST_LINES.account);
}

/** The routes machines call without a player's session, each checking its caller itself (Stripe's signature; an admin or Access's token). */
const machineRoute = (path: string): boolean => path === "/api/stripe/webhook" || path.startsWith("/api/admin/");
