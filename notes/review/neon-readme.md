# Neon's (Gemini's) notes on the README, Dec 17

I'll send you the Gemini responses as they come in.
README & Review Plan (`README_1.md`)
Nine overnight draft PRs are queued (`#1447`–`#1455`, none merged), and you've attached packets 1–3 (`#1448`, `#1449`, `#1451`) alongside the README. Because these packets summarize the branches without including raw `git diff`s, each review below separates confirmed design/spec findings (ready to send straight to a fix session) from exact diff checks (lines the packet asks to verify against the branch).

Key cross-PR calls and sequencing from the README:

* Merge-conflict pair: `#1452` and `#1455` conflict in 3 files (will review their resolution once packets 6a–6d are attached).
* Report only: `#1450` (1,000-player staging load test) is a report with 9 proposed fixes for you to pick, not code fixes.
* Open calls for you before merge: `#1451`'s Safari 15 / iOS 15 cutoff, `#1451`'s Cloudflare dashboard check (Bot Fight Mode JS detections, Web Analytics, plus Email Obfuscation and Rocket Loader — see below), and `#1447`'s legal sign-off line contradicting the Nov 30 rule.
* CI note: `#1448` had 1 unrelated flake (`e2e/xp.spec.ts:467`); `#1449` and `#1451` are green across the full suite (1,441–1,442 tests).
