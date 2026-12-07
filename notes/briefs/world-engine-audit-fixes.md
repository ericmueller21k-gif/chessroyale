# World engine: neon's audit fixes (Opus, effort high)

Effort high: drawing, taps, memory and the frame loop of the town every player will use.

**Eric, Dec 7:** the 3D town doesn't go live until the outside audit is back and handled. The audit is in
`notes/world-engine-audit-neon.md` on `claude/director-notes` (read it whole; it reviewed commit fdc49dc0). The director spot-checked
#1 (boxUnder's k stays 0 above the horizon), #2 (`aColor.g * 0.5`), #3 (`CAP = 96`) and #9 (`powerPreference`): all real.

**Branch:** `claude/world-engine-audit` from `origin/claude/world-engine` (head 8bd47db6 or later). Another helper is still on
`claude/world-engine` (the default switch, the e2e specs, the statue close-up, neon's #4 fallback and the `hookAt` routing):
**don't do #4 or `hookAt`**. Before your last push, merge `origin/claude/world-engine` into your branch (a merge commit) and resolve.

**Do, each at its cause, each verified (a unit check where it's logic; a measurement where it's cost):**
- Sections 1-3 of the audit except #4: #1 taps above the horizon and through buildings (both fixes), #2 depth bias and the near-plane
  clamp, #3 growing batches, #5 leaks (material dispose, a Set, forget on leave/outfit/ride change), #6 (cv backing store to 1x1 in
  3D, context-lost/restored listeners, `disposed` guard, `forceContextLoss` at the end of dispose, no draw while lost), #7 culling and
  discards, #8 partial uploads and Tables put only moved pieces (the shared label atlas: do it only if it's simple and safe; otherwise
  list it as a follow-up), #9 drop `powerPreference`, #10, #11, #12.
- Section 4: the 2-line `turn.ts` guards, `hedgeArt` passed in, the 100-minute clock. The dual-renderer collapse waits for Dec 14.
- Section 5 (dungeons later): don't build; list in the PR body which you'd do first.
- **Section 6 changes pixels: don't do any of it** unless the director messages you Eric's answer.
- A tap check in the existing town e2e spec: a tap on a tall building's roof opens it, and a tap on a building with a bot behind it
  doesn't select the bot. A leak check: enter and leave a shop 10 times; geometries/textures/programs (`renderer.info`) back to the
  same counts.
- `@perf` town specs before and after on the 3D default, night, looks on: draws, triangles, our code ms. Numbers in the PR body.

**Lane:** full (the director merges your branch into the world-engine PR, which carries `full-e2e`). A short decision note (under
250 words) and the town page's world engine section updated. Push at each real step. `node scripts/impact.mjs --diff` before the last
push. PR body (40 lines at most: each finding fixed / not, how verified, checks changed old -> new, perf numbers, follow-ups) in
`notes/pr-body.md` ON YOUR BRANCH, push, stop. Don't open a PR or wait on CI. Run only the specs you change, under the shared e2e lock.
Commits end with only `Claude-Session: <your session URL>`, no Co-Authored-By. American English.
