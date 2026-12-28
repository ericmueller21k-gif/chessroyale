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

---

# Every other spot that could hang the same way (Dec 28, line numbers as of main bbc67e9cd; read-only, no test changed)

**Result:** 6 other one-time routes and 51 lines with `unroute` or `unrouteAll` in the specs. I saw no hang at any of them. Six are worth a look if their test ever flakes, `champion-shop:138` and `crate-banner:517` first. I'd change none of them now.

**When it hangs** (a bare page, CI's Chromium 141)
- Only when the page's **last** route goes. With another route left on the page: 0 of 2,400 requests hung.
- `unroute` and `unrouteAll` do it too: 13 of 2,400 each, with the page asking every millisecond.
- The hung requests all started within about 3 ms of the switch-off. A slower machine could stretch that; I didn't measure one.
- A request sent after `await page.unroute(...)` returns is safe: 0 of 2,400.
- A request held by a route when that route is removed still gets its answer (0 of 60 hung), but its late `route.continue()` throws "Route is already handled!" if no other route is left. No spec removed a route while it held a request in the runs I checked for that (13 specs, phone, twice each).

**How I looked:** I ran the tests behind these spots with a logger loaded from outside the repo, which noted what each page asked around each switch-off. Some spots were passed only once, so "nothing seen" isn't proof.

## Worth a look if they flake (the page stays open and asks by itself close by)

| Spot | Asked meanwhile (ms from the switch-off) | Can it hang? | Spec named in eric.md |
|---|---|---|---|
| `champion-shop.spec.ts:138` | `GET /api/me`, the page's own re-read after a failed buy (-14, -42) | Yes, if they line up | no |
| `champion-shop.spec.ts:131` | the same (-68, -92) | Yes, less likely | no |
| `crate-banner.spec.ts:517` | `GET /api/locker` after a failed open (-20, -30, -283) | Yes, if they line up | no |
| `trades.spec.ts:326` | `GET /api/trades` and the trade (-60 to -76), `GET /api/live` (-24) | Yes, less likely | no |
| `scoresheets.spec.ts:65`, one-time | nothing of its own seen but the town's `GET /api/live` (-571) | Only if that poll lines up | no |
| `autochess-online.spec.ts:196` | the search, `POST /api/autochess/play` (-138, then the test's tap) | Only if a search lines up | no |

## One-time routes with nothing asked close by

Only a background poll (`/api/live`, `/api/status`) could line up, and these tests don't wait for one.
- `scoresheets.spec.ts:155`, `tutorial-crates.spec.ts:252`, `welcome-chest.spec.ts:233`, `:252`, `:271`. None is named in eric.md.

## The last route goes, but it can't matter

- **A page load comes next, before the test waits on a request** (it starts everything afresh): `autochess-online:222`, `boss-select:228`, `champion-shop:388`, `:439`, `:601`, `:824`, `fairplay:152` (eric.md), `friends:577` (after a wait), `front-door:67`, `home-layout:544` (eric.md), `home-ranked:346` (eric.md), `landing:151`, `profile:520`, `quests:363`, `:389`, `shop:2761` (eric.md), `xp:396` (eric.md). At `boss-select:228`, `home-ranked:346` and `profile:520` the page was asking right then.
- **The test ends there:** `install:55`, `profile:801`, `public-profile:818`, and the shared cleanup at `helpers.ts:370`.
- **Nothing of the page's own seen within 0.2 s; the next request is the test's own tap, after the await:** `battle-tower:632` (eric.md), `champion-capsule:73`, `champion-shop:368`, `crate-banner:534`, `profile:728`, `:746`, `:780`, `shop:1461`, `:2450`, `:2488`, `:2747` (shop: eric.md), `tower-party:652`, `xp:680` (eric.md).

## Another route stays, so it can't hang

`dungeon-save:162`, `:673`, `landing:912`, `profile:880`, `:984`, `:987`, `public-profile:403`, `:411`, `:550`, `:625`, `:668`, `:945`, `shop:2487` (eric.md).

"eric.md" means the rules file names the spec, not always that test.

## Two other things seen

- `dungeon-save.spec.ts:162` removes nothing: it passes a new function, and Playwright only removes a route given the same one. The route stays to the end of the test. It passes everything but GETs through, so I see no harm.
- `scoresheets.spec.ts:33` (the walrus's Forge) failed 1 of 3 on the phone, at line 54: the Forge button stayed greyed for 5 s. That is before its one-time route exists, so it isn't this. Cause not looked into.
