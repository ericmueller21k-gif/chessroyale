# Squads' three tips start once the round's card has gone (waiting for Eric's OK)

Job 4 of `first-hour-fixes.md`, left out of that PR: it changes a check in a guard test (`docs/rules/eric.md`, the Squads coach marks).
Written against main at d0539ea55. It typechecks. The changed browser test hasn't been run. Save the block as a file and `git apply` it.
`docs/areas/squads.md` (the coach marks, "from the round's intro") needs the same change.

```diff
diff --git a/e2e/squads-three-boards.spec.ts b/e2e/squads-three-boards.spec.ts
index d00af65b2..007a3007b 100644
--- a/e2e/squads-three-boards.spec.ts
+++ b/e2e/squads-three-boards.spec.ts
@@ -304,9 +304,11 @@ test("the coach marks: three, one at a time, a tap goes on; never over your turn
     await expect(marks).toHaveCount(0);
   };
   await relayLobby(page, "&coach");
-  // (From the round's intro, before the first move.)
-  await expect(page.locator(".cm-text")).toHaveText("Tap here for settings, like Quick board jump.", { timeout: 60_000 });
+  // (Not over the round's card, which explains Relay: they start once it has gone, Dec 23. You move first here, so after your move.)
+  await expect(page.locator(".sq-banner-rules").first()).toBeVisible({ timeout: 60_000 });
+  await expect(marks).toHaveCount(0);
   await throughTurn("settings");
+  await expect(page.locator(".cm-text")).toHaveText("Tap here for settings, like Quick board jump.");
   await run(false);
   // Not ticked: they come back at the next lobby's Relay.
   await relayLobby(page, "&coach");
diff --git a/packages/app/src/screens/SquadsMatch.tsx b/packages/app/src/screens/SquadsMatch.tsx
index 5a6b2aacc..2cf780e24 100644
--- a/packages/app/src/screens/SquadsMatch.tsx
+++ b/packages/app/src/screens/SquadsMatch.tsx
@@ -498,12 +498,12 @@ export function SquadsMatchScreen({
         exit={exit}
       />
       {/* The first-time tips (Nov 5, round 2): at a player's first Relay, once per device. Never over your turn (the playtest's item 9, Dec 17):
-          while you have a move to make, on any board, they step aside, and come back at the same tip once it's made. They show from the
-          round's intro, before the first move. */}
+          while you have a move to make, on any board, they step aside, and come back at the same tip once it's made. They start once
+          the round's card has gone, so it can be read (Dec 23; they lay over it before). */}
       {/* (Beside the match view, never in it: that is made again for each board it shows, so the jump to your next board, just after your
           move, took the tips back to the first and unticked "Don't show these again". Dec 23.) */}
       {vm.format === "relay" && mySide !== null && (
-        <CoachMarks code={client.code} at={coachStart()} paused={!client.me?.botPlays && !!dutyOf(vm, me) && !vm.visible[me ?? ""] && !vm.locked.includes(me ?? "")} />
+        <CoachMarks code={client.code} at={coachStart()} paused={vm.state === "break" || (!client.me?.botPlays && !!dutyOf(vm, me) && !vm.visible[me ?? ""] && !vm.locked.includes(me ?? ""))} />
       )}
     </>
   );
```
