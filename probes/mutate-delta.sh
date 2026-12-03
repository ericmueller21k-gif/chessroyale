#!/bin/bash
# Delta review of #1194: breaks each round-2 behavior in turn (a checkout of the PR branch, uncommitted, restored after each) and runs
# the tests that should catch it. Usage: probes/mutate-delta.sh <checkout>; logs in $LOG (default /tmp).
cd "${1:?a checkout of the PR branch}"; LOG=${LOG:-/tmp}
T=packages/server/test
TESTS="$T/judges-audit.test.ts $T/judges.test.ts $T/engine-server.test.ts $T/match-end-save.test.ts $T/lobby-do-stale-core.test.ts $T/lobby-do.test.ts $T/socket-limits.test.ts"
run() {
  local name="$1" file="$2" sub="$3"
  perl -0pi -e "$sub" "$file"
  if git diff --quiet -- "$file"; then echo "$name: MUTATION DID NOT APPLY"; return; fi
  if timeout 300 npx vitest run $TESTS > $LOG/mut-$name.log 2>&1; then echo "$name: SURVIVED (tests pass)"; else echo "$name: killed ($(grep -E '^ +(×|✗)' $LOG/mut-$name.log | head -2 | sed 's/^ *//' | cut -c1-150 | tr '\n' ';')$(grep -q 'timed out\|Timeout' $LOG/mut-$name.log && echo ' [timeout]'))"; fi
  git checkout -q -- "$file"
}
L=packages/server/src/lobby.ts; D=packages/server/src/lobby-do.ts; E=packages/server/src/engine.ts
# M1
run loneOnServerOn $L 's/const lone = t.want >= 2 && this.checksOn && !t.noLone;/const lone = t.want >= 2 \&\& this.serverOn \&\& !t.noLone;/'
run noLoneNotSet $L 's/      t.noLone = true;\n//'
run aloneUnvouches $L 's/if \(t.want >= 2\) console.log\(`judges: \$\{a\}/if (t.want >= 2) this.unvouch("alone"); if (t.want >= 2) console.log(`judges: \${a}/'
run aloneKeepsFair $L 's/report.boards.filter\(\(b\) => !alone.has\(b.boardId\)\)/report.boards/'
run goneDuringLone $L 's/if \(t.done \|\| \(t.server && t.server.kind !== "lone"\) \|\| !t.judges.includes\(playerId\) \|\| t.reports\[playerId\]\) continue;/if (t.done || t.server || !t.judges.includes(playerId) || t.reports[playerId]) continue;/'
run loneOnMatchPool $L 's/(this.askServer\(t.server.id, t.job.fen, verdictMoves\(t.job, \[t.reports\[a\]!\], \[t.boards\[a\]!\]\)), true\);/$1);/'
# budget
run checksOnDayRow $E 's/if \(pool === "audit"\) return \(\(await bump\(env, `\$\{day\}:audit`\)\) \?\? Infinity\) <= checksCap\(cap\);/if (pool === "audit" \&\& ((await bump(env, `\${day}:audit`)) ?? Infinity) > checksCap(cap)) return false;/'
run restNotReserved $E 's/return \(\(await bump\(env, day\)\) \?\? 0\) <= cap - checksCap\(cap\);/return ((await bump(env, day)) ?? 0) <= cap;/'
run refusedNotSignalled $E 's/    refused\?\.\(\);\n//'
run refusedNotPassed $D 's/core.serverScored\(req.id, moves, refused\);/core.serverScored(req.id, moves);/'
run healthNoAudit $E 's/SELECT SUM\(searches\) AS searches FROM engine_usage WHERE day IN \(\?, \?\)", day, `\$\{day\}:audit`/SELECT searches FROM engine_usage WHERE day = ?", day/'
# S1
run pairRuleOff $L 's/ \|\| n >= this.jcfg.pairAudits;/;/'
run pairByPlayer $L 's/const key = pair.map\(\(j\) => this.r.accounts\?\.\[j\] \?\? j\)/const key = pair.map((j) => j)/'
# S3
run restOff $L 's/if \(!refused\) this.rest\(id\);/if (false) this.rest(id);/'
run checksIgnoreRest $L 's/return this.serverSetUp && !this.resting && !this.r.judges\?\.checksSpent;/return this.serverSetUp \&\& !this.r.judges?.checksSpent;/'
run judgeServerIgnoresRest $L 's/return this.serverOn && !this.resting;/return this.serverOn;/'
run checksSpentOff $L 's/else if \(\/\^\(audit\|lone\):\/.test\(id\)\) this.r.judges.checksSpent = true;//'
run failOpenAccept $L 's/        this.unaudit\(this.r.judges\?\.checksSpent \? "the day.s checks on the engine server are spent" : "the engine server isn.t answering"\);\n//'
run failOpenAudited $L 's/      this.unaudit\(this.r.judges\?\.checksSpent \? "the day.s checks on the engine server are spent" : "the engine server didn.t answer an audit"\);\n//'
run auditsNeedServerOn $L 's/return !!this.r.auto && this.serverSetUp;/return !!this.r.auto \&\& this.serverOn;/'
run serverSetUpOff $D 's/      serverSetUp: !!this.env.ENGINE && this.env.ENGINE_OFF !== "1",\n//'
run unauditedRanked $L 's/if \(this.r.party \|\| this.r.unvouched \|\| this.r.unaudited\) return false;/if (this.r.party || this.r.unvouched) return false;/'
run unauditedPaysFull $D 's/cap: rec.unvouched \|\| rec.unaudited \|\| /cap: rec.unvouched || /'
run unauditedRankWritten $D 's/!rec.unvouched && !rec.unaudited && rec.modes/!rec.unvouched \&\& rec.modes/'
run unauditedNotSent $L 's/: this.r.unaudited \? \{ unaudited: true as const \} : \{\}\)/: {})/'
