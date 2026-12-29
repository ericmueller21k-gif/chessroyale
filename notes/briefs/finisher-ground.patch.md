diff --git a/docs/areas/bosses.md b/docs/areas/bosses.md
index 6f9dfda6c..064da6750 100644
--- a/docs/areas/bosses.md
+++ b/docs/areas/bosses.md
@@ -1267,7 +1267,7 @@ Decision: `docs/decisions/2026-11-02-boss-result-layout.md`. Guard: `e2e/resign.
 
 - **Your champion's finisher (Dec 28):** alone against one boss (the town's and the dungeon's fights too), he drops in on a layer of his own
   (`components/Finisher.tsx`): three hits on a win, a hand up for your pawn on a loss. His frames and times are `finisher.ts`'s, the numbers
-  `FINISHER`; `ResultDuo` holds the boss up until the third hit. It plays once, on the page the battle was fought on. `&finisher` on a
+  `FINISHER`; `ResultDuo` holds the boss up until the third hit. What flies off his hits ends at the ground, above your name. It plays once, on the page the battle was fought on. `&finisher` on a
   boss end scene shows it. [2026-12-28-champion-finisher.md](../decisions/2026-12-28-champion-finisher.md). Tests: `e2e/finisher.spec.ts`.
 - **On a phone (Dec 24):** Play again is on the screen with two quest rows, whose room is kept from the start. First the gaps, the coin
   strip and the quest rows get smaller (end-screen.css, by the window's height). Then the boss and your pawn, together, give up only the
diff --git a/docs/decisions/2026-12-29-finisher-ends-at-the-ground.md b/docs/decisions/2026-12-29-finisher-ends-at-the-ground.md
new file mode 100644
index 000000000..efa82359c
--- /dev/null
+++ b/docs/decisions/2026-12-29-finisher-ends-at-the-ground.md
@@ -0,0 +1,8 @@
+# The finisher's hits end at the ground (Dec 29, 2026)
+
+On a boss win, what flew off the Baboon's, Reina's, the Turtle's and the Snowman's hits crossed your name on the end page: up to 28 px
+under the ground, where the name starts at 12. Found while building the T-Rex.
+
+- **One cut for every champion:** `Finisher.tsx` draws nothing of the hits below the feet line. Changing each champion's own effects
+  would have left the next one to make the same mistake.
+- On the boards nothing changes: there the effects already stop at the board's edge.
diff --git a/e2e/finisher.spec.ts b/e2e/finisher.spec.ts
index 9cd199f7c..c4db450eb 100644
--- a/e2e/finisher.spec.ts
+++ b/e2e/finisher.spec.ts
@@ -78,6 +78,35 @@ test("a win: he drops in, the boss falls on his third hit, and nothing on the pa
   expect(all.at(-1)!.boss).not.toBe(stood);
 });
 
+test("what flies off his hits is never drawn over your name under it (Dec 29: the Baboon's, Reina's and Turtle's crossed it)", async ({ page }) => {
+  await page.addInitScript(() => {
+    localStorage.setItem("hunchess.tutorial.dismissed", "1");
+    const w = window as unknown as { __under: { drawn: number; seen: number }[] };
+    w.__under = [];
+    const frame = () => {
+      const hits = document.querySelector<SVGElement>(".finisher > svg:last-child");
+      const name = document.querySelector(".es-level")?.parentElement?.getBoundingClientRect();
+      const parts = hits && name ? [...hits.querySelectorAll("rect, path")].map((e) => e.getBoundingClientRect()).filter((r) => r.height) : [];
+      if (parts.length) {
+        const layer = document.querySelector<HTMLElement>(".finisher")!;
+        const box = layer.getBoundingClientRect();
+        const cut = /100% - ([\d.]+)px/.exec(hits!.style.clipPath);
+        const end = cut ? box.top + (Number(cut[1]) * box.width) / layer.offsetWidth : Infinity;
+        const low = Math.max(...parts.map((r) => r.bottom));
+        w.__under.push({ drawn: low - name!.top, seen: Math.min(low, end) - name!.top });
+      }
+      requestAnimationFrame(frame);
+    };
+    requestAnimationFrame(frame);
+  });
+  await page.goto("/?scene=boss-win&finisher&champion=baboon");
+  await expect(layer(page)).toBeAttached({ timeout: 30_000 });
+  await expect(layer(page)).toHaveCount(0, { timeout: 20_000 });
+  const under = await page.evaluate(() => (window as unknown as { __under: { drawn: number; seen: number }[] }).__under);
+  expect(Math.max(...under.map((u) => u.drawn)), "his hits do reach that far down, so the check means something").toBeGreaterThan(5);
+  expect(Math.max(...under.map((u) => u.seen)), "and end above the name").toBeLessThanOrEqual(0);
+});
+
 test("a loss: he helps your pawn up, hits nothing, and nothing on the page moves", async ({ page }) => {
   await watch(page);
   await page.goto("/?scene=boss-loss&finisher");
diff --git a/packages/app/src/components/Finisher.tsx b/packages/app/src/components/Finisher.tsx
index 42406b27f..a080e5ed4 100644
--- a/packages/app/src/components/Finisher.tsx
+++ b/packages/app/src/components/Finisher.tsx
@@ -147,6 +147,8 @@ export function Finisher(props: FinisherProps) {
         // (His own hits, as on a battle's board, at the middle of the boss.)
         const tip = { x: at.x + (GOD_KING_BOX.x + c.tip.raised[0] * GOD_KING_BOX.size - fx) * s, y: at.foot + (GOD_KING_BOX.y + c.tip.raised[1] * GOD_KING_BOX.size - fy) * s };
         const mid = { x: at.bossX, y: at.foot - body * k * 0.52 };
+        // (Nothing of them is drawn under the ground: the player's name is right there.)
+        hits.current!.style.clipPath = `inset(-100vh -100vw calc(100% - ${at.foot}px))`;
         render(
           <>
             {plan.hits.map((h, i) => {
