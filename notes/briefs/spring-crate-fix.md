# Brief: fix the review's nits on PR #1495, Spring Crate #1 (Dec 17)

You are a fresh helper for the HunChess director. Branch `claude/spring-crate` (PR #1495). Read `CLAUDE.md`, `.claude/LESSONS.md`,
`docs/rules/eric.md`, `docs/rules/writing.md`, `.claude/agents/item-builder.md`, then the review: `notes/review/spring-crate-1495.md`
(branch `claude/director-notes`: `git fetch origin claude/director-notes && git show FETCH_HEAD:notes/review/spring-crate-1495.md`).

Fix all eight nits. The director's calls on them:
1. The opening title's "#1" overlapping "Spring": fix as the review says, and check the reveal screen too.
2. The Shop card line: "A crate of Easter, magic and garden items." (writing.md applies).
3. "HunChess" overflowing its card at six-up: 14 px names, and make the fit check strict enough to catch a word overflowing.
4. The internal handbook: add the Spring Crate's exclusivity and the carrot's color odds to `packages/app/internal/faq-content.ts`, then `npm run handbook:internal`.
5. The locker sort: rank the carrot's colors properly.
6. cleanLook: a boss ride must not take a carrot color.
7. The bunny hood: make the ears stand upright, like a bunny's, within the rise limit (an item rises at most 9 points above the square), so it
   doesn't read as a lamb at avatar size; a shiny hood should shine on more than its inner ears.
8. Admin trade pages: show the carrot's colors by name ("Orange"), not their ids.

- First `git merge origin/main` (plain merge commit). Run the typecheck, the crate unit tests (core crates, shop, spring-magic; server crate-buy,
  admin-copies; app handbook), and `e2e/shop.spec.ts` locally if you can (the container's Chromium: a launchOptions.executablePath of
  /opt/pw-browsers/chromium in a throwaway config, not committed).
- Stills to `claude/spring-crate-stills` (never merged): the phone's opening and reveal (the title), the Shop at 1366 × 768, the hood's fitting
  sheet, a key-size sheet of the crate's page.
- Push plain commits (no force-push, rebase or empty commits). Commit messages end only with the `Claude-Session:` line. No `.pr-body*` file.
- Report to the director with send_message (session_id "@parent"): one line per nit (`Fixed (sha)`), changed checks old → new, stills paths,
  checks run. Then end your run. Don't open PRs, don't wait on CI, don't merge.

Standing limits: never print secrets or env vars, never touch Cloudflare, never inspect processes or auth files, never call session tools beyond your report. American English.
