# PARKED (Eric, Dec 2: "we don't need to do the 14-day thing right now ... maybe we can do it later ... a permanent closure with no grace period is fine"). Delete account: 14 days to change your mind (Opus, xhigh; accounts and stored data; FULL lane)

**Eric, Dec 2:** "if somebody wants their account deleted, or like their data ... we could easily just put like a button that says ...
delete account and wipe data, but ... there could be a case where somebody logs onto somebody's account, so we'd want somewhere to
restore it ... put a notification that just says like we hold it for 2 weeks in case this was done by mistake. Like you have 2 weeks
to restore this, just like contact us with your email associated with the account."

Today (main): Settings → Delete account erases at once and "can't be undone" (`docs/areas/accounts.md`, "Download my data and Delete
account"; `docs/decisions/2026-10-15-delete-my-account-and-download-my-data.md`). Change it to:
- **Delete account** asks first, then closes the account at once: every session signed out, the player out of queues, lobbies, friends'
  lists and leaderboards, and shown to others as a deleted account. The confirmation and a notice after it say plainly: "Your account
  will be deleted on <date>. Until then you can restore it: sign in, or email support@hunchess.com from the account's email." (Fit
  `docs/rules/writing.md`.)
- **For 14 days** (one setting) nothing is erased. Signing in by email code or Google during that time shows the date and a **Restore my
  account** button (and Sign out); restoring brings everything back as it was. Support can restore too, by the account's email, with an
  admin endpoint (logged with the admin's email). After 14 days the schedule erases it exactly as today's delete does (one code path).
- Download my data stays immediate and works during the 14 days.
- Edge cases to decide and record: a guest account (no sign-in to come back with: keep today's immediate erase, or say why not); a
  ban or fair play case open (keep what fair play keeps, as today); a refund or chargeback on a pending account (PR 9, #1142, may not be
  merged yet: if it isn't, leave a clear hook and a note); a new sign-up with the same email during the 14 days (offer the restore).
- **The legal call is ours** (CLAUDE.md, Nov 30): write it in the decision note, and update the privacy policy and terms in plain words
  (the 14 days, how to restore, that it's erased after). GDPR's "without undue delay" and CCPA's 45 days both allow a short grace period
  that's told up front; say so in the note with your reasoning.
Branch `claude/delete-grace` from origin/main (Rank Protection #1143 and refunds #1142 touch the same erase code; merge main in as they
land). Prove it: server units (delete closes, restore within 14 days by sign-in and by support, erase at day 14 equals today's erase,
nothing erased before it, the edge cases), the app e2e on phone and computer (delete, sign in, restore), typecheck. One still per
platform (the restore screen). eric.md: nothing hidden or shifting. PR body to `notes/pr-body.md`. Push at each real step. Don't open
PRs or wait on CI. Commits end with only `Claude-Session: <your session URL>`. American English. Report in 5 lines.
