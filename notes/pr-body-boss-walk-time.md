# The tutorials' box check plays on at the smallest size, and the Boss Battle's is split where the town ends

Main's run 51387569295 ran out of its 460 s in "the narrator never covers what's lit … boss until watch" (phone, the retry). It was slow, not
stuck: every step came and went. The town's ten steps took 427 s of it.

**Why:** after measuring a step at every key size, the walk left the window at the last one, the tablet across. All its taps and waits then
happened on the biggest canvas, about 2 s a call on CI: 285 of the 427 s.

**What changed (tests only, no player sees anything):**
- `e2e/tutorial-box.ts`: once a step is measured at every size, the walk goes back to the project's smallest size and waits until it has
  settled. Then it reads the page in one call instead of about six, and taps where the glow is now.
- `e2e/tutorial-box-boss.spec.ts`: three pieces, the town, the fight, and Lights Out to the end (two before).
- The run page's notice about a page that stood still has no comma in its title, which GitHub cut there.
- The time limit is the same, and so is the rule: the same 1,854 steps and sizes are measured before and after.

**Goes in after #1724** (merged in here at 6e6a6fd6a): walking on at a phone's size turned up the XP row under the screen in the 50 v 50, which #1724 fixes.

**Times on one machine, 2 walks at once, no trace (before → after):**

| Walk | Phone project | Computer project |
|---|---|---|
| boss, town | 2.1 min with the fight → 51 s | 1.4 min with the fight → 34 s |
| boss, fight | (in the above) → 53 s | (in the above) → 51 s |
| boss, from `watch` | 1.4 → 1.4 min | 1.3 → 1.4 min |
| crowd | 1.0 min → 60 s | 57 → 55 s |
| duel | 46 → 49 s | 39 → 41 s |
| squads | 46 → 46 s | 41 → 42 s |
| tower | 1.7 → 1.6 min | 1.3 → 1.3 min |
| sample | 10 → 10 s | 9 → 9 s |

With a trace, as CI's retry has: the boss's first piece on the phone project, 3.4 → 1.6 min.

**Checked:** all 16 walks, the whole repo's typecheck.
**Changed checks:** "boss until watch" → "boss until hollow" and "boss from hollow until watch". None removed.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRte6uHxydhAJbtqJa9
