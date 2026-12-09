# A boss's battle starts loading at the Challenge tap (Dec 9)

Model Fable (Eric chose Fable for the rooms job), effort high (the battle's start flow; a stall here drops frames in an intro).

## Eric's words (verbatim, Dec 9, about 1:30 a.m. Central)
"when you talk to a boss and like you hit challenge, the moment you hit challenge, it can probably just start loading it in the background."
And: "loading screens, if we can't load in the background, or if we can't load during, like, a clever spot, like on an endgame screen,
loading screens are preferred over any time a frame is dropped."

## Today
A room loads at "Go in" under the black, and the tower loads ahead on a floor's result. A boss's battle starts loading only when the
intro's transition covers the screen, not at the Challenge tap (the main rooms helper's finding, claude/rooms-engine).

## The job
1. From the code: what the battle needs before its first frame (its chunk, the board and pieces' pictures, the boss's sprites and sounds,
   engine workers, the server's match), and what starts when today. Read docs/areas/ for the boss battle and the match first.
2. Start every one of them at the Challenge tap, in the background, without dropping a frame of the intro (spread across frames, or
   off the main thread). The battle shows when both the intro and the load are done; if the load is late, a short card, never a stall.
3. Prove it: the time from the intro's end to the battle's first frame, before and after, and the intro's frame times (no new long
   frames). One check added to an existing spec (boss-challenge.spec.ts) that fails before and passes after.
4. Nothing else changes: same intro, same battle.

Branch: claude/challenge-loading from main. Do not edit packages/app/src/world/ or town/shops/ShopRoom.tsx (the rooms helper is in
them; if you must touch ShopRoom, tell the director first). Push at each real step. When done: PR body in notes/pr-body.md (short),
send_message the director (session_01JuCWRuPpvjpkJLcU3sM3cR) with the head, and stop.
