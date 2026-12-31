# A short picture in the 1 v 1 tutorial: how every move is checked

Eric, Dec 31: "in the tutorial for when we discuss cheating we can say how we use engine checks from multiple devices and our own server together to verify moves and ensure scoring is fair and accurate as well as flag for engine injection
manipulation etc … just a little more added to the anti cheating stuff could help like another visual or small 30 second clip".

Read `notes/briefs/tutorial-common.md`, `rules-common.md`, `docs/rules/writing.md`, `docs/areas/tutorial.md`, `docs/areas/engine.md` (who checks a move), `docs/areas/fairplay.md`,
`docs/decisions/2026-12-26-tutorial-anticheat-scene.md`. Then play the 1 v 1 tutorial on the real build, phone and computer.

**What to make: a MOCKUP first** (Eric sees it before it's built): one moving picture, 8 to 12 seconds, no video file (drawn with what the tutorial already has), just before the ten-games page (`Case.tsx`).
The director's idea: a move leaves the board and goes to two players' devices and our server. Each answers with a number. The numbers match: a green check. Then the same again, but one device sends a different number: it turns red, is
thrown out, and the right number counts. One plain sentence at a time (Eric: one sentence at most, baby steps), two or three in all.
- **Only what's true.** Check in the code who checks a move in 1 v 1 and in 50 v 50, and what happens to a wrong answer. If it's only wholly true in 50 v 50, say so to the director with where it would fit better.
- **Never help a cheater:** no numbers of ours, no "how many", no limits, nothing on what isn't checked. A line that it's compared with what people really play is fine if true; nothing about variance.
- Never says "banned automatically" or that a person reads each report. "Acts on obvious cheaters by itself" is the agreed wording.
- It can be tapped through, doesn't replay by surprise, and stands still for people who turned motion off. Plain drawing, light and dark, no needless boxes, letters 11 px or more, all 8 key sizes in the end.
- Say also whether the same picture belongs in the Handbook's HunChess AntiCheat part.

**Hand back:** a clip (mp4, 390x844 and 1366x768, at 2x) and three stills of each on `stills/tutorial-anticheat-picture`, the exact words, where it sits in the tutorial, how long it adds, and what you checked in the code for each claim.
Don't build it into the tutorial yet. Work on claude/tutorial-check-picture.
