Three small follow-ups to #1670, from the director: third Last Stand lines, words that stay put while a line types, and the Champions tab's preview effects whole.

## What players see

- **Every boss has at least three Last Stand lines for every champion.** Twelve had two left for a champion who isn't a king. Their new `championAttack` lines are used when fewer than three of their own fit.
- **No word changes rows while a line types.** On main it happened to 393 of 1,279 champion lines at 1536 x 730 and up to 117 of 1,406 boss lines on a phone.
- **"fi" and "fl" are two whole letters in speech bubbles.** They were squeezed into one once typed.
- **42 lines are shortened by a word or so**, since whole letters are wider and their boxes would have grown a row.
- **The preview's effects are no longer cut by the stage's left edge** (Reina, the Goose, the Baboon and the Ninja).

## How

- CSS only for the words (`styles.css`): letters 0.0002 px closer, so the browser's rounding comes out whole; no joined letters; an unseen joiner after a fully typed line, so its rows are balanced as they were while it typed. The subtitle under a champion's noise keeps its own spacing.
- `champion-tab/effects.tsx`: the square he strikes has its middle at least 0.97 of its side from the edges (was 0.8). The farthest effect, Reina's, reaches 0.95.
- `boss-beats.ts`: `championAttack` is added when fewer than three lines fit (was two).

## Results

Full sweep by hand (`SWEEP=1`), every line at the nine sizes (eight key sizes and 1536 x 730): **0 of 1,279 champion lines and 0 of 1,442 boss lines move.** It ran before the last two merges of main; the short spec passed again after the first.

Boxes compared with main, every line at the same nine sizes: 3 are a row taller, at one size each. Each stands over empty space, covering no word, button, number or piece, as on main.

| Line | Size | Box on main | Now |
|---|---|---|---|
| The Gardener: "Mind the flower beds." | 900 x 700 | 206 x 37 | 206 x 52 |
| The God King: "Up again. The fight goes on." | tablet across | 173 x 57 | 173 x 74 |
| The Bunny: "That tile is hot! Please don't stay long." | tablet across | 173 x 78 | 173 x 91 |

Up to 40 champion lines (at most 11 px) and 28 boss lines (at most 18 px) have a wider box at one size, within the boxes' own limits.

Typecheck and unit tests pass (4,751 in the app). After one more merge of main (its Chess Town change and test clock helper): typecheck and the 219 tests nearest this change.

End to end, before that last merge: the speech, bubble, boss bar, silly champion, Hidden Boss and Champions tab specs, phone and desktop. 80 passed and 9 failed while the unit tests ran beside them on the same machine (load about 20); all 9 passed on a quiet rerun. CI is the check that counts.

Still, the God King's line at tablet across, main left and this PR right: branch `stills/champion-lines-steady`.

## Checks changed (old → new)

- `champion-boss-words.test.ts`: at least two different lines for every champion → at least three.
- `dungeon-santa.test.ts`: Santa's moments, 14 → the same 14 and `championAttack`.
- `gardener-wired.test.ts`: his lines as written: `championAttack` added; "Another fine harvest." → "A fine harvest."
- `e2e/silly-fit.ts`: `SIZES` and `eachSize` exported, and `eachSize` can be given fewer sizes. Its own checks are the same.
- New: `e2e/speech-steady.spec.ts` (about 25 s a test: a phone and 1536 x 730, the 60 longest lines, every line with "fi", "fl" or "ff", a tenth of the rest). On main two of its four runs fail: 94 of 248 champion lines at 1536 x 730 and 21 of 245 boss lines on a phone.
- New in `e2e/champion-tab.spec.ts`: no effect cut at any key size. On main it fails at eight of nine sizes.
- No guard in `docs/rules/eric.md` was edited. None removed.

## New lines

| File | Lines |
|---|---|
| `smudgy.ts` | You could use more yellow! / Don't move. The paint's wet! / One more splash of blue! |
| `gingerbread.ts` | Frosted, head to toe! / Brain freeze! / Chill! Here it comes! |
| `gardener-lines.ts` | Don't worry, it's only water. / You'll grow two inches after this. / Time to trim the hedges. |
| `moo.ts` | Big moonbeam, coming up! (MOO!) / Moo says hold still! (Moo! {moon}) / The moon picked you! (MOO!) |
| `tiger-lines.ts` | One balloon animal, coming up. / Bonk. That's part of the act. / Hold still for the big finish. |
| `bigboy.ts` | You my new toy! / Bonk bonk! Hee hee! / Me toss! You catch! |
| `alfil.ts` | Big feet. Nowhere to hide. / Tusks first, sorry later. / The ground shakes for you. |
| `sawyer.ts` | Hard hat recommended! / Mind the sawdust! / Cut along the line! |
| `lines.ts` (Gingerbread Man) | You're it! Now chase me! / Blink and I'm gone! / Too slow! Try again! |
| `lines.ts` (Little Snowman) | Duck! Here comes another! / Brr! That one had to sting! / Snow day! All over you! |
| `lines.ts` (Little Reindeer) | Watch out! Here I come! / Was that too hard? Sorry! / My hooves are so fast! |
| `santa-lines.ts` | I saved the heaviest for you. / Each gift has your name on it. / One more gift for you. |

