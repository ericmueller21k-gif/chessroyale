# Vote pawns fly in a straight line (Nov 28, 2026)

Eric, Nov 28, on a mockup: "Yea that's better, change that for all votes in all modes." (Before: "a straight line to some spot in the
square that they vote in ... better than these random curves.")

What changed: `styles.css`, `.vote-layer.animate .vote-pawn` and `.vote-pawn.vote-me`: across and up now share one easing (the old
across one, a soft landing), so a pawn's path into its zone is a straight line. One rule for every vote screen: 50 v 50, Squads, 1 v 1
(DuelVote shares `.vote-layer`) and the boss raid.
