# Residents at launch: what each choice breaks (Dec 21, read in the code, nothing changed)

`ROADMAP.md` and `packages/server/test/launch-flags.test.ts` say remove them. The Dec 2 and 3 decisions keep them.
Their host also runs the judges' replays, the 1 v 1 deep checks and the human-move prices.

**Remove them, as ROADMAP says.** Saves about $52 a month.
- Judges' replays stop. On a day the engine server's checks run out, checks wait, expire after 24 hours and strike nobody, and
  the "replay waiting" page fires.
- 1 v 1 moves the two devices disagree on stay unscored, and settle after 24 hours with those moves left out.
- The deep check and the human-move prices stop, so 1 v 1 cheat detection mostly stops.
- The 1 v 1 queue is empty at quiet hours, and players in the silent pool, who mostly meet residents, wait.
- The Handbook's and the Terms' lines about practice players have to go.

**Keep them.** Costs about $52 a month.
- `launch-flags.test.ts` fails the launch PR while `RESIDENTS_CLIENT_ID` is set, so the test and ROADMAP must change.
- Strong residents can fill the top of the ladder. Players are already told about residents in the Handbook and the Terms.

**Keep only the checks.** The host's check loops start apart from its scheduler, and `--target-online 0` parses, so
`RESIDENTS.host.args` could run the checks with nobody playing. Not tried. The test still has to change, and pooled players still wait.

**Recommendation:** keep them at launch, and change the guard to refuse only the test accounts' token. If Eric wants no bots, keep
only the checks, after trying that on staging. Removing the host outright isn't safe until something else runs those checks.
