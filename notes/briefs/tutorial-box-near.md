# The narrator's box stands by the action (Eric, Dec 23, playing the tutorials on his computer)

Eric, with a picture of 50 v 50's second vote (about 1886 x 959): "its a little hard to see the chat down here it may need to shift around a bit to be near the point of action but not blocking? but i know
this would mean a big redo so maybe we can just hard cope it to the top center of the chess board or actually just top right of the screen instead of bottom??"
In it the middle card of the vote glows in the middle of the board; his box is in the lower right corner, over the chat, far from it.

**Build (computers, W >= 900; phones and upright tablets stay as they are):** `placesFor` and `placeFor` in packages/app/src/tutorial/light.ts.
1. His first choice is right beside what the step is about: the glowing spot, else the lit thing (more than one: the last one lit). A gap of about 16 px, his usual shape (340 x 168) before the others.
2. Off the board when such a place is close (the lit thing is near the board's edge, or beside it). Else over the dimmed board, right by the lit thing: Eric is fine with him over the board. Right, left, under, over, in that
   order unless the pictures say otherwise. Never over anything lit, the glow, a step's `clear`, or a boss's own words; never off the screen or under the Skip strip.
3. Nothing lit, or the whole board or screen lit: the top right of the screen under the Skip strip, never the bottom. Beside the board's top right corner if there's room.
4. He doesn't hop for nothing: if his place on the step before is still close to the new lit thing and covers nothing, he stays.
Simple beats flashy: reorder and reuse what's there, no new animation, no arrow.

**Look at it yourself:** all five parts and the Welcome Chest's walk, at 1886 x 959, 1536 x 730, and the key sizes of 900 px and wider, light and dark. A sheet of 50 v 50's three votes at 1886 x 959, and one step of every other
part, to me BEFORE you push: Eric sees it first. Say which steps were hard. A step that needs him elsewhere gets its own word in its part (`clear`), not a special case in the kit.

**Tests:** the box rule (tutorial-box.ts) stays as strict. `tutorial-kit.test.ts`'s "off the board on a computer" changes to the rule above, old → new in the PR text. One check that he's within a box's width of the glow in 50 v 50's votes.
`docs/areas/tutorial.md`: "and off the board on a computer" → the new rule. A decision note of five lines with Eric's words.
