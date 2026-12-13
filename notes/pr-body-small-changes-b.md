# Small changes, part B (Eric's week list, Dec 11 to 13)

Branch `claude/small-changes-b` (head 7c67ea83d). Lane: targeted (one server route added: `POST /api/tower/end`, for review). Stills: branch
`stills/small-changes-b` (every key size; light mode only, as no colors changed).

## What changed, item by item
- **Big Boy's block pop.** Each popping block's square played its own copy of the pop on the same frame, so 10 blocks were about ten
  times as loud. The board's effects layer (`BossEffect.tsx` `BoardEffects`) now plays one sound of a kind per frame, so 10 pops sound like 1.
  This covers every place he plays (solo, raids, his tower floor) and every boss's board effects.
- **The God King's crowns.** There is now a gap of a quarter of a crown between crowns (they used to overlap by 2 px). The crown row sits
  lower, by 0.3em (0.55em on a computer, where his feet hang lower in his frame). It moves by `translate`, so his unit's box and every line
  the guard tests measure stay put. His size is unchanged.
- **His menu's titles.** The cause was a white copy of each name 1 px to the right (a fake bold) plus a black shadow 2 of its pixels off,
  both multiplied by the menu's scale. At 2x the copy filled the letters' gaps. Now there is no copy, the shadow sits one of the letters'
  pixels off in whole screen pixels (`--gks`), and the window's corner is snapped to a whole screen pixel. The descriptions are unchanged.
- **"QUESTS" in its tab.** `pixelCentered`'s inline padding replaced the tab's own 14 px on the left, so the word sat 2 px from the
  tab's left edge and 15 px from its right. That padding now goes on an inner span (`QuestsWord`). It was already centered top to bottom.
  The same component is used on every end screen that has the box, the tower floor's included.
- **Tower shop.** The Pawn Pair costs 25, up from 14, and sells for 12 (half, rounded down). An item you hold now shows its tier line in
  place of "The seal pays half what you paid." "Finish your floor to sell it." stays.
- **The seal's lines.** He now has 10 buy lines, 10 sell lines, and lines for particular items, and he never says the same line twice in
  a row (`town/seal-lines.ts`, plain data). The God King's one-time hint wins over a buy line. The list called him a penguin, but he's
  the harbor seal (the clerk is the penguin).
- **The Clerk's sign.** "FRONT DESK" fits on one line on the counter's plaque. It is written the same way as "SHOP", drawn with the room so
  it moves and scales with it. It's a `low` sign, so the seal's tag doesn't drop under it.
- **"Start over" → "End run".** A new route, `POST /api/tower/end` (server `endTowerRun`), does the same end as a replace without
  starting a new run. Tickets and items go, the floors count to your best, and the run's row is deleted, in one all-or-nothing batch. It is
  refused, like a replace, while another floor of yours is under way or the run hosts a party floor in a room. The confirm reads "End your run
  on floor N?" with "You'll lose the tickets and items you have for this run…". You stay by the clerk and his card shows Start. Start no
  longer replaces a run: if a run was begun on another device, it says so and reloads the card. In a party the button stays greyed, as before.
- **50 v 50 at 900 × 700.** I measured it: the vote screen was 700 tall and every play phase 722, so the page grew a scroll as play began.
  At 900 to 1099 px the column was the slot plus a 328 px scoreboard-and-chat box, which ran 108 px past the board. That box now takes the
  room left beside the board (`contain: size`), so the screen is 700 in every phase. The cut screen is separate (822 at this size, before
  and after) and I didn't touch it.
- **Stripe line.** "You'll be redirected to Stripe for payment." now sits right under Pay, in live and test mode.
- **Test ladder.** A stale admin session now gets `staleAdmin` (a 401 with its "sign in again" line) in place of "Not found", and
  Settings shows that line under the greyed switch.

## Player-visible
Crowns spaced apart, crisp menu names, QUESTS centered, Pawn Pair 25, the tier line on items you hold, the seal's buy and sell lines,
FRONT DESK, End run, no scroll in the 50 v 50 at small computer windows, the Stripe line, and Big Boy's quieter pops.
Admins only: the test ladder's sign-in-again line.

