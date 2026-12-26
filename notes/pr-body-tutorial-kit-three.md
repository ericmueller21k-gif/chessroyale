Eric's asks after playing all five tutorials (Dec 26). Lane: targeted; admins only (`TUTORIAL.live` is off).

**What a player sees**
- What's lit has a soft gold line, and the rest of the screen is darker.
- Top right in every part: "Save & exit", "Skip tutorial" (it was top left) and a button for the narrator's voice. The first tutorial says once what they do.
- A saved tutorial says "Continue" in the list and goes on from the same step. Finishing or skipping forgets the place. It's kept on the device.
- The opening shows your own pawn with your items from the first moment. This replaces the Dec 23 "blank pawn", at Eric's request. In the 50 v 50 it no longer vanishes for a moment as it lands.
- Boss Battle: he says you'll watch the first Lights Out before it comes; a line about switching champions; Hollow's song from the start of the fight, with one line about the bosses' songs (left out with Music or Sound off).
- Battle Tower: its floor plays its bosses' songs, as in a real climb.

**Why the battles were silent:** only the app's own match asked for a boss's music, and each redraw of the app would have stopped a tutorial's. `demoMusic` now holds it, so the script's jumps don't restart it.

**Returning:** steps were compared with a straight walk, all on the phone and some at computer size. 50 v 50: a return to the checkmate no longer shows the "1 v 1!" banner again.

**Words, old → new**
- `boss.watch`: "Just watch this first one. Move the pawn when you're ready." → "Now move this pawn."
- `squads.boardsWatch`: "Once you've moved, you can tap a board to watch it." → "In a real game, you can tap one of them to watch it once you've moved."
- New: `boss.nothing`, `boss.song`, `boss.swap`, `kit.buttons`, `kit.exit`, `kit.voiceOff`/`voiceOn`, `tutorials.continue`.

**Checks changed, old → new**
- `e2e/tutorial-boss.spec.ts`: the walk's steps must include `nothing` too; the skip in the middle of Lights Out starts at `nothing` (a tap anywhere), not `watch-to`; the light check also wants the opening's black gone. New: Hollow's song, and none with Music off.
- `e2e/tutorial-box.ts`, at every step and size: also fails if a top button is over something lit, takes a tap on his box, or the opening's black is still up.
- New: two tests in `e2e/tutorial-kit.spec.ts`, one in `tutorial-kit.test.ts`; extra lines in `tutorial-boss.test.ts` and `tutorial-tower.test.ts`; two stand-in contexts gained `ahead`.

No guard test was edited. Not checked: a real phone, and the music under the narrator by ear.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
