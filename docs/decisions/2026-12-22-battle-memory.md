# The closed town is let go again (Dec 22, 2026)

A tower battle held 41.5 MB of canvases on floor 1 and 53 on floor 2; the limit is 40 (Eric's phone reloading itself, Nov 27). Most of it
was the closed town: an old render kept the town's canvas element, and the canvas's own `getContext` (Town.tsx `shim`, the tests' pixel
reads) held the whole town. It read 4.7 MB on Dec 7 and 41.3 on Dec 9, and one commit on Dec 13 read 5.5: which render keeps the canvas
changes from commit to commit. So the call is to cut what the canvas holds, wherever it's kept: as the town closes, `getContext` comes
off and its two screen canvases are emptied. Now 5.6 and 17.4 MB; floor 2's extra is Big Boy's own effects, drawn ahead for his battle.
The limit stays 40.

The test ("memory across two floors") loses `@perf` and runs in CI: it measures memory, not frame rate, and this leak went unseen for two
weeks because CI skipped it.
