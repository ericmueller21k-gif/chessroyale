# Coin purchase reveal + 30% best-value pack. Opus, high (a new popup with animation and timing, plus a money setting). Targeted lane.

Eric, Dec 13, after his first Stripe test buy landed with only the small line "6,000 coins added." in the Coins dialog:
"we need to have an animation, just like we have one when you get tickets ... I'd prefer a pop-up, same style and everything, and it
starts doing an add up, it starts making a pile of however many coins you got ... it should show your normal pile, and then it adds
next to it your little bit of bonus. It stacks your bonus coins. ... a coin falling sound or whatever we've used already in the end
game screen would work ... when it takes you back to the page ... The main thing is just making sure it's visible to the player."
And: "the bonus amount, 6,000 coins. I think it should be honestly like 30% extra."

Read first: notes/briefs/rules-common.md, CLAUDE.md, .claude/LESSONS.md, docs/rules/writing.md, docs/rules/eric.md, docs/areas/payments.md,
and the shop's area page. Run `node scripts/impact.mjs` on the files you plan to touch.

## 1. The reveal popup
- When a coin purchase is credited and the player is back on the site (the `/shop?paid=` return check in packages/app/src/payments.ts and
  screens/Coins.tsx, where "N coins added." shows today), a popup opens in the same style as the existing ticket reward reveal (find it:
  the tickets that fly after a won tower floor, Results / TowerResult; reuse its look, panel and timing where you can: "Simple beats flashy").
- Inside: a count-up of the coins, while a pile of coin sprites grows (the existing coin art, `Coin`). First the pack's normal pile, then a
  second, smaller pile stacks up **next to it**, labeled as the bonus. The two must add to what was credited, and the bonus must match the +%
  badge the pack card shows (read how the badge is computed; the base is what the pack would give at the 200-pack's rate). A pack with no
  bonus (the 200) shows one pile only.
- The coin sound the end-game screen already uses (find it; no new sound files). Respect the sound setting.
- A close/OK button; it also closes on tap outside and Escape like the other dialogs. Plays once per purchase (a reload of `/shop?paid=`
  must not replay it for a purchase already shown).
- A big pile is drawn as a capped number of sprites (it's a picture of a pile, not one sprite per coin). Keep it light on a phone.
- Nothing shifts: the popup's box keeps one size from the first frame to the last.

## 2. The best-value pack: about 30% extra (Eric's ask)
- `PAYMENTS.packs` in packages/core/src/settings.ts: the $49.99 pack goes from 6,000 coins to the number whose badge reads **+30%** under
  the cards' own math (about 6,530 by my estimate; pick a tidy number that shows +30%, e.g. 6,550, and say which). Keep its `id` unless
  something proves it must change (stored purchases keep their own coins and cents). Update every place that names 6,000 (handbook, docs,
  tests that pin it); list each changed check old -> new. No other pack changes.
- Record the call in a short decision note (docs/decisions/2026-12-13-coin-reveal-and-best-value.md, about five lines).

## Checks
Typecheck, the unit tests of packages you touched, the shop/coins e2e spec(s) and one focused check added to an existing spec (the popup
appears after a credited return, shows base + bonus that add up, and doesn't replay on reload). The key-size sheet of the popup mid-pile
and finished (`node scripts/key-sizes.mjs`), on branch stills/coin-reveal, plus a short GIF of the whole animation on a phone for Eric.
Frame budget only if you change the frame loop (you shouldn't).

Branch `claude/coin-reveal` from main. Push work in progress at each real step. Write the PR body to notes/pr-body-coin-reveal.md on
claude/director-notes (what changed, what players see, changed checks old -> new, the specs run). Report to the director
(session_01JuCWRsjucXVmvWfxQAC7Dn) by send_message with the head sha. Commit messages end only with your Claude-Session line. American English.
