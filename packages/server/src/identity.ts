/**
 * A sign-in identity, hashed (Dec 2): fair play keeps a banned account's (fairplay_identities), and payments a closed account's after
 * its erase (purchases.ts closed_identities). Its own file, with no imports, so purchases.ts can use it: accounts.ts imports that
 * file's schema while it loads, so purchases.ts takes only types from accounts.ts (which re-exports these).
 */

export async function sha256(text: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * An email as one person's address (fair play's ban evasion): lower case, without a "+tag", and for Gmail without dots
 * (Gmail ignores them), so a.b+2@gmail.com and ab@gmail.com are the same.
 */
export function normalizeEmail(email: string): string {
  const [local = "", domain = ""] = email.trim().toLowerCase().split("@");
  const base = local.split("+")[0]!;
  const gmail = domain === "gmail.com" || domain === "googlemail.com";
  return `${gmail ? base.replace(/\./g, "") : base}@${gmail ? "gmail.com" : domain}`;
}

/** An account's sign-in identities as fair play keeps them for a ban: hashed. */
export async function identityHashes(u: { email: string | null; google_sub: string | null }): Promise<[string, string][]> {
  const out: [string, string][] = [];
  if (u.email) out.push(["email", await sha256(`email:${normalizeEmail(u.email)}`)]);
  if (u.google_sub) out.push(["google", await sha256(`google:${u.google_sub}`)]);
  return out;
}
