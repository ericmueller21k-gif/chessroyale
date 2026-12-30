# Screen containers: what each screen holds, and where (Dec 11, 2026)

Eric (Dec 4): the containers on a screen "should not be moving just because the game progresses, or because we press" something; the
exceptions are things the player expands. Standing rule: `docs/rules/eric.md`, "Nothing hidden, nothing shifts". This page is the map:
each screen's containers per size class, measured at the key sizes (`scripts/key-sizes.mjs`). Phone is 360 to 430 px wide, tablet
768 × 1024 (touch), computer 900 px and wider (with a mouse from 1100 px: the framed layout with the side menu). Boxes are x, y, w × h
in CSS px at 390 × 844 (phone), 768 × 1024 (tablet) and 1366 × 768 (laptop).

## Any other window

A computer window that isn't near a real size (`FIT_WINDOWS`, settings.ts) loads the game in a frame of exactly the real size that fills it
best, scaled as one piece, blank around it (`packages/app/src/fit/`: `page.ts` which windows, `fit-size.ts` which size, `open.ts` the frame).
Decided as the page opens; a resize then fits the frame again. The page keeps the address, the history and the focus: code that leaves or
reloads the page uses `pageLocation()`, never `location`. In the frame the board steps as on a plain screen
(`boardRatio()`, `.in-fit`), so its picture is exactly the real size's. The e2e's build frames only where a test asks. `FIT_WINDOWS.on` false turns the
fitting off, and a tab whose browser refuses the frame opens without it (`NO_FIT_KEY`). A script that opens another size (Playwright's own
is 1280 x 720) gets the frame on a deploy build: use a real size, or a build with `FIT_ASKED=1`. Tests: `e2e/fit.spec.ts`, `test/fit-size.test.ts`.

## Home and the queue

| Container | Phone | Tablet | Computer |
| --- | --- | --- | --- |
| Hero (your pawn, name, Profile) | top, full width (18, 90, 354 × 239) | top, centered column (537 wide) | left column (256, 24, 462 × 716) |
| Ranked row (50 v 50 · 1 v 1 · Squads) | under the hero | under the hero | right column, under the live window |
| Mode panel (greyed until a mode is picked) | under the row, 54 tall | same | same, 320 wide |
| PLAY and its hint | 118 tall | 121 tall | 95 tall |
| Chess Town card, the three small cards | the rest, to the foot | same | same |
| Queue: header, count ("N / 100"), bar, seats, Exit row, chat | one column, top to bottom | one 537 px column | seats and count in the middle, the chat in a left column |

## 50 v 50 (Crowd), alone with bots or online

| Container | Phone and tablet | Computer |
| --- | --- | --- |
| Top line (title, gear) | 36 tall | the right column's top |
| Opening name line and the board (its clock pill at the top right) | under the top line, full width | the middle column |
| Vote cards (before the game), then the status box (`.play-footer`: waiting banner, your poll) | under the board | right column, under the status |
| Scoreboard and chat in one box (`.under-board`: Black · White · All · Chat, the fold arrow at the right) | the rest of the screen | the scoreboard is the left column; chat in the right column |

## Boss alone, a boss raid, and a Battle Tower floor

| Container | Phone and tablet | Computer |
| --- | --- | --- |
| Top line | 36 tall | the gear and tools to the right of the boss bar |
| Boss bar (figure, name, level, meters; a floor of several: the split bar) | 99 tall, under the top line | over the board (61 tall alone, 89 in the tower) |
| Board | under the bar | the middle |
| Boss dock (the God King, your pawn, the status line, the move arrows) | under the board, to the foot | a 34 px line under the board |
| Move list and players (`.mv-side`) | inside the dock | right column |
| A raid's or a tower party's scoreboard and chat (`.under-board`) | under the dock | from 1100 px as in the 50 v 50; under 1100 px a row of their own under the board and the Moves box, as wide as each (Dec 22); a solo raid's lone scoreboard so only under 1024 px, from there under the Moves box |

## Squads

