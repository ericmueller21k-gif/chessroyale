# No guest carry-over (Dec 14, 2026)

**Eric (Dec 14), on the Hidden Boss's stats moving a guest's fight rows to its account at sign-in:** "We don't care about guest accounts.
Guests is wasting resources. Somebody can make a damn account and sign it... You don't need to worry about keeping guest shit on the
books for anything."

**The rule, for new work:** nothing new is stored for a guest or carried from a guest to an account. A new record writes signed-in
accounts only. The Hidden Boss's fighter rows follow it (`recluse-stats.ts`): a guest gets none, and nothing moves at sign-in.

**Left as it was:** the existing guest merge (results, XP, ratings, tower, shop) and what guests may play today. Cutting those back is a
change to accounts and stored data (full lane) and waits on Eric's word.
