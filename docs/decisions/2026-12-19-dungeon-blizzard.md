# The blizzard on the maze's last stretch (Dec 19, 2026)

Eric, Dec 19: "a blizzard starts ... more snow, more flurry as you go ... until like your pawn is basically invisible and you can
barely see what's happening." The director: simple beats flashy, reuse a snow effect, keep the frame budget on a phone. Step 2 of
Santa's arrival. Page: [dungeon-tokens.md](../areas/dungeon-tokens.md), "The blizzard".

The calls:
- It goes by your row: nothing at Holly, full at the workshop's door, a twentieth a row. A slide still builds it tile by tile.
- No new effect. The engine's one snowfall is made at the storm's size (2,400 flakes) with the world, and a new uniform shows a share
  of them (`Engine.snowShow`): 500, the maze's own, until it blows. The town's snow is unchanged.
- "Basically invisible" is the engine's fog drawn in round the pawn (`setFog`, a negative start), plus a white veil over the canvas
  whose opacity alone changes. The veil stayed under half white at first. After the director's look at the game it ends near
  white (0.85) and the fog ends 2.2 tiles out, with the extra white held back to the last two rows (`veilAt`), where the pawn
  was still plain. The lit tiles there are faint. That is the cost of "basically invisible", and it's one number to ease.
- The fog and the veil come on by the blow's square: the first half of the walk mostly snows harder.
- The fall's speed isn't changed. The flakes' places come from the time and the speed, so a new speed would jump every flake.
- All three are written when your row changes. A frame only compares two numbers.
- Trees past the nearer fog aren't drawn, so the storm costs less to draw than the calm.
