# The Stranger's Gravity Well: the look (Dec 10, 2026, round 2)

Eric, Dec 10: "he takes a tiny little glowing purple orb, and he lobs it ... into the center of the board ... forces its way inside of
the board, and then it shoots a rippling effect ... these purple things are shooting out from different directions, and then it starts
forming this bubble ... holds his hands outward ... brings them each in a little ... the final squeeze ... dissipating from the base of
the board ... up until it reaches just the tip." And the bar: "matching the same sort of ... graphical quality of where his other ult is".

What was built is in `docs/areas/bosses.md` ("Gravity Well's scene"). The helper's calls:

- **Drawn like the storm.** The beams, the dome, its fade and the orb are rendered offline (`scripts/well-art/render.py`) at the
  storm's pixel size, in one ten-color black-light palette with the storm's own dithering pass, and played back from three sheets.
- **The dome's shape.** The board is seen from above, so a true dome would be a flat disc. Its foot is a rounded square just past the
  board's corners (the whole board is inside it) and its tip is lifted up the screen, so its meridians and rings read as a dome. It
  reaches 12% past the board's left, right and bottom and 20% above it, over the foot of a phone's boss bar.
- **Its length is 9.3 s** after the banner (the storm's is 10 s): the lob 1 s, into the board and five ripples 2 s, the beams and the
  dome 1.2 s, three pushes 0.75 s apart, the squeeze, about 0.6 s with the pieces landed, the fade 0.8 s.
- **He stays where he stands** by the scene drawing its own figure exactly over his (the storm's way of starting his hop), so his own
  figure is hidden for the scene and `pm-stay` is gone from its screen. The e2e now checks the figure is over his to 1.5 px through the
  banner and never moves.
- **The pulled pieces are drawn under the dome,** in the board's layer, so they don't change shade as they land. Each push takes them
  10%, 24% and 42% of the way with a lurch past it and a slip back; the squeeze takes them the rest.
- **The color pulse** is the dome's own frame added over itself, once for a push and twice at the squeeze: no extra art.
- **The page's shade** is the storm's, on from the beams and off as the fade begins, so it is gone before his own figure shows again.
- **His line** ("My world pulls harder than yours." / "Closer. All of you.") is said as his hands go out. Placeholders for Eric.
- **Eric's review of the first cut (Dec 10): "I really have nothing to change other than maybe the pulses that go out to the board.
  Right now they're more of like a solid color ... true to how the actual dome looks ... a little like character or texture ... other
  than that, it's actually perfect."** The first cut's ripples were the storm's plain rings in purple. They are now drawn offline as
  the rest is: one ring of the dome's own skin (its wisps as streaks along the ring, a bead where each meridian crosses it, a thin
  dithered wake), 12 frames played from a third small sheet on one canvas, forward as a ripple runs out and backward as one is drawn
  in with a push.
- **Its sounds, from the same review ("it needs to have like a pulse ... the gator ... one of his guns uses some sort of pulse sound.
  We could probably pull from that for inspiration"):** seven new sounds in his own file, synthesized as his others are, each a tone
  whose level throbs: the orb thrown, forced into the board, each ripple, the beams rising into the dome, each push, the squeeze, the
  fade. The orb lighting in his hand keeps his blades' ping and his hands going out his hum. Eric said he may make a sound himself:
  these are in until he does, and `notes/assets/gravity-well/round2/gravity-well-sounds.wav` plays them at the scene's beats. Nobody
  has listened to them yet: they were checked by their numbers only (length, peak and loudness under a move's).
- **The sounds, redone (Eric, Dec 10, after hearing them: "The graphic is sick. The sound is terrible ... too goofy").** He heard two
  new sets, lightning and dark synth, then asked for a mix: the lightning set's surges on the ripples and the synth for the rest. Then
  "the first two sounds ... when he throws it, when it lands ... way too goofy", with the fade kept on the synth and tapering out. Of
  two new tosses and landings he picked the synth one ("1 is good. Let's push that"). Now: the toss is one dark synth note swelling;
  the landing is a deep boom and a low chord hit; each ripple is an electric surge (a bass hit, a crack, crackle, thunder); the beams
  are his chord opening up as the crackle thins; each push is a deep "wub"; the squeeze is a heavy hit and a chord stab; and the fade
  is the chord tapering away. The sketch he heard also held a pad under the dome. His sounds stay under 1.3 s each, so the game leaves
  that pad out: the call made here, because it's the smallest change. `scripts/well-sound/sketch.py` is the sketch.
- **Words.** The banner's second line is "Pieces are pulled toward the middle". The players' Handbook gets one sentence on his line.
  His card still reads "Storm of Two Worlds": the card is the Boss Battle picker's, where he always brings the storm, and the tower's
  floor screens don't name an ultimate.
- **The pick lands in its band more often.** `wellCandidates` 16 → 48, `wellConfirm` 4 → 6, and a second pass: when the proper look
  finds none of the first 6 inside 0.3 to 1.5 pawns, the next 6 get the same look. On 24 mid-game positions with real engines the pick
  was in the band 22 times with 48 and 6 (15 with 16 and 4, which also moved nothing 5 times); the search is about half again as long
  (0.45 s → 0.7 s on four engines), still on a device. Tried and dropped: leaving out pulls that hang his own pieces (no gain).
- **The e2e accepts a well that moves nothing.** With no seed switch a run can still meet a position with no pull in range (seen once
  in four runs at move 2, before the second pass); the scene's checks always run, the pulled pieces' only when pieces moved.
- **Frame times:** at a quarter CPU speed on a phone the scene's 95th percentile frame is 16.8 ms and its worst 33 to 50 ms over two
  runs, none over 50 ms (the storm's scene, measured the same way: 95th 16.8 to 33.3 ms).
- **Not done:** a raid sim of his floors' win rates with the well.
