# Your champion reacts when you give check in a 1 v 1 (drawings first)

Read `notes/briefs/rules-common.md` first. Outcome branch `claude/champion-check`; pictures on `stills/champion-check`.

Eric, Dec 30 (a voice note, tidied): "whenever you get a check, your champion has an animation … like it's threatening the king. … I'm not
quite sure what I'm looking for … these things happen quick in chess, so I don't think it makes sense for it to drop onto the board. It
could just be wherever it stands, it could just get excited or something. Maybe that's all it is, or … it depends on the champion. … if we
only have like 2 seconds for the animation, then that's enough, 3 seconds, because someone might be in check and then it'll have to be an
animation that we can quickly reset from if they just premove. But I think that's a good idea, to all the champions." Off in Focus mode;
on in ranked.

**What's true today:** in a 1 v 1 no champion is on screen during play; he only comes for the finisher (`duel-finisher.ts`,
`BoardFinisher.tsx`). So the first question is where he stands. Read docs/areas/ranked.md, god-king.md, docs/rules/eric.md (nothing shifts;
figures keep their size against each other and are never cut by the page's edge; no covering words, clocks or buttons; no ground shadow
beside the board) and `champion-reacts.ts` (what his gestures already are).

## Step 1 only: show it, then stop
Three ways, each as a still at 390x844, 360x640 and 1366x768 (whole page) and one short clip (phone and computer), with three very
different champions (a human one, the T-Rex, the Turtle):
- **A.** He pops up at your own name strip for the 2 seconds, makes his threat toward their king and drops away.
- **B.** He stands beside or under the board all game, at rest, and gets excited on a check. Say what room he takes on a phone and from what.
- **C.** Your own best idea, if you have one better than A and B.
Use the gestures and frames each champion already has before drawing anything new; list per champion which one reads as "threatening the
king" and which champions would need a new one.

Rules for all of them: 2 seconds at most; a move, premove or the next check ends or restarts it at once with no jump; it never delays a tap,
the clock or a move, and never covers the king, the squares in play, a clock or a name; mate and the game's end belong to the finisher;
checks coming one after another (a perpetual) must not become tiresome: propose the limit; frame time on a slow phone measured once.
Think about who sees it: propose whether your opponent sees your champion too, with the reason. The figure's drawing is fetched only when
needed and never holds up the game's start.

Report to the director: the stills and clips, your pick in two sentences, and what building it for all ten champions takes. Don't build.
