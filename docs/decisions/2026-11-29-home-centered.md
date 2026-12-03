# A computer's home, centered down the window (Nov 29, 2026)

Eric, Nov 29, on a big monitor: "can we center the whole center stuff on desktop?" The home's card and play column sat at the top with
the window's empty space under them. `styles.css`, from 1280 px: `.fd-root.framed .fd-home:not(.queueing)` centers its block down the
window (`justify-content: safe center`, so a short window still starts at the top, never cut). Set by the window, not the content.
