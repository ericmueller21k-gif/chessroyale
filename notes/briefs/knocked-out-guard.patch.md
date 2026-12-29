# Waits for Eric's OK: the languages guard's knocked-out card (Dec 29)

Main's run on b73f7fa8 had one retry: `languages-match.spec.ts` "Squads: knocked out" (es, laptop) measured before the card's XP and RP were
counted (three gains missing). It's the end pages' fault of Dec 28, fixed there in 1f3c1a874 with Eric's OK; this card was missed. Proven locally:
3 of 3 pass. Until then a retry on this one test is a known fault, not a PR's.

```diff
diff --git a/e2e/languages-match.spec.ts b/e2e/languages-match.spec.ts
index 78aa86687..51c130d24 100644
--- a/e2e/languages-match.spec.ts
+++ b/e2e/languages-match.spec.ts
@@ -26,7 +26,7 @@ measureScreens([
   scene("crowd-resigned", "50 v 50: the end page after a resign", counted(".es-head"), ["results", "match"]),
   scene("crowd-away", "50 v 50: the end page, removed for being away", counted(".es-head"), ["results", "match"]),
   scene("squads", "Squads: the end page", counted(".es-head"), ["results", "squads"]),
-  scene("squads-out", "Squads: knocked out", ".sq-out", ["squads"]),
+  scene("squads-out", "Squads: knocked out", counted(".sq-out"), ["squads"]),
   { ...scene("crowd-vote", "50 v 50: the opening vote", ".vote-screen", ["vote", "crowd"]), open: heldTimer },
   scene("crowd-unscored", "50 v 50: the end page, some moves not checked", counted(".es-head"), ["results", "match"]),
   scene("crowd-cut-left", "50 v 50: the end page after a cut", counted(".es-head"), ["results", "match"]),
```
