# The Squads party's window always shows its first news

A leader alone in a Squads party could see an empty members' list and "Waiting for the leader to press PLAY", with no PLAY button. The party's
first news came after the window was drawn and before the window listened for changes, and nobody alone in a party gets a second one.

**What a player sees:** that window always shows you and PLAY. No text, layout or picture changes.

**Cause:** the window listened in a `useEffect`, which runs after the paint. The same gap caused two bugs on Nov 14 and one on Dec 23.

**Fix**
- `useRedrawOn` (`hooks.ts`) listens in a layout effect, in the same task as the draw, so no message or answer can land between the two. It
  draws nothing extra when nothing changed. 26 files now use it, App.tsx's match, Squads, party and 1 v 1 among them.
- 25 listeners that set a value or do more changed one word, `useEffect` to `useLayoutEffect`: the live line, the events list, the quests' dot,
  global chat, the town's chat and others.
- Three workarounds for the gap are gone: App.tsx's extra redraw for a match refused before it listened, `useAccount`'s and the tutorial battle's.
- Listeners that read the state as they start are unchanged (listed in the decision note).

**Changed checks:** none changed or removed. Added:
- `squads-play.spec.ts`: the party's first news lands as its window is drawn. On the old build it fails with the picture CI had.
- `redraw-on.test.ts`: a change right after the draw is drawn; no change, no extra draw; changing or closing the store stops the listening.
  Its first check fails with the hook on `useEffect`.
- `keydown-layout-effect.test.ts`: finds a one-line `useEffect` that listens to a store.

**Tests run here:** typecheck of the app and e2e; on the phone, the new party test, the real two-player party, the friends list's gap test and
the tutorial's Hollow fight. The app's 4,830 unit tests passed before the last small edits (imports moved, three files put back); the two unit
files above were run again after them. The full e2e suite hasn't run: it starts with this PR.

**Merging:** clean with claude/layout-fixes-14. #1762 and #1764 will each conflict in 8 files, none of them App.tsx.

**Lane:** targeted. `hooks.ts` is a shared foundation, so CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRswHEHHL1NPFaVBBUN
