import type { Sql } from "./accounts.ts";
import { THROWAWAY_DOMAINS } from "./throwaway-domains.ts";

/**
 * Throwaway email addresses (Dec 17; docs/decisions/2026-12-17-throwaway-emails.md). An address at a throwaway domain (throwaway-domains.ts:
 * the disposable-email-domains project's list, bundled), or under one ("x.mailinator.com"), can't make an account by an emailed code, or be
 * added to one as a way in. An account that already has such an address keeps signing in with it. api.ts checks it at the code's start (so
 * no email is sent) and again at its check (a code sent before this existed). Google sign-ins aren't checked: Google's addresses are its own.
 */

/** The line the sign-in box shows (docs/rules/writing.md). */
export const THROWAWAY_LINE = "We don't accept throwaway email addresses. Please use another email address.";

/** The list as a set, made the first time it's needed (once per Worker instance; most requests never need it). */
let domains: Set<string> | null = null;

/** Whether `address` (as accounts.ts cleanEmail leaves it: trimmed, lowercase) is at a throwaway domain or under one. */
export function throwawayAddress(address: string): boolean {
  const at = address.lastIndexOf("@");
  if (at < 0) return false;
  domains ??= new Set(THROWAWAY_DOMAINS.split("\n").filter(Boolean));
  // (The domain, then each domain above it, down to two labels: "a.b.mailinator.com", "b.mailinator.com", "mailinator.com". A trailing dot
  // ("mailinator.com.") names the same domain.)
  for (let d = address.slice(at + 1).replace(/\.+$/, ""); d.includes("."); d = d.slice(d.indexOf(".") + 1)) if (domains.has(d)) return true;
  return false;
}

/** Whether `address` is refused: a throwaway one that no account has yet. An account's own address never is. */
export async function newThrowaway(sql: Sql, address: string): Promise<boolean> {
  return throwawayAddress(address) && !(await sql.first("SELECT 1 AS ok FROM users WHERE email = ?", address));
}
