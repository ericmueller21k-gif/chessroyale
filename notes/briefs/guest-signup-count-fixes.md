# #1422 fix round: the review's findings (Opus, xhigh; full lane)

PR #1422 "Count sign-ups after a guest trial again (the guest mark)", branch `claude/guest-signup-count` (head bce48914). Push to the same
branch (no force-push). First merge `origin/main` in once #1425 has merged (it fixes the shared unit red, fairplay-bosses "Pooled by"; if it
hasn't merged when you're done, merge main anyway and say so). The review (director's summary; verify each against the code):

- **M1, privacy (director's call, Dec 14, under docs/decisions/2026-11-30-legal-calls.md):** don't set `hc_guest` for visitors in the EU, the
  EEA, the UK or Switzerland (Cloudflare's country, `request.cf.country`; read how the code already gets the country, e.g. the Weekly Cup's
  US+Canada check, and reuse it). ePrivacy Art. 5(3) / UK PECR reg. 6 need consent for device storage that isn't strictly necessary, and a
  counting cookie isn't. Elsewhere it stays. Then make the privacy page true: Legal.tsx:315 ("We only store what the game needs to work, so
  there's nothing to accept") is false with `hc_guest` listed under it; reword so it's true (e.g. what the game needs plus one count mark,
  not set in the EU, EEA, UK or Switzerland). Rebase the decision note's reasoning on the device-storage rule (≤10 lines). A unit test: an
  EU country gets no mark, a US one does; and when the country is unknown, pick the safe side (no mark) and say so.
- **L1:** a ban-sign-in (evasion) case with `hc_guest=1` that checks `signupAfterGuest` stays 0. Show it fails if the mark reaches
  `evasionAccount`.
- **L2:** funnel.ts:7 and the PR body: old `signupAfterGuest` keys were 0 only from #1415 (Dec 14, 08:24 UTC); before that they counted guests
  who finished a game then signed up in place. Correct the comment and the body ("Last 7 days" may hold old-meaning counts until about Dec 21).
- **L3, wording (docs/rules/writing.md), Legal.tsx:335-336:** e.g. "hc_guest says only that this browser chose to play as a guest. It lasts
  30 days, or until you sign in. If you make an account while it's there, we add one to a daily count of guests who signed up, and that count
  doesn't say who you are." Line 309, "and every player's", no longer stretches to cover the count. Bump the page's UPDATED date if you change it.
Run `node scripts/impact.mjs --since bce48914` before pushing; the changed tests and typecheck locally; CI does the rest. Keep the full-e2e
label's run green (wait for it; fix red at its cause). Send the updated PR body (≤40 lines, with a "Review" section: M1, L1-L3 and what
changed) in your report. Read CLAUDE.md and notes/briefs/rules-common.md. Report in 5 lines with send_message to "@parent". Commits end with
only `Claude-Session: <your session URL>`, no Co-Authored-By.
