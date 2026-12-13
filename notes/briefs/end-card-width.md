# Brief: the Last Stand card is the width of the end screen's other boxes (Eric, Dec 13)

Model Haiku, effort `medium` (CSS and a check). Lane: light. Branch `claude/end-card-width` from main.

## Eric's words (Dec 13, a boss Victory screen on a computer)
"on the victory screen here, can we fix the God King's Last Stand on every screen, every size monitor? It needs to be the same width as
the other bar or the other containers here, just like that's our normal rule."

## The problem
On the end screen (`packages/app/src/screens/Results.tsx`, `packages/app/src/components/EndScreen.tsx`) the XP bar card, the coins box
and the QUESTS box share one width. The God King's Last Stand card (`LastStandCard`, `packages/app/src/components/LastStand.tsx`; CSS
`.ls-card` in `packages/app/src/styles.css` near line 11032: `width: 100%; max-width: 440px`) is wider than them.

## Steps
1. Run `node scripts/impact.mjs packages/app/src/styles.css packages/app/src/components/LastStand.tsx` and read what it names.
2. Find the CSS that sets the XP card's, coins box's and QUESTS box's width (search styles.css for their classes in EndScreen.tsx).
   Make `.ls-card` take exactly that width at every size. Best: one shared CSS custom property (e.g. `--end-card-w`) used by all four,
   so they can't drift apart again. Don't change the other boxes' widths.
3. Check every other screen that shows `LastStandCard` (grep for it) still looks right.
4. Add Eric's rule to `docs/rules/eric.md`: "The end screen's boxes (the XP bar, coins, quests, the Last Stand card, and any box
   added later) are all the same width (Eric, Dec 13)", with its guard test named.
5. The guard: one focused check added to an existing e2e spec that reaches a boss end screen with a Last Stand (grep e2e for
   `ls-card`): at the phone and computer projects, the `.ls-card` box's left and right edges equal the XP card's (within 1 px).
6. Look at it at every key size: `node scripts/key-sizes.mjs <out.png> <path>` or `--scene <id>` (`packages/app/src/scenes.ts`; find
   a boss-win end scene with a Last Stand, or add one if none exists). Read the sheet and check each cell by eye.
7. `npm run typecheck`; run only the spec you changed (under the shared e2e lock).
8. Commit (end with only the Claude-Session line), push. Write `notes/pr-body-end-card-width.md` on `claude/director-notes` (what
   changed, what players see, changed checks old → new, the sheet's path), push. Report to the director with send_message. Don't open a PR.

Standing rules: American English; never force-push; no secrets; nothing hidden or shifting.
