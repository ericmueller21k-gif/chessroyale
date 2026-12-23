# Four layout fixes: 1 v 1 names, bosses' words, Babur's board, the players' list (Dec 23, 2026)

Findings 73 to 76 of the layout audit. Eric: "why make boxes bigger instead of just making text smaller?"

- **A phone's 1 v 1 strips:** the rank's points go first, then the name shrinks to 11 px. A name still cut there leaves the emblem alone
  (a tap still opens Ranks). My call: the name comes first.
- **A boss's words:** where his bar has a count or a meter, their box is shorter and ends under it, its font still 9 px. In a split bar,
  Puddles' seed bar moves beside "Seeds 5".
- **Babur's board** leaves the row under it 135 px: on a tower floor it's every other boss's size. In a raid his bar is taller than theirs,
  so his board can be 32 px smaller (at 1098 x 800).
- **The players' list** always keeps the check's room, and a long name is drawn smaller from the start. Its width is measured once per
  name and the rest is CSS, so 100 rows cost nothing.

Left: sixteen wide letters are cut in some lists, and a raid's list at 360 px cuts names from about 12 letters.
