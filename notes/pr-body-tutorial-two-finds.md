# Nothing covers a tutorial's Victory screen or its question to skip

Two bugs found by playing the tutorials with fresh eyes. No player can reach either while `TUTORIAL.live` is false.

**What changes, once the tutorials are live**
- **The Welcome Crate's box no longer opens over a part's Victory screen.** It covered the places, XP and rank the narrator was explaining in 50 v 50, and the tickets in the Battle Tower. The result screen leaves out your account's own boxes (the crate's, a boss token's) while a tutorial is open. Home shows the crate's by its usual rule: after a first finished game, one pop-up a visit.
- **"Skip this tutorial?" is on top of your pawn.** In the opening, in all five parts and at every size, the pawn in the beam was drawn over the question and over the card that follows it. The opening now keeps its layers to itself (one line of CSS).

**Other boxes that open by themselves,** read in the code: home's (quests with the daily streak, the Weekly Cup, the Item Forger, one-time notices) already wait for a tutorial to close. A part's scripted XP sets off neither the level-up box nor the reward box. "You have a game in progress" holds tutorials back while it's up. There is no news box.

**Lane:** targeted.

**Changed checks.** None changed or removed. Added, in `tutorial-kit.spec.ts`: the question and its card look the same with the opening there as without it, in every part; the crate's box is absent from the tower's and 50 v 50's Victory screens, then shows on home. Both fail without the fixes, on phone and computer.

**Checked:** both bugs seen first, then gone, on phone and computer. The question asked 4,654 times through whole play-throughs of the five parts, after every tap and in the scenes between: its picture never changed. Typecheck, the tutorials' unit tests, and the kit, 50 v 50, tower, 1 v 1, Welcome Crate and boss result specs.

**Stills:** `two-finds-skip.webp` and `two-finds-crate.webp` on `stills/tutorial-kit`, before over after.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsMkcSDU1yceabb2Kz
