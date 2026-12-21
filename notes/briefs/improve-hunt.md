# Brief: the improvement hunt (Eric, Dec 21). HELD: starts once five of the helpers running on Dec 21 have finished

Eric: "we're essentially fishing for areas of improvement in especially improving performance of the game, looking where code is not being used, where things are being redrawn
[...] Wherever there's graphics, if they're being redrawn in a way that's not optimized or efficient, those are like the major things."
"I don't know how much we've really looked at the actual chess being played [...] It doesn't mean that we shouldn't be trying to improve how things are drawn."

## The flow (director's call)
1. **Five finders, one area each, at the same time.** Each writes its own file, `notes/hunt/<area>.md`, on claude/director-notes. They change no game code and don't talk to each other.
2. **One checker, fresh,** starts when all five are in. It hasn't seen their work before, so it isn't talked into anything: it measures each claim again itself, throws out what doesn't
   hold, joins duplicates, and writes `notes/hunt/RESULT.md`: one list, best gain for the least risk first.
3. **The director** picks from that list, tells Eric in a few lines, and hands out the fixes, one PR per cause.

| Finder | Area |
| --- | --- |
| 1 `town-engine` | The 3D engine and everything drawn with it: the town, its shops and rooms, the maze, the arena. What's rebuilt, re-sent to the graphics chip or redrawn with nothing changed |
| 2 `board` | The chessboard and pieces in every mode: moves, dragging, highlights, premoves, two boards, the small boards, and what's drawn over it in boss battles (powers, bubbles, the God King). Bosses' rules and strength are not in it |
| 3 `crowd` | 50 v 50 from the queue to the result: votes, scoreboard, chat, 100 players' updates, messages from the server |
| 4 `squads` | Squads from the party to the result: the relay, four boards, votes, watching another board |
| 5 `anticheat` | Fair play: anything that looks off, checks that never fire or fire twice, slow or repeated database reads; then unused code, art and settings across the repo |

## Rules for every finder
- Start from what's known: notes/perf-town.md and perf-battle.md (Dec 3: every screen's table and causes), reports/world-engine*, your area's page. First say which of those are fixed,
  still there, or back.
- **Measure, don't guess:** production build, phone 390 × 844 and laptop 1366 × 768, at normal speed; CPU slowed 4x only to rank causes, since slow phones aren't a target (Dec 11).
  At rest and in play: redraws, layouts, style work, our script time a frame, memory after ten minutes, network messages a minute.
- A finding is: what, where (`file:line`), the number now, the likely number after, the smallest fix, the risk, what a player would notice. "Could be cleaner" with no number goes in a
  short list at the end.
- **The same look, the same timing, the same rules.** Unused means proven: no import, no address, no setting, no old save that needs it.
- At most fifteen findings, best first. About two hours. Read-only on the game's code; local server only.

**The checker** reads the five files, not the finders' chats, and says for each finding: holds, holds but smaller (its own number), or wrong (why). Model and effort as every helper.
