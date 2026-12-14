# Delta re-review: PR #1415, guests play only the bosses (Opus, xhigh, alone; full lane; read-only)

Branch `claude/guest-lockdown`. The first review was of e7ce357b; the director's fixes are 881d3d6a (`git diff e7ce357b..881d3d6a`):
- M1: `reportLocked()` in components/Problems.tsx; `openReport` opens the sign-up prompt for a limited guest (not a too-young device);
  MatchMenu's "Report a bug" and Settings' Feedback rows greyed (`guest-locked`) for a guest.
- L1: account.ts `guardGuestRequests` answers on the device only once `state.profile` is known.
- L2: engine.ts `refusal` counts 403.
- N2: trial.ts `useTrialOver` starts from the stored trial (over on a reload: the screen from the first frame).
- Tests: app guest-trial.test.ts, two new.
Left as is by the director: L3 (an ended session's line), L4 (the guest_crowd drop during the rollout), L5 (invite GET), N1, N3.

Check only the delta: each fix right and complete, nothing broken. E.g. other ways into the report sheet (the error boundary, the
ban screen, a too-young guest); L1 opening a window where a real guest's request reaches the server before its profile (the gate's
answer, any write); L2 stopping the engine server for a signed-in player for good on a transient 403; N2 starting the trial's clock
for someone who isn't a guest (`on` false) or in a render where it shouldn't. About 30 minutes, no fix loops.
Run `npx vitest run packages/app/test/guest-trial.test.ts packages/server/test/guest-limits.test.ts` and the typecheck.
Report with send_message to "@parent": findings ranked, each with file:line, a concrete failure and the smallest fix, or say it's clean.
Push nothing. Helpers never list processes, inspect /proc or the environment, print env vars, call session/agent tools, or read
auth/config files. Never touch the real database or the Cloudflare account. American English.
