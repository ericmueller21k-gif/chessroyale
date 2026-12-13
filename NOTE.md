# The Stranger's Cyclone (stranger-cyclone), Dec 13

Branch `claude/stranger-cyclone` (commit 92de8d1d8). Brief: `notes/briefs/stranger-cyclone.md` on `claude/director-notes`.

- `cyclone-phone-*.png`, `cyclone-phone-dark-*.png` (390 x 844 at 2x) and `cyclone-desktop-*.png` (1440 x 900): the test switch's battle
  (`?power=cyclone`) at each beat: 1 its banner, 2 his hop behind the piece, 3 his spin, 4 the twister, 5 the three queens flung out,
  6 the wind-down, 7 his hop home, 8 your knight takes a fake (its poof), 9 his line, 10 your turn.
- `cyclone-phone.gif`, `cyclone-phone-dark.gif`, `cyclone-desktop.gif`: the whole thing at real speed (Chrome's screencast frames on a
  20 a second grid), from your first move to your turn after the poof.
- `cyclone-key-sizes.png`: every key size (scripts/key-sizes.mjs), the twister whole with the three pieces flying out of it.
- `art-contact.png`: the twister's 27 frames (rising, loop, winding down) and the poof's 9, 4x, over the board's colors
  (`scripts/cyclone-art/render.py`).
- Frame times at a quarter CPU speed on a phone: 281 frames, middle 16.7 ms, 95th 16.8 ms, worst 16.8 ms, none over 50 ms.
- Made with `node scripts/frames-stranger-cyclone.mjs <dir> phone|desktop [dark]`, `... sheet`, `... perf`.
- Nobody has listened to the five sounds yet (spin, crackle, split, wind, poof): checked by their numbers only.
