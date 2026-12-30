# Any other computer window shows a real size, scaled (Dec 30, 2026)

Eric's rule (Dec 29) and his yes to the proof (Dec 30): the game is drawn at a real size and scaled as one piece, blank around it.

- **A frame, not a scaled page:** inside it every media query, `vw` and tap reads the real size, so no layout had to change.
- **Near a real size, nothing changes** (`FIT_WINDOWS`): those windows load the same files as before, as fast.
- **Phones, tablets, `/sizes` and `/admin`** never get the frame.
- **A battle's menu is 6 px tighter on the laptop's layout:** Settings was cut in a window 650 px high.
- **The browser's zoom** makes the game bigger by as much and the page scrolls. Known limits: the zoom is remembered in that tab only, and one
  already on when a new tab opens is taken for the window's size.
- **An open window dragged past the limits** is fitted when it next loads.
