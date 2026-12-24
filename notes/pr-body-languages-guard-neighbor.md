The languages guard: a neighbor that didn't move, and home's window held still (waits for Eric's yes)

**Never merge without Eric's yes:** it edits the test that guards his rule "a translation may run longer, but nothing grows or moves for it".
The rule and its limits stay.

**What changes in `e2e/languages-guard.ts`**
- **Text beside a longer title counts as moved only if it really moved:** its line, its height, or its place in the line (it neither starts,
  is centered nor ends where it was). Before, its own width counted too, so "Поражение" for "Defeat" failed because the line under it had
  other words.
- **Stricter:** it also counts as moved when it got narrower than its own words did (squeezed).
- **Home's live game window** is drawn before the page is measured, and always shows the recording. A page measured before it came, or
  while another test's match was in it, failed with "the same elements as English" now and then (main's run at 11d2f1846).

**What players see:** nothing.

**Changed checks (old → new):** `moved()`: any change of place or size → the two points above, for a neighbor with words of its own. Every
other neighbor, and every other check, as before.

**Proof**
- All 73 screens pass with the languages main has; home 10 of 10 on the phone project, no retries.
- Made to fail in German and Russian: a value right after its label, a squeezed pill and a wrapped title are still reported.
- Typecheck passes.

**Lane:** targeted. Decision: `docs/decisions/2026-12-24-languages-guard-neighbor.md`

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
