# Drawn games on scoresheets, and what the end pages say about pay

**What changed**
- **Drawn games:** the first place of a drawn 50 v 50 counted a win on their scoresheet, and the first place of a drawn raid a win and a boss beaten. A draw now counts its moves and no win or boss. The Classic mode's win is still its first place. The profile's recent games now say DRAW for a drawn 50 v 50.
- **Squads, under half of your moves:** 3rd to 8th place lost its coins with no line saying why. One line now covers crates and coins at every place.
- **Santa's and the Snowman's matches:** the coin strip said "with friends", and its (i) said a player's device moves the boss. Our server does. The line is right now and the (i) is gone for these two. They pay exactly what they did.
- **A held Squads reward:** the server can hold one 18 s and then writes the held ones one after another. The page stopped asking after 21 s. It asks once more, at 31 s.

**New or changed words (old → new)**
- Squads results: "No crates: you played fewer than half of your moves." → "No placement rewards: you played fewer than half of your moves."
- Santa's and the Snowman's end page: "Boss battles with friends earn up to 30 coins a day." → "This boss fight earns up to 30 coins a day." (an existing line)
- A profile's recent games, a drawn 50 v 50: "WIN" for its first place and "LOSS" for everyone else → "DRAW" (an existing word)

**Lane:** full (scoresheets, coins). The second reader: merge.

**Tests** (each new check failed before its fix; none guards a rule in `docs/rules/eric.md`)
- New: `scoresheets-count.test.ts` (drawn 50 v 50 and raid), `mode-rank-wait.test.ts` (a reward held 18 s and written 10 s later reaches the page).
- Added to: `public-profile.test.ts` (a drawn 50 v 50 says DRAW), `xp.test.ts` (a refereed match's line and no (i)), `squads-own-moves.test.ts` (3rd and 5th place are told).
- Changed: `squads-reward-line.test.ts`, the line's words as above.
- Typecheck and all unit tests of the server, app and core pass (9,338). No e2e run here.
- Looked at in every key size: the Squads results, the knocked-out card and the coin strip.

**An open tab during the deploy:** `refereed` is a new optional field, so an old app shows its (i) until it reloads.

**Docs:** `squads.md`, `scoresheets.md`, `santa-match.md`, `accounts.md`, `match-challenges.md` (it said 15 challenges, there are 16), and the two Dec 24 decision notes.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRszeNx42VuNdKpCEXi
