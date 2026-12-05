# God King sounds

Every God King sound is ours. The files here are his four sword-raise shouts, recorded by Eric in his own voice, and two sounds
made for the game. The rest of his sounds, and the boss battle's START!, are made in code (`src/characters/god-king-sounds.ts` and
`god-king-made.ts`) and have no files. Until Dec 3, 2026, eleven of them and START! were cuts from two CC0 packs. Each was replaced
by one made in code to the old one's measured shape (docs/decisions/2026-12-03-own-god-king-sounds.md).

| File | When | Source |
|---|---|---|
| shout-1.mp3 … shout-4.mp3 | he raises his sword: one of the four at random | Eric's own voice, recorded by him for the God King (Nov 20; Eric, Nov 21: "those are my own sounds. I made them with my own voice"), four short shouts cut apart and cleaned of hiss at their own pitch (`scripts/reel/music/voice_clean.py`, branch `claude/trailer-v2`) |
| slash.mp3 | each of his three slashes on the boss | Made for the game (a bright noise swish with a metallic ring, synthesized with ffmpeg) |
| leave.mp3 | holy light: he vanishes | Made for the game (a falling three-tone shimmer, synthesized with ffmpeg) |

Made in code, no file: his summon, appearance, bolt, the boss's hit, his cut-in, the Last Stand's warning, leap, crash, 25 slashes,
two grunts and death groan, his "can't", and START!.
