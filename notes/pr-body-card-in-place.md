# A room's card is in its place as it shows, so the tutorial's narrator doesn't jump

Fixes the cause of `tutorial-still.spec` (tower, step "stop", desktop) passing only on its retry on main at 03717a98f.

- **Cause:** a room placed a card on the next frame it drew. On a slow device the narrator chose his place before that, by where the last card had stood, then jumped across the screen.
- **Fix:** the card is put in its place in the layout effect that shows it (`ShopRoom.tsx`). Where it comes to rest is unchanged.
- **Players see:** the narrator stays still there, and no card in a room is drawn for a frame in the wrong spot.
- **Proof:** browser slowed 3x: he moved in 15 of 32 runs before, 0 of 32 after.
- **Checks changed or removed:** none.
- **Lane:** targeted. The file is shared by every room, so the whole suite runs.
- Notes: `docs/areas/tutorial.md`, `docs/decisions/2026-12-24-card-in-place.md`, a lesson.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
