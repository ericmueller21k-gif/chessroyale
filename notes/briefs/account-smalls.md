# Brief: three small leftovers in accounts (Dec 21)

Lane: full (`full-e2e`, a short independent review after): it writes what an account wears. Branch `claude/account-smalls` from main. Read
rules-common.md, docs/areas/accounts.md and shop.md, `notes/delta-review-board-trade-equipped.md` (N1 to N3) and
`notes/review-santa-playable.md` (N7), all on claude/director-notes.

1. **The coin-shop equip race** (N1; accounts.ts near `shopState`'s caller, about line 2230): owned is read, then a separate insert writes the row, so an
   item returned between the two can stay equipped. Guard the write in one statement, per item kind (starters and admin effects aren't in
   `inventory`). A failing test first, as `wearCopy`'s races have.
2. **N2 and N3:** pin the message in the board race test, and `wearCopy`'s comment says the caller checks an admin's copy first.
3. **Santa's notice** (N7): the one-time "Santa Claus is now available in Boss Battle" as the Stranger's (`unlocks.ts` `showUnlockNotice`), once, after the
   dungeon's winning end card, when the prize answer is `granted`. Use the name the boss list shows. Seen at every key size.

champion-shop is adding a champion slot beside this at the same time: keep your edits small. PR body to notes/pr-body-account-smalls.md.
