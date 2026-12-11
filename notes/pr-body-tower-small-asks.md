# Big Boy says his lines once he's back in his spot (tower asks: 1 fixed, 2 already fixed)

Three of Eric's small tower asks, each checked on main first. Stills are on branch `stills/tower-small-asks`.

**1. Big Boy's line after his toss (Nov 27): still wrong on main, fixed.** On main the block's line ("My toy!") came during
the TOY BLOCK! banner, before he threw. On a phone it showed while his place in the bar was empty. On a computer the Big Bounce's
line followed him around the board as he bounced (`1-bigboy-*-main-*.png`).
- The block's and the stack's lines now come once his toss is over (`tossDone`: the toss's last frame, his rest pose). He's back in his
  spot from that point (the moment `pm-stay`, no caster at the corner), so the box shows by his own figure and stays there.
- The Big Bounce has a new last beat, `BOUNCE.homeAt` (6.2 s). He's back in his spot by then and says his line there. The bounce is
  now 6.7 s, half a second longer (`BOUNCE.total`, the same on the server and in solo) (`1-bigboy-*-after-*.png`).
- Watched frame by frame on a tower floor (floor 9, Big Boy alone, phone and computer, every frame's bubble place), plus `frames:boss`.

**2. "Victory!" / "Floor cleared" off-center (Dec 10): already fixed on main.** #1349 added `pixelCentered`. Measured on the floor's
result in all 8 key sizes, both lines sit within 1.3 px of their column's middle, and that 1.3 px is the gold shadow.
No change (`2-tower-result-key-sizes-main.png`).

**3. The tower's sign changing size as you walk (Dec 6): already fixed on main by the 3D town (#1333).** "BATTLE TOWER" is painted
on the sign board and grows with the building: it's 0.71 of the board's width near and far, on a phone and a computer. There's no
floating name over it. No change (`3-tower-sign-*.png`).

Player-visible: Big Boy's block, stack and Big Bounce lines now come after the action. Every Big Bounce turn is 0.5 s longer. No new text.

Changed checks (old → new):
- `packages/app/test/banners.test.ts` "the moments that grew a second…": `POWER_FX.bounce` 6200 → 6700. This file also holds two
  guard checks for Eric's rules (the pawn on banners, no emoji); those are untouched.
- `packages/app/test/bigboy.test.ts` "his Big Bounce": its animation ends at `BOUNCE.homeAt - leapAt` (was `total - leapAt`).
- Added: `bigboy.test.ts` "his lines after his toss and his bounce" (`TOSS` matches the frames; each line comes once he's back, 150 ms or
  more before its moment ends). `e2e/bigboy.spec.ts` first test: the block's line first shows after the flight and the corner caster end.

Tests: typecheck clean. Unit (app bigboy and banners, chess bigboy, boss kit and boss-kit-side) pass. Locally on a phone, the e2e
`bigboy.spec.ts` snack/tower test and its Big Bounce test pass.
Lane: boss (targeted plus the boss kit). Decision note: `docs/decisions/2026-12-11-tower-small-asks.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRu6cbEq96seh8x3SZa
