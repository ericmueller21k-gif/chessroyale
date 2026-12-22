# The Champions tab shows at once (Dec 22)

The shop's Champions tab drew every picture of every champion's standing and moves (about 450) before it showed anyone, a slice a frame.
"Loading champions" stayed 1.5 s on a fast machine and 6.2 s with the processor slowed 4 times. It turned two test runs red, which is how
it was found.

Now each champion's first picture is drawn and the tab shows. The rest are made a few each frame while they stand, as the preview already
did; a move that comes first makes its own. "Loading champions" still shows while the tab's files load.

Measured on the phone project, tap to shown: 1.5 s to 0.5 s; slowed 4 times, 6.2 s to 1.8 s; 6 times, 10.4 s to 2.4 s. Frames in the
display's first eight seconds: none over 20 ms.
