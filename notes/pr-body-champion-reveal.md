# Opening a champion

Branch `claude/champion-reveal`, on the champions' base (`claude/gallant-hamilton-laoi45`), so that merges first. Lane: targeted (no
coins, no server). Note: `docs/decisions/2026-12-21-champion-reveal.md`.

**What a player sees change:** nothing yet. Only testers can play it: Settings, Testing, "Open a champion", or
`?champion-open=ninja:opal`. The shop will call `<ChampionOpen champion chroma onDone />`.

**What it is:** the board's own pawn, big, on its base in a spotlight. It stirs twice with light in its seam and is pulled off, its
hollow inside showing. The champion is a dark shape against his color's light, then lit. He raises his weapon, shouts, strikes and
stands, and his name, color, chance and Done come up. It takes about 4.5 s, a tap goes to the end, and reduced motion is a plain fade.
A rarer color has a bigger light. The light, stings and full-screen layer are the crate opening's.

**New text:** "Done", "<chance>% chance", "Opening…"; for testers "Open a champion", "Plays the opening for the champion and chroma
picked above, or a random one if none is picked.", "Open", "Play again".

**Shared code:** `sound.ts` `playKing` and `warmChampion` take an optional champion (the same without one); `crateSoundsReady` takes an
optional list; `CrateOpenStage.tsx` exports `animator`; `main.tsx` opens the scene from `?champion-open=`.

**Changed checks (old → new):** none. New: `e2e/champion-open.spec.ts` (plays, skips, ends on the right champion and color by his
pixels; the tester's button; reduced motion), `champion-open.test.ts` (sounds, light, timing), and one `@perf` in `perf.spec.ts`.

**Run locally:** typecheck; the 7 unit files the impact map names or that this adds (150 passed, 4 skipped); the new e2e on phone and
computer (3 passed). `@perf` at normal speed, the rarest color, phone: 0 of 259 frames over 20 ms, longest 17 ms; an earlier run had
one of 33 ms. One frame of about 65 ms falls before the first beat, while nothing moves. CI runs every spec, because `main.tsx` changed.

**Stills** (`stills/champion-reveal`): two videos with sound (made before a 0.1 s longer still start), their key frames, and every key
size at the pawn, the lift and the end, each cell checked by eye.

**For Eric to judge:** the sounds, which were measured but not listened to, and how smooth it is on his real phone.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRtvhHU8Z6tjP8gyt7R
