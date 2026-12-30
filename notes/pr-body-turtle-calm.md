# The Turtle stands calmly

Eric (Dec 30): his wide-eye pop came every loop (2.4 s) and was distracting.

**What players see**
- Standing by, the Turtle breathes and sways a pixel, blinks once every 4.8 s, and his flag and candle move. No wide eyes, open mouth or jump of the head.
- About once a minute (57.6 s) he slowly lifts his head 2 pixels, his eyes a little more open, for 2 s, and settles again.
- The same beside the board, in the picker, the shop and the opening. His hits, wins, throws and Last Stand are unchanged. No new text.

**How:** his standing loop is a longer list of the same drawings (`turtle.ts`), so no player of frames changed. `GodKing.tsx` measures each drawing of a loop once.

**Changed checks**
- `champions.test.ts`, "as long as his": every animation exactly the God King's length → the standing loop may be a whole number of his; all the others exactly as before. Not a guard of `docs/rules/eric.md`.
- New: "the Turtle stands calmly" (which faces he uses, how far his head moves, one look a loop).

**Lane:** light (art only). Typecheck and all app, server and core unit tests pass. Looked at in a boss battle in all 8 key sizes: whole on screen (sheet and clip: `stills/turtle-calm`).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtNZ1LKxWbHvMDjsCd
