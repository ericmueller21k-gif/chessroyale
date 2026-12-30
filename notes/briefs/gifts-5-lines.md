# New-player gifts, part 5: three things the tutorials don't say yet

Branch `claude/gifts-5-lines`, off main (884a1ffcc or newer). Read `notes/briefs/rules-common.md`, `notes/briefs/tutorial-common.md`, `docs/rules/writing.md` and
`docs/ideas/new-player-gifts.md` on branch `claude/new-player-gifts`. Light lane.

Eric (Dec 30): "you can just, you can add a line, but they don't need their own like separate thing, like for the champions, coins, purity, etc." So each is a sentence in
words that are there already: no new step, box, pop-up or picture. A box still says one sentence at a time where it can, and never more than its lines hold at any size.
1. The locker walk: "Every item has its own place. You can wear one on your head, one on your face, and so on. Champions have a tab too."
2. The home walk, Shop & crates: "Open crates for new items. Your games earn coins to spend here."
3. After the tutorial's boss battle, where the token shows: "You got a Babur token! Spend it at Babur's shop in Chess Town." (the boss it really was)
Purity, trading and duplicates get no words.

If a box gets too full at 360x640 or its words are read aloud too long, shorten the sentence and say so. Tutorials are English only for now (`docs/areas/languages.md`).
Tests: the tutorial tests that name these texts, `tutorial-box` at every key size, the whole `packages/app/test`, typecheck. The still sheet of the three boxes at all 8 sizes,
light and dark, on `stills/gifts-5-lines`. PR body `notes/pr-body-gifts-5-lines.md` on claude/director-notes (short). Send the sha to the director.
