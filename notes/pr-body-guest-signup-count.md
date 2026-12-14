Title: Count sign-ups after a guest trial again (the guest mark)

## What changed
- "Play as a guest" (POST `/api/auth/guest-start`, not from a signed-in account) answers with `hc_guest=1` (HttpOnly, Secure, SameSite=Lax, `GUEST.markDays` = 30 days).
- A new account made by email or Google while the mark is there counts `signupAfterGuest` in the same batch as `signup` (`SignInExtra.afterGuest`, signInOnce's INSERT). Every sign-in clears the mark (`signInAs`). An evasion account doesn't count.
- `/admin/ops` "Front door" gets the row "Sign-ups after a guest trial" back (today, last 7 days). Old `signupAfterGuest` keys were 0 and are read as they are; no migration.
- The mark is unverified and only feeds the count; the code comments say so.

## Two calls that differ from the brief
- **The server sets the mark, not the app:** the tap already calls guest-start, every cookie of ours is server-set and HttpOnly (the app never writes `document.cookie`), and no app code changes. Guests already past the landing page before the deploy (today's only) aren't marked.
- **The privacy page changes:** Legal.tsx's rule says a PR that changes what the game stores changes the policy. The cookie list gains `hc_guest`, "counting how many guests sign up" joins the legitimate interests, "no analytics" becomes "no analytics services" (as In short says), and UPDATED is Dec 14. The legal reasoning is in the decision note. If you take this out, the policy won't list the cookie.

## What players see
- Privacy policy, new line: "**hc_guest** says only that this browser played as a guest, for 30 days or until you sign in. If you make an account while it's there, we add one to a daily count of guests who signed up, which never says who."
- Key-sizes sheets of the privacy page at the cookie list, light and dark: branch `stills/guest-signup-count`.

## Changed checks (old → new)
- funnel.test.ts "sign-ups after playing as a guest, no longer counted: old keys skipped, no ops row" → "sign-ups after a guest trial: counted on the ops page beside sign-ups; an unknown kind is skipped".
- funnel.test.ts "a brand-new account counts…": today's counts now include `signupAfterGuest: 0`.
- New: funnel.test.ts, the guest mark (set by guest-start; counted with it by email and Google; cleared by every sign-in; nothing counted without it; no mark from a signed-in tap). sign-in-races.test.ts, two tabs of a marked browser making the same account, email and Google: counted once. landing.spec.ts, the tap's answer leaves `hc_guest=1`.
- No guard test from docs/rules/eric.md changed.

## Tests
Typecheck passes. These vitest files pass: accounts-audit, accounts, age-gate, guest-limits, ban-sign-in, funnel, sign-in-races, handbook and internal-handbook (180 + 63 tests). The landing e2e test "the mode carousel…" passes on the phone project locally.

## Lane
Full (sign-in): add the `full-e2e` label, then an independent review and a delta re-review.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrzpXZifPFH763ZNYH
