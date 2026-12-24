/**
 * The code a closed or banned account's player can send support to show it's theirs (server support-code.ts), after they proved it by signing
 * in: a cookie the server leaves for a few minutes, or null.
 */
export function supportCode(): string | null {
  return /(?:^|;\s*)hc_support=([0-9A-Z-]{4,20})(?:;|$)/.exec(document.cookie)?.[1] ?? null;
}
