Main's full run on 6b1c3230 failed one real check on both tries, and its next run had one test that needed a second try. This fixes both forward.

**What was wrong.** When a computer window went from 1023 to 1024 px wide in an online Boss Battle against Timber, the board and his bar stayed about half size, with the bar's words on top of each other, until the next resize. The board measured its place in the moment the side menu comes in with its labels. Its place then ended at the width it had before, so the `ResizeObserver` reported nothing and the half-way size stayed.

**The fix.** `OwnBoard` observes its place anew on each resize, so the final size is always reported.

**Players see:** the board and everything sized by it fill their place after any resize. Nothing else changes.

**Checks**
- New, `e2e/board-edges.spec.ts`: "a resize that ends at the same width". It fails without the fix (259 px in a place of 440) and passes with it.
- The failing guard test (`board-layout.spec.ts:403`), unchanged, run against Timber: failed before, passes after.
- Changed, `e2e/crowd.spec.ts`, "Turn on chat?" in a match: the chat's field after the answer, waited for up to 5 s → 30 s. The screen between stages has no chat, and it outlasted the 5 s on main's run on 9235dfba.

**Not in this PR:** main's other failure on 6b1c3230 (`languages-guard.ts`, the Weekly Cup) measures a page before the account has answered. It passed on the next run. Its fix is on `claude/test-retries-guards` and edits a guard, so it waits for Eric.

Lane: targeted; a shared foundation, so the whole suite runs. Notes: `docs/decisions/2027-01-02-board-resize.md`, `docs/areas/board.md`, the lessons.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRvS8s1R844zXALBNfq
