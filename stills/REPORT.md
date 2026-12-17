# Playtest: Crowd, 50 v 50 (Dec 17, 2026)

A helper's playtest for Eric's ask of Dec 17: play the game and look for anything wrong, above all across screen sizes. No code was
changed. Played on `main` at `7053bfc`, on the local server the e2e uses (`wrangler dev` with the test switches, started by Playwright).

## What was played

- **24 play-throughs and 3 check runs**, all through real taps and clicks in Chromium (818 stills, each with a layout probe).
  - **16 online** (Solo queue, bots fill at 8 s): every key size, light and dark. Home, the queue and its chat, the three pre-game votes,
    three moves at the real pace (play, the other team's turn, the reveal), the gear's list, chat, Resign and its confirm, the end page,
    "Your game, move by move", back home. About 2 minutes each.
  - **8 whole matches with bots**, one per key size (four light, four dark), at the quick test pace with a cut every move
    (`?pace=quick&rounds=2&limit=14`): votes, 14 moves, four cuts, the mid-game votes, the 1 v 1, the end page with the podium.
    Mid-match each computer window was dragged to the other two sizes and back, each tablet was turned and turned back, and each phone
    was turned on its side. About 5 minutes each.
  - **3 check runs** (laptop, phone, small phone) to measure findings 1, 4, 5, 6 and 14.
- I looked at the stills as sheets: every step at every key size in at least one theme (about 150 of the 818 stills, both themes
  for the phones, the tablet and the laptop's cut and end pages). The rest were covered by the probe each still ran (page spill,
  scrolling boxes, anything past the screen edge, tap targets under 40 px, text under 11 px, clipped text), a sampler of every box's
  place every 300 ms, and a frame-gap meter.
- **Not covered:** a whole match at the real pace (the whole matches were at the quick pace), a ranked end page, Party, typed chat.
  Frame gaps were measured with three browsers sharing four cores, so only the absence of trouble is reliable.

## Findings, worst first

| # | Sizes | Screen | What's wrong | What it should be | Cause | Stills |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | All (measured at 1366, 390, 360) | End page, chat | Tapping the chat's ⋯ shrinks the chat from 205 px to 45 px and shows its options in a strip 14 px tall that holds 146 to 162 px. Nothing can be read or tapped, and everything below jumps up 160 px. | The options show whole in the chat's box, and the box keeps its size. | `styles.css:16624-16635`: a page's chat is `flex: none` and only `.qfeed-wrap` has a height (132 px). `.qoptions` takes the feed's place with no height of its own. | `01-end-chat-options-*` |
| 2 | 1366, 1920, tablet across | Queue | In the small profile card, "View profile ›" is drawn over "50 v 50 · Unranked". The chat's line "Everyone here · teams come with the match" is cut too. | Both readable, or no "View profile" on the small card. | `styles.css:12182` puts `.fd-hero-profile` at the card's bottom right, out of the flow. The queue's small card (`styles.css:15897-15924`) leaves no room for it. | `02-queue-profile-card-overlap-*` |
| 3 | 900 × 700 | Match | The right column is 280 px for the scoreboard and chat side by side, 137 px each. Names read "Playt…", "Epau…". Two or three rows show. Chat lines read "Castling… Hi …". "Send" touches the edge. While you pick, 230 px between the status box and the scoreboard is empty. | A column that can be read: one box at a time, or the empty space given to the scoreboard. | The `.under-board` split at this width. Not traced further. | `03-small-window-900-*` |
| 4 | All | End page after an early resign | "No moves judged this game." sits directly over a "Best move" board with a score. "Your game, move by move" then says "One brilliant move: 3. e4". | One story: either the moves were judged or the board and line aren't shown. | `screens/Results.tsx:345`: the line shows when no stage average exists, whether or not `best` does. | `04-no-moves-judged-*` |
| 5 | 900 and up, tablet | End page | The Best move and Worst move boards are 530 px each at 1366 (175 px on a phone) and fill the width, so the page scrolls 620 px or more. With only a Best move, the one board sits at the left under a centered column (at 768 too). | Boards near the phone's size, centered, one or two. | `styles.css:1147`: `.best-worst` is two `1fr` columns at 100% width, with no cap on a computer. | `05-end-*` |
| 6 | 360, 390, 900 × 700 | Queue | Opening the quick lines grows the chat box from 183 to 312 px at 390 × 844. The page becomes 129 px taller than the screen and the emoji row is cut by the bottom edge. At 360 × 640 the queue already scrolls 43 px before anything is opened, and "Keep me in the queue" reads "Keep me in the que…". At 900 × 700 the open lines push the page 257 px past the screen. | The queue fits each key size, and the quick lines open inside the chat's box. | Not traced. 430 × 932 and the computers at 1366 and up are fine. | `06-queue-*` |
| 7 | 768 × 1024 | Match | The board is 694 px, so the scoreboard shows two rows and an open chat shows 65 px of lines with the first one cut under its header. All text is phone-sized. | A smaller board, or a layout that gives the scoreboard and chat real room. | Not traced. | `07-tablet-768-*` |
| 8 | All | End page | "No coins: resigned before move 10." is 8 px pixel text in a 340 × 80 box. In dark it is dimmer still. | Text of 11 px or more. | `end-screen.css:425-431` (`font-size: 8px`). | `08-no-coins-line-8px-phone-390.png` |
| 9 | 900 × 700 | Home against the match | Home has the phone's top bar and no side menu. The match and the end page at the same size have the "HC" icon rail. | The same frame on every screen of one size. | The match's computer layout starts at 900 px (`styles.css:1162`); home's frame starts at 1024. | `09-900-home-no-menu-match-has-rail.png` |
| 10 | 900, 1366, 1920 | Match, scoreboard | Names are cut to about seven letters ("Blunder…", "Prophyl…") at 1366 and still at 1920, where the screen has room to spare. | Whole names where the window is wide. | The name column is about 70 px beside PTS, AVG, ELO and BANK. | `10-scoreboard-names-cut-*` |
| 11 | 1920 (and 1366) | Votes and the reveal | Beside a 984 px board, the three vote cards are 95 px wide with small text on five lines, and the reveal's name tags are 9 px text on 123 px squares. On phones the tags cut names to five letters ("Arabi…"). | Cards and tags sized with the board. | The tags are 9 px at every size (the probe's `tiny` list). The cut page is the same story at 1920: a 280 px grid of pawns in a 1,560 px space, with the players who went out named in 9 px chips at the foot. | `11-*` |
| 12 | 390 | End page, podium | A long third-place name ("King's Indian Kip") is cut mid-letter at the screen's edge with no "…". | The name whole, or cut with "…". | `.pod-name` (`styles.css:32337`). | `12-podium-name-cut-phone-390-left.png` (left panel) |
| 13 | Phones | Queue, match, end page | Tap targets under 40 px: quick chat, emoji and Send 30 × 30; power-ups 26 to 29 px; the tabs Black, White, All and Chat 28 px tall; TEAM and ALL 22 px tall; chat's ⋯ 44 × 26; the gear 36 × 36. | 44 px where a finger taps. | Sizes from the probe at 390 × 844. | `13-small-tap-targets-phone-390-match.png` |
| 14 | 360, 390 | End page | The headline ends 4 to 5 px from the gear's button ("You resigned"). It doesn't overlap, but a longer headline would. | A clear gap. | Measured: text ends at 298, the gear starts at 302 (360 wide). | `14-end-title-beside-gear-small-phone-360.png` |
| 15 | Phones | Match, top bar | The "Move N" block is 65, 67 or 73 px wide as its numbers change, so "P1/50" beside it moves a few pixels. | One width. | `.hud-stage`, from the sampler. | none |
| 16 | 1366 | First vote | One frame gap of about 0.3 s as the first vote opens, in both laptop runs. Three browsers were running, so this needs a measurement alone before anyone acts on it. | No hitch. | Not traced. | none |

## What held up

- **Resizing mid-match is right.** A window dragged 900 → 1366 → 1920 → 900, and a tablet turned and turned back, came back to exactly
  the same layout (`20-ok-*`). A phone on its side shows "Turn your phone upright to play".
- **The board never moved** within a size through play, the other team's turn, scoring and the reveal, at any of the eight sizes.
- **No page errors and no console errors**, apart from the local engine server's 503, which is off in tests.
- No sideways scroll in 817 of 818 stills (one cut page at 360 px was 1 px wide of the screen). Light and dark showed the same layouts
  in every pair I compared; dark had no unreadable text beyond finding 8.
- The sideways tablet's black bars are Eric's own design (Dec 13), so they are not a finding.

## Replaying it

`script/zz-playtest.spec.ts` and `script/zz-playtest2.spec.ts` are the scripts (copy into `e2e/`, never commit them there):
`E2E_PORT=<port> PT_OUT=<folder> npx playwright test e2e/zz-playtest.spec.ts --project phone --workers 3 --trace off`.
`PT_ONLY`, `PT_ONLINE_ONLY` and `PT_BOTS_ONLY` take a pattern of `<size>-<theme>`.
