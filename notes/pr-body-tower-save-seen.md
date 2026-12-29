Main's run on 24b71512 needed a retry on "the champion saves you on a floor": the test never saw him getting up in the dock.

**Cause:** he gets up in 0.86 s and "is back up" shows for 1.2 s (measured in the page), while the test looks about once a second. It can
look before and after and miss him.

**Changed test check** (`e2e/battle-tower.spec.ts`; this test isn't one of Eric's guards)
- `.god-king[data-anim="rise"]` visible, then the status "is back up" → both, in the same moment, in the record the page keeps of what the
  dock showed.

Nothing players see changes. The test passes. Reasons: `docs/decisions/2026-12-29-tower-save-seen-by-the-page.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
