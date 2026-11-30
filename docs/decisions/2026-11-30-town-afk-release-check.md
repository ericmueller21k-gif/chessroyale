# town-afk:97, the leaver's pictures: the check reads the real condition (Nov 30, 2026)

Both reds (main runs 46190502120 and 46218396278) came before #1072. That PR fixed the cause: a test hook asked for the last frame's tags and made Ann's again for good.
#1059's reason for its wait ("let go a beat after she's marked gone") was wrong. The answer that marks her gone lets her pictures go in the same step (`applyHere`, then `others`).
Call: no app change. The test reads every few ms in Bo's page until she's gone, and expects 0 in that same read. It expects 0 again 30 frames later, with no fixed wait.
Checked: with #1072 undone, it failed 1 run in 6 at "and stay let go".
