cd /home/user/chessroyale; S=/tmp/claude-0/s/621062872155/scratchpad
export REPORTS=1 REPORT_ROUND=rules
for i in 1 2 3 4; do
 ( REPORT_SETS="levels.review=16/fast.one=9/fast.two=12.5;levels.review=18/fast.one=10/fast.two=14" REPORT_READS=150,570 REPORT_SEED=$((4200+i)) REPORT_PLAYERS=330 REPORT_CHEATS=110 REPORT_OUT=$S/out/rep-b$i.json npx tsx packages/sim/scripts/fairplay-duel-sim.ts > $S/out/rep-b$i.log 2>&1
   REPORT_KINDS=6,12 REPORT_READS=150,570,2000 REPORT_SEED=$((4300+i)) REPORT_PLAYERS=260 REPORT_CHEATS=80 REPORT_OUT=$S/out/rep-t$i.json npx tsx packages/sim/scripts/fairplay-duel-sim.ts > $S/out/rep-t$i.log 2>&1 ) &
done; wait
