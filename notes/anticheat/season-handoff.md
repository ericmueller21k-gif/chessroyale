# Season lane: handoff (Jan 1, 02:40Z)

1. Branch `claude/anticheat-season`, pushed, no PR yet. Body: `notes/pr-body-anticheat-season.md`. Page: `season.md`. Report: `reports/anticheat-season.md` on the branch.
2. Done: the sim, its replay through the server's code, the crowd's deep check (decided: shared positions, one search, the fairer review, the cheaper watch; not the new reading order), first full seasons on one seed.
3. **To start the full seasons** (96 seasons, 8 runners, about 1 to 1.5 hours, my estimate from 17 minutes a season here):

   `gh api -X POST repos/ericmueller21k-gif/chessroyale/actions/workflows/batch.yml/dispatches -f ref=main -f 'inputs[job]=packages/sim/scripts/fairplay-duel-sim.ts' -f 'inputs[shards]=8' -f 'inputs[procs]=4' -f 'inputs[ref]=claude/anticheat-season' -f 'inputs[env]=SEASON=1;SEASON_PLAYERS=2000;SEASON_DAYS=90;SEASON_DIR=reports/season-runs;SEASON_HONEST=skill,maia;SEASON_SEEDS=1,2,3;SEASON_STAYS=ref:2f9bb68985aeb8c16c68f0867989b37f53f1908c;SEASON_LIST=today@0.01,today@0.03,today@0.1,all@0.01,all@0.03,all@0.1,nobody@0.03,nobody@0.1,allnobody@0.03,allnobody@0.1,fair@0.03,stay3@0.03,stay4@0.03,stay6@0.03,stay8@0.03,stay4then8@0.03'`

4. Then: download the `report` artifact, put every `runner-*/reports/season-runs/*.json` in one folder, and run `npx tsx packages/sim/scripts/fairplay-season-report.ts season <folder>`. That gives Eric's way-out table. Artifacts last 3 days or so.
5. Lost if my container is wiped: only seed 1's raw files (six full seasons at 3%, one at 10%, and the crowd-only ones). Their tables are in the report, and the runs above play seed 1 again. Nothing is running. I hold no private key.
6. Not done: the 4 players who still differ in the replay, splitting the 1 v 1 host's queue by kind, Squads, more than 5,000 players.
7. For the cost helper: whether one search is as good as five, on real games. Every number with a fix rests on it.
8. Before the PR: merge main. `claude/anticheat-speed` has the same two lines in `e2e/areas.json` and `packages/server/tsconfig.json`.
9. New rules from other lanes go in `RULES` in the sim as a switch. The crowd's record and the prepared-openings guard aren't in yet.
