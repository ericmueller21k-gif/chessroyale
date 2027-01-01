# The Weekly Cup's sign-off card reads the two-game rule as the live check does

The card reads each winner's Cup games for the person signing off. It left out their results from before the Cup, which raise the live
two-game rule's bar by up to 5 points. A strong winner whose rating is still too low could be marked "Over the bar" (9.6) when the live
rule (14.6) wouldn't act. The card holds nothing by itself, but the person paying the prizes reads it.

**What changed** (`cupReading` in `fairplay-duel.ts`):
- The card's bar now includes the winner's results from before the Cup.
- A Cup game that hasn't settled, or waits for its prices, breaks a row of games on the card too.
- The live rule itself isn't changed. Its check for games waiting for prices moved into a small function that both use.

**Players see:** nothing. This is the admins' page only, and no screen changed.

**Lane:** targeted (one server function). `docs/areas/events.md` has one new sentence.

**Checks changed:** none. Three new, in `fairplay-duel-detection.test.ts`:
- The card and the live rule give the same bar for the same player, after ten wins before the Cup and after ten losses.
- The same two Cup games are over the bar on both after ten losses, and on neither after ten wins.
- A Cup game not read yet breaks the row on both.

With the old reading put back, all three failed.

**Tests:** server 4,404 passed; app, core and anticheat 6,657 passed, 4 skipped. After that run only the third new test grew, and its file passed again (106). Typecheck clean. No e2e run here.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvVwKi8PHCK3Q5ZajN
