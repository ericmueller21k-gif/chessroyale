## What changed
A launch plan for the engine server's daily searches (reports/engine-budget-plan.md). It covers what each row of the day's budget pays for, what searches and an awake container cost, demand at 100 to 10,000 daily players, and the one instance's peak limit. It proposes five steps: measure, pace live audits, mend the re-check fallback, 6,000 searches at launch, and two engines on standard-3. The money steps wait for Eric. There's also a decision note.

On docs/areas/engine.md: a pointer to the plan, and a correction. In a lobby, a spent or silent server leaves close calls unchecked; the host doesn't re-check them. One honest many-judges run's data is in reports/budget-plan/.

Findings in short:
- Money isn't the limit: each 1,000 searches a day costs about $1.80 a month.
- engine-1's single queue is the limit, at about 1,200 searches an hour. At 1,000 daily players the audits all arrive in the first hour of the UTC day.
- Fallback gap: when the server is spent or silent, a lobby's close calls get no re-check. That cuts top-quarter players unfairly about 4.6 times as often. The fix is step 1b, after #1508.
## Player-visible changes
None (docs and a report only).
## Changed checks
None.

🤖 Generated with [Claude Code](https://claude.com/claude-code)

https://claude.ai/code/session_01JuCWRsjucXVmvWfxQAC7Dn
