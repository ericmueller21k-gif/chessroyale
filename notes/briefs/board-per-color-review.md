# Review: a board for White and one for Black (`claude/board-per-color`)

Read `notes/briefs/rules-common.md` first. You review; you change and push nothing. The author merges main in while you read (one conflict,
Crates.tsx): review 09ba7975a, then only the merge's own edits when I send the new sha. Don't wait on CI.
What it is: a player picks a board for White and one for Black; either can be Random (one they own). PR text: `notes/pr-body-board-per-color.md`.
Pictures: branch `stills/board-per-color`.
Look hardest at:
1. The stored choice: Black's board is a second row in `equipped`. Everything else that reads or writes `equipped` (trades, sales, crates, refunds,
   account deletion, "Download my data", worn items on a profile, an old app still open that sets both). Can a player end up wearing a board they
   no longer own, or lose one they own? Two devices at once?
2. Which board shows: every mode, both colors, a color swap in the vote, a reload mid-game, Random staying the same for the whole game (the
   known limit: it can change if a board is gained or lost and then the page reloads; say if that's cheap to close).
3. The server's new or changed addresses: who may call them, bad input, the permissions table.
4. New words in five languages; the locker and the town keeper's card at 360x640 with the longest names.
5. Tests that changed or went: each still guards what it did.
Prove a finding by making it happen where you can. About 45 minutes. Report by message: blockers, small, checked and fine, not checked.
