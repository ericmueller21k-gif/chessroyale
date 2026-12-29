# Ready patch: Bramble's "whole" test waits until he has landed on the Boss Battle stage

**Status:** waits for Eric: `e2e/bramble-whole.spec.ts` guards his "don't want him getting cut off ever anywhere" (Dec 28).
On no work branch; made and tested on main 24b71512, Dec 29.

**Seen:** main 24b71512, one retry, 1536 x 730: over Santa's tile (4.9 px), the Stranger's tile and his own words.
**Cause:** a picked boss drops onto the stage from above in 420 ms (`dv-st-drop`). The test measured him right after the tap, on the way down.
At rest he's clear. **Forced:** the drop held at 40 and 60 ms for 3 s: today's test fails 4 of 4 with the same faults, the patched passes 6 of 6.

```diff
diff --git a/e2e/bramble-whole.spec.ts b/e2e/bramble-whole.spec.ts
index 108bdd4e1..5b2ffb020 100644
--- a/e2e/bramble-whole.spec.ts
+++ b/e2e/bramble-whole.spec.ts
@@ -198,6 +198,8 @@ for (const s of SIZES) {
     }
     await page.goto("/boss?nolanding&debug");
     await page.getByRole("radio", { name: "Bramble", exact: true }).click();
+    // (Once he has landed: he drops onto the stage from above it, and measured on the way down he's over the tiles. Dec 29.)
+    await expect.poll(() => page.locator(".bs-stage").evaluate((e) => !!e.querySelector(".bs-sprite") && !e.getAnimations({ subtree: true }).some((a) => a.playState !== "finished" && Number(a.effect?.getComputedTiming().endTime) < 5000)), { timeout: 10_000 }).toBe(true);
     await look("boss select", ["idle"]);
     await ctx.close();
     expect(found).toEqual([]);
```
