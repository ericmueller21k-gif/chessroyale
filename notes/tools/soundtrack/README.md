How the whole tracks at /soundtrack were made (Dec 30, 2026). The paths inside point at the helper's scratch folder: change them.
1. `git worktree add <tv2> origin/claude/trailer-v2`, apply `town-and-phases-wav.patch` there (keeps the WAVs).
2. `one.sh <id>` renders a song's intro and loop (ids as themes.json; `town`; `recluse`). Two at a time at most: more runs out of memory.
3. `cmp.py` checks each render against the game's own MP3. `build.py [id ...]` joins the whole tracks (-16 LUFS). `joins.py` measures each join.
4. In the game's repo: `npx tsx scripts/soundtrack.ts <folder of WAVs> [id ...]` makes the tagged MP3s, the covers and the list's numbers.
The Stranger is built from the game's own file (the singer's recordings are private).
