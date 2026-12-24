# A long evening on one page (Dec 24, 2026)

- Asked: three hours without a reload, and whatever grows and never comes back let go. Measured with `e2e/long-play.spec.ts`.
- Found: every boss met kept every frame he was drawn in (10 to 15 MB each, Chandy 130), the sound worker kept a second copy of every sound
  (up to 38 MB), and home, closed on a page no service worker answers, was kept whole each time.
- My call: a character's drawings go once four other bosses have come up. A Battle Tower floor has three at most, so nothing on screen goes,
  and the same few bosses in turn are never drawn twice. One who comes back is drawn ahead again, as on his first battle.
- Left alone: the page's own copy of the sounds (38 MB at most, after every boss).
