# The battle's layout fixes: the status line, his words, the boss bar, the tablet

**What players see**
- **The status line** is no longer cut on phones and small windows: fewer words, then 12 or 11 px. Your points and the reason stay longest; the crowd's move leaves first. At 390 px: "Best was Nf3 (+45.30)". A missed move: "Missed: a random pick (3 of 3)".
- **Raised sword, wand or staff:** it passes behind the clock on phones. His words stay in one place meanwhile, off a computer's Moves list.
- **A fallen champion's last words** cover neither the ⚡ he leaves you nor your pawn.
- **Upright tablet:** he and your pawn are up to twice as big, alone and in a raid.
- **Boss bars under 600 px wide:** Timber's pieces, Grex's shots and Dash's Tick stand at the bar's foot, clear of the move and the status.
- **Rage bar:** it stays, empty, after Chub & Chirp's and Smudgy's last ultimate. Their name and level no longer move.
- **Two boards:** "left" and "right" side by side, "top" and "bottom" stacked. **Lists:** no average in a computer's raid list, no rating in a party's on the small phone.
- His words no longer jump left as the Last Stand's screen comes.

**Sheets:** `stills/` on `stills/layout-battle`. Every line at four sizes: `status-lines.md`.

**Checks changed (old → new)**
- `carrots.test.ts` (twice), `smudgy.test.ts`, `boss-powers-lobby.test.ts`: the rage after the last ultimate is none → 0, and Smudgy's is paused.

**Checks added:** `boss-dock` (the clock over the sword, the lines whole, your part first, the tablet's size), `boss-side` (his words during a raise, last words), `two-boards`, `timber` (Timber's and Dash's rows at five sizes), `hopper` (the bar stays), `carrots.test.ts` (every boss with a last ultimate keeps his bar).

**Tests:** typecheck passes. App, carrots and Smudgy unit tests: 4462 passed, 8 skipped. The rules and lobby tests and the touched e2e checks pass. Five checks added in the second part were run on the older build and failed there, as they should.

**With main:** `claude/chub-bar` is merged in. #1619's own way of fitting the lines is replaced by `DockWords.tsx`, with its names and pronouns. Main has moved since, so this branch still needs one merge.

**Known, not fixed here**
- `boss-bar-same.spec.ts` on phones: the 320 px check of the level's and rage's place fails with `claude/chub-bar` alone (3.5 px apart, 1 allowed). "Every line's rows" fails here on plain main too.
- A raid in an 1100 px window has 142 px for the line, so many lines are still cut. That's finding 24, which needs its own PR. A 20-letter name in "Struck down:" still ends in "…".
- Timber in a raid at 1536 x 730: his last piece still lies over "Move 100" when the status is long.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRuuLi5KofLDtFcTdwH
