## What changed
In the 1024-1279 px layout (a sideways tablet's 1366x768 frame, and short computer windows), home now fits with no scrolling. The pawn on your card shrinks to fit when the window is under 879 px tall, and nothing else changes size. It's one CSS rule in the existing `@media (min-width:1024px)` block: the pawn's width follows `--app-h`.
## Player-visible
- Sideways tablet: home no longer scrolls 111 px in its frame. Chess Town's button and the Boss Battle, Auto chess and Events cards are all in view. The pawn is 159 px tall instead of 270.
- 1024-1279 px windows under 879 px tall: the same.
- Phones, the upright tablet, 900x700 and the wide home from 1280 px are unchanged (1280x800, 1366x768 and 1920x1080 measured the same as main).
- Left as is: a 1024-1279 window under about 718 px tall still scrolls, because fitting it would shrink the pawn to about 50 px.
## Lane
Light: a CSS-only size change plus one check added to an existing spec. CI runs every layout spec because styles.css is shared. Every key size was checked by eye, and only the tablet-across cell changed. Stills are on `claude/hub-lane-stills`.
## Changed checks (old -> new)
- e2e/home-layout.spec.ts "a tablet held sideways": new asserts. The frame has the tablet-across class, the body doesn't scroll (<= 1 px), and the Events card ends inside 768 px. None removed. Not a guard test. It fails on main's CSS (received 111).

Decision: docs/decisions/2026-12-18-tablet-across-home-fits.md. Area page: docs/areas/hub.md (tablet section).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
