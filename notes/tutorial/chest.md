# The Welcome Chest and the locker walk: the script (as built, Dec 23)

Branch `claude/tutorial-chest`. The lines are in `packages/app/src/tutorial/chest/words/en.json`. Words in `{braces}` come from the
settings or from what the chest gave. An admin opens the walk at `/?tutorial=chest` (`&at=<step>`).

**Before the walk.** "Open your Welcome Chest" on the fifth end card or the checklist, or its row in the Crates tab, opens the chest's
page. Open shows {4} cards one after another: a head, face, skin and weapon item. The last card's button is "Go to your locker".

| Step | Lit | What he says | What you do |
| --- | --- | --- | --- |
| `opening` | your pawn | "You just got {4} new things. Let me show you where they are." Played again: "Let me show you around your locker." | tap |
| `locker` | the items | "This is your locker. Your Welcome Chest's items are here, and so is anything you get from a crate." | tap |
| `slots` | the tabs | "Every item has its own place. You can wear one on your head, one on your face, and so on." | tap |
| `wear` | the head item | "Let's try one on. Tap your {Party Hat}." | tap it |
| `worn` | your pawn | "There's your pawn wearing it. Other players see it too when you play." | tap |
| `off` | the same item | "Tap an item again whenever you want to take it off." | tap |
| `keep` | the Not tradeable filter | "The chest's items can't be traded. This button shows everything you own that can't be traded." | tap |
| `find` | the Locker tab | "To come back here, open {Shop & crates} from the menu and tap Locker." | tap |

**With an outfit on**, `worn` says "That's how it looks. Your outfit covers everything else, so I'll put your outfit back on now." and
nothing is saved. Otherwise what you put on stays on.

**The director's answers:** a slot joins at three items, so outfits and boards wait; no Spring or other single-crate items; the walk can
be played again from the checklist and isn't counted; one drawing for the chest, `WelcomeChestArt`.
