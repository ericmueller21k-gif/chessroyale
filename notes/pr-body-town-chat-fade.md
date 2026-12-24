# Town chat's new messages test: its tap lands before the box fades

**What was wrong.** `e2e/town-chat.spec.ts`, "new messages: the same box as always on that fades…", failed once on #1774's run (phone) and passed on the retry. The test says a line, checks it, then taps it to open typing. The line fades 8 s after its message (`CHAT.fadeAfterMs`), and on that runner the tap came later, so the map got it. The box was already faded (`data-on="0"`) at all 7 looks after the tap. Even the retry that passed made its tap about 7.4 s after the message.

**What changed.** The box and the line are measured in one read of the page instead of two. Those two reads took 3.8 s of the 7.4 s.

**Player-visible changes:** none. Only the test changes.

**Changed checks (old → new):** none. Every check is the same, in the same order, with the same limits.

**Eric's rules:** `docs/rules/eric.md`, "Typing works wherever the chat box shows", names another test in this file, "typing works wherever the box shows…". That test isn't edited. The impact map warns because it goes by the whole file.

**Proof** (phone, the page slowed on purpose)
- Slowed 40 times: the old test taps after 11.2 s and fails as on CI. The new one taps after 4.0 s and passes.
- Slowed 1, 6, 14 and 32 times, one run each: both pass, and the new one's tap comes in 51 to 61% of the old one's time.
- On CI's browser (Chromium 141), this test and the one Eric's rule names pass 3 of 3 each.

**Lane:** light (a test).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsBTUxJ7Smdi7VUfAx
