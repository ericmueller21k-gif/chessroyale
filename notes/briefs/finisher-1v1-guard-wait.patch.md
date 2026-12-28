# One wait in a guard test, for Eric's OK (Dec 28)

`e2e/ranked-1v1.spec.ts` line 238, in "two players: one tap to queue, the vote on the game's own board…", the guard of "Tap a vote zone and
your pawn goes there, in every mode" (`docs/rules/eric.md`).

Why: on a phone the winner's champion now plays on the board for about 4.3 s before the end page. The test waits 5 s for that page, so a busy
runner could miss it. It passed both times here without this change. The vote's own checks aren't touched.

```diff
--- a/e2e/ranked-1v1.spec.ts
+++ b/e2e/ranked-1v1.spec.ts
@@ -238 +238 @@
-  await expect(black.getByTestId("es-title")).toHaveText("Victory!");
+  await expect(black.getByTestId("es-title")).toHaveText("Victory!", { timeout: 15_000 });
```
