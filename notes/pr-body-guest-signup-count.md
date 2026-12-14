## What changed
- "Play as a guest" (POST `/api/auth/guest-start`, not from a signed-in account) answers with `hc_guest=1` (HttpOnly, Secure, SameSite=Lax, `GUEST.markDays` = 30 days), except in the EU, the EEA, the UK and Switzerland, or where Cloudflare's country is unknown (`GUEST.markNotIn`, api.ts `guestMarkHere`).
- A new account made by email or Google with the mark (read only where it may be set) counts `signupAfterGuest` in the same batch as `signup`. Every sign-in clears the mark, in every country. An evasion account doesn't count.
- `/admin/ops` "Front door" gets the row "Sign-ups after a guest trial" back. Old `signupAfterGuest` keys counted guests who finished a game and then signed up in place; they were 0 only from #1415 (Dec 14, 08:24 UTC), so "Last 7 days" may hold old-meaning counts until about Dec 21. No migration.
- The server sets the mark (the tap already calls guest-start, and every cookie of ours is server-set and HttpOnly). No app code changes.

## Review (this round)
- **M1:** the mark is never set or read in the EU (with its outermost regions and Åland), the EEA, the UK (with Gibraltar and the Crown Dependencies) or Switzerland, nor with no country, "XX" or Tor's "T1" (the safe side). The decision note now rests on ePrivacy Art. 5(3) and PECR reg. 6. The privacy page says where it isn't set, and its legal-bases paragraph no longer lists the count, since EU and UK players never get the mark.
- **L1:** new test: ban evasion by email and by Google from a marked browser. The account is banned by evasion and `signupAfterGuest` stays 0. With the mark passed into `evasionAccount` the test fails (tried).
- **L2:** funnel.ts's comment and this body are corrected (above).
- **L3:** the hc_guest line is reworded as suggested. "And every player's" covers only what it did before #1422. UPDATED stays December 14, 2026.

## What players see (privacy policy)
- Cookies intro: "We only store what the game needs to work. The one exception is hc_guest, a cookie that helps us count how many guests sign up, and we don't set it in the EU, the EEA, the UK or Switzerland. There's nothing to accept, and none of it comes from other companies."
- New item: "**hc_guest** says only that this browser chose to play as a guest. It lasts 30 days, or until you sign in. If you make an account while it's there, we add one to a daily count of guests who signed up, and that count doesn't say who you are."
- "no analytics" → "no analytics services" (as In short says).
- Key-sizes sheets of the cookie list, light and dark: branch `stills/guest-signup-count` (tablet across shows the same black bands as before this PR).

## Changed checks (old → new)
- funnel.test.ts "sign-ups after playing as a guest, no longer counted…" → "sign-ups after a guest trial: counted on the ops page beside sign-ups; an unknown kind is skipped".
- funnel.test.ts "a brand-new account counts…": today's counts include `signupAfterGuest: 0`.
- New in funnel.test.ts: the guest mark (requests from the US); the mark's countries (M1: every listed place and no country get none, the US and Canada do, a mark brought to Germany isn't counted and is cleared); ban evasion with the mark (L1). sign-in-races.test.ts: two marked tabs, counted once. landing.spec.ts: the tap leaves `hc_guest=1` (e2e's country is fixed to US).
- No guard test from docs/rules/eric.md changed.

## Tests
Typecheck passes; funnel, sign-in-races, handbook and fairplay-bosses pass. Each new check fails when its code is broken: the mark into evasionAccount, the mark set everywhere, an unknown country allowed, or the mark read in the EU. Main (with #1425) is merged in. CI on 078058df is green: check, all 15 e2e shards (full-e2e) and result, with no flaky test.

## Lane
Full (sign-in): the `full-e2e` label, an independent review and a delta re-review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtqNZKwS5UFbBnweSe
