# Battle Tower: friends in a solo climb, squad climbs, bots in a party (Dec 4, 2026)

**Eric, Dec 4:** "the first 10 levels are free to play by yourself or with other people ... any round you play with people [after that] turns ... the whole thing [into] a squad." Nov 28: "can I already queue up with bots", and both bests on the profile.

- A party plays its leader's open solo climb unless it's a run's own members climbing on; only the leader's climb is saved. A floor after 10 begun with others (friends or bots) marks the climb squad for good (`tower_runs.squad`). Bests are worked out when they're read, so a climb that turns squad stops counting for the solo best at once.
- The heads-up also shows before the leader's START onto floor 11, so a party that formed below 11 still gets it.
- A host's climb pays no party crates, because its earlier floors were its device's word.
- Add a bot is for admins only. Setting `TOWER_PARTY.botsForAll` to true opens it to everyone.

**After the review (Dec 4):**

- Friends who play in a host's climb get no party crates and no boss unlocks from it, because they hold no climb of their own. A new party climb, the only kind that pays party crates, now forms only when the leader has no open solo climb. Eric is being asked whether he wants party crates kept within reach (finding 3).
- A floor after 10 that was begun with others makes the climb squad even if the others drop before playing it. Starting the floor is the only moment a player can't dodge (finding 4).
- Bests stored before Dec 4 stand as they were, so a solo climb that was open at the deploy and turns squad later keeps its earlier solo best (finding 5). Old party copies whose party began a floor after 10 are marked squad as the column is added (finding 1).
