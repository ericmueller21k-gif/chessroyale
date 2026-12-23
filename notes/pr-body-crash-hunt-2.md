Title: The dark plays your move once, and a match never waits for an engine that won't start

## What changed
- **Hollow, on your own (find E).** The 3rd and 7th bulbs out, the dark plays your move behind a 1.7 s flash. The board was locked then, but the
  God King's button wasn't: calling him played your turn, and the dark's move landed on the next one. When that move was illegal, the battle
  stopped, and each reload stopped there too. Now nothing of yours (a move, the God King, an item) is taken in the flash, or once the last bulb is out.
  Match hunt 2006, 6344, 7004.
- **An engine that never starts (find D).** One stuck worker left "Loading the engine…" up for good. Now 8 s after the first engine is ready, the
  match starts on those that are. If none starts within 30 s (longer while its file is still downloading), the existing message shows: "Couldn't load the game. Check your
  connection and try again." A tower floor or a minion's fight goes back to its lobby or maze with that line: no life spent, a kept fight still kept.
- **A kept battle that can't be played on.** Resume now also hears an error in its first turn. A solo battle is dropped with "Couldn't
  resume that game."; a tower floor or a two-board fight starts again.
- **Wrangler's showdown (find C).** His move waits for his scouting engine for 3 s at most; one that never started stopped the battle.

## What the player loses
Only when a kept game throws: a solo battle is lost (its game is recorded as left, as today), and a floor or a two-board fight loses its progress, not a life.

## On fewer engines
His moves and the judged scores search a fixed number of positions on one engine, so they come out the same, only slower (read from the code). His time-limited steps (the
showdown, the balloon, the hoops, the watering, Santa's ride) share a fixed time between engines, so they search less. Not measured yet: next PR.

## Tests
- New: 4 checks for the flash and the last bulb and 1 for the bad save (`solo-resume`; all 5 fail on the old code), `engine-pool.test.ts` (9), one for the showdown (`pig.test.ts`).
- New: `match-hunt.test.ts`, 12 whole random matches through the app's own match code in CI (about 25 s), thousands by hand.
- By hand: 9,000 matches with 35,000 reloads found find E three times. The last 3,000, with the fix, and 600 more pressing every button in every phase found nothing.
- Not covered by a test: a floor's restart after a bad save and the no-engine way back for a floor or a minion (App.tsx) were read, not run.
- Checks changed or removed: none. Not run: the phone screens for this change; the God King's button turns grey in the flash.

Lane: boss. `settings.ts` gains `DEVICE_ENGINES`, so this PR runs every e2e spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvBADPK2PcQoFAQEn9
