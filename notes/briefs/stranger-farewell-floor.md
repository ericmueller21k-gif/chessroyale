# The Stranger's farewell: never on another floor's fight (Opus, high, about 45 minutes; the `god-king` lane; targeted)

**Eric, Nov 30 (screenshot `notes/briefs/eric-floor11-nov30.png` on `claude/director-notes`):** on floor 11 the Stranger stood in
the floor room between that floor's bosses (the gingerbread man and the giraffe): "on floor 11 this mofo showed up on the screen. He
wasn't part of the battle tho, cause he shouldn't be ...very odd".

**What the code does today** (`packages/app/src/town/Town.tsx`, `farewellOf`, `floorShown`; `town/shops/tower-floor.ts`
`STRANGER_FAREWELL`; `unlocks.ts` `farewellDue`): his farewell plays in "the floor room you're going into while the server has it
pending (his first unlock's, until it has played to its end): back from his floor's battle, or any floor room you come up to after",
a fight floor's walk-in waiting for it and his unlock notice. So a farewell that didn't finish on the way back from his floor shows
up later beside another floor's bosses.

**The job (the director's call):**
1. **Why was it still pending on floor 11?** Find how a farewell is left unfinished after you beat him (left the room quickly,
   Continue tapped during it, the page hidden, a reload, the server not told). If it can be cut off by something a player normally
   does, fix that at its cause, so it plays where Eric wanted it: back in the room after his battle ("he would still be there until he
   stands there and says ... and walks to the way down", Nov 27).
2. **Never with another floor's bosses:** a pending farewell is shown only in a room with no other floor's bosses (back from a battle,
   or a fight floor before any of its bosses are drawn: check whether they're drawn from the room's first frame; the screenshot says
   they were). If a fight floor's bosses would be on screen with him, he isn't shown: the farewell is told to the server as done (no
   replay later) and his unlock notice still shows once, before the walk-in, as today.
Keep every one of Eric's guards; if one would change, stop and report.

**Prove it:** a focused check in the existing tower floor / Stranger e2e spec (a pending farewell entering a fight floor: never on
screen with that floor's bosses; the notice once; the server told) and one for the cause in (1); typecheck; the touched specs on phone.
`npm run frames:boss` isn't needed unless a move or animation changes.

**Finish:** push to `claude/stranger-farewell-floor`; decision note (about five lines); PR body to `notes/pr-body.md` on your branch
(under 30 lines: the cause, the fix, changed checks old → new). Don't open the PR or wait on CI. Commits end with only
`Claude-Session: <your session URL>`, no model name. American English. Never name the Hidden Boss.
