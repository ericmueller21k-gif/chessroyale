# Three tests that needed a second try on main

Read `notes/briefs/rules-common.md` first. Lane: light, unless a cause turns out to be in the game. About an hour.

None is a guard test. Each passed on its retry on a busy GitHub runner. Find out why, by reading and by making the machine slow
(a route that answers late, CPU throttling through CDP), then fix the cause. Never a longer wait alone, unless the wait really was too short
for what it waits on, and never a check taken out or loosened without saying what it still guards.

1. `e2e/front-door.spec.ts:167` phone (main's run 53122522900): "soft" pops: expected more than 3, got 2. The bots' 99 pops are limited by real
   time (`packages/app/src/screens/Queue.tsx`, about line 113), so a slow machine that draws them in few frames plays few. What the test should hold:
   the pops are limited, quieter and muted, whatever the machine's speed.
2. `e2e/tutorial-crates.spec.ts:314` phone (the same run): `tapToCrate` taps for 20 s and the crate's layer never opens. Is a tap lost by the game
   (a player would meet that too: fix the game), or does the test look too early? The picture is held back on purpose in this test.
3. `e2e/champion-shop.spec.ts:785` desktop: an older retry nobody has read. Run it slowed down and see what gives; if nothing does in about 15 tries, say so.

Prove each: it fails slowed down before, passes slowed down after, and passes three times at normal speed. One local e2e run at a time.

Push to your outcome branch; don't open a PR. Put the PR body in your last message (rules-common has its shape), with the changed checks old → new.
