# The Freeze item's line is never dropped (Dec 11, 2026)

Eric, Dec 9: "your king says something like their bishop is frozen! Or the enemy says "Nooo not my bishop"". Main's run on 8c636e3d saw
no line at all on one try. The cause is in the game: the God King's opening line is critical and runs up to 7.5 s. The Freeze line
(normal) waited behind a long one past `SPEECH.waitMs` (5 s) and was dropped as stale. The call: the line is said with `Voice.sayKept`
(never stale, since its words stay true while the ice is on) at critical priority, so it also cuts in on a remark once that has been read.
Every other line keeps the 5 s lapse.
