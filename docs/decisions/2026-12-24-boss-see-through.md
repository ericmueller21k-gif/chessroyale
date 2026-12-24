# A boss between the camera and you is drawn see-through (Dec 24, 2026)

The town's camera turns to face the row you stand against, so a boss out front can stand between it and you: he hid your pawn and only
its name tag showed. The director said yes to drawing him as the rooms draw their doors (`SHOP_FEEL.seeThrough`).

- Only while his body covers 30% of your own pawn, whole again under 27%, over 200 ms (`bossSeeOn`, `bossSeeOff`, `bossSeeMs`): a boss one
  square to your side covers about a quarter at most, unless he's wide.
- His body is a box measured from his art (`town/boss-body.ts`), not his picture, whose corners are empty. A new boss needs his line there:
  the typecheck asks for it and `boss-body.test.ts` says the numbers.
- His shadow, his words and his card stay whole.
