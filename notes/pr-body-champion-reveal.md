# Opening a champion

Branch `claude/champion-reveal` (main with #1606 and #1607 merged in). Lane: targeted (no coins, no server). Note: `docs/decisions/2026-12-21-champion-reveal.md`.

**What a player sees change:** nothing yet. Only testers can play it: Settings, Testing, "Open a champion", or
`?champion-open=ninja:opal`. The shop will call `<ChampionOpen champion chroma onDone />`.

**What it is:** the board's own pawn, big, on its base in a spotlight. It stirs twice with light in its seam and is pulled off, its
hollow inside showing. The champion is a dark shape against his color's light, then lit. He raises his weapon, shouts, strikes and
stands, and his name, color, chance and Done come up. It takes about 4.5 s, a tap goes to the end, and reduced motion is a plain fade.
The rarer the color in `CHROMAS`, the bigger the light, so Royal and Stained Glass get the big one by themselves;
Stained Glass shines in five jewel colors. The light, stings and full-screen layer are the crate opening's.

**New text:** "Done", "<chance>% chance", "Opening…"; for testers "Open a champion", "Plays the opening for the champion and chroma
picked above, or a random one if none is picked.", "Open", "Play again".

**Shared code:** `sound.ts` gains `warmChampionOpen` (his voice plays through the Champions tab's `playChampion`); `CrateOpenStage.tsx` exports `animator`; `main.tsx` opens the scene from `?champion-open=`.

**Changed checks (old → new):** none. New: `e2e/champion-open.spec.ts` (plays, ends on the right champion and color by his pixels; a
skip at three moments shows the end at once and stays there; the tester's button; reduced motion), `champion-open.test.ts` (sounds, light, timing), and two `@perf` in `perf.spec.ts`.

**Run locally:** typecheck; the unit files the impact map names and the new one; the new e2e on phone and computer (4 passed). `@perf`,
the rarest color: at normal speed 3 of 257 frames over 20 ms, longest 33 ms; slowed 4x, the pull and flash, 4 of 47, longest 33 ms. The
measuring found a 1-second stall in the lift (the sting made on the page mid-show), now fixed. CI runs every spec: `main.tsx` changed.

**Stills** (`stills/champion-reveal`): three videos with sound, key frames, and every key size at the pawn, the lift and the
end, each cell checked by eye; also the Bunny and Reina at 360 × 640, from their own branches.

**For Eric to judge:** the sounds, which were measured but not listened to, and how smooth it is on his real phone.

**Also in the diff:** the shared slot for a champion's own effects (`champion-fx.tsx` and its test), the same commit as in #1619.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtvhHU8Z6tjP8gyt7R
