# Puzzles are hidden until you ask, and an old party goes without a note

**For players**
- A player who never chose now sees no puzzles on the 1 v 1 search or on Auto chess's start. A choice made before stays.
- The first time such a player searches, a small bubble points at "Show puzzles": "Want puzzles while you wait? Tap here." It shows once per account on a device. A tap on it shows the puzzles. A tap anywhere else closes it and still does its own job.
- In Auto chess it waits for the search. With a tutorial open over the search, it waits for a later one.
- "That party has closed." no longer shows on Boss Battle for a party this device remembered from before Dec 17. A link to an old party keeps its note.

**The party note's cause:** the app now only reads and clears those old keys, and that read is the one way the note shows on Boss Battle without a party or a link. The steps Eric took were replayed on clean devices, phone and computer: no note. His own browser can't be seen, so the old key there is inferred.

**Changed checks, old to new**
- `lobby-close.spec.ts`, "a remembered Boss Battle party…": the note once, Dismiss, then no note on the next visit → the party is forgotten and no note shows in any frame.
- `account-load.test.ts`, "the hidden puzzles…": never chosen, a failed "hide" goes back to shown → a failed "show" goes back to hidden.
- Setup only, same assertions: these tests now start with puzzles chosen on the device. `ranked-1v1.spec.ts`: "nobody to play", "Hide puzzles", "PLAY's search fits a computer", "the stage fits". `autochess-online.spec.ts`: "the start: a bot or a player…", "inviting a friend: the empty platform…".
- The guard "two players: one tap to queue, the vote on the game's own board…" is unchanged.
- **New** in `ranked-1v1.spec.ts`: "puzzles are hidden until you ask" (the offer, once, in both searches, both kinds of tap, the saved choice) and "the first search's bubble" (eight key sizes, both searches, light and dark: on screen, over no word, button or figure, takes a tap, moves nothing). Both bubble scenes joined the languages guard.

**Tested here** on 6675ee326 (main merged in): typecheck, and all of the app's (5,531), server's and core's (4,819) unit tests. On the phone project, the new and changed tests above and the pop-up note guard. The languages guard passed for both bubble scenes before the last CSS edit, which only lets the bubble take taps. CI hasn't run: no PR yet.

Targeted lane. `prefs.ts` changed, so CI runs every e2e spec. Stills and key-size sheets: branch `stills/puzzles-default`, 5ee02350a.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvL5V35qNSLxpcYdpm
