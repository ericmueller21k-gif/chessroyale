# Tutorials: start right away, the home button goes when you're done (Eric, Dec 30)

Read `notes/briefs/rules-common.md` (this branch), `CLAUDE.md`, `docs/areas/tutorial.md`, `docs/rules/writing.md`, `notes/briefs/tutorial-common.md`. Branch: your outcome branch, from main (bebc4b192 or newer).
Another helper has `packages/app/src/tutorial/boss/` and `chest/words` (`tutorial-champion.md`): don't touch those.

Eric: "this tutorial 5 out of 5 should completely go away once you've completed the tutorial, like this button at least." "The first time they log in, we should start the tutorial right away … go into the cinematic
right away of the pawn there and the lights." "How do we get people to do the tutorial, not just skip over it? It's fine if they do."

1. **Home's gold "Tutorial n/5" button** (`TutorialsLink.tsx`) goes once all five are finished, whatever is still unopened. The Welcome Chest still waits on the Crates tab (`WelcomeChestRow`) and on Settings' list,
   and a free crate on Settings' list: check both really open from there, on a phone and a computer.
2. **A new account's first tutorial starts at once** (accounts since `TUTORIAL.newFrom`, once `TUTORIAL.live`; test servers count every account as new). Today home shows, then the walkthrough's tour, and the first part
   only after it. New: from the account being ready (name chosen, signed in) to the black and the light on your pawn, home never shows for a moment. No tour before it, and none after it for these accounts: it counts as
   seen (Settings' "Show the walkthrough again" stays). Everything that holds a tutorial still does (a friend's invite, a match, a party): with one of those, today's order. Accounts from before keep the tour as it is.
   If its code fails to load, home shows as normal. A reload in the middle comes back as today.
3. **A reason to finish, in few words:**
   - The narrator says once, near the start of the first part, that it's short and a free crate comes at the end. Measure how long the part takes with normal tapping and say a true number, or no number.
   - "Skip this tutorial?" says what finishing gives, only while that part's crate hasn't been earned: about "Finish it to get a free crate." with today's line on Settings. "Keep going" stays the gold one. Skipping stays one more tap.
   No other box or pop-up: Eric wants tutorials light.

`TUTORIAL.live` stays false. Lane: targeted. Tests: the kit's spec and unit tests, the walkthrough's, one check that home never shows before a new account's opening (record the frames in the page: a state under 1.2 s is missed from outside),
one that the button is gone at 5/5 with the chest unopened. Update `docs/areas/tutorial.md`, a note of at most 250 words.
Deliver: the sha, `notes/pr-body-tutorial-start.md` (at most 40 lines, on this branch), stills at 390x844 and 1366x768 of the skip question and home at 5/5 on `stills/tutorial-start`. Message the director. Don't open a PR.
