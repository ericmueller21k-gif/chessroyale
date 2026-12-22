# A boss never goes past his limit of ultimates

Boss lane, rules only. Found by the layout helper while checking the rage bars.

**What players see**
- **The Abominable Snowman** casts at most two Avalanches a battle, as his rules say. He could cast six in a long one. After his second, his
  rage bar stays on the screen, empty and dimmed.
- **Dash's** rage bar stays empty after his second Time Scramble. It filled again and stayed full with nothing coming.

**Cause:** the limit (`ultimateMax`) was in each boss's rules, but the shared code never enforced it as a turn began. Now `prepareTurn` keeps
a boss's meter spent after his last ultimate, whoever he is. The bosses who already stopped themselves play as before.

**Checks changed:** none loosened. `snowman.test.ts`, "comes at most avalancheMax times a battle": read the number → also plays 120 turns.
**Added:** `boss-powers.test.ts` plays 150 turns for every boss with a limit whose ultimate comes from the shared step. Without the fix it
fails for the Snowman and Dash.

**Tested:** typecheck; all of `packages/chess`'s tests and the Snowman's server tests. No sim: a match against him lasts three minutes on your
clock, so few battles reached a third Avalanche. Not looked at on a screen: the empty bar is the one Timber and Alfil already show.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
