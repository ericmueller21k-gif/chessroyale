# A tower floor's battle plays all its bosses' themes in turn (Dec 20)

- Eric: "it should create a loop of those 3 songs, and they kind of just fade in and out of each other... Just stack them next to each
  other with like a fade in and fade out to the next one on repeat for whatever the bosses are."
- Built: a playlist on the music player (`MusicBattle.playlist`). It starts with the floor's kept pick (Nov 19's `pickFloorTheme`, so
  its variety still decides what you hear first), then the others in board order. Each theme plays one pass (intro, then its loop
  once), and the next starts from its top at that end, both fading over `MUSIC.crossfadeMs`.
- Call made: 2.5 s for the crossfade, the middle of the brief's 2 to 3 s.
- Call made: the crossfade starts at the pass's end, so every theme is heard in full; a loop runs on into its own top as it fades.
- Call made: a party floor's battle played its focused boss's theme, restarting on every change of focus. It now plays the same
  playlist, its first pick kept per match in the tab.
- Special music: no boss in the tower's pool switches themes mid-fight. The Hidden Boss's branch still comes first; Birdie isn't in
  the pool, and Nov 19's rule (a floor skips his ult's music) stands. The Stranger's Gravity Well dips the whole music bus as before.
