# The bought boards' frame (Dec 12, 2026)

Eric, Dec 12: the thin-bordered boards "look just like dashed lines". He couldn't find a 2 px edge on the squares, and picked his option C: "outside the window ... the border itself sits behind everything else ... it's going to extend a bit out more than a real board does, which has no issue as long as it sits beneath everything else."

- **The call:** each bought board (core `boardFrame`) gets a frame just outside the squares, under everything. It is a soft blend of the board's two colors going around it (conic: dark at the corners, 70% light between). It is about 7 px wide on a phone, at most 10 px. The board keeps its size and place. It sits at z-index -2 in the board's row layer, under the timer and eval bars (-1) and everything else there. The list's swatch gets the same frame. The free three have none.
- **Marks:** the Gold and Paragon Boards join main's Gold and Green rules, because their squares are gold and green. Radiant keeps the default orange, because the deeper orange measured less distinct on its salmon squares.
