# The Bunny is silly and speaks English (Dec 22, 2026)

The subtitles ([2026-12-21-silly-subtitles.md](2026-12-21-silly-subtitles.md)) took every silly champion for one who only makes noises. The
Bunny is silly and talks, so once he was merged with them his own lines got the God King's words under them, or no text at all.

- **A silly champion can talk:** `talks: true` in `champion-voices.ts` (the Bunny's). `onlyNoise` there is the one place that decides who gets
  subtitles, for the voice, the bubble's place and the tests.
- **He says his own lines,** as a classic champion does. Power tips and Freeze items stay in the God King's words, as theirs do.
- **His lines have to teach.** Those that were charming but didn't say what to do ("He didn't even wipe his face. How odd.") were rewritten
  within the shared length, and the director reworded eight more. `silly-champions.test.ts` checks that each teaching line names its subject.
