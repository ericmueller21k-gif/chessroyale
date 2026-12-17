# The privacy page lists hc_emails (Dec 14, 2026)

#1422's builder found that `hc_emails` (the two email choices kept for "Continue with Google", up to `AGE_GATE.answerMinutes`, deleted at
sign-in; api.ts `EMAILS_COOKIE`) was missing from the privacy page's cookie list, which must name everything the game stores. Added. It's
needed to make the account the player asked for, so it's under "what the game needs to work".
