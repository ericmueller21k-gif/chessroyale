# Squads watch test: the page's own seat before its guests join (Dec 7, 2026)

`e2e/squads-watch.spec.ts` "who's watching" failed twice in about 143 runs (the latest was run 47884526911: no duty for Tess in 90 s). The
cause was a race in the test. The other players, Wes and Ned, joined as soon as the page knew the lobby's code, which could be before the
page's own hello reached the server. A test lobby's `seat=white` gives the first half's duty to its opener, the first person to join
(`humans[0]`). When Wes's hello landed first, he got that duty. He and Ned never move, so each half they held took the full 60 s cap, and
Tess's first duty came 48 s later or more than 90 s later, depending on the seating. The failure's page matched this: Tess's squad had used
78 s, Wes's timeout move b3 was on board 2 and Ned's half was running.

The bot-work fallback and the cap were ruled out: the lobby followed its rules. Real lobbies can't stall this way, because `seat=white`
exists only in test lobbies. The fix is in the test. The page waits for its own seat (`squads.myId`, from its welcome) before the others
join, and checks that its first duty comes in the first half. A lobby unit test pins the rule the spec relies on: the first to join is
the opener and moves in the first half.
