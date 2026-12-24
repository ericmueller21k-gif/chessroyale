# Layout fixes 17: the 50 v 50's end and a boss battle's Chat tab (Dec 24)

From the layout watch's walks with real players. Places and pictures: `layout/AUDIT.md` on claude/layout-audit (findings 124, 125, 126). Branch `claude/layout-fixes-17` from main.
**First, for each one:** read the code comment, `docs/decisions/`, `docs/history/` and `docs/rules/eric.md`. If Eric asked for it that way, it stays: say so and go on.

1. **124:** a 50 v 50, "Play again" after the match: home flashes up for 0.05 to 0.1 s between the result and the queue. Eric: "Never have random shit flashing between screens."
   The result stays until the queue's first picture (or the queue shows at once). Look at the other modes' "Play again" too (Squads, 1 v 1, Auto Chess, a boss battle with others) and
   fix the cause once if they share it. Prove it frame by frame, phone and computer, also on a slowed connection.
2. **125:** after somebody leaves a 50 v 50, the end page says "1st of 99" over a list titled "All 100". One number for both, and the right one: read how places are given to someone
   who left (`docs/areas/match.md`, `docs/history/`) before choosing. No change to places, points or rewards. Look at boss battles with others and Squads for the same pair of numbers.
3. **126, small phones:** the Chat tab in a boss battle with others: at 390x664 and 360x640 its messages have a strip 8 px high, so none can be read (50 px at 440x786). The newest
   message or two must be readable there. Nothing may shift when tabs change, the board keeps its size, the tab bar stays whole (Eric: containers keep their size and place).
   Look first at what takes the room inside the tab (the field, the greyed buttons, padding). **#1776 (claude/layout-fixes-14) changes the same screen: build this one last, on a main that has
   it**, and check the champion's words over the tab again. If #1776 isn't in when 124 and 125 are done, push those and tell the director.

Check every key size, 440x786, 390x664, 1886x959, 1536x730 and 320x568, light and dark; no other box may move. One focused check each, in existing specs, failing before and passing after.
Never edit a guard test's existing checks. New words go through t() and the English language files. Targeted lane. One before-and-after sheet on `stills/layout-fixes-17`, a decision note of
about five lines, PR text in `notes/pr-body-layout-fixes-17.md` on claude/director-notes (40 lines at most). Rules: `rules-common.md`, `wave2-common.md`. Push and report; don't open a PR.
