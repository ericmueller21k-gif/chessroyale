cd /home/user/chessroyale; S=/tmp/claude-0/s/621062872155/scratchpad
for i in 1 2 3 4; do REPORTS=1 REPORT_ROUND=final REPORT_READS=20,85,340 REPORT_SETS='above.late={"plies":24,"share":0.5}' REPORT_SEED=$((4500+i)) REPORT_PLAYERS=500 REPORT_CHEATS=200 REPORT_OUT=$S/out/rep-m$i.json npx tsx packages/sim/scripts/fairplay-duel-sim.ts > $S/out/rep-m$i.log 2>&1 & done; wait
