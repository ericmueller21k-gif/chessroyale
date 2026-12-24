# The game's sounds stop with the Sound switch and a hidden page

Job 24 (`sounds`): every sound and song measured, and the game's own output recorded in a browser.

## What changed
- **`sound.ts`, `levelGame`:** with the Sound off or the page hidden, whatever is already playing or laid ahead goes quiet in about 30 ms, and
  comes back with it. Before, only sounds asked for afterwards were stopped.
- **Settings' ▶ previews** have their own way to the speakers, so all three lists are heard with the Sound off. Reveal sound's was silent there.
- **The forge's clang and sting** are made in the sound worker as its flow opens (`warmForgeSounds`), not on the page during the animation.

## What a player notices
| Before | After |
|---|---|
| Put the app away (or change tabs) during a crate opening: its ticks and chord play on | They stop |
| Sound switched off: a long sound rings on for up to 2.6 s | It stops |
| Settings, Sound off: Reveal sound's ▶ plays nothing, while Move and Capture play | It plays |
| Reveal sound's ▶ tapped twice plays two at once, and plays on after leaving Settings | One at a time, and it stops as you leave |
| The forge's clang and sting could come late on a slow phone the first time | Ready before the sword comes down |

No words changed.

## Checks
- New in `sound-return.test.ts`: six checks (the switch, the hidden page, both together, the preview with Sound off, two previews, the forge).
  All six failed before. The file's fake audio also learned gains that ease and what a sound is connected to.
- No existing check changed or removed.
- Heard in Chromium through the real app: Settings' previews, four solo boss battles with a hidden page part way (three with the God King's Last
  Stand), and a win. The crate opening's and the forge's own fixes are proven by the unit tests only.
- `sound-return`, `ride-sound` and `music` unit tests and the typecheck pass. CI hasn't run on it yet.

**Lane:** targeted (shared sound code). No layout change, so no key-sizes sheet.
Decision: `docs/decisions/2026-12-24-sounds-stop.md`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRumxi16acFbBuL8vMw
