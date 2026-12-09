# town-ranked: only the town being driven draws (Dec 9)

- #1333's e2e run (2cff0871, shard 7) failed `town-ranked.spec.ts` "two players found…" on phone both tries. The retry's trace shows slowness
  only: the four towns loaded in 8, 21, 41 and 66 s, every call after took 3 to 5 s, and the test's 300 s ran out. Try 1's Bo's Ranked tap
  ran out its 15 s the same way: many round trips (find, a two-frame stability check, scroll, hit check), each waiting on long frames.
- Not this round's code: the run before (8f22f96c, the same shard and specs, and the same code for this test: main unmoved, and the diff
  after it only gates the tower's quiet load) passed. `compileAsync` without `KHR_parallel_shader_compile` (our software GPU) is `compile` and
  one 10 ms wait. The runner was slow (town-chat phone 1462 s vs 1042 s there).
- The call: the test holds every other town's frames while one is loaded or driven (`solo`, `__townHold`; town-chat.spec.ts holds
  its towns the same way). No wait was lengthened. Loaded with six busy loops locally, the test took 2.1 min against 2.9 before.
