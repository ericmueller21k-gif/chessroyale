# The finisher: one added wait in a guard test (needs Eric's OK)

For #1875. Tested in the director's copy at 50199f65 plus this patch (result in STATUS). `boss-side.spec.ts` "every key size" measures the lose screen while the pawn is still knocked over. Apply on claude/champion-finisher after his yes, list it under "Checks changed" in the PR, full run, merge.

```diff
diff --git a/e2e/boss-side.spec.ts b/e2e/boss-side.spec.ts
index f650d7a23..a34fd6979 100644
--- a/e2e/boss-side.spec.ts
+++ b/e2e/boss-side.spec.ts
@@ -528,6 +528,8 @@ for (const [name, kit] of Object.entries(BOSS_KITS)) {
     await expect.poll(() => page.evaluate(() => (window as any).match?.phase.kind ?? "none"), { timeout: 30_000 }).toBe("results");
     // (His attack where he stands plays first, on a loss; then his victory, at rest.)
     await expect(page.locator(".results-duo")).not.toHaveAttribute("data-attack", /^(wait|on)$/, { timeout: 15_000 });
+    // (Then your champion helps your pawn up and goes: finisher.spec.ts. Measured once everyone is at rest.)
+    await expect(page.getByTestId("finisher")).toHaveCount(0, { timeout: 15_000 });
     await check("the result", () => result, () => kit.ch);
   });
 }
```
