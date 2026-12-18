# The Abominable Snowman, the Holiday Dungeon's mini boss (Dec 18, 2026)

Eric, Dec 18: "the mini boss that protects the gold present, it's an abominable snowman, it really just a glorified minion."

**Built (new files only; nothing shows him yet):** his sprite in the minions' style, about half again their height
(`packages/app/src/dungeon/holiday/abominable-snowman.ts`: `idle`, `walk`, `spot` with a roar), his three lines for each of a minion's two
moments (`abominable-snowman-lines.ts`), and his frames baked to one 7 KB picture with its sheet module
(`scripts/bake-dungeon-snowman.ts`), which a test keeps in step with the sprite.

**Frame rate (Eric, Dec 18):** a screen loads the one picture as the dungeon opens and picks frames from it. None of his art code runs
in the game, and nothing imports these files yet, so the app's bundle and frame are unchanged.

**Calls made:** a minion with no powers and no rules of his own. He is in `e2e/areas.json`'s `none` until a screen shows him.

**Open, for Eric:** his Maia rating, what the gold present gives, and whether he blocks it until beaten (the token maze's side).
