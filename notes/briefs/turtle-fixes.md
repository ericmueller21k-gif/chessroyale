# Brief: the Turtle's review fixes (#1861, Dec 27)

Opus at high, a fresh helper. Work on the existing branch `claude/champion-turtle` (plain commits on top, no rebase, no force-push). Read `notes/briefs/rules-common.md`, docs/areas/shop.md (champions), `docs/decisions/2026-12-22-price-shown.md`, `.claude/LESSONS.md`. About 30 minutes. The review said the odds, the roll and the art are right; leave them alone.

1. **The champion's buy says which champions the page showed.** A page opened before a champion goes on sale shows seven at 14.29%, and the server would charge its coins and roll eight. `packages/app/src/account.ts` (`buyRandomChampion`, ~1391) also sends the ids of the champions its odds are worked out from, the same list the odds window reads. `packages/server/src/api.ts` (~1318, POST /api/shop/champion) refuses a different or missing list with the answer the price check gives (PAGE_TOO_OLD), charging nothing, right beside `otherPrice` (`packages/server/src/champions.ts:44`), so after a retry has got its stored answer. Order in the list doesn't matter; a malformed one is refused, never an error page. Don't call the field `roll` (the test switch). Look at how the same page handles PAGE_TOO_OLD today and see that the player gets that message and the reload.
   Look for the same gap in every other caller of that route (tests, scripts, e2e helpers) and fix the calls.
   Tests on the server: a different list, a missing one, a malformed one: refused, coins untouched, no champion; the right list in another order is sold; a retry of a finished buy gets its stored answer although its list is old. One on the app's side: what it sends is the list its odds show.
   Update the Dec 22 note's line that says a change of who's on sale isn't checked, and docs/areas/shop.md's sentence on the buy.
2. `packages/app/src/characters/turtle-lines.ts:47`, `struck`: "Three rocks, with my best wishes!" → "Two rocks and my front gate!" (his strike is two stones, then the gate). Look for any other line that counts three.
3. `turtle-lines.ts:82-83`: "Tidy up!" → "Clean up!"; "Tidy as a castle!" → "Clean as a castle!" unless that repeats another line of his.
4. `packages/app/test/first-load.test.ts:1`: the comment's "seven champions'" → no number.

Leave the lines whose length differs from the God King's by a little: they fit.

Run: typecheck; the server's champion, price, welcome and permissions tests; `packages/app/test` whole; the line fit for the changed lines; `e2e/champion-shop.spec.ts` and `e2e/champion-open.spec.ts`, phone and computer. Then push, change the PR text `notes/pr-body-champion-turtle.md` on claude/director-notes (what players see: an old page is told to reload; the changed checks), and report to the director (session_01JuCWRvS8s1R844zXALBNfq) with the full sha. No PR comments, no waiting on CI.
