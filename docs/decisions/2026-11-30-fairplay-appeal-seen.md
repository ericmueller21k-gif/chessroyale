# Fair play: a lifted ban decides its appeal; a weigh marks rows read with its verdict (Nov 30, 2026)

The director, on #1090's review (P1, N1) and this fix's review (S1, N1, N2). Fixed at the cause (CLAUDE.md, Nov 13). **Calls:**
- Any lifting of a ban, an appeal's overturn too, decides its open appeal in `setCase`'s batch with the case. Reply: the person's note, the appeal's reply, or "A person lifted the ban on your account.".
- An old appeal a guest brought in, its ban lifted before: overturned alone, the case as it is.
- Old rows (`APPEALS_LIFTED`, each schema change, idempotent): decided as their lifting decided them, unless that ban still stands.
- A weigh marks only rows waiting when it began; a guest's merged battles lose their strength.
