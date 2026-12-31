Two bugs on main since the world engine took over the town (Dec 7), found while the old renderer was taken out (#1986).

**What players see**
- If the phone drops the page's graphics while the town loads, the town now comes up whole once they're back. Before, it could open with no buildings, or stay blank. If they don't come back in 5 seconds the page reloads once, then says "The town didn't load. Please retry."
- A boss's speech bubble on the street is there from the first frame of its line. Before, it came a frame or two late.

**How**
- `world/engine.ts`: the load goes on building when the context is lost, and leaves out only the pictures. It counts its losses.
- `Town.tsx`: the load puts the pictures back once the context is back, under the same loading card, with the same code as a loss mid-visit (`restoreTown3D`).
- `engine3d.ts`: a line's bubble and its tail are made between frames before the boss may say it, and a bubble is let go once its line has been said.

**Tests:** typecheck; the app's unit tests; every town browser spec on phone and desktop (241 passed). Each new check fails on the code before.

**Changed checks (old → new)**
- town-street-render, "a boss's line on the street …": the bubble whole once it shows → whole from the line's first frame.
- town-street-render, new: the WebGL context lost while the town loads and back; the same and not back.
- No guard in `docs/rules/eric.md` changed; "context lost" there is untouched and passes.

Lane: targeted. Decision: `docs/decisions/2026-12-31-context-lost-loading-and-bubble.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRt64ZqimqYVwHDRXWb
