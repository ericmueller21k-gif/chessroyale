# Brief: independent review of "Chat and names (2)" (#1211)

Model Opus, effort xhigh (stored data: a new column; what every player may be named; moderation). Read-only: write nothing on the PR's branch.
PR #1211, branch `claude/chat-names`. Read CLAUDE.md, docs/rules/eric.md, docs/rules/writing.md, .claude/LESSONS.md, `notes/briefs/rules-common.md`,
docs/areas/chat.md, docs/areas/accounts.md, the PR's decision note, and the PR body (`gh api repos/ericmueller21k-gif/chessroyale/pulls/1211 --jq .body`).

Look hardest at, with a probe test for anything you claim:
1. Stored data: the migration is additive and safe on the live DB; old rows and old names keep working; nothing locks out an existing player.
2. Names: the shared list for names and chat, staff words (Admin, Moderator, Support, System, HunChess, look-alikes), invisible and
   right-to-left characters, blank names. Try to save a name that should fail and one that should pass (false positives on real names).
3. A moderator's reset holds: the player can't undo it by a rename, a new request, another device, or deleting and re-making the account.
4. The filter change (an age as a word of its own; no "phone:"/"email:" rule): what newly passes that shouldn't.
5. Eric's standing rules on any changed screen (nothing hidden or shifting: greyed with why); e2e/areas.json mapping.
Output: review.md on an orphan branch `review/chat-names` (Musts, Shoulds, Nits; each with file:line and the probe), push it, and report
the verdict in a few lines. About 45 minutes; no fuzz marathons.
