# Fair play: a lifted ban decides its appeal; a weigh marks rows read with its verdict (Nov 30, 2026)

The director, on #1090's review (P1, N1). Fixed at the cause (CLAUDE.md, Nov 13). **Calls:**
- Any lifting of a ban decides its open appeal as overturned. This happens in `setCase`, in one batch with the case, so no path is missed and a failure changes neither.
- The person's reason goes in the log. The reply is their note for the player, or "A person lifted the ban on your account.", because the player's data download leaves case notes out.
- Appeals left open by this bug before today are decided once, as their lifting decided them (`APPEALS_LIFTED`).
- `weighPlayer` marks only rows that were waiting when it began, so a battle recorded during a weigh waits for the next run.
