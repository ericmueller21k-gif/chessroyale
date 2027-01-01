cd /home/user/chessroyale; S=/tmp/claude-0/s/881837694579/scratchpad
run(){ (cd packages/app && TOWN_DOUBLED=1 FIT_ASKED=1 npx vite build >/dev/null 2>&1); E2E_PORT=8931 E2E_PREBUILT=1 timeout 240 npx playwright test e2e/crate-banner.spec.ts -g "a bonus crate opens itself" -c local.config.ts --project phone --project desktop --trace off --retries 0 --workers 1 > $S/crate-$1.log 2>&1; echo "== $1"; grep -E '✓|✘|passed|failed|Error:|^    >' $S/crate-$1.log | cut -c1-200; }
git stash push -q packages/app/src/screens/Crates.tsx; run old; git stash pop -q; run new; git status -s
