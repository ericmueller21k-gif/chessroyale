/**
 * The support address and the ban line (moved from fair play's signals when they went to packages/anticheat, Dec 2: the app shows
 * these, so they stay in core).
 */
/** Where a banned player writes for more information (Eric, Nov 13): appeals come by email and a person answers them. */
export const SUPPORT_EMAIL = "support@hunchess.com";
/**
 * The one line a banned account sees (Eric, Nov 13: "Your account has been banned. For more information, email support."): on the ban
 * screen (the address a mailto link), in every answer the server gives a banned session or sign-in, and in the ban email.
 * docs/decisions/2026-11-13-ban-blocks-sign-in.md.
 */
export const BANNED_LINE = `Your account has been banned. For more information, email ${SUPPORT_EMAIL}.`;
