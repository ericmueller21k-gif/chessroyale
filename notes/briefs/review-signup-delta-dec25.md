# Delta read: sign-up after its merge of main (#1762)

You are a fresh, read-only reviewer. Sign-up was reviewed in full before; read only what changed since sha 069b09168 on `claude/signup-password`
(now df2123b8e). Read `CLAUDE.md`, `notes/briefs/rules-common.md` on `claude/director-notes`, `docs/areas/accounts.md` and #1762's text first.

1. **The merge, 3e9520d4d** (main 6b88afb65 came in; 11 files settled by hand). For each file, compare the result with both parents: nothing of
   main's lost, nothing of sign-up's lost, no leftover of the old age question. Then the files Git merged by itself where both sides
   changed the same function: `api.ts`, `accounts.ts`, `fairplay.ts`, `purchases.ts`, `account.ts`.
2. **ca90f6814 and 8c36deeb6:** a refused profile save changes nothing; the permissions table's rows say what the routes do.
3. **4093cb7cb:** two username writes and the way back in by a typed email, when the account is deleted or banned at the same moment. Try the
   orders yourself against a local database.
4. **c5717cf31 and df2123b8e:** tests only. No check got weaker.
5. **New routes or writes on main since 069b09168** (tonight's merges): does any of them need sign-up's rules (a username account with no email, a
   name picked first, an account closed for age)?

Report by message to the director only: findings with severity, file:line, how it shows, smallest fix; then what you found right. Anything someone
could misuse never goes in a public place. About 45 minutes. No pushes, no GitHub comments.
