# A challenge's battle can't load ahead under today's rules; a late start says so (Dec 9, 2026)

Eric: "the moment you hit challenge, it can probably just start loading it in the background"; "loading screens are preferred over any
time a frame is dropped". Measured (`scripts/challenge-load.mjs`, a phone slowed 4x, Alfil): the boss's transition holds about 1.2 s for
the town closing (0.2 s), Stockfish starting (0.35 s, during which the battle's code loads for free) and the match's first drawing (0.25 s).
Tried, each measured against main in turn, and dropped: the code and his figure under the black on the way in (the hold 0.1 s shorter, the
black 0.25 to 1 s longer); his theme from the Fight tap (the walk's worst frame +80 ms); Maia's files from the tap (read on the page, 40 MB
made the intro's worst frame 83 → 170 ms); his figure while Stockfish starts (Alfil's worst frame under the transition 100 → 217 ms).
Stockfish can't start earlier: it stays ended while the town is open (Nov 27, iOS memory). Kept: a start still going 1.5 s into the cover
shows a small card, "Loading the battle…" (`town/late-card.ts`, `CHALLENGE_FEEL.lateCardMs`; `?lateStart=MS` tests it). What would do it:
let the street go as a challenge goes in, so Stockfish can start during the intro; or draw the battle before the engines answer.
