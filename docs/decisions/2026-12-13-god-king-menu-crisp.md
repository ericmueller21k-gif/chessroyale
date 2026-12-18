# The God King's menu names are crisp again (Dec 13, 2026)

**Eric (Dec 11):** "it never used to look this like hard to read ... we want it to stay in the style that it already is."
**The cause:** since Dec 9 the names had a white copy of themselves a pixel to the right ("bold") and a dark shadow 2 of their pixels off,
both times the menu's scale (1 to 2). At 2x the copy filled the letters' gaps ("move" read as blobs), and the shadow read as a second word.
**The call:** no white copy. The shadow sits one of the letters' own pixels down and right, in whole screen pixels (`--gks`), and the
window's corner sits on a whole screen pixel (`fitCommandMenu`). The descriptions, which Eric said read cleanly, are unchanged.
