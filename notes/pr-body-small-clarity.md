# The tower clerk's card: plain words for the lives, and one Start

A new player (`reports/fresh-eyes-2026-12-23.md`) read a gray "START" above a gold "Start", and needed two reads for "Two lives: the third
loss ends it".

**What players see (the Battle Tower's clerk):**
- "How high can you climb? You can lose twice and go on. The third loss ends the climb." (was "How high can you climb? Two lives: the third
  loss ends it."). It follows the lives setting, as before.
- The party's button reads "Start together" (was "START"), in a party too.
- With no party, "Start together" and "Leave party" are greyed words with no fill or border.
- The server's refusal reads "Start a party's climb with Start together at the clerk." (was "A party's climb starts from its START at the
  clerk.").

The card and every row in it have the same size and place as before, measured in all eight key sizes. Sheet and before/after:
`stills/small-clarity` (`clerk-key-sizes.png`, `clerk-before-after.png`).

**Changed checks (old → new), none a guard of a rule in eric.md:**
- `tower.test.ts`, `battle-tower.spec.ts`: the clerk's line, old words → new words.
- `tower-party.spec.ts`: the button found by "START" → "Start together".
- `server/test/tower.test.ts`: the refusal, old words → new words.
- Added: the lives line at 0, 1, 3 and 12 lives; with no party, "Start together" is disabled and has no fill.

**Tests run:** typecheck; the app's three tower unit files and the server's `tower.test.ts`; `battle-tower.spec.ts`'s clerk test and five of
`tower-party.spec.ts`'s on the phone, all green.

**Lane:** light (words and CSS).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtv1MdFXphBqG55r5w
