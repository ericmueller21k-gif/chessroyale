# "QUESTS" centered in its tab (Dec 13, 2026)

**Eric (Dec 11):** "The quests here is not centered in that little box that it's in."
**The cause:** `pixelCentered` puts its ink padding inline on the element, and on the tab that took the place of the tab's own 14 px
padding on the left: the word sat 2 px from the tab's left edge and 15 px from its right.
**The call:** the ink padding goes on a span inside the tab (`QuestsWord`), so it adds to the tab's padding. Vertically the white letters
and their shadow were already centered, so that is unchanged. Every end screen with the Quests box uses this one component.
