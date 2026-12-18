Fixes the crate-buy flake from PR #1471's run (shop.spec.ts:2011, desktop). The tap on Buy had landed (both buttons grayed), but CI's server answered after the 5 s the bought line's check allows. Locally it answers in about 40 ms.

**What changed:** the test's three buys wait for POST /api/shop/crate's answer, then check the pop-up's words in the usual 5 s. Test and docs only; nothing a player sees.

**Checks changed (old → new):** "crates and the bundle for coins (Dec 13)": the bought line within 5 s of the tap → the buy's answer, then the bought line within 5 s (the same for the bundle and the Boss Crate). Words, rows and sizes checked are unchanged. It guards no rule in docs/rules/eric.md.

**Docs:** docs/decisions/2026-12-18-shop-buy-answer-wait.md; a lesson story ("Two checks that read the wrong moment", both flakes) and a rule in LESSONS.md. The branch also carries the town change and its revert; net, nothing from it (the town fix is its own PR, pending Eric's OK on a guard test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
