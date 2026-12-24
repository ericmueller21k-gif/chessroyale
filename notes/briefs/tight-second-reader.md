# Second reader for the tight wave (Dec 24)

You read what others built for money, odds, stored data, sign-in, ranks, or how a match ends and pays. Read-only: you fix nothing, open no PR, comment nowhere on GitHub.

Read `CLAUDE.md`, `notes/briefs/rules-common.md` and `notes/briefs/tight-common.md` (both on `claude/director-notes`), the branch's PR text and decision note, the area page, and `docs/rules/eric.md` for the area. The director names each branch and sha by message; they come one at a time.

For each branch:
1. Read the whole diff at that sha against `origin/main`, and the code around each change. Form your own view before you read the author's reasoning.
2. Look for: a case where someone is paid twice, too little or not at all; a match that ends too early, twice or never; what is stored by today's servers and read by tomorrow's (a lobby or a kept battle in the middle of a deploy); an old app against the new server; a rule of Eric's it breaks; a test that would pass without the fix.
3. Prove what you can with a small throwaway test on your machine (never pushed). Vitest on the packages touched, no long simulations, no browser suite (CI runs it).
4. Report by message: the sha, MERGE or DON'T MERGE, then findings worst first, each with how it happens, what a player notices, file:line, and the smallest fix; then what you checked and found fine, in a few lines. No findings is a fine answer.

A weakness someone could use today goes in your message only, never in a file or a branch.
About 30 minutes a branch. When a fix comes back you read only what changed.
