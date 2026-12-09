# Brief: the God King's menu on a phone, and the Dice Block (Eric's phone, Dec 9, about 4:30 p.m. Central, hunchess.com = main 69f1b351)

Eric's words, verbatim:
- (with the screenshot `notes/assets/tower-menu-dec9/eric-phone-menu.png` on this branch) "The fuck is this"
- "And I rolled a dice block, it doesn't roll flat it ended sideways, should be one side flat face up, it rolled a boss move, the cow ray,
  no animation nothing happened"

## 1. The God King's menu on his phone (Battle Tower floor, Chub, 10-minute clock, items: Crystal Ball, Freeze, Dice Block)
The screenshot: the menu opens as a tall blue panel over the right half of the board. Each item's icon is drawn huge (about the menu's
width), and each row's label ("Crystal Ball") is drawn over its note ("Shows the 3 best moves."). Play move, Strike and "Your items" are not
in view (probably pushed off the top of the screen by the tall rows). The director's reading so far (not proven): the rows look as though
the menu's sized rules aren't applying, not as though they're scaled up. `.gk-item-icon` and `.gk-command-sep/-head` live in
`components/dice.css` (imported only by `DiceBlock.tsx`); every length in the menu is `calc(... * var(--gkm))`, set by
`fitCommandMenu` in `BossDock.tsx` (1 on a phone: `beside` is false). Commits to read: fb04ea85d (Dec 8, "his menu twice as big where it
fits"), 58fff8166 (Dec 8, the item icons), 4167bc58c (Dec 6, the Dice Block's menu). Reproduce it on a real phone size (iPhone in
Playwright's devices; Eric uses iPhone Safari) with these three items, find the cause and fix it. The menu must look as it does on a
computer, at its phone size: small icons before each label, the note under the label, every row in view.

## 2. The Dice Block lands on an edge
It "ended sideways": the cube must come to rest with one face flat and up, its face readable. Find why a landing can end on an edge or
corner (the tumble's last frame, the rest pose, a rounding in the final rotation) and fix it for every face.

## 3. A rolled boss move did nothing
The Dice Block landed on a boss move, Moo's beam ("the cow ray"), and there was no animation and nothing happened. Find out whether the
power didn't run at all (server, protocol, the solo/online path) or ran without its animation, and fix the cause, so a rolled boss move
plays its full animation and its effect, as it does when the boss uses it. Check every boss move the Dice Block can land on, not just
Moo's: if one is broken, the others may be.

## Lane and budget
1 and 2: targeted (app). 3 may touch rules or the server: targeted at least; if it changes the protocol's core or the server's rules,
say so and the director adds full-e2e. Area pages: docs/areas/battle-tower.md, god-king.md (the Dice Block's section). Run
`node scripts/impact.mjs` before and `--diff` before pushing. Check the menu in every key size (`node scripts/key-sizes.mjs`) and send the
director one sheet. Watch the dice's landing and the rolled move frame by frame (`npm run frames:boss` or a short Playwright frame grab):
a few stills of each fix, not dozens. Add one focused check per bug to the existing specs (battle-tower.spec.ts has the Dice Block and
Crystal Ball tests). Each cause in a short decision note in `docs/decisions/`. Lessons: when the cause is a class of mistake, add it to
`.claude/LESSONS.md`.

## Deliver
Branch `claude/fix-tower-menu-dice` from main, pushed at each real step. Stills and the key-size sheet go on the director-notes branch
(`notes/assets/tower-menu-dice/`), never on the PR branch. Then send_message the director (@parent): each cause in 2-3 lines, the head
SHA, the stills' paths, and a short PR body (what changed, player-visible changes, changed checks old -> new). Don't open the PR. Commits
end only with the Claude-Session line (no Co-Authored-By). American English.

## Added later on Dec 9 (Eric, verbatim)
"I used freeze, there was no animation..we are supposed to be using the same animations the boss use if it's a boss move, the freeze was
not so that's fine, but it should have made the freeze noise and your king says something like their bishop is frozen! Or the enemy says
"Nooo not my bishop" etc, doesn't need to be exactly this,

I played my dice block on my first turn, but that's allowed, just adding for more context.  Send me the dev link when I can test, give me
infinite dice blocks in my inventory to test with, if I use one it just refreshes in my item menu during the game "Items" instead of Your
items, I need to see the size like in the game the full view of during a match."

4. Freeze (the item): when used, play the freeze sound, and a line: your God King's ("Their bishop is frozen!") or the boss's reaction
   ("Nooo, not my bishop!"), naming the frozen piece. Write the lines per docs/rules/writing.md. A boss move rolled on the Dice Block
   uses that boss's own animation and sound (bug 3).
5. The menu's head reads "Items", not "Your items".
6. A test switch, on Eric's preview only (never production): the Dice Block (and the other tower items, if it's no extra work) is
   unlimited: using one refills it in the menu during the game. Put it behind the preview's existing test switches; the director deploys
   the preview from your branch (notes/tools/preview.sh) and sends Eric the link.
7. Order: push the menu (1, 5) and the switch (6) first as their own step and send the director a phone still of a whole match screen
   with the menu open (the real game, iPhone size, the three items), so Eric can see its size in a match. Then 2, 3 and 4.

## The Dice Block's sounds (Eric, Dec 9, verbatim)
"We have a sound pack that I don't think we use at the moment, but it's basically like, it was one that we had for like deciding what
move. It was almost, I think I had described it a long time ago, it was like a Mario sort of item sound. And we had made our own, and it
would be perfect to use for the dice while the dice is spinning. And then when it picks a move, we just use the selector sound that we
already use for when it picks which move is used in like the 50 versus 50, how it does like a 3 beep or something, or maybe it's a 2 beep,
I don't know. But see if you can find those sounds, and we could just combine them into using it for the dice block roll. It would make
sense to me. I think they're literally like, we had different instruments, but I want to use whatever the default one that we had."

8. Found by the director: they're the reveal's roulette in `sound.ts`. `reel` is one step up the C-E-G-C arpeggio with a grace note, and
   `select` is the winner's three same notes, 0.2 s apart. Both are in the voices of `REEL_VOICES`, and the default is the steel pan
   (`pan`). Reveal.tsx plays `reel` per reel step and `select` as it lands. While the dice spins, play a `reel` step for each face that
   flicks past, slowing as it slows. As it lands on its pick, play `select`. Always use the steel pan, whatever voice the player chose
   for the reveal (as `levelUp` always uses the pan). These replace `hopperTick` and the landing's `hopperStop` on the dice. Keep the
   piece's drop thump (`alfilThump`).

## The Dice Block's sounds: Eric's pick (Dec 9, replaces item 8's steel pan)
Eric listened to mockups (`notes/assets/dice-sound/`: the render script `voices-mockup.cjs`, voice `muted`, pattern `alt`) and chose:
"The third one is good, the muted one" … "more of like an alternating, like infinitely playing sound" … "I like the first one, but I think
it needs to be sped up a lot more" … "Let's go right in the middle at 50 and then ship it. … if you could just add all three of the 40, the
50, and 60 in the files, that way if we want one changed, it can. I don't want like an actual setting for it for the people, but like
then I can just tell you to flip a switch to change it".

9. The dice's own voice, used only by the dice (not a Settings option, not the reveal's voices): "muted", a flute or ocarina an octave
   under the piccolo. Each note: a sine at f plus a triangle at f (gain 0.25), through a low-pass at 1700 Hz (Q 0.4), a gain envelope from
   0 rising to 0.36 x level in min(30 ms, decay / 4), then an exponential fall over `decay`, a 5.5 Hz vibrato of 0.6 % of f on the sine. Base
   C5 (523.25 Hz). The exact code is the `muted` entry in `voices-mockup.cjs`.
   - Spin (the cube's tumble, and the boss-move reel's spin too): a steady alternation, C6 (2 x base) then G5 (1.5 x base), back and forth,
     one note every `stepMs`, from the tumble's start until just before it lands. It doesn't slow. Each note's level is 0.8 and its decay
     is min(100 ms, 1.1 x stepMs).
   - Landing (the cube on its face, and the reel stopping on its move): three G5 notes 0.2 s apart, level 1.2, decay 220 ms.
   - Then the piece's drop thump (`alfilThump`) as now. `hopperTick` and `hopperStop` are no longer used by the dice.
   - `stepMs` lives in settings.ts (with the dice's beats) as a choice of 40, 50 or 60, defaulting to **50**. The comment says these are the
     three Eric heard and that he picks by how fast the cube looks. It's a tunable for the director, not a player setting.
   - Match its loudness in the game to the reveal's sounds (its peak, about the steel pan's).
