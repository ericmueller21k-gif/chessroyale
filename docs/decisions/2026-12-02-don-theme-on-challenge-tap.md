# Don Dough's theme downloads as you tap his Challenge (Dec 2, 2026)

Eric, Nov 29: "the moment you hit like challenge on a boss... it should start the download." Don's Challenge card in his back room
missed this: his theme was fetched only by his splash, about 20 s later, and on a slow device it decoded after the splash had gone and
was dropped, so his splash and his battle's start were silent (main's red on 2e4c6caa). Now the card's Challenge starts the download
(`roomMusicLoad`), and a theme decoded after the splash is gone is carried on by its battle if the battle is on (`splashMusic`); a
challenge called off still plays nothing. Story: docs/history/lessons.md, "Don Dough's music that never started".
