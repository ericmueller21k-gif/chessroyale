# Waits for Eric's OK: `e2e/town-chat.spec.ts`, the "chat off" test's held request

**The flake.** After Bo turns chat on, the test waits 12 s for Ann's line. Now and then Bo's fresh ask (`GET /live?town=0`) gets no answer and times out after 10 s, so the line never comes.

**The cause is the test, not the game.** It holds one of Bo's asks with `bo.route(..., { times: 1 })`. Once a one-time route is done, Playwright (1.56.1) turns the page's interception off. The fresh ask goes out at that same moment, and is sometimes left hanging.

**The numbers** (throwaway copies, never committed; phone, CI's Chromium 141; Dec 28)

| | `times: 1` | held once by hand |
|---|---|---|
| The race alone (a held ask let go as a fresh one goes out): fresh asks unanswered | 46 of 900 | 0 of 900 |
| The test's full steps: failures | 1 of 14 | 0 of 14 |

The one full-steps failure is the same as the recorder's: the ask with `town=0` failed after 10 s. The full steps alone are too few to prove it; the race is the proof.

**The change.** The same ask is held at the same point, by a flag instead of `times: 1`, so interception stays on. No check changes.

```diff
diff --git a/e2e/town-chat.spec.ts b/e2e/town-chat.spec.ts
index d5225a1fb..8f918eecd 100644
--- a/e2e/town-chat.spec.ts
+++ b/e2e/town-chat.spec.ts
@@ -938,12 +938,17 @@ test("chat off (Dec 3, the town audit's S3): a signed-in account that hasn't tur
   let answer!: () => void;
   const asked1 = new Promise<void>((r) => (asking = r));
   const answered = new Promise<void>((r) => (answer = r));
+  // (Held once by hand, not `times: 1`: that turns the page's interception off as the held ask is let go, and the fresh ask, going out just
+  // then, sometimes got no answer at all.)
+  let held = false;
   await bo.route(/\/api\/live\?.*town=/, async (route) => {
+    if (held) return route.continue();
+    held = true;
     const res = await route.fetch();
     asking();
     await answered;
     await route.fulfill({ response: res });
-  }, { times: 1 });
+  });
   await asked1;
   await bo.getByRole("button", { name: "Turn on chat to type.", exact: true }).click();
   await bo.getByRole("dialog", { name: "Turn on chat?" }).getByRole("button", { name: "Turn on chat", exact: true }).click();
```
