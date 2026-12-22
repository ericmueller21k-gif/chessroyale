# The battle's layout fixes: the status line, his words, the boss bar, the tablet

**What players see**
- **The status line** is no longer cut on phones and small windows: fewer words, then 12 or 11 px. Your points and the reason stay longest; the crowd's move leaves first. At 390 px: "Best was Nf3 (+45.30)". A missed move: "Missed: a random pick (3 of 3)".
- **The Last Stand's lines** keep the move and the percentages everywhere, alone and on two boards: "Nbxd7+ · Chances 53→50%" ("Nbxd7+ · 53→50%" on the small phone), "Loses the game", "a3 taken back". A phone's two boards show both lines.
- **Two boards at 900 x 700:** "Move 1" is under the moves left, clear of the name, and "Tap the board she plays on." is "Tap a board." where it's long.
- **Raised sword, wand or staff:** it passes behind the clock on phones. His words stay in one place meanwhile, off a computer's Moves list.
- **A fallen champion's last words** cover neither the ⚡ he leaves you nor your pawn.
- **Upright tablet:** he and your pawn are up to twice as big, alone, in a raid and on two boards (each of the two boards goes from 440 to 408 px).
- **A tablet on its side:** every speech bubble's words are 8 px as drawn. They were 6.7. A tip that would reach the move list is in the subtitles' plain font at 11 px.
- **A short line in a phone's boss bar** stays on one row while it types. On a current Chrome it broke in two ("My sc / arf!"), then the box shrank.
- **Boss bars under 600 px wide:** Timber's pieces, Grex's shots and Dash's Tick stand at the bar's foot, clear of the move and the status.
- **Rage bar:** it stays, empty, after Chub & Chirp's and Smudgy's last ultimate. Their name and level no longer move.
- **Lists:** no average in a computer's raid list, no rating in a party's on the small phone.
- His words no longer jump left as the Last Stand's screen comes.

**Sheets:** `stills/` on `stills/layout-battle`: the final build at every key size and 1536 x 730, light and dark, is `13-*`; the tablet on its side before and after is `14-*`; the Last Stand is `15-*`. Every line at four sizes: `status-lines.md`.

**Checks changed (old → new)**
- `carrots.test.ts` (twice), `smudgy.test.ts`, `boss-powers-lobby.test.ts`: the rage after the last ultimate is none → 0, and Smudgy's is paused.
- `two-boards.spec.ts`, #1665's `standLinesCut`: its own classes on a copy of the box → the dock's real fitting, with more lines, at every size on both screens (it skipped a phone's two boards). New there: what "Move 1" lies over.

**Checks added:** `boss-dock` (the clock over the sword, the lines whole, your part first, the tablet's size, the words' size on a tablet on its side), `boss-side` (his words during a raise, last words), `timber` (Timber's and Dash's rows at five sizes), `hopper` (the bar stays), `carrots.test.ts` (every boss with a last ultimate keeps his bar).

**Tests:** typecheck passes. App, carrots, Smudgy and lobby unit tests: 4785 passed, 4 skipped.
- On the final commit: two-boards and boss-dock's line and sword checks, 25 e2e passed, none failed.
- One merge earlier (38c5ebf63): boss-dock, two-boards, boss-side, boss-bar-same, formats, silly-fit and boss-speech, 226 passed, none failed. Before that, boss-party, boss-bubble-header, timber, hopper, dash and grex passed on the merge with #1658.

**With main:** merged at 73014e090 (#1665 is in it). `DockWords.tsx` replaces #1619's and #1665's own ways of fitting the lines.

**Known, not fixed here**
- A raid in an 1100 px window has 142 px for the line, so many lines are still cut. That's finding 24, which needs its own PR. A 20-letter name in "Struck down:" still ends in "…".
- Timber in a raid at 1536 x 730: his last piece still lies over "Move 100" when the status is long.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuuLi5KofLDtFcTdwH
