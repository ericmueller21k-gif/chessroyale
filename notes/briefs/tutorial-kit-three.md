# Tutorials: the light's glow, the ultimate's line, exit and save, your own pawn (from the director, Dec 26)

Eric played the tutorials on Dec 26 ("they're great so far") and asked for five things. **Do 0 first**: it's the smallest, and I want its stills early (send me the commit).

Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md`, `notes/briefs/tutorial-common.md` (these two on `claude/director-notes`), `docs/areas/tutorial.md`, `packages/app/src/tutorial/` (`Stage.tsx`, `runner.ts`, `Opening.tsx`, `SkipAsk.tsx`, `EndCard.tsx`, `Checklist.tsx`, `progress.ts`, `in-a-row.tsx`, `boss/`).

## 0. A gold edge on what's lit, and a darker background
His words, with a phone screenshot of Squads' three small boards lit: "this would benefit from like a slight glowing edge ... things that are being highlighted, I think should have a soft green edge glow, or even like yellow, like a Hunchess gold glow would be fine too. And then also I think like the background should be a little bit darker so it's clearer like where it wants you to focus on during the tutorials. So maybe that's a single line change."
- One place for all of it: the tutorials' `Dim` (`components/SpotLight.tsx`, `Stage.tsx`, `tutorial.css`). Every lit thing gets a soft, steady gold edge around its light, following its corners and gliding with it.
- It must stay easy to tell from the pulsing glow of the one thing to tap (`.tut-glow`): what's only lit is thinner, softer and still. Where a step has both on the same thing, only the tap glow shows.
- The dark goes from 0.62 to about 0.72. The board, which dims less than the rest today (`half`, 0.6 off), competes with what's lit in his screenshot, so it goes darker too. Try two strengths, choose by looking, and keep the pieces readable where a line talks about the board.
- Cheap on a phone: no blur filter over the whole screen, and nothing that redraws while the light stands still. Works in Safari (an SVG stroke or two, or a box-shadow on a plain box). Light and dark mode, and a lit thing at the screen's edge isn't cut badly.
- The first-visit tour on home shares `Dim` and is already live for players: it stays as it is.

## 1. Boss Battle: say it before the first ultimate
His words: "when he does his ult for the first time, it looks like it doesn't actually let you tap any pieces ... I thought just from testing it once that like it was gonna let me press stuff, but it didn't, and then I saw that it rewound it ... maybe like a line like, let's see what happens if you do nothing ... it should be concise."
Today the only hint, "Just watch this first one. Move the pawn when you're ready.", comes before you move a pawn, so it's forgotten when Lights Out asks you to tap.
- The pawn step says only to move the pawn. Then, just before Lights Out starts, one short line of its own, close to: "First, let's see what happens if you do nothing." Then it plays at its real speed as now, and "That was fast, wasn't it? ..." follows.
- If the game can't pause between your move and the ultimate, say so and tell me the closest place that can.
- Look for the same trap in the other parts (a screen that asks for a tap while the tutorial only shows it) and list what you find. Fix the ones that need only a line.

## 2. Exit and save
His words: "We should also have something that lets you pause the tutorial wherever you are. If you just need to come back later, you should never have to restart when you're in the middle of one. So maybe like an exit and save next to skip".
- A button **"Save & exit"** beside "Skip tutorial", the same style and size, in every part. One tap leaves; no question first. It must not cover the narrator, anything lit, or a button in any part at any key size: the walks' box rule covers it (`light.ts` counts buttons).
- The place is kept as you go, at each step, so a closed tab, a reload or the phone's back gesture loses nothing either. Kept on the device, per account and part: no server or database change.
- Opening that part again goes on from there. The runner can already begin at any step (`start(at)`, a test switch today): use it, with one short dark transition in place of the opening beam. If a saved step's name no longer exists after an update, start from the beginning.
- A part played in two sittings counts as finished, exactly as one played straight through. Today a jump into the middle doesn't count (`skipped || at` in `Stage.tsx`): keep that for the test switch only. A return isn't a new start for the server (`tutorialStarted`), and nothing opens by itself because of it.
- In the list the part's button says **"Continue"** when there's a place kept, with the row the same size. Finishing or skipping a part forgets its place. "Play again" on a finished part starts at the beginning.
- "Skip this tutorial?" keeps working as it does. The end card's "Finish later" closes as it does.
- Check that every step can really be returned to: go to each step of all five parts as a return would, and compare the screen with the same step in a straight walk. Fix the ones that differ. This is the part most likely to hide a bug.

## 3. Your own pawn from the first moment
His words: "right now when it shows your pawn at the beginning of everyone, it's like a blank pawn, but then it's weird because it like turns into your custom pawn. So I guess we should just render in by default ... your actual pawn the whole time".
- This changes his Dec 23 words ("your blank pawn"), at his request: write that in the note.
- The opening's pawn (`Opening.tsx`, `<Avatar side="w" />`) wears what the account wears: items, outfit, pawn color, exactly as the next screen draws it. An account with nothing on sees the plain pawn, as now.
- Check it in all five parts, from the beam to the moment the pawn is handed to the screen under it (the vote board, the town, the tower's lobby, the boards): the same pawn before and after, with no swap, jump in size, blur or missing hat. Watch it frame by frame. Try the plainest pawn, a full outfit, a tall hat, a held item, a black pawn. No drawn ground shadow under it.
- Its drawing has to be ready before the light comes on, so it never appears plain and then changes.

## 4. Turn the narrator's voice off, and one line about the buttons
His words: "in the top right there should be a little volume thing that turn off like the announcer ... the little like Pikmin style voice, and then it should also say in the first tutorial that you do one time at the start, it can just point to those options at the top and ... just explain what they are once in one tutorial only. I don't want it to get like so much where we're having to explain everything."
- A small speaker button beside "Save & exit" and "Skip tutorial" in the top right, in every part. One tap turns the narrator's mumble off or on; the icon shows which. His words still show, and the rest of the game's sounds are untouched. It's kept on the device. If a setting for his voice exists already, it's the same setting; if not, one key. A real label for screen readers ("Turn the narrator's voice off" / "on").
- The three stand in one row, easy to tap, at 320 px wide too, off the narrator and off anything lit.
- **The first part only (the 50 v 50), once, at the start:** one step with the three lit and one short line, close to: "Up here you can mute me, save your spot and exit, or skip." Make it a kit step after the lights come on, for `TUTORIAL.parts[0]`, so `tutorial/crowd/` isn't touched. It shows the first time this account plays that part on this device, never on a replay or a return.

**Another helper is changing `tutorial/crowd/` at the same time (its script, words and steps): don't touch that folder.** If the 50 v 50 needs a change there for 2 or 3, tell me.

Branch `claude/tutorial-kit-three` from main. Targeted lane. A few focused checks in the existing tutorial specs (a place kept over a reload and finished counts; Continue in the list; the pawn wears the item in the opening), and list each changed check, old to new. Guard tests of Eric's rules are never edited: tell me. Translations of tutorial words wait until Eric is happy with the English, but a new word in the list (`i18n/tutorials`) goes through `t()`. `docs/areas/tutorial.md` kept true. One decision note of 250 words or fewer.

Stills for Eric in a separate last commit on your own branch (deviceScaleFactor 2, light mode), each on the phone (440x786) and as a whole computer page (1886x959): Squads' small boards lit, before and after; a step with the three buttons; the first part's line about them; the opening with a dressed pawn; the list with "Continue"; the line before Lights Out. Also a key-size sheet of a step with the three buttons, for the director. The PR's head is that commit's parent.

Report by message to the director: the head, a PR text of 40 lines or fewer, every line old to new, what you didn't check. About four hours. Push work in progress at each real step.
