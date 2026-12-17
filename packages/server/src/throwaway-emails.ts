import type { Sql } from "./accounts.ts";
import { THROWAWAY_DOMAINS } from "./throwaway-domains.ts";

/**
 * Throwaway email addresses (Dec 17; docs/decisions/2026-12-17-throwaway-emails.md). An address at a throwaway domain (throwaway-domains.ts:
 * the disposable-email-domains project's list, bundled), or under one ("x.mailinator.com"), can't make an account by an emailed code, or be
 * added to one as a way in by a code. An account that already has such an address keeps signing in with it. api.ts checks it at the code's
 * start (so no email is sent) and again at its check (a code sent before this existed). Google sign-ins aren't checked: a Google account
 * made with a throwaway address makes its account and brings the address (accounts.ts adoptGoogleEmail), one account per Google account.
 */

/** The line the sign-in box shows (docs/rules/writing.md). */
export const THROWAWAY_LINE = "We don't accept throwaway email addresses. Please use another email address.";

/**
 * Privacy relays (Dec 17, the outside review of #1449): the addresses a mail service gives a person to keep their own private. Each
 * forwards to a real inbox for as long as its owner wants, so it's a real address. One at these domains, or under one, is never refused,
 * whatever the list says after a refresh (none is on it today).
 */
export const PRIVACY_RELAYS: readonly string[] = [
  // Apple's Hide My Email: Sign in with Apple's addresses, and iCloud+'s (icloud.com, private.icloud.com).
  "privaterelay.appleid.com",
  "icloud.com",
  // DuckDuckGo Email Protection.
  "duck.com",
  // Firefox Relay (a paying member's masks are under a name of their own: mask@name.mozmail.com), and its first domain.
  "mozmail.com",
  "relay.firefox.com",
  // Proton Pass.
  "passmail.net",
  "passmail.com",
  "passinbox.com",
  "passfwd.com",
  // SimpleLogin.
  "simplelogin.com",
  "simplelogin.co",
  "simplelogin.io",
  "simplelogin.fr",
  "aleeas.com",
  "slmail.me",
  "slmails.com",
  "silomails.com",
  "8alias.com",
  "8shield.net",
  "dralias.com",
  // IronVest (once Blur) masked email: a relay like the rest, though the upstream list names it (Dec 17, the director).
  "opayq.com",
];
const relays = new Set(PRIVACY_RELAYS);

/** The list as a set, made the first time it's needed (once per Worker instance; most requests never need it). */
let domains: Set<string> | null = null;

/**
 * The domain mail to an address goes to, from the part after its "@", spelled as the list spells domains: lowercase ASCII, no trailing dot
 * ("mailinator.com." names the same domain). accounts.ts cleanEmail keeps most characters there (not spaces, "@" or what mail puts around
 * an address), and a mail service may read a look-alike spelling (fullwidth letters, an ideographic full stop for a dot, a soft hyphen
 * inside the name, "%6d" for "m") as mailinator.com, so the domain is read the way the web reads a host name (the URL standard's, the same
 * in Workers and Node), which folds all of those. One that isn't a host name is looked up as typed.
 */
function mailDomain(typed: string): string {
  let host = typed;
  try {
    host = new URL(`http://${typed}`).hostname;
  } catch {
    // (Not a host name: as typed.)
  }
  return host.toLowerCase().replace(/\.+$/, "");
}

/** Whether `address` (as accounts.ts cleanEmail leaves it) is at a throwaway domain or under one. A privacy relay's never is. */
export function throwawayAddress(address: string): boolean {
  const at = address.lastIndexOf("@");
  if (at < 0) return false;
  // (The domain, then each domain above it, down to two labels: "a.b.mailinator.com", "b.mailinator.com", "mailinator.com".)
  const names: string[] = [];
  for (let d = mailDomain(address.slice(at + 1)); d.includes("."); d = d.slice(d.indexOf(".") + 1)) names.push(d);
  if (names.some((d) => relays.has(d))) return false;
  const listed = (domains ??= new Set(THROWAWAY_DOMAINS.split("\n").filter(Boolean)));
  return names.some((d) => listed.has(d));
}

/** Whether `address` is refused: a throwaway one that no account has yet. An account's own address never is. */
export async function newThrowaway(sql: Sql, address: string): Promise<boolean> {
  return throwawayAddress(address) && !(await sql.first("SELECT 1 AS ok FROM users WHERE email = ?", address));
}
