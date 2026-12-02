# Town chat e2e: a bystander's town stays held (Dec 2, 2026)

**What happened:** on main e293eae6 the name menu's test (`e2e/town-chat.spec.ts`, "a tap on a player's name…", phone) ran out of its
180 s on both tries; it passed on the re-run in 2.9 min. Its trace showed every step taking about 2 s and each click 6 to 10 s.

**Cause:** three phone towns (the moderator's, Bo's, Cy's) drew every frame on one software GPU, beside the other worker's town. The
chat lost nothing: try 1 stopped about 4 s into a wait for a line that can take 7 s to arrive (the 5 s live poll plus the 2 s cache).

**Fix:** the test's other players (`another`) are there only for their chat, so `open` keeps their towns held (`__townHold`) once loaded.
No check changed. Locally the test went from 72 s to 35 s, and "two signed-in players…" from 45 s to 20 s.
