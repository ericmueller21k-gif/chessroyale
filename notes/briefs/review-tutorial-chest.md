# Independent review: the Welcome Chest (stored data and odds, Dec 23)

Read only: you change no branch. Read `rules-common.md`, CLAUDE.md, LESSONS, `docs/areas/shop.md`, `tutorial-common.md`, the PR body
`notes/pr-body-tutorial-chest.md`, and `notes/reviews/tutorial-progress.md` (the kit's review: what "finished" means). The branch is
`claude/tutorial-chest` at **5bd57abf3bd473d3b73d8cb8ec96766a477139a9**; read its own part: `git diff origin/claude/tutorial-kit...5bd57abf3`.

What it does: an account that has played all five tutorials opens one chest, once ever: a random head, face, skin and weapon item, none of
them tradeable. A ledger op `welcome-chest:<ledger id>` is its whole state. The locker's All / Tradeable / Not tradeable row is live for
every player the day this merges; the rest is admins only until `TUTORIAL.live`.

Look hardest at:
1. Once ever: two taps at once, two devices, a retry after a lost answer (the same four items shown again?), an account deleted and made
   again, a guest who becomes an account, a banned account.
2. Only when earned: all five finished on the server, the switch and admins as the kit has them, `earned` in `api.ts` never read on the live site.
3. The roll: the odds shown are the odds rolled, for every slot; every item that can come out exists and is owned right; what happens when
   the player already owns the item; nothing not meant for crates (event, champion, tester or paid-only items) can come out.
4. Not tradeable, everywhere: trades (offered, asked for, in a trade already open), the Forge, selling, gifts, one copy of an item you also own
   as a tradeable copy (which copy goes?), and after an unequip or a new sign-in.
5. The ledger and the balance checks: the op's shape, restore and audit scripts, the account's download and deletion.
6. The locker's filter for players today: every item in exactly one of the two lists; a full locker's speed; nothing else in the shop changed.
7. Old app on the new server and the other way round.
8. Tests that would still pass with the thing they guard broken: break the guards one at a time.

Prove a finding where you can with a small failing test in your scratchpad. No whole e2e. One pass, about 40 minutes. Looks and wording are the
layout watch's and the director's. Hand back: findings ranked (must fix / follow-up / note) with file:line and what a player would see; what you
checked and found right; MERGE, MERGE AFTER FIXES or NOT. Write it to `notes/reviews/tutorial-chest.md` on claude/director-notes (pull --rebase first).
**The repo is public: a weakness that works on the live site today goes only in your message to the director, never in a file.**
