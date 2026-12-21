# Brief: independent review of #1522, the maze run saved on the server (Dec 21)

Full lane (a new D1 table, an account's data download and erase, the privacy policy). Opus, effort xhigh, READ-ONLY: no commits or
pushes to the PR branch. Branch `claude/dungeon-save` (PR #1522, head bca59332); briefs: notes/briefs/dungeon-save-finish.md on
claude/director-notes; PR body: notes/pr-body-dungeon-save.md there. Read CLAUDE.md and the dungeon's docs/areas/ page(s).

Look hardest at:
1. **The server's check** (`packages/server/src/dungeon.ts`): every field checked and capped; unknown fields dropped; a fight (Snowman,
   Santa, any) never stored; sizes bounded so an account can't store big rows; only mazes in `DUNGEON_TOKENS.saved`; `savedAt`
   held to the server clock; auth required; guests nothing; rate or size limits on POST.
2. **Can a saved run be used to cheat prizes or tokens?** A crafted POST, then load on another device: does any field of the run
   grant tokens, presents, the Claus Crate, Santa's unlock, the Snowman's reward, or skip the wall, beyond what the ledger records?
   The run must never be a source of truth for anything the ledger owns.
3. **Sync logic** (`dungeon-tokens/server-save.ts`, `DungeonTokens.tsx`): newest wins; an untouched run never sent; a server copy
   only taken when nothing was played this visit; two devices at once; a copy that opens the last stretch (the canvas rebuild);
   leaving mid-fight; offline then online.
4. **account-data**: download lists runs; Delete account removes them; the privacy policy's one Holiday Dungeon section is true to
   what's stored (writing.md).
5. `ensureSchema` for `dungeon_runs`: safe on every start, indexes, no table scans that grow.
6. Anything else that could break the maze or lose data. Then copy and nits briefly.

Run the touched unit tests if useful. Write findings to notes/review-dungeon-save.md on claude/director-notes (a separate worktree;
commit and push only that file; `git pull --no-rebase` first), ranked Blocker / Should / Nit, each with file:line, the failing scenario
and a suggested fix. Report to the director (session_01JuCWRsjucXVmvWfxQAC7Dn) with send_message: the count per rank and the top items.
About 30 to 45 minutes. Never print env vars, list processes or read auth files. American English.
