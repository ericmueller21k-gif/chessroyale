# The shop's background stays in its column on a computer (Dec 13, 2026)

Eric (Dec 13, screenshots on a computer): opening Shop & crates from Chess Town, "it's supposed to keep the left and right, like the town chat and
the left thing. They just disappeared." Cause: the shop's full-window background layer (`position: fixed`, `z-index: -1`) painted over the side
menu and the right column once the shop opened inside the town's middle column (a stacking context at z 55).

Call made: on a computer (the desktop layout, 1024 px and up) the Shop, Crates and Locker backgrounds fill the shop's own column only. The
screen (`.screen.shop`) is their containing block and its own stacking context; the phone keeps the fixed full-window layer as before.
The page's own colors (body and front door) show again behind the side columns on a computer, which is why their "transparent" rule is
phone-only now.

Judgment call to review: on a wide window (1920 px) the shop's content column is 920 px, so the gradient covers that column and the
gutters on either side keep the page color. The alternative (fill the whole middle track between the menu and the chat) needs the grid
track as the containing block, a bigger change. Director's call.
