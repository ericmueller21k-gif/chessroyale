**Wrangler moves with his own animation**

**What changed:** Wrangler (pig) had no move animation, so he stood in his idle while his move lines ("Giddy-up.") showed. He now leans toward the board, pumps his coil fist twice and clicks a spur (his own spur jingle), then spins back into his idle. That's 8 frames, about 0.7 s, in characters/pig.ts; kits.ts drops `move: "idle"`. His other animations are pixel for pixel as before (SHA-1 of every frame), and his size and place are unchanged on every screen. The boss character frames script also takes PW_CHROMIUM for the browser path. Docs: docs/areas/bosses.md (Wrangler's move), docs/decisions/2026-12-18-wrangler-move.md.

**Player-visible:** Wrangler's move in every battle (the phone bar, and beside the board on a computer). Stills are on `claude/characters-hour-stills` (wrangler-move/). There's no key-size sheet: there's no Wrangler scene, and the fit numbers didn't change and are guarded by unit tests.

**Lane:** boss. A quick read-only review runs.

**Tests:** typecheck green. Unit: pig, characters, boss-character, boss-kits, battle-desktop, sprite-kit and boss-sounds (270) pass. e2e pig.spec and boss-character.spec: 7 passed, 2 skipped. In-game frames on phone and computer: the move plays.

**Changed checks (old → new):** none changed or removed. Added: pig.test.ts "moves with his own animation" (it fails on main). No guard test touched.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
