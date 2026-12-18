Fixes two flakes in code their PRs didn't touch. Tests and docs only; nothing a player sees.

1. **shop.spec.ts:2011** (desktop, PR #1471's run): the tap on Buy landed (both buttons grayed), but CI's server answered after the 5 s the bought line's check allows. Locally it answers in about 40 ms. The test's three buys now wait for POST /api/shop/crate's answer (any status under 500), then check the pop-up's words in the usual 5 s.
2. **town-controls.spec.ts:251** (phone, PR #1477's run): the phone page drew nothing for about 10 s as a run began, so no frame showed the pawn moving, and it was 30 squares on when the page came back. ranOn now counts its 10 s in drawn time (each gap between frames for at most 1 s), as the powers' beats have since Dec 13.

**Checks changed (old → new):**
- "crates and the bundle for coins (Dec 13)": the bought line within 5 s of the tap → the buy's answer, then the bought line within 5 s. Words, rows and sizes are unchanged.
- town-controls ranOn (hold to run, a run steers, and the view-locking test): a run's squares within 10 s of wall time → within 10 s of drawn time. The squares checked are unchanged.

Neither test guards a rule in docs/rules/eric.md.

**Docs:** docs/decisions/2026-12-18-shop-buy-answer-wait.md, docs/decisions/2026-12-18-run-wait-drawn-time.md, a lesson story and a LESSONS.md rule. (The branch also carries the town sharp-pawn commit and its revert; net, nothing of it. That fix is #1502, pending Eric's OK.)

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
