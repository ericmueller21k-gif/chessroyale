Lane: targeted. No new screen and no new text: two pages get the notice the other screens already have.

### What players see

- **Chess Town and the Colosseum say when they don't load:** "This screen didn't load. Check your connection and try again." with Try
  again. Before, a failed code file left an empty page, and a failed style file opened the page without its look.
- The rules are the other screens' (`lazy.tsx`, `stale.ts`): a failed style file is asked for once more at once; back online, it tries by
  itself; after a deploy the page still loads again on its own.
- **Leaving while a Try again is on its way** no longer loads the page again under the next screen. This is for every screen.

### How

- `ColosseumPage` is a `lazyGroup` screen. `TownPage` waits for your account and your pawn before it shows, so it keeps its own load,
  through a `lazyGroup`, and shows the same `LoadFailed`. The Try again logic moved from `lazyGroup`'s screen into `LoadFailed`.

### Not changed

- The town's rooms and cards load as before. A failed one keeps you where you were.
- On a phone the notice has no button to leave the screen, as on every other screen; the phone's back gesture isn't tested here.

### Every key size

Both pages with their style file refused, light and dark in turn: whole and centered at all eight, inside the frame in the town, no
scrolling. `notes/sheets/town-load-notice.png` on `claude/director-notes`.

### Checks

- Changed: none.
- New in `install.spec`: Chess Town and the Colosseum, each with its code refused and with its styles alone refused. All four fail on the
  old code. With the styles alone, no reload; with the code, the tap may load the page again in an older browser.
- Looked at once, not kept as a test: Try again, then Main menu and Leave, then the file fails: no reload.

Run here on main at e01112c05: all typechecks, the app's unit tests (4,638), install.spec's load tests and town.spec's three deploy tests
on the phone project. The rest is left to CI, which runs every spec (`lazy.tsx` is a shared foundation).

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRshzmtXVbFp1DSVm7i