## Checks changed (old → new)
- `e2e/battle-tower.spec.ts`, "the clerk's Start, the elevator…": "Start over" greyed → "End run" greyed.
- `e2e/battle-tower.spec.ts`, "no Last Stand on a floor; a free leave…": the confirm "Start over from floor 1?" → "End your run on floor 1?",
  and new checks: End run ends the run, you stay in the lobby, the card shows Start with End run greyed, and the server holds no run.
- `e2e/battle-tower.spec.ts`, "the seal's shop v2": added checks for his buy line, the held item's tier line and his sell line.
- `packages/server/test/test-ladder.test.ts`: a stale session was "not 200" → 401 with `STALE_ADMIN` (GET and POST).
- `packages/server/test/accounts-audit.test.ts`: the three test-ladder rows "none" (404) → "json" (401 with the line).
- Added: `server/test/tower-shop.test.ts` "the clerk's End run…" (ends with tickets and items taken, best kept, a retry gets 404, its own
  floor under way doesn't stop it, a party floor in a room does); `e2e/profile.spec.ts` Stripe (the line right under Pay);
  `e2e/boss-result.spec.ts` resigned (QUESTS's room equal both sides, the tab's own padding kept); `e2e/bigboy.spec.ts` tall tower
  (one `bigboyPoof` for all the blocks popping).
- **docs/rules/eric.md guards:** none edited. `battle-tower.spec.ts` also holds the "pawn drawn sharp" guard test, which is untouched;
  only the tests above changed. The crowns move by `translate`, so the boxes the column-rule and whole-on-screen guards measure don't move.

## Tests run
Typecheck clean. Unit tests for app, server and core: 6832 passed after the audit row fix. The failure of `ci-select` was my uncommitted
throwaway specs, now removed. e2e run locally against a local server: the Stripe test (phone and computer), boss-result resigned, Big Boy's
tall tower, and the tower's shop, clerk and free-leave tests. All passed.

## Not done, or for the director
- I didn't take stills on a tower floor for the crowns and menu. It uses the same dock CSS as Boss alone and raids, which are in the stills.
- The town frame-rate rule: the lobby now writes one more sign each frame (the room already writes two). I didn't measure it; the
  director can ask.
- The sideways tablet's 50 v 50 page is 1025 tall at 1024 × 768 (its scaled 1366 layout). That's the other part's tablet item.

### Fix after CI (director)
- `e2e/town-street.spec.ts`, "the Battle Tower: its door opens the lobby…": the clerk's "Start over" greyed with no run → "End run" greyed
  with no run (the button's new name; battle-tower.spec had been changed, this spec was missed; shard 5 failed on both projects).

## Crowns on a computer
Eric (Dec 11) said the crowns under the God King were too close together. On a computer they still pressed against his boots, had only a
hairline between them, and looked tiny next to him. They now look as they do on a phone: each crown is about a fifth of his height, with
the phone's spacing between crowns and under his feet. This holds at every computer size and tablet across, because the crowns grow with
his own size (`--king-k`). The change is CSS only, in `.screen.game .gk-unit-charges` (styles.css, from 900 px): `scale` from their top and
a `translate` downward, both multiplied by `--king-k`. His unit's box and the lines it sits on don't move. Phones are unchanged.
- Measured in Boss alone, as a share of his drawn height (crown width / gap between crowns / gap under his feet). Phones: 0.20 / 0.044 /
  0.028. Computer before: 0.08–0.12 / 0.017–0.026 / 0.003–0.022. Computer after: 0.20 / 0.044 / 0.027 at 1024, 900, 1366 and 1920.
- Stills on `stills/small-changes-b`, in `small-changes-b/crowns-2/`: `{alone,raid,tower}-{before,after}.png`, each a crop round him at
  every key size, shown at 2x. A tower floor is covered this time.
- Checks: typecheck clean. `e2e/boss-dock.spec.ts`, `board-layout.spec.ts` and `boss-character.spec.ts` all pass on phone and computer,
  run locally. No test was edited.
