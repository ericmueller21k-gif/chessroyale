# Layout fixes 2: the menus and the end pages (Opus, high)

Read first: `notes/briefs/rules-common.md` (branch claude/director-notes), CLAUDE.md, `docs/rules/eric.md`, `docs/rules/writing.md`, and the
layout audit: branch `claude/layout-audit`, `layout/AUDIT.md` (each finding's cause, a suggested fix and a picture in `layout/found/`).
Branch: `claude/layout-pages`, started from `claude/play-fixes-layout` (its PR #1620 merges first; if it changes, merge its new sha in).
Eric's words: "why make boxes bigger instead of just making text smaller?" Smaller or fewer words before bigger boxes. Nothing hidden,
nothing shifts. His worst fear is "an ugly AI slop fest", so every change is looked at in every key size plus 1536 x 730.

Do these, smallest fix that works, one commit each:
1. **19:** figures, scores and pieces drawn over the options window on the end pages.
2. **20:** no gear on the end pages from 900 to 1023 px wide.
3. **1:** a crate's own page painted over the side menu and the friends column. The Shop, Crates and Locker tabs stay as they are (Eric,
   Dec 13 and 14).
4. **2:** the sign-in page at 900 x 700: a way to sign in shows without scrolling.
5. **11:** the review board on the upright tablet: the 1 v 1 page's rule (Dec 13) for the boss battle's page too, and its cut line.
6. **12:** short names cut in a 1 v 1 on the small phone ("0/5" for "Placement 0/5").
7. **13, the names only:** longer names in the 50 v 50's list cut beside empty room (the label's half is in #1620).
8. **14:** the 1 v 1 queue's puzzle board very small beside empty room.
9. **15:** Squads' gear in the middle of the top edge at 900 x 700.
10. **16:** the 50 v 50 lobby's chat off the bottom on the tablet across.
11. "Turn on chat" stays bright over a dimmed shop window.
12. **18, find out why only:** make the window small right after Continue in the tower's lobby, and the climb never starts. If the fix is small,
    do it; if not, tell the director what it is.

Not yours: anything in `notes/briefs/layout-battle.md`; the shop's Champions tab and the locker (`claude/champion-shop`, PR #1605, is changing them).
If another branch already fixes one of these, leave it and say so. Targeted lane. Add a check to an existing spec for 1, 2 and 3; list every
check you change (old → new). Send the director: the sha, `notes/pr-body-layout-pages.md` (at most 40 lines) on claude/director-notes, and
`node scripts/key-sizes.mjs` sheets for each point on `stills/layout-pages`. No PR, no waiting on CI. The layout watch looks at it before it merges.
