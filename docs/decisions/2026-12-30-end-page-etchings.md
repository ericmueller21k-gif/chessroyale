# The end page's "Item etchings" line after a 1 v 1 (Dec 30)

After the first 1 v 1 since the app opened, the end page never showed its "Item etchings" line. The profile is read again as the outcome
comes, so the counts it was compared with already had the game's in them.

`refreshProfile` now holds each etching's count from before its first read since the end page last asked (`etchingsBefore`). It's one place for
every mode, so `duel.ts` is unchanged, and a raid's extra read for its boss token can't lose the line either. An etching made since the last
end page has its first game's line too.

A game you leave without its end page can still be added to the next one's numbers, as before.
