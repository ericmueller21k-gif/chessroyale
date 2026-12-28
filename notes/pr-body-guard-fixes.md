# Three guard tests fixed: name tags, Squads replay, town chat's tag

**What changed.** Three browser tests that guard Eric's rules failed now and then for reasons of their own. Eric said yes to fixing them on Dec 28. Only tests change.

**Player-visible changes:** none.

**Changed checks (old → new)**
- `e2e/town-tags.spec.ts`, "name tags show only near you by default…": the first look came 600 ms after the sidekick arrived → it comes once every tag has stayed in place for 600 ms (up to 30 s, else the test fails). A guest still walking left the picture between the test's two looks. It also opened the town every test shares → its own (`?townroom=`).
- `e2e/squads-replay.spec.ts`, both Relay tests: the boards started from a drawn opening → from locked pawns with kings and rooks behind them. The squad could be knocked out early, and then no next move came.
- `e2e/town-chat.spec.ts`: the tag its messages end in was random letters → `plainTag`, which draws again until the chat filter lets every message through.
- No check is removed or loosened.

**Eric's rules these guard** (`docs/rules/eric.md`): "Name tags show only near you by default", "Squads: move replay", "Typing works wherever the chat box shows".

**Proof** (CI's browser version, phone and desktop)
- Name tags: 12 of 12 (6 on each), in its own town. The file's other test: 4 of 4.
- Squads replay: 12 of 12.
- The chat filter refused 20 of 40,000 random tags, and 0 of 40,000 from `plainTag`.
- Town chat, the whole file twice: one failure, in "chat off…" on the phone, which passed the second time. Its tagged message was sent and shown. The cause is in how that test holds a request, not in the game. This PR leaves it as it is; its patch waits for Eric's OK.

**Lane:** light (tests).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
