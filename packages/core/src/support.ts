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

/**
 * Rank Protection, as players read it (Eric, Dec 2: "Rank Protection - your line plus something about new accounts, mention 2 things, less
 * lost for new accounts, and we try to avoid pairing proven accounts with new ones ... We never want you to feel like you lost ranked
 * points unfairly (add this line but make it stronger)"): the Handbook's Chess first and the Ranks pop-up. The rules: RANKED_1V1.newAccounts,
 * RANK_PROTECTION; docs/decisions/2026-12-02-rank-protection.md.
 */
export const RANK_PROTECTION_TEXT = {
  // (Dec 3, the ranked audit's section 2: what's true. Points come back when a person bans the player, which is the only way anyone is
  // banned; the engine pool or a review alone gives nothing back yet, and the hidden rating isn't restored.)
  cheaters: "If you lose rank points to a player who is later banned for cheating, you get every point back.",
  newPairs: "New accounts are paired with other new accounts whenever possible, even across a bigger rating gap",
  newLosses: "if you do lose to a new account, it costs you fewer points",
  promise: "Every ranked point you lose should be lost fairly, and if it wasn't, we give it back.",
};
/** Eric's line whole (the Ranks pop-up); the Handbook gives it as a point with three under it (no point over 60 words). */
export const RANK_PROTECTION_LINE = `${RANK_PROTECTION_TEXT.cheaters} ${RANK_PROTECTION_TEXT.newPairs}, and ${RANK_PROTECTION_TEXT.newLosses}. ${RANK_PROTECTION_TEXT.promise}`;
