# Brief: a fresh look at the captured pieces and Focus mode's new layout (Dec 30)

Read-only. `rules-common.md` first, then `notes/pr-body-captured-pieces.md` and `notes/briefs/captured-pieces.md` (Eric's words and pictures). Branch `claude/captured-pieces` dfbdd65c2, which sits on `claude/1v1-feel-2` cb8287787: review only `git diff origin/claude/1v1-feel-2...dfbdd65c2`. Main isn't merged in yet. Nobody but its author has looked at it. Hardest look first:
1. **The protocol** (`DuelView.times`, a move's `took`): an old app with a new server and the reverse; a reconnect, a reload, a phone waking, a rematch; a game that began before the deploy. Does either field tell a player, or someone watching, anything they shouldn't know?
2. **The count is right:** from the game's own moves only. En passant, a promoted piece taken (counts as what it was when taken), both players' sides, both colors, looking back in the game and returning, a premove that is dropped, all 15 pieces taken.
3. **Focus mode:** the flag's "Offer a draw" and "Resign" (a wrong tap can't resign; closing it; Back; the game ending while it's open), a draw offer over the list, the list keeping its place while you look back, a very long game, no chat or champion coming back in.
4. **Layout** at the 8 key sizes, both themes: 16-letter names with a flag and the longest rank, the widest clock, all pieces taken, the five languages. Nothing shifts as a piece is taken. Everything the same small distance from the board.
5. **The tutorial's changed match:** the new moves are legal, its later steps still make sense, and a saved place from before the change still loads.
6. The changed checks (old → new in the PR body): does any of them now let through something it caught before?

Run what you need for a doubt, one spec at a time. No full suite, no waiting on CI. Report to the director by send_message: MERGE, or MERGE AFTER FIXES with a ranked list (file:line, what happens, how you made it happen, the smallest fix). About 40 minutes. Anything someone could abuse goes by message only.
