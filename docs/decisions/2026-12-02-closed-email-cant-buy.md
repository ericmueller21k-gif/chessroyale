# A closed account's email can't buy again (Dec 2, 2026)

Eric, Dec 2, on the review of #1154's nit 7 (an account closed for two chargebacks could be erased and its owner sign up again and buy):
"that sounds like a real issue ... just make it a simple solution". The brief: `notes/briefs/chargeback-reuse-and-canada.md`. The calls:

1. **Its own small table, `closed_identities` (kind, hash, at).** Fair play's `fairplay_identities` doesn't fit: a row there whose
   account has no case counts as banned (`identityOwner`), so a new account with the email would be banned from playing. The hashing is
   fair play's own (`identityHashes`: the email normalized, so Gmail's dots, a +tag or capitals don't get around it; the Google id),
   moved to `identity.ts` so purchases.ts can use it without loading accounts.ts. No account id and no address are stored.
2. **No secret salt.** The hash is prefixed with its kind, as fair play's. A secret would need a key in Eric's account, and an email can
   be guessed anyway; what matters is that the table holds no address and no account, and the privacy policy says so.
3. **Written at the closing, and again at the erase.** (Changed on the review of #1159, should 1: written only at the erase, the 90 days
   after the 2nd chargeback, when a retry is likeliest, were open to a +tag or dotted spelling of the same mailbox.) The chargeback that
   closes the account writes the rows in its batch; every erase (the schedule's after 90 days, an admin's Erase; a closed account can't
   reach Delete account) writes them again, only while `closed_at` is set, refreshing `at`. A Reopen (the chargeback carve-out) deletes
   them in its batch, including the same mailbox's row from another closed account: Reopen says this person may buy. After the erase only
   an admin's SQL can lift the bar (payments.md says so).
4. **Kept 7 years** (`PAYMENTS.closed.barYears`) from the latest erase: as long as the sales records that hold those chargebacks (the
   privacy policy's 7 years). The schedule's `eraseClosed` deletes older rows each run, and the check ignores them meanwhile.
5. **Treated as the hold.** Core's `BuyFacts.barred` comes after closed: every Buy says "Purchasing isn't available on this account."
   with no reason or date, no age is asked, and the checkout's statement refuses it too. Its taps aren't counted (it has no `hold_until`).
   Nothing else changes: the account plays, earns and spends as any other. Its own download says `closedAccountBefore`.
6. **The terms say it too.** The brief asked for the privacy line (what's kept, why, how long). The terms' closed-account point also
   gets one sentence (a new account with the same email or Google account can play but can't buy, for 7 years), for the reason PR 11
   stated the pause in public: a no-reason screen is fair when the rule is published in advance.

Still open (PR 9's m2, unchanged): a held account's refund count and hold start over if it's deleted; only a closed account's carry on.
