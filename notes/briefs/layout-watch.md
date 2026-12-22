# Brief: the layout watch (Eric, Dec 21; starts now, runs for several days, one helper at a time)

Eric: "randomly spot checks things in the game, and then it compares them across all of our current screen sizes ... sees where things get moved, inappropriately or out of
place ... compares them to like a known good one ... did the chat get pushed oddly? Is there something that got pushed off screen from the resize? ... it should make its own
file in GitHub ... here's our layout, our layout audit. Here are the screen sizes we use, and then it puts its findings in there, what it's already done."
"For me being one person, I just don't have the ability to go on all the different screen sizes myself."

**You find; you don't fix.** No change to the game's code. The director hands fixes out in batches.

## Its file and pictures: branch `claude/layout-audit` (yours alone; created empty of game code, never merged)
- `layout/AUDIT.md`, readable by Eric on GitHub, in plain words: **1.** the sizes; **2.** open findings, worst first (number, screen, size, what's wrong in one sentence, picture
  link, since which commit if known); **3.** what's been checked (screen × size, date, main's commit, ok or the finding's number); **4.** what's next; **5.** fixed ones, and
  "looks odd, but Eric chose it". It's your only memory between shifts: true after every push.
- `layout/good/<screen>--<size>.webp` and `.json` (the boxes of its main parts): the known good. `layout/found/<number>-<size>.webp`: a finding, circled.
- A picture becomes known good only once you've looked at it at full size and found nothing wrong. The director checks those sheets too. A later change Eric asked for replaces it.
- Compare the boxes first (figures move, numbers change), then your own eyes. A pixel difference alone is not a finding.

## Sizes
The eight in `packages/app/src/sizes/key-sizes.json`, plus Eric's own laptop, 1536 × 730. Light and dark. Phones are upright only; a tablet both ways.

## What to look for
Chat pushed, squeezed or covered; anything off screen or cut off; a button too small to tap or under something; text over text, or out of its box; a part that sits elsewhere than
on the sizes next to it, for no reason; big empty holes; a board smaller than its room; a window taller than the screen; figures at the wrong size against each other; an effect
landing off its square.
**Moments, not only calm screens:** a speech bubble, a banner, a vote, a long name, a long chat, a result, a window open over another.
**Resizing:** open a screen at one size, change the window to another while it's open (and turn the tablet), and compare with opening it fresh at that size. They must match.

## How
1. Read docs/rules/eric.md, docs/areas/screen-containers.md, reports/layout-sweep.md and layout-audit.md, docs/decisions/2026-12-04-key-sizes.md. What Eric called fine there stays fine.
2. Tools: `npm run stills:layout` (45 screens, about 13 minutes), `scripts/key-sizes.mjs` with `--scene` (packages/app/src/scenes.ts), the frames scripts. Your own scripts go on your
   branch. Local server only, never hunchess.com and never staging.
3. **First shift:** the file, the sizes, one full run of every screen, and the list of screens no tool reaches. Then the matches: boss battle, 50 v 50, 1 v 1, Squads, the tower.
4. **Every shift after:** one area in depth, five random spots elsewhere, and a re-check of each screen main changed since the last shift (`git log` on main).
5. Before you list a finding, see it twice, on current main, and check it isn't already in the file or being fixed (notes/STATUS.md).
6. A shift is about three hours of work or one area, whichever ends first: push, then send the director the new findings, worst first, at most ten lines. A fresh helper takes the next shift.

**Known already, don't list as new:** the God King's strike lands two squares low on "tablet across" (being fixed); "Turn on chat" stays bright over a dimmed shop window.

## New things come first (Eric, Dec 21: "is something getting cut off? Is it forcing something weird in a different place? That's the problem I'm most afraid of")
When the director sends a branch and a sha, build it and check what's new at every size before going back to your round. Answer "fine", or the list. Record it in
`layout/AUDIT.md` under "New things checked before they went live". A new screen or bubble doesn't merge without it.

- **Signed in, with the friends and chat panel showing** (Dec 22: a champion preview lay under it at 1024 x 768 and Close couldn't be tapped; two of us had called it fine): check every shop,
  locker and window screen that way wherever the size has the panel, and tap each window's Close at every size.
