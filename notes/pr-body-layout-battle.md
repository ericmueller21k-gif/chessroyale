# The battle's layout fixes: the status line, his words, the boss bar, the tablet

**What players see**
- **The status line** is no longer cut on phones and small windows: fewer words, then 12 or 11 px. Your points and the reason stay longest; the crowd's move leaves first. At 390 px: "Best was Nf3 (+45.30)". A missed move: "Missed: a random pick (3 of 3)".
- **Raised sword, wand or staff:** it passes behind the clock on phones. His words stay in one place meanwhile, off a computer's Moves list.
- **A fallen champion's last words** cover neither the ⚡ he leaves you nor your pawn.
- **Upright tablet:** he and your pawn are up to twice as big, alone, in a raid and on two boards (each of the two boards goes from 440 to 408 px).
- **A tablet on its side:** every speech bubble's words are 8 px as drawn. They were 6.7. A tip that would reach the move list is in the subtitles' plain font at 11 px.
- **A short line in a phone's boss bar** stays on one row while it types. On a current Chrome it broke in two ("My sc / arf!"), then the box shrank.
- **Boss bars under 600 px wide:** Timber's pieces, Grex's shots and Dash's Tick stand at the bar's foot, clear of the move and the status.
- **Rage bar:** it stays, empty, after Chub & Chirp's and Smudgy's last ultimate. Their name and level no longer move.
- **Lists:** no average in a computer's raid list, no rating in a party's on the small phone.
- His words no longer jump left as the Last Stand's screen comes.

**Sheets:** `stills/` on `stills/layout-battle`: the final build at every key size and 1536 x 730, light and dark, is `13-*`; the tablet on its side before and after is `14-*`. Every line at four sizes: `status-lines.md`.

**Checks changed (old → new)**
- `carrots.test.ts` (twice), `smudgy.test.ts`, `boss-powers-lobby.test.ts`: the rage after the last ultimate is none → 0, and Smudgy's is paused.
- `two-boards.spec.ts` is #1658's, unchanged. Its figure sizes are held to the bigger ones on a tablet.

**Checks added:** `boss-dock` (the clock over the sword, the lines whole, your part first, the tablet's size, the words' size on a tablet on its side), `boss-side` (his words during a raise, last words), `timber` (Timber's and Dash's rows at five sizes), `hopper` (the bar stays), `carrots.test.ts` (every boss with a last ultimate keeps his bar).

**Tests:** typecheck passes. App, carrots, Smudgy and lobby unit tests: 4662 passed, 4 skipped. e2e on the merged code, phone and desktop: 254 passed, 32 skipped, none flaky (boss-dock, boss-side, boss-party, boss-speech, boss-bubble-header, two-boards, silly-fit, timber, hopper, dash, grex). `boss-bar-same` on phones: all 15 pass, 320 px included.

**With main:** merged with #1658 at 569c9c28b, which has main 750be6648 in it, so #1658 merges first. #1619's own way of fitting the lines is replaced by `DockWords.tsx`.

**Known, not fixed here**
- A raid in an 1100 px window has 142 px for the line, so many lines are still cut. That's finding 24, which needs its own PR. A 20-letter name in "Struck down:" still ends in "…".
- Timber in a raid at 1536 x 730: his last piece still lies over "Move 100" when the status is long.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuuLi5KofLDtFcTdwH
