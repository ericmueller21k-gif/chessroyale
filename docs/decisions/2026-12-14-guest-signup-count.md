# Counting sign-ups after a guest trial (Dec 14, 2026)

**Eric:** "the guest thing I guess yea so we can see if guests are signing up or not."

**The call:** "Play as a guest"'s answer from the server sets the mark (`hc_guest`, HttpOnly, 30 days). A new account made with it counts
`signupAfterGuest` in the same batch as `signup`; every sign-in clears it. It's unverified and only feeds that count.

**Privacy (#1422's review; [legal calls](2026-11-30-legal-calls.md)):** ePrivacy Art. 5(3) and the UK's PECR reg. 6 ask consent
for device storage that isn't strictly needed, and a count isn't (Swiss law asks notice and a way to refuse). So the mark is never set or
read in the EU, the EEA, the UK, Switzerland or France's overseas territories (`GUEST.markNotIn`, Cloudflare's country), nor where the
country is unknown. The privacy page says so.
