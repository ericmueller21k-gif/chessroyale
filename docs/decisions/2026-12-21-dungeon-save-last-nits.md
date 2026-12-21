# The dungeon's save: the last nits from #1522's final delta review (Dec 21, 2026)

Nits 1, 2 and 4 of the review. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "Saving".

The calls:
- A fight's result is kept for the tab in sessionStorage until the maze settles it, so a reload under the cover can't make you win it
  again. It's dropped once settled, for a taken copy, on leaving or entering, and as a fight starts. How Santa was fought is kept with
  it, so his end card's line stays true.
- A checkpoint is given up after 10 s (`saveSendMs`), so leaving still goes. Leaving has no limit, as in hidden-net.ts, unless the page
  was only hidden: you may play on.
- A result names who the fight was against and settles only that fight.
- An old visit's leave, held behind a stalled checkpoint, isn't sent once a later visit took another copy or saved: it could replace
  another device's newer run. The visit you're in always sends, so two tabs or a late leave can't stop it saving.
- An answer older than the copy this device agreed on is out of date (it crossed a save's answer), so this device keeps its run.
- "Your run was saved on another device…" stays in the line for the visit, above every other line.
