import { SIGN_IN } from "./settings.ts";

/**
 * The emailed sign-in code's two forms, shared by the app's field and the server (server accounts.ts; docs/decisions/2026-12-03-long-codes.md):
 * 6 digits, or, for an address past its wrong codes for the day (SIGN_IN.wrongPerDay), SIGN_IN.longLength characters of LONG_ALPHABET
 * (Crockford's base 32: no I, L, O or U, so none is taken for another), emailed in two halves with a dash.
 */
export const LONG_ALPHABET = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/**
 * What was typed or pasted, as the code it stands for: a 6-digit code's digits; a long one in capitals with O read as 0 and I or L as 1,
 * and anything else (spaces, the dash) left out. Cut to the form's length.
 */
export function cleanCode(text: string, long: boolean): string {
  if (!long) return text.replace(/\D/g, "").slice(0, 6);
  return text
    .toUpperCase()
    .replace(/O/g, "0")
    .replace(/[IL]/g, "1")
    .replace(/[^0-9A-HJKMNP-TV-Z]/g, "")
    .slice(0, SIGN_IN.longLength);
}

/** A code as the email shows it: a long one's halves joined by a dash, easier to read. */
export const shownCode = (code: string): string => (code.length > 6 ? `${code.slice(0, Math.ceil(code.length / 2))}-${code.slice(Math.ceil(code.length / 2))}` : code);
