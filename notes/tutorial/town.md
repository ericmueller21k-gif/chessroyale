# Part 3's way in: the empty town (branch `claude/tutorial-town`)

The first steps of part 3 (`boss`). They end as Hollow's normal fight sequence hands over to `claude/tutorial-boss`.

**The place:** a small town of its own: a little paved square with trees, benches and lamps, one short street of ordinary houses with Moo and
Moon's home on the way, and Hollow Peak at the end of it. Dusk, the lamps lit. Nobody in it but you, the shadow figure and Hollow outside his home.

**How you get there:** he leads and you follow. He walks ahead, stops and waits for you, and the square beside him glows. You tap it and your
pawn walks over. Two taps in all. That's how walking works in the real town, so the player has learned it by the end.

| Step | On screen | Lit | He says (the narrator) | The player does |
| --- | --- | --- | --- | --- |
| `town-welcome` | The town comes up around your pawn, in the little square | nothing | "This is Chess Town. The bosses live here." / "You can walk around, meet other players and visit the bosses at their homes." / "It's a quiet evening, so you have the streets to yourself." | taps to continue |
| `town-shadow` | A small dark figure walks out from behind a tree and stops near you | the figure | "Oh, someone's here." / "He isn't saying anything. I think he wants you to follow him." | taps to continue |
| `town-walk-1` | He walks up the street, stops by Moo and Moon's home and turns to you | the square beside him | "Tap the lit square to walk there." | taps the square; your pawn walks to it |
| `town-moo` | Both of you outside Moo and Moon's home | their home | "Moo and Moon live here. Every boss has a home of their own in town." | taps to continue |
| `town-walk-2` | He walks on to the end of the street and waits | the square beside him | "He's off again. Stay with him." | taps the square; your pawn walks to it |
| `town-hollow` | Hollow stands outside Hollow Peak, his bulbs lit | Hollow | "That's Hollow. He likes the dark." / "In town, you challenge a boss by walking up to him." | taps to continue |
| `town-talk` | The figure steps up to Hollow. A bubble over him shows only moving dots. Hollow answers in his own bubble and voice: "You brought someone." then "Come in. It gets dark fast." | both of them | nothing until they finish, then: "I didn't catch any of that, but I think Hollow said yes." | taps to continue |
| `town-goodbye` | The figure fades away where he stands | nothing | "And now he's gone. How strange." / "You can come back any time. Chess Town is on the main menu." | taps to continue |
| `town-in` | The door: the view goes into the cave, then Hollow's own challenge plays as it does in the real town, down to his blackout | nothing | nothing | watches (about 15 s, the real one's length) |

**Reading time:** 105 words from the narrator, about 35 s at an ordinary pace; two walks of about 5 s each; the talk about 6 s. Just under a
minute to Hollow's door, then his own challenge.

**The handover:** the last step ends with the screen black, as Hollow's challenge ends in the real town. The fight's first step begins from
black. Skipping any of it goes where skipping part 3 goes (the kit's).

**For the director:**
- Hollow's two lines are new, so they need Eric's eye. His town lines today are all about his sidekick.
- Nobody says who the figure is, and nothing in the code's visible names does either.
- `town-in` can be cut to a plain fade to black if part 3 runs long.
