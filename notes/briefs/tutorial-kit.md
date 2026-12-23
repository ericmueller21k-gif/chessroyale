# The tutorial kit (Dec 23). Branch `claude/tutorial-kit`, from main. Read tutorial-common.md first.

You build what every part shares. Five others wait for you, so **push a first working version of the runner, the text box, the light, the glow and the skip within about an hour or two** (rough looks are fine), then finish it. Tell the director at that push.

1. **The runner** (the shape in tutorial-common.md): steps, `before`, `after`, `only`, the skip-ahead transition, `?tutorial=` and `&at=`, a stand-in clock parts can hold, leaving cleanly from any step.
2. **The narrator:** the box and typing (look at `speech.tsx`, reuse what fits), the mumble made in code. Make **three mumbles** for Eric to pick from, each over the same two lines, as a short video with sound (mp4) on `stills/tutorial-kit`.
3. **The light:** `components/Walkthrough.tsx` already lights parts of home; reuse its measuring. One light for all.
4. **The skip and its question,** exactly as in tutorial-common.md.
5. **The opening:** black screen, you in the center, a single beam of light coming down on your plain pawn with your name above it. A line or two from him. Then the lights come up and the whole board is there. It hands over to 50 v 50 with your pawn still in place, so that part can shrink it into the vote. Sharp at every size (your own pawn is drawn once at the highest size: see the town's sharp pawn, Dec 22). Parts 2 to 5 open with a short version of the same beam.
6. **The checklist:** where it lives (home's quests card seems natural until all five are done; the "Tutorials" row at the **bottom of Settings** is always there: tutorial-common.md), the "Next / Finish later" card at each part's end, the end card with the crate. **A mockup for Eric first,** phone and computer, before you build its look.
7. **Progress and the prize on the server:** a table of finished parts per account; the crate through `welcome.ts`'s own way of giving them once (a third key, not a games count), opening at the same level as the others. In the account's download and deletion. The device's word that a part was finished is accepted, but not sooner than a part can be played (the server's clock from its start), as solo games are. Full lane: the director gets it reviewed.
8. **When it starts:** a new account, after the home walkthrough closes. Home's other pop-ups wait for it. e2e starts every context past it, as `newPlayer: false` does today.
9. Settings: `TUTORIAL` in settings.ts. An area page `docs/areas/tutorial.md`, linked in the README, short. A decision note with Eric's words.
