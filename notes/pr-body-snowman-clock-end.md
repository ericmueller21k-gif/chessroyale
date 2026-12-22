**What changed.** When the Abominable Snowman's clock reaches 0:00, his blizzard starts right away. Eric waited 20 seconds for it.

**Cause.** A turn that ran out was still sent off to be scored, with no move in it, and the end waited for the answer. An answer the engine server loses is asked for again only after 20 seconds.

**Now**
- No move in at 0:00: the battle ends then (0.3 s of grace for a late pick), online and on the device.
- A move that went in before 0:00 may wait 1 s more for its scores (`SNOWMAN_MATCH.lateScoreMs`), then the battle ends. A move that may be mate is still waited for, because it wins.

**What a player sees.** The blizzard at 0:00. Nothing on the screen looks different.

**Tests.** New: the server's match with a silent engine server (no move in; a move in late; a mating move that still wins), and the device's fight with a slow engine. No existing check changed.

**Lane.** Targeted: `check` and the PR's e2e. Decision: `docs/decisions/2026-12-22-snowman-clock-end.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
