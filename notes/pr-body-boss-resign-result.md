Title: A resign is the boss's win: he plays his victory, not a draw's look

## What changed
- Resigning Boss alone, or being removed for being away (Dash's flags on a time bank), showed "<boss> wins" and his attack, then
  **a draw's look**. The cause: his figure read only the runner's `boss.result`, which only the board's end sets. The headline and
  the attack read the phase's `bossResult`, which a resign sets.
- The figure now reads `bossOver(phase, boss)` (BossCharacter.tsx): the board's result, or else the result screen's `bossResult`.
  The runner still keeps no result for a battle not played out, because `matchFeats.survived` would count a resign as seen through
  on the record. That is stored data, so it stays as it was.
- Checked the other paths: when the bullet clock runs out, the runner already records his win (`finishBossBattle`). Tower floors
  already played his victory (`EndDuo` reads the screen's tone). Online, a resign never ends the battle (`botTakes` puts a bot in your
  seat), so that screen is unchanged: "You resigned" with no boss figure.
- Note: `?mate=1` never mates with Wrangler (`bossAllowed` limits his first move to his long pull). The e2e resigns against Ginger, so
  it needs no mate. `bossAllowed` is unchanged.

## What players see
- After a resign (Boss alone), the boss plays his victory and says one of his victory lines, as he does after a mate. No new text.
- Key sizes after a resign against Ginger: branch `claude/boss-resign-result-stills`, `stills/resign-key-sizes.png` (commit
  903e0d8b2). He shows his victory in all 8 sizes, fully on screen.

## Checks (old → new)
- New unit tests in `packages/app/test/solo-decided.test.ts`: a resign, the clock running out, Dash's away removal, and
  `bossOver` keeping the board's result.
- `e2e/boss-result.spec.ts`, "a boss battle resigned": adds one check that the end screen's figure reads `data-anim="victory"`
  (phone pass). Without the fix it fails with "idle".
- No check removed or loosened. No guard test from `docs/rules/eric.md` changed.

## Tests
- Locally: typecheck passes; `solo-decided` and `boss-character` unit tests pass (47); the edited e2e passes on desktop.

Lane: targeted (an end-screen figure; no stored data or protocol change).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuoftRJHVQXxrdGJ3X
