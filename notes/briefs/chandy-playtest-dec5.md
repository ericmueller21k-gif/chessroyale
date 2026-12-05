# Brief F: Chandy, Eric's playtest (Dec 5, solo Boss alone on his iPhone)

Opus, effort high (a boss's rules, animation and timing), boss lane (targeted + boss kit + one quick fresh review). Eric's stills:
notes/assets/eric-dec5/chandy-*.png (move 29, 31, 33 and the results screen). His words, Dec 5:

- *"The Gator doesn't need to lock on once he's upgraded, and he keeps locking on to pieces. So once the game sees he's got all of his
  upgrades, just stop locking on."* → a rule change (his own design, Nov 24 hunt): once every upgrade is earned (`marked` full, 5), no
  new lock and no hunt steering; the meter's shots go on. packages/chess/src/bosses/chandy.ts (`lockEnds`, `lockOrder`, `steerPick`),
  the server's copy if any, the board layer (components/Chandy.tsx). Unit test; the boss kit.
- *"He said upgrade online, even though he already had all of his upgrades ... he doesn't need to say locked anymore in any other quotes
  once he's upgraded all of his stuff."* → characters/chandy-lines.ts `power` / `powerHit`: none of the upgrade or lock lines once full
  (find what fires "Upgrade online." at full: a wrong event, or the meter's shot using `power`; give the shot its own lines if needed).
- *"Every time he locks on, he jumps down on the board ... it gets a little repetitive. He can still do his jumping for other stuff ...
  If he's standing to the left of the board because it's a desktop, he can always just stand still and do his normal pointing animation
  and lock onto a piece."* → the lock-on is pointed from where he stands, on every screen (phone dock, computer side); his jumps stay for
  the other moments.
- *"His gun, right before he seems to make a decision for his move, it seems to revert to the original gun ... more like probably 30
  frames ... The upgraded gun should be persistent through all of his animations, whatever his current upgrade status is."* → find the
  animation (the "thinking" pose before his move, or a frame set without `stages`) drawn with stage 0, and make every pose read the
  current stage. Watch it frame by frame with real taps (`npm run frames:boss`).
- *"Look at how he gets squished there"* (move 31: drawn into the board's left edge on the phone) and *"if he's doing something with a
  piece on the left, but it's on mobile, and he can't go to the left because there's no room, then he should be standing to the right
  where there's room and pointing ... redrawing him so he faces the left."* → for Chandy here: wherever he points from, he stands where
  he fits whole, facing the piece. The rule for every boss is job G (notes/briefs/boss-room-every-size.md): build Chandy's so G can reuse it.

Every key size (`node scripts/key-sizes.mjs`), still for Eric per platform. Push at each step; PR body to notes/pr-body-chandy-dec5.md.
