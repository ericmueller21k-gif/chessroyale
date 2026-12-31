**50 v 50, round two, and a silent engine server in games against the computer**

What changes for players
- **A game against the computer** (50 v 50 with bots, and a boss battle alone) no longer waits up to 9 s at every close call when our engine server
  doesn't answer. After two answers that don't come in time, this device does those checks for the rest of that game.
- **50 v 50's status box** says "Counting the votes…" once everyone has picked, if that lasts over a second. It said "Waiting for other players".
- **"Turn on chat?" stays open** as a match moves on, until you answer it. It vanished at the next reveal. One window for the whole app now.
- **"Why was I cut?"** closes when the results come. It lay over them while the rewards played underneath.
- **The way back to live** reads "Back to live · move 13" in every mode with « and ». It read "Move 13 · 25/26 · back to live".
- **Squads:** "No XP: a bot took over your seat." It said you were removed from the match. The coins line is unchanged.
- **Your row in the votes:** its gold mark is a straight bar. Round corners bent it into your move, which read "(Nd4".
- **Long moves in the votes** ("axb1=Q+") are whole, on one line and at least 5 px clear of their bar. They ran into it, on computers too, and
  "O-O-O+" broke onto a second line in a 900x700 window. Only a move that doesn't fit gets smaller, never under 11 px. The phone's
  column is 50 px wide (was 46): the longest move there is needs 48.7 at 11 px.
- **Raids, coming back during a reveal:** the piece being taken isn't counted as taken yet.

Checks changed, old → new
- `e2e/crowd.spec.ts`, "looking back": the tap and the count of the 700 ms flash were two calls; now one, so a slow machine can't miss it.
- `e2e/crowd.spec.ts`, the whole game: also checks that your row's mark is straight.
- No guard of `docs/rules/eric.md` changed.

Checks added
- `packages/app/test/engine-server-refusal.test.ts`: a silent server is waited for twice and not asked again that game; a new game asks again;
  a dropped connection keeps asking.
- Each fails on the old code: `e2e/crowd.spec.ts` (the chat window; "Why was I cut?" at the results; the longest moves at all 8 key sizes) and
  `back-in-crowd.test.ts` (the raid's capture).
- `packages/chess/test/crowd.test.ts`: mate on the last move the limit allows wins by the rules. It already worked; nothing covered it.

Tests on the two together: the typechecks, 96 unit tests of the parts both touch, and the layout checks of `crowd-play.spec.ts`.
Tests on round two alone (c71547cc): the typecheck, app 5,700 (4 skipped), server and core 4,858, and the changed specs on the
phone and the computer pass.

Not seen on screen: the Squads line on its real card. It is shorter than the longest line that box already holds in each language.

Lane: targeted. `main.tsx` changes, so CI runs every spec.
Pictures: branch `stills/crowd-razor-b`: `19` (your row's mark), `20` (a long move before and after, at 360 and 1366), `21` (the key sizes).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
