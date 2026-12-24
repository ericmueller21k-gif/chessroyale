# Birdie's fall test knows every way Armored Birdie stands

**The fault:** `e2e/birdie.spec.ts`, "Birdie's fall", needed a second try on phone and computer in #1774's run ("at rest in p_idle"). Since #1770 your first move after the cutscene waits
until he's seen at rest, and the test knew only `p_idle`. When his reply takes a piece, he stands in `p_smug` from then on (as he does whenever he's ahead), so the test never moved again
and ran out its 160 seconds. The game is right: `p_idle`, `p_smug` and `p_rattled` are the same drawing (`birdie-figure.ts`).

**The fix:** the test counts all three as standing. No game code changes.

**Changed checks (old → new)**
- `birdie.spec.ts`, "Birdie's fall": at rest means `p_idle` → `p_idle`, `p_smug` or `p_rattled`, both where the test waits and where it checks. Every other check is as it was, "Armored Birdie after"
  (only `p_` poses on your turns) included.

**Proven:** with every `p_idle` read as `p_smug`, the old test fails with the same message on phone and computer, and the new one passes; on normal games the new one passes on both. In eight logged games he
stood in `p_smug` from his first capture on, every time he took a piece.

**Lane:** targeted (one test file).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
