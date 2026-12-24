# Layout fixes 15: the Battle Tower with friends (Dec 24)

From the layout watch's climb with three real players. Causes and code places: `layout/AUDIT.md` on claude/layout-audit at a0504c798 ("The causes"). Pictures: `layout/found/` there.
Branch `claude/layout-fixes-15` from main. **First, for each one:** read the code comment, `docs/decisions/`, `docs/history/` and `docs/rules/eric.md`. If Eric asked for it
that way, it stays: say so and go on.

1. **111, the worst** (`2026-12-24-tower-party-lobby-flash.png`): before every party floor, everyone sees the invite page for 0.4 to 0.75 s ("Lobby RCKCS", a code, "Start with 3
   players"). Eric: "Never have random shit flashing between screens." The floor's room goes straight into the battle, as a climb alone does. If the server is slow, the
   room (or the battle's own first picture) stays up; never a blank page, never the invite page. Somebody who reloads or comes back at that moment too. Prove it frame by
   frame, three players, phone and computer, on a slowed connection as well.
2. **112** (`2026-12-24-players-list-rating-and-bubble.png`, left): in the phone's players' list the best rating's flame pushes it against the next number: "1942" and "0" read
   "19420", in every battle with others or bots from about the 4th move. At least 4 px between the two in every row, the longest name and numbers included, and the numbers stay
   lined up with the other rows. Smaller text rather than a wider list.
3. **113** (`2026-12-24-tower-party-small-ones.png`, top): after a party's floor on the computer, "Back to the tower", the only way on, is cut in half by the window's bottom, under
   an empty chat. A raid's buttons were moved above its chat on Dec 22 for the same reason (`overChat` in Results.tsx): the same for the tower.
4. **114**, the same page: it tells three real players "Unranked: fewer than 2 real players, so your ranking didn't change." Tower floors never count for ranking, so the line
   doesn't belong there at all.
5. **115** (same picture, bottom left): a chat message in a match may have 200 letters and shows one row, with empty room above it and no way to read the rest. Let it wrap where the
   feed scrolls (match, result page, lobby). The feed's box keeps its size, the newest line stays in view, a very long word breaks, and the small popups over the board stay as they are.
   Check first whether one row was asked for: `git log -S` on `.qline-text`, and `docs/history/`.
6. **116** (bottom right): the clerk's four seats cut names from about 10 letters, and on the phone's board a long name breaks inside a word ("Maximilia / n Wolfe"). Smaller letters
   first (11 px at least for normal text, 8 px for the pixel font); break only between words; dots only for a name that still can't fit.
7. **118:** the tower shop's title "Shop" stands 3 to 4 px higher than the back button and the purse beside it. Line them up.

Another helper (claude/layout-fixes-14) is changing where the champion's words go over the players' list: leave that to them, and expect to merge main once they're in.
Check every key size, 440 x 786, 1886 x 959 and 1536 x 730, light and dark; no other box may move. One focused check each for 1, 2, 3 and 5, in existing specs. Other
languages come soon: measure, don't count letters; new words go in the language files once #1764 is in main. If 1 needs a change to the protocol or the server's timing, stop and
tell me first. Targeted lane. One before-and-after sheet on `stills/layout-fixes-15`, a decision note of about five lines, PR text in `notes/pr-body-layout-fixes-15.md` on
claude/director-notes (40 lines at most). Rules: `rules-common.md`, `wave2-common.md`.
