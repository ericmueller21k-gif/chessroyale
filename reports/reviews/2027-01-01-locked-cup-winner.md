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

# Second look (f5e16bd36)

**Verdict: SHIP.** Both findings are fixed. Through the real `advancePayouts` and `signOff`, the honest prize was paid at the first sign-off with the
winner still locked, freed or banned, and a freed winner's games from before the lock waited as unread. d6d052cf2 failed the server's typecheck (the new
test used a case status that doesn't exist); f5e16bd36 fixes that.

**Left over, small: a winner locked after their prize's games were asked for, then freed, still counts as deep-checked.** The first ask marks the side
`cup`. The list drops it while they're locked, and once they're freed the mark with no request reads as "nothing to read": the prize went from unread to
checked with no note, and no game was read. It needs a lock while the prize's checks are running, then a person freeing them. Fix, as the first line
after `unread++;` in the `!s?.done || locked` branch:

    if (s?.cup) await sql.run(`UPDATE ranked_1v1_games SET checked = json_remove(checked, '$.${c}.cup') WHERE id = ?`, row.id);

With it the freed winner's game was asked for again, read, and the prize came free. The 177 detection and events tests pass with it.

Checks: the server's typecheck passed on f5e16bd36; 208 tests passed on d6d052cf2 (detection, events, contact), one word of one test before it. Not run:
e2e, the full suites.

# Third look (8fde3fc42)

**Verdict: SHIP.** The `cup` line is in with its own test, so nothing is left over from the second look. The lock is now read in the query that fetches the
winner's games: the same answer for every game, and no query of its own. The one query added is the `cup` removal, at most once a game each time a winner
is locked. I had missed the extra query for each winner in the change I suggested keeping; the full suite caught it.

Checks: the server's typecheck passed; 75 scheduled-run and events tests and the 6 prize-hold tests passed. Not run: e2e, the full suites.
