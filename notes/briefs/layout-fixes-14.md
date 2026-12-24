# Layout fixes 14 (Dec 24)

From the layout watch's walk of main at Eric's two sizes. Pictures on claude/layout-audit at e7caf784, `layout/found/`. Branch `claude/layout-fixes-14` from main.
**First, for each one:** read the code comment, `docs/decisions/`, `docs/history/` and `docs/rules/eric.md`. If Eric asked for it that way, it stays: say so and go on.

1. **106, a boss battle with others, every phone and the upright tablet** (`2026-12-24-raid-line-covers-you.png`). The champion's opening line lies over your own row (often
   rows 1 and 2) of the players' list for 6 to 7 s. Wanted: it never covers YOUR row, whatever your place is. Try in this order: smaller letters (never under 8 px) and a
   wider, one-row box over the tabs' line or the empty space under the list; beside or over him where nothing is; if nothing fits at a size, he keeps quiet there, as his
   save does in the tower (LastStand's `quiet`). Nothing on the page may move for it. Eric likes his champion talking, so quiet is the last choice, not the first. His later
   lines in the same battle follow the same rule.
2. **"Go to inventory" in the Welcome window, on a computer** (`2026-12-24-inventory-without-menu.png`): from home it opens Crates without the side menu and the friends column.
   It should open the shop's normal page, both columns there. From a match's result page it stays as it is, if that was made on purpose. Look for other buttons that open
   the shop or the locker from home the same way.
3. **107, the tower's clerk** (`2026-12-24-main-walk-small-ones.png`, all the rest too): his card opens over the words he's just saying. The words shouldn't be cut: they end as
   the card opens, or the card stands clear of them. The simplest that never shows half a bubble.
4. **108, Settings at 440 px:** the ">" of "Sign out everywhere" and "Download my data" stands alone on a second row. Keep it with the last word, or a slightly smaller font.
5. **109, the profile at 1886:** "Friends" alone on a second row. Three buttons in one row where the card is wide enough.
6. **110, Crates at 1886:** 13 boss tokens and the 14th alone. One row if they fit a bit smaller, else two rows of 7, on every size where one is left alone.
7. **The weekly's "+1,500 XP"** (claude/layout-fixes-13, #1765): 13 px everywhere now, beside 15 px for the "+300 XP" above it. Back to 15 px where it keeps 6 px or more on each
   side. Only once #1765 is in main.

Check every key size, 440 x 786, 1886 x 959 and 1536 x 730, light and dark; no other box may move. Add a focused check to an existing spec for 1, 2 and 6. Other languages come
soon: measure, don't count letters. Targeted lane. One before-and-after sheet on `stills/layout-fixes-14`, a decision note of about five lines, PR text in
`notes/pr-body-layout-fixes-14.md` on claude/director-notes (40 lines at most). Rules: `rules-common.md`, `wave2-common.md`.
