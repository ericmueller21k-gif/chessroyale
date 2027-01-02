A lobby saves everyone's fair play picks as one stored value that grows with the match. An old estimate had the longest 50 v 50 passing what one value may be. Measured, it doesn't: 1.6 MB at the longest match there can be, 0.66 MB at a usual one, of the 8 MB allowed.

**What changed:** a test only. `packages/server/test/lobby-save-size.test.ts` plays the longest 50 v 50 through the real lobby and its real `store`, and fails if any stored value passes 4 MB. Nothing the game stores changes.

**Players see:** nothing.

**Changed checks:** one new test file (5 seconds), and one fix to a test this PR's run failed on, which the diff doesn't touch:
- `solo-resume.test.ts`, "a bot's power-up pick": waits until the bot's pick shows → until it shows and is counted. Two bots finishing within 50 ms are counted in one redraw (`MARK_STEP_MS`), so a pick can show just before its mark. Run 400 times: failed before, passes after.

Lane: light. Note: `docs/decisions/2027-01-02-lobby-save-size.md`; `docs/areas/fairplay.md`, one number.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
