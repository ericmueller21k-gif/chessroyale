# Fewer words in the town, its shops and the dungeon

Lines that the button, title or picture beside them already says are gone. Nothing else changes, and nothing moves while a screen is
in use. One commit a screen, so any line can come back alone. Light lane (copy). Note: `docs/decisions/2026-12-24-town-words.md`.

| Screen | Before | After |
|---|---|---|
| Boss challenge | "Challenge Babur?" / "You'll fight Babur in Boss Battle, then come back here." | "Challenge Babur?" |
| Shop, Boards list | "Slate" / "A basic board" (also "A winter board", "Gold's colors") | "Slate" |
| Shop, Boards list | "Walnut" / "On your board", with "✓ On" beside it (also "Yours", with "Put on") | "Walnut" |
| Shop, board bought | "The Walnut board is yours." / "You have 350 coins left." | "The Walnut board is yours." (350 is at the top) |
| Town settings, Chat background | the switch / "A soft tint behind the chat, always on while the chat shows." | the switch |
| Boss crate bought | "You got Babur's Boss Crate!" / "It's in your inventory." | "You got Babur's Boss Crate!" (the card behind says it; the box keeps its height) |
| Dungeon, end card | "You made it!" / "You reached the end of the dungeon." (or "You made it through the Holiday Dungeon.") | "You made it!" (the box above says the rest) |
| Dungeon, after a win | "You beat {name} and won {tokens}. Keep going!" | "You beat {name} and won {tokens}." |
| Dungeon, out of tokens | "You ran out of tokens, so your run starts over from the beginning." | "You ran out of tokens, so your run starts over." |

The Chat background note came with a proposal Eric approved on Oct 28; he approved the switch's name, and the note's words weren't his.

**Left for Eric to decide:** the boss crate card says "3 Babur tokens, or 1 Babur token + 1 crate key" right above two buttons that say
the same. He set that line's look himself (Nov 12), so it stays unless he wants it gone. The same
goes for "Near you: names show within 5 squares of you." in Town settings: its tests guard his rule on name tags.

**Checks changed (old → new).** `town-shop.test.ts`: the lines "Gold's colors", "Yours", "On your board", "A basic board", "A winter
board" → no line. `board-colors.spec.ts`: "You have N coins left." → removed (the coins at the top are still checked); Snow's line "A
winter board" → no line. `town-chat.test.ts`, `town-told.test.ts`, `town-chat.spec.ts`: the Chat background note → removed. `boss-challenge.spec.ts`, `town.spec.ts`, `town-looks.spec.ts`: "You'll fight … then come back here." → removed
(the title and both
buttons are still checked), and `town-looks` no longer reads that line's contrast. No guard of a rule of Eric's changed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRrfwTupj3VYYX2KMxn
