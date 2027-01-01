# Review: a locked Weekly Cup winner's prize (claude/anticheat-v1-proof at f008498d6)

**Verdict: NOT YET.** The fix works for a winner who is still locked when the prizes are checked. Two other cases around the lock still go wrong, and one
change to `eventDeepCheck` (`packages/server/src/fairplay-duel.ts`, 1651) fixes both. The "Needs you" date fix (1116c31de) is right.

1. **A winner freed or banned before their prize is checked still holds everyone's prizes for 72 hours.** Should fix. Both ways out delete the pool's
   row, so the lock no longer shows, and their games played while locked read as "waiting" again. In a run through the real `advancePayouts` and `signOff`,
   the sign-off answered "Fair play's checks are still running." at 0, 1, 24 and 71 hours, and paid 2nd place at 73. Banning a locked winner as the Cup
   ends, before the next 15-minute run, is enough. So is a strike that moves a freed player up into the prizes later.
   The cause: a settled game with no record for a side is never on its way, for anyone. A game settles with its sides written in the same statement, or
   with none because nobody checks them. The lock needn't be read for this.
2. **A locked winner's games from before the lock count as deep-checked when nothing read them.** Should fix. Those sides were scored, so they're asked of
   the deep check. Its list drops a locked player's sides, and the next run takes the dropped request for "nothing to read". The prize goes to `checked`
   with no note. It waits while they're locked, but once a person frees them it's paid at the next sign-off with no word that the games weren't read.

**The change I tried,** in place of the lines from `if (row.fair_at === null || !s?.done)` to `if (s.dm) continue;`:

    if (row.fair_at === null) { waiting++; continue; }
    if (s?.dm) continue;
    if (!s?.done || locked) { unread++; continue; }

With it the honest prize was paid at the first sign-off in all three cases (locked, freed, banned), and the freed winner's prize from case 2 waited as
unread. Of 172 detection and events tests only the new test's last line fails, the one that expects "waiting" after an unlock: it should expect
`{ unread: 1 }`. Each case needs its own test.

**The author's two questions.** A freed player's games from the lock staying unread until "Pay this prize anyway" is right: nobody scored them, so a person
should decide. Reading the lock once, before the games, is fine: the check runs again every 15 minutes while the prize is held or unread.

**Checks:** the server's typecheck passed; 235 tests passed on the branch (detection, events, contact, 1 v 1 game). Each of the two fixes, undone, failed
its own test. Not run: the new e2e spec, the full suites. I didn't review the e2e files or the anti-cheat page.
