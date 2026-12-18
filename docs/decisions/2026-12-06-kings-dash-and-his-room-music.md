# The God King's empty charges row, and the Walk-up's room music (Dec 6, 2026)

- **Eric, on the God King in a 1v1 against Don:** "He still has this tiny little black line under him. I don't think we need that."
  The line was the "—" his charges row shows with no charges left (`BossDock.tsx`, the normal and the benched king). With none left
  the row now shows nothing (a no-break space, so the row keeps its height and nothing moves). The crowns still show while he has any.
- **Eric, in the Walk-up's top floor (his childhood room):** "this is an exception to the rule about changing the song, just like the
  Battle Tower." `ROOM_OWN_MUSIC` is `["tower", "recluse"]`: his room plays its own theme (`recluse-house`) as it shows. The hall and
  the landing have no theme (`music: null`), so the town's carries on there. Test: `recluse-building.test.ts` (his room's theme now plays).
