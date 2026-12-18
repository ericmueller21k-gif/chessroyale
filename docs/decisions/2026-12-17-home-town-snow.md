# Chess Town's button snows with the town (Dec 17, 2026)

Eric: "let's have this on the main screen. Have it do a snowy one … for the night … have those only display for … however long the other snow is still set to last for in the town."

- While the town's snow is on (the same `snowOn` and `SNOW` window, `?snow=1|0` too), every look of both pictures is snowy. No new setting.
- Calls: one pass over the drawings (`townLook(ch, sky, snow)`): the ground turns to snow and each part's top gets a two-pixel cap, in the street's snow color tinted by the sky. The lights, the cloth, the pieces, the pawns and the bird stay bare.
- The snowfall is one CSS layer sliding down (a transform), still under reduced motion. Details: docs/areas/hub.md.
