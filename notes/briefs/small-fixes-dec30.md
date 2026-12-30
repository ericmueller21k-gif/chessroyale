# Brief: a batch of small leftovers (Dec 30)

`rules-common.md` first. Branch `claude/small-fixes-dec30`, off main. Light or targeted lane: no new screens, no new rules, nothing Eric would be surprised by. **Check first that each is still so on main; leave out any that is already fixed, or that turns out to be a designed choice (read the code comment, `docs/decisions/`, `docs/history/`), and say which.** One commit each.

1. **The token box's lines are English in every language** (`tokenGotLine` / `tokenSpendLine`, core `boss-tokens.ts`): through `t()` with the five translations, no more lines than the English at any key size.
2. **A failed request says "Something went wrong (500)."** where a player can read it: plain words, no number, in every language.
3. **"That party has closed." makes its card 27 px taller** as it shows: nothing may shift (Eric's rule), so the room for it is there already.
4. **The Boss Crate's "BOSS" label is drawn at 6.6 px:** never under 8 px. **A crate's name at the top edge at 360 px:** a little room above it.
5. **An invite's pop-up that comes while a crate opens can run out unseen:** its time starts when it can be seen.
6. **Signing out on a freshly reloaded /settings keeps a remembered lobby seat:** the sign-out gives it up, as it does everywhere else.
7. **A reload in a waiting Hidden Boss lobby shows a blank second, then the ordinary invite lobby:** his own waiting page from the start.
8. **The forklift in Grex's shop stops you with no card:** either walk around it plainly or the same kind of card its neighbors have. Smallest change wins.

In flight, keep out of: `Duel*.tsx`, `duel-game.tsx`, `speech-place.ts`, `back-steps.ts`, `squads-party.ts`, `squads-lobby.ts`, and only tiny edits in `Crates.tsx`, `App.tsx`, `Town.tsx`. An item that can't be done without them waits: list it.

A picture before and after for each one a player sees (phone and computer), on `stills/small-fixes-dec30`. When ready: the sha, `notes/pr-body-small-fixes-dec30.md`, changed checks old → new. Aim for about an hour.
