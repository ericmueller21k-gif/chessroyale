## What changes for players
- The tutorials are on for every signed-in account (`TUTORIAL.live`). Home has the "Tutorial 0/5" button on the pawn's card, and Settings has the list.
- A new account (made from Jan 1, UTC) has the walkthrough, then the tutorials' list opens by itself, once. Before, the first tutorial opened in the dark before home was seen (Dec 30). Eric asked for the walkthrough first, then the pop-up, on Jan 1.
- The tutorials' free crates and the Welcome Chest open to every signed-in account with them.

## How
- `takeIn` shows the list for the first part. The straight-in start is removed: `useStraightIn`, `useHomeDark`, `fd-dark`, `firstWaitMs`, `fetchTutorial`.
- The tutorials' crates are read in one statement. With the Welcome Chest's, it joins the account's first trip, so `/api/me` still makes 3 trips.
- On a test server every account still counts as new.

## Checks changed (old → new)
- tutorial-kit.spec: "goes straight into the first tutorial", "whose first tutorial doesn't load" and the two "code hangs" tests → "has the walkthrough, and the tutorials' list opens by itself as it closes" and "closes the list without playing". The waiting tests expect the list where they expected the first part. "another tutorial open as the wait ends" → "the list opened by your own tap … doesn't open by itself after".
- signup.spec: "straight to the light on your pawn" → the walkthrough, then the list.
- tutorial-progress.test, tutorial.test, plays-as-admin.test, permissions-table: the tutorials are everyone's with an account.
- arrival.test: `/api/me` 29/17 statements → 33/19, and 18 in 3 trips → 20 in 3 trips. The golden answers gain `tutorialCrates`.

## Lane
Full (`full-e2e`), because crates and the chest open to players. The pop-up was looked at in every key size, light and dark.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
