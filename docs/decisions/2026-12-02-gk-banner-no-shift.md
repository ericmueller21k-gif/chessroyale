# The God King's move no longer moves the page (Dec 2, 2026)

**Eric (Dec 2, a computer about 2000 px wide, a solo boss):** when the God King plays a move, "everything shifts": the side menu, the
board and his dock move, his cape goes off the screen and the move list shrinks. "It's like very noticeable ... really annoying."

**The cause was not the banner.** The tilted cut-in is clipped inside its own layer over the board (`.fight-banner`: `position: absolute;
inset: 0; overflow: hidden`) and never widened the page (sampled every frame: no scroll, phone and computer). His move plays in the
crowd's reveal (`CrowdReveal` in `screens/Crowd.tsx`), and that screen never took the battle's shared frame (`bf-frame`, Nov 26), so on a
computer its columns had other sizes (at 1920: the board's area 1005 px in place of 952) and the side menu's frame re-centered (12 → 24 px).
His Last Stand plays there too and moved the same way. A phone was never affected (those rules are computer-only).

**The fix:** `CrowdReveal` and `WatchScreen` add `bf-frame` when `bossFramed(match)`, like Play, Boss, Reveal and Recluse2.
Guard: `e2e/formats.spec.ts`, "the God King plays a move on a computer: …" (every frame at 1920 × 1080, the menu's, board's and
dock's boxes equal to the first, no page scrollbar; 429 frames moved before the fix).
