Two fixes found by the layout watch (its finding 137, and a leftover from layout fixes 18). Targeted lane.

**What players see**
- **A boss's shop on a phone:** the view starts lower as you walk in, so the Shopkeeper and his name tag stand below the chat box. A tap on him walks you to him; before, it opened the chat's typing line. The view eases back to its usual place by the counter. The chat box, its size and tap to type are unchanged. Tablets and computers are unchanged.
- **A 1 v 1 loaded again at its address** no longer says "Opponent found…" while it waits for the server. The line's room stays, so nothing moves.

No new text. (A screen reader hears the existing "Connecting…" on that waiting page.)

**Calls made**
- One rule for all 14 shops, from the chat box's bottom edge as the stylesheet sets it. Changing the chat's mode or moving the box doesn't move the view.
- In a very short window (two apps on one screen) your own pawn comes first: the view never drops so far that the pawn leaves the bottom, so the Shopkeeper may stand partly under the box there.
- In Hollow's and Chub & Chirp's caves the Shopkeeper still stands partly behind the rock from the mouth, as drawn. A tap on what shows of him works. Showing all of him would mean moving the rock or his counter.
- Not measured: Timber's, Dash's, Birdie's, Chandy's and Don Dough's shops. Their homes are only in an admin's town, which the test account isn't in. The rule is one for all.
- The Battle Tower's clerk and the town shop's figures already stood clear at all four phone sizes.

**Checks**
- New in `town-chat-box.spec.ts`: all 14 shops at 440x786, 390x664, 360x640 and 320x568. He and his tag are under the chat box, your pawn is off the keys, the way out is on screen, a tap walks you to him, and the view never jumps. At 360x400 and 412x420, your pawn is above the bottom edge. A second new test: the view is never lowered in a computer window (a narrow one at 1024x768 too) or on an upright tablet. A third: without the world engine, the kept background is drawn again when only this lowering changes.
- Added to `back-into-match.spec.ts` (the 1 v 1 resigned and loaded again): no words, the line's room kept, then the end page.
- No existing check changed or removed.

**Tests run on my machine:** both specs' new and changed tests pass, and the app and e2e typechecks are clean. The app's unit tests passed (4,896) before the last three commits; the 896 in files near the change passed again after the computer-window fix. CI hasn't run: it starts with the pull request, and this one runs every spec. A room's draw costs the same as main (0.38 ms at rest, 0.35 walking).

Stills, before and after, with a shop at every key size: branch `stills/layout-fixes-20`.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtB1ifpcbGdsrLA9EN
