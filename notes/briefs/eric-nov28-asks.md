# Eric, Nov 28 (evening): asks and notes

Done today: #1047 banner OK'd ("banners look fantastic") -> merging; ledger backfill OK'd -> RUN (184 legs: item 175, keys 1, shop 5,
token 3 = 8; 3 ledger ids; exactly as expected); Battle Tower music -> #1052.

Queue (in order after the town follow-up, unless Eric lets high jobs run beside Fable):
1. **Crowd vote reset, no pawn march** (Opus high, targeted): between vote rounds the 100 pawns walking back lags. Eric: once the vote's
   done, reset; when the new vote starts the pawns vanish from the center and pop up at the two sides (top and bottom), staggered over
   about 1.5 s. No movement animation. Reuse an existing pop/fade (simple beats flashy).
2. **Hollow's ride: dark smoke cloud** (item-builder, Opus high, the art API): the light bulb "looks really cheap". Replace with a
   small dark cloud he sits on, like the smoke he throws on the board, leaving a little dark trail. Stills to Eric.
3. **Boss moments, every boss consistent** (characters, Opus high): every boss needs a strike animation (the God King save /
   strike; missing ones fall back to the default slash), a defeat collapse for the end screen, and the rattled (nervous) loop.
   Today: rattled is boss-beats.ts `mood` (3+ pawns down -> rattled loop, back when the position recovers: what Eric suggested).
   Full set (idle..victory incl. rattled, defeat): Ginger, Boingo, Grex, Hollow, Alfil, Chub & Chirp, Smudgy, Moo, Puddles, Babur,
   Folio, Timber, Dash, Don Dough, Birdie. Missing the set: Big Boy, Sawyer, Wrangler, Chandy, The Stranger (check), Hidden Boss
   (own system). Strike: check each kit's `strike` mapping. Audit table first, then build.
4. **After the town phases:** a Fable audit of the rest of the game (Squads, 50 v 50, ...) for optimization: "rock solid".
Notes (not now): Star Rider + some weapons sink into the star instead of floating over it; ride sound pack to finish; check whether
the bosses' chat with each other in town was built.
Stripe: test key saved Nov 25; payments PRs 1-6 merged; checkout (PR 8) not built yet. Eric's side: LLC paperwork, Access bypass for
/api/stripe/webhook, the test webhook endpoint + whsec secret, Stripe Tax, support@ routing.
