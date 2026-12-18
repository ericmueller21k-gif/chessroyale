# Alfil's "Mammoth Slam right after a queen is taken" test: the trigger asked again (Dec 14)

Main's run on 157a1b66 had `e2e/alfil.spec.ts:215` flaky: he took your queen while a Slam of his own meter was under way, and the
admin's trigger is refused while one is (`triggerUltimate`: `ultAt` set), so "the trigger took" failed. The test traded queens even
while a Slam was warned or under way (his recapture is the take). The fix is in the test. There's no queen trade while a Slam is pending. If a take
still comes while one is under way, the trigger is asked again each turn until it takes, and the Slam after it is the trigger's. The game
is unchanged. Test-only, light lane.