| Container | Phone and tablet | Computer |
| --- | --- | --- |
| Top line, the squads strip (each squad's chip and clock), the mini boards | stacked at the top (36, 29, 54 tall) | the right column's top; at 900 to 1099 px the strip over the panel; from 1100 the strip under the tiny boards, and where the window is the height plus 684 px wide the standings' column in its place |
| Status row (the board's number at the left, the words centered, the watchers at the right) | over the board, 20 tall | over the board, 40 tall |
| Board, then the clock line (move arrows, both squads' clocks, the free pill) | the middle | the middle |
| Panel (your duty card, the rules line, the turn order in Relay) | under the clock line | right column |

## 1 v 1 (Duel), and watching one

| Container | Phone and tablet | Computer with a mouse |
| --- | --- | --- |
| Top line ("1 v 1", the time control, the gear) | 36 tall | none: the mode in the top strip |
| Their strip, the board, your strip | the middle | the left; the board between the strips |
| Footer (the status line; Offer a draw greyed until play, or the offer's answer) | 65 tall from the vote to the end | in the side panel, under the chat |
| Chat | the rest, to the foot | the side panel |

Watching a match (out of a 50 v 50, Squads' other boards, a town 1 v 1) uses the same screen with your parts greyed or gone; the
sweep covered it through the 50 v 50's watching phase and Squads' "Watching Board N".

## The audit (Dec 11): what moves on its own

Every screen above was played a few moves on at every key size, each box sampled every 100 ms (a throwaway sweep; #1240's way of
measuring). Lists that fill (the move list, a chat feed, the scoreboard's rows sliding as ranks change), words changing inside a box
that keeps its size, and anything the player opens are not findings.

Fixed in #1366: the 1 v 1 phone footer (its status line went blank under the Timer and Offer a draw came only at play, so the chat
jumped 46 px); the queue's "/ 100" sliding as the count grew; the 50 v 50 standings' ✓ pushing a finished player's name 15 px right;
the Squads board number moving with the status words beside it (up to 89 px); Chat's unread count pushing the fold arrow 20 px.

Fixed after (Dec 11, `docs/decisions/2026-12-11-shift-audit-2.md`): Squads' strip at 900 to 1099 px now sits over the panel (it jumped
94 px); the 50 v 50 clock pill keeps the seconds' place with a "–" (it grew 32 px); the 1 v 1 chip is one width and the mode line
at least "1 v 1 · Classic chess"; Squads' row clocks keep the ▼▼ room (11 px); the dock's boss face and the level arrow ↑↓ no
longer change the line (3 px) or the name column (5 px). Nothing from the audit is open.

## End screens, the tower between floors, the shop, profile, settings and sign-in (audit 3, Dec 12)

End screens (`components/EndScreen.tsx`; every mode's): a phone or tablet stacks the headline, the earned number's one spot (RP then XP on a ranked page), the figures, the plate (mockup B on every end page since Dec 13, [2026-12-13-end-b-everywhere.md](../decisions/2026-12-13-end-b-everywhere.md): a rank's emblem and bar over the level's row, or the level's row alone), coins, quests and the buttons over the game's review; a computer puts that column beside the board (the 1 v 1's in its side panel: since Dec 13 its RP and XP share one spot, the two bars sit
together under it, and its chat opens in a window from "Open chat" under Home; the column is at least 320 px wide, 280 where the side menu shows its labels, Nov 25's rule). `end-screen.css` is imported in `main.tsx` after styles.css (home's rank row is drawn from it), never by `EndScreen.tsx`. The Battle Tower's clerk card, floor room, keys and lives sit over the 3D. The shop, its Crates and Inventory tabs and a crate's opening, Settings, Profile and sign-in (its box as tall as its tallest view) are one column on a phone and centered on a computer.

The sweep of audit 3 (every key size, 100 ms, as each screen did its thing: counters, coins, quests and ranks filling in; tabs; a crate opened; a floor won and back in its room; sign-in's views) found no container moving on its own. Not findings: the XP slot's width following its words in its centered column, the profile's coin line re-centering its number, the tower room's keys sized while the black fade still covers them.
