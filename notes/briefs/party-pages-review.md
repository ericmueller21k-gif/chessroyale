# Review: two party fixes, `claude/party-hidden` (d0e98aa14) and `claude/party-crowd` (0c674abbc)

Read `notes/briefs/rules-common.md` first. You review; you change and push nothing. Don't wait on CI: both PRs' runs are mine to read.
PR texts: `notes/pr-body-party-hidden.md`, `notes/pr-body-party-crowd.md`. Reports: `notes/party-test-hidden.md`, `notes/party-test-crowd.md`.
**Hidden Boss (first):** the device now keeps your pass to the fight (`town/hidden-fight.ts`) and that decides which lobby a reload rejoins.
Try: a pass left from yesterday, from another account on the same device, from a fight that ended while you were away, a second tab, being kicked
and then reloading, leaving on purpose and then reloading. Nobody may be pulled into a fight that's over or that they left, and nobody may lose
one that's going. A solo Hidden Boss fight, a tower and a Boss Battle must be untouched by it.
**50 v 50:** "a party you left can't come back from the server's last word" now covers every kind of party (`squads.ts`). Look for the opposite
fault: a party you're really in being thrown away (a reload, a bad connection, joining a new one right after leaving an old one, Squads and tower).
Then the leader's connection line, and Find match tapped while it's down: does it go out once, and only if still wanted?
Also: both branches merged together (try it locally, both orders), the languages' new words, tests changed old → new.
About 45 minutes. Report by message, each branch by itself: blockers, small, checked and fine, not checked.
