## What changed

The Forge's reveal shows one centered line under the etching's row saying what it counts (Eric, Dec 17): "Counts the knights you take while wearing it." `etchingWhat` in core writes one per kind of count; each is at most 52 characters, so it stays on one line on a 360 px phone. The extra line didn't fit a laptop's 768 px at the reveal's 1.5 zoom, so 740 to 820 px tall computer windows show the reveal at 1.4.

## Player-visible

The new line on the Forge's reveal; the reveal slightly smaller on a laptop-height window.

## Tests

- `packages/core/test/scoresheets.test.ts`: one added check (the knights line; every line at most 52 characters). 33 passed.
- Typecheck passes. Key-size sheet of `--scene forge-reveal` checked by eye: one line at every size, the laptop fits whole.
- Checks changed: none.

Lane: light.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
