import { LONG_ALPHABET, PASSWORD, cleanCode, shownCode } from "@chessroyale/core";
import { hmac } from "./accounts.ts";
import { passwordKeys } from "./passwords.ts";

/**
 * Support codes (Dec 24; docs/areas/accounts.md): what a closed account's player emails to show it's theirs, as an account with a
 * username has no email to write from. Shown with the closed message (a ban shows only its line: docs/rules/eric.md), only after a proven sign-in (api.ts), and checked by an admin
 * on that account's own page (payments-admin.ts). A code is worked out from the account, the day and when its password was set, under
 * PASSWORD_KEY: nothing is stored, it opens nothing, and a new password ends the old ones.
 */
type Keys = Parameters<typeof passwordKeys>[0];
interface Owner {
  id: string;
  pass_at: number | null;
}
const DAY = 86_400_000;

async function codeOf(key: string, u: Owner, day: number): Promise<string> {
  const b = await hmac(key, `support-code:${u.id}:${day}:${u.pass_at ?? "none"}`);
  return Array.from({ length: PASSWORD.supportCode.letters }, (_, i) => LONG_ALPHABET[b[i]! & 31]!).join("");
}

/** Today's code for an account, as it's shown ("ABCDE-FGHJK"), or null: no key to make one with. */
export async function supportCode(env: Keys, u: Owner, now: number): Promise<string | null> {
  const keys = passwordKeys(env);
  return keys && shownCode(await codeOf(keys.now, u, Math.floor(now / DAY)));
}

/** The day (its start) a typed code was shown for this account, in the last PASSWORD.supportCode.days, or null: it isn't one. */
export async function supportCodeDay(env: Keys, u: Owner, typed: string, now: number): Promise<number | null> {
  const keys = passwordKeys(env);
  const { letters } = PASSWORD.supportCode;
  // (What was typed is counted too: cleanCode cuts a longer one at its length.)
  const typedLetters = typed.slice(0, 64).replace(/[^0-9a-z]/gi, "");
  const code = cleanCode(typedLetters, true);
  if (!keys || typedLetters.length !== letters || code.length !== letters) return null;
  const today = Math.floor(now / DAY);
  for (let day = today; day > today - PASSWORD.supportCode.days; day--)
    for (const key of [keys.now, keys.old]) if (key && (await codeOf(key, u, day)) === code) return day * DAY;
  return null;
}
