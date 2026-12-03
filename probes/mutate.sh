#!/bin/bash
# Breaks each new behavior in turn (a checkout of the PR branch, uncommitted, restored after each) and runs the tests that should catch it.
cd "${1:?a checkout of the PR branch}"; LOG=${LOG:-/tmp}
run() {
  local name="$1" file="$2" sub="$3"; shift 3
  perl -0pi -e "$sub" "$file"
  if git diff --quiet -- "$file"; then echo "$name: MUTATION DID NOT APPLY"; return; fi
  if timeout 400 npx vitest run "$@" > $LOG/mut-$name.log 2>&1; then echo "$name: SURVIVED (tests pass)"; else echo "$name: killed ($(grep -E '^ +(×|✗)' $LOG/mut-$name.log | head -2 | sed 's/^ *//' | cut -c1-140 | tr '\n' ';'))"; fi
  git checkout -q -- "$file"
}
T=packages/server/test
run socketAllowsOff packages/server/src/socket-limits.ts 's/export function socketAllows\(([^)]*)\): boolean \{/export function socketAllows($1): boolean { return true;/' $T/socket-limits.test.ts
run lobbyLimitOff packages/server/src/lobby-do.ts 's/if \(!socketAllows\(ws, raw, "lobby"\)\) return;//' $T/socket-limits.test.ts
run duelLimitOff packages/server/src/duel-do.ts 's/if \(!socketAllows\(ws, raw, "duel"\)\) return;//' $T/socket-limits.test.ts
run squadsLimitOff packages/server/src/squads-do.ts 's/if \(!socketAllows\(ws, raw, "squads"\)\) return;//' $T/socket-limits.test.ts
run partyLimitOff packages/server/src/squads-do.ts 's/if \(!socketAllows\(ws, raw, "party"\)\) return;//' $T/socket-limits.test.ts
run alwaysStore packages/server/src/lobby-do.ts 's/if \(before === null \|\| !this.unchanged\(core, before\)\) await this.persist\(core\);/await this.persist(core);/' $T/socket-limits.test.ts
run warmFirst packages/server/src/lobby-do.ts 's/(    if \(msg.t === "hello"\) \{\n)/$1      if (!attached?.resident) this.ctx.waitUntil(warmEngine(this.env).then((up) => void (this.engineUp = up)));\n/' $T/socket-limits.test.ts
run staleGuardOff packages/server/src/lobby-do.ts 's/if \(this.built.get\(core\) !== this.stores\) \{/if (false) {/' $T/lobby-do-stale-core.test.ts
run reportLiveSame packages/server/src/lobby-do.ts 's/if \(waitDue && rec.auto && this.record === rec\) \{/if (waitDue \&\& rec.auto) {/' $T/lobby-do-stale-core.test.ts $T/socket-limits.test.ts $T/match-end-save.test.ts $T/lobby-do.test.ts
run auditOff packages/server/src/lobby.ts 's/this.jrng\(\) < this.jcfg.auditShare\)/this.jrng() < 0)/' $T/judges-audit.test.ts $T/judges.test.ts
run auditNoStrike packages/server/src/lobby.ts 's/for \(const j of pair\) this.strike\(j, `failed audit/for (const j of []) this.strike(j, `failed audit/' $T/judges-audit.test.ts $T/judges.test.ts
run partnersOff packages/server/src/lobby.ts 's/this.jr.partners = partners;//' $T/judges-audit.test.ts $T/judges.test.ts
run claimedNps packages/server/src/lobby.ts 's/nps: measuredNps\(devices\[h.id\], this.jcfg\)/nps: devices[h.id]!.nps/' $T/judges-audit.test.ts $T/judges.test.ts
run noSpeedSamples packages/server/src/lobby.ts 's/if \(board && d\) d.ms = /if (false \&\& board \&\& d) d.ms = /' $T/judges-audit.test.ts $T/judges.test.ts
run loneOld packages/server/src/lobby.ts 's/if \(t.want >= 2 && this.serverOn\) \{/if (false) {/' $T/judges.test.ts $T/judges-audit.test.ts
run noUnvouchAlone packages/server/src/lobby.ts 's/if \(t.want >= 2\) this.unvouch\("a judge.s answer stood alone, with no engine server to check it"\);//' $T/judges.test.ts $T/judges-audit.test.ts
run strikesNotWritten packages/server/src/lobby-do.ts 's/if \(strikes\?\.length\) await soft/if (false) await soft/' $T/match-end-save.test.ts
run strikesNoDedupe packages/server/src/fairplay.ts "s/if \\(await sql.first<\\{ x: number \\}>\\(\"SELECT 1 AS x FROM fairplay_log WHERE user_id = \\? AND by = 'judges' AND reason = \\?\", userId, reason\\)\\) return;//" $T/match-end-save.test.ts
run replayNoPoints packages/server/src/ranked.ts 's/if \(last\?\.last_game !== g.id \|\| r.games < 1\)/if (true)/' $T/ranked-store.test.ts
