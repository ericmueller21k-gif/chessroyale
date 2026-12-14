# Review: PR #1411, the Stranger's floor ultimates (Opus, high, read-only, about 30 minutes)

Boss lane: one quick read-only pass; no sims, no pushing. Branch `claude/stranger-floor-ults` (head 538f4318). PR body:
gh api repos/ericmueller21k-gif/chessroyale/pulls/1411 --jq .body. Read CLAUDE.md, docs/areas/bosses.md (Stranger), the decision
docs/decisions/2026-12-14-stranger-floor-ults.md. Diff: git diff origin/main...origin/claude/stranger-floor-ults.

Eric's ask (Dec 14): Soul Blade on his floor 20 (after Gravity Well) and 30 and up (first, then one of his other two), each once; two
ultimates a battle from floor 20. Floor 10 and outside the tower unchanged (the storm, stormMax 2).

Look for real bugs only: solo and online agreeing (ultOrder/ultMax set up at the floor's start, restore mid-battle); the dispatcher and
ultCapped after the last; the warning/banner/dock/rage label naming the right one; stormWanted and the storm's own turns when the storm
is second (once, not stormMax); Gravity Well and Soul Blade each once; the test switches; a floor-of-many cap (ultsOnFloorOf) never
mixing with his floors; Boss Battle (no floor) unchanged; nothing old saved (a battle in progress over the deploy) breaking. No guard
test changed. Run only the touched unit tests if needed.

Report with send_message: findings ranked, each with file:line, a concrete failing case and a fix; or "clean". Don't push, open or
comment on the PR.
