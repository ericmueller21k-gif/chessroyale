In the 1 v 1 tutorial, the lines about HunChess AntiCheat are now a scene (Eric, Dec 26): an engine's three best moves on the board, then an example player's last ten games with a "Flagged automatically" stamp, then back to the game. Admins only, like the rest of the tutorial.

**What players see**
- Three numbered arrows on the board, and the opponent plays the third. The game then goes on from before that move.
- A page marked "Example": ten games as strips of moves, one move shown on a board, then the stamp. Our own bots played the games, and "Not A Real Player" is a name no account can have.
- Arrow numbers everywhere (hints, cheat lines) use the app's own lettering. The board named a font we never shipped. Same size and circle; checked centered on phone and computer.

**New lines**
- "Say {them} used an engine, which is cheating. These are its three best moves."
- "They play the third one to look human. Our system looks for that too."
- "Let's step away from the game for a second."
- "This is an example of one player's last ten games, seen from our side."
- "The red moves are an engine's. They come at the hardest moments of each game."
- "Very few players at this level find this move, yet this one missed easier ones."
- "One game like this can be luck. Ten in a row got this player flagged automatically."
- "Our system acts on obvious cheaters by itself, without waiting for anyone." (was "It acts on…")
- "A report from a player helps us get to a cheater sooner."
- "A report alone never bans anyone." (was "A person reads every report. A report alone never bans anyone.")
- Gone: the lines on what counts as help, how real players play, play outside that being flagged, and games read together. The Handbook keeps what counts as help.

**Code:** `Duel.tsx` takes an optional `arrows`, which only the tutorial passes. The page is `tutorial/duel/Case.tsx`, `case-games.ts` and `case.css`.

**Checks changed (old → new)**
- `tutorial-duel.test.ts`: moments in play 9 → 10; the words file holds the steps' lines → those plus the page's labels; `Case.tsx` joins the screens searched for lit names. New: the engine's three choices are legal and they play the third.
- `e2e/tutorial-duel.spec.ts`: the walk also expects `third`, `case`, `one` and `flagged`.
- New: `tutorial-case.test.ts` (4 tests). No check removed; none guards `docs/rules/eric.md`.

Looked at in every key size (sheet at 8c9154f66, `stills/key-sizes-a.png` and `-b.png`; its arrow numbers show the old lettering). Targeted lane; the board is a shared file, so every spec runs. Decision: `docs/decisions/2026-12-26-tutorial-anticheat-scene.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
