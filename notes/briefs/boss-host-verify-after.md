# Boss host: verify after, not play live (Eric, Dec 3)

Eric OK'd the boss host's spend, but: "I feel like that's scary if you had 10000 players that's a big price for checking. Isn't there a
more efficient way?" Revise notes/design-solo-pay-server-bosses.md sections 4, 8 and 13 (design only, effort xhigh) around this idea,
and measure it:
- **The device keeps playing the boss** (as today). The room records every move and the seed. The boss's moves are deterministic (same
  lite single-thread build, same seed, fixed nodes: the design's parity claim), so the server can **replay and check them afterward**.
- **Check only what pays:** every win that pays a tower prize or a Hidden Boss prize is replayed before the prize is paid (minutes later,
  "Checking your win…"), plus a random sample of the rest (say 5%) whose floors pay online rules; a mismatch withholds the pay and
  opens a fair-play case. Everything else pays at once on the sample's deterrent, or at solo rates until checked: say which and why.
- **Use players' devices first** (Eric's computing priority 2): could an idle connected computer do the replay, checked by the server
  only on disagreement or a prize? Say whether it's worth its complexity now.
- Cost at 1,000, 10,000 and 20,000 daily players against the live design's table; what a cheater can still get and for how long; what
  the player sees (the wait, the words). Keep PR 1 (solo pays little, in flight) as it is.
Write the revision into the design file (a new section "Verify after", with the old sections kept and marked superseded where they are)
and report in 5 lines.
