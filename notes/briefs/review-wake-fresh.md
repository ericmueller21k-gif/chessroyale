# Review: back on the page after a sleep (`claude/wake-fresh`, c295499046cfc9fe5c9f5a02a4eba1a1d4707ef5)

Read `notes/briefs/rules-common.md` first. Read-only: push nothing. The author is session_01JuCWRt4mBXR2VqpAxbUiSj; the PR text is
`notes/pr-body-wake-fresh.md`. It changes how every online mode keeps its connection (`packages/app/src/link.ts`, `net.ts`, `squads.ts`), so
the question is whether anything that works today can break.

Look for:
- **The second socket (`renew`):** two sockets of one player at the server for a moment. A pick, chat line, resign or ⚡ sent on the old one
  just before the switch; a message the server sent to both or to neither; the old one closing first; the new one opening and never speaking;
  the server telling others the player left or came back; a seat's `admin` or party pass on the second hello; a ban or a full lobby at that
  moment; rate limits after many sleeps.
- **A phone's real order of things:** hidden, frozen, shown, online/offline events in any order; shown for half a second and hidden again; a
  sleep across a new turn, the cut, the end of the match, a deploy.
- **`downShown`:** "Reconnecting…" held back 1.5 s: does anything else read `down` or `reconnecting` (buttons greyed, picks refused) and now
  behave differently in that time? Can it stick, or never show?
- **The clock:** never jumps on screen when nothing was wrong; a device whose clock is set by hand; the 1 v 1 and Auto Chess (they share
  link.ts and must be exactly as before); solo and the tutorials.
- **Fair play:** look-aways counted as before, neither lost nor doubled.
- The tests: do they force the case, and fail on main for the reason they say?

Try it for real: a local server, two browsers, the page hidden and shown by CDP or by overriding `visibilityState`. Don't wait on CI. About an
hour. Report blockers first, each with how to see it, then worth fixing, small, what held, what you didn't try: by message to the director and
the author. Anything someone could abuse goes to the director alone, never in a file.
