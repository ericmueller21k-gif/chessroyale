# Review: the crowd's one look has a share of the day's searches, #1637 (Opus, high, read-only, about 30 minutes)

Commit `76830cd453d4fbf743a911564c7439e6a32ed8b9` on `claude/pool-look-share`. Diff: `git diff origin/main...76830cd4` (8 files; #1629 is on main). The PR's
body says what it claims; `docs/areas/fairplay.md` says how the silent pool, the look and the deep re-check work. Full lane: fair play and one new column.
You don't push, comment or change anything, and you touch no Cloudflare resource.
1. **The share** (`fairplay-deep.ts`, `settings.ts` `deep.lookShare`): the daily budget can never be passed, also when the hour or the day turns
   during a run, when two runs overlap, or when a run dies half way. The kept part always goes back when unused. With nobody pooled, everything
   is exactly as on main.
2. **A position with no answer** (`deep_fails`): a match can't be passed over for good without anyone seeing it, never counts as read, and one
   bad match can't make a player's look end early (freed) or never. An outage counts no tries. Can a player cause such a position on purpose
   and gain by it (freed sooner, or never looked at)? If so, give the details only in your message to me, never in a public file.
3. **Who is freed**: nobody is freed on fewer judged matches than main asks for; the cap, the oldest-first order and "played between the look's
   last match and the release" (`weighed`) hold with several players pooled together, a player pooled twice, one banned or deleted meanwhile.
4. **Stored data**: the new column on a database that has rows, before and after the schema stamp, with an old and a new server running side by
   side during a deploy; account deletion and the data export still cover the table.
5. **Queries**: no new one runs per match or per player in a loop; count them for the worst scheduled run (limit 1,000 a run; ours is 600).
6. **Changed test checks**: each still guards what it guarded.
Run the fair-play and schema unit tests. Report to the director by send_message (session_01JuCWRvS8s1R844zXALBNfq): MERGE, or FIX FIRST with each
finding (file:line, how it goes wrong, the smallest fix), worst first.
