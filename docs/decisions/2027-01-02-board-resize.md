# A resized board always ends at its place's size (Jan 2, 2027)

Main's run on 6b1c3230 failed `board-layout.spec.ts`, the small-window raid, on both tries: against Timber, from 1023 x 710 to 1024 x 768, the board
and his bar were drawn 256 px wide in a place of 440, and the bar's words overlapped.

**Cause.** `OwnBoard` measures its place on the window's `resize` event, so the first frame has the new size (Dec 31). That can be a page half
rearranged: at 1024 px the side menu comes in, for a moment with its labels, 184 px wider than its icons. Its `ResizeObserver` was to correct it, but an observer reports only a size that differs from the last one it reported. Timber's place is 440 px
both before and after, so the half-way size stayed until the next resize. Any board can do this; Timber only made it common enough to see.

**Fix.** On each resize the board is unobserved and observed again, so the observer always reports the final size, before the frame is drawn.

**Checked.** The failing test against Timber every time: failed before, passes after. A new check in `e2e/board-edges.spec.ts` makes the
same window change against Timber, and fails without the fix.

Also: `crowd.spec.ts`, "Turn on chat?" waits up to 30 s, not 5, for the chat's field after the answer. The screen between stages has no chat, and on main's
next run it outlasted the 5 s.
