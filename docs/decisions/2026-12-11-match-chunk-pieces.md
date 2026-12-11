# The match's code loads in pieces (Dec 11, 2026)

Brief: fix the cause of the match chunk's one long task (the Nov 17 and Dec 9 flakes, a frozen tap). A trace (phone, 4x CPU): about 3/4 of it was art painted at import in about 16 files (Nov 10's lazy-art guard counts animations, not parts).

**The call:** `match-load.ts` loads those files (every `characters/effects/` file, ten heavy figures) as their own chunks, then `kits.ts`, then the screens or solo: each its own task. Longest at 4x: 0.55–1.9 s → 0.13–0.2 s; at 1x 0.18–0.3 s → under 0.05 s.

**Why not per boss:** registries keyed by power, a boss loaded mid-way, art edits in every boss: more ways to break a match. Here no art changes, and all of it is in before a match shows.
