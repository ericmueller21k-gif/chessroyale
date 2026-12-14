# The Weekly Cup page on a computer: mockup stills (Dec 14)

Branch `claude/cup-page-computer` has the code, built for real in `EventsUI.tsx` and `events.css`. Nothing changes on the server, in the
protocol or in the settings.

- `sheet-<state>-<theme>.png` shows every key size for one state. The states are `before` (before sign-up), `signed` (signed up),
  `running` (round 3 of 7, you playing) and `done` (the podium, prizes paid).
- `full-<state>-<theme>.png` is one full computer still per state at 1920 × 1080, in dark and light.
- `before/sheet-<state>-dark.png` is today's page, before this change.

The event data in the stills is made up: names, ranks and results. The countdown counts to the real next Saturday.

## What changed

- **Computer (900 px window, 1024 tablet across, 1366 laptop, 1920 desktop):** the page fits on one screen with no page scroll, and only
  the lists scroll. It has three columns, left to right:
  - **The cup.** It shows the trophy, the name, the start in your time, and the pop-up's countdown tiles grown big (digits about 40 px on
    a laptop, where the column is narrow, and 96 px on a 1920 screen; today's page has 38 px). Sign-up is under them. Under the cup is the lists' box: who's in before the start, or the
    standings, plus the round's games.
  - **The prizes.** Each place has a pile of the game's coins, and the piles shrink from 1st to 8th. 1st also has the secret chest. At the
    end each pile shows the winner and Paid.
  - **The rules.** They sit in a tall column against the chat, with the link to the full rules at its foot.
- **Every state keeps every box in its size and place.** The cup's box is the same height whether it shows the countdown, the live round
  or the podium. Before the start the Games tab is greyed ("From round 1"). Places past the paid ones are greyed once it starts, and at the
  end too. The prizes and the rules stay on screen while it runs, which they didn't before.
- **Phone (360, 390, 430) and the upright tablet:** I looked at today's page first (`before/`). Nothing was clipped or overlapping, and
  nothing scrolled by accident, since the page's own box scrolls as designed. So the phone is unchanged, and its sheets match `before/`.

## Open questions for Eric

1. **How big should the piles get?** They grow with a tall window (coins 18 px, then 26 px, then 30 px from 1500 × 1000). Do you want
   them bigger, so 1st fills its box?
2. **Coins or cash?** I drew the piles with the game's own coin, as the brief allowed. Would you rather have paper bills, or a mix of
   bills and coins?
3. **The rules column on a short window** (900 × 700, 1366 × 768) is too short for all nine rules, so its list scrolls on its own. Is
   that OK, or should the text shrink until it fits?
4. **Standings and games.** From 1700 px they sit side by side. Below that they're two tabs, because a laptop's cup column is about 350 px
   wide. Side by side, a long name in the standings gets cut ("Yo… YOU", "RookieM…") to leave room for the seven round results. Is that
   OK, or should the results shrink?
5. **The page's title.** On a computer the cup shows "Weekly Cup", so the header row keeps only the back button. Is that OK?
6. **The countdown on a laptop.** On a laptop the cup column is about 330 px wide, which holds the digits to about 40 px. To make them
   bigger there, the prizes and rules columns would have to get narrower. Do you want that?
7. **Tablet across (1024 × 768)** draws a little wider than the window and zooms out (black bands in the sheet). The page did that
   before too, so it isn't this change.
