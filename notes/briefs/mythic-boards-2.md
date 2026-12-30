# Mythic boards, second look (Eric, Dec 30)

Eric saw the five in stills: "the boards, that's fine". Then: "Did they like move? ... for the Fire and Ice one, I was sort of more envisioning them having an effect together ... where they actually interact with each other than just being
split like that. But I'm not sure how we could do that. It doesn't need to be crazy, but just something that's kind of like, oh, that's cool, that's pleasant to the eye. Kind of the same for all of them." And on price: "250 coins for one".
Branch `claude/mythic-boards` (merge main in), stills on `stills/mythic-boards`. **Drawings and clips only, then stop**: nothing goes live before he's seen them move.

1. **Fire & Ice (the main one).** Fire and ice share the whole border and act on each other. Two or three ways, for example: the line where they meet slowly travels around the board, flames licking forward, ice crystals growing back behind it, a
   little steam and a few sparks right where they touch; or ice all the way around with fire running inside it, cracks glowing, then freezing over again. One slow cycle (10 to 20 s), nothing that flashes or pulls the eye off a move. Say which you'd pick.
2. **Each of the other four gets one small "oh, that's cool" moment** that comes now and then (every 15 to 30 s, never two at once): Starlight a shooting star along an edge; Firefly Garden fireflies drifting from one flower to another, a bud opening;
   Colosseum the torches catching one after another around the wall; Crown Jewels a gleam that runs along the gold and lights each stone it passes. Better ideas of yours are welcome.
3. The rules from `mythic-boards.md` stand: outside the squares, the board's size untouched, opacity and transform only, a few layers, still with reduced motion, 60 fps on a slow phone while pieces move. If Fire & Ice needs a little more than
   opacity and transform, show it with its measured cost.
4. **Clips he can watch:** one MP4 per board, 15 to 20 s, in a real game with moves being played, phone (390x844) and the whole computer page (1366x768), plus one close-up of a corner per board where the moment happens. Real speed.
5. **Price 250** on the shop mock-ups (basic boards are 150).

## When it's built (step 2), take these along from the board-per-color review (#1910)
- `board-buy.test.ts`: a board returned for coins leaves Black's place, and buying it again doesn't put it back on (no test fails today if that line in `returnItem`, purchases.ts, breaks).
- `accounts.ts` line 75 (server) imports `wearCopy` and doesn't use it.
