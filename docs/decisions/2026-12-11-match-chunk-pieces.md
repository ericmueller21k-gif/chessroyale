# The match's code loads in pieces (Dec 11, 2026)

Brief: fix the cause of the match chunk's one long task (the Nov 17 and Dec 9 flakes, a frozen tap). About 3/4 of it (phone, 4x CPU) was art painted at import in about 16 files (Nov 10's lazy-art guard counts animations, not parts).

**The call:** `match-load.ts` loads those files (every `characters/effects/` file, ten heavy figures) as their own chunks, then `kits.ts` and the screens or solo, all asked for at once after the shared helpers: each runs as its own task as it arrives. Longest at 4x: 0.55–1.9 s → 0.1–0.15 s. A load the page reloads for never settles (`lazy.tsx`).

**Why not per boss:** registries keyed by power, art edits in every boss: more ways to break a match. Here no art changes, and all of it is in before a match shows.
