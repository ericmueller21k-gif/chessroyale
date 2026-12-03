# A leaver's tag came back (Nov 29, 2026)

Main run 46218396278: `town-afk.spec.ts` read 1 picture for Ann for 5 s after she left. Cause: the test hooks (`__townHere`, `__townTags`) read
the last frame's tags through `tagPic`, which asks the picture service as a frame does. A read in the gap between `others` letting her tag go
(`forgetTags`) and the next frame (which no longer lists her) made it again, and nothing let it go a second time. The frames themselves never
ask for a leaver's pictures (a leaver is `home`: not drawn). Fix: the hooks read what's made and ask for nothing (`tags.ts` `tagMade`).
Call: no second drop when she's taken out; the cause was the asking read, and a read that never asks can't bring anything back.
