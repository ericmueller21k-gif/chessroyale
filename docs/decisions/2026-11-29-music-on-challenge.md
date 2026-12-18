# A boss's music loads when you challenge him (Nov 29, 2026)

Eric: "the moment you hit like challenge on a boss, when you interact with it, it should start the download... then it would be
finished by the time the fight loads up." The town now fetches only its own music (its theme and solos, about 4 MB); every boss
theme (about 44 MB, fetched after the town's first frame since Nov 12) is fetched as his splash starts, as you head for his door, or
as his battle is picked in Boss mode, and kept on the device as before (`brc-music`). A first fight's music can start a few seconds
late; the battle never waits for it (`MUSIC.splashHoldMs`).