## Shortened lines

| File | Was | Now |
|---|---|---|
| `clown.ts` | Boingo's big finale… | Boingo's finale… |
| `dash-lines.ts` | Bro moved like he's in flip-flops. | Bro moved in flip-flops. |
| `dungeon/holiday/abominable-snowman-lines.ts` | Check! I saw it first! | Check! Saw it first! |
| `dungeon/holiday/lines.ts` | I got there first! | I was first! |
| `grex.ts` | It's raining fire! | Raining fire! |
| `grex.ts` | My flame… fizzled… | Flame… fizzled… |
| `zebra-lines.ts` | Who's out there shaking the flour? | Who's shaking the flour? |
| `gardener-lines.ts` | Another fine harvest. | A fine harvest. |
| `power-tips.ts` | A crosshair means he's hunting that piece. Each | A crosshair: he's hunting that piece. Each |
| `godKing.ts` | Every charge is gone. Keep fighting. | Every charge is gone. Battle on. |
| `godKing.ts` | Hot ground! Step off before it flares up. | Hot ground! Step off before it flares. |
| `godKing.ts` | Mind the fire underfoot. Move on soon! | Mind the fire underfoot. Move soon! |
| `godKing.ts` | The ice breaks! Back into the fight. | The ice breaks! Back into battle. |
| `bunny-lines.ts` | He moved for us? That's fine. We'll go on from there. | He moved for us? That's fine. We'll go from there. |
| `bunny-lines.ts` | Hot, hot, hot! Hop off before it flares up. | Hot, hot, hot! Hop off before it flares. |
| `bunny-lines.ts` | Ouch. We can fix it. | Ow. We can fix it. |
| `bunny-lines.ts` | Pat the dough flat before it rises. | Squish the dough before it rises. |
| `bunny-lines.ts` | That tile is on fire! Please don't stay there long. | That tile is hot! Please don't stay long. |
| `bunny-lines.ts` | There's a fire under you. Hop along soon! | There's fire under you. Hop away! |
| `god-queen-lines.ts` | Hm. We can fix that. | We can fix that. |
| `god-queen-lines.ts` | I put off a royal banquet for this fight. | I left a royal banquet for this fight. |
| `god-queen-lines.ts` | It's shaken! Should I finish the job? | It's shaken! Should I finish it? |
| `god-queen-lines.ts` | The floor is hot! Leave before it flares. | The floor is hot! Go before it flares. |
| `god-queen-lines.ts` | Watch the fire down there. Don't stay! | Watch the fire there. Don't stay! |
| `god-queen-lines.ts` | We're behind. One charge could fix that. | We're behind. A charge could fix that. |
| `reina-lines.ts` | It's fine to be nervous. I was, on my first move. | It's OK to be nervous. I was, at first. |
| `reina-lines.ts` | There's fire under that piece. Move it soon! | Fire under that piece. Move it soon! |
| `storm-wizard-lines.ts` | There's fire under that piece. Move it soon! | Fire under that piece. Move it soon! |
| `ninja-lines.ts` | There is fire under that piece. Move it soon! | Fire is under that piece. Move it soon! |
| `ninja-lines.ts` | The ground burns there. Leave before it flares. | The ground burns. Go before it flares. |
| `ninja-lines.ts` | The ice is breaking. Return to the fight. | The ice breaks. Return to the fight. |
| `storm-wizard-lines.ts` | We're behind. A bolt might fix that. | We're behind. A bolt may fix that. |
| `godKing.ts` | He's aiming down our queen's file. Put a piece in front of her! | He's aiming down our queen's file. Put a piece in front! |
| `godKing.ts` | He's aiming down our rook's file. Put a piece in front of it! | He's aiming down our rook's file. Put a piece in front! |
| `bunny-lines.ts` | He's aiming down our queen's file. Put a piece in front of her! | He's aiming down our queen's file. Put a piece in front! |
| `bunny-lines.ts` | He's aiming down our rook's file. Put a piece in front of it! | He's aiming down our rook's file. Put a piece in front! |
| `ninja-lines.ts` | He is aiming down our queen's file. Put a piece in front of her! | He is aiming down our queen's file. Put a piece in front! |
| `ninja-lines.ts` | He is aiming down our rook's file. Put a piece in front of it! | He is aiming down our rook's file. Put a piece in front! |
| `reina-lines.ts` | He's aiming down our queen's file. Put a piece in front of her! | He's aiming down our queen's file. Put a piece in front! |
| `reina-lines.ts` | He's aiming down our rook's file. Put a piece in front of it! | He's aiming down our rook's file. Put a piece in front! |
| `storm-wizard-lines.ts` | He's aiming down our queen's file. Put a piece in front of her! | He's aiming down our queen's file. Put a piece in front! |
| `storm-wizard-lines.ts` | He's aiming down our rook's file. Put a piece in front of it! | He's aiming down our rook's file. Put a piece in front! |
