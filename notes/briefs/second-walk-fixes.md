# The second walk's fixes (from the director, Dec 26)

A new player's walk through every mode found small faults. Fix the six below on one branch, `claude/second-walk-fixes`, from main. Targeted lane.
Stills of each: branch `stills/second-walk`, `stills/`. Read first: CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, `notes/briefs/rules-common.md` (on `claude/director-notes`),
`docs/areas/crowd.md`, `docs/areas/squads.md`. Paths are under `packages/app/src` unless they say otherwise. Confirm each by eye before you change it.

1. **50 v 50, the halved score.** Each cut halves every survivor's score (`crowdCarry: 0.5`, packages/core/src/settings.ts, Eric's rework: the rule stays). Nothing tells the player, and two lines deny it:
   - the first vote's hint, `vote.scoreSame`, "Your score stays the same whatever wins." → "Each cut halves every score. This vote doesn't change yours." If that doesn't fit one line at 320 to 440 wide, shorten it and tell me.
     (The old words are in `e2e/crowd-play.spec.ts:386`: check it isn't a guard test, then change the words there.)
   - the Handbook, `handbook/content.ts` ~310, "Everyone keeps their score." → "The choice doesn't change anyone's score." And ~325, after the line on the cuts: "After each cut, everyone still in keeps half of their score."
     Take the half from the settings, as the numbers around it are. Then `npm run handbook:internal` if it reads this.
2. **50 v 50, AVG after a cut** (packages/chess/src/runner.ts ~3498). Its label is "Average score per move this stage", but it divides the score kept from earlier stages too by this stage's moves only, so one move after a cut it equals
   the whole score. Leave the kept score out of it. See who else reads `avg` (App.tsx:227, RaceTower.tsx, Results.tsx) and that solo and online agree. A unit test: the first move after a cut.
3. **Squads, a seat a bot took over.** The status line ("Pick with X", `screens/SquadsMatch.tsx` ~1263), the "X: thinking…" line and the turn list (~983) ask `client.isBot`, true only for original bots. The standings already use `botPlays`
   (`components/SquadsParts.tsx` ~169). Use the same everywhere a player is named during a match, so a taken-over seat reads as the standings show it. Look for siblings. When the person comes back, it goes.
4. **Computer, the 50 v 50 standings:** the top row's flame and four digits run 5 px into BANK (`styles.css` ~1620 columns, `.t-elo` ~1928; still 06). Smaller figures over a wider column or box (Eric's rule: smaller text, never a bigger box);
   no other column moves. Hold for "34" beside a flame in POS, a rating of 3400, +13.16 and 12:57 at once, at every computer key size and 1536x730.
5. **The tour's "Tap anywhere to continue":** a tap on its own bubble does nothing (`components/Walkthrough.tsx` ~279). A tap on the bubble goes on, except on its buttons, links and checkbox. The last slide keeps needing its button.
6. **The 50 v 50 party's invite sheet with no friends yet** (`components/Friends.tsx` ~313, `friends.noneYet`): "Tap a player's name" when there's none there. → "No friends yet. Add them on the Friends page first." Also, once a friend you invited is in the
   party, "Invited. The invite lasts 10 minutes." goes.

**Look into, don't build:** a 50 v 50 player who is cut and picks Leave is never told what they earned (home says nothing; 330 XP, 14 coins, a crate and a key were in the database). When is it paid, at the cut or at the match's end? What is the smallest way to tell them that
reuses what's there (the end page's reward box, or home's one-time notices)? A few lines in your report, no code.

Rules: guard tests of Eric's rules are never edited (tell me); three or four focused checks in existing specs; every key size looked at for 1, 3, 4 and 6 (`scripts/key-sizes.mjs` sheets on `stills/second-walk-fixes`); one short decision note in `docs/decisions/`;
the area pages kept true. The five translations aren't in main yet: list the English keys you changed or added. `node scripts/impact.mjs --diff` before pushing. About an hour and a half.
Report by message: the head, a PR text of 40 lines or fewer, the changed keys, what you didn't check.
