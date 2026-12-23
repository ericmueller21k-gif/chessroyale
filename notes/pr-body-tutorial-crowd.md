The 50 v 50 tutorial: play the mode once, with a match that never leaves the device. Admins only (`/?tutorial=crowd`) until `TUTORIAL.live`.
Built on the tutorials' kit (`claude/tutorial-kit` at 0c334ac), whose PR goes first.

**What a player sees**
- Your pawn shrinks from the beam onto the vote board and the other 99 come in. Three votes, each with only the middle to pick.
- Two moves of a real game: picking, the count, your score, the scoreboard, Black's turn, chat, the clock, a power-up.
- A skip to the first cut (32 out), a skip to the 1 v 1, a checkmate you play, then the podium, XP and rank.

**How it works**
- `tutorial/crowd/demo.ts` runs the game's own rules with 99 bots, a fixed game and move scores worked out ahead of time (`game.json`).
- Real screens got `data-tut` names in: BoardClock, MiniTower, Podium, PowerUpButton, QuickChat, RaceTower, RankBar, Crowd, Hud, Play, Vote.
- Three optional props, off unless the tutorial asks: `coach` (Play), `firstHint` (Vote), `practice` (Results).

**Checks**
- New: `test/tutorial-crowd.test.ts` (5) and `e2e/tutorial-crowd.spec.ts` (2, phone and desktop), all passing. The e2e checks that no match, XP, coin or quest request is sent and that no first-game hint is used up.
- The kit's own specs pass with this part in them, his box against what's lit on every step at every key size included.
- Changed or removed checks: none. The type check passes.
- Looked at 18 steps in all 8 key sizes and at 1536 x 730, light and dark. The podium was then moved clear of his box in a small window, and looked at again at every size in light.
- Played through with reduced motion in dark, phone and computer (a throwaway copy of the spec): passes.
- Not run: the rest of the e2e suite, the `@perf` specs.

**Repeats from `crowd-coach.ts`** (left as it is): how to pick, what the score means, when the first cut comes.

**Left out:** es, pt-BR, fr, de and ru, until the English is settled.

Stills, a phone video and the size sheets: branch `stills/tutorial-crowd`. Decision: `docs/decisions/2026-12-23-tutorial-crowd.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRw5JWcru8vrB6HVrph
