Title: No Challenge over a running 1 v 1

During a 1 v 1, tapping the opponent's name and then Challenge on their profile put you in a new 50 v 50 lobby with no question. Your 1 v 1 went on without you, your clock running and the opponent left at the board.

**What players see**
- Challenge is greyed on a profile while your 1 v 1 is on, as it already is in 50 v 50 and Squads. It works again once the game is over.

**The change:** one condition in `App.tsx`, where the app says whether an invite may make a new game.

**Not needed here:** a question before joining a friend's invite. Tried on main in a 1 v 1 and in Squads: the invite arrives, but its box never shows over a game.

**Lane:** targeted, with the review the director asked for, as it touches 1 v 1.

**Checks changed or removed:** none.
**Added:** `ranked-1v1.spec.ts`, Challenge greyed during the game and working after it. It fails on main's build and passes on this one.

**Tested:** the new test and `friends.spec.ts` on a phone and a computer; `friends.test.ts`; typecheck of the app and the browser tests. The rest of `ranked-1v1.spec.ts` wasn't run here.

**Stills:** `stills/challenge-in-1v1`, before and after, phone and computer.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrnmF6AK6nqM9BoaP7
