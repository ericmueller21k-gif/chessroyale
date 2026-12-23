# The tutorials' narrator sounds higher and quicker

Eric, playing the tutorials: "the pikmin voice needs to be higher pitched and a little quicker sounding."

- His pitch is 7 semitones higher (176 → 264 Hz), with a smaller mouth to match.
- A syllable is shorter (0.15 → 0.11 s), and they come closer together (about every 2.7 letters, before 3.4).
- The words type at the same speed.

Player-visible: nothing yet (`TUTORIAL.live` is false). Admins hear it in all five parts and the Welcome Chest's walk.

**Changed checks:** none.

**Checked:** typecheck; `tutorial-kit.test.ts` (23 passed: the voice never clips and is never too quiet). Recorded before and after: median pitch 169 → 267 Hz, the same length, nothing clipped.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
