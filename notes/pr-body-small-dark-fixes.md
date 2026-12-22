# The chat's locked field fits, and a black pawn shows in dark mode

The layout audit's findings 49 and 50. Light lane.

**What players see**
- **Chat off, in a match or a lobby:** the field says "Turn on chat". On a tablet on its side it was cut to "Turn on chat to …". A screen
  reader still hears "Turn on chat to read." or "… to type."
- **1 v 1 in dark mode:** the black player's pawn beside the name has a light outline. It was black on an almost black page.

**Checks changed:** none. **Added:**
- `e2e/ranked-1v1.spec.ts`, "ranks in the game": the black player's pawn is the outlined one, on both pages.
- `e2e/lobby-chat.spec.ts`, "typed chat": the locked field reads "Turn on chat".

**Tested:** typecheck of the app; both specs' tests on phone and computer (5 passed). The 1 v 1 looked at in the eight key sizes, light and dark. The
chat field was measured, not looked at in a match: the new words need 81 px, the narrowest field is about 107.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
