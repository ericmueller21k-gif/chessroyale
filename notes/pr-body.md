**Town chat e2e: a bystander's town stays held, so the name menu's test stops running out of time**

**What was wrong.** On main e293eae6 (run 46798952753, shard 2), `e2e/town-chat.spec.ts` "a tap on a player's name: Profile, Mute and Report…" `[phone]` hit its 180 s test timeout on both tries. Try 1 stopped at "others still see Cy" and the retry at Profile. The re-run passed in 2.9 min, so the test was always at the edge of its limit.

**The cause.** The retry's trace shows every step taking about 2 s, even an `expect` that is already true, and each click 6 to 10 s. Three phone towns (the moderator's, Bo's and Cy's) drew every frame on one software GPU, beside the other worker's town. Nothing was dropped or delayed by the game: try 1's 10 s wait for Cy's line was cut by the test timeout after 6 checks (about 4 s), and a line can take up to 7 s to arrive (the 5 s live poll plus the 2 s read cache). Remove and the gap rule had nothing to do with it, so there's no product change.

**The fix.** The pages `another()` opens are other players there only for their chat, which runs on timers and never on the town's frames. `open()` now keeps their towns held (`__townHold(true)`) once loaded, where it used to let them go. The test page's own town still draws. This also speeds up the two other tests with bystanders: "two signed-in players…" and "a player entering the town…".

**Times (local, phone, 1 worker, main → this branch):**
- a tap on a player's name: 72 s → 35 s (5 of 5 passed, 34 to 35 s each)
- two signed-in players: 45 s → 20 s
- a player entering the town: 20 s → 18 s
- the whole spec on phone, 2 workers: 26 passed in 8.2 min

**Player-visible changes:** none (e2e only).

**Checks changed (old → new):** none. Every check in the three tests is unchanged. Only how the bystanders' towns are held changed. The tests guard no `docs/rules/eric.md` rule (eric.md's town chat guard is "typing works wherever the box shows…", which opens no other player).

Lane: light (an e2e helper; no app code). Decision: `docs/decisions/2026-12-02-town-chat-bystanders-held.md`.

(A local `--repeat-each 5` on 2 workers ran two copies of the test at once, and both signed in with the same per-file moderator email, so one lost its sign-in: "Sign in to chat…" on Report. CI never runs one test twice at once, so the repeats ran on 1 worker.)
