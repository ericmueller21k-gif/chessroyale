# The Weekly Cup countdown stops at seconds (Dec 7, 2026)

Eric, Dec 7: "I shouldn't have said milliseconds ... we don't need the milliseconds, just all the way through till seconds is fine on
the weekly cup window that pops up."

- The countdown is four tiles (Days, Hrs, Min, Sec), written into the page once a second, not every frame.
- Call made: the countdown is a plain once-a-second `setInterval`. The milliseconds tile, the frame loop and the reduced-motion branch are gone.
- Call made: the pop-up keeps its size (`.ev-ms` is four equal tiles), so nothing moves on the card.
