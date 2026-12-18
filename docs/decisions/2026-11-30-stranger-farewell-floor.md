# The Stranger's farewell: never beside another floor's bosses (Nov 30, 2026)

Eric, Nov 30 (floor 11): "this mofo showed up on the screen. He wasn't part of the battle tho, cause he shouldn't be ...very odd".
- **What he saw:** the farewell played, then stopping its page watch at its end also set its clock back to the start, so he stood on the boss's mark again, all through floor 11's walk-in. Now, played to its end, he's dropped from the room (Town.tsx `floorShown`), and the scene never draws him once a floor's walk-in has begun.
- **Why it was pending on floor 11:** a farewell is pending from the unlock until it plays to its end. Eric's unlock most likely came before the farewell shipped (Nov 29), so his next floor room played it. The normal-play way to cut it off was going up the elevator (or down) as he talked. Those ways out now wait, greyed with "The Stranger has something to say first.", until he's gone.
- **Calls:** a reload or another device still plays it in the next floor room, before that floor's bosses come out (the Nov 29 design). A party's START isn't held (the leader's tap walks everyone): that floor plays it in the next room.
