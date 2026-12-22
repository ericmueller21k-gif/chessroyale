# Layout fixes 1: the battle screens (Opus, high)

Read first: `notes/briefs/rules-common.md` (branch claude/director-notes), CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, and the
layout audit: branch `claude/layout-audit`, `layout/AUDIT.md` (each finding's cause, a suggested fix and a picture in `layout/found/`).
Branch: `claude/layout-battle`, started from `claude/small-window` (its PR #1626 merges first; if it changes, merge its new sha in).
Eric's words: "why make boxes bigger instead of just making text smaller?" Smaller or fewer words before bigger boxes. Nothing hidden,
nothing shifts. His worst fear is "an ugly AI slop fest", so every change is looked at in every key size plus 1536 x 730.

Do these, smallest fix that works, one commit each:
1. **Finding 7, every champion's:** on phones the raised sword (wand, staff) covers the clock's first digits during Play move and Strike. Draw
   the line with the clock over the figure, so the sword passes behind it. No champion's pose changes. He stays in front of the Moves box and
   the chat (Eric, Dec 8). Check the God King and the Ninja, and in a solo battle, a raid, a tower party and two boards.
2. **The status line cut on phones and at 900 x 700:** "He takes the blow! · a3 is tak…", "He has fallen · He leaves y…", "He strikes the boss!
   Clock stop…", "10:00 on your clock · Freestyle · No added ti…", and finding 21 ("3.8 not counted · opening · Crowd p…"). Keep the part that
   matters whole: fewer words first, then smaller text (never under 11 px). Go through every line this place can show, with the longest
   champion's name, and list them in the PR.
3. **Two boards:** `two-boards-lines.ts` says "top" and "bottom", from when the boards were stacked on every screen. Beside each other they
   are "left" and "right". Follow what the screen shows, also when the window is resized. "Your move on the bottom bo…" is cut at 360 px too.
4. **Finding 24:** the three columns start where the board is as big as it is just below them (about 1320 px in a raid or a party, 1280 alone);
   under that, the narrower layout. Every place that asks for 1100 px changes together: one name for the width, in one place.
   This one is the biggest: do it last, and say so if it should be its own PR.
5. **Findings 22 and 23:** the raid's list leaves out the average, as the phone's does; a party's list on the small phone leaves out the rating.
6. **Finding 6:** the Last Stand's short line jumping left on the big phone.
7. **Finding 8, pictures only:** on the upright tablet the God King and the pawn are smaller than on a phone. Try them bigger (the same size
   against each other, the bosses too) and send the director a before and after. Don't push it.

Not yours: anything in `notes/briefs/layout-pages.md`, Chub & Chirp's bar (`claude/chub-bar`), the champions' art and effects.
Targeted lane. Add a check to an existing spec for 1, 3 and 4; don't change a test only to fit your change without listing it (old → new).
Send the director: the sha, `notes/pr-body-layout-battle.md` (at most 40 lines) on claude/director-notes, and `node scripts/key-sizes.mjs`
sheets for each point on `stills/layout-battle`. No PR, no waiting on CI. The layout watch looks at it before it merges.
