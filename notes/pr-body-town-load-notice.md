Lane: targeted. No new screen and no new text: two pages get the notice the other screens have. It also fixes main's red (a test's timing).

### What players see

- **Chess Town and the Colosseum say when they don't load:** "This screen didn't load. Check your connection and try again." with Try
  again. Before, a failed code file left an empty page, and a failed style file opened the page without its look.
- The rules are the other screens' (`lazy.tsx`, `stale.ts`). `TownPage` waits for your account and pawn, so it keeps its own load.
- **Leaving while a Try again is on its way** no longer loads the page again under the next screen (every screen).
- The notice's title breaks into two even lines on the smallest phone ("load" was alone on its line).

### Main's red: "skewer never drawn" (Soul Blade, run on e01112c05)

- The runner drew nothing for 739 ms, over the whole 560 ms skewer. The test read each stage before the scene drew in that frame, so
  the frame that ended the stall still said "lift", and the stall didn't count. The game was right.
- `stepsDrawn` alone would not have fixed it: it measures from the same wrong time. Don Dough's test uses it and had the same hole.
- `smudgy.spec` doesn't have the hole: it only asks for a stall of the drip's length after your move. Unchanged.

### Checks changed (old → new)

- `stranger.spec`, Soul Blade's stages: a missing stage excused by a listed stall (250 ms or more) that covers the stages' own times →
  `stepsDrawn` with `SOUL_SCENE`'s lengths, each stage read once its frame is drawn. The order is still checked; "done" is still optional.
- `zebra-home.spec`, Don Dough's challenge steps: first and last frame by the look's clock → by the scene's own `drawnAt`.
- Neither guards a rule in `docs/rules/eric.md`. No longer waits, nothing skipped.

| The page, in a local run | Old check | New check |
| --- | --- | --- |
| Stalled over the skewer / over "Relax" | fails, as on main / fails | passes / passes |
| That step hidden, no stall | not run | fails / fails |

New in `install.spec`: each page with its code refused and with its styles alone refused. All four fail on the old code.

### Every key size and what ran

Both pages, light and dark in turn, whole and centered at all eight: `notes/sheets/town-load-notice.png` on `claude/director-notes`.
Run here with main at 73014e090: typechecks, the app's unit tests, and the changed tests on both projects. CI runs every spec.

🤖 Generated with [Claude Code](https://claude.com/claude-code) · https://claude.ai/code/session_01JuCWRshzmtXVbFp1DSVm7i
